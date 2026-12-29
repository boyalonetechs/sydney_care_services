"use client";

import { useState } from "react";
import type { AdminMessage, MessageCounts } from "@/data/admin";
import Icon from "./icons";
import { Avatar, Card, Pill, ViewHeader, cn } from "./AdminUi";

type MessageFilter = "All" | "Unhandled" | "Handled";

const FILTERS: MessageFilter[] = ["All", "Unhandled", "Handled"];

interface MessagesViewProps {
  messages: AdminMessage[];
  counts: MessageCounts;
  onToggleHandled: (id: string, handled: boolean) => Promise<boolean>;
}

export default function MessagesView({
  messages,
  counts,
  onToggleHandled,
}: MessagesViewProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<MessageFilter>("All");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const normalizedQuery = query.trim().toLowerCase();
  const filtered = messages.filter((message) => {
    const matchesFilter =
      filter === "All"
        ? true
        : filter === "Unhandled"
          ? !message.handled
          : message.handled;
    const haystack =
      `${message.name} ${message.email} ${message.phone ?? ""} ${message.message}`.toLowerCase();
    return matchesFilter && haystack.includes(normalizedQuery);
  });

  const filterCount = (entry: MessageFilter) =>
    entry === "All"
      ? counts.all
      : entry === "Unhandled"
        ? counts.unhandled
        : counts.handled;

  const hasFilters = normalizedQuery.length > 0 || filter !== "All";
  const clearFilters = () => {
    setQuery("");
    setFilter("All");
  };

  const handleToggle = async (id: string, handled: boolean) => {
    if (updatingId) return;
    setUpdatingId(id);
    try {
      await onToggleHandled(id, handled);
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-5 lg:space-y-4 xl:space-y-5">
      <ViewHeader
        eyebrow="Inbox"
        title="Messages"
        description="Contact enquiries and newsletter sign-ups submitted from the public site, in one place."
        aside={
          <span className="inline-flex w-fit items-center gap-1.5 rounded-[7px] border border-admin-border bg-white px-2.5 py-1.5 text-[11.5px] font-medium text-admin-secondary shadow-[0_1px_2px_rgba(16,24,40,0.03)] lg:gap-1 lg:px-2 lg:py-1 lg:text-[10.5px] xl:gap-1.5 xl:px-2.5 xl:py-1.5 xl:text-[11.5px]">
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full lg:h-1 lg:w-1 xl:h-1.5 xl:w-1.5",
                counts.unhandled > 0 ? "bg-[#d97706]" : "bg-[#12b76a]",
              )}
            />
            {counts.unhandled > 0
              ? `${counts.unhandled} unhandled`
              : "Inbox up to date"}
          </span>
        }
      />

      <Card className="p-3 lg:p-2.5 xl:p-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-2.5 xl:gap-3">
          <div
            className="flex flex-wrap items-center gap-1"
            role="group"
            aria-label="Filter messages"
          >
            {FILTERS.map((entry) => {
              const active = filter === entry;
              return (
                <button
                  key={entry}
                  type="button"
                  onClick={() => setFilter(entry)}
                  aria-pressed={active}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1.5 rounded-[6px] px-2.5 py-1.5 text-[11.5px] font-medium transition-colors lg:gap-1 lg:px-2 lg:py-1 lg:text-[10.5px] xl:gap-1.5 xl:px-2.5 xl:py-1.5 xl:text-[11.5px]",
                    active
                      ? "bg-brand-dark text-white"
                      : "text-admin-muted hover:bg-admin-elevated hover:text-admin-ink",
                  )}
                >
                  {entry}
                  <span
                    className={cn(
                      "rounded-[4px] px-1.5 py-0.5 text-[10px] leading-none font-medium tabular-nums lg:px-1 lg:text-[9px] xl:px-1.5 xl:text-[10px]",
                      active
                        ? "bg-white/15 text-white"
                        : "bg-admin-elevated text-admin-muted",
                    )}
                  >
                    {filterCount(entry)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-[210px] xl:w-[240px]">
            <Icon
              name="search"
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-admin-faint lg:left-2 lg:h-3 lg:w-3 xl:left-2.5 xl:h-3.5 xl:w-3.5"
            />
            <input
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search messages..."
              aria-label="Search messages"
              className="h-9 w-full rounded-[7px] border border-admin-border-strong bg-white pr-8 pl-8 text-[12px] text-admin-secondary placeholder:text-admin-faint transition-colors focus:border-brand-dark focus:ring-2 focus:ring-brand-dark/10 focus:outline-none lg:h-8 lg:pr-7 lg:pl-7 lg:text-[11px] xl:h-9 xl:pr-8 xl:pl-8 xl:text-[12px]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute top-1/2 right-2 flex h-5 w-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded-[4px] text-admin-muted transition-colors hover:bg-admin-elevated hover:text-admin-ink lg:right-1.5 lg:h-4 lg:w-4 xl:right-2 xl:h-5 xl:w-5"
              >
                <Icon
                  name="close"
                  className="h-3 w-3 lg:h-2.5 lg:w-2.5 xl:h-3 xl:w-3"
                />
              </button>
            )}
          </div>
        </div>
      </Card>

      {filtered.length > 0 ? (
        <div className="space-y-3 lg:space-y-2.5 xl:space-y-3">
          {filtered.map((message) => (
            <Card
              key={message.id}
              className={cn(
                "p-4 lg:p-3.5 xl:p-4",
                !message.handled && "border-[#e5c98e]",
              )}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex min-w-0 items-start gap-2.5">
                  <Avatar
                    name={message.kind === "subscribe" ? message.email : message.name}
                    size="md"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-[13px] leading-tight font-semibold text-admin-ink lg:text-[12px] xl:text-[13px]">
                        {message.name}
                      </h2>
                      <Pill
                        tone={message.kind === "subscribe" ? "gold" : "teal"}
                        dot={false}
                      >
                        {message.kind === "subscribe"
                          ? "Newsletter"
                          : "Contact enquiry"}
                      </Pill>
                      {message.handled && (
                        <Pill tone="sage" dot={false}>
                          Handled
                        </Pill>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-admin-muted lg:text-[10px] xl:text-[11px]">
                      <a
                        href={`mailto:${message.email}`}
                        className="font-medium text-admin-secondary hover:text-brand-dark hover:underline"
                      >
                        {message.email}
                      </a>
                      {message.phone && (
                        <a
                          href={`tel:${message.phone.replace(/\s+/g, "")}`}
                          className="hover:text-brand-dark hover:underline"
                        >
                          {message.phone}
                        </a>
                      )}
                      <span>{message.created}</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    handleToggle(message.id, !message.handled)
                  }
                  disabled={updatingId !== null}
                  className={cn(
                    "inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 self-start rounded-[7px] px-3 text-[11.5px] font-semibold transition-colors disabled:cursor-default disabled:opacity-60 lg:h-7 lg:gap-1 lg:px-2.5 lg:text-[10.5px] xl:h-8 xl:gap-1.5 xl:px-3 xl:text-[11.5px]",
                    message.handled
                      ? "border border-admin-border-strong bg-white text-admin-secondary hover:bg-admin-subtle"
                      : "bg-brand-dark text-white hover:bg-brand-darkHover",
                  )}
                >
                  {updatingId === message.id
                    ? "Saving..."
                    : message.handled
                      ? "Mark unhandled"
                      : "Mark handled"}
                </button>
              </div>

              <p className="mt-3 rounded-[8px] border border-admin-border bg-admin-subtle p-3 text-[12px] leading-relaxed whitespace-pre-wrap text-admin-secondary lg:mt-2.5 lg:p-2.5 lg:text-[11px] xl:mt-3 xl:p-3 xl:text-[12px]">
                {message.message}
              </p>

              {message.handled && (
                <p className="mt-2 text-[10.5px] text-admin-muted lg:text-[9.5px] xl:text-[10.5px]">
                  Handled
                  {message.handledByName
                    ? ` by ${message.handledByName}`
                    : ""}
                  {message.handledLabel
                    ? ` · ${message.handledLabel}`
                    : ""}
                </p>
              )}
            </Card>
          ))}
        </div>
      ) : (
        <Card className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-[8px] border border-admin-border bg-admin-subtle text-admin-muted">
            <Icon name="mail" className="h-4 w-4" />
          </span>
          <p className="mt-3 text-[14px] font-semibold text-admin-ink">
            {messages.length === 0
              ? "No messages yet"
              : "No messages match your filters"}
          </p>
          <p className="mt-1 max-w-[320px] text-[12px] leading-relaxed text-admin-muted">
            {messages.length === 0
              ? "Contact enquiries and newsletter sign-ups from the public site will appear here."
              : "Try a different name, email or keyword, or clear the filters."}
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-3.5 cursor-pointer rounded-[7px] border border-admin-border-strong bg-white px-3 py-1.5 text-[11.5px] font-semibold text-admin-secondary transition-colors hover:bg-admin-subtle"
            >
              Clear filters
            </button>
          )}
        </Card>
      )}

      <p className="text-[11px] text-admin-muted lg:text-[10px] xl:text-[11px]">
        Showing {filtered.length} of {messages.length}{" "}
        {messages.length === 1 ? "message" : "messages"}
        {normalizedQuery ? ` for “${query.trim()}”` : ""}.
      </p>
    </div>
  );
}
