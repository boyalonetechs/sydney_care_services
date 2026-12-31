"use client";

import type { InputHTMLAttributes, ReactNode } from "react";
import PortalIcon from "./icons";

export const portalInputClass =
  "mt-1.5 block h-11 w-full rounded-lg border border-[#d5dbd6] bg-white px-3.5 text-[13.5px] text-[#172721] placeholder:text-[#96a09b] transition-colors focus:border-[#14544c] focus:ring-2 focus:ring-[#14544c]/15 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60";

export const portalInputErrorClass =
  "border-[#d92d20] bg-[#fffbfa] focus:border-[#b42318] focus:ring-[#b42318]/15";

export const portalLabelClass =
  "block text-[12px] font-semibold text-[#374842]";

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1.5 text-[11.5px] leading-snug text-[#b42318]">
      {message}
    </p>
  );
}

export function FormAlert({
  children,
  tone = "error",
}: {
  children: ReactNode;
  tone?: "error" | "success" | "info";
}) {
  const toneClass =
    tone === "error"
      ? "border-[#f3d4d0] bg-[#fef3f2] text-[#a1281e]"
      : tone === "success"
        ? "border-[#c6e8d4] bg-[#f0faf4] text-[#146c43]"
        : "border-[#d3e2dc] bg-[#f1f6f4] text-[#245a55]";
  const icon =
    tone === "error" ? "alert" : tone === "success" ? "check" : "shield";
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-[12.5px] leading-relaxed ${toneClass}`}
    >
      <PortalIcon name={icon} className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

interface PasswordFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  labelAction?: ReactNode;
  visible: boolean;
  onToggleVisible: () => void;
}

export function PasswordField({
  id,
  label,
  error,
  hint,
  labelAction,
  visible,
  onToggleVisible,
  className = "",
  ...inputProps
}: PasswordFieldProps) {
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className={portalLabelClass}>
          {label}
        </label>
        {labelAction}
      </div>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          className={`${portalInputClass} pr-12 ${error ? portalInputErrorClass : ""} ${className}`}
          {...inputProps}
        />
        <button
          type="button"
          onClick={onToggleVisible}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          className="absolute top-1/2 right-2 mt-0.5 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-[#66746e] transition-colors hover:bg-[#f0f3f1] hover:text-[#14544c]"
        >
          <PortalIcon
            name={visible ? "eyeOff" : "eye"}
            className="h-[17px] w-[17px]"
          />
        </button>
      </div>
      <div id={`${id}-error`}>
        <FieldError message={error} />
      </div>
      {!error && hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-[11.5px] leading-snug text-[#74827c]">
          {hint}
        </p>
      )}
    </div>
  );
}

export function SubmitButton({
  submitting,
  children,
  loadingLabel,
  variant = "primary",
}: {
  submitting: boolean;
  children: ReactNode;
  loadingLabel?: string;
  variant?: "primary" | "danger";
}) {
  return (
    <button
      type="submit"
      disabled={submitting}
      className={`mt-1 flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg px-4 text-[13.5px] font-semibold text-white transition-colors disabled:cursor-default disabled:opacity-65 ${
        variant === "danger"
          ? "bg-[#b42318] hover:bg-[#912018]"
          : "bg-[#14544c] hover:bg-[#0f423c]"
      }`}
    >
      {submitting && (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/35 border-t-white" />
      )}
      {submitting ? (loadingLabel ?? "Please wait...") : children}
      {!submitting && <PortalIcon name="arrowRight" className="h-4 w-4" />}
    </button>
  );
}

export function SuccessPanel({
  title,
  children,
  icon = "check",
}: {
  title: string;
  children: ReactNode;
  icon?: "check" | "mail" | "lock";
}) {
  return (
    <div>
      <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#cfe4dc] bg-[#ecf5f1] text-[#0f5f55]">
        <PortalIcon name={icon} className="h-5 w-5" />
      </span>
      <h1 className="mt-5 text-[28px] leading-tight font-semibold tracking-[-0.02em] text-[#13231e]">
        {title}
      </h1>
      <div className="mt-3 space-y-3 text-[13.5px] leading-relaxed text-[#5f6f69]">
        {children}
      </div>
    </div>
  );
}
