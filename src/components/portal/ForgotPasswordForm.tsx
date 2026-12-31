"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import {
  ApiError,
  errorMessage,
  portalForgotPassword,
} from "@/lib/portal";
import PortalAuthShell from "./PortalAuthShell";
import {
  FieldError,
  FormAlert,
  SubmitButton,
  SuccessPanel,
  portalInputClass,
  portalInputErrorClass,
  portalLabelClass,
} from "./PortalField";
import PortalIcon from "./icons";

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setError(null);
    setFieldError(null);
    const trimmed = email.trim();
    if (!trimmed) {
      setFieldError("Enter your email address.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setFieldError("Enter a valid email address.");
      return;
    }
    setSubmitting(true);
    try {
      const message = await portalForgotPassword(trimmed);
      setSuccessMessage(message);
    } catch (caught: unknown) {
      if (caught instanceof ApiError && caught.fields.email) {
        setFieldError(caught.fields.email);
      } else {
        setError(errorMessage(caught));
      }
      setSubmitting(false);
    }
  };

  if (successMessage) {
    return (
      <PortalAuthShell
        asideTitle="Account help, without the run-around."
        asideDescription="If you have a portal account, a secure reset link is on its way to your inbox."
      >
        <SuccessPanel title="Check your inbox" icon="mail">
          <p>{successMessage}</p>
          <p>
            If an account exists for{" "}
            <strong className="font-semibold text-[#2c3f3a]">
              {email.trim()}
            </strong>
            , the reset link will arrive shortly. For your security, the link
            expires after a short time and can only be used once.
          </p>
        </SuccessPanel>
        <div className="mt-6 space-y-3">
          <Link
            href="/portal/login"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-[#164e4a] px-4 text-[14px] font-semibold text-white shadow-[0_6px_18px_rgba(22,78,74,0.16)] transition-colors hover:bg-[#123f35]"
          >
            Back to sign in
            <PortalIcon name="arrowRight" className="h-4 w-4" />
          </Link>
        </div>
        <p className="mt-5 text-center text-[12px] leading-relaxed text-[#7b8681]">
          Remembered your password?{" "}
          <button
            type="button"
            onClick={() => {
              setSuccessMessage(null);
              setSubmitting(false);
            }}
            className="cursor-pointer font-semibold text-[#164e4a] hover:underline"
          >
            Use a different email
          </button>
        </p>
      </PortalAuthShell>
    );
  }

  return (
    <PortalAuthShell
      asideTitle="Account help, without the run-around."
      asideDescription="Forgot your password? We'll email you a secure link so you can choose a new one."
    >
      <p className="text-[11px] font-semibold tracking-[0.08em] text-[#6b7872] uppercase">
        Password help
      </p>
      <h1 className="mt-2 text-[27px] leading-tight font-semibold tracking-[-0.02em] text-[#13231e]">
        Forgot your password?
      </h1>
      <p className="mt-3 text-[13.5px] leading-relaxed text-[#62716c]">
        Enter the email address linked to your client portal account and
        we&apos;ll send you a link to choose a new password.
      </p>

      <form onSubmit={handleSubmit} className="mt-7 space-y-4" noValidate>
        <div>
          <label htmlFor="portal-forgot-email" className={portalLabelClass}>
            Email address
          </label>
          <input
            id="portal-forgot-email"
            type="email"
            required
            autoFocus
            autoComplete="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setFieldError(null);
              setError(null);
            }}
            placeholder="you@example.com"
            aria-invalid={fieldError ? true : undefined}
            className={`${portalInputClass} ${fieldError ? portalInputErrorClass : ""}`}
          />
          <FieldError message={fieldError ?? undefined} />
        </div>

        {error && <FormAlert tone="error">{error}</FormAlert>}

        <SubmitButton submitting={submitting} loadingLabel="Sending link...">
          Send reset link
        </SubmitButton>
      </form>

      <div className="mt-6 flex flex-col items-center gap-2 border-t border-[#ece7dc] pt-5 text-[13px] text-[#62716c]">
        <p>
          Remembered your password?{" "}
          <Link
            href="/portal/login"
            className="font-semibold text-[#164e4a] hover:text-[#123f35]"
          >
            Back to sign in
          </Link>
        </p>
        <p>
          New to the portal?{" "}
          <Link
            href="/portal/signup"
            className="font-semibold text-[#164e4a] hover:text-[#123f35]"
          >
            Create an account
          </Link>
        </p>
      </div>
    </PortalAuthShell>
  );
}
