"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  ApiError,
  errorMessage,
  teamAcceptAppointment,
  teamGetDashboard,
  teamLogout,
  teamRejectAppointment,
  type TeamAppointment,
  type TeamDashboardData,
  type TeamUser,
} from "@/lib/team";
import PortalIcon from "@/components/portal/icons";

interface TeamDashboardProps {
  initialUser: TeamUser;
}

interface ToastState {
  message: string;
  tone: "success" | "error";
}

function statusPill(status: string, label: string) {
  const tone =
    status === "confirmed"
      ? "border-[#cfe4dc] bg-[#ecf5f1] text-[#0f5f55]"
      : status === "pending"
        ? "border-[#efddb9] bg-[#fdf6e8] text-[#83540a]"
        : status === "cancelled"
          ? "border-[#f3d4d0] bg-[#fdf1f0] text-[#a1281e]"
          : "border-[#dfe4e1] bg-[#f3f5f3] text-[#53615c]";
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2 py-1 text-[10.5px] leading-none font-semibold ${tone}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}

function DateBlock({ appointment }: { appointment: TeamAppointment }) {
  return (
    <div className="flex h-fit w-[60px] shrink-0 flex-col items-center rounded-lg border border-[#dbe5e0] bg-[#f1f6f4] px-2 py-2.5 text-center text-[#14544c]">
      <span className="text-[9.5px] font-semibold tracking-[0.08em] uppercase opacity-70">
        {appointment.dayLabel.slice(0, 3)}
      </span>
      <span className="mt-0.5 text-[13.5px] leading-tight font-semibold tracking-[-0.01em]">
        {appointment.shortDate}
      </span>
      <span className="mt-1 text-[10px] font-medium opacity-75">
        {appointment.time}
      </span>
    </div>
  );
}

function VisitDetails({ appointment }: { appointment: TeamAppointment }) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-[#4b5a54]">
      <span className="flex items-center gap-1.5">
        <PortalIcon name="users" className="h-3.5 w-3.5 text-[#7e8b85]" />
        {appointment.client}
      </span>
      <span className="flex items-center gap-1.5">
        <PortalIcon name="clock" className="h-3.5 w-3.5 text-[#7e8b85]" />
        {appointment.time} · {appointment.duration}
      </span>
      <span className="flex items-center gap-1.5">
        <PortalIcon name="pin" className="h-3.5 w-3.5 text-[#7e8b85]" />
        {appointment.suburb}
      </span>
    </div>
  );
}

