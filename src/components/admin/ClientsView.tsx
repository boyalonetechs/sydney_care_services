"use client";

import { useState } from "react";
import type { AdminClient, ClientStatus } from "@/data/admin";
import Icon from "./icons";
import {
  Avatar,
  Card,
  ClientStatusPill,
  ViewHeader,
  cn,
} from "./AdminUi";

type ClientFilter = ClientStatus | "All";

const FILTERS: ClientFilter[] = ["All", "Active", "New", "On hold"];

export interface ClientCounts {
  all: number;
  active: number;
  new: number;
  onHold: number;
}

interface ClientsViewProps {
  clients: AdminClient[];
  counts: ClientCounts;
}

export default function ClientsView({ clients, counts }: ClientsViewProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ClientFilter>("All");

  const normalizedQuery = query.trim().toLowerCase();
  const filtered = clients.filter((client) => {
    const matchesStatus = filter === "All" || client.status === filter;
    const haystack =
      `${client.name} ${client.suburb} ${client.service} ${client.carer} ${client.status}`.toLowerCase();
    return matchesStatus && haystack.includes(normalizedQuery);
  });

  const activeCount = counts.active;
  const newCount = counts.new;
  const onHoldCount = counts.onHold;

  const summaries = [
    {
      label: "Active clients",
      value: activeCount,
      note: "Receiving regular support",
      tone: "bg-[#eff8f6] text-brand-dark",
      icon: "check" as const,
    },
    {
      label: "New clients",
      value: newCount,
      note: "Awaiting first visit",
      tone: "bg-[#fffaeb] text-[#b54708]",
      icon: "users" as const,
    },
    {
      label: "On hold",
      value: onHoldCount,
      note: "Paused pending review",
      tone: "bg-[#fef3f2] text-[#b42318]",
      icon: "clock" as const,
    },
  ];

  const hasFilters = normalizedQuery.length > 0 || filter !== "All";
  const clearFilters = () => {
    setQuery("");
    setFilter("All");
  };

  return (
    <div className="space-y-5 lg:space-y-4 xl:space-y-5">
      <ViewHeader
        eyebrow="People & care plans"
        title="Clients"
        description="A directory of recent clients, their primary carers and the next visit on the calendar."
        aside={
          <span className="inline-flex w-fit items-center gap-1.5 rounded-[7px] border border-admin-border bg-white px-2.5 py-1.5 text-[11.5px] font-medium text-admin-secondary shadow-[0_1px_2px_rgba(16,24,40,0.03)] lg:gap-1 lg:px-2 lg:py-1 lg:text-[10.5px] xl:gap-1.5 xl:px-2.5 xl:py-1.5 xl:text-[11.5px]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#12b76a] lg:h-1 lg:w-1 xl:h-1.5 xl:w-1.5" />
            {counts.active} {counts.active === 1 ? "client" : "clients"} in
            active care
          </span>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3 lg:gap-2.5 xl:gap-3">
        {summaries.map((summary) => (
          <div
            key={summary.label}
            className="flex items-center justify-between gap-4 rounded-[10px] border border-admin-border bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] lg:gap-3 lg:rounded-[9px] lg:p-3.5 xl:gap-4 xl:rounded-[10px] xl:p-4"
          >
            <div>
              <p className="text-[11px] font-medium text-admin-muted lg:text-[10px] xl:text-[11px]">
                {summary.label}
              </p>
              <p className="mt-2 text-[26px] leading-none font-semibold tracking-[-0.02em] text-admin-ink tabular-nums lg:mt-1.5 lg:text-[22px] xl:mt-2 xl:text-[26px]">
                {summary.value}
              </p>
              <p className="mt-2 text-[11px] text-admin-muted lg:mt-1.5 lg:text-[10px] xl:mt-2 xl:text-[11px]">
                {summary.note}
              </p>
            </div>
            <span
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-[7px] lg:h-8 lg:w-8 xl:h-9 xl:w-9",
                summary.tone,
              )}
            >
              <Icon
                name={summary.icon}
                className="h-4 w-4 lg:h-3.5 lg:w-3.5 xl:h-4 xl:w-4"
              />
            </span>
          </div>
        ))}
      </div>

      <Card className="p-3 lg:p-2.5 xl:p-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-2.5 xl:gap-3">
          <div
            className="flex flex-wrap items-center gap-1"
            role="group"
            aria-label="Filter clients by status"
          >
            {FILTERS.map((entry) => {
              const active = filter === entry;
              const count =
                entry === "All"
                  ? counts.all
                  : entry === "Active"
                    ? counts.active
                    : entry === "New"
                      ? counts.new
                      : counts.onHold;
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
                    {count}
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
              placeholder="Search clients or carers..."
              aria-label="Search clients"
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
        <div className="grid gap-4 md:grid-cols-2 lg:gap-3 xl:gap-4 2xl:grid-cols-3">
          {filtered.map((client) => (
            <article
              key={client.id}
              className="flex flex-col rounded-[10px] border border-admin-border bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors hover:border-admin-border-strong lg:rounded-[9px] lg:p-3.5 xl:rounded-[10px] xl:p-4"
            >
              <div className="flex items-start justify-between gap-3 lg:gap-2 xl:gap-3">
                <div className="flex min-w-0 items-center gap-2.5 lg:gap-2 xl:gap-2.5">
                  <Avatar name={client.name} size="lg" />
                  <div className="min-w-0">
                    <h2 className="truncate text-[14px] leading-tight font-semibold text-admin-ink lg:text-[13px] xl:text-[14px]">
                      {client.name}
                    </h2>
                    <p className="mt-1 text-[11.5px] text-admin-muted lg:mt-0.5 lg:text-[10px] xl:mt-1 xl:text-[11.5px]">
                      {client.age} yrs · {client.suburb}
                    </p>
                  </div>
                </div>
                <ClientStatusPill status={client.status} />
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-3.5 border-t border-admin-divider pt-3.5 lg:mt-3 lg:gap-3 lg:pt-3 xl:mt-4 xl:gap-3.5 xl:pt-3.5">
                <div>
                  <dt className="text-[10px] font-semibold tracking-[0.06em] text-admin-muted uppercase lg:text-[9px] xl:text-[10px]">
                    Service
                  </dt>
                  <dd className="mt-1 text-[12px] leading-snug font-medium text-admin-secondary lg:mt-0.5 lg:text-[11px] xl:mt-1 xl:text-[12px]">
                    {client.service}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold tracking-[0.06em] text-admin-muted uppercase lg:text-[9px] xl:text-[10px]">
                    Primary carer
                  </dt>
                  <dd className="mt-1 flex items-center gap-1.5 text-[12px] font-medium text-admin-secondary lg:mt-0.5 lg:gap-1 lg:text-[11px] xl:mt-1 xl:gap-1.5 xl:text-[12px]">
                    <Avatar name={client.carer} size="sm" />
                    <span className="truncate">{client.carer}</span>
                  </dd>
                </div>
              </dl>

              <div className="mt-4 flex items-center justify-between gap-3 rounded-[7px] border border-admin-border bg-admin-subtle px-3 py-2.5 lg:mt-3 lg:gap-2 lg:px-2.5 lg:py-2 xl:mt-4 xl:gap-3 xl:px-3 xl:py-2.5">
                <span className="flex items-center gap-1.5 text-[11px] text-admin-muted lg:gap-1 xl:gap-1.5">
                  <Icon
                    name="calendar"
                    className="h-3.5 w-3.5 text-admin-faint lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
                  />
                  Next visit
                </span>
                <span className="truncate text-[11.5px] font-semibold text-admin-ink lg:text-[10.5px] xl:text-[11.5px]">
                  {client.nextVisit}
                </span>
              </div>

              <p className="mt-3 text-[10.5px] text-admin-muted lg:mt-2.5 lg:text-[9.5px] xl:mt-3 xl:text-[10.5px]">
                {client.joined}
              </p>
            </article>
          ))}
        </div>
      ) : (
        <Card className="flex flex-col items-center justify-center px-6 py-12 text-center lg:px-5 lg:py-9 xl:px-6 xl:py-12">
          <span className="flex h-10 w-10 items-center justify-center rounded-[8px] border border-admin-border bg-admin-subtle text-admin-muted lg:h-9 lg:w-9 xl:h-10 xl:w-10">
            <Icon
              name="search"
              className="h-4 w-4 lg:h-3.5 lg:w-3.5 xl:h-4 xl:w-4"
            />
          </span>
          <p className="mt-3 text-[14px] font-semibold text-admin-ink lg:mt-2.5 lg:text-[13px] xl:mt-3 xl:text-[14px]">
            {clients.length === 0
              ? "No clients yet"
              : "No clients match your filters"}
          </p>
          <p className="mt-1 max-w-[320px] text-[12px] leading-relaxed text-admin-muted lg:text-[11px] xl:text-[12px]">
            {clients.length === 0
              ? "Clients appear here automatically once a referral is moved to Active."
              : "Try a different name, location or service, or clear the filters to see the full directory."}
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-3.5 cursor-pointer rounded-[7px] border border-admin-border-strong bg-white px-3 py-1.5 text-[11.5px] font-semibold text-admin-secondary transition-colors hover:bg-admin-subtle lg:mt-3 lg:px-2.5 lg:py-1 lg:text-[10.5px] xl:mt-3.5 xl:px-3 xl:py-1.5 xl:text-[11.5px]"
            >
              Clear filters
            </button>
          )}
        </Card>
      )}

      <p className="text-[11px] text-admin-muted lg:text-[10px] xl:text-[11px]">
        Showing {filtered.length} of {clients.length}{" "}
        {clients.length === 1 ? "client" : "clients"}
        {normalizedQuery ? ` for “${query.trim()}”` : ""}.
      </p>
    </div>
  );
}
