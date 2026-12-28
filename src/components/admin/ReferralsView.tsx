"use client";

import { useEffect, useState } from "react";
import type { AdminReferral, ReferralStatus } from "@/data/admin";
import Icon from "./icons";
import {
  Avatar,
  Card,
  ReferralStatusPill,
  ViewHeader,
  cn,
} from "./AdminUi";

type ReferralFilter = ReferralStatus | "All";

const STATUSES: ReferralStatus[] = ["New", "In review", "Scheduled", "Active"];
const FILTERS: ReferralFilter[] = ["All", ...STATUSES];

const NEXT_STATUS: Record<ReferralStatus, ReferralStatus | null> = {
  New: "In review",
  "In review": "Scheduled",
  Scheduled: "Active",
  Active: null,
};

const STEP_COPY: Record<ReferralStatus, string> = {
  New: "Enquiry received",
  "In review": "Needs and eligibility checked",
  Scheduled: "First visit booked",
  Active: "Care plan underway",
};

interface ReferralsViewProps {
  referrals: AdminReferral[];
  query: string;
  onQueryChange: (value: string) => void;
  statusFilter: ReferralFilter;
  onStatusFilterChange: (status: ReferralFilter) => void;
  onStatusChange: (ref: string, status: ReferralStatus) => void;
}

