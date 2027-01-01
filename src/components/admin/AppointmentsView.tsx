"use client";

import {
  FormEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { AdminAppointment } from "@/data/admin";
import type { AppointmentOptions } from "@/lib/api";
import Icon from "./icons";
import {
  AppointmentStatusPill,
  Avatar,
  Card,
  ViewHeader,
  cn,
} from "./AdminUi";
import NewAppointmentDialog, {
  type NewAppointmentInput,
} from "./NewAppointmentDialog";

interface ActionResult {
  ok: boolean;
  error?: string;
}

interface AppointmentsViewProps {
  appointments: AdminAppointment[];
  options: AppointmentOptions | null;
  fromDate: string;
  toDate: string;
  onDateFilterChange: (from: string, to: string) => void;
  onConfirm: (id: string, carerId: string) => Promise<ActionResult>;
  onReject: (id: string, reason: string) => Promise<ActionResult>;
  onCreate: (input: NewAppointmentInput) => Promise<void>;
  onResolveChangeRequest: (
    appointmentId: string,
    requestId: string,
    action: "approve" | "decline",
  ) => Promise<boolean>;
}

const inputClass =
  "mt-1.5 block h-10 w-full rounded-[7px] border border-admin-border-strong bg-white px-3 text-[12.5px] text-admin-ink placeholder:text-admin-faint transition-colors focus:border-brand-dark focus:ring-2 focus:ring-brand-dark/10 focus:outline-none lg:mt-1 lg:h-9 lg:rounded-[6px] lg:px-2.5 lg:text-[11.5px] xl:mt-1.5 xl:h-10 xl:rounded-[7px] xl:px-3 xl:text-[12.5px]";
const labelClass =
  "block text-[12px] font-medium text-admin-secondary lg:text-[11px] xl:text-[12px]";
const dateFilterInputClass =
  "h-9 w-full rounded-[7px] border border-admin-border-strong bg-white px-2.5 text-[12px] text-admin-ink transition-colors focus:border-brand-dark focus:ring-2 focus:ring-brand-dark/10 focus:outline-none lg:h-8 lg:text-[11px]";

function rosteredHours(appointments: AdminAppointment[]) {
  const total = appointments
    .filter((appointment) => appointment.status !== "Cancelled")
    .reduce((sum, appointment) => {
      const value = Number.parseFloat(appointment.duration);
      return sum + (Number.isFinite(value) ? value : 0);
    }, 0);
  return Number.isInteger(total) ? `${total}` : total.toFixed(1);
}

function parseIsoDate(iso: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
  );
  return Number.isNaN(date.getTime()) ? null : date;
}

