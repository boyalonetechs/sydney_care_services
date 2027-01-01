"use client";

import { useRouter } from "next/navigation";
import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import type { AdminCarer } from "@/data/admin";
import { ApiError, errorMessage } from "@/lib/api";
import Icon from "./icons";

export interface CarerFormInput {
  name: string;
  role: string;
  email: string;
}

interface CarerDialogProps {
  carer?: AdminCarer;
  onClose: () => void;
  onSubmit: (input: CarerFormInput) => Promise<void>;
}

const inputClass =
  "mt-1.5 block h-10 w-full rounded-[7px] border border-admin-border-strong bg-white px-3 text-[12.5px] text-admin-ink placeholder:text-admin-faint transition-colors focus:border-brand-dark focus:ring-2 focus:ring-brand-dark/10 focus:outline-none lg:mt-1 lg:h-9 lg:rounded-[6px] lg:px-2.5 lg:text-[11.5px] xl:mt-1.5 xl:h-10 xl:rounded-[7px] xl:px-3 xl:text-[12.5px]";
const labelClass =
  "block text-[12px] font-medium text-admin-secondary lg:text-[11px] xl:text-[12px]";

const ROLE_SUGGESTIONS = [
  "Support Worker",
  "Registered Carer",
  "Respite Carer",
  "Enrolled Nurse",
  "Care Coordinator",
];

export default function CarerDialog({
  carer,
  onClose,
  onSubmit,
}: CarerDialogProps) {
  const router = useRouter();
  const editing = Boolean(carer);
  const [form, setForm] = useState<CarerFormInput>({
    name: carer?.name ?? "",
    role: carer?.role ?? "",
    email: carer?.email ?? "",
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
    (field: keyof CarerFormInput) =>
    (event: ChangeEvent<HTMLInputElement>) => {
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

    const nextErrors: Record<string, string> = {};
    if (!form.name.trim()) {
      nextErrors.name = "Enter the team member's full name.";
    }
    if (!form.role.trim()) {
      nextErrors.role = "Enter their role or job title.";
    }
    if (!editing) {
      const email = form.email.trim();
      if (!email) {
        nextErrors.email = "Enter the team member's email address.";
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        nextErrors.email = "Enter a valid email address.";
      }
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        name: form.name.trim(),
        role: form.role.trim(),
        email: form.email.trim(),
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
      aria-labelledby="carer-dialog-title"
    >
      <button
        type="button"
        aria-label="Close team member dialog"
        onClick={onClose}
        className="admin-fade-in absolute inset-0 cursor-default bg-[#0b1f1d]/50 backdrop-blur-sm"
      />

      <div className="admin-rise-in relative max-h-[calc(100dvh-1.5rem)] w-full max-w-[480px] overflow-y-auto rounded-[12px] border border-admin-border bg-white shadow-[0_20px_48px_rgba(16,24,40,0.2)] lg:max-w-[450px] lg:rounded-[10px] xl:max-w-[480px] xl:rounded-[12px]">
        <div className="flex items-start justify-between gap-4 border-b border-admin-border bg-white px-5 py-4 lg:gap-3 lg:px-4 lg:py-3.5 xl:gap-4 xl:px-5 xl:py-4">
          <div>
            <p className="text-[10.5px] font-semibold tracking-[0.08em] text-admin-muted uppercase lg:text-[9.5px] xl:text-[10.5px]">
              Care team
            </p>
            <h2
              id="carer-dialog-title"
              className="mt-1 text-[19px] leading-tight font-semibold tracking-[-0.01em] text-admin-ink lg:text-[16.5px] xl:text-[19px]"
            >
              {editing ? "Edit team member" : "Invite a team member"}
            </h2>
            <p className="mt-1 text-[12px] text-admin-muted lg:text-[10.5px] xl:text-[12px]">
              {editing
                ? "Update how this carer appears in rostering and client records."
                : "They'll receive an email invitation to join the team dashboard."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close team member dialog"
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
          <div className="space-y-3.5 lg:space-y-3 xl:space-y-3.5">
            <div>
              <label htmlFor="carer-name" className={labelClass}>
                Full name <span className="text-[#b54708]">*</span>
              </label>
              <input
                id="carer-name"
                type="text"
                required
                autoFocus
                autoComplete="off"
                maxLength={120}
                value={form.name}
                onChange={update("name")}
                placeholder="e.g. Ngozi Eze"
                className={inputClass}
              />
              {fieldError("name")}
            </div>

            <div>
              <label htmlFor="carer-role" className={labelClass}>
                Role or job title <span className="text-[#b54708]">*</span>
              </label>
              <input
                id="carer-role"
                type="text"
                required
                autoComplete="off"
                maxLength={80}
                list="carer-role-options"
                value={form.role}
                onChange={update("role")}
                placeholder="e.g. Support Worker"
                className={inputClass}
              />
              <datalist id="carer-role-options">
                {ROLE_SUGGESTIONS.map((suggestion) => (
                  <option key={suggestion} value={suggestion} />
                ))}
              </datalist>
              <p className="mt-1 text-[11px] leading-snug text-admin-muted lg:text-[10px] xl:text-[11px]">
                Shown beside their name when assigning visits.
              </p>
              {fieldError("role")}
            </div>

            {!editing && (
              <div>
                <label htmlFor="carer-email" className={labelClass}>
                  Email address <span className="text-[#b54708]">*</span>
                </label>
                <input
                  id="carer-email"
                  type="email"
                  required
                  autoComplete="off"
                  maxLength={254}
                  value={form.email}
                  onChange={update("email")}
                  placeholder="name@example.com"
                  className={inputClass}
                />
                <p className="mt-1 text-[11px] leading-snug text-admin-muted lg:text-[10px] xl:text-[11px]">
                  Their invitation link will be sent to this address.
                </p>
                {fieldError("email")}
              </div>
            )}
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
              {editing
                ? "Changes apply immediately across the dashboard."
                : "New team members stay pending until they accept their invitation."}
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
              {submitting
                ? editing
                  ? "Saving..."
                  : "Sending..."
                : editing
                  ? "Save changes"
                  : "Send invitation"}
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