function RejectVisitDialog({
  appointment,
  onClose,
  onReject,
}: {
  appointment: TeamAppointment;
  onClose: () => void;
  onReject: (id: string, reason: string) => Promise<boolean>;
}) {
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [onClose, submitting]);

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
    const ok = await onReject(appointment.id, trimmed);
    setSubmitting(false);
    if (ok) {
      onClose();
    } else {
      setError("The appointment could not be rejected. Please try again.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center p-3 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reject-visit-title"
    >
      <button
        type="button"
        aria-label="Close reject dialog"
        onClick={submitting ? undefined : onClose}
        className="absolute inset-0 cursor-default bg-[#0b1f1d]/50 backdrop-blur-sm"
      />
      <div className="relative w-full max-w-[480px] overflow-hidden rounded-2xl border border-[#e1e5e1] bg-white shadow-[0_20px_48px_rgba(16,24,40,0.2)]">
        <div className="flex items-start justify-between gap-4 border-b border-[#edf0ed] px-5 py-4">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.08em] text-[#6b7872] uppercase">
              Assigned visit
            </p>
            <h2
              id="reject-visit-title"
              className="mt-1 text-[18px] leading-tight font-semibold tracking-[-0.01em] text-[#13231e]"
            >
              Reject this appointment?
            </h2>
            <p className="mt-1 text-[12px] leading-relaxed text-[#62706a]">
              {appointment.service} · {appointment.client} ·{" "}
              {appointment.dateLabel}, {appointment.time}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close reject dialog"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#dfe4e1] text-[#62706a] transition-colors hover:bg-[#f4f6f4] disabled:cursor-default disabled:opacity-50"
          >
            <PortalIcon name="close" className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-5 py-5">
          <label
            htmlFor="team-reject-reason"
            className="block text-[12.5px] font-semibold text-[#25352f]"
          >
            Reason for rejecting <span className="text-[#a1281e]">*</span>
          </label>
          <textarea
            id="team-reject-reason"
            required
            autoFocus
            rows={4}
            maxLength={1000}
            value={reason}
            onChange={(event) => {
              setReason(event.target.value);
              if (error) setError(null);
            }}
            placeholder="Let the care team know why you can't take this visit..."
            className="mt-1.5 block w-full resize-y rounded-lg border border-[#d4dcd7] bg-white px-3 py-2.5 text-[13px] leading-relaxed text-[#172721] placeholder:text-[#98a39e] focus:border-[#14544c] focus:ring-2 focus:ring-[#14544c]/10 focus:outline-none"
          />
          <div className="mt-1.5 flex items-start justify-between gap-3">
            <p className="text-[11px] leading-snug text-[#7b8781]">
              This reason is only visible to administrators.
            </p>
            <span className="shrink-0 text-[10.5px] text-[#98a39e] tabular-nums">
              {reason.length}/1000
            </span>
          </div>

          {error && (
            <p
              role="alert"
              className="mt-3 rounded-lg border border-[#f3d4d0] bg-[#fdf1f0] px-3 py-2 text-[11.5px] text-[#912018]"
            >
              {error}
            </p>
          )}

          <div className="mt-5 flex flex-col-reverse gap-2 border-t border-[#edf0ed] pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="h-9 cursor-pointer rounded-lg border border-[#d4dcd7] bg-white px-3.5 text-[12px] font-semibold text-[#4b5a54] transition-colors hover:bg-[#f4f6f4] disabled:cursor-default disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-9 cursor-pointer items-center justify-center rounded-lg bg-[#a1281e] px-3.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#861f17] disabled:cursor-default disabled:opacity-60"
            >
              {submitting ? "Rejecting..." : "Reject appointment"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EmptyState({
  icon,
  title,
  description,
}: {
  icon: "check" | "calendar" | "clock";
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#d9e0dc] bg-white px-6 py-9 text-center">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#e1e5e1] bg-[#f5f7f5] text-[#5f6d67]">
        <PortalIcon name={icon} className="h-4 w-4" />
      </span>
      <p className="mt-3 text-[13.5px] font-semibold text-[#25352f]">{title}</p>
      <p className="mt-1 max-w-[360px] text-[12px] leading-relaxed text-[#6b7872]">
        {description}
      </p>
    </div>
  );
}

export default function TeamDashboard({ initialUser }: TeamDashboardProps) {
  const [data, setData] = useState<TeamDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<TeamAppointment | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const redirectToExpired = useCallback(() => {
    window.location.replace("/team/login");
  }, []);

  useEffect(() => {
    let cancelled = false;
    teamGetDashboard()
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 401) {
          redirectToExpired();
          return;
        }
        setLoadError(errorMessage(error));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadToken, redirectToExpired]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const applyAppointmentResult = (appointment: TeamAppointment) => {
    setData((previous) => {
      if (!previous) return previous;
      const pending = previous.pending.filter(
        (entry) => entry.id !== appointment.id,
      );
      const upcoming =
        appointment.status === "confirmed"
          ? [
              ...previous.upcoming.filter(
                (entry) => entry.id !== appointment.id,
              ),
              appointment,
            ].sort(
              (left, right) =>
                new Date(left.startsAt).getTime() -
                new Date(right.startsAt).getTime(),
            )
          : previous.upcoming.filter((entry) => entry.id !== appointment.id);
      const past =
        appointment.status === "cancelled"
          ? [
              appointment,
              ...previous.past.filter(
                (entry) => entry.id !== appointment.id,
              ),
            ]
          : previous.past.filter((entry) => entry.id !== appointment.id);
      return { pending, upcoming, past };
    });
  };

  const handleAccept = async (appointment: TeamAppointment) => {
    if (busyId) return;
    setBusyId(appointment.id);
    try {
      const result = await teamAcceptAppointment(appointment.id);
      applyAppointmentResult(result.appointment);
      setToast({
        message: `Visit accepted for ${result.appointment.client}`,
        tone: "success",
      });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        redirectToExpired();
        return;
      }
      setToast({ message: errorMessage(error), tone: "error" });
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (
    id: string,
    reason: string,
  ): Promise<boolean> => {
    try {
      const result = await teamRejectAppointment(id, reason);
      applyAppointmentResult(result.appointment);
      setToast({
        message: `Visit rejected for ${result.appointment.client}. The care team has been notified.`,
        tone: "success",
      });
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        redirectToExpired();
        return false;
      }
      setToast({ message: errorMessage(error), tone: "error" });
      return false;
    }
  };

  const handleLogout = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await teamLogout();
      redirectToExpired();
    } catch {
      setSigningOut(false);
      setToast({ message: "Unable to sign out. Please try again.", tone: "error" });
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f5f2] text-[#172721]">
      <header className="sticky top-0 z-30 border-b border-[#e1e5e1] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1180px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#123f3b] text-white">
              <PortalIcon name="users" className="h-4 w-4" />
            </span>
            <div className="min-w-0 leading-none">
              <div className="flex items-center gap-2">
                <p className="truncate text-[15px] font-semibold tracking-[-0.01em] text-[#13231e]">
                  Sydney Care
                </p>
                <span className="rounded-md bg-[#eaf2ef] px-1.5 py-0.5 text-[9.5px] font-semibold tracking-[0.04em] text-[#14544c]">
                  Team
                </span>
              </div>
              <p className="mt-1 text-[9px] font-semibold tracking-[0.12em] text-[#74827c] uppercase">
                Team dashboard
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="hidden text-right leading-tight sm:block">
              <p className="text-[12px] font-semibold text-[#25352f]">
                {initialUser.name}
              </p>
              <p className="mt-0.5 text-[10.5px] text-[#74827c]">
                {initialUser.role}
              </p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              disabled={signingOut}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#d4dcd7] bg-white px-3 text-[12px] font-semibold text-[#42524c] transition-colors hover:bg-[#f4f6f4] disabled:cursor-default disabled:opacity-60"
            >
              <PortalIcon name="logout" className="h-3.5 w-3.5" />
              {signingOut ? "Signing out..." : "Sign out"}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1180px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[10.5px] font-semibold tracking-[0.09em] text-[#6b7872] uppercase">
              Assigned to you
            </p>
            <h1 className="mt-1.5 text-[26px] leading-tight font-semibold tracking-[-0.02em] text-[#13231e] lg:text-[30px]">
              Welcome back, {initialUser.firstName}
            </h1>
            <p className="mt-2 max-w-[560px] text-[13px] leading-relaxed text-[#62706a]">
              Review the visits assigned to you. Accept a visit to confirm you
              can attend, or reject it with a reason for the care team.
            </p>
          </div>
        </div>

        {loading ? (
          <div
            aria-busy="true"
            aria-live="polite"
            className="mt-6 grid gap-4 md:grid-cols-3"
          >
            <span className="sr-only">Loading your assigned visits...</span>
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="h-[108px] animate-pulse rounded-xl border border-[#e1e5e1] bg-white"
              />
            ))}
          </div>
        ) : loadError ? (
          <div className="mt-6 rounded-xl border border-[#f3d4d0] bg-white px-6 py-8 text-center">
            <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#fdf1f0] text-[#a1281e]">
              <PortalIcon name="alert" className="h-5 w-5" />
            </span>
            <p className="mt-3 text-[14px] font-semibold text-[#13231e]">
              Unable to load your dashboard
            </p>
            <p className="mt-1 text-[12.5px] text-[#62706a]">{loadError}</p>
            <button
              type="button"
              onClick={() => {
                setLoadError(null);
                setLoading(true);
                setReloadToken((value) => value + 1);
              }}
              className="mt-4 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#123f3b] px-3.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#0e322f]"
            >
              <PortalIcon name="refresh" className="h-3.5 w-3.5" />
              Try again
            </button>
          </div>
        ) : data ? (
          <>
            <div className="mt-6 grid grid-cols-3 divide-x divide-[#eef0ee] overflow-hidden rounded-xl border border-[#e1e5e1] bg-white">
              <div className="px-4 py-4 sm:px-5">
                <p className="text-[10.5px] font-semibold tracking-[0.06em] text-[#6b7872] uppercase">
                  Needs response
                </p>
                <p className="mt-1.5 text-[26px] leading-none font-semibold text-[#13231e] tabular-nums">
                  {data.pending.length}
                </p>
                <p className="mt-1.5 text-[11px] text-[#74827c]">
                  Awaiting accept or reject
                </p>
              </div>
              <div className="px-4 py-4 sm:px-5">
                <p className="text-[10.5px] font-semibold tracking-[0.06em] text-[#6b7872] uppercase">
                  Upcoming
                </p>
                <p className="mt-1.5 text-[26px] leading-none font-semibold text-[#13231e] tabular-nums">
                  {data.upcoming.length}
                </p>
                <p className="mt-1.5 text-[11px] text-[#74827c]">
                  Accepted visits
                </p>
              </div>
              <div className="px-4 py-4 sm:px-5">
                <p className="text-[10.5px] font-semibold tracking-[0.06em] text-[#6b7872] uppercase">
                  Past
                </p>
                <p className="mt-1.5 text-[26px] leading-none font-semibold text-[#13231e] tabular-nums">
                  {data.past.length}
                </p>
                <p className="mt-1.5 text-[11px] text-[#74827c]">
                  Completed & cancelled
                </p>
              </div>
            </div>

            <section className="mt-8" aria-labelledby="pending-visits-heading">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <h2
                    id="pending-visits-heading"
                    className="text-[18px] leading-tight font-semibold tracking-[-0.01em] text-[#13231e]"
                  >
                    Visits awaiting your response
                  </h2>
                  <p className="mt-1 text-[12.5px] text-[#6b7872]">
                    Accepting confirms you&apos;ll attend. Rejecting cancels
                    the assignment for the care team to review.
                  </p>
                </div>
                <span className="shrink-0 rounded-md border border-[#efddb9] bg-[#fdf6e8] px-2 py-1 text-[10.5px] font-semibold text-[#83540a]">
                  {data.pending.length} pending
                </span>
              </div>

              <div className="mt-4">
                {data.pending.length === 0 ? (
                  <EmptyState
                    icon="check"
                    title="You're all caught up"
                    description="There are no new visits waiting for your response."
                  />
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {data.pending.map((appointment) => {
                      const busy = busyId === appointment.id;
                      return (
                        <article
                          key={appointment.id}
                          className="rounded-xl border border-[#e1e5e1] bg-white p-5 shadow-[0_2px_10px_rgba(18,63,59,0.03)]"
                        >
                          <div className="flex gap-4">
                            <DateBlock appointment={appointment} />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <h3 className="text-[15.5px] leading-snug font-semibold tracking-[-0.01em] text-[#13231e]">
                                    {appointment.service}
                                  </h3>
                                  <p className="mt-0.5 text-[11.5px] text-[#6b7872]">
                                    {appointment.dateLabel}
                                  </p>
                                </div>
                                {statusPill(
                                  appointment.status,
                                  "Response needed",
                                )}
                              </div>
                              <VisitDetails appointment={appointment} />
                            </div>
                          </div>
                          <div className="mt-4 flex flex-col gap-2 border-t border-[#edf0ed] pt-4 sm:flex-row sm:items-center sm:justify-between">
                            <span className="text-[11px] text-[#7b8781]">
                              Can you take this visit?
                            </span>
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => setRejecting(appointment)}
                                disabled={busy}
                                className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#f3d4d0] bg-white px-3 text-[12px] font-semibold text-[#a1281e] transition-colors hover:bg-[#fdf1f0] disabled:cursor-default disabled:opacity-50"
                              >
                                <PortalIcon
                                  name="calendarX"
                                  className="h-3.5 w-3.5"
                                />
                                Reject
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAccept(appointment)}
                                disabled={busy}
                                className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#123f3b] px-3 text-[12px] font-semibold text-white transition-colors hover:bg-[#0e322f] disabled:cursor-default disabled:opacity-60"
                              >
                                <PortalIcon
                                  name="check"
                                  className="h-3.5 w-3.5"
                                />
                                {busy ? "Accepting..." : "Accept visit"}
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>

            <section className="mt-8" aria-labelledby="upcoming-visits-heading">
              <h2
                id="upcoming-visits-heading"
                className="text-[18px] leading-tight font-semibold tracking-[-0.01em] text-[#13231e]"
              >
                Upcoming visits
              </h2>
              <div className="mt-4">
                {data.upcoming.length === 0 ? (
                  <EmptyState
                    icon="calendar"
                    title="No upcoming visits"
                    description="Accepted visits assigned to you will appear here."
                  />
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {data.upcoming.map((appointment) => (
                      <article
                        key={appointment.id}
                        className="rounded-xl border border-[#e1e5e1] bg-white p-5"
                      >
                        <div className="flex gap-4">
                          <DateBlock appointment={appointment} />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0">
                                <h3 className="text-[15px] leading-snug font-semibold text-[#13231e]">
                                  {appointment.service}
                                </h3>
                                <p className="mt-0.5 text-[11.5px] text-[#6b7872]">
                                  {appointment.dateLabel}
                                </p>
                              </div>
                              {statusPill(
                                appointment.status,
                                appointment.statusLabel,
                              )}
                            </div>
                            <VisitDetails appointment={appointment} />
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </section>

            <section className="mt-8" aria-labelledby="past-visits-heading">
              <h2
                id="past-visits-heading"
                className="text-[18px] leading-tight font-semibold tracking-[-0.01em] text-[#13231e]"
              >
                Past visits
              </h2>
              <div className="mt-4">
                {data.past.length === 0 ? (
                  <EmptyState
                    icon="clock"
                    title="No past visits yet"
                    description="Completed and cancelled visits will be listed here."
                  />
                ) : (
                  <ul className="divide-y divide-[#edf0ed] overflow-hidden rounded-xl border border-[#e1e5e1] bg-white">
                    {data.past.slice(0, 25).map((appointment) => (
                      <li
                        key={appointment.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5"
                      >
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-[#25352f]">
                            {appointment.service}
                          </p>
                          <p className="mt-0.5 text-[11.5px] text-[#6b7872]">
                            {appointment.client} · {appointment.dateLabel} ·{" "}
                            {appointment.time} · {appointment.suburb}
                          </p>
                        </div>
                        {statusPill(
                          appointment.status,
                          appointment.statusLabel,
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          </>
        ) : null}
      </main>

      {rejecting && (
        <RejectVisitDialog
          appointment={rejecting}
          onClose={() => setRejecting(null)}
          onReject={handleReject}
        />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed right-1/2 bottom-5 z-[80] flex max-w-[calc(100vw-2rem)] translate-x-1/2 items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-[12px] font-medium text-white shadow-[0_12px_32px_rgba(16,24,40,0.22)] sm:right-6 sm:translate-x-0 ${
            toast.tone === "error" ? "bg-[#7a271a]" : "bg-[#123f3b]"
          }`}
        >
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/15">
            <PortalIcon
              name={toast.tone === "error" ? "close" : "check"}
              className="h-3 w-3"
            />
          </span>
          <span className="truncate">{toast.message}</span>
        </div>
      )}
    </div>
  );
}
