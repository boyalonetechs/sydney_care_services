"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import {
  ApiError,
  errorMessage,
  portalCreateChangeRequest,
  type PortalAppointment,
  type PortalChangeRequest,
} from "@/lib/portal";
import {
  FieldError,
  FormAlert,
  portalInputClass,
  portalInputErrorClass,
  portalLabelClass,
} from "./PortalField";
import { carerLabel } from "./PortalVisitCard";
import PortalIcon from "./icons";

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

interface ChangeRequestDialogProps {
  appointment: PortalAppointment;
  kind: "reschedule" | "cancellation";
  onClose: () => void;
  onSubmitted: (request: PortalChangeRequest, message: string) => void;
  onUnauthorized: () => void;
}

export default function ChangeRequestDialog({
  appointment,
  kind,
  onClose,
  onSubmitted,
  onUnauthorized,
}: ChangeRequestDialogProps) {
  const isReschedule = kind === "reschedule";
  const dialogRef = useRef<HTMLDivElement>(null);
  const firstFieldRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);

  const [preferredDate, setPreferredDate] = useState("");
  const [preferredTime, setPreferredTime] = useState("");
  const [note, setNote] = useState("");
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
    if (isReschedule) {
      if (!preferredDate) nextErrors.preferred_date = "Choose a preferred date.";
      if (!preferredTime) nextErrors.preferred_time = "Choose a preferred time.";
    }
    if (note.trim().length > 1000) {
      nextErrors.note = "Please keep your note under 1000 characters.";
    }
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const result = await portalCreateChangeRequest(appointment.id, {
        kind,
        preferredDate: isReschedule ? preferredDate : undefined,
        preferredTime: isReschedule ? preferredTime : undefined,
        note: note.trim() || undefined,
      });
      onSubmitted(result.request, result.message);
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
        aria-labelledby="change-request-title"
        aria-describedby="change-request-description"
        tabIndex={-1}
        className="portal-rise-in flex max-h-[93dvh] w-full max-w-[540px] flex-col overflow-hidden rounded-t-2xl border border-[#dfe3df] border-b-0 bg-white shadow-[0_24px_70px_rgba(10,30,26,0.28)] focus:outline-none sm:my-auto sm:max-h-[calc(100dvh-4rem)] sm:rounded-2xl sm:border-b"
      >
        <div className="shrink-0 border-b border-[#e7eae7] px-5 pt-3 pb-4 sm:px-6 sm:pt-5 sm:pb-5">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#d5dbd6] sm:hidden" />
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold tracking-[0.08em] text-[#6b7872] uppercase">
                {isReschedule ? "Reschedule request" : "Cancellation request"}
              </p>
              <h2
                id="change-request-title"
                className="mt-1 text-[21px] leading-tight font-semibold tracking-[-0.015em] text-[#14241f] sm:text-[23px]"
              >
                {isReschedule ? "Ask for a new time" : "Ask to cancel this visit"}
              </h2>
              <p
                id="change-request-description"
                className="mt-1.5 text-[13px] leading-relaxed text-[#5c6b65]"
              >
                {isReschedule
                  ? "Tell us a date and time that would suit you better. Our care team will confirm the change before anything moves."
                  : "Let our care team know you'd like to cancel. Your visit stays scheduled until we review and confirm the request."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!submitting) onClose();
              }}
              aria-label="Close"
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
            <div className="rounded-xl border border-[#e1e5e1] bg-[#f6f7f6] px-4 py-3.5">
              <p className="text-[10.5px] font-semibold tracking-[0.08em] text-[#6b7872] uppercase">
                Current visit
              </p>
              <p className="mt-1 text-[14px] font-semibold text-[#13231e]">
                {appointment.service}
              </p>
              <p className="mt-1 text-[12.5px] text-[#5b6963]">
                {appointment.weekday}, {appointment.dateLabel} ·{" "}
                {appointment.time} · {appointment.duration}
              </p>
              <p className="mt-0.5 text-[12px] text-[#74827c]">
                {carerLabel(appointment.carer)} · {appointment.suburb}
              </p>
            </div>

            <div className="mt-5 space-y-4">
              {isReschedule && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="portal-change-date"
                      className={portalLabelClass}
                    >
                      Preferred date
                    </label>
                    <input
                      id="portal-change-date"
                      ref={(element) => {
                        firstFieldRef.current = element;
                      }}
                      type="date"
                      required
                      min={minDate || undefined}
                      value={preferredDate}
                      onFocus={() => {
                        if (!minDate) setMinDate(sydneyTodayIso());
                      }}
                      onChange={(event) => {
                        setPreferredDate(event.target.value);
                        setError(null);
                        clearFieldError("preferred_date");
                      }}
                      aria-invalid={
                        fieldErrors.preferred_date ? true : undefined
                      }
                      className={`${portalInputClass} ${fieldErrors.preferred_date ? portalInputErrorClass : ""}`}
                    />
                    <FieldError message={fieldErrors.preferred_date} />
                  </div>
                  <div>
                    <label
                      htmlFor="portal-change-time"
                      className={portalLabelClass}
                    >
                      Preferred time
                    </label>
                    <input
                      id="portal-change-time"
                      type="time"
                      required
                      value={preferredTime}
                      onChange={(event) => {
                        setPreferredTime(event.target.value);
                        setError(null);
                        clearFieldError("preferred_time");
                      }}
                      aria-invalid={
                        fieldErrors.preferred_time ? true : undefined
                      }
                      className={`${portalInputClass} ${fieldErrors.preferred_time ? portalInputErrorClass : ""}`}
                    />
                    <FieldError message={fieldErrors.preferred_time} />
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="portal-change-note" className={portalLabelClass}>
                    {isReschedule
                      ? "Anything we should know? (optional)"
                      : "Would you like to add a note? (optional)"}
                  </label>
                  <span className="text-[10.5px] text-[#84908b]">
                    {note.length}/1000
                  </span>
                </div>
                <textarea
                  id="portal-change-note"
                  ref={
                    isReschedule
                      ? undefined
                      : (element) => {
                          firstFieldRef.current = element;
                        }
                  }
                  rows={3}
                  maxLength={1000}
                  value={note}
                  onChange={(event) => {
                    setNote(event.target.value);
                    setError(null);
                    clearFieldError("note");
                  }}
                  placeholder={
                    isReschedule
                      ? "e.g. Mornings work best, or a particular day to avoid"
                      : "e.g. Reason for cancelling, or anything we can help with"
                  }
                  className={`mt-1.5 block w-full resize-none rounded-lg border border-[#d5dbd6] bg-white px-3.5 py-2.5 text-[13.5px] leading-relaxed text-[#1b2b26] placeholder:text-[#8c9792] transition-colors focus:border-[#14544c] focus:ring-2 focus:ring-[#14544c]/15 focus:outline-none ${fieldErrors.note ? portalInputErrorClass : ""}`}
                />
                <FieldError message={fieldErrors.note} />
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
                Keep visit as is
              </button>
              <button
                type="submit"
                disabled={submitting}
                className={`inline-flex h-11 w-full cursor-pointer touch-manipulation items-center justify-center gap-2 rounded-lg px-5 text-[13px] font-semibold text-white transition-colors active:scale-[0.99] disabled:cursor-default disabled:opacity-65 sm:w-auto ${
                  isReschedule
                    ? "bg-[#14544c] hover:bg-[#0f423c]"
                    : "bg-[#b42318] hover:bg-[#912018]"
                }`}
              >
                {submitting && (
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/35 border-t-white" />
                )}
                {submitting
                  ? "Sending request..."
                  : isReschedule
                    ? "Send reschedule request"
                    : "Send cancellation request"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
