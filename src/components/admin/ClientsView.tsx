"use client";

import { useState } from "react";
import type { AdminClient, ClientStatus } from "@/data/admin";
import Icon from "./icons";
import {
  Avatar,
  ClientStatusPill,
  ViewHeader,
  cn,
} from "./AdminUi";

type ClientFilter = ClientStatus | "All";

const FILTERS: ClientFilter[] = ["All", "Active", "New", "On hold"];

export default function ClientsView({ clients }: { clients: AdminClient[] }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ClientFilter>("All");

  const normalizedQuery = query.trim().toLowerCase();
  const filtered = clients.filter((client) => {
    const matchesStatus = filter === "All" || client.status === filter;
    const haystack =
      `${client.name} ${client.suburb} ${client.service} ${client.carer} ${client.status}`.toLowerCase();
    return matchesStatus && haystack.includes(normalizedQuery);
  });

  const activeCount = clients.filter(
    (client) => client.status === "Active",
  ).length;
  const newCount = clients.filter((client) => client.status === "New").length;
  const onHoldCount = clients.filter(
    (client) => client.status === "On hold",
  ).length;

  const summaries = [
    {
      label: "Active in view",
      value: activeCount,
      note: "Receiving regular support",
      tone: "bg-[#e3efe7] text-[#1f574b]",
      icon: "check" as const,
    },
    {
      label: "New this fortnight",
      value: newCount,
      note: "First visits scheduled",
      tone: "bg-[#f5edd8] text-[#786224]",
      icon: "users" as const,
    },
    {
      label: "On hold",
      value: onHoldCount,
      note: "Review before resuming",
      tone: "bg-[#f4e4de] text-[#8a4a35]",
      icon: "clock" as const,
    },
  ];

  const clearFilters = () => {
    setQuery("");
    setFilter("All");
  };

  return (
    <div className="space-y-6">
      <ViewHeader
        eyebrow="People & care plans"
        title="Clients"
        description="A directory of recent clients, their primary carers and the next visit on the calendar."
        aside={
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[#e3dccd] bg-white px-4 py-2 text-[12px] font-medium text-brand-text/70">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-sage" />
            128 clients in active care
          </span>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        {summaries.map((summary) => (
          <div
            key={summary.label}
            className="flex items-center justify-between gap-4 rounded-[20px] border border-[#e7e0d1] bg-white p-4"
          >
            <div>
              <p className="text-[10px] font-semibold tracking-[0.14em] text-brand-muted uppercase">
                {summary.label}
              </p>
              <p className="mt-1.5 font-serif text-[28px] leading-none font-semibold text-brand-dark tabular-nums">
                {summary.value}
              </p>
              <p className="mt-1.5 text-[11px] text-brand-muted">
                {summary.note}
              </p>
            </div>
            <span
              className={cn(
                "flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px]",
                summary.tone,
              )}
            >
              <Icon name={summary.icon} className="h-[18px] w-[18px]" />
            </span>
          </div>
        ))}
      </div>

      <div className="rounded-[20px] border border-[#e7e0d1] bg-white p-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Filter clients by status"
          >
            {FILTERS.map((entry) => {
              const active = filter === entry;
              const count =
                entry === "All"
                  ? clients.length
                  : clients.filter((client) => client.status === entry).length;
              return (
                <button
                  key={entry}
                  type="button"
                  onClick={() => setFilter(entry)}
                  aria-pressed={active}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-2 rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-colors",
                    active
                      ? "bg-brand-dark text-brand-cream"
                      : "text-brand-text/65 hover:bg-[#f5f1e7] hover:text-brand-dark",
                  )}
                >
                  {entry}
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[10px] leading-none tabular-nums",
                      active
                        ? "bg-white/15 text-brand-cream"
                        : "bg-[#f2ede2] text-brand-text/60",
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-[250px]">
            <Icon
              name="search"
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-brand-muted"
            />
            <input
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search clients or carers..."
              aria-label="Search clients"
              className="h-10 w-full rounded-full border border-[#e3dccd] bg-[#fbf9f4] pr-9 pl-9 text-[12.5px] text-brand-text placeholder:text-brand-muted focus:border-brand-dark focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-brand-muted transition-colors hover:bg-[#efe9dc] hover:text-brand-dark"
              >
                <Icon name="close" className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {filtered.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {filtered.map((client) => (
            <article
              key={client.id}
              className="flex flex-col rounded-[22px] border border-[#e7e0d1] bg-white p-5 transition-colors hover:border-brand-sage"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={client.name} size="lg" />
                  <div className="min-w-0">
                    <h2 className="truncate font-serif text-[19px] leading-tight font-semibold text-brand-dark">
                      {client.name}
                    </h2>
                    <p className="mt-1 text-[11.5px] text-brand-muted">
                      {client.age} yrs · {client.suburb}
                    </p>
                  </div>
                </div>
                <ClientStatusPill status={client.status} />
              </div>

              <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-[#f0ebe0] pt-4">
                <div>
                  <dt className="text-[10px] font-semibold tracking-[0.14em] text-brand-muted uppercase">
                    Service
                  </dt>
                  <dd className="mt-1.5 text-[12px] leading-snug font-medium text-brand-text/80">
                    {client.service}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold tracking-[0.14em] text-brand-muted uppercase">
                    Primary carer
                  </dt>
                  <dd className="mt-1.5 flex items-center gap-1.5 text-[12px] font-medium text-brand-text/80">
                    <Avatar
                      name={client.carer}
                      size="sm"
                      className="h-5 w-5 text-[8.5px]"
                    />
                    {client.carer}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 flex items-center justify-between gap-3 rounded-[14px] bg-[#faf8f3] px-3.5 py-3">
                <span className="flex items-center gap-2 text-[11.5px] text-brand-text/65">
                  <Icon name="calendar" className="h-4 w-4 text-brand-muted" />
                  Next visit
                </span>
                <span className="text-[12px] font-semibold text-brand-dark">
                  {client.nextVisit}
                </span>
              </div>

              <p className="mt-3 text-[10.5px] text-brand-muted">
                {client.joined}
              </p>
            </article>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-[22px] border border-[#e7e0d1] bg-white px-6 py-14 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#f5f1e7] text-brand-muted">
            <Icon name="search" className="h-5 w-5" />
          </span>
          <p className="mt-4 font-serif text-[20px] font-semibold text-brand-dark">
            No clients match your filters
          </p>
          <p className="mt-1.5 max-w-[320px] text-[12.5px] leading-relaxed text-brand-text/60">
            Try a different name, suburb or service, or clear the filters to
            see the full directory.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-4 cursor-pointer rounded-full border border-[#e3dccd] bg-white px-4 py-2 text-[12px] font-semibold text-brand-dark transition-colors hover:bg-[#faf7f1]"
          >
            Clear filters
          </button>
        </div>
      )}

      <p className="text-[11.5px] text-brand-muted">
        Showing {filtered.length} of {clients.length} recent clients
        {normalizedQuery ? ` for “${query.trim()}”` : ""}.
      </p>
    </div>
  );
}