export default function ReferralsView({
  referrals,
  query,
  onQueryChange,
  statusFilter,
  onStatusFilterChange,
  onStatusChange,
}: ReferralsViewProps) {
  const [selectedRef, setSelectedRef] = useState<string | null>(null);

  const selected = selectedRef
    ? referrals.find((referral) => referral.ref === selectedRef) ?? null
    : null;

  useEffect(() => {
    if (!selectedRef) return;

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedRef(null);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKey);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [selectedRef]);

  const counts = {
    All: referrals.length,
    New: referrals.filter((referral) => referral.status === "New").length,
    "In review": referrals.filter(
      (referral) => referral.status === "In review",
    ).length,
    Scheduled: referrals.filter(
      (referral) => referral.status === "Scheduled",
    ).length,
    Active: referrals.filter((referral) => referral.status === "Active").length,
  } satisfies Record<ReferralFilter, number>;

  const normalizedQuery = query.trim().toLowerCase();
  const filtered = referrals.filter((referral) => {
    const matchesStatus =
      statusFilter === "All" || referral.status === statusFilter;
    const haystack =
      `${referral.client} ${referral.ref} ${referral.service} ${referral.referrer} ${referral.suburb} ${referral.phone}`.toLowerCase();
    return matchesStatus && haystack.includes(normalizedQuery);
  });

  const clearFilters = () => {
    onQueryChange("");
    onStatusFilterChange("All");
  };

  const showReviewBanner = counts.New > 0 && statusFilter !== "New";

  return (
    <div className="space-y-6">
      <ViewHeader
        eyebrow="Intake & onboarding"
        title="Referrals"
        description="Track every new enquiry from first contact through to active care, and keep referrers updated along the way."
      />

      {showReviewBanner && (
        <div className="admin-rise-in flex flex-col gap-4 rounded-[20px] bg-[linear-gradient(120deg,#164e4a_0%,#0f3c38_100%)] p-5 text-brand-cream shadow-[0_10px_26px_rgba(22,78,74,0.14)] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] bg-white/10 text-[#e4d3a3]">
              <Icon name="note" className="h-[18px] w-[18px]" />
            </span>
            <div>
              <p className="text-[13.5px] font-semibold text-brand-cream">
                {counts.New} new {counts.New === 1 ? "referral needs" : "referrals need"} a
                first review
              </p>
              <p className="mt-0.5 text-[12px] text-[#d5e4dc]/70">
                Review details, confirm eligibility and assign a coordinator.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              onQueryChange("");
              onStatusFilterChange("New");
            }}
            className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 self-start rounded-full bg-brand-cream px-4 text-[12px] font-semibold text-brand-dark transition-colors hover:bg-white sm:self-auto"
          >
            Review new
            <Icon name="arrowRight" className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-[#f0ebe0] p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Filter referrals by status"
          >
            {FILTERS.map((filter) => {
              const active = statusFilter === filter;
              return (
                <button
                  key={filter}
                  type="button"
                  onClick={() => onStatusFilterChange(filter)}
                  aria-pressed={active}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-2 rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-colors",
                    active
                      ? "bg-brand-dark text-brand-cream"
                      : "text-brand-text/65 hover:bg-[#f5f1e7] hover:text-brand-dark",
                  )}
                >
                  {filter}
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[10px] leading-none tabular-nums",
                      active
                        ? "bg-white/15 text-brand-cream"
                        : "bg-[#f2ede2] text-brand-text/60",
                    )}
                  >
                    {counts[filter]}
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
              onChange={(event) => onQueryChange(event.target.value)}
              placeholder="Search referrals..."
              aria-label="Search referrals"
              className="h-10 w-full rounded-full border border-[#e3dccd] bg-[#fbf9f4] pr-9 pl-9 text-[12.5px] text-brand-text placeholder:text-brand-muted focus:border-brand-dark focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => onQueryChange("")}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-brand-muted transition-colors hover:bg-[#efe9dc] hover:text-brand-dark"
              >
                <Icon name="close" className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {filtered.length > 0 ? (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[820px] text-left">
                <thead>
                  <tr className="border-b border-[#f0ebe0] bg-[#faf8f3] text-[10px] font-semibold tracking-[0.14em] text-brand-muted/90 uppercase">
                    <th scope="col" className="px-5 py-3 font-semibold">
                      Client
                    </th>
                    <th scope="col" className="px-5 py-3 font-semibold">
                      Service
                    </th>
                    <th scope="col" className="px-5 py-3 font-semibold">
                      Referrer
                    </th>
                    <th scope="col" className="px-5 py-3 font-semibold">
                      Received
                    </th>
                    <th scope="col" className="px-5 py-3 font-semibold">
                      Status
                    </th>
                    <th scope="col" className="px-5 py-3">
                      <span className="sr-only">Open details</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((referral) => (
                    <tr
                      key={referral.ref}
                      onClick={() => setSelectedRef(referral.ref)}
                      className="cursor-pointer border-b border-[#f4efe5] transition-colors last:border-0 hover:bg-[#faf7f1]"
                    >
                      <td className="px-5 py-3.5">
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            setSelectedRef(referral.ref);
                          }}
                          className="group flex cursor-pointer items-center gap-3 text-left"
                        >
                          <Avatar name={referral.client} size="md" />
                          <span className="min-w-0">
                            <span className="block text-[13px] font-semibold text-brand-text transition-colors group-hover:text-brand-dark">
                              {referral.client}
                            </span>
                            <span className="mt-0.5 block text-[11px] text-brand-muted">
                              {referral.ref} · {referral.suburb}
                            </span>
                          </span>
                        </button>
                      </td>
                      <td className="px-5 py-3.5 text-[12.5px] text-brand-text/75">
                        {referral.service}
                      </td>
                      <td className="max-w-[190px] px-5 py-3.5 text-[12px] text-brand-text/65">
                        {referral.referrer}
                      </td>
                      <td className="px-5 py-3.5 text-[11.5px] whitespace-nowrap text-brand-muted">
                        {referral.received}
                      </td>
                      <td className="px-5 py-3.5">
                        <ReferralStatusPill status={referral.status} />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            setSelectedRef(referral.ref);
                          }}
                          aria-label={`Open referral details for ${referral.client}`}
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-brand-muted transition-colors hover:bg-[#f1ece1] hover:text-brand-dark"
                        >
                          <Icon name="chevronRight" className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-[#f0ebe0] md:hidden">
              {filtered.map((referral) => (
                <button
                  key={referral.ref}
                  type="button"
                  onClick={() => setSelectedRef(referral.ref)}
                  className="flex w-full cursor-pointer flex-col gap-2.5 p-4 text-left transition-colors hover:bg-[#faf7f1]"
                >
                  <span className="flex items-center gap-3">
                    <Avatar name={referral.client} size="md" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold text-brand-text">
                        {referral.client}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-brand-muted">
                        {referral.ref} · {referral.suburb}
                      </span>
                    </span>
                    <Icon
                      name="chevronRight"
                      className="h-4 w-4 shrink-0 text-brand-muted"
                    />
                  </span>
                  <span className="text-[12px] text-brand-text/70">
                    {referral.service}
                  </span>
                  <span className="flex items-center justify-between gap-3">
                    <ReferralStatusPill status={referral.status} />
                    <span className="text-[11px] text-brand-muted">
                      {referral.received}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#f5f1e7] text-brand-muted">
              <Icon name="search" className="h-5 w-5" />
            </span>
            <p className="mt-4 font-serif text-[20px] font-semibold text-brand-dark">
              No referrals match your filters
            </p>
            <p className="mt-1.5 max-w-[320px] text-[12.5px] leading-relaxed text-brand-text/60">
              Try a different name or service, or clear the filters to see all
              referrals.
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
      </Card>

      <p className="text-[11.5px] text-brand-muted">
        Showing {filtered.length} of {referrals.length} referrals
        {normalizedQuery ? ` for “${query.trim()}”` : ""}.
      </p>

      {selected && (
        <div
          className="fixed inset-0 z-[60] flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="referral-drawer-title"
        >
          <button
            type="button"
            aria-label="Close referral details"
            onClick={() => setSelectedRef(null)}
            className="admin-fade-in absolute inset-0 cursor-default bg-[#0b2f2c]/45 backdrop-blur-sm"
          />
          <div className="admin-slide-in relative flex h-full w-full max-w-[440px] flex-col bg-[#fbf9f4] shadow-[-20px_0_60px_rgba(11,47,44,0.18)]">
            <div className="flex items-start justify-between gap-4 border-b border-[#eee8dc] bg-white px-6 py-5">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold tracking-[0.16em] text-brand-muted uppercase">
                  {selected.ref} · Referral
                </p>
                <h2
                  id="referral-drawer-title"
                  className="mt-1.5 font-serif text-[26px] leading-tight font-semibold text-brand-dark"
                >
                  {selected.client}
                </h2>
                <div className="mt-2.5">
                  <ReferralStatusPill status={selected.status} />
                </div>
              </div>
              <button
                type="button"
                autoFocus
                onClick={() => setSelectedRef(null)}
                aria-label="Close referral details"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#e7e0d1] text-brand-text/60 transition-colors hover:bg-[#faf7f1] hover:text-brand-dark"
              >
                <Icon name="close" className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
              <section className="rounded-2xl border border-[#e9e2d4] bg-white p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[#e3efe7] text-[#1f574b]">
                      <Icon name="phone" className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold tracking-[0.14em] text-brand-muted uppercase">
                        Phone
                      </p>
                      <a
                        href={`tel:${selected.phone.replace(/\s+/g, "")}`}
                        className="text-[13px] font-semibold text-brand-dark hover:underline"
                      >
                        {selected.phone}
                      </a>
                    </div>
                  </div>
                  <span className="flex items-center gap-1.5 rounded-full bg-[#f6f2e9] px-2.5 py-1 text-[11px] font-medium text-brand-text/70">
                    <Icon name="pin" className="h-3.5 w-3.5 text-brand-muted" />
                    {selected.suburb}
                  </span>
                </div>
              </section>

              <section>
                <h3 className="text-[10px] font-semibold tracking-[0.16em] text-brand-muted uppercase">
                  Referral details
                </h3>
                <dl className="mt-2.5 divide-y divide-[#f0ebe0] rounded-2xl border border-[#e9e2d4] bg-white px-4 text-[12.5px]">
                  <div className="flex items-start justify-between gap-4 py-3">
                    <dt className="text-brand-muted">Service</dt>
                    <dd className="max-w-[230px] text-right font-semibold text-brand-text">
                      {selected.service}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4 py-3">
                    <dt className="shrink-0 text-brand-muted">Referrer</dt>
                    <dd className="max-w-[250px] text-right font-medium text-brand-text/80">
                      {selected.referrer}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4 py-3">
                    <dt className="text-brand-muted">Received</dt>
                    <dd className="text-right font-medium text-brand-text/80">
                      {selected.received}
                    </dd>
                  </div>
                </dl>
              </section>

              <section>
                <h3 className="text-[10px] font-semibold tracking-[0.16em] text-brand-muted uppercase">
                  Coordinator notes
                </h3>
                <p className="mt-2.5 rounded-2xl border border-[#e9e2d4] bg-white p-4 text-[12.5px] leading-relaxed text-brand-text/75">
                  {selected.note}
                </p>
              </section>

              <section>
                <h3 className="text-[10px] font-semibold tracking-[0.16em] text-brand-muted uppercase">
                  Referral progress
                </h3>
                <ol className="mt-3">
                  {STATUSES.map((status, index) => {
                    const currentIndex = STATUSES.indexOf(selected.status);
                    const done = index < currentIndex;
                    const current = index === currentIndex;
                    return (
                      <li key={status} className="flex gap-3">
                        <div className="flex flex-col items-center">
                          <span
                            className={cn(
                              "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold",
                              done
                                ? "border-brand-dark bg-brand-dark text-brand-cream"
                                : current
                                  ? "border-brand-gold bg-[#f5edd8] text-[#786224]"
                                  : "border-[#ddd5c5] bg-white text-brand-muted/70",
                            )}
                          >
                            {done ? (
                              <Icon name="check" className="h-3.5 w-3.5" />
                            ) : (
                              index + 1
                            )}
                          </span>
                          {index < STATUSES.length - 1 && (
                            <span
                              className={cn(
                                "my-1 w-px flex-1",
                                index < currentIndex
                                  ? "bg-brand-dark/40"
                                  : "bg-[#e7e0d1]",
                              )}
                            />
                          )}
                        </div>
                        <div
                          className={cn(
                            "pb-5",
                            index === STATUSES.length - 1 && "pb-1",
                          )}
                        >
                          <p
                            className={cn(
                              "text-[12.5px] font-semibold",
                              current
                                ? "text-brand-dark"
                                : done
                                  ? "text-brand-text/75"
                                  : "text-brand-muted/70",
                            )}
                          >
                            {status}
                          </p>
                          <p className="mt-0.5 text-[11px] text-brand-muted">
                            {STEP_COPY[status]}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </section>
            </div>

            <div className="border-t border-[#eee8dc] bg-white px-6 py-4">
              {NEXT_STATUS[selected.status] ? (
                <button
                  type="button"
                  onClick={() =>
                    onStatusChange(
                      selected.ref,
                      NEXT_STATUS[selected.status] as ReferralStatus,
                    )
                  }
                  className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand-dark px-4 text-[13px] font-semibold text-brand-cream transition-colors hover:bg-brand-darkHover"
                >
                  Move to {NEXT_STATUS[selected.status]}
                  <Icon name="arrowRight" className="h-4 w-4" />
                </button>
              ) : (
                <div className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#e3efe7] text-[13px] font-semibold text-[#1f574b]">
                  <Icon name="check" className="h-4 w-4" />
                  Care plan active
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
