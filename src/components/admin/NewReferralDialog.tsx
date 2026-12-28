"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { SERVICES } from "@/data/services";
import { ApiError, errorMessage } from "@/lib/api";
import Icon from "./icons";

export interface NewReferralInput {
  client: string;
  phone: string;
  contactEmail: string;
  suburb: string;
  service: string;
  referrer: string;
  note: string;
}

interface NewReferralDialogProps {
  onClose: () => void;
  onSubmit: (input: NewReferralInput) => Promise<void>;
  serviceOptions?: string[];
}

const inputClass =
  "mt-1.5 block h-10 w-full rounded-[7px] border border-admin-border-strong bg-white px-3 text-[12.5px] text-admin-ink placeholder:text-admin-faint transition-colors focus:border-brand-dark focus:ring-2 focus:ring-brand-dark/10 focus:outline-none lg:mt-1 lg:h-9 lg:rounded-[6px] lg:px-2.5 lg:text-[11.5px] xl:mt-1.5 xl:h-10 xl:rounded-[7px] xl:px-3 xl:text-[12.5px]";
const labelClass =
  "block text-[12px] font-medium text-admin-secondary lg:text-[11px] xl:text-[12px]";

export default function NewReferralDialog({
  onClose,
  onSubmit,
  serviceOptions,
}: NewReferralDialogProps) {
  const choices =
    serviceOptions && serviceOptions.length > 0
      ? serviceOptions
      : SERVICES.map((service) => service.title);
  const router = useRouter();
  const [form, setForm] = useState<NewReferralInput>({
    client: "",
    phone: "",
    contactEmail: "",
    suburb: "",
    service: choices[0] ?? "",
    referrer: "",
    note: "",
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

  const update =
    (field: keyof NewReferralInput) =>
    (
      event: React.ChangeEvent<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >,
    ) => {
      setForm((current) => ({ ...current, [field]: event.target.value }));
      if (fieldErrors[field]) {
        setFieldErrors((current) => {
          const next = { ...current };
          delete next[field];
          return next;
        });
      }
    };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitError(null);
    setFieldErrors({});
    if (!form.client.trim() || !form.phone.trim()) {
      setSubmitError("Client name and phone number are required.");
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit({
        client: form.client.trim(),
        phone: form.phone.trim(),
        contactEmail: form.contactEmail.trim(),
        suburb: form.suburb.trim() || "Sydney",
        service: form.service,
        referrer: form.referrer.trim() || "Direct enquiry",
        note:
          form.note.trim() ||
          "No coordinator notes yet. Follow up with the client to confirm care needs and preferred visit times.",
      });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        router.replace("/admin/login");
        router.refresh();
        return;
      }
      setSubmitError(errorMessage(error));
      if (error instanceof ApiError) {
        const mapped: Record<string, string> = {};
        for (const [key, message] of Object.entries(error.fields)) {
          const formKey =
            key === "client_name"
              ? "client"
              : key === "contact_email"
                ? "contactEmail"
                : key;
          mapped[formKey] = message;
        }
        setFieldErrors(mapped);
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
      aria-labelledby="new-referral-title"
    >
      <button
        type="button"
        aria-label="Close new referral dialog"
        onClick={onClose}
        className="admin-fade-in absolute inset-0 cursor-default bg-[#0b1f1d]/50 backdrop-blur-sm"
      />

      <div className="admin-rise-in relative max-h-[calc(100dvh-1.5rem)] w-full max-w-[540px] overflow-y-auto rounded-[12px] border border-admin-border bg-white shadow-[0_20px_48px_rgba(16,24,40,0.2)] lg:max-w-[500px] lg:rounded-[10px] xl:max-w-[540px] xl:rounded-[12px]">
        <div className="flex items-start justify-between gap-4 border-b border-admin-border bg-white px-5 py-4 lg:gap-3 lg:px-4 lg:py-3.5 xl:gap-4 xl:px-5 xl:py-4">
          <div>
            <p className="text-[10.5px] font-semibold tracking-[0.08em] text-admin-muted uppercase lg:text-[9.5px] xl:text-[10.5px]">
              Intake
            </p>
            <h2
              id="new-referral-title"
              className="mt-1 text-[19px] leading-tight font-semibold tracking-[-0.01em] text-admin-ink lg:text-[16.5px] xl:text-[19px]"
            >
              Add a new referral
            </h2>
            <p className="mt-1 text-[12px] text-admin-muted lg:text-[10.5px] xl:text-[12px]">
              Capture the essentials — care notes can be added after the first
              review.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close new referral dialog"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[7px] border border-admin-border bg-white text-admin-muted transition-colors hover:bg-admin-subtle hover:text-admin-secondary lg:h-7 lg:w-7 xl:h-8 xl:w-8"
          >
            <Icon
              name="close"
              className="h-4 w-4 lg:h-3.5 lg:w-3.5 xl:h-4 xl:w-4"
            />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="px-5 py-4 lg:px-4 lg:py-3.5 xl:px-5 xl:py-4"
        >
          <div className="grid gap-3.5 sm:grid-cols-2 lg:gap-3 xl:gap-3.5">
            <div>
              <label htmlFor="referral-client" className={labelClass}>
                Client full name <span className="text-[#b54708]">*</span>
              </label>
              <input
                id="referral-client"
                type="text"
                required
                autoFocus
                value={form.client}
                onChange={update("client")}
                placeholder="e.g. Margaret Whitfield"
                className={inputClass}
              />
              {fieldError("client")}
            </div>

            <div>
              <label htmlFor="referral-phone" className={labelClass}>
                Phone number <span className="text-[#b54708]">*</span>
              </label>
              <input
                id="referral-phone"
                type="tel"
                required
                value={form.phone}
                onChange={update("phone")}
                placeholder="+61 4XX XXX XXX"
                className={inputClass}
              />
              {fieldError("phone")}
            </div>

            <div>
              <label htmlFor="referral-email" className={labelClass}>
                Contact email
              </label>
              <input
                id="referral-email"
                type="email"
                value={form.contactEmail}
                onChange={update("contactEmail")}
                placeholder="client@example.com"
                className={inputClass}
              />
              {fieldError("contactEmail")}
            </div>

            <div>
              <label htmlFor="referral-suburb" className={labelClass}>
                Suburb
              </label>
              <input
                id="referral-suburb"
                type="text"
                value={form.suburb}
                onChange={update("suburb")}
                placeholder="e.g. Randwick"
                className={inputClass}
              />
              {fieldError("suburb")}
            </div>

            <div>
              <label htmlFor="referral-service" className={labelClass}>
                Service requested
              </label>
              <div className="relative">
                <select
                  id="referral-service"
                  value={form.service}
                  onChange={update("service")}
                  className={`${inputClass} cursor-pointer appearance-none pr-8 lg:pr-7 xl:pr-8`}
                >
                  {choices.map((title) => (
                    <option key={title} value={title}>
                      {title}
                    </option>
                  ))}
                </select>
                <Icon
                  name="chevronDown"
                  className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-admin-muted lg:right-2.5 lg:h-3.5 lg:w-3.5 xl:right-3 xl:h-4 xl:w-4"
                />
              </div>
              {fieldError("service")}
            </div>

            <div>
              <label htmlFor="referral-referrer" className={labelClass}>
                Referrer or source
              </label>
              <input
                id="referral-referrer"
                type="text"
                value={form.referrer}
                onChange={update("referrer")}
                placeholder="e.g. Dr. Helen Park, My Aged Care"
                className={inputClass}
              />
              {fieldError("referrer")}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="referral-note" className={labelClass}>
                Coordinator notes
              </label>
              <textarea
                id="referral-note"
                value={form.note}
                onChange={update("note")}
                placeholder="Care needs, preferences, accessibility notes..."
                className={`${inputClass} h-auto min-h-[96px] resize-none py-2.5 lg:h-auto lg:min-h-[80px] lg:py-2 xl:h-auto xl:min-h-[96px] xl:py-2.5`}
              />
              {fieldError("note")}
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
            <p className="text-[11px] text-admin-muted sm:mr-auto lg:text-[10px] xl:text-[11px]">
              New referrals start in &ldquo;New&rdquo; for first review.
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
              {submitting ? "Adding..." : "Add referral"}
              <Icon
                name="arrowRight"
                className="h-3.5 w-3.5 lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
              />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
