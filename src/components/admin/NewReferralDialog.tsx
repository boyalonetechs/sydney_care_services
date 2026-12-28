"use client";

import { FormEvent, useEffect, useState } from "react";
import { SERVICES } from "@/data/services";
import Icon from "./icons";

export interface NewReferralInput {
  client: string;
  phone: string;
  suburb: string;
  service: string;
  referrer: string;
  note: string;
}

interface NewReferralDialogProps {
  onClose: () => void;
  onSubmit: (input: NewReferralInput) => void;
}

const inputClass =
  "mt-1.5 block h-11 w-full rounded-xl border border-[#e3dccd] bg-[#fbf9f4] px-3.5 text-[13px] text-brand-text placeholder:text-brand-muted/70 transition-colors focus:border-brand-dark focus:bg-white focus:outline-none lg:mt-1 lg:h-9 lg:rounded-[10px] lg:px-3 lg:text-[11.5px] xl:mt-1.5 xl:h-11 xl:rounded-xl xl:px-3.5 xl:text-[13px]";
const labelClass =
  "block text-[11px] font-semibold tracking-[0.06em] text-brand-text/70 uppercase lg:text-[10px] lg:tracking-[0.05em] xl:text-[11px] xl:tracking-[0.06em]";

export default function NewReferralDialog({
  onClose,
  onSubmit,
}: NewReferralDialogProps) {
  const [form, setForm] = useState<NewReferralInput>({
    client: "",
    phone: "",
    suburb: "",
    service: SERVICES[0].title,
    referrer: "",
    note: "",
  });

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
    };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form.client.trim() || !form.phone.trim()) return;
    onSubmit({
      client: form.client.trim(),
      phone: form.phone.trim(),
      suburb: form.suburb.trim() || "Sydney",
      service: form.service,
      referrer: form.referrer.trim() || "Direct enquiry",
      note:
        form.note.trim() ||
        "No coordinator notes yet. Follow up with the client to confirm care needs and preferred visit times.",
    });
  };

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
        className="admin-fade-in absolute inset-0 cursor-default bg-[#0b2f2c]/50 backdrop-blur-sm"
      />

      <div className="admin-rise-in relative max-h-[calc(100dvh-1.5rem)] w-full max-w-[560px] overflow-y-auto rounded-[24px] border border-white/40 bg-white shadow-[0_30px_80px_rgba(11,47,44,0.32)] lg:max-w-[520px] lg:rounded-[20px] xl:max-w-[560px] xl:rounded-[24px]">
        <div className="flex items-start justify-between gap-4 border-b border-[#f0ebe0] bg-[#faf8f3] px-6 py-5 lg:gap-3 lg:px-5 lg:py-4 xl:gap-4 xl:px-6 xl:py-5">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.16em] text-brand-muted uppercase lg:text-[9px] lg:tracking-[0.13em] xl:text-[10px] xl:tracking-[0.16em]">
              Intake
            </p>
            <h2
              id="new-referral-title"
              className="mt-1 font-serif text-[26px] leading-tight font-semibold text-brand-dark lg:text-[22px] xl:text-[26px]"
            >
              Add a new referral
            </h2>
            <p className="mt-1 text-[12px] text-brand-text/60 lg:text-[10.5px] xl:text-[12px]">
              Capture the essentials — care notes can be added after the first
              review.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close new referral dialog"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#e7e0d1] bg-white text-brand-text/60 transition-colors hover:bg-[#faf7f1] hover:text-brand-dark lg:h-8 lg:w-8 xl:h-9 xl:w-9"
          >
            <Icon
              name="close"
              className="h-4 w-4 lg:h-3.5 lg:w-3.5 xl:h-4 xl:w-4"
            />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="px-6 py-5 lg:px-5 lg:py-4 xl:px-6 xl:py-5"
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:gap-3 xl:gap-4">
            <div>
              <label htmlFor="referral-client" className={labelClass}>
                Client full name <span className="text-brand-gold">*</span>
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
            </div>

            <div>
              <label htmlFor="referral-phone" className={labelClass}>
                Phone number <span className="text-brand-gold">*</span>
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
                  className={`${inputClass} cursor-pointer appearance-none pr-9 lg:pr-8 xl:pr-9`}
                >
                  {SERVICES.map((service) => (
                    <option key={service.slug} value={service.title}>
                      {service.title}
                    </option>
                  ))}
                </select>
                <Icon
                  name="chevronDown"
                  className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-brand-muted lg:right-3 lg:h-3.5 lg:w-3.5 xl:right-3.5 xl:h-4 xl:w-4"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="referral-referrer" className={labelClass}>
                Referrer or source
              </label>
              <input
                id="referral-referrer"
                type="text"
                value={form.referrer}
                onChange={update("referrer")}
                placeholder="e.g. Dr. Helen Park, My Aged Care, family member"
                className={inputClass}
              />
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
                className={`${inputClass} h-auto min-h-[92px] resize-none py-3 lg:h-auto lg:min-h-[76px] lg:py-2.5 xl:h-auto xl:min-h-[92px] xl:py-3`}
              />
            </div>
          </div>

          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end lg:mt-5 xl:mt-6">
            <p className="text-[11px] text-brand-muted sm:mr-auto lg:text-[10px] xl:text-[11px]">
              New referrals start in &ldquo;New&rdquo; for first review.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="h-11 cursor-pointer rounded-xl border border-[#e3dccd] bg-white px-5 text-[13px] font-semibold text-brand-text/70 transition-colors hover:bg-[#faf7f1] lg:h-9 lg:rounded-[10px] lg:px-4 lg:text-[11.5px] xl:h-11 xl:rounded-xl xl:px-5 xl:text-[13px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand-dark px-5 text-[13px] font-semibold text-brand-cream transition-colors hover:bg-brand-darkHover lg:h-9 lg:gap-1.5 lg:rounded-[10px] lg:px-4 lg:text-[11.5px] xl:h-11 xl:gap-2 xl:rounded-xl xl:px-5 xl:text-[13px]"
            >
              Add referral
              <Icon
                name="arrowRight"
                className="h-4 w-4 lg:h-3.5 lg:w-3.5 xl:h-4 xl:w-4"
              />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
