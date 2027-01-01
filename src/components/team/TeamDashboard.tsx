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
import UserAvatar from "@/components/portal/UserAvatar";
import TeamProfileDialog from "./TeamProfileDialog";
import { avatarImageSrc } from "@/lib/avatar";

interface TeamDashboardProps {
  initialUser: TeamUser;
}

interface ToastState {
  message: string;
  tone: "success" | "error";
}

function StatusPill({ status, label }: { status: string; label: string }) {
  const tone =
    status === "confirmed"
      ? "border-[#cde5db] bg-[#eef7f3] text-[#0f5f55]"
      : status === "pending"
        ? "border-[#ecd9ac] bg-[#fcf6e8] text-[#8a5608]"
        : status === "cancelled"
          ? "border-[#f0d1cc] bg-[#fdf2f0] text-[#a1281e]"
          : "border-[#dfe4e1] bg-[#f4f6f4] text-[#56645e]";
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] leading-none font-semibold ${tone}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}

function DateBadge({
  appointment,
  tone = "accent",
}: {
  appointment: TeamAppointment;
  tone?: "accent" | "muted";
}) {
  return (
    <div
      className={`flex h-[62px] w-[58px] shrink-0 flex-col items-center justify-center rounded-lg border text-center ${
        tone === "accent"
          ? "border-[#d6e5df] bg-[#f1f7f4] text-[#14544c]"
          : "border-[#e3e7e4] bg-[#f7f8f7] text-[#56645e]"
      }`}
    >
      <span className="text-[9.5px] font-semibold tracking-[0.1em] uppercase opacity-70">
        {appointment.dayLabel.slice(0, 3)}
      </span>
      <span className="mt-0.5 text-[14px] leading-none font-semibold tracking-[-0.01em]">
        {appointment.shortDate}
      </span>
      <span className="mt-1.5 text-[10px] font-medium leading-none opacity-75">
        {appointment.time}
      </span>
    </div>
  );
}

function VisitMeta({ appointment }: { appointment: TeamAppointment }) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-[#59665f]">
      <span className="flex items-center gap-1.5">
        <PortalIcon name="users" className="h-3.5 w-3.5 text-[#8a9690]" />
        {appointment.client}
      </span>
      <span className="flex items-center gap-1.5">
        <PortalIcon name="clock" className="h-3.5 w-3.5 text-[#8a9690]" />
        {appointment.duration}
      </span>
      <span className="flex items-center gap-1.5">
        <PortalIcon name="pin" className="h-3.5 w-3.5 text-[#8a9690]" />
        {appointment.suburb}
      </span>
    </div>
  );
}

