"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import type { AppointmentStatusCode } from "@/data/admin";
import { ApiError, errorMessage, type AppointmentOptions } from "@/lib/api";
import Icon from "./icons";

export interface NewAppointmentInput {
  clientId: string;
  carerId: string;
  serviceId: string;
  date: string;
  time: string;
  durationMinutes: number;
  notes: string;
  status: AppointmentStatusCode;
}

interface NewAppointmentDialogProps {
  options: AppointmentOptions;
  minDate?: string;
  onClose: () => void;
  onSubmit: (input: NewAppointmentInput) => Promise<void>;
}

const inputClass =
  "mt-1.5 block h-10 w-full rounded-[7px] border border-admin-border-strong bg-white px-3 text-[12.5px] text-admin-ink placeholder:text-admin-faint transition-colors focus:border-brand-dark focus:ring-2 focus:ring-brand-dark/10 focus:outline-none lg:mt-1 lg:h-9 lg:rounded-[6px] lg:px-2.5 lg:text-[11.5px] xl:mt-1.5 xl:h-10 xl:rounded-[7px] xl:px-3 xl:text-[12.5px]";
const labelClass =
  "block text-[12px] font-medium text-admin-secondary lg:text-[11px] xl:text-[12px]";

const DURATION_OPTIONS = [
  { minutes: 30, label: "30 min" },
  { minutes: 60, label: "1 hr" },
  { minutes: 90, label: "1.5 hr" },
  { minutes: 120, label: "2 hr" },
  { minutes: 180, label: "3 hr" },
  { minutes: 240, label: "4 hr" },
];

