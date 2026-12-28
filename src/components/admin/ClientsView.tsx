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
    <div className="space-y-6 lg:space-y-5 xl:space-y-6">
      <ViewHeader
        eyebrow="People & care plans"
        title="Clients"
        description="A directory of recent clients, their primary carers and the next visit on the calendar."
        aside={
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[#e3dccd] bg-white px-4 py-2 text-[12px] font-medium text-brand-text/70 lg:gap-1.5 lg:px-3 lg:py-1.5 lg:text-[10.5px] xl:gap-2 xl:px-4 xl:py-2 xl:text-[12px]">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-sage lg:h-1 lg:w-1 xl:h-1.5 xl:w-1.5" />
            128 clients in active care
          </span>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3 lg:gap-2.5 xl:gap-3">
        {summaries.map((summary) => (
          <div
            key={summary.label}
            className="flex items-center justify-between gap-4 rounded-[20px] border border-[#e7e0d1] bg-white p-4 lg:gap-3 lg:rounded-[16px] lg:p-3.5 xl:gap-4 xl:rounded-[20px] xl:p-4"
          >
            <div>
              <p className="text-[10px] font-semibold tracking-[0.14em] text-brand-muted uppercase lg:text-[9px] lg:tracking-[0.1em] xl:text-[10px] xl:tracking-[0.14em]">
                {summary.label}
              </p>
              <p className="mt-1.5 font-serif text-[28px] leading-none font-semibold text-brand-dark tabular-nums lg:mt-1 lg:text-[23px] xl:mt-1.5 xl:text-[28px]">
                {summary.value}
              </p>
              <p className="mt-1.5 text-[11px] text-brand-muted lg:mt-1 lg:text-[10px] xl:mt-1.5 xl:text-[11px]">
                {summary.note}
              </p>
            </div>
            <span
              className={cn(
                "flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] lg:h-8 lg:w-8 lg:rounded-[11px] xl:h-10 xl:w-10 xl:rounded-[13px]",
                summary.tone,
              )}
            >
              <Icon
                name={summary.icon}
                className="h-[18px] w-[18px] lg:h-4 lg:w-4 xl:h-[18px] xl:w-[18px]"
              />
            </span>
          </div>
        ))}
      </div>

      <div className="rounded-[20px] border border-[#e7e0d1] bg-white p-3 lg:rounded-[16px] lg:p-2.5 xl:rounded-[20px] xl:p-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-2.5 xl:gap-3">
          <div
            className="flex flex-wrap items-center gap-1.5 lg:gap-1 xl:gap-1.5"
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
                    "inline-flex cursor-pointer items-center gap-2 rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-colors lg:gap-1.5 lg:px-2.5 lg:py-1 lg:text-[10.5px] xl:gap-2 xl:px-3.5 xl:py-1.5 xl:text-[12px]",
                    active
                      ? "bg-brand-dark text-brand-cream"
                      : "text-brand-text/65 hover:bg-[#f5f1e7] hover:text-brand-dark",
                  )}
                >
                  {entry}
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[10px] leading-none tabular-nums lg:px-1 lg:py-[1px] lg:text-[9px] xl:px-1.5 xl:py-0.5 xl:text-[10px]",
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

          <div className="relative w-full lg:w-[200px] xl:w-[250px]">
            <Icon
              name="search"
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-brand-muted lg:left-2.5 lg:h-3.5 lg:w-3.5 xl:left-3 xl:h-4 xl:w-4"
            />
            <input
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search clients or carers..."
              aria-label="Search clients"
              className="h-10 w-full rounded-full border border-[#e3dccd] bg-[#fbf9f4] pr-9 pl-9 text-[12.5px] text-brand-text placeholder:text-brand-muted focus:border-brand-dark focus:outline-none lg:h-8 lg:pr-8 lg:pl-8 lg:text-[11px] xl:h-10 xl:pr-9 xl:pl-9 xl:text-[12.5px]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-brand-muted transition-colors hover:bg-[#efe9dc] hover:text-brand-dark lg:right-2 lg:h-5 lg:w-5 xl:right-2.5 xl:h-6 xl:w-6"
              >
                <Icon
                  name="close"
                  className="h-3.5 w-3.5 lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
                />
              </button>
            )}
          </div>
        </div>
      </div>

      {filtered.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2 lg:gap-3 xl:gap-4 2xl:grid-cols-3">
          {filtered.map((client) => (
            <article
              key={client.id}
              className="flex flex-col rounded-[22px] border border-[#e7e0d1] bg-white p-5 transition-colors hover:border-brand-sage lg:rounded-[18px] lg:p-4 xl:rounded-[22px] xl:p-5"
            >
              <div className="flex items-start justify-between gap-3 lg:gap-2 xl:gap-3">
                <div className="flex min-w-0 items-center gap-3 lg:gap-2.5 xl:gap-3">
                  <Avatar name={client.name} size="lg" />
                  <div className="min-w-0">
                    <h2 className="truncate font-serif text-[19px] leading-tight font-semibold text-brand-dark lg:text-[16px] xl:text-[19px]">
                      {client.name}
                    </h2>
                    <p className="mt-1 text-[11.5px] text-brand-muted lg:mt-0.5 lg:text-[10px] xl:mt-1 xl:text-[11.5px]">
                      {client.age} yrs · {client.suburb}
                    </p>
                  </div>
                </div>
                <ClientStatusPill status={client.status} />
              </div>

              <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-[#f0ebe0] pt-4 lg:mt-4 lg:gap-3 lg:pt-3 xl:mt-5 xl:gap-4 xl:pt-4">
                <div>
                  <dt className="text-[10px] font-semibold tracking-[0.14em] text-brand-muted uppercase lg:text-[9px] lg:tracking-[0.1em] xl:text-[10px] xl:tracking-[0.14em]">
                    Service
                  </dt>
                  <dd className="mt-1.5 text-[12px] leading-snug font-medium text-brand-text/80 lg:mt-1 lg:text-[10.5px] xl:mt-1.5 xl:text-[12px]">
                    {client.service}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold tracking-[0.14em] text-brand-muted uppercase lg:text-[9px] lg:tracking-[0.1em] xl:text-[10px] xl:tracking-[0.14em]">
                    Primary carer
                  </dt>
                  <dd className="mt-1.5 flex items-center gap-1.5 text-[12px] font-medium text-brand-text/80 lg:mt-1 lg:gap-1 lg:text-[10.5px] xl:mt-1.5 xl:gap-1.5 xl:text-[12px]">
                    <Avatar
                      name={client.carer}
                      size="sm"
                      className="h-5 w-5 text-[8.5px] lg:h-4 lg:w-4 lg:text-[7.5px] xl:h-5 xl:w-5 xl:text-[8.5px]"
                    />
                    {client.carer}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 flex items-center justify-between gap-3 rounded-[14px] bg-[#faf8f3] px-3.5 py-3 lg:mt-3 lg:gap-2 lg:rounded-[11px] lg:px-3 lg:py-2.5 xl:mt-4 xl:gap-3 xl:rounded-[14px] xl:px-3.5 xl:py-3">
                <span className="flex items-center gap-2 text-[11.5px] text-brand-text/65 lg:gap-1.5 lg:text-[10px] xl:gap-2 xl:text-[11.5px]">
                  <Icon
                    name="calendar"
                    className="h-4 w-4 text-brand-muted lg:h-3.5 lg:w-3.5 xl:h-4 xl:w-4"
                  />
                  Next visit
                </span>
                <span className="text-[12px] font-semibold text-brand-dark lg:text-[10.5px] xl:text-[12px]">
                  {client.nextVisit}
                </span>
              </div>

              <p className="mt-3 text-[10.5px] text-brand-muted lg:mt-2.5 lg:text-[9.5px] xl:mt-3 xl:text-[10.5px]">
                {client.joined}
              </p>
            </article>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-[22px] border border-[#e7e0d1] bg-white px-6 py-14 text-center lg:rounded-[18px] lg:px-5 lg:py-10 xl:rounded-[22px] xl:px-6 xl:py-14">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#f5f1e7] text-brand-muted lg:h-10 lg:w-10 xl:h-12 xl:w-12">
            <Icon
              name="search"
              className="h-5 w-5 lg:h-4 lg:w-4 xl:h-5 xl:w-5"
            />
          </span>
          <p className="mt-4 font-serif text-[20px] font-semibold text-brand-dark lg:mt-3 lg:text-[17px] xl:mt-4 xl:text-[20px]">
            No clients match your filters
          </p>
          <p className="mt-1.5 max-w-[320px] text-[12.5px] leading-relaxed text-brand-text/60 lg:text-[11px] xl:text-[12.5px]">
            Try a different name, suburb or service, or clear the filters to
            see the full directory.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-4 cursor-pointer rounded-full border border-[#e3dccd] bg-white px-4 py-2 text-[12px] font-semibold text-brand-dark transition-colors hover:bg-[#faf7f1] lg:mt-3 lg:px-3.5 lg:py-1.5 lg:text-[10.5px] xl:mt-4 xl:px-4 xl:py-2 xl:text-[12px]"
          >
            Clear filters
          </button>
        </div>
      )}

      <p className="text-[11.5px] text-brand-muted lg:text-[10.5px] xl:text-[11.5px]">
        Showing {filtered.length} of {clients.length} recent clients
        {normalizedQuery ? ` for “${query.trim()}”` : ""}.
      </p>
    </div>
  );
}
