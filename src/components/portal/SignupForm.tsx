"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import {
  ApiError,
  errorMessage,
  portalResendVerification,
  portalSignup,
} from "@/lib/portal";
import PortalAuthShell from "./PortalAuthShell";
import {
  FieldError,
  FormAlert,
  PasswordField,
  SubmitButton,
  SuccessPanel,
  portalInputClass,
  portalInputErrorClass,
  portalLabelClass,
} from "./PortalField";
import PortalIcon from "./icons";

interface SignupErrors {
  first_name?: string;
  last_name?: string;
  email?: string;
  phone?: string;
  password?: string;
  confirmPassword?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SignupForm() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<SignupErrors>({});

  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [submittedMessage, setSubmittedMessage] = useState("");
  const [resending, setResending] = useState(false);
  const [resendStatus, setResendStatus] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const clearFieldError = (field: keyof SignupErrors) => {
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

    const nextErrors: SignupErrors = {};
    if (!firstName.trim()) nextErrors.first_name = "Enter your first name.";
    if (!lastName.trim()) nextErrors.last_name = "Enter your last name.";
    if (!email.trim()) {
      nextErrors.email = "Enter your email address.";
    } else if (!EMAIL_PATTERN.test(email.trim())) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (password.length < 8) {
      nextErrors.password = "Choose a password with at least 8 characters.";
    }
    if (!confirmPassword) {
      nextErrors.confirmPassword = "Re-enter your password to confirm it.";
    } else if (confirmPassword !== password) {
      nextErrors.confirmPassword = "The passwords don't match yet.";
    }
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const message = await portalSignup({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        password,
      });
      setSubmittedEmail(email.trim());
      setSubmittedMessage(message);
      setResendStatus(null);
    } catch (caught: unknown) {
      if (caught instanceof ApiError) {
        const fields = caught.fields as SignupErrors;
        if (Object.keys(fields).length > 0) {
          setFieldErrors(fields);
          setError(null);
        } else {
          setError(caught.message);
        }
      } else {
        setError(errorMessage(caught));
      }
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!submittedEmail || resending) return;
    setResending(true);
    setResendStatus(null);
    try {
      const message = await portalResendVerification(submittedEmail);
      setResendStatus({ tone: "success", message });
    } catch (caught: unknown) {
      setResendStatus({ tone: "error", message: errorMessage(caught) });
    } finally {
      setResending(false);
    }
  };

  if (submittedEmail) {
    return (
      <PortalAuthShell
        asideTitle="A secure portal, built around you."
        asideDescription="Once your email is verified, you can sign in to view visits, request changes and update your details."
      >
        <SuccessPanel title="Check your inbox" icon="mail">
          <p>{submittedMessage}</p>
          <p>
            We&apos;ve sent a verification link to{" "}
            <strong className="font-semibold text-[#2c3f3a]">
              {submittedEmail}
            </strong>
            . Open that link to activate your account, then come back here to
            sign in. The link expires after a short time, so use it soon.
          </p>
        </SuccessPanel>

        {resendStatus && (
          <div className="mt-5">
            <FormAlert tone={resendStatus.tone}>
              {resendStatus.message}
            </FormAlert>
          </div>
        )}

        <div className="mt-6 space-y-3">
          <Link
            href="/portal/login"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-[#164e4a] px-4 text-[14px] font-semibold text-white shadow-[0_6px_18px_rgba(22,78,74,0.16)] transition-colors hover:bg-[#123f35]"
          >
            Go to sign in
            <PortalIcon name="arrowRight" className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={handleResend}
            disabled={resending}
            className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-[#d6d1c5] bg-white px-4 text-[13px] font-semibold text-[#2f4640] transition-colors hover:bg-[#f8f6f0] disabled:cursor-default disabled:opacity-60"
          >
            {resending && (
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#164e4a]/25 border-t-[#164e4a]" />
            )}
            {resending ? "Sending..." : "Resend verification email"}
          </button>
          <button
            type="button"
            onClick={() => {
              setSubmittedEmail(null);
              setSubmittedMessage("");
              setResendStatus(null);
              setPassword("");
              setConfirmPassword("");
              setSubmitting(false);
            }}
            className="mx-auto block cursor-pointer text-[12px] font-medium text-[#68766f] transition-colors hover:text-[#164e4a]"
          >
            Use a different email address
          </button>
        </div>

        <p className="mt-6 rounded-[10px] bg-[#f4f7f5] px-3.5 py-3 text-[11.5px] leading-relaxed text-[#5f7069]">
          Can&apos;t find the email? Check your spam or promotions folder, or
          resend the link above. Only one sign-in email can be linked to each
          portal account.
        </p>
      </PortalAuthShell>
    );
  }

  return (
    <PortalAuthShell
      asideTitle="A secure portal, built around you."
      asideDescription="Create your account to see your visits, request a change and keep your contact details current — all in one calm place."
    >
      <p className="text-[11px] font-semibold tracking-[0.08em] text-[#6b7872] uppercase">
        Client &amp; family portal
      </p>
      <h1 className="mt-2 text-[27px] leading-tight font-semibold tracking-[-0.02em] text-[#13231e]">
        Create your account
      </h1>
      <p className="mt-3 text-[13.5px] leading-relaxed text-[#62716c]">
        We&apos;ll email you a verification link before your portal is
        activated.
      </p>

      <form onSubmit={handleSubmit} className="mt-7 space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="portal-signup-first" className={portalLabelClass}>
              First name
            </label>
            <input
              id="portal-signup-first"
              type="text"
              required
              autoFocus
              autoComplete="given-name"
              value={firstName}
              onChange={(event) => {
                setFirstName(event.target.value);
                setError(null);
                clearFieldError("first_name");
              }}
              placeholder="e.g. Alice"
              aria-invalid={fieldErrors.first_name ? true : undefined}
              className={`${portalInputClass} ${fieldErrors.first_name ? portalInputErrorClass : ""}`}
            />
            <FieldError message={fieldErrors.first_name} />
          </div>
          <div>
            <label htmlFor="portal-signup-last" className={portalLabelClass}>
              Last name
            </label>
            <input
              id="portal-signup-last"
              type="text"
              required
              autoComplete="family-name"
              value={lastName}
              onChange={(event) => {
                setLastName(event.target.value);
                setError(null);
                clearFieldError("last_name");
              }}
              placeholder="e.g. Example"
              aria-invalid={fieldErrors.last_name ? true : undefined}
              className={`${portalInputClass} ${fieldErrors.last_name ? portalInputErrorClass : ""}`}
            />
            <FieldError message={fieldErrors.last_name} />
          </div>
        </div>

        <div>
          <label htmlFor="portal-signup-email" className={portalLabelClass}>
            Email address
          </label>
          <input
            id="portal-signup-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setError(null);
              clearFieldError("email");
            }}
            placeholder="you@example.com"
            aria-invalid={fieldErrors.email ? true : undefined}
            className={`${portalInputClass} ${fieldErrors.email ? portalInputErrorClass : ""}`}
          />
          <FieldError message={fieldErrors.email} />
          <p className="mt-1.5 text-[11.5px] leading-snug text-[#7b8681]">
            Use the email address our care team has on file so your visits can
            be linked securely.
          </p>
        </div>

        <div>
          <label htmlFor="portal-signup-phone" className={portalLabelClass}>
            Phone number{" "}
            <span className="font-normal text-[#8a948f]">(optional)</span>
          </label>
          <input
            id="portal-signup-phone"
            type="tel"
            autoComplete="tel"
            value={phone}
            onChange={(event) => {
              setPhone(event.target.value);
              setError(null);
              clearFieldError("phone");
            }}
            placeholder="e.g. 0400 000 000"
            aria-invalid={fieldErrors.phone ? true : undefined}
            className={`${portalInputClass} ${fieldErrors.phone ? portalInputErrorClass : ""}`}
          />
          <FieldError message={fieldErrors.phone} />
        </div>

        <PasswordField
          id="portal-signup-password"
          label="Password"
          required
          autoComplete="new-password"
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
            setError(null);
            clearFieldError("password");
          }}
          placeholder="At least 8 characters"
          visible={showPassword}
          onToggleVisible={() => setShowPassword((visible) => !visible)}
          error={fieldErrors.password}
          hint="Use at least 8 characters and something unique to this account."
        />

        <PasswordField
          id="portal-signup-confirm"
          label="Confirm password"
          required
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(event) => {
            setConfirmPassword(event.target.value);
            setError(null);
            clearFieldError("confirmPassword");
          }}
          placeholder="Re-enter your password"
          visible={showConfirm}
          onToggleVisible={() => setShowConfirm((visible) => !visible)}
          error={fieldErrors.confirmPassword}
        />

        {error && (
          <FormAlert tone="error">{error}</FormAlert>
        )}

        <SubmitButton submitting={submitting} loadingLabel="Creating account...">
          Create my account
        </SubmitButton>
      </form>

      <p className="mt-5 text-[11.5px] leading-relaxed text-[#7b8681]">
        By creating an account you agree to our{" "}
        <Link
          href="/policies"
          className="font-semibold text-[#164e4a] underline-offset-2 hover:underline"
        >
          privacy and policies
        </Link>
        . We only use your details to manage your care and portal access.
      </p>

      <div className="mt-5 border-t border-[#ece7dc] pt-5">
        <p className="text-center text-[13px] text-[#62716c]">
          Already have a portal account?{" "}
          <Link
            href="/portal/login"
            className="font-semibold text-[#164e4a] transition-colors hover:text-[#123f35]"
          >
            Sign in
          </Link>
        </p>
      </div>
    </PortalAuthShell>
  );
}
