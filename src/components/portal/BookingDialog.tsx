"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import {
  ApiError,
  errorMessage,
  portalBookAppointment,
  type PortalAppointment,
  type PortalService,
} from "@/lib/portal";
import {
  FieldError,
  FormAlert,
  portalInputClass,
  portalInputErrorClass,
  portalLabelClass,
} from "./PortalField";
import PortalIcon from "./icons";

const DURATION_OPTIONS = [
  { minutes: 30, label: "30 minutes" },
  { minutes: 60, label: "1 hour" },
  { minutes: 90, label: "1 hour 30 minutes" },
  { minutes: 120, label: "2 hours" },
  { minutes: 180, label: "3 hours" },
  { minutes: 240, label: "4 hours" },
];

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

interface BookingDialogProps {
  services: PortalService[];
  clientName: string;
  onClose: () => void;
  onBooked: (appointment: PortalAppointment, message: string) => void;
  onUnauthorized: () => void;
}

export default function BookingDialog({
  services,
  clientName,
  onClose,
  onBooked,
  onUnauthorized,
}: BookingDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const firstFieldRef = useRef<HTMLSelectElement>(null);

  const [service, setService] = useState(services[0]?.slug ?? "");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [notes, setNotes] = useState("");
  const [minDate, setMinDate] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    const focusTimer = window.setTimeout(() => {
      if (firstFieldRef.current) {
        firstFieldRef.current.focus();
      } else {
        dialogRef.current?.focus();
      }
    }, 30);

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKey);

    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKey);
      previousFocus?.focus?.();
    };
  }, [onClose, submitting]);

  const clearFieldError = (field: string) => {
    setFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setError(null);

    const nextErrors: Record<string, string> = {};
    if (!service) nextErrors.service = "Choose a service.";
    if (!date) nextErrors.date = "Choose a preferred day.";
    if (!time) nextErrors.time = "Choose a preferred time.";
    if (notes.trim().length > 1000) {
      nextErrors.notes = "Please keep your note under 1000 characters.";
    }
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const result = await portalBookAppointment({
        service,
        date,
        time,
        durationMinutes,
        notes: notes.trim() || undefined,
      });
      onBooked(result.appointment, result.message);
    } catch (caught: unknown) {
      if (caught instanceof ApiError) {
        if (caught.status === 401) {
          onUnauthorized();
          return;
        }
        if (Object.keys(caught.fields).length > 0) {
          setFieldErrors(caught.fields);
        } else {
          setError(caught.message);
        }
      } else {
        setError(errorMessage(caught));
      }
      setSubmitting(false);
    }
  };

  return (
    <div
      className="portal-fade-in fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-[#0d1f1c]/55 px-0 pt-10 pb-0 backdrop-blur-[2px] sm:items-center sm:px-6 sm:py-10"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-title"
        aria-describedby="booking-description"
        tabIndex={-1}
        className="portal-rise-in flex max-h-[93dvh] w-full max-w-[600px] flex-col overflow-hidden rounded-t-2xl border border-[#dfe3df] border-b-0 bg-white shadow-[0_24px_70px_rgba(10,30,26,0.28)] focus:outline-none sm:my-auto sm:max-h-[calc(100dvh-4rem)] sm:rounded-2xl sm:border-b"
      >
        <div className="shrink-0 border-b border-[#e7eae7] bg-white px-5 pt-3 pb-4 sm:px-6 sm:pt-5 sm:pb-5">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#d5dbd6] sm:hidden" />
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold tracking-[0.08em] text-[#6b7872] uppercase">
                Client portal
              </p>
              <h2
                id="booking-title"
                className="mt-1 text-[21px] leading-tight font-semibold tracking-[-0.015em] text-[#14241f] sm:text-[23px]"
              >
                Book an appointment
              </h2>
              <p
                id="booking-description"
                className="mt-1.5 text-[13px] leading-relaxed text-[#5c6b65]"
              >
                Request a visit for {clientName || "yourself"}. Our care team
                will confirm the time with you.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!submitting) onClose();
              }}
              aria-label="Close booking form"
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#e1e5e1] text-[#65736d] transition-colors hover:bg-[#f3f5f3] hover:text-[#1b2b26]"
            >
              <PortalIcon name="close" className="h-[18px] w-[18px]" />
            </button>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col"
          noValidate
        >
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
            <div className="flex gap-3 rounded-xl border border-[#dbe6e1] bg-[#f3f8f5] px-4 py-3">
              <PortalIcon
                name="shield"
                className="mt-0.5 h-4 w-4 shrink-0 text-[#216158]"
              />
              <p className="text-[12px] leading-relaxed text-[#3f5b54]">
                Bookings are reviewed by our care team before they are
                confirmed. You can track the request or ask for a change from
                your dashboard at any time.
              </p>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label htmlFor="portal-booking-service" className={portalLabelClass}>
                  Service
                </label>
                <select
                  id="portal-booking-service"
                  ref={firstFieldRef}
                  required
                  value={service}
                  onChange={(event) => {
                    setService(event.target.value);
                    setError(null);
                    clearFieldError("service");
                  }}
                  aria-invalid={fieldErrors.service ? true : undefined}
                  className={`${portalInputClass} h-11 text-[13.5px] ${fieldErrors.service ? portalInputErrorClass : ""}`}
                >
                  {services.length === 0 && (
                    <option value="">Services unavailable</option>
                  )}
                  {services.map((option) => (
                    <option key={option.slug} value={option.slug}>
                      {option.title}
                    </option>
                  ))}
                </select>
                <FieldError message={fieldErrors.service} />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="portal-booking-date" className={portalLabelClass}>
                    Preferred day
                  </label>
                  <input
                    id="portal-booking-date"
                    type="date"
                    required
                    min={minDate || undefined}
                    value={date}
                    onFocus={() => {
                      if (!minDate) setMinDate(sydneyTodayIso());
                    }}
                    onChange={(event) => {
                      setDate(event.target.value);
                      setError(null);
                      clearFieldError("date");
                    }}
                    aria-invalid={fieldErrors.date ? true : undefined}
                    className={`${portalInputClass} h-11 text-[13.5px] ${fieldErrors.date ? portalInputErrorClass : ""}`}
                  />
                  <FieldError message={fieldErrors.date} />
                </div>
                <div>
                  <label htmlFor="portal-booking-time" className={portalLabelClass}>
                    Preferred time
                  </label>
                  <input
                    id="portal-booking-time"
                    type="time"
                    required
                    value={time}
                    onChange={(event) => {
                      setTime(event.target.value);
                      setError(null);
                      clearFieldError("time");
                    }}
                    aria-invalid={fieldErrors.time ? true : undefined}
                    className={`${portalInputClass} h-11 text-[13.5px] ${fieldErrors.time ? portalInputErrorClass : ""}`}
                  />
                  <FieldError message={fieldErrors.time} />
                </div>
              </div>

              <div>
                <label htmlFor="portal-booking-duration" className={portalLabelClass}>
                  Visit length
                </label>
                <select
                  id="portal-booking-duration"
                  value={durationMinutes}
                  onChange={(event) => {
                    setDurationMinutes(Number(event.target.value));
                    setError(null);
                    clearFieldError("duration_minutes");
                  }}
                  aria-invalid={fieldErrors.duration_minutes ? true : undefined}
                  className={`${portalInputClass} h-11 text-[13.5px] ${fieldErrors.duration_minutes ? portalInputErrorClass : ""}`}
                >
                  {DURATION_OPTIONS.map((option) => (
                    <option key={option.minutes} value={option.minutes}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <FieldError message={fieldErrors.duration_minutes} />
              </div>

              <div>
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="portal-booking-notes" className={portalLabelClass}>
                    Notes for the care team (optional)
                  </label>
                  <span className="text-[10.5px] text-[#84908b]">
                    {notes.length}/1000
                  </span>
                </div>
                <textarea
                  id="portal-booking-notes"
                  rows={3}
                  maxLength={1000}
                  value={notes}
                  onChange={(event) => {
                    setNotes(event.target.value);
                    setError(null);
                    clearFieldError("notes");
                  }}
                  placeholder="Access details, preferences, or anything our team should know before the visit."
                  className={`mt-1.5 block w-full resize-none rounded-lg border border-[#d5dbd6] bg-white px-3.5 py-2.5 text-[13.5px] leading-relaxed text-[#1b2b26] placeholder:text-[#8c9792] transition-colors focus:border-[#14544c] focus:ring-2 focus:ring-[#14544c]/15 focus:outline-none ${fieldErrors.notes ? portalInputErrorClass : ""}`}
                />
                <FieldError message={fieldErrors.notes} />
              </div>

              {error && <FormAlert tone="error">{error}</FormAlert>}
            </div>
          </div>

          <div className="shrink-0 border-t border-[#e7eae7] bg-[#fafbfa] px-5 pt-3.5 pb-[calc(1rem_+_env(safe-area-inset-bottom))] sm:px-6 sm:py-4">
            <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => {
                  if (!submitting) onClose();
                }}
                disabled={submitting}
                className="inline-flex h-11 w-full cursor-pointer touch-manipulation items-center justify-center rounded-lg border border-[#d5dbd6] bg-white px-4 text-[13px] font-semibold text-[#42524c] transition-colors hover:bg-[#f3f5f3] active:scale-[0.99] disabled:cursor-default disabled:opacity-60 sm:w-auto"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || services.length === 0}
                className="inline-flex h-11 w-full cursor-pointer touch-manipulation items-center justify-center gap-2 rounded-lg bg-[#14544c] px-5 text-[13px] font-semibold text-white transition-colors hover:bg-[#0f423c] active:scale-[0.99] disabled:cursor-default disabled:opacity-65 sm:w-auto"
              >
                {submitting && (
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/35 border-t-white" />
                )}
                {submitting ? "Sending request..." : "Send booking request"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
