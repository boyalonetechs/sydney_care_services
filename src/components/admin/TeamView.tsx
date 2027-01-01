"use client";

import { useEffect, useState } from "react";
import type { AdminCarer } from "@/data/admin";
import CarerDialog, { type CarerFormInput } from "./CarerDialog";
import Icon from "./icons";
import { Avatar, Card, Pill, ViewHeader, cn } from "./AdminUi";

type TeamFilter = "All" | "Active" | "Pending" | "Inactive";

const FILTERS: TeamFilter[] = ["All", "Active", "Pending", "Inactive"];

interface TeamViewProps {
  carers: AdminCarer[];
  onSave: (id: string | null, input: CarerFormInput) => Promise<void>;
  onSetActive: (carer: AdminCarer, isActive: boolean) => Promise<boolean>;
  onResendInvite: (carer: AdminCarer) => Promise<boolean>;
  onDelete: (carer: AdminCarer) => Promise<boolean>;
}

function formatDateLabel(value: string, prefix: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  try {
    return `${prefix} ${new Intl.DateTimeFormat("en-AU", {
      day: "numeric",
      month: "short",
      timeZone: "Australia/Sydney",
    }).format(date)}`;
  } catch {
    return "";
  }
}

interface DeactivateDialogProps {
  carer: AdminCarer;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

function DeactivateDialog({
  carer,
  busy,
  onClose,
  onConfirm,
}: DeactivateDialogProps) {
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKey);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [busy, onClose]);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center p-3 sm:items-center sm:p-6 lg:p-4 xl:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="deactivate-carer-title"
    >
      <button
        type="button"
        aria-label="Close deactivate dialog"
        onClick={busy ? undefined : onClose}
        className="admin-fade-in absolute inset-0 cursor-default bg-[#0b1f1d]/50 backdrop-blur-sm"
      />

      <div className="admin-rise-in relative w-full max-w-[460px] rounded-[12px] border border-admin-border bg-white shadow-[0_20px_48px_rgba(16,24,40,0.2)] lg:max-w-[430px] lg:rounded-[10px] xl:max-w-[460px] xl:rounded-[12px]">
        <div className="flex items-start justify-between gap-4 border-b border-admin-border px-5 py-4 lg:gap-3 lg:px-4 lg:py-3.5 xl:gap-4 xl:px-5 xl:py-4">
          <div>
            <p className="text-[10.5px] font-semibold tracking-[0.08em] text-admin-muted uppercase lg:text-[9.5px] xl:text-[10.5px]">
              Rostering access
            </p>
            <h2
              id="deactivate-carer-title"
              className="mt-1 text-[19px] leading-tight font-semibold tracking-[-0.01em] text-admin-ink lg:text-[16.5px] xl:text-[19px]"
            >
              Deactivate team member?
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close deactivate dialog"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[7px] border border-admin-border bg-white text-admin-muted transition-colors hover:bg-admin-subtle hover:text-admin-secondary disabled:cursor-default disabled:opacity-50 lg:h-7 lg:w-7 xl:h-8 xl:w-8"
          >
            <Icon
              name="close"
              className="h-4 w-4 lg:h-3.5 lg:w-3.5 xl:h-4 xl:w-4"
            />
          </button>
        </div>

        <div className="px-5 py-4 lg:px-4 lg:py-3.5 xl:px-5 xl:py-4">
          <p className="text-[12.5px] leading-relaxed text-admin-secondary lg:text-[11.5px] xl:text-[12.5px]">
            {carer.invitationStatus === "pending" ? (
              <>
                <span className="font-semibold text-admin-ink">
                  {carer.name}
                </span>{" "}
                has not accepted their invitation yet. Deactivating will cancel
                their invitation link so they can no longer join the team
                dashboard.
              </>
            ) : (
              <>
                <span className="font-semibold text-admin-ink">
                  {carer.name}
                </span>{" "}
                will be removed from the carer picker when scheduling new
                visits. Existing client records and appointments stay linked to
                them.
              </>
            )}
          </p>

          {(carer.activeClients > 0 || carer.upcomingVisits > 0) && (
            <div className="mt-3.5 grid grid-cols-2 divide-x divide-admin-border rounded-[8px] border border-admin-border bg-admin-subtle p-3 lg:mt-3 lg:rounded-[7px] lg:p-2.5 xl:mt-3.5 xl:rounded-[8px] xl:p-3">
              <div className="pr-3">
                <p className="text-[10px] font-semibold tracking-[0.06em] text-admin-muted uppercase lg:text-[9px] xl:text-[10px]">
                  Active clients
                </p>
                <p className="mt-1 text-[18px] leading-none font-semibold text-admin-ink tabular-nums lg:text-[16px] xl:text-[18px]">
                  {carer.activeClients}
                </p>
              </div>
              <div className="pl-3">
                <p className="text-[10px] font-semibold tracking-[0.06em] text-admin-muted uppercase lg:text-[9px] xl:text-[10px]">
                  Upcoming visits
                </p>
                <p className="mt-1 text-[18px] leading-none font-semibold text-admin-ink tabular-nums lg:text-[16px] xl:text-[18px]">
                  {carer.upcomingVisits}
                </p>
              </div>
            </div>
          )}

          <div className="mt-5 flex flex-col-reverse gap-2 border-t border-admin-divider pt-4 sm:flex-row sm:justify-end lg:mt-4 lg:pt-3.5 xl:mt-5 xl:pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="h-9 cursor-pointer rounded-[7px] border border-admin-border-strong bg-white px-3.5 text-[12px] font-semibold text-admin-secondary transition-colors hover:bg-admin-subtle disabled:cursor-default disabled:opacity-50 lg:h-8 lg:px-3 lg:text-[11px] xl:h-9 xl:px-3.5 xl:text-[12px]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={busy}
              className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-[7px] bg-[#b42318] px-3.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#912018] disabled:cursor-default disabled:opacity-60 lg:h-8 lg:px-3 lg:text-[11px] xl:h-9 xl:px-3.5 xl:text-[12px]"
            >
              {busy ? "Deactivating..." : "Deactivate team member"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface DeleteDialogProps {
  carer: AdminCarer;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

function DeleteDialog({
  carer,
  busy,
  onClose,
  onConfirm,
}: DeleteDialogProps) {
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKey);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [busy, onClose]);

  const hasAssignments =
    carer.invitationStatus === "accepted" &&
    (carer.activeClients > 0 || carer.upcomingVisits > 0);
  const invitationPending = carer.invitationStatus === "pending";

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center p-3 sm:items-center sm:p-6 lg:p-4 xl:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-carer-title"
    >
      <button
        type="button"
        aria-label="Close delete dialog"
        onClick={busy ? undefined : onClose}
        className="admin-fade-in absolute inset-0 cursor-default bg-[#0b1f1d]/50 backdrop-blur-sm"
      />

      <div className="admin-rise-in relative w-full max-w-[460px] rounded-[12px] border border-admin-border bg-white shadow-[0_20px_48px_rgba(16,24,40,0.2)] lg:max-w-[430px] lg:rounded-[10px] xl:max-w-[460px] xl:rounded-[12px]">
        <div className="flex items-start justify-between gap-4 border-b border-admin-border px-5 py-4 lg:gap-3 lg:px-4 lg:py-3.5 xl:gap-4 xl:px-5 xl:py-4">
          <div>
            <p className="text-[10.5px] font-semibold tracking-[0.08em] text-admin-muted uppercase lg:text-[9.5px] xl:text-[10.5px]">
              Care team
            </p>
            <h2
              id="delete-carer-title"
              className="mt-1 text-[19px] leading-tight font-semibold tracking-[-0.01em] text-admin-ink lg:text-[16.5px] xl:text-[19px]"
            >
              Delete team member?
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close delete dialog"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[7px] border border-admin-border bg-white text-admin-muted transition-colors hover:bg-admin-subtle hover:text-admin-secondary disabled:cursor-default disabled:opacity-50 lg:h-7 lg:w-7 xl:h-8 xl:w-8"
          >
            <Icon
              name="close"
              className="h-4 w-4 lg:h-3.5 lg:w-3.5 xl:h-4 xl:w-4"
            />
          </button>
        </div>

        <div className="px-5 py-4 lg:px-4 lg:py-3.5 xl:px-5 xl:py-4">
          <p className="text-[12.5px] leading-relaxed text-admin-secondary lg:text-[11.5px] xl:text-[12.5px]">
            <span className="font-semibold text-admin-ink">{carer.name}</span>{" "}
            will be permanently deleted from the team.{" "}
            {invitationPending
              ? "Their pending invitation link will stop working immediately."
              : carer.invitationStatus === "deactivated"
                ? "Their cancelled invitation will be removed."
                : "They will lose access to the team dashboard."}
          </p>

          {hasAssignments && (
            <div className="mt-3.5 rounded-[8px] border border-[#fedf89] bg-[#fffaf0] px-3 py-2.5 text-[11.5px] leading-relaxed text-[#93370d] lg:mt-3 lg:rounded-[7px] lg:px-2.5 lg:py-2 lg:text-[10.5px] xl:mt-3.5 xl:px-3 xl:py-2.5 xl:text-[11.5px]">
              {carer.activeClients} active{" "}
              {carer.activeClients === 1 ? "client" : "clients"} and{" "}
              {carer.upcomingVisits} upcoming{" "}
              {carer.upcomingVisits === 1 ? "visit" : "visits"} will become
              unassigned. Client and appointment records are kept.
            </div>
          )}

          <div className="mt-5 flex flex-col-reverse gap-2 border-t border-admin-divider pt-4 sm:flex-row sm:justify-end lg:mt-4 lg:pt-3.5 xl:mt-5 xl:pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="h-9 cursor-pointer rounded-[7px] border border-admin-border-strong bg-white px-3.5 text-[12px] font-semibold text-admin-secondary transition-colors hover:bg-admin-subtle disabled:cursor-default disabled:opacity-50 lg:h-8 lg:px-3 lg:text-[11px] xl:h-9 xl:px-3.5 xl:text-[12px]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={busy}
              className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-[7px] bg-[#b42318] px-3.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#912018] disabled:cursor-default disabled:opacity-60 lg:h-8 lg:px-3 lg:text-[11px] xl:h-9 xl:px-3.5 xl:text-[12px]"
            >
              {busy ? "Deleting..." : "Delete team member"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function TeamView({
  carers,
  onSave,
  onSetActive,
  onResendInvite,
  onDelete,
}: TeamViewProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<TeamFilter>("All");
  const [dialog, setDialog] = useState<{ carer: AdminCarer | null } | null>(
    null,
  );
  const [deactivating, setDeactivating] = useState<AdminCarer | null>(null);
  const [deleting, setDeleting] = useState<AdminCarer | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const activeCount = carers.filter((carer) => carer.isActive).length;
  const pendingCount = carers.filter(
    (carer) => carer.invitationStatus === "pending",
  ).length;
  const inactiveCount = carers.filter(
    (carer) => !carer.isActive && carer.invitationStatus !== "pending",
  ).length;
  const activeClientsTotal = carers.reduce(
    (sum, carer) => sum + carer.activeClients,
    0,
  );
  const upcomingVisitsTotal = carers.reduce(
    (sum, carer) => sum + carer.upcomingVisits,
    0,
  );

  const normalizedQuery = query.trim().toLowerCase();
  const filtered = carers.filter((carer) => {
    const matchesStatus =
      filter === "All" ||
      (filter === "Active"
        ? carer.isActive
        : filter === "Pending"
          ? carer.invitationStatus === "pending"
          : !carer.isActive && carer.invitationStatus !== "pending");
    const haystack = `${carer.name} ${carer.role} ${carer.email ?? ""}`.toLowerCase();
    return matchesStatus && haystack.includes(normalizedQuery);
  });

  const hasFilters = normalizedQuery.length > 0 || filter !== "All";
  const clearFilters = () => {
    setQuery("");
    setFilter("All");
  };

  const summaries = [
    {
      label: "Active team",
      value: activeCount,
      note: "Available for rostering",
      tone: "bg-[#eff8f6] text-brand-dark",
      icon: "users" as const,
    },
    {
      label: "Pending invites",
      value: pendingCount,
      note: "Awaiting invitation acceptance",
      tone: "bg-[#fffaeb] text-[#b54708]",
      icon: "mail" as const,
    },
    {
      label: "Active clients",
      value: activeClientsTotal,
      note: "Linked across the team",
      tone: "bg-[#fffaeb] text-[#b54708]",
      icon: "clients" as const,
    },
    {
      label: "Upcoming visits",
      value: upcomingVisitsTotal,
      note: "Assigned to team members",
      tone: "bg-[#eef2f6] text-[#344054]",
      icon: "calendar" as const,
    },
  ];

  const handleDialogSubmit = async (input: CarerFormInput) => {
    const id = dialog?.carer?.id ?? null;
    await onSave(id, input);
    setDialog(null);
  };

  const handleConfirmDeactivate = async () => {
    if (!deactivating || busyId) return;
    setBusyId(deactivating.id);
    const ok = await onSetActive(deactivating, false);
    setBusyId(null);
    if (ok) setDeactivating(null);
  };

  const handleReactivate = async (carer: AdminCarer) => {
    if (busyId) return;
    setBusyId(carer.id);
    await onSetActive(carer, true);
    setBusyId(null);
  };

  const handleResendInvite = async (carer: AdminCarer) => {
    if (busyId) return;
    setBusyId(carer.id);
    await onResendInvite(carer);
    setBusyId(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleting || busyId) return;
    setBusyId(deleting.id);
    const ok = await onDelete(deleting);
    setBusyId(null);
    if (ok) setDeleting(null);
  };

  return (
    <div className="space-y-5 lg:space-y-4 xl:space-y-5">
      <ViewHeader
        eyebrow="Care team"
        title="Team"
        description="Manage the carers and support workers available for rostering, and keep their roles and availability up to date."
        aside={
          <button
            type="button"
            onClick={() => setDialog({ carer: null })}
            className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[7px] bg-brand-dark px-3.5 text-[12px] font-semibold text-white transition-colors hover:bg-brand-darkHover sm:w-auto lg:h-8 lg:px-3 lg:text-[11px] xl:h-9 xl:px-3.5 xl:text-[12px]"
          >
            <Icon
              name="plus"
              className="h-4 w-4 lg:h-3.5 lg:w-3.5 xl:h-4 xl:w-4"
            />
            Invite team member
          </button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:gap-2.5 xl:grid-cols-4 xl:gap-3">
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
            aria-label="Filter team members by status"
          >
            {FILTERS.map((entry) => {
              const active = filter === entry;
              const count =
                entry === "All"
                  ? carers.length
                  : entry === "Active"
                    ? activeCount
                    : entry === "Pending"
                      ? pendingCount
                      : inactiveCount;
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
              placeholder="Search team members or roles..."
              aria-label="Search team members"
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
          {filtered.map((carer) => {
            const updating = busyId === carer.id;
            return (
              <article
                key={carer.id}
                className={cn(
                  "flex flex-col rounded-[10px] border border-admin-border p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors hover:border-admin-border-strong lg:rounded-[9px] lg:p-3.5 xl:rounded-[10px] xl:p-4",
                  carer.isActive ? "bg-white" : "bg-admin-subtle",
                )}
              >
                <div className="flex items-start justify-between gap-3 lg:gap-2 xl:gap-3">
                  <div className="flex min-w-0 items-center gap-2.5 lg:gap-2 xl:gap-2.5">
                    <Avatar
                      name={carer.name}
                      size="lg"
                      className={!carer.isActive ? "opacity-55" : undefined}
                    />
                    <div className="min-w-0">
                      <h2 className="truncate text-[14px] leading-tight font-semibold text-admin-ink lg:text-[13px] xl:text-[14px]">
                        {carer.name}
                      </h2>
                      <p className="mt-1 text-[11.5px] text-admin-muted lg:mt-0.5 lg:text-[10px] xl:mt-1 xl:text-[11.5px]">
                        {carer.role}
                      </p>
                      {carer.email && (
                        <p className="mt-1 truncate text-[10.5px] text-admin-faint lg:mt-0.5 lg:text-[9.5px] xl:mt-1 xl:text-[10.5px]">
                          {carer.email}
                        </p>
                      )}
                    </div>
                  </div>
                  <Pill
                    tone={
                      carer.invitationStatus === "pending"
                        ? "gold"
                        : carer.isActive
                          ? "sage"
                          : carer.invitationStatus === "deactivated"
                            ? "rose"
                            : "neutral"
                    }
                  >
                    {carer.invitationStatus === "pending"
                      ? "Invited"
                      : carer.isActive
                        ? "Active"
                        : carer.invitationStatus === "deactivated"
                          ? "Deactivated"
                          : "Inactive"}
                  </Pill>
                </div>

                <dl
                  className={cn(
                    "mt-4 grid grid-cols-2 divide-x divide-admin-border rounded-[8px] border border-admin-border p-3 lg:mt-3.5 lg:rounded-[7px] lg:p-2.5 xl:mt-4 xl:rounded-[8px] xl:p-3",
                    carer.isActive ? "bg-admin-subtle" : "bg-white",
                  )}
                >
                  <div className="pr-3">
                    <dt className="text-[10px] font-semibold tracking-[0.06em] text-admin-muted uppercase lg:text-[9px] xl:text-[10px]">
                      Active clients
                    </dt>
                    <dd className="mt-1.5 text-[22px] leading-none font-semibold tracking-[-0.01em] text-admin-ink tabular-nums lg:mt-1 lg:text-[19px] xl:mt-1.5 xl:text-[22px]">
                      {carer.activeClients}
                    </dd>
                  </div>
                  <div className="pl-3">
                    <dt className="text-[10px] font-semibold tracking-[0.06em] text-admin-muted uppercase lg:text-[9px] xl:text-[10px]">
                      Upcoming visits
                    </dt>
                    <dd className="mt-1.5 text-[22px] leading-none font-semibold tracking-[-0.01em] text-admin-ink tabular-nums lg:mt-1 lg:text-[19px] xl:mt-1.5 xl:text-[22px]">
                      {carer.upcomingVisits}
                    </dd>
                  </div>
                </dl>

                {carer.invitationStatus === "pending" ? (
                  <p className="mt-3 rounded-[7px] border border-[#fedf89] bg-[#fffaf0] px-3 py-2 text-[11px] leading-snug text-[#93370d] lg:mt-2.5 lg:px-2.5 lg:py-1.5 lg:text-[10px] xl:mt-3 xl:px-3 xl:py-2 xl:text-[11px]">
                    Invitation sent · pending acceptance. They can&apos;t be
                    assigned visits until they join.
                  </p>
                ) : carer.invitationStatus === "deactivated" ? (
                  <p className="mt-3 rounded-[7px] border border-[#fecdca] bg-[#fef3f2] px-3 py-2 text-[11px] leading-snug text-[#b42318] lg:mt-2.5 lg:px-2.5 lg:py-1.5 lg:text-[10px] xl:mt-3 xl:px-3 xl:py-2 xl:text-[11px]">
                    Invitation cancelled before acceptance. They cannot sign in
                    or accept the old invite link.
                  </p>
                ) : (
                  !carer.isActive && (
                    <p className="mt-3 rounded-[7px] border border-admin-border bg-white px-3 py-2 text-[11px] leading-snug text-admin-muted lg:mt-2.5 lg:px-2.5 lg:py-1.5 lg:text-[10px] xl:mt-3 xl:px-3 xl:py-2 xl:text-[11px]">
                      Not available for new assignments. Existing records
                      remain linked.
                    </p>
                  )
                )}

                <div className="mt-4 flex flex-1 flex-col justify-end lg:mt-3.5 xl:mt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-admin-divider pt-3.5 lg:pt-3 xl:pt-3.5">
                    <span className="text-[10.5px] text-admin-muted lg:text-[9.5px] xl:text-[10.5px]">
                      {carer.invitationStatus === "pending" && carer.invitedAt
                        ? formatDateLabel(carer.invitedAt, "Invited")
                        : formatDateLabel(carer.updatedAt, "Updated")}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setDialog({ carer })}
                        disabled={updating}
                        aria-label={`Edit ${carer.name}`}
                        className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-[6px] border border-admin-border-strong bg-white px-2.5 text-[10.5px] font-semibold text-admin-secondary transition-colors hover:bg-admin-elevated disabled:cursor-default disabled:opacity-50 lg:h-6 lg:px-2 lg:text-[9.5px] xl:h-7 xl:px-2.5 xl:text-[10.5px]"
                      >
                        <Icon
                          name="edit"
                          className="h-3.5 w-3.5 lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
                        />
                        Edit
                      </button>
                      {carer.invitationStatus === "pending" && (
                        <button
                          type="button"
                          onClick={() => handleResendInvite(carer)}
                          disabled={updating}
                          aria-label={`Resend invitation to ${carer.name}`}
                          className="inline-flex h-7 cursor-pointer items-center rounded-[6px] border border-admin-border-strong bg-white px-2.5 text-[10.5px] font-semibold text-brand-dark transition-colors hover:bg-admin-subtle disabled:cursor-default disabled:opacity-50 lg:h-6 lg:px-2 lg:text-[9.5px] xl:h-7 xl:px-2.5 xl:text-[10.5px]"
                        >
                          {updating ? "Sending..." : "Resend invite"}
                        </button>
                      )}
                      {(carer.isActive ||
                        carer.invitationStatus === "pending") && (
                        <button
                          type="button"
                          onClick={() => setDeactivating(carer)}
                          disabled={updating}
                          aria-label={`Deactivate ${carer.name}`}
                          className="inline-flex h-7 cursor-pointer items-center rounded-[6px] border border-[#fecdca] bg-white px-2.5 text-[10.5px] font-semibold text-[#b42318] transition-colors hover:bg-[#fef3f2] disabled:cursor-default disabled:opacity-50 lg:h-6 lg:px-2 lg:text-[9.5px] xl:h-7 xl:px-2.5 xl:text-[10.5px]"
                        >
                          Deactivate
                        </button>
                      )}
                      {!carer.isActive &&
                        carer.invitationStatus === "accepted" && (
                          <button
                            type="button"
                            onClick={() => handleReactivate(carer)}
                            disabled={updating}
                            aria-label={`Reactivate ${carer.name}`}
                            className="inline-flex h-7 cursor-pointer items-center rounded-[6px] border border-admin-border-strong bg-white px-2.5 text-[10.5px] font-semibold text-brand-dark transition-colors hover:bg-admin-subtle disabled:cursor-default disabled:opacity-50 lg:h-6 lg:px-2 lg:text-[9.5px] xl:h-7 xl:px-2.5 xl:text-[10.5px]"
                          >
                            {updating ? "Updating..." : "Reactivate"}
                          </button>
                        )}
                      <button
                        type="button"
                        onClick={() => setDeleting(carer)}
                        disabled={updating}
                        aria-label={`Delete ${carer.name}`}
                        className="inline-flex h-7 cursor-pointer items-center rounded-[6px] border border-[#fecdca] bg-white px-2.5 text-[10.5px] font-semibold text-[#b42318] transition-colors hover:bg-[#fef3f2] disabled:cursor-default disabled:opacity-50 lg:h-6 lg:px-2 lg:text-[9.5px] xl:h-7 xl:px-2.5 xl:text-[10.5px]"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <Card className="flex flex-col items-center justify-center px-6 py-12 text-center lg:px-5 lg:py-9 xl:px-6 xl:py-12">
          <span className="flex h-10 w-10 items-center justify-center rounded-[8px] border border-admin-border bg-admin-subtle text-admin-muted lg:h-9 lg:w-9 xl:h-10 xl:w-10">
            <Icon
              name={carers.length === 0 ? "users" : "search"}
              className="h-4 w-4 lg:h-3.5 lg:w-3.5 xl:h-4 xl:w-4"
            />
          </span>
          <p className="mt-3 text-[14px] font-semibold text-admin-ink lg:mt-2.5 lg:text-[13px] xl:mt-3 xl:text-[14px]">
            {carers.length === 0
              ? "No team members yet"
              : "No team members match your filters"}
          </p>
          <p className="mt-1 max-w-[340px] text-[12px] leading-relaxed text-admin-muted lg:text-[11px] xl:text-[12px]">
            {carers.length === 0
              ? "Invite carers and support workers so they can accept visits from their team dashboard."
              : "Try a different name or role, or clear the filters to see the full team directory."}
          </p>
          {carers.length === 0 ? (
            <button
              type="button"
              onClick={() => setDialog({ carer: null })}
              className="mt-3.5 inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-[7px] bg-brand-dark px-3 text-[11.5px] font-semibold text-white transition-colors hover:bg-brand-darkHover lg:mt-3 lg:h-7 lg:px-2.5 lg:text-[10.5px] xl:mt-3.5 xl:h-8 xl:px-3 xl:text-[11.5px]"
            >
              <Icon
                name="plus"
                className="h-3.5 w-3.5 lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
              />
              Invite team member
            </button>
          ) : (
            hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-3.5 cursor-pointer rounded-[7px] border border-admin-border-strong bg-white px-3 py-1.5 text-[11.5px] font-semibold text-admin-secondary transition-colors hover:bg-admin-subtle lg:mt-3 lg:px-2.5 lg:py-1 lg:text-[10.5px] xl:mt-3.5 xl:px-3 xl:py-1.5 xl:text-[11.5px]"
              >
                Clear filters
              </button>
            )
          )}
        </Card>
      )}

      <p className="text-[11px] text-admin-muted lg:text-[10px] xl:text-[11px]">
        Showing {filtered.length} of {carers.length}{" "}
        {carers.length === 1 ? "team member" : "team members"}
        {normalizedQuery ? ` for “${query.trim()}”` : ""}.
      </p>

      {dialog && (
        <CarerDialog
          carer={dialog.carer ?? undefined}
          onClose={() => setDialog(null)}
          onSubmit={handleDialogSubmit}
        />
      )}

      {deactivating && (
        <DeactivateDialog
          carer={deactivating}
          busy={busyId === deactivating.id}
          onClose={() => {
            if (!busyId) setDeactivating(null);
          }}
          onConfirm={handleConfirmDeactivate}
        />
      )}

      {deleting && (
        <DeleteDialog
          carer={deleting}
          busy={busyId === deleting.id}
          onClose={() => {
            if (!busyId) setDeleting(null);
          }}
          onConfirm={handleConfirmDelete}
        />
      )}
    </div>
  );
}