function shiftIsoDate(iso: string, days: number) {
  const date = parseIsoDate(iso);
  if (!date) return null;
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function formatIsoDate(iso: string) {
  const date = parseIsoDate(iso);
  if (!date) return iso;
  return new Intl.DateTimeFormat("en-AU", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function formatIsoLongDate(iso: string) {
  const date = parseIsoDate(iso);
  if (!date) return iso;
  return new Intl.DateTimeFormat("en-AU", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function sydneyTodayIso() {
  try {
    const parts = new Intl.DateTimeFormat("en-AU", {
      timeZone: "Australia/Sydney",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());
    const year = parts.find((part) => part.type === "year")?.value;
    const month = parts.find((part) => part.type === "month")?.value;
    const day = parts.find((part) => part.type === "day")?.value;
    if (year && month && day) return `${year}-${month}-${day}`;
  } catch {
    // fall through to local date
  }
  return new Date().toISOString().slice(0, 10);
}

function weekStartIso(iso: string) {
  const date = parseIsoDate(iso);
  if (!date) return null;
  const weekday = date.getUTCDay();
  const offset = weekday === 0 ? -6 : 1 - weekday;
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

function appointmentStartMs(appointment: AdminAppointment) {
  return Date.parse(appointment.startsAt);
}

function appointmentEndMs(appointment: AdminAppointment) {
  return (
    appointmentStartMs(appointment) + appointment.durationMinutes * 60 * 1000
  );
}

function conflictingAppointments(
  appointments: AdminAppointment[],
  carerId: string,
  target: AdminAppointment,
) {
  const start = appointmentStartMs(target);
  const end = appointmentEndMs(target);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return [];
  return appointments.filter((appointment) => {
    if (
      appointment.id === target.id ||
      appointment.carerId !== carerId ||
      appointment.status === "Cancelled"
    ) {
      return false;
    }
    const otherStart = appointmentStartMs(appointment);
    const otherEnd = appointmentEndMs(appointment);
    return otherStart < end && otherEnd > start;
  });
}

function DialogShell({
  titleId,
  onClose,
  children,
}: {
  titleId: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center p-3 sm:items-center sm:p-6 lg:p-4 xl:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <button
        type="button"
        aria-label="Close dialog"
        onClick={onClose}
        className="admin-fade-in absolute inset-0 cursor-default bg-[#0b1f1d]/50 backdrop-blur-sm"
      />
      <div className="admin-rise-in relative max-h-[calc(100dvh-1.5rem)] w-full max-w-[520px] overflow-y-auto rounded-[12px] border border-admin-border bg-white shadow-[0_20px_48px_rgba(16,24,40,0.2)]">
        {children}
      </div>
    </div>
  );
}

function ConfirmAppointmentDialog({
  appointment,
  appointments,
  options,
  onClose,
  onConfirm,
}: {
  appointment: AdminAppointment;
  appointments: AdminAppointment[];
  options: AppointmentOptions | null;
  onClose: () => void;
  onConfirm: (id: string, carerId: string) => Promise<ActionResult>;
}) {
  const carers = useMemo(() => options?.carers ?? [], [options]);
  const carerAvailability = useMemo(
    () =>
      carers.map((carer) => ({
        carer,
        conflicts: conflictingAppointments(
          appointments,
          carer.id,
          appointment,
        ),
      })),
    [appointments, appointment, carers],
  );
  const availableIds = useMemo(
    () =>
      new Set(
        carerAvailability
          .filter((entry) => entry.conflicts.length === 0)
          .map((entry) => entry.carer.id),
      ),
    [carerAvailability],
  );
  const [selectedCarerId, setSelectedCarerId] = useState(() =>
    appointment.carerId && availableIds.has(appointment.carerId)
      ? appointment.carerId
      : "",
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setError(null);
    if (!selectedCarerId) {
      setError("Select an available team member before confirming.");
      return;
    }
    setSubmitting(true);
    try {
      const result = await onConfirm(appointment.id, selectedCarerId);
      if (result.ok) {
        onClose();
      } else {
        setError(
          result.error ??
            "The visit could not be confirmed. Check team availability and try again.",
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DialogShell titleId="confirm-appointment-title" onClose={onClose}>
      <div className="flex items-start justify-between gap-4 border-b border-admin-border px-5 py-4">
        <div>
          <p className="text-[10.5px] font-semibold tracking-[0.08em] text-admin-muted uppercase">
            Confirm visit
          </p>
          <h2
            id="confirm-appointment-title"
            className="mt-1 text-[18px] leading-tight font-semibold tracking-[-0.01em] text-admin-ink"
          >
            Assign an available team member
          </h2>
          <p className="mt-1 text-[12px] text-admin-muted">
            {appointment.client} · {appointment.service}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close confirm visit dialog"
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[7px] border border-admin-border bg-white text-admin-muted transition-colors hover:bg-admin-subtle hover:text-admin-secondary"
        >
          <Icon name="close" className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="px-5 py-4">
        <div className="rounded-[8px] border border-admin-border bg-admin-subtle px-3.5 py-3 text-[12px] text-admin-secondary">
          <p className="font-semibold text-admin-ink">{appointment.dateLabel}</p>
          <p className="mt-0.5">
            {appointment.time} · {appointment.duration} · {appointment.suburb}
          </p>
        </div>

        <fieldset className="mt-4">
          <legend className={labelClass}>
            Team member <span className="text-[#b54708]">*</span>
          </legend>
          {carers.length === 0 ? (
            <p className="mt-2 rounded-[7px] border border-[#fecdca] bg-[#fef3f2] px-3 py-2 text-[12px] text-[#b42318]">
              No active team members are available. Add or reactivate a team
              member before confirming visits.
            </p>
          ) : (
            <div className="mt-2 space-y-2">
              {carerAvailability.map(({ carer, conflicts }) => {
                const available = conflicts.length === 0;
                const checked = selectedCarerId === carer.id;
                return (
                  <label
                    key={carer.id}
                    className={cn(
                      "flex items-start gap-2.5 rounded-[8px] border px-3 py-2.5 text-[12px] transition-colors",
                      available
                        ? "cursor-pointer border-admin-border bg-white hover:border-admin-border-strong"
                        : "cursor-not-allowed border-admin-border bg-admin-subtle opacity-70",
                      checked && "border-brand-dark bg-[#f3f8f7]",
                    )}
                  >
                    <input
                      type="radio"
                      name="confirm-carer"
                      value={carer.id}
                      checked={checked}
                      disabled={!available || submitting}
                      onChange={() => {
                        setSelectedCarerId(carer.id);
                        setError(null);
                      }}
                      className="mt-0.5 accent-[#14544c]"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium text-admin-ink">
                        {carer.name}
                        {carer.role ? (
                          <span className="font-normal text-admin-muted">
                            {" "}
                            · {carer.role}
                          </span>
                        ) : null}
                      </span>
                      {available ? (
                        <span className="mt-0.5 block text-[11px] text-[#067647]">
                          Available for this visit
                        </span>
                      ) : (
                        <span className="mt-0.5 block text-[11px] text-[#b42318]">
                          Busy · overlaps {conflicts[0].client} at{" "}
                          {conflicts[0].time}
                        </span>
                      )}
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </fieldset>

        {appointment.carerId &&
          !availableIds.has(appointment.carerId) &&
          carers.some((carer) => carer.id === appointment.carerId) && (
            <p className="mt-3 rounded-[7px] border border-[#fedf89] bg-[#fffaeb] px-3 py-2 text-[11.5px] text-[#93370d]">
              The carer currently assigned to this visit is unavailable at this
              time. Choose another available team member.
            </p>
          )}

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-[7px] border border-[#fecdca] bg-[#fef3f2] px-3 py-2 text-[11.5px] text-[#b42318]"
          >
            {error}
          </p>
        )}

        <div className="mt-5 flex flex-col-reverse gap-2 border-t border-admin-divider pt-4 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="h-9 cursor-pointer rounded-[7px] border border-admin-border-strong bg-white px-3.5 text-[12px] font-semibold text-admin-secondary transition-colors hover:bg-admin-subtle disabled:cursor-default disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || !selectedCarerId}
            className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-[7px] bg-brand-dark px-3.5 text-[12px] font-semibold text-white transition-colors hover:bg-brand-darkHover disabled:cursor-default disabled:opacity-60"
          >
            <Icon name="check" className="h-3.5 w-3.5" />
            {submitting ? "Confirming..." : "Confirm visit"}
          </button>
        </div>
      </form>
    </DialogShell>
  );
}

function RejectAppointmentDialog({
  appointment,
  onClose,
  onReject,
}: {
  appointment: AdminAppointment;
  onClose: () => void;
  onReject: (id: string, reason: string) => Promise<ActionResult>;
}) {
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setError(null);
    const trimmed = reason.trim();
    if (!trimmed) {
      setError("Enter a reason for rejecting this appointment.");
      return;
    }
    setSubmitting(true);
    try {
      const result = await onReject(appointment.id, trimmed);
      if (result.ok) {
        onClose();
      } else {
        setError(result.error ?? "The appointment could not be rejected.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DialogShell titleId="reject-appointment-title" onClose={onClose}>
      <div className="flex items-start justify-between gap-4 border-b border-admin-border px-5 py-4">
        <div>
          <p className="text-[10.5px] font-semibold tracking-[0.08em] text-admin-muted uppercase">
            Reject appointment
          </p>
          <h2
            id="reject-appointment-title"
            className="mt-1 text-[18px] leading-tight font-semibold tracking-[-0.01em] text-admin-ink"
          >
            Tell the client why this visit can&rsquo;t go ahead
          </h2>
          <p className="mt-1 text-[12px] text-admin-muted">
            {appointment.client} · {appointment.service}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close reject appointment dialog"
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[7px] border border-admin-border bg-white text-admin-muted transition-colors hover:bg-admin-subtle hover:text-admin-secondary"
        >
          <Icon name="close" className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="px-5 py-4">
        <div className="rounded-[8px] border border-admin-border bg-admin-subtle px-3.5 py-3 text-[12px] text-admin-secondary">
          <p className="font-semibold text-admin-ink">{appointment.dateLabel}</p>
          <p className="mt-0.5">
            {appointment.time} · {appointment.duration} · {appointment.suburb}
          </p>
        </div>

        <div className="mt-4">
          <label htmlFor="reject-reason" className={labelClass}>
            Reason for rejection <span className="text-[#b54708]">*</span>
          </label>
          <textarea
            id="reject-reason"
            value={reason}
            onChange={(event) => {
              setReason(event.target.value);
              setError(null);
            }}
            required
            maxLength={1000}
            rows={4}
            placeholder="Explain why this appointment cannot be confirmed..."
            className={`${inputClass} h-auto min-h-[100px] resize-none py-2.5`}
          />
          <p className="mt-1 text-[11px] leading-relaxed text-admin-muted">
            This reason is saved with the appointment, visible to staff and in
            the client portal, and included in the cancellation email.
          </p>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-[7px] border border-[#fecdca] bg-[#fef3f2] px-3 py-2 text-[11.5px] text-[#b42318]"
          >
            {error}
          </p>
        )}

        <div className="mt-5 flex flex-col-reverse gap-2 border-t border-admin-divider pt-4 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="h-9 cursor-pointer rounded-[7px] border border-admin-border-strong bg-white px-3.5 text-[12px] font-semibold text-admin-secondary transition-colors hover:bg-admin-subtle disabled:cursor-default disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || !reason.trim()}
            className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-[7px] bg-[#b42318] px-3.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#912018] disabled:cursor-default disabled:opacity-60"
          >
            <Icon name="close" className="h-3.5 w-3.5" />
            {submitting ? "Rejecting..." : "Reject appointment"}
          </button>
        </div>
      </form>
    </DialogShell>
  );
}

export default function AppointmentsView({
  appointments,
  options,
  fromDate,
  toDate,
  onDateFilterChange,
  onConfirm,
  onReject,
  onCreate,
  onResolveChangeRequest,
}: AppointmentsViewProps) {
  const [pendingOnly, setPendingOnly] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [confirmTarget, setConfirmTarget] =
    useState<AdminAppointment | null>(null);
  const [rejectTarget, setRejectTarget] = useState<AdminAppointment | null>(
    null,
  );

  const today = sydneyTodayIso();
  const thisWeekStart = weekStartIso(today);
  const thisWeekEnd = thisWeekStart ? shiftIsoDate(thisWeekStart, 6) : null;

  const sortedAppointments = useMemo(
    () =>
      [...appointments].sort((left, right) => {
        const diff = appointmentStartMs(left) - appointmentStartMs(right);
        if (Number.isFinite(diff) && diff !== 0) return diff;
        return left.id.localeCompare(right.id);
      }),
    [appointments],
  );

  const pendingAppointments = sortedAppointments.filter(
    (appointment) => appointment.status === "Pending",
  );
  const pendingRequests = sortedAppointments.filter(
    (appointment) => appointment.pendingChangeRequest !== null,
  );
  const visibleAppointments = pendingOnly
    ? sortedAppointments.filter(
        (appointment) => appointment.status === "Pending",
      )
    : sortedAppointments;

  const groupedAppointments = useMemo(() => {
    const groups: {
      isoDate: string;
      appointments: AdminAppointment[];
    }[] = [];
    for (const appointment of visibleAppointments) {
      const last = groups[groups.length - 1];
      if (last && last.isoDate === appointment.isoDate) {
        last.appointments.push(appointment);
      } else {
        groups.push({
          isoDate: appointment.isoDate,
          appointments: [appointment],
        });
      }
    }
    return groups;
  }, [visibleAppointments]);

  const confirmedCount = appointments.filter(
    (appointment) => appointment.status === "Confirmed",
  ).length;
  const pendingCount = appointments.filter(
    (appointment) => appointment.status === "Pending",
  ).length;
  const cancelledCount = appointments.filter(
    (appointment) => appointment.status === "Cancelled",
  ).length;
  const hasDateFilter = Boolean(fromDate || toDate);
  const filterSummary =
    fromDate && toDate
      ? fromDate === toDate
        ? formatIsoDate(fromDate)
        : `${formatIsoDate(fromDate)} – ${formatIsoDate(toDate)}`
      : fromDate
        ? `From ${formatIsoDate(fromDate)}`
        : toDate
          ? `Up to ${formatIsoDate(toDate)}`
          : "All dates";

  const handleFromChange = (value: string) => {
    const nextTo = value && toDate && toDate < value ? value : toDate;
    onDateFilterChange(value, nextTo);
  };

  const handleToChange = (value: string) => {
    const nextFrom = value && fromDate && fromDate > value ? value : fromDate;
    onDateFilterChange(nextFrom, value);
  };

  const handleResolveRequest = async (
    appointmentId: string,
    requestId: string,
    action: "approve" | "decline",
  ) => {
    if (resolvingId) return;
    setResolvingId(`${requestId}:${action}`);
    try {
      await onResolveChangeRequest(appointmentId, requestId, action);
    } finally {
      setResolvingId(null);
    }
  };

  const handleCreate = async (input: NewAppointmentInput) => {
    await onCreate(input);
    setCreateOpen(false);
  };

  return (
    <div className="space-y-5 lg:space-y-4 xl:space-y-5">
      <ViewHeader
        eyebrow="Scheduling"
        title="Appointments"
        description="Review every scheduled visit, filter by date, assign available carers and keep clients updated."
        aside={
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            disabled={!options}
            className="inline-flex h-[34px] cursor-pointer items-center justify-center gap-1.5 rounded-[7px] bg-brand-dark px-3 text-[11.5px] font-semibold text-white transition-colors hover:bg-brand-darkHover disabled:cursor-default disabled:opacity-50 lg:h-8 lg:gap-1 lg:px-2.5 lg:text-[10.5px] xl:h-[34px] xl:gap-1.5 xl:px-3 xl:text-[11.5px]"
          >
            <Icon
              name="plus"
              className="h-3.5 w-3.5 lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
            />
            New visit
          </button>
        }
      />

      <Card className="p-4 sm:p-5 lg:p-3.5 xl:p-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between lg:gap-3 xl:gap-4">
          <div>
            <h2 className="text-[15px] leading-tight font-semibold text-admin-ink lg:text-[13.5px] xl:text-[15px]">
              Date filter
            </h2>
            <p className="mt-1 text-[12px] text-admin-muted lg:text-[10.5px] xl:text-[12px]">
              Showing {appointments.length}{" "}
              {appointments.length === 1 ? "visit" : "visits"} ·{" "}
              {filterSummary}
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-2.5 lg:gap-2 xl:gap-2.5">
            <label className="w-[calc(50%-5px)] min-w-[128px] text-[11px] font-medium text-admin-secondary sm:w-auto">
              From
              <input
                type="date"
                aria-label="Filter appointments from date"
                value={fromDate}
                max={toDate || undefined}
                onChange={(event) => handleFromChange(event.target.value)}
                className={`mt-1 ${dateFilterInputClass}`}
              />
            </label>
            <label className="w-[calc(50%-5px)] min-w-[128px] text-[11px] font-medium text-admin-secondary sm:w-auto">
              To
              <input
                type="date"
                aria-label="Filter appointments to date"
                value={toDate}
                min={fromDate || undefined}
                onChange={(event) => handleToChange(event.target.value)}
                className={`mt-1 ${dateFilterInputClass}`}
              />
            </label>
            <button
              type="button"
              onClick={() => onDateFilterChange(today, today)}
              aria-pressed={fromDate === today && toDate === today}
              className={cn(
                "inline-flex h-9 cursor-pointer items-center rounded-[7px] border px-2.5 text-[11.5px] font-semibold transition-colors lg:h-8 lg:px-2 lg:text-[10.5px] xl:h-9 xl:px-2.5 xl:text-[11.5px]",
                fromDate === today && toDate === today
                  ? "border-brand-dark bg-brand-dark text-white"
                  : "border-admin-border-strong bg-white text-admin-secondary hover:bg-admin-subtle",
              )}
            >
              Today
            </button>
            {thisWeekStart && thisWeekEnd && (
              <button
                type="button"
                onClick={() =>
                  onDateFilterChange(thisWeekStart, thisWeekEnd)
                }
                aria-pressed={
                  fromDate === thisWeekStart && toDate === thisWeekEnd
                }
                className={cn(
                  "inline-flex h-9 cursor-pointer items-center rounded-[7px] border px-2.5 text-[11.5px] font-semibold transition-colors lg:h-8 lg:px-2 lg:text-[10.5px] xl:h-9 xl:px-2.5 xl:text-[11.5px]",
                  fromDate === thisWeekStart && toDate === thisWeekEnd
                    ? "border-brand-dark bg-brand-dark text-white"
                    : "border-admin-border-strong bg-white text-admin-secondary hover:bg-admin-subtle",
                )}
              >
                This week
              </button>
            )}
            <button
              type="button"
              onClick={() => onDateFilterChange("", "")}
              disabled={!hasDateFilter}
              className="inline-flex h-9 cursor-pointer items-center rounded-[7px] border border-admin-border-strong bg-white px-2.5 text-[11.5px] font-semibold text-admin-secondary transition-colors hover:bg-admin-subtle disabled:cursor-default disabled:opacity-45 lg:h-8 lg:px-2 lg:text-[10.5px] xl:h-9 xl:px-2.5 xl:text-[11.5px]"
            >
              All dates
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:mt-3 lg:gap-2 xl:mt-4 xl:gap-2.5">
          <div className="rounded-[8px] border border-admin-border bg-admin-subtle px-3 py-2.5">
            <p className="text-[10px] font-semibold tracking-[0.06em] text-admin-muted uppercase">
              Confirmed
            </p>
            <p className="mt-1 text-[18px] leading-none font-semibold text-admin-ink tabular-nums">
              {confirmedCount}
            </p>
          </div>
          <div className="rounded-[8px] border border-admin-border bg-admin-subtle px-3 py-2.5">
            <p className="text-[10px] font-semibold tracking-[0.06em] text-admin-muted uppercase">
              Pending
            </p>
            <p
              className={cn(
                "mt-1 text-[18px] leading-none font-semibold tabular-nums",
                pendingCount > 0 ? "text-[#b54708]" : "text-admin-ink",
              )}
            >
              {pendingCount}
            </p>
          </div>
          <div className="rounded-[8px] border border-admin-border bg-admin-subtle px-3 py-2.5">
            <p className="text-[10px] font-semibold tracking-[0.06em] text-admin-muted uppercase">
              Cancelled
            </p>
            <p className="mt-1 text-[18px] leading-none font-semibold text-admin-ink tabular-nums">
              {cancelledCount}
            </p>
          </div>
          <div className="rounded-[8px] border border-admin-border bg-admin-subtle px-3 py-2.5">
            <p className="text-[10px] font-semibold tracking-[0.06em] text-admin-muted uppercase">
              Rostered
            </p>
            <p className="mt-1 text-[18px] leading-none font-semibold text-admin-ink tabular-nums">
              {rosteredHours(appointments)}h
            </p>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 lg:gap-3 xl:grid-cols-12 xl:gap-4">
        <Card className="p-4 sm:p-5 lg:p-3.5 xl:col-span-8 xl:p-4">
          <div className="flex flex-wrap items-start justify-between gap-3 lg:gap-2 xl:gap-3">
            <div>
              <h2 className="text-[15px] leading-tight font-semibold text-admin-ink lg:text-[13.5px] xl:text-[15px]">
                Visit timeline
              </h2>
              <p className="mt-1 text-[12px] text-admin-muted lg:text-[10.5px] xl:mt-1 xl:text-[12px]">
                {visibleAppointments.length}{" "}
                {visibleAppointments.length === 1 ? "visit" : "visits"} ·{" "}
                {filterSummary}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPendingOnly((current) => !current)}
              aria-pressed={pendingOnly}
              className={cn(
                "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[6px] border px-2.5 text-[11px] font-semibold transition-colors lg:h-7 lg:gap-1 lg:px-2 lg:text-[10px] xl:h-8 xl:gap-1.5 xl:px-2.5 xl:text-[11px]",
                pendingOnly
                  ? "border-[#fedf89] bg-[#fffaeb] text-[#b54708]"
                  : "border-admin-border-strong bg-white text-admin-secondary hover:bg-admin-subtle",
              )}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70 lg:h-1 lg:w-1 xl:h-1.5 xl:w-1.5" />
              Pending only ({pendingCount})
            </button>
          </div>

          {groupedAppointments.length > 0 ? (
            <div className="mt-4 space-y-5 lg:mt-3 lg:space-y-4 xl:mt-4 xl:space-y-5">
              {groupedAppointments.map((group) => (
                <section key={group.isoDate}>
                  <h3 className="border-b border-admin-divider pb-2 text-[11px] font-semibold tracking-[0.06em] text-admin-muted uppercase">
                    {formatIsoLongDate(group.isoDate)}
                  </h3>
                  <ol className="mt-3">
                    {group.appointments.map((appointment, index) => (
                      <li
                        key={appointment.id}
                        className="flex gap-3 sm:gap-4 lg:gap-2.5 xl:gap-4"
                      >
                        <div className="w-[58px] shrink-0 pt-3.5 text-right lg:w-[48px] lg:pt-2.5 xl:w-[58px] xl:pt-3.5">
                          <p className="text-[12px] font-semibold text-admin-ink tabular-nums lg:text-[11px] xl:text-[12px]">
                            {appointment.time}
                          </p>
                          <p className="mt-0.5 text-[10.5px] text-admin-muted lg:text-[9.5px] xl:text-[10.5px]">
                            {appointment.duration}
                          </p>
                        </div>

                        <div className="flex flex-col items-center pt-[19px] lg:pt-[15px] xl:pt-[19px]">
                          <span
                            className={cn(
                              "h-2.5 w-2.5 shrink-0 rounded-full ring-4 ring-white lg:h-2 lg:w-2 xl:h-2.5 xl:w-2.5",
                              appointment.status === "Pending"
                                ? "bg-[#d97706]"
                                : appointment.status === "Cancelled"
                                  ? "bg-[#b42318]"
                                  : "bg-brand-dark",
                            )}
                          />
                          {index < group.appointments.length - 1 && (
                            <span className="mt-1 w-px flex-1 bg-admin-border" />
                          )}
                        </div>

                        <div
                          className={cn(
                            "mb-3 min-w-0 flex-1 rounded-[8px] border p-3.5 lg:mb-2.5 lg:rounded-[7px] lg:p-2.5 xl:mb-3 xl:rounded-[8px] xl:p-3.5",
                            appointment.status === "Pending"
                              ? "border-[#fedf89] bg-[#fffdf7]"
                              : appointment.status === "Cancelled"
                                ? "border-admin-border bg-admin-subtle"
                                : "border-admin-border bg-white",
                          )}
                        >
                          <div className="flex items-start justify-between gap-3 lg:gap-2 xl:gap-3">
                            <div className="flex min-w-0 items-center gap-2.5 lg:gap-2 xl:gap-2.5">
                              <Avatar name={appointment.client} size="md" />
                              <div className="min-w-0">
                                <p className="truncate text-[12.5px] font-semibold text-admin-ink lg:text-[11.5px] xl:text-[12.5px]">
                                  {appointment.client}
                                </p>
                                <p className="mt-0.5 truncate text-[11.5px] text-admin-muted lg:text-[10px] xl:text-[11.5px]">
                                  {appointment.service}
                                </p>
                              </div>
                            </div>
                            <AppointmentStatusPill status={appointment.status} />
                          </div>

                          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11.5px] text-admin-secondary lg:mt-2 lg:gap-x-2.5 lg:text-[10.5px] xl:mt-2.5 xl:gap-x-3 xl:text-[11.5px]">
                            <span className="flex items-center gap-1.5 lg:gap-1 xl:gap-1.5">
                              <Icon
                                name="calendar"
                                className="h-3.5 w-3.5 text-admin-faint lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
                              />
                              {appointment.dateLabel} · {appointment.time} (
                              {appointment.duration})
                            </span>
                            {appointment.source === "public" && (
                              <span className="inline-flex items-center rounded-[4px] bg-[#eff8f6] px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.02em] text-[#164e4a]">
                                Website booking
                              </span>
                            )}
                            {appointment.source === "portal" && (
                              <span className="inline-flex items-center rounded-[4px] bg-[#eef3f8] px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.02em] text-[#2d5d8a]">
                                Portal booking
                              </span>
                            )}
                          </div>

                          {(appointment.clientPhone ||
                            appointment.clientEmail) && (
                            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] lg:mt-1.5 lg:gap-x-3 lg:text-[10.5px] xl:mt-2 xl:gap-x-4 xl:text-[11.5px]">
                              {appointment.clientPhone && (
                                <a
                                  href={`tel:${appointment.clientPhone}`}
                                  className="inline-flex items-center gap-1.5 font-medium text-admin-secondary transition-colors hover:text-brand-dark lg:gap-1 xl:gap-1.5"
                                >
                                  <Icon
                                    name="phone"
                                    className="h-3.5 w-3.5 text-admin-muted lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
                                  />
                                  {appointment.clientPhone}
                                </a>
                              )}
                              {appointment.clientEmail && (
                                <a
                                  href={`mailto:${appointment.clientEmail}`}
                                  className="inline-flex min-w-0 items-center gap-1.5 text-admin-muted transition-colors hover:text-brand-dark lg:gap-1 xl:gap-1.5"
                                >
                                  <Icon
                                    name="mail"
                                    className="h-3.5 w-3.5 shrink-0 text-admin-faint lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
                                  />
                                  <span className="truncate">
                                    {appointment.clientEmail}
                                  </span>
                                </a>
                              )}
                            </div>
                          )}

                          {appointment.notes && (
                            <p className="mt-2.5 flex items-start gap-1.5 rounded-[6px] bg-admin-subtle px-2.5 py-2 text-[11.5px] leading-relaxed text-admin-secondary lg:mt-2 lg:gap-1 xl:mt-2.5 xl:gap-1.5">
                              <Icon
                                name="note"
                                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-admin-faint lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
                              />
                              <span className="break-words whitespace-pre-line">
                                {appointment.notes}
                              </span>
                            </p>
                          )}

                          {appointment.status === "Cancelled" &&
                            (appointment.teamRejectionReason ||
                              appointment.rejectionReason) && (
                              <div className="mt-2.5 rounded-[6px] border border-[#fecdca] bg-[#fef3f2] px-2.5 py-2 text-[11.5px] leading-relaxed text-[#912018]">
                                <span className="font-semibold">
                                  {appointment.teamRejectionReason
                                    ? "Team member rejection reason:"
                                    : "Rejection reason:"}
                                </span>{" "}
                                {appointment.teamRejectionReason ??
                                  appointment.rejectionReason}
                              </div>
                            )}

                          {appointment.pendingChangeRequest && (
                            <div className="mt-3 rounded-[8px] border border-[#fedf89] bg-[#fffaf0] p-3 lg:mt-2.5 lg:rounded-[7px] lg:p-2.5 xl:mt-3 xl:p-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#93370d] lg:text-[10.5px] xl:text-[11.5px]">
                                  <Icon
                                    name="spark"
                                    className="h-3.5 w-3.5 lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
                                  />
                                  Client portal request ·{" "}
                                  {
                                    appointment.pendingChangeRequest
                                      .kindLabel
                                  }
                                </p>
                                <span className="text-[10.5px] text-[#b54708] lg:text-[9.5px] xl:text-[10.5px]">
                                  {
                                    appointment.pendingChangeRequest
                                      .createdLabel
                                  }
                                </span>
                              </div>
                              {appointment.pendingChangeRequest
                                .preferredDateLabel && (
                                <p className="mt-1.5 text-[11.5px] text-[#93370d] lg:text-[10.5px] xl:text-[11.5px]">
                                  Preferred:{" "}
                                  {
                                    appointment.pendingChangeRequest
                                      .preferredDateLabel
                                  }
                                  {appointment.pendingChangeRequest
                                    .preferredTimeLabel
                                    ? ` at ${appointment.pendingChangeRequest.preferredTimeLabel}`
                                    : ""}
                                </p>
                              )}
                              {appointment.pendingChangeRequest.note && (
                                <p className="mt-1.5 rounded-[6px] bg-white/70 px-2.5 py-2 text-[11.5px] leading-relaxed text-admin-secondary lg:text-[10.5px] xl:text-[11.5px]">
                                  <span className="font-semibold text-admin-ink">
                                    Client note:
                                  </span>{" "}
                                  {appointment.pendingChangeRequest.note}
                                </p>
                              )}
                              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleResolveRequest(
                                      appointment.id,
                                      appointment.pendingChangeRequest!.id,
                                      "approve",
                                    )
                                  }
                                  disabled={resolvingId !== null}
                                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[7px] bg-brand-dark px-3 text-[11.5px] font-semibold text-white transition-colors hover:bg-brand-darkHover disabled:cursor-default disabled:opacity-60 lg:h-7 lg:px-2.5 lg:text-[10px] xl:h-8 xl:px-3 xl:text-[11.5px]"
                                >
                                  <Icon
                                    name="check"
                                    className="h-3.5 w-3.5 lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
                                  />
                                  {resolvingId ===
                                  `${appointment.pendingChangeRequest.id}:approve`
                                    ? "Applying..."
                                    : appointment.pendingChangeRequest.kind ===
                                        "cancellation"
                                      ? "Approve cancellation"
                                      : "Approve reschedule"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleResolveRequest(
                                      appointment.id,
                                      appointment.pendingChangeRequest!.id,
                                      "decline",
                                    )
                                  }
                                  disabled={resolvingId !== null}
                                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[7px] border border-admin-border-strong bg-white px-3 text-[11.5px] font-semibold text-admin-secondary transition-colors hover:bg-admin-subtle disabled:cursor-default disabled:opacity-60 lg:h-7 lg:px-2.5 lg:text-[10px] xl:h-8 xl:px-3 xl:text-[11.5px]"
                                >
                                  {resolvingId ===
                                  `${appointment.pendingChangeRequest.id}:decline`
                                    ? "Saving..."
                                    : "Decline"}
                                </button>
                              </div>
                            </div>
                          )}

                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-admin-divider pt-3 lg:mt-2.5 lg:pt-2.5 xl:mt-3 xl:pt-3">
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] text-admin-secondary lg:gap-x-3 lg:text-[10.5px] xl:gap-x-4 xl:text-[11.5px]">
                              <span className="flex items-center gap-1.5 lg:gap-1 xl:gap-1.5">
                                <Avatar name={appointment.carer} size="sm" />
                                {appointment.carer}
                              </span>
                              <span className="flex items-center gap-1 text-admin-muted">
                                <Icon
                                  name="pin"
                                  className="h-3.5 w-3.5 text-admin-faint lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
                                />
                                {appointment.suburb}
                              </span>
                            </div>
                            {appointment.status === "Pending" && (
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmTarget(appointment)
                                  }
                                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[7px] bg-brand-dark px-3 text-[11.5px] font-semibold text-white transition-colors hover:bg-brand-darkHover lg:h-7 lg:gap-1 lg:px-2.5 lg:text-[10px] xl:h-8 xl:gap-1.5 xl:px-3 xl:text-[11.5px]"
                                >
                                  <Icon
                                    name="check"
                                    className="h-3.5 w-3.5 lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
                                  />
                                  Confirm visit
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRejectTarget(appointment)
                                  }
                                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[7px] border border-[#f0c8c3] bg-white px-3 text-[11.5px] font-semibold text-[#b42318] transition-colors hover:bg-[#fef3f2] lg:h-7 lg:px-2.5 lg:text-[10px] xl:h-8 xl:px-3 xl:text-[11.5px]"
                                >
                                  <Icon
                                    name="close"
                                    className="h-3.5 w-3.5 lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
                                  />
                                  Reject
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ol>
                </section>
              ))}
            </div>
          ) : (
            <div className="mt-4 flex flex-col items-center justify-center rounded-[10px] border border-dashed border-admin-border-strong bg-admin-subtle px-6 py-10 text-center lg:mt-3 lg:rounded-[9px] lg:px-5 lg:py-8 xl:mt-4 xl:rounded-[10px] xl:px-6 xl:py-10">
              <span className="flex h-10 w-10 items-center justify-center rounded-[8px] border border-[#abefc6] bg-[#ecfdf3] text-[#067647] lg:h-9 lg:w-9 xl:h-10 xl:w-10">
                <Icon
                  name="check"
                  className="h-[18px] w-[18px] lg:h-4 lg:w-4 xl:h-[18px] xl:w-[18px]"
                />
              </span>
              <p className="mt-3 text-[14px] font-semibold text-admin-ink lg:mt-2.5 lg:text-[13px] xl:mt-3 xl:text-[14px]">
                {pendingOnly
                  ? "No pending visits in this view"
                  : hasDateFilter
                    ? "No visits match this date filter"
                    : "No visits scheduled yet"}
              </p>
              <p className="mt-1 max-w-[320px] text-[12px] leading-relaxed text-admin-muted lg:text-[10.5px] xl:text-[12px]">
                {pendingOnly
                  ? "Every visit in this date range has been actioned."
                  : hasDateFilter
                    ? "Try a wider date range or choose All dates to see every appointment."
                    : "Schedule a visit with the New visit button or wait for a booking request."}
              </p>
              {pendingOnly ? (
                <button
                  type="button"
                  onClick={() => setPendingOnly(false)}
                  className="mt-4 cursor-pointer rounded-[7px] border border-admin-border-strong bg-white px-3 py-1.5 text-[11.5px] font-semibold text-admin-secondary transition-colors hover:bg-admin-subtle lg:mt-3 lg:px-2.5 lg:py-1 lg:text-[10.5px] xl:mt-4 xl:px-3 xl:py-1.5 xl:text-[11.5px]"
                >
                  Show all visits
                </button>
              ) : (
                hasDateFilter && (
                  <button
                    type="button"
                    onClick={() => onDateFilterChange("", "")}
                    className="mt-4 cursor-pointer rounded-[7px] border border-admin-border-strong bg-white px-3 py-1.5 text-[11.5px] font-semibold text-admin-secondary transition-colors hover:bg-admin-subtle lg:mt-3 lg:px-2.5 lg:py-1 lg:text-[10.5px] xl:mt-4 xl:px-3 xl:py-1.5 xl:text-[11.5px]"
                  >
                    Show all dates
                  </button>
                )
              )}
            </div>
          )}
        </Card>

        <Card className="flex flex-col p-4 sm:p-5 lg:p-3.5 xl:col-span-4 xl:p-4">
          <div className="flex items-start justify-between gap-3 lg:gap-2 xl:gap-3">
            <div>
              <h2 className="text-[15px] leading-tight font-semibold text-admin-ink lg:text-[13.5px] xl:text-[15px]">
                Pending confirmations
              </h2>
              <p className="mt-1 text-[12px] text-admin-muted lg:text-[10.5px] xl:mt-1 xl:text-[12px]">
                Visits waiting for a decision in this view
              </p>
            </div>
            <span className="inline-flex min-w-[22px] shrink-0 items-center justify-center rounded-[5px] bg-[#fffaeb] px-1.5 py-0.5 text-[11px] font-semibold text-[#b54708] ring-1 ring-[#fedf89] ring-inset lg:min-w-[19px] lg:px-1 lg:text-[10px] xl:min-w-[22px] xl:px-1.5 xl:text-[11px]">
              {pendingAppointments.length}
            </span>
          </div>

          {pendingRequests.length > 0 && (
            <div className="mt-3 rounded-[8px] border border-[#fedf89] bg-[#fffaf0] px-3 py-2 text-[11px] leading-relaxed text-[#93370d] lg:mt-2.5 lg:text-[10px] xl:mt-3 xl:text-[11px]">
              {pendingRequests.length === 1
                ? "1 portal change request is waiting for review in the timeline."
                : `${pendingRequests.length} portal change requests are waiting for review in the timeline.`}
            </div>
          )}

          {pendingAppointments.length > 0 ? (
            <ul className="mt-3 flex-1 divide-y divide-admin-divider lg:mt-2.5 xl:mt-3">
              {pendingAppointments.map((appointment) => (
                <li
                  key={appointment.id}
                  className="flex items-center gap-3 py-3 lg:gap-2.5 lg:py-2.5 xl:gap-3 xl:py-3"
                >
                  <Avatar name={appointment.client} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-medium text-admin-ink lg:text-[11px] xl:text-[12px]">
                      {appointment.client}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-admin-muted lg:text-[9.5px] xl:text-[11px]">
                      {appointment.dateLabel} · {appointment.time} ·{" "}
                      {appointment.carer}
                    </p>
                    {appointment.clientPhone && (
                      <p className="mt-0.5 flex items-center gap-1 truncate text-[10.5px] text-admin-muted lg:text-[9.5px] xl:text-[10.5px]">
                        <Icon
                          name="phone"
                          className="h-3 w-3 shrink-0 lg:h-2.5 lg:w-2.5 xl:h-3 xl:w-3"
                        />
                        {appointment.clientPhone}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={() => setConfirmTarget(appointment)}
                      className="inline-flex h-7 cursor-pointer items-center justify-center rounded-[6px] border border-admin-border-strong bg-white px-2.5 text-[11px] font-semibold text-brand-dark transition-colors hover:border-brand-dark hover:bg-admin-subtle lg:h-6 lg:px-2 lg:text-[10px] xl:h-7 xl:px-2.5 xl:text-[11px]"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setRejectTarget(appointment)}
                      className="inline-flex h-7 cursor-pointer items-center justify-center rounded-[6px] border border-[#f0c8c3] bg-white px-2.5 text-[11px] font-semibold text-[#b42318] transition-colors hover:bg-[#fef3f2] lg:h-6 lg:px-2 lg:text-[10px] xl:h-7 xl:px-2.5 xl:text-[11px]"
                    >
                      Reject
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-3 flex flex-1 flex-col items-center justify-center rounded-[8px] border border-dashed border-admin-border-strong bg-admin-subtle px-5 py-8 text-center lg:mt-2.5 lg:rounded-[7px] lg:px-4 lg:py-7 xl:mt-3 xl:rounded-[8px] xl:px-5 xl:py-8">
              <span className="flex h-10 w-10 items-center justify-center rounded-[8px] border border-[#abefc6] bg-[#ecfdf3] text-[#067647] lg:h-9 lg:w-9 xl:h-10 xl:w-10">
                <Icon
                  name="check"
                  className="h-[18px] w-[18px] lg:h-4 lg:w-4 xl:h-[18px] xl:w-[18px]"
                />
              </span>
              <p className="mt-3 text-[14px] font-semibold text-admin-ink lg:mt-2.5 lg:text-[13px] xl:mt-3 xl:text-[14px]">
                All caught up
              </p>
              <p className="mt-1 max-w-[240px] text-[11.5px] leading-relaxed text-admin-muted lg:text-[10px] xl:text-[11.5px]">
                There are no pending visits waiting for confirmation or
                rejection in this view.
              </p>
            </div>
          )}

          <p className="mt-3 flex items-start gap-2 border-t border-admin-divider pt-3 text-[11px] leading-relaxed text-admin-muted lg:mt-2.5 lg:gap-1.5 lg:pt-2.5 lg:text-[10px] xl:mt-3 xl:gap-2 xl:pt-3 xl:text-[11px]">
            <Icon
              name="spark"
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-gold lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
            />
            Confirming assigns an available team member and queues a confirmation
            email. Rejecting cancels the visit and shares the reason with the
            client.
          </p>
        </Card>
      </div>

      {createOpen && options && (
        <NewAppointmentDialog
          options={options}
          minDate={today}
          onClose={() => setCreateOpen(false)}
          onSubmit={handleCreate}
        />
      )}

      {confirmTarget && (
        <ConfirmAppointmentDialog
          appointment={confirmTarget}
          appointments={appointments}
          options={options}
          onClose={() => setConfirmTarget(null)}
          onConfirm={onConfirm}
        />
      )}

      {rejectTarget && (
        <RejectAppointmentDialog
          appointment={rejectTarget}
          onClose={() => setRejectTarget(null)}
          onReject={onReject}
        />
      )}
    </div>
  );
}