function VisitDetailDialog({
  appointment,
  busy,
  onClose,
  onAccept,
  onReject,
}: {
  appointment: TeamAppointment;
  busy: boolean;
  onClose: () => void;
  onAccept: () => void;
  onReject: () => void;
}) {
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
      className="fixed inset-0 z-[70] flex items-end justify-center p-3 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="visit-detail-title"
    >
      <button
        type="button"
        aria-label="Close visit details"
        onClick={busy ? undefined : onClose}
        className="absolute inset-0 cursor-default bg-[#0b1f1d]/50 backdrop-blur-sm"
      />
      <div className="relative max-h-[calc(100dvh-1.5rem)] w-full max-w-[520px] overflow-y-auto rounded-xl border border-[#e1e5e1] bg-white shadow-[0_24px_56px_rgba(16,24,40,0.22)]">
        <div className="flex items-start justify-between gap-4 border-b border-[#edf0ed] px-5 py-4">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold tracking-[0.1em] text-[#74827c] uppercase">
              Visit details
            </p>
            <h2
              id="visit-detail-title"
              className="mt-1 text-[19px] leading-tight font-semibold tracking-[-0.015em] text-[#13231e]"
            >
              {appointment.service}
            </h2>
            <div className="mt-2">
              <StatusPill status={appointment.status} label={appointment.statusLabel} />
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close visit details"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#dfe4e1] text-[#62706a] transition-colors hover:bg-[#f4f6f4] disabled:cursor-default disabled:opacity-50"
          >
            <PortalIcon name="close" className="h-4 w-4" />
          </button>
        </div>

        <div className="px-5 py-5">
          <div className="rounded-xl border border-[#e1e9e5] bg-[#f6f9f7] p-4">
            <p className="text-[13px] font-semibold text-[#13231e]">
              {appointment.dayLabel}, {appointment.dateLabel}
            </p>
            <p className="mt-1 text-[12.5px] text-[#4f5d57]">
              {appointment.time} · {appointment.duration}
            </p>
          </div>

          <dl className="mt-4 divide-y divide-[#eef1ee] overflow-hidden rounded-xl border border-[#e3e7e4]">
            <div className="flex items-center gap-3 px-4 py-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#f4f6f4] text-[#59665f]">
                <PortalIcon name="users" className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <dt className="text-[10.5px] font-medium tracking-[0.06em] text-[#7b8781] uppercase">
                  Client
                </dt>
                <dd className="mt-0.5 text-[13px] font-medium text-[#1d2a25]">
                  {appointment.client}
                </dd>
              </div>
            </div>
            <div className="flex items-center gap-3 px-4 py-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#f4f6f4] text-[#59665f]">
                <PortalIcon name="heart" className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <dt className="text-[10.5px] font-medium tracking-[0.06em] text-[#7b8781] uppercase">
                  Service
                </dt>
                <dd className="mt-0.5 text-[13px] font-medium text-[#1d2a25]">
                  {appointment.service}
                </dd>
              </div>
            </div>
            <div className="flex items-center gap-3 px-4 py-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#f4f6f4] text-[#59665f]">
                <PortalIcon name="pin" className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <dt className="text-[10.5px] font-medium tracking-[0.06em] text-[#7b8781] uppercase">
                  Suburb
                </dt>
                <dd className="mt-0.5 text-[13px] font-medium text-[#1d2a25]">
                  {appointment.suburb}
                </dd>
              </div>
            </div>
            <div className="flex items-center gap-3 px-4 py-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#f4f6f4] text-[#59665f]">
                <PortalIcon name="clock" className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <dt className="text-[10.5px] font-medium tracking-[0.06em] text-[#7b8781] uppercase">
                  Duration
                </dt>
                <dd className="mt-0.5 text-[13px] font-medium text-[#1d2a25]">
                  {appointment.duration}
                </dd>
              </div>
            </div>
          </dl>

          <div className="mt-4">
            <p className="text-[10.5px] font-semibold tracking-[0.08em] text-[#7b8781] uppercase">
              Visit notes
            </p>
            <p className="mt-1.5 rounded-xl border border-[#e3e7e4] bg-white px-3.5 py-3 text-[12.5px] leading-relaxed text-[#3c4a44] whitespace-pre-wrap">
              {appointment.notes?.trim()
                ? appointment.notes
                : "No visit notes provided."}
            </p>
          </div>

          {appointment.canRespond ? (
            <div className="mt-5 flex flex-col-reverse gap-2 border-t border-[#edf0ed] pt-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onReject}
                disabled={busy}
                className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#f0d1cc] bg-white px-4 text-[12.5px] font-semibold text-[#a1281e] transition-colors hover:bg-[#fdf2f0] disabled:cursor-default disabled:opacity-50"
              >
                <PortalIcon name="calendarX" className="h-3.5 w-3.5" />
                Reject visit
              </button>
              <button
                type="button"
                onClick={onAccept}
                disabled={busy}
                className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#14544c] px-4 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#0f423c] disabled:cursor-default disabled:opacity-60"
              >
                <PortalIcon name="check" className="h-3.5 w-3.5" />
                {busy ? "Accepting..." : "Accept visit"}
              </button>
            </div>
          ) : (
            <div className="mt-5 flex justify-end border-t border-[#edf0ed] pt-4">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-10 cursor-pointer items-center justify-center rounded-lg border border-[#d5dbd6] bg-white px-4 text-[12.5px] font-semibold text-[#374842] transition-colors hover:bg-[#f4f6f4]"
              >
                Close
              </button>
            </div>
          )}
        </div>
      </div>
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
      className="fixed inset-0 z-[80] flex items-end justify-center p-3 sm:items-center sm:p-6"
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
      <div className="relative w-full max-w-[480px] overflow-hidden rounded-xl border border-[#e1e5e1] bg-white shadow-[0_24px_56px_rgba(16,24,40,0.22)]">
        <div className="flex items-start justify-between gap-4 border-b border-[#edf0ed] px-5 py-4">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.1em] text-[#74827c] uppercase">
              Reject visit
            </p>
            <h2
              id="reject-visit-title"
              className="mt-1 text-[18px] leading-tight font-semibold tracking-[-0.01em] text-[#13231e]"
            >
              Why can&apos;t you take this visit?
            </h2>
            <p className="mt-1 text-[12px] text-[#66716c]">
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
            Reason <span className="text-[#a1281e]">*</span>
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
            placeholder="Reason for the care team"
            className="mt-1.5 block w-full resize-y rounded-lg border border-[#d4dcd7] bg-white px-3 py-2.5 text-[13px] leading-relaxed text-[#172721] placeholder:text-[#98a39e] focus:border-[#14544c] focus:ring-2 focus:ring-[#14544c]/10 focus:outline-none"
          />
          <div className="mt-1.5 flex items-start justify-between gap-3">
            <p className="text-[11px] text-[#7b8781]">Visible to admins only.</p>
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
              {submitting ? "Rejecting..." : "Reject visit"}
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
}: {
  icon: "check" | "calendar" | "clock";
  title: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#d9e0dc] bg-white px-6 py-10 text-center">
      <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#e1e5e1] bg-[#f5f7f5] text-[#5f6d67]">
        <PortalIcon name={icon} className="h-4 w-4" />
      </span>
      <p className="mt-3 text-[13px] font-semibold text-[#2c3a34]">{title}</p>
    </div>
  );
}

export default function TeamDashboard({ initialUser }: TeamDashboardProps) {
  const [user, setUser] = useState(initialUser);
  const [avatarVersion, setAvatarVersion] = useState(0);
  const [profileOpen, setProfileOpen] = useState(false);
  const [data, setData] = useState<TeamDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [selected, setSelected] = useState<TeamAppointment | null>(null);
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
      setSelected(null);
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

  const handleReject = async (id: string, reason: string): Promise<boolean> => {
    try {
      const result = await teamRejectAppointment(id, reason);
      applyAppointmentResult(result.appointment);
      setSelected(null);
      setToast({
        message: `Visit rejected for ${result.appointment.client}`,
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

  const handleProfileUpdated = (updated: TeamUser) => {
    setUser(updated);
    setAvatarVersion((value) => value + 1);
  };

  const avatarSrc = avatarImageSrc(user.avatarUrl, avatarVersion);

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
    <div className="min-h-screen bg-[#f6f7f5] text-[#17231e]">
      <header className="sticky top-0 z-30 border-b border-[#e3e7e4] bg-white">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold tracking-[-0.01em] text-[#13231e]">
              Team dashboard
            </p>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              aria-label="Profile settings"
              title="Profile settings"
              className="flex cursor-pointer items-center gap-2.5 rounded-lg px-1.5 py-1 text-right transition-colors hover:bg-[#f4f6f4]"
            >
              <UserAvatar
                name={user.name}
                src={avatarSrc}
                className="h-8 w-8 text-[11px]"
                toneClassName="bg-[#14544c] text-white"
              />
              <span className="hidden text-right leading-tight sm:block">
                <span className="block text-[12px] font-semibold text-[#25352f]">
                  {user.name}
                </span>
                <span className="mt-0.5 block text-[10.5px] text-[#74827c]">
                  {user.role}
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              disabled={signingOut}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#d9dedb] bg-white px-3 text-[12px] font-semibold text-[#42524c] transition-colors hover:bg-[#f4f6f4] disabled:cursor-default disabled:opacity-60"
            >
              <PortalIcon name="logout" className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {signingOut ? "Signing out..." : "Sign out"}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1120px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div>
          <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.02em] text-[#13231e] lg:text-[28px]">
            Welcome back, {user.firstName}
          </h1>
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
                className="h-[108px] animate-pulse rounded-xl border border-[#e3e7e4] bg-white"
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
              className="mt-4 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#14544c] px-3.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#0f423c]"
            >
              <PortalIcon name="refresh" className="h-3.5 w-3.5" />
              Try again
            </button>
          </div>
        ) : data ? (
          <>
            <div className="mt-5 grid grid-cols-3 divide-x divide-[#e9ece9] overflow-hidden rounded-xl border border-[#e3e7e4] bg-white">
              <div className="px-5 py-4">
                <p className="text-[10px] font-semibold tracking-[0.08em] text-[#6f7b75] uppercase">
                  Pending
                </p>
                <p className="mt-2 text-[24px] leading-none font-semibold text-[#13231e] tabular-nums">
                  {data.pending.length}
                </p>
              </div>
              <div className="px-5 py-4">
                <p className="text-[10px] font-semibold tracking-[0.08em] text-[#6f7b75] uppercase">
                  Upcoming
                </p>
                <p className="mt-2 text-[24px] leading-none font-semibold text-[#13231e] tabular-nums">
                  {data.upcoming.length}
                </p>
              </div>
              <div className="px-5 py-4">
                <p className="text-[10px] font-semibold tracking-[0.08em] text-[#6f7b75] uppercase">
                  History
                </p>
                <p className="mt-2 text-[24px] leading-none font-semibold text-[#13231e] tabular-nums">
                  {data.past.length}
                </p>
              </div>
            </div>

            <section className="mt-8" aria-labelledby="pending-visits-heading">
              <div className="flex items-center justify-between gap-3">
                <h2
                  id="pending-visits-heading"
                  className="text-[17px] leading-tight font-semibold tracking-[-0.01em] text-[#13231e]"
                >
                  Awaiting response
                </h2>
                {data.pending.length > 0 && (
                  <span className="shrink-0 rounded-full border border-[#ecd9ac] bg-[#fcf6e8] px-2.5 py-1 text-[10.5px] font-semibold text-[#8a5608]">
                    {data.pending.length}
                  </span>
                )}
              </div>

              <div className="mt-4">
                {data.pending.length === 0 ? (
                  <EmptyState icon="check" title="No visits awaiting response" />
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {data.pending.map((appointment) => {
                      const busy = busyId === appointment.id;
                      return (
                        <article
                          key={appointment.id}
                          onClick={() => setSelected(appointment)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              setSelected(appointment);
                            }
                          }}
                          role="button"
                          tabIndex={0}
                          className="cursor-pointer rounded-xl border border-[#e3e7e4] bg-white p-5 transition-all hover:border-[#c9d6d0] hover:shadow-[0_6px_20px_rgba(18,63,59,0.07)] focus-visible:ring-2 focus-visible:ring-[#14544c]/25 focus-visible:outline-none"
                        >
                          <div className="flex gap-4">
                            <DateBadge appointment={appointment} />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <h3 className="text-[15px] leading-snug font-semibold tracking-[-0.01em] text-[#13231e]">
                                    {appointment.service}
                                  </h3>
                                  <p className="mt-0.5 text-[11.5px] text-[#6b7872]">
                                    {appointment.dayLabel}, {appointment.dateLabel}
                                  </p>
                                </div>
                                <StatusPill
                                  status={appointment.status}
                                  label="Pending"
                                />
                              </div>
                              <VisitMeta appointment={appointment} />
                            </div>
                          </div>
                          <div
                            className="mt-4 flex flex-wrap gap-2 border-t border-[#edf0ed] pt-4"
                            onClick={(event) => event.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setSelected(null);
                                setRejecting(appointment);
                              }}
                              disabled={busy}
                              className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#f0d1cc] bg-white px-3 text-[12px] font-semibold text-[#a1281e] transition-colors hover:bg-[#fdf2f0] disabled:cursor-default disabled:opacity-50"
                            >
                              <PortalIcon name="calendarX" className="h-3.5 w-3.5" />
                              Reject
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAccept(appointment)}
                              disabled={busy}
                              className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#14544c] px-3 text-[12px] font-semibold text-white transition-colors hover:bg-[#0f423c] disabled:cursor-default disabled:opacity-60"
                            >
                              <PortalIcon name="check" className="h-3.5 w-3.5" />
                              {busy ? "Accepting..." : "Accept visit"}
                            </button>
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
                className="text-[17px] leading-tight font-semibold tracking-[-0.01em] text-[#13231e]"
              >
                Upcoming
              </h2>
              <div className="mt-4">
                {data.upcoming.length === 0 ? (
                  <EmptyState icon="calendar" title="No upcoming visits" />
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {data.upcoming.map((appointment) => (
                      <article
                        key={appointment.id}
                        onClick={() => setSelected(appointment)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            setSelected(appointment);
                          }
                        }}
                        role="button"
                        tabIndex={0}
                        className="cursor-pointer rounded-xl border border-[#e3e7e4] bg-white p-5 transition-all hover:border-[#c9d6d0] hover:shadow-[0_6px_20px_rgba(18,63,59,0.07)] focus-visible:ring-2 focus-visible:ring-[#14544c]/25 focus-visible:outline-none"
                      >
                        <div className="flex gap-4">
                          <DateBadge appointment={appointment} />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0">
                                <h3 className="text-[15px] leading-snug font-semibold text-[#13231e]">
                                  {appointment.service}
                                </h3>
                                <p className="mt-0.5 text-[11.5px] text-[#6b7872]">
                                  {appointment.dayLabel}, {appointment.dateLabel}
                                </p>
                              </div>
                              <StatusPill
                                status={appointment.status}
                                label={appointment.statusLabel}
                              />
                            </div>
                            <VisitMeta appointment={appointment} />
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
                className="text-[17px] leading-tight font-semibold tracking-[-0.01em] text-[#13231e]"
              >
                Past visits
              </h2>
              <div className="mt-4">
                {data.past.length === 0 ? (
                  <EmptyState icon="clock" title="No past visits" />
                ) : (
                  <ul className="divide-y divide-[#edf0ed] overflow-hidden rounded-xl border border-[#e3e7e4] bg-white">
                    {data.past.slice(0, 25).map((appointment) => (
                      <li key={appointment.id}>
                        <button
                          type="button"
                          onClick={() => setSelected(appointment)}
                          className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#f8f9f8] sm:px-5"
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
                          <StatusPill
                            status={appointment.status}
                            label={appointment.statusLabel}
                          />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          </>
        ) : null}
      </main>

      {selected && (
        <VisitDetailDialog
          appointment={selected}
          busy={busyId === selected.id}
          onClose={() => {
            if (!busyId) setSelected(null);
          }}
          onAccept={() => handleAccept(selected)}
          onReject={() => {
            setRejecting(selected);
            setSelected(null);
          }}
        />
      )}

      {rejecting && (
        <RejectVisitDialog
          appointment={rejecting}
          onClose={() => setRejecting(null)}
          onReject={handleReject}
        />
      )}

      {profileOpen && (
        <TeamProfileDialog
          user={user}
          avatarVersion={avatarVersion}
          onClose={() => setProfileOpen(false)}
          onUpdated={handleProfileUpdated}
          onUnauthorized={redirectToExpired}
        />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed right-1/2 bottom-5 z-[90] flex max-w-[calc(100vw-2rem)] translate-x-1/2 items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-[12px] font-medium text-white shadow-[0_12px_32px_rgba(16,24,40,0.22)] sm:right-6 sm:translate-x-0 ${
            toast.tone === "error" ? "bg-[#7a271a]" : "bg-[#14544c]"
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
