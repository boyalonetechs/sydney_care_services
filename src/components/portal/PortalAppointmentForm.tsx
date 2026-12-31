"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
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

interface PortalAppointmentFormProps {
  services: PortalService[];
  defaultServiceSlug: string;
}

export default function PortalAppointmentForm({
  services,
  defaultServiceSlug,
}: PortalAppointmentFormProps) {
  const router = useRouter();
  const initialService =
    services.find((option) => option.slug === defaultServiceSlug)?.slug ??
    services[0]?.slug ??
    "";

  const [service, setService] = useState(initialService);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [notes, setNotes] = useState("");
  const [minDate, setMinDate] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [booked, setBooked] = useState<{
    appointment: PortalAppointment;
    message: string;
  } | null>(null);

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
      setBooked(result);
      setSubmitting(false);
    } catch (caught: unknown) {
      if (caught instanceof ApiError) {
        if (caught.status === 401) {
          setSubmitting(false);
          router.refresh();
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

  const resetForm = () => {
    setBooked(null);
    setDate("");
    setTime("");
    setNotes("");
    setError(null);
    setFieldErrors({});
  };

  if (booked) {
    const { appointment, message } = booked;
    return (
      <div className="portal-rise-in mt-6">
        <div className="flex items-start gap-3 rounded-xl border border-[#c6e8d4] bg-[#f0faf4] px-4 py-3.5">
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#d9f2e3] text-[#146c43]">
            <PortalIcon name="check" className="h-3.5 w-3.5" />
          </span>
          <div>
            <p className="text-[13.5px] font-semibold text-[#14533a]">
              Appointment request sent
            </p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[#3e6355]">
              {message}
            </p>
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3.5 rounded-xl border border-brand-dark/10 bg-white px-4 py-4">
          <div className="col-span-2">
            <dt className="text-[10.5px] font-semibold tracking-[0.06em] text-neutral-500 uppercase">
              Service
            </dt>
            <dd className="mt-1 text-[13px] font-semibold text-brand-dark">
              {appointment.service}
            </dd>
          </div>
          <div>
            <dt className="text-[10.5px] font-semibold tracking-[0.06em] text-neutral-500 uppercase">
              Preferred date
            </dt>
            <dd className="mt-1 text-[13px] font-medium text-neutral-800">
              {appointment.dateLabel}
            </dd>
          </div>
          <div>
            <dt className="text-[10.5px] font-semibold tracking-[0.06em] text-neutral-500 uppercase">
              Preferred time
            </dt>
            <dd className="mt-1 text-[13px] font-medium text-neutral-800">
              {appointment.time}
            </dd>
          </div>
          <div>
            <dt className="text-[10.5px] font-semibold tracking-[0.06em] text-neutral-500 uppercase">
              Visit length
            </dt>
            <dd className="mt-1 text-[13px] font-medium text-neutral-800">
              {appointment.duration}
            </dd>
          </div>
          <div>
            <dt className="text-[10.5px] font-semibold tracking-[0.06em] text-neutral-500 uppercase">
              Status
            </dt>
            <dd className="mt-1 text-[13px] font-medium text-neutral-800">
              {appointment.statusLabel}
            </dd>
          </div>
        </dl>

        <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
          <Link
            href="/portal"
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-brand-dark px-5 text-[13.5px] font-semibold text-white transition-colors hover:bg-brand-darkHover"
          >
            View in your portal
            <PortalIcon name="arrowRight" className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={resetForm}
            className="flex h-11 flex-1 cursor-pointer items-center justify-center rounded-lg border border-brand-dark/20 bg-white px-5 text-[13.5px] font-semibold text-brand-dark transition-colors hover:bg-[#f3f4ef]"
          >
            Book another visit
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-5">
      <div className="space-y-4">
        <div>
          <label htmlFor="services-booking-service" className={portalLabelClass}>
            Service
          </label>
          <select
            id="services-booking-service"
            required
            value={service}
            onChange={(event) => {
              setService(event.target.value);
              setError(null);
              clearFieldError("service");
            }}
            aria-invalid={fieldErrors.service ? true : undefined}
            className={`${portalInputClass} text-[13.5px] ${fieldErrors.service ? portalInputErrorClass : ""}`}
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
            <label htmlFor="services-booking-date" className={portalLabelClass}>
              Preferred day
            </label>
            <input
              id="services-booking-date"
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
              className={`${portalInputClass} text-[13.5px] ${fieldErrors.date ? portalInputErrorClass : ""}`}
            />
            <FieldError message={fieldErrors.date} />
          </div>
          <div>
            <label htmlFor="services-booking-time" className={portalLabelClass}>
              Preferred time
            </label>
            <input
              id="services-booking-time"
              type="time"
              required
              value={time}
              onChange={(event) => {
                setTime(event.target.value);
                setError(null);
                clearFieldError("time");
              }}
              aria-invalid={fieldErrors.time ? true : undefined}
              className={`${portalInputClass} text-[13.5px] ${fieldErrors.time ? portalInputErrorClass : ""}`}
            />
            <FieldError message={fieldErrors.time} />
          </div>
        </div>

        <div>
          <label htmlFor="services-booking-duration" className={portalLabelClass}>
            Visit length
          </label>
          <select
            id="services-booking-duration"
            value={durationMinutes}
            onChange={(event) => {
              setDurationMinutes(Number(event.target.value));
              setError(null);
              clearFieldError("duration_minutes");
            }}
            aria-invalid={fieldErrors.duration_minutes ? true : undefined}
            className={`${portalInputClass} text-[13.5px] ${fieldErrors.duration_minutes ? portalInputErrorClass : ""}`}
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
            <label htmlFor="services-booking-notes" className={portalLabelClass}>
              Notes for the care team (optional)
            </label>
            <span className="text-[10.5px] text-neutral-500">
              {notes.length}/1000
            </span>
          </div>
          <textarea
            id="services-booking-notes"
            rows={3}
            maxLength={1000}
            value={notes}
            onChange={(event) => {
              setNotes(event.target.value);
              setError(null);
              clearFieldError("notes");
            }}
            placeholder="Access details, preferences, or anything our team should know before the visit."
            className={`mt-1.5 block w-full resize-none rounded-lg border border-[#d5dbd6] bg-white px-3.5 py-2.5 text-[13.5px] leading-relaxed text-[#172721] placeholder:text-neutral-400 transition-colors focus:border-brand-dark focus:ring-2 focus:ring-brand-dark/15 focus:outline-none ${fieldErrors.notes ? portalInputErrorClass : ""}`}
          />
          <FieldError message={fieldErrors.notes} />
        </div>

        {error && <FormAlert tone="error">{error}</FormAlert>}
      </div>

      <button
        type="submit"
        disabled={submitting || services.length === 0}
        className="mt-5 inline-flex h-12 w-full cursor-pointer touch-manipulation items-center justify-center gap-2 rounded-lg bg-brand-dark px-5 text-[14px] font-semibold text-white transition-colors hover:bg-brand-darkHover active:scale-[0.99] disabled:cursor-default disabled:opacity-65"
      >
        {submitting && (
          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/35 border-t-white" />
        )}
        {submitting ? "Sending request..." : "Send booking request"}
        {!submitting && <PortalIcon name="arrowRight" className="h-4 w-4" />}
      </button>

      <p className="mt-4 border-t border-brand-dark/10 pt-4 text-[12px] leading-relaxed text-neutral-700">
        Our care team reviews every request before confirming your visit. You
        can track its status or ask for a change in your{" "}
        <Link
          href="/portal"
          className="font-semibold text-brand-dark underline decoration-brand-dark/30 underline-offset-2 hover:decoration-brand-dark"
        >
          client portal
        </Link>
        .
      </p>
    </form>
  );
}
