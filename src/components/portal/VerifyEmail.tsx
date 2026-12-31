"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FormEvent, useEffect, useRef, useState } from "react";
import {
  errorMessage,
  portalResendVerification,
  portalVerifyEmail,
} from "@/lib/portal";
import PortalAuthShell from "./PortalAuthShell";
import {
  FieldError,
  FormAlert,
  portalInputClass,
  portalInputErrorClass,
  portalLabelClass,
} from "./PortalField";
import PortalIcon from "./icons";

type VerifyStatus = "idle" | "verifying" | "success" | "error";

export default function VerifyEmail() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";
  const initialEmail = searchParams.get("email")?.trim() ?? "";

  const [status, setStatus] = useState<VerifyStatus>(
    token ? "verifying" : "idle",
  );
  const [message, setMessage] = useState("");
  const [verifyError, setVerifyError] = useState("");
  const checkedToken = useRef<string | null>(null);

  const [email, setEmail] = useState(initialEmail);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);

  useEffect(() => {
    if (!token || checkedToken.current === token) return;
    checkedToken.current = token;
    portalVerifyEmail(token)
      .then((result) => {
        setMessage(result);
        setStatus("success");
      })
      .catch((caught: unknown) => {
        setVerifyError(errorMessage(caught));
        setStatus("error");
      });
  }, [token]);

  const handleResend = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (resending) return;
    setEmailError(null);
    setResendError(null);
    setResendMessage(null);
    const trimmed = email.trim();
    if (!trimmed) {
      setEmailError("Enter your email address.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setEmailError("Enter a valid email address.");
      return;
    }
    setResending(true);
    try {
      const result = await portalResendVerification(trimmed);
      setResendMessage(result);
    } catch (caught: unknown) {
      setResendError(errorMessage(caught));
    } finally {
      setResending(false);
    }
  };

  if (status === "verifying") {
    return (
      <PortalAuthShell
        asideTitle="One quick step to activate your portal."
        asideDescription="We're confirming your email address securely before unlocking your care details."
      >
        <div className="flex flex-col items-start" aria-live="polite">
          <span className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-[#e9f4ef] text-[#17665d] ring-1 ring-[#cfe5dc]">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#17665d]/25 border-t-[#17665d]" />
          </span>
          <h1 className="mt-5 text-[24px] leading-tight font-semibold tracking-[-0.02em] text-[#13231e]">
            Verifying your email
          </h1>
          <p className="mt-3 text-[13.5px] leading-relaxed text-[#62716c]">
            Hang tight — this only takes a moment.
          </p>
        </div>
      </PortalAuthShell>
    );
  }

  if (status === "success") {
    return (
      <PortalAuthShell
        asideTitle="Your portal is ready when you are."
        asideDescription="Sign in to see your upcoming visits, request changes and update your contact details."
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-[#e9f4ef] text-[#17665d] ring-1 ring-[#cfe5dc]">
          <PortalIcon name="check" className="h-5 w-5" />
        </span>
        <h1 className="mt-5 text-[24px] leading-tight font-semibold tracking-[-0.02em] text-[#13231e]">
          Email verified
        </h1>
        <div className="mt-3 space-y-3 text-[13.5px] leading-relaxed text-[#62716c]">
          <p>{message || "Your email address is verified."}</p>
          <p>
            Your account is now active. We&apos;ve also sent a welcome email
            with a link to your portal.
          </p>
        </div>
        <Link
          href="/portal/login"
          className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-[#164e4a] px-4 text-[14px] font-semibold text-white shadow-[0_6px_18px_rgba(22,78,74,0.16)] transition-colors hover:bg-[#123f35]"
        >
          Sign in to your portal
          <PortalIcon name="arrowRight" className="h-4 w-4" />
        </Link>
        <p className="mt-5 text-center text-[12px] text-[#7b8681]">
          Need help?{" "}
          <Link
            href="/contact"
            className="font-semibold text-[#164e4a] hover:underline"
          >
            Contact our care team
          </Link>
        </p>
      </PortalAuthShell>
    );
  }

  const hasTokenError = status === "error";

  return (
    <PortalAuthShell
      asideTitle="One quick step to activate your portal."
      asideDescription="Verifying your email keeps your care details private and linked to the right person."
    >
      <p className="text-[11px] font-semibold tracking-[0.08em] text-[#6b7872] uppercase">
        Email verification
      </p>
      <h1 className="mt-2 text-[26px] leading-tight font-semibold tracking-[-0.02em] text-[#13231e]">
        {hasTokenError
          ? "This link has expired or is invalid"
          : "Verify your email"}
      </h1>
      <p className="mt-3 text-[13.5px] leading-relaxed text-[#62716c]">
        {hasTokenError
          ? "Verification links can only be used once and expire after a short time. Enter your email below and we'll send you a fresh link."
          : "Enter the email address you signed up with and we'll send you a fresh verification link."}
      </p>

      {hasTokenError && (
        <div className="mt-5">
          <FormAlert tone="error">{verifyError}</FormAlert>
        </div>
      )}

      <form onSubmit={handleResend} className="mt-6 space-y-4" noValidate>
        <div>
          <label htmlFor="portal-verify-email" className={portalLabelClass}>
            Email address
          </label>
          <input
            id="portal-verify-email"
            type="email"
            required
            autoFocus
            autoComplete="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setEmailError(null);
              setResendError(null);
              setResendMessage(null);
            }}
            placeholder="you@example.com"
            aria-invalid={emailError ? true : undefined}
            className={`${portalInputClass} ${emailError ? portalInputErrorClass : ""}`}
          />
          <FieldError message={emailError ?? undefined} />
        </div>

        {resendMessage && (
          <FormAlert tone="success">{resendMessage}</FormAlert>
        )}
        {resendError && <FormAlert tone="error">{resendError}</FormAlert>}

        <button
          type="submit"
          disabled={resending}
          className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-[10px] bg-[#164e4a] px-4 text-[14px] font-semibold text-white shadow-[0_6px_18px_rgba(22,78,74,0.16)] transition-colors hover:bg-[#123f35] disabled:cursor-default disabled:opacity-65"
        >
          {resending && (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/35 border-t-white" />
          )}
          {resending ? "Sending..." : "Send verification link"}
          {!resending && <PortalIcon name="arrowRight" className="h-4 w-4" />}
        </button>
      </form>

      <div className="mt-6 flex flex-col items-center gap-2 border-t border-[#ece7dc] pt-5 text-[13px] text-[#62716c]">
        <p>
          Already verified?{" "}
          <Link
            href="/portal/login"
            className="font-semibold text-[#164e4a] hover:text-[#123f35]"
          >
            Sign in
          </Link>
        </p>
        <p>
          Need an account?{" "}
          <Link
            href="/portal/signup"
            className="font-semibold text-[#164e4a] hover:text-[#123f35]"
          >
            Create one
          </Link>
        </p>
      </div>
    </PortalAuthShell>
  );
}