function sydneyToday() {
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

function initialDate(minDate?: string) {
  const today = sydneyToday();
  if (minDate && today < minDate) return minDate;
  return today;
}

export default function NewAppointmentDialog({
  options,
  minDate,
  onClose,
  onSubmit,
}: NewAppointmentDialogProps) {
  const router = useRouter();
  const firstClient = options.clients[0] ?? null;
  const initialServiceId =
    firstClient?.serviceId &&
    options.services.some((service) => service.id === firstClient.serviceId)
      ? firstClient.serviceId
      : (options.services[0]?.id ?? "");

  const [form, setForm] = useState<NewAppointmentInput>({
    clientId: firstClient?.id ?? "",
    carerId: "",
    serviceId: initialServiceId,
    date: initialDate(minDate),
    time: "09:00",
    durationMinutes: 60,
    notes: "",
    status: "confirmed",
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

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

  const clearFieldError = (field: string) => {
    if (fieldErrors[field]) {
      setFieldErrors((current) => {
        const next = { ...current };
        delete next[field];
        return next;
      });
    }
  };

  const handleClientChange = (
    event: React.ChangeEvent<HTMLSelectElement>,
  ) => {
    const clientId = event.target.value;
    const client = options.clients.find((entry) => entry.id === clientId);
    setForm((current) => {
      const matchingService =
        client?.serviceId &&
        options.services.some((service) => service.id === client.serviceId)
          ? client.serviceId
          : current.serviceId || options.services[0]?.id || "";
      return { ...current, clientId, serviceId: matchingService };
    });
    clearFieldError("clientId");
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitError(null);
    setFieldErrors({});
    if (!form.clientId) {
      setSubmitError("Select a client before scheduling a visit.");
      return;
    }
    if (!form.date || !form.time) {
      setSubmitError("Choose a visit date and start time.");
      return;
    }
    if (minDate && form.date < minDate) {
      setSubmitError("Choose today or a future date for the visit.");
      return;
    }
    if (form.status === "confirmed" && !form.carerId) {
      setSubmitError(
        "Select an available team member before confirming this visit.",
      );
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit({
        ...form,
        notes: form.notes.trim(),
      });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        router.replace("/admin/login");
        router.refresh();
        return;
      }
      setSubmitError(errorMessage(error));
      if (error instanceof ApiError) {
        setFieldErrors(error.fields);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const fieldError = (key: string) =>
    fieldErrors[key] ? (
      <p className="mt-1 text-[11px] text-[#b42318] lg:text-[10px] xl:text-[11px]">
        {fieldErrors[key]}
      </p>
    ) : null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center p-3 sm:items-center sm:p-6 lg:p-4 xl:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-appointment-title"
    >
      <button
        type="button"
        aria-label="Close new visit dialog"
        onClick={onClose}
        className="admin-fade-in absolute inset-0 cursor-default bg-[#0b1f1d]/50 backdrop-blur-sm"
      />

      <div className="admin-rise-in relative max-h-[calc(100dvh-1.5rem)] w-full max-w-[540px] overflow-y-auto rounded-[12px] border border-admin-border bg-white shadow-[0_20px_48px_rgba(16,24,40,0.2)] lg:max-w-[500px] lg:rounded-[10px] xl:max-w-[540px] xl:rounded-[12px]">
        <div className="flex items-start justify-between gap-4 border-b border-admin-border bg-white px-5 py-4 lg:gap-3 lg:px-4 lg:py-3.5 xl:gap-4 xl:px-5 xl:py-4">
          <div>
            <p className="text-[10.5px] font-semibold tracking-[0.08em] text-admin-muted uppercase lg:text-[9.5px] xl:text-[10.5px]">
              Scheduling
            </p>
            <h2
              id="new-appointment-title"
              className="mt-1 text-[19px] leading-tight font-semibold tracking-[-0.01em] text-admin-ink lg:text-[16.5px] xl:text-[19px]"
            >
              Schedule a new visit
            </h2>
            <p className="mt-1 text-[12px] text-admin-muted lg:text-[10.5px] xl:text-[12px]">
              Book a visit for an existing client and assign a carer.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close new visit dialog"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[7px] border border-admin-border bg-white text-admin-muted transition-colors hover:bg-admin-subtle hover:text-admin-secondary lg:h-7 lg:w-7 xl:h-8 xl:w-8"
          >
            <Icon
              name="close"
              className="h-4 w-4 lg:h-3.5 lg:w-3.5 xl:h-4 xl:w-4"
            />
          </button>
        </div>

        {options.clients.length === 0 ? (
          <div className="px-5 py-8 text-center lg:px-4 xl:px-5">
            <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-[8px] border border-admin-border bg-admin-subtle text-admin-muted">
              <Icon name="clients" className="h-4 w-4" />
            </span>
            <p className="mt-3 text-[13.5px] font-semibold text-admin-ink">
              No clients available yet
            </p>
            <p className="mx-auto mt-1 max-w-[320px] text-[12px] leading-relaxed text-admin-muted">
              Move a referral to Active to create a client record, then come
              back here to schedule their first visit.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-4 h-9 cursor-pointer rounded-[7px] border border-admin-border-strong bg-white px-3.5 text-[12px] font-semibold text-admin-secondary transition-colors hover:bg-admin-subtle"
            >
              Close
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="px-5 py-4 lg:px-4 lg:py-3.5 xl:px-5 xl:py-4"
          >
            <div className="grid gap-3.5 sm:grid-cols-2 lg:gap-3 xl:gap-3.5">
              <div className="sm:col-span-2">
                <label htmlFor="appointment-client" className={labelClass}>
                  Client <span className="text-[#b54708]">*</span>
                </label>
                <div className="relative">
                  <select
                    id="appointment-client"
                    value={form.clientId}
                    onChange={handleClientChange}
                    className={`${inputClass} cursor-pointer appearance-none pr-8 lg:pr-7 xl:pr-8`}
                  >
                    {options.clients.map((client) => (
                      <option key={client.id} value={client.id}>
                        {client.name} · {client.suburb}
                      </option>
                    ))}
                  </select>
                  <Icon
                    name="chevronDown"
                    className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-admin-muted lg:right-2.5 lg:h-3.5 lg:w-3.5 xl:right-3 xl:h-4 xl:w-4"
                  />
                </div>
                {fieldError("client_id")}
              </div>

              <div>
                <label htmlFor="appointment-service" className={labelClass}>
                  Service
                </label>
                <div className="relative">
                  <select
                    id="appointment-service"
                    value={form.serviceId}
                    onChange={(event) => {
                      setForm((current) => ({
                        ...current,
                        serviceId: event.target.value,
                      }));
                      clearFieldError("service_id");
                    }}
                    className={`${inputClass} cursor-pointer appearance-none pr-8 lg:pr-7 xl:pr-8`}
                  >
                    {options.services.map((service) => (
                      <option key={service.id} value={service.id}>
                        {service.title}
                      </option>
                    ))}
                  </select>
                  <Icon
                    name="chevronDown"
                    className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-admin-muted lg:right-2.5 lg:h-3.5 lg:w-3.5 xl:right-3 xl:h-4 xl:w-4"
                  />
                </div>
                {fieldError("service_id")}
              </div>

              <div>
                <label htmlFor="appointment-carer" className={labelClass}>
                  Carer
                  {form.status === "confirmed" ? (
                    <span className="text-[#b54708]"> *</span>
                  ) : null}
                </label>
                <div className="relative">
                  <select
                    id="appointment-carer"
                    value={form.carerId}
                    onChange={(event) => {
                      setForm((current) => ({
                        ...current,
                        carerId: event.target.value,
                      }));
                      clearFieldError("carer_id");
                    }}
                    className={`${inputClass} cursor-pointer appearance-none pr-8 lg:pr-7 xl:pr-8`}
                  >
                    <option value="">Unassigned (pending only)</option>
                    {options.carers.map((carer) => (
                      <option key={carer.id} value={carer.id}>
                        {carer.name}
                        {carer.role ? ` · ${carer.role}` : ""}
                      </option>
                    ))}
                  </select>
                  <Icon
                    name="chevronDown"
                    className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-admin-muted lg:right-2.5 lg:h-3.5 lg:w-3.5 xl:right-3 xl:h-4 xl:w-4"
                  />
                </div>
                {fieldError("carer_id")}
              </div>

              <div>
                <label htmlFor="appointment-date" className={labelClass}>
                  Visit date <span className="text-[#b54708]">*</span>
                </label>
                <input
                  id="appointment-date"
                  type="date"
                  required
                  min={minDate}
                  value={form.date}
                  onChange={(event) => {
                    setForm((current) => ({
                      ...current,
                      date: event.target.value,
                    }));
                    clearFieldError("date");
                  }}
                  className={inputClass}
                />
                {fieldError("date")}
              </div>

              <div>
                <label htmlFor="appointment-time" className={labelClass}>
                  Start time <span className="text-[#b54708]">*</span>
                </label>
                <input
                  id="appointment-time"
                  type="time"
                  required
                  value={form.time}
                  onChange={(event) => {
                    setForm((current) => ({
                      ...current,
                      time: event.target.value,
                    }));
                    clearFieldError("time");
                  }}
                  className={inputClass}
                />
                {fieldError("time")}
              </div>

              <div>
                <label htmlFor="appointment-duration" className={labelClass}>
                  Duration
                </label>
                <div className="relative">
                  <select
                    id="appointment-duration"
                    value={form.durationMinutes}
                    onChange={(event) => {
                      setForm((current) => ({
                        ...current,
                        durationMinutes: Number(event.target.value),
                      }));
                      clearFieldError("duration_minutes");
                    }}
                    className={`${inputClass} cursor-pointer appearance-none pr-8 lg:pr-7 xl:pr-8`}
                  >
                    {DURATION_OPTIONS.map((option) => (
                      <option key={option.minutes} value={option.minutes}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <Icon
                    name="chevronDown"
                    className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-admin-muted lg:right-2.5 lg:h-3.5 lg:w-3.5 xl:right-3 xl:h-4 xl:w-4"
                  />
                </div>
                {fieldError("duration_minutes")}
              </div>

              <div>
                <label htmlFor="appointment-status" className={labelClass}>
                  Initial status
                </label>
                <div className="relative">
                  <select
                    id="appointment-status"
                    value={form.status}
                    onChange={(event) => {
                      setForm((current) => ({
                        ...current,
                        status: event.target.value as AppointmentStatusCode,
                      }));
                      clearFieldError("status");
                    }}
                    className={`${inputClass} cursor-pointer appearance-none pr-8 lg:pr-7 xl:pr-8`}
                  >
                    <option value="confirmed">Confirmed</option>
                    <option value="pending">Pending</option>
                  </select>
                  <Icon
                    name="chevronDown"
                    className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-admin-muted lg:right-2.5 lg:h-3.5 lg:w-3.5 xl:right-3 xl:h-4 xl:w-4"
                  />
                </div>
                {fieldError("status")}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="appointment-notes" className={labelClass}>
                  Visit notes
                </label>
                <textarea
                  id="appointment-notes"
                  value={form.notes}
                  onChange={(event) => {
                    setForm((current) => ({
                      ...current,
                      notes: event.target.value,
                    }));
                    clearFieldError("notes");
                  }}
                  rows={3}
                  maxLength={5000}
                  placeholder="Care instructions, access details or preferences..."
                  className={`${inputClass} h-auto min-h-[80px] resize-none py-2.5 lg:min-h-[72px] lg:py-2 xl:min-h-[80px] xl:py-2.5`}
                />
                {fieldError("notes")}
              </div>
            </div>

            {submitError && (
              <p
                role="alert"
                className="mt-4 rounded-[7px] border border-[#fecdca] bg-[#fef3f2] px-3 py-2 text-[11.5px] text-[#b42318] lg:mt-3.5 lg:text-[10.5px] xl:mt-4 xl:text-[11.5px]"
              >
                {submitError}
              </p>
            )}

            <div className="mt-5 flex flex-col-reverse gap-2 border-t border-admin-divider pt-4 sm:flex-row sm:items-center sm:justify-end lg:mt-4 lg:pt-3.5 xl:mt-5 xl:pt-4">
              <p className="text-[11px] leading-snug text-admin-muted sm:mr-auto lg:text-[10px] xl:text-[11px]">
                {form.status === "confirmed"
                  ? "Confirmed visits queue a confirmation email when the client has an email on file."
                  : "Pending visits can be confirmed later from the schedule."}
              </p>
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="h-9 cursor-pointer rounded-[7px] border border-admin-border-strong bg-white px-3.5 text-[12px] font-semibold text-admin-secondary transition-colors hover:bg-admin-subtle disabled:cursor-default disabled:opacity-50 lg:h-8 lg:px-3 lg:text-[11px] xl:h-9 xl:px-3.5 xl:text-[12px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-[7px] bg-brand-dark px-3.5 text-[12px] font-semibold text-white transition-colors hover:bg-brand-darkHover disabled:cursor-default disabled:opacity-60 lg:h-8 lg:px-3 lg:text-[11px] xl:h-9 xl:px-3.5 xl:text-[12px]"
              >
                {submitting ? "Scheduling..." : "Schedule visit"}
                <Icon
                  name="arrowRight"
                  className="h-3.5 w-3.5 lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
                />
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
