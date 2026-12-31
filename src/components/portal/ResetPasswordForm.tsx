"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FormEvent, useState } from "react";
import {
  ApiError,
  errorMessage,
  portalResetPassword,
} from "@/lib/portal";
import PortalAuthShell from "./PortalAuthShell";
import {
  FormAlert,
  PasswordField,
  SubmitButton,
  SuccessPanel,
} from "./PortalField";
import PortalIcon from "./icons";

export default function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setError(null);
    const nextErrors: Record<string, string> = {};
    if (password.length < 8) {
      nextErrors.password = "Choose a password with at least 8 characters.";
    }
    if (!confirmPassword) {
      nextErrors.confirmPassword = "Re-enter your new password.";
    } else if (confirmPassword !== password) {
      nextErrors.confirmPassword = "The passwords don't match yet.";
    }
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const message = await portalResetPassword(token, password);
      setSuccessMessage(message);
    } catch (caught: unknown) {
      if (caught instanceof ApiError) {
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

  if (!token) {
    return (
      <PortalAuthShell
        asideTitle="Account security, kept simple."
        asideDescription="Password reset links are time-limited and can only be used once."
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-[#fef3f2] text-[#b42318] ring-1 ring-[#fecdca]">
          <PortalIcon name="lock" className="h-5 w-5" />
        </span>
        <h1 className="mt-5 text-[24px] leading-tight font-semibold tracking-[-0.02em] text-[#13231e]">
          This reset link is incomplete
        </h1>
        <p className="mt-3 text-[13.5px] leading-relaxed text-[#62716c]">
          Open the link from your password reset email, or request a fresh one
          to choose a new password.
        </p>
        <Link
          href="/portal/forgot-password"
          className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-[#164e4a] px-4 text-[14px] font-semibold text-white shadow-[0_6px_18px_rgba(22,78,74,0.16)] transition-colors hover:bg-[#123f35]"
        >
          Request a new reset link
          <PortalIcon name="arrowRight" className="h-4 w-4" />
        </Link>
        <p className="mt-5 text-center text-[13px] text-[#62716c]">
          <Link
            href="/portal/login"
            className="font-semibold text-[#164e4a] hover:underline"
          >
            Back to sign in
          </Link>
        </p>
      </PortalAuthShell>
    );
  }

  if (successMessage) {
    return (
      <PortalAuthShell
        asideTitle="Account security, kept simple."
        asideDescription="Your password has been updated. Sign in with your new password to continue."
      >
        <SuccessPanel title="Password updated" icon="lock">
          <p>{successMessage}</p>
          <p>
            For your security, any previous portal sessions have been signed
            out. You can now sign in with your new password.
          </p>
        </SuccessPanel>
        <Link
          href="/portal/login"
          className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-[#164e4a] px-4 text-[14px] font-semibold text-white shadow-[0_6px_18px_rgba(22,78,74,0.16)] transition-colors hover:bg-[#123f35]"
        >
          Sign in to your portal
          <PortalIcon name="arrowRight" className="h-4 w-4" />
        </Link>
      </PortalAuthShell>
    );
  }

  return (
    <PortalAuthShell
      asideTitle="Account security, kept simple."
      asideDescription="Choose a new password for your Sydney Care client portal account."
    >
      <p className="text-[11px] font-semibold tracking-[0.08em] text-[#6b7872] uppercase">
        Account security
      </p>
      <h1 className="mt-2 text-[27px] leading-tight font-semibold tracking-[-0.02em] text-[#13231e]">
        Choose a new password
      </h1>
      <p className="mt-3 text-[13.5px] leading-relaxed text-[#62716c]">
        Make it at least 8 characters and something you don&apos;t use for
        other accounts.
      </p>

      <form onSubmit={handleSubmit} className="mt-7 space-y-4" noValidate>
        <PasswordField
          id="portal-reset-password"
          label="New password"
          required
          autoFocus
          autoComplete="new-password"
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
            setError(null);
            setFieldErrors((current) => {
              if (!current.password) return current;
              const next = { ...current };
              delete next.password;
              return next;
            });
          }}
          placeholder="At least 8 characters"
          visible={showPassword}
          onToggleVisible={() => setShowPassword((visible) => !visible)}
          error={fieldErrors.password}
          hint="Use at least 8 characters and something unique to this account."
        />

        <PasswordField
          id="portal-reset-confirm"
          label="Confirm new password"
          required
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(event) => {
            setConfirmPassword(event.target.value);
            setError(null);
            setFieldErrors((current) => {
              if (!current.confirmPassword) return current;
              const next = { ...current };
              delete next.confirmPassword;
              return next;
            });
          }}
          placeholder="Re-enter your new password"
          visible={showConfirm}
          onToggleVisible={() => setShowConfirm((visible) => !visible)}
          error={fieldErrors.confirmPassword}
        />

        {error && (
          <FormAlert tone="error">
            <p>{error}</p>
            <p className="mt-1.5">
              <Link
                href="/portal/forgot-password"
                className="font-semibold underline underline-offset-2 hover:opacity-80"
              >
                Request a new reset link
              </Link>
            </p>
          </FormAlert>
        )}

        <SubmitButton submitting={submitting} loadingLabel="Saving password...">
          Save new password
        </SubmitButton>
      </form>

      <p className="mt-6 border-t border-[#ece7dc] pt-5 text-center text-[13px] text-[#62716c]">
        <Link
          href="/portal/login"
          className="font-semibold text-[#164e4a] hover:text-[#123f35]"
        >
          Back to sign in
        </Link>
      </p>
    </PortalAuthShell>
  );
}
