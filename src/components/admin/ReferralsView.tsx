"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import type { AdminReferral, ReferralStatus } from "@/data/admin";
import {
  ApiError,
  errorMessage,
  getReferralDetail,
  type ReferralDetail,
  type ReferralEvent,
} from "@/lib/api";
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
  onStatusChange: (ref: string, status: ReferralStatus) => Promise<boolean>;
  onSendMessage: (ref: string, body: string) => Promise<boolean>;
}

function describeEvent(event: ReferralEvent): string {
  if (event.eventType === "created") return "Referral created";
  if (event.eventType === "status_changed") {
    return `Status moved${event.toStatus ? ` to ${event.toStatus.replace("_", " ")}` : ""}`;
  }
  if (event.eventType === "reply_sent") return "Coordinator reply sent";
  return event.eventType.replace(/_/g, " ");
}

export default function ReferralsView({
  referrals,
  query,
  onQueryChange,
  statusFilter,
  onStatusFilterChange,
  onStatusChange,
  onSendMessage,
}: ReferralsViewProps) {
  const router = useRouter();
  const [selectedRef, setSelectedRef] = useState<string | null>(null);
  const [detail, setDetail] = useState<ReferralDetail | null>(null);
  const [detailError, setDetailError] = useState<{
    ref: string;
    message: string;
  } | null>(null);
  const [detailRefresh, setDetailRefresh] = useState(0);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [reply, setReply] = useState("");
  const [replyError, setReplyError] = useState<string | null>(null);
  const [sendingReply, setSendingReply] = useState(false);

  const currentDetail =
    detail && detail.referral.ref === selectedRef ? detail : null;
  const selected = selectedRef
    ? (currentDetail?.referral ??
      referrals.find((referral) => referral.ref === selectedRef) ??
      null)
    : null;
  const detailErrorMessage =
    selectedRef && detailError?.ref === selectedRef
      ? detailError.message
      : null;
  const detailLoading =
    selectedRef !== null && !currentDetail && detailErrorMessage === null;

  const openReferral = (ref: string) => {
    setDetail(null);
    setDetailError(null);
    setReply("");
    setReplyError(null);
    setSelectedRef(ref);
  };

  const retryDetail = () => {
    setDetailError(null);
    setDetailRefresh((value) => value + 1);
  };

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

  useEffect(() => {
    if (!selectedRef) return;
    let cancelled = false;
    getReferralDetail(selectedRef)
      .then((result) => {
        if (cancelled) return;
        setDetail(result);
        setDetailError(null);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 401) {
          router.replace("/admin/login");
          router.refresh();
          return;
        }
        setDetailError({ ref: selectedRef, message: errorMessage(error) });
      });
    return () => {
      cancelled = true;
    };
  }, [selectedRef, detailRefresh, router]);

  const handleAdvanceStatus = async () => {
    if (!selected || updatingStatus) return;
    const next = NEXT_STATUS[selected.status];
    if (!next) return;
    setUpdatingStatus(true);
    try {
      const ok = await onStatusChange(selected.ref, next);
      if (ok) setDetailRefresh((value) => value + 1);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleReplySubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selected) return;
    if (!reply.trim()) {
      setReplyError("Write a message before sending.");
      return;
    }
    setSendingReply(true);
    setReplyError(null);
    try {
      const ok = await onSendMessage(selected.ref, reply.trim());
      if (ok) {
        setReply("");
        setDetailRefresh((value) => value + 1);
      }
    } finally {
      setSendingReply(false);
    }
  };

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
    <div className="space-y-5 lg:space-y-4 xl:space-y-5">
      <ViewHeader
        eyebrow="Intake & onboarding"
        title="Referrals"
        description="Track every new enquiry from first contact through to active care, and keep referrers updated along the way."
      />

      {showReviewBanner && (
        <div className="admin-rise-in flex flex-col gap-3 rounded-[10px] border border-[#c9e2dc] bg-[#f0f8f6] p-4 sm:flex-row sm:items-center sm:justify-between lg:gap-3 lg:rounded-[9px] lg:p-3.5 xl:rounded-[10px] xl:p-4">
          <div className="flex items-start gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px] bg-brand-dark/10 text-brand-dark lg:h-7 lg:w-7 xl:h-8 xl:w-8">
              <Icon
                name="note"
                className="h-4 w-4 lg:h-3.5 lg:w-3.5 xl:h-4 xl:w-4"
              />
            </span>
            <div>
              <p className="text-[12.5px] font-semibold text-[#102a27] lg:text-[11.5px] xl:text-[12.5px]">
                {counts.New} new{" "}
                {counts.New === 1 ? "referral needs" : "referrals need"} a first
                review
              </p>
              <p className="mt-0.5 text-[11.5px] text-[#4b6b66] lg:text-[10.5px] xl:text-[11.5px]">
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
            className="inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 self-start rounded-[7px] bg-brand-dark px-3 text-[11.5px] font-semibold text-white transition-colors hover:bg-brand-darkHover sm:self-auto lg:h-7 lg:gap-1 lg:px-2.5 lg:text-[10.5px] xl:h-8 xl:px-3 xl:text-[11.5px]"
          >
            Review new
            <Icon
              name="arrowRight"
              className="h-3.5 w-3.5 lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
            />
          </button>
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-admin-border p-3.5 sm:p-4 lg:flex-row lg:items-center lg:justify-between lg:gap-2.5 lg:p-3 xl:gap-3 xl:p-3.5">
          <div
            className="flex flex-wrap items-center gap-1"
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
                    "inline-flex cursor-pointer items-center gap-1.5 rounded-[6px] px-2.5 py-1.5 text-[11.5px] font-medium transition-colors lg:gap-1 lg:px-2 lg:py-1 lg:text-[10.5px] xl:gap-1.5 xl:px-2.5 xl:py-1.5 xl:text-[11.5px]",
                    active
                      ? "bg-brand-dark text-white"
                      : "text-admin-muted hover:bg-admin-elevated hover:text-admin-ink",
                  )}
                >
                  {filter}
                  <span
                    className={cn(
                      "rounded-[4px] px-1.5 py-0.5 text-[10px] leading-none font-medium tabular-nums lg:px-1 lg:text-[9px] xl:px-1.5 xl:text-[10px]",
                      active
                        ? "bg-white/15 text-white"
                        : "bg-admin-elevated text-admin-muted",
                    )}
                  >
                    {counts[filter]}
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
              onChange={(event) => onQueryChange(event.target.value)}
              placeholder="Search referrals..."
              aria-label="Search referrals"
              className="h-9 w-full rounded-[7px] border border-admin-border-strong bg-white pr-8 pl-8 text-[12px] text-admin-secondary placeholder:text-admin-faint transition-colors focus:border-brand-dark focus:ring-2 focus:ring-brand-dark/10 focus:outline-none lg:h-8 lg:pr-7 lg:pl-7 lg:text-[11px] xl:h-9 xl:pr-8 xl:pl-8 xl:text-[12px]"
            />
            {query && (
              <button
                type="button"
                onClick={() => onQueryChange("")}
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

        {filtered.length > 0 ? (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[820px] text-left lg:min-w-[680px] xl:min-w-[800px]">
                <thead>
                  <tr className="border-b border-admin-border bg-admin-subtle text-[10.5px] font-semibold tracking-[0.06em] text-admin-muted uppercase lg:text-[9.5px] xl:text-[10.5px]">
                    <th
                      scope="col"
                      className="px-4 py-2.5 font-semibold lg:px-3 lg:py-2 xl:px-4 xl:py-2.5"
                    >
                      Client
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-2.5 font-semibold lg:px-3 lg:py-2 xl:px-4 xl:py-2.5"
                    >
                      Service
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-2.5 font-semibold lg:px-3 lg:py-2 xl:px-4 xl:py-2.5"
                    >
                      Referrer
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-2.5 font-semibold lg:px-3 lg:py-2 xl:px-4 xl:py-2.5"
                    >
                      Received
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-2.5 font-semibold lg:px-3 lg:py-2 xl:px-4 xl:py-2.5"
                    >
                      Status
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-2.5 lg:px-3 lg:py-2 xl:px-4 xl:py-2.5"
                    >
                      <span className="sr-only">Open details</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((referral) => (
                    <tr
                      key={referral.ref}
                      onClick={() => openReferral(referral.ref)}
                      className="cursor-pointer border-b border-admin-divider transition-colors last:border-0 hover:bg-admin-subtle"
                    >
                      <td className="px-4 py-3 lg:px-3 lg:py-2.5 xl:px-4 xl:py-3">
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            openReferral(referral.ref);
                          }}
                          className="group flex cursor-pointer items-center gap-2.5 text-left lg:gap-2 xl:gap-2.5"
                        >
                          <Avatar name={referral.client} size="md" />
                          <span className="min-w-0">
                            <span className="block text-[12.5px] font-medium text-admin-ink transition-colors group-hover:text-brand-dark lg:text-[11.5px] xl:text-[12.5px]">
                              {referral.client}
                            </span>
                            <span className="mt-0.5 block text-[11px] text-admin-muted lg:text-[10px] xl:text-[11px]">
                              {referral.ref} · {referral.suburb}
                            </span>
                          </span>
                        </button>
                      </td>
                      <td className="px-4 py-3 text-[12px] text-admin-muted lg:px-3 lg:py-2.5 lg:text-[11px] xl:px-4 xl:py-3 xl:text-[12px]">
                        {referral.service}
                      </td>
                      <td className="max-w-[190px] px-4 py-3 text-[11.5px] text-admin-muted lg:max-w-[150px] lg:px-3 lg:py-2.5 lg:text-[10.5px] xl:max-w-[190px] xl:px-4 xl:py-3 xl:text-[11.5px]">
                        {referral.referrer}
                      </td>
                      <td className="px-4 py-3 text-[11px] whitespace-nowrap text-admin-muted lg:px-3 lg:py-2.5 lg:text-[10px] xl:px-4 xl:py-3 xl:text-[11px]">
                        {referral.received}
                      </td>
                      <td className="px-4 py-3 lg:px-3 lg:py-2.5 xl:px-4 xl:py-3">
                        <ReferralStatusPill status={referral.status} />
                      </td>
                      <td className="px-4 py-3 text-right lg:px-3 lg:py-2.5 xl:px-4 xl:py-3">
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            openReferral(referral.ref);
                          }}
                          aria-label={`Open referral details for ${referral.client}`}
                          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[6px] text-admin-muted transition-colors hover:bg-admin-elevated hover:text-admin-ink lg:h-6 lg:w-6 xl:h-7 xl:w-7"
                        >
                          <Icon
                            name="chevronRight"
                            className="h-3.5 w-3.5 lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
                          />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-admin-divider md:hidden">
              {filtered.map((referral) => (
                <button
                  key={referral.ref}
                  type="button"
                  onClick={() => openReferral(referral.ref)}
                  className="flex w-full cursor-pointer flex-col gap-2.5 p-4 text-left transition-colors hover:bg-admin-subtle"
                >
                  <span className="flex items-center gap-2.5">
                    <Avatar name={referral.client} size="md" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px] font-medium text-admin-ink">
                        {referral.client}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-admin-muted">
                        {referral.ref} · {referral.suburb}
                      </span>
                    </span>
                    <Icon
                      name="chevronRight"
                      className="h-4 w-4 shrink-0 text-admin-faint"
                    />
                  </span>
                  <span className="text-[12px] text-admin-muted">
                    {referral.service}
                  </span>
                  <span className="flex items-center justify-between gap-3">
                    <ReferralStatusPill status={referral.status} />
                    <span className="text-[11px] text-admin-muted">
                      {referral.received}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center lg:px-5 lg:py-9 xl:px-6 xl:py-12">
            <span className="flex h-10 w-10 items-center justify-center rounded-[8px] border border-admin-border bg-admin-subtle text-admin-muted lg:h-9 lg:w-9 xl:h-10 xl:w-10">
              <Icon
                name="search"
                className="h-4 w-4 lg:h-3.5 lg:w-3.5 xl:h-4 xl:w-4"
              />
            </span>
            <p className="mt-3 text-[14px] font-semibold text-admin-ink lg:mt-2.5 lg:text-[13px] xl:mt-3 xl:text-[14px]">
              {referrals.length === 0
                ? "No referrals yet"
                : "No referrals match your filters"}
            </p>
            <p className="mt-1 max-w-[320px] text-[12px] leading-relaxed text-admin-muted lg:text-[11px] xl:text-[12px]">
              {referrals.length === 0
                ? "New enquiries from the public site or added by the team will appear here for review."
                : "Try a different name or service, or clear the filters to see all referrals."}
            </p>
            {(normalizedQuery.length > 0 || statusFilter !== "All") && (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-3.5 cursor-pointer rounded-[7px] border border-admin-border-strong bg-white px-3 py-1.5 text-[11.5px] font-semibold text-admin-secondary transition-colors hover:bg-admin-subtle lg:mt-3 lg:px-2.5 lg:py-1 lg:text-[10.5px] xl:mt-3.5 xl:px-3 xl:py-1.5 xl:text-[11.5px]"
              >
                Clear filters
              </button>
            )}
          </div>
        )}
      </Card>

      <p className="text-[11px] text-admin-muted lg:text-[10px] xl:text-[11px]">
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
            className="admin-fade-in absolute inset-0 cursor-default bg-[#0b1f1d]/40 backdrop-blur-sm"
          />
          <div className="admin-slide-in relative flex h-full w-full max-w-[420px] flex-col border-l border-admin-border bg-admin-subtle shadow-[-16px_0_48px_rgba(16,24,40,0.16)] lg:max-w-[380px] xl:max-w-[420px]">
            <div className="flex items-start justify-between gap-4 border-b border-admin-border bg-white px-5 py-4 lg:gap-3 lg:px-4 lg:py-3.5 xl:gap-4 xl:px-5 xl:py-4">
              <div className="min-w-0">
                <p className="text-[10.5px] font-semibold tracking-[0.08em] text-admin-muted uppercase lg:text-[9.5px] xl:text-[10.5px]">
                  {selected.ref} · Referral
                </p>
                <h2
                  id="referral-drawer-title"
                  className="mt-1.5 text-[20px] leading-tight font-semibold tracking-[-0.01em] text-admin-ink lg:mt-1 lg:text-[17px] xl:mt-1.5 xl:text-[20px]"
                >
                  {selected.client}
                </h2>
                <div className="mt-2.5 lg:mt-2 xl:mt-2.5">
                  <ReferralStatusPill status={selected.status} />
                </div>
              </div>
              <button
                type="button"
                autoFocus
                onClick={() => setSelectedRef(null)}
                aria-label="Close referral details"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[7px] border border-admin-border bg-white text-admin-muted transition-colors hover:bg-admin-subtle hover:text-admin-secondary lg:h-7 lg:w-7 xl:h-8 xl:w-8"
              >
                <Icon
                  name="close"
                  className="h-4 w-4 lg:h-3.5 lg:w-3.5 xl:h-4 xl:w-4"
                />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 lg:space-y-3.5 lg:px-3.5 lg:py-3.5 xl:space-y-4 xl:px-4 xl:py-4">
              <section className="rounded-[8px] border border-admin-border bg-white p-3.5 lg:rounded-[7px] lg:p-3 xl:rounded-[8px] xl:p-3.5">
                <div className="flex items-center justify-between gap-3 lg:gap-2 xl:gap-3">
                  <div className="flex min-w-0 items-center gap-2.5 lg:gap-2 xl:gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] bg-[#eff8f6] text-brand-dark lg:h-7 lg:w-7 xl:h-8 xl:w-8">
                      <Icon
                        name="phone"
                        className="h-3.5 w-3.5 lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
                      />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold tracking-[0.06em] text-admin-muted uppercase lg:text-[9px] xl:text-[10px]">
                        Phone
                      </p>
                      <a
                        href={`tel:${selected.phone.replace(/\s+/g, "")}`}
                        className="text-[12.5px] font-semibold text-admin-ink hover:text-brand-dark hover:underline lg:text-[11.5px] xl:text-[12.5px]"
                      >
                        {selected.phone}
                      </a>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-[5px] bg-admin-elevated px-1.5 py-0.5 text-[10.5px] font-medium text-admin-secondary lg:text-[9.5px] xl:text-[10.5px]">
                    <Icon
                      name="pin"
                      className="h-3 w-3 text-admin-muted lg:h-2.5 lg:w-2.5 xl:h-3 xl:w-3"
                    />
                    {selected.suburb}
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-2 border-t border-admin-divider pt-3 text-[11.5px] lg:gap-1.5 lg:pt-2.5 lg:text-[10.5px] xl:gap-2 xl:pt-3 xl:text-[11.5px]">
                  <Icon
                    name="mail"
                    className="h-3.5 w-3.5 shrink-0 text-admin-muted lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
                  />
                  {selected.contactEmail ? (
                    <a
                      href={`mailto:${selected.contactEmail}`}
                      className="min-w-0 truncate font-medium text-admin-secondary hover:text-brand-dark hover:underline"
                    >
                      {selected.contactEmail}
                    </a>
                  ) : (
                    <span className="text-admin-muted">
                      No contact email on file
                    </span>
                  )}
                </div>
              </section>

              <section>
                <h3 className="text-[10px] font-semibold tracking-[0.08em] text-admin-muted uppercase lg:text-[9px] xl:text-[10px]">
                  Referral details
                </h3>
                <dl className="mt-2 divide-y divide-admin-divider rounded-[8px] border border-admin-border bg-white px-3.5 text-[12px] lg:mt-1.5 lg:rounded-[7px] lg:px-3 lg:text-[11px] xl:mt-2 xl:rounded-[8px] xl:px-3.5 xl:text-[12px]">
                  <div className="flex items-start justify-between gap-3 py-2.5 lg:py-2 xl:py-2.5">
                    <dt className="text-admin-muted">Service</dt>
                    <dd className="max-w-[220px] text-right font-medium text-admin-ink lg:max-w-[190px] xl:max-w-[220px]">
                      {selected.service}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-3 py-2.5 lg:py-2 xl:py-2.5">
                    <dt className="shrink-0 text-admin-muted">Referrer</dt>
                    <dd className="max-w-[230px] text-right font-medium text-admin-secondary lg:max-w-[200px] xl:max-w-[230px]">
                      {selected.referrer}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-3 py-2.5 lg:py-2 xl:py-2.5">
                    <dt className="text-admin-muted">Received</dt>
                    <dd className="text-right font-medium text-admin-secondary">
                      {selected.received}
                    </dd>
                  </div>
                </dl>
              </section>

              <section>
                <h3 className="text-[10px] font-semibold tracking-[0.08em] text-admin-muted uppercase lg:text-[9px] xl:text-[10px]">
                  Coordinator notes
                </h3>
                <p className="mt-2 rounded-[8px] border border-admin-border bg-white p-3.5 text-[12px] leading-relaxed text-admin-secondary lg:mt-1.5 lg:rounded-[7px] lg:p-3 lg:text-[11px] xl:mt-2 xl:rounded-[8px] xl:p-3.5 xl:text-[12px]">
                  {selected.note || "No coordinator notes recorded."}
                </p>
              </section>

              {detailLoading && (
                <div className="flex items-center gap-2 rounded-[8px] border border-admin-border bg-white px-3.5 py-3 text-[11.5px] text-admin-muted">
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-admin-border-strong border-t-brand-dark" />
                  Loading conversation and activity...
                </div>
              )}

              {detailErrorMessage && (
                <div
                  role="alert"
                  className="flex items-start justify-between gap-3 rounded-[8px] border border-[#fecdca] bg-[#fef3f2] px-3.5 py-3 text-[11.5px] text-[#b42318]"
                >
                  <span>{detailErrorMessage}</span>
                  <button
                    type="button"
                    onClick={retryDetail}
                    className="shrink-0 cursor-pointer font-semibold underline underline-offset-2"
                  >
                    Retry
                  </button>
                </div>
              )}

              <section>
                <h3 className="text-[10px] font-semibold tracking-[0.08em] text-admin-muted uppercase lg:text-[9px] xl:text-[10px]">
                  Referral progress
                </h3>
                <div className="mt-2 rounded-[8px] border border-admin-border bg-white p-3.5 lg:mt-1.5 lg:rounded-[7px] lg:p-3 xl:mt-2 xl:rounded-[8px] xl:p-3.5">
                  <ol>
                    {STATUSES.map((status, index) => {
                      const currentIndex = STATUSES.indexOf(selected.status);
                      const done = index < currentIndex;
                      const current = index === currentIndex;
                      return (
                        <li
                          key={status}
                          className="flex gap-2.5 lg:gap-2 xl:gap-2.5"
                        >
                          <div className="flex flex-col items-center">
                            <span
                              className={cn(
                                "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[9.5px] font-semibold lg:h-4.5 lg:w-4.5 lg:text-[9px] xl:h-5 xl:w-5 xl:text-[9.5px]",
                                done
                                  ? "border-brand-dark bg-brand-dark text-white"
                                  : current
                                    ? "border-[#e5c98e] bg-[#fffaeb] text-[#b54708]"
                                    : "border-admin-border-strong bg-white text-admin-faint",
                              )}
                            >
                              {done ? (
                                <Icon
                                  name="check"
                                  className="h-3 w-3 lg:h-2.5 lg:w-2.5 xl:h-3 xl:w-3"
                                />
                              ) : (
                                index + 1
                              )}
                            </span>
                            {index < STATUSES.length - 1 && (
                              <span
                                className={cn(
                                  "my-0.5 w-px flex-1",
                                  index < currentIndex
                                    ? "bg-brand-dark/35"
                                    : "bg-admin-divider",
                                )}
                              />
                            )}
                          </div>
                          <div
                            className={cn(
                              "pb-3.5 lg:pb-3 xl:pb-3.5",
                              index === STATUSES.length - 1 &&
                                "pb-0 lg:pb-0 xl:pb-0",
                            )}
                          >
                            <p
                              className={cn(
                                "text-[12px] font-semibold lg:text-[11px] xl:text-[12px]",
                                current
                                  ? "text-admin-ink"
                                  : done
                                    ? "text-admin-secondary"
                                    : "text-admin-faint",
                              )}
                            >
                              {status}
                            </p>
                            <p className="mt-0.5 text-[10.5px] text-admin-muted lg:text-[9.5px] xl:text-[10.5px]">
                              {STEP_COPY[status]}
                            </p>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              </section>

              <section>
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-[10px] font-semibold tracking-[0.08em] text-admin-muted uppercase lg:text-[9px] xl:text-[10px]">
                    Messages
                  </h3>
                  {currentDetail && currentDetail.messages.length > 0 && (
                    <span className="inline-flex min-w-[18px] items-center justify-center rounded-[4px] bg-admin-elevated px-1.5 py-0.5 text-[10px] leading-none font-semibold text-admin-secondary tabular-nums">
                      {currentDetail.messages.length}
                    </span>
                  )}
                </div>

                {detailLoading ? null : currentDetail && currentDetail.messages.length > 0 ? (
                  <ul className="mt-2 space-y-2.5 lg:mt-1.5 xl:mt-2">
                    {currentDetail.messages.map((message) => (
                      <li
                        key={message.id}
                        className="rounded-[8px] border border-admin-border bg-white p-3.5 lg:rounded-[7px] lg:p-3 xl:rounded-[8px] xl:p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-[10.5px] text-admin-muted lg:text-[9.5px] xl:text-[10.5px]">
                          <span className="truncate font-semibold text-admin-secondary">
                            {message.senderName ?? "Coordinator"}
                          </span>
                          <span className="shrink-0">
                            {message.createdLabel}
                          </span>
                        </div>
                        <p className="mt-1.5 text-[12px] leading-relaxed whitespace-pre-wrap text-admin-secondary lg:text-[11px] xl:text-[12px]">
                          {message.body}
                        </p>
                        <p className="mt-2 flex items-center gap-1.5 text-[10.5px] text-admin-muted lg:text-[9.5px] xl:text-[10.5px]">
                          <Icon
                            name="mail"
                            className="h-3 w-3 shrink-0 text-admin-faint lg:h-2.5 lg:w-2.5 xl:h-3 xl:w-3"
                          />
                          {message.emailedTo
                            ? `Emailed to ${message.emailedTo}`
                            : "Not emailed — no contact email on file"}
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 rounded-[8px] border border-dashed border-admin-border-strong bg-white px-3.5 py-3 text-[11.5px] text-admin-muted lg:mt-1.5 xl:mt-2">
                    No messages sent yet.
                  </p>
                )}

                <form
                  onSubmit={handleReplySubmit}
                  className="mt-3 rounded-[8px] border border-admin-border bg-white p-3.5 lg:mt-2.5 lg:rounded-[7px] lg:p-3 xl:mt-3 xl:rounded-[8px] xl:p-3.5"
                >
                  <label
                    htmlFor="referral-reply"
                    className="block text-[11.5px] font-semibold text-admin-secondary lg:text-[10.5px] xl:text-[11.5px]"
                  >
                    Reply to client or referrer
                  </label>
                  <textarea
                    id="referral-reply"
                    value={reply}
                    onChange={(event) => {
                      setReply(event.target.value);
                      if (replyError) setReplyError(null);
                    }}
                    rows={3}
                    maxLength={5000}
                    placeholder="Write an update or reply..."
                    disabled={sendingReply}
                    className="mt-1.5 block w-full resize-none rounded-[7px] border border-admin-border-strong bg-white px-3 py-2 text-[12px] text-admin-ink placeholder:text-admin-faint transition-colors focus:border-brand-dark focus:ring-2 focus:ring-brand-dark/10 focus:outline-none disabled:bg-admin-subtle lg:mt-1 lg:text-[11px] xl:mt-1.5 xl:text-[12px]"
                  />
                  {replyError && (
                    <p className="mt-1.5 text-[11px] text-[#b42318]">
                      {replyError}
                    </p>
                  )}
                  <div className="mt-2.5 flex items-center justify-between gap-3 lg:mt-2 xl:mt-2.5">
                    <p className="text-[10.5px] leading-snug text-admin-muted lg:text-[9.5px] xl:text-[10.5px]">
                      {selected.contactEmail
                        ? `Emailed to ${selected.contactEmail}`
                        : "Saved to the referral history only — no contact email on file."}
                    </p>
                    <button
                      type="submit"
                      disabled={sendingReply || !reply.trim()}
                      className="inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-[7px] bg-brand-dark px-3 text-[11.5px] font-semibold text-white transition-colors hover:bg-brand-darkHover disabled:cursor-default disabled:opacity-50 lg:h-7 lg:px-2.5 lg:text-[10.5px] xl:h-8 xl:px-3 xl:text-[11.5px]"
                    >
                      <Icon
                        name="send"
                        className="h-3.5 w-3.5 lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
                      />
                      {sendingReply ? "Sending..." : "Send reply"}
                    </button>
                  </div>
                </form>
              </section>

              <section>
                <h3 className="text-[10px] font-semibold tracking-[0.08em] text-admin-muted uppercase lg:text-[9px] xl:text-[10px]">
                  Activity
                </h3>
                {currentDetail && currentDetail.events.length > 0 ? (
                  <ol className="mt-2 space-y-2 rounded-[8px] border border-admin-border bg-white p-3.5 lg:mt-1.5 lg:rounded-[7px] lg:p-3 xl:mt-2 xl:rounded-[8px] xl:p-3.5">
                    {currentDetail.events.map((event) => (
                      <li
                        key={event.id}
                        className="flex items-start gap-2 text-[11.5px] lg:text-[10.5px] xl:text-[11.5px]"
                      >
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-gold" />
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-admin-secondary">
                            {describeEvent(event)}
                          </p>
                          <p className="mt-0.5 text-[10.5px] text-admin-muted lg:text-[9.5px] xl:text-[10.5px]">
                            {event.createdLabel}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-2 rounded-[8px] border border-dashed border-admin-border-strong bg-white px-3.5 py-3 text-[11.5px] text-admin-muted lg:mt-1.5 xl:mt-2">
                    {detailLoading
                      ? "Loading activity..."
                      : "No activity recorded yet."}
                  </p>
                )}
              </section>
            </div>

            <div className="border-t border-admin-border bg-white px-5 py-3.5 lg:px-4 lg:py-3 xl:px-5 xl:py-3.5">
              {NEXT_STATUS[selected.status] ? (
                <button
                  type="button"
                  onClick={handleAdvanceStatus}
                  disabled={updatingStatus}
                  className="flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[7px] bg-brand-dark px-3.5 text-[12px] font-semibold text-white transition-colors hover:bg-brand-darkHover disabled:cursor-default disabled:opacity-60 lg:h-8 lg:text-[11px] xl:h-9 xl:text-[12px]"
                >
                  {updatingStatus
                    ? "Updating..."
                    : `Move to ${NEXT_STATUS[selected.status]}`}
                  <Icon
                    name="arrowRight"
                    className="h-3.5 w-3.5 lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
                  />
                </button>
              ) : (
                <div className="flex h-9 w-full items-center justify-center gap-1.5 rounded-[7px] border border-[#abefc6] bg-[#ecfdf3] text-[12px] font-semibold text-[#067647] lg:h-8 lg:text-[11px] xl:h-9 xl:text-[12px]">
                  <Icon
                    name="check"
                    className="h-3.5 w-3.5 lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
                  />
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
