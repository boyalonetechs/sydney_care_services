"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import {
  ApiError,
  errorMessage,
  portalGetMe,
  portalLogin,
} from "@/lib/portal";
import PortalAuthShell from "./PortalAuthShell";
import {
  FieldError,
  FormAlert,
  PasswordField,
  SubmitButton,
  portalInputClass,
  portalInputErrorClass,
  portalLabelClass,
} from "./PortalField";
import PortalIcon from "./icons";

function safeNextPath(value: string | null) {
  if (value && value.startsWith("/portal") && !value.startsWith("//")) {
    return value;
  }
  return "/portal";
}

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = safeNextPath(searchParams.get("next"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    portalGetMe()
      .then(() => {
        if (!cancelled) {
          router.replace(nextPath);
          router.refresh();
        }
      })
      .catch(() => {
        // No active portal session yet — stay on the sign-in form.
      });
    return () => {
      cancelled = true;
    };
  }, [nextPath, router]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setError(null);
    setNeedsVerification(false);
    const nextErrors: Record<string, string> = {};
    if (!email.trim()) nextErrors.email = "Enter your email address.";
    if (!password) nextErrors.password = "Enter your password.";
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      await portalLogin(email.trim(), password);
      router.replace(nextPath);
      router.refresh();
    } catch (caught: unknown) {
      if (caught instanceof ApiError) {
        setError(caught.message);
        setNeedsVerification(caught.status === 403);
      } else {
        setError(errorMessage(caught));
      }
      setSubmitting(false);
    }
  };

  return (
    <PortalAuthShell>
      <p className="text-[11px] font-semibold tracking-[0.08em] text-[#6b7872] uppercase">
        Client &amp; family portal
      </p>
      <h1 className="mt-2 text-[27px] leading-tight font-semibold tracking-[-0.02em] text-[#13231e]">
        Welcome back
      </h1>
      <p className="mt-3 text-[13.5px] leading-relaxed text-[#62716c]">
        Sign in to see your upcoming visits, manage change requests and keep
        your contact details up to date.
      </p>

      <form onSubmit={handleSubmit} className="mt-7 space-y-4">
        <div>
          <label htmlFor="portal-login-email" className={portalLabelClass}>
            Email address
          </label>
          <input
            id="portal-login-email"
            type="email"
            required
            autoFocus
            autoComplete="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setError(null);
              if (fieldErrors.email) {
                setFieldErrors((current) => {
                  const next = { ...current };
                  delete next.email;
                  return next;
                });
              }
            }}
            placeholder="you@example.com"
            aria-invalid={fieldErrors.email ? true : undefined}
            className={`${portalInputClass} ${fieldErrors.email ? portalInputErrorClass : ""}`}
          />
          <FieldError message={fieldErrors.email} />
        </div>

        <PasswordField
          id="portal-login-password"
          label="Password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
            setError(null);
            if (fieldErrors.password) {
              setFieldErrors((current) => {
                const next = { ...current };
                delete next.password;
                return next;
              });
            }
          }}
          placeholder="Enter your password"
          visible={showPassword}
          onToggleVisible={() => setShowPassword((visible) => !visible)}
          error={fieldErrors.password}
          labelAction={
            <Link
              href="/portal/forgot-password"
              className="text-[11.5px] font-semibold text-[#164e4a] transition-colors hover:text-[#123f35]"
            >
              Forgot password?
            </Link>
          }
        />

        {error && (
          <FormAlert tone="error">
            <p>{error}</p>
            {needsVerification && (
              <p className="mt-1.5">
                <Link
                  href={`/portal/verify${email.trim() ? `?email=${encodeURIComponent(email.trim())}` : ""}`}
                  className="font-semibold underline underline-offset-2 hover:opacity-80"
                >
                  Resend the verification email
                </Link>
              </p>
            )}
          </FormAlert>
        )}

        <SubmitButton submitting={submitting} loadingLabel="Signing in...">
          Sign in to your portal
        </SubmitButton>
      </form>

      <div className="mt-7 border-t border-[#ece7dc] pt-5">
        <p className="text-center text-[13px] text-[#62716c]">
          New to Sydney Care?{" "}
          <Link
            href="/portal/signup"
            className="font-semibold text-[#164e4a] transition-colors hover:text-[#123f35]"
          >
            Create an account
          </Link>
        </p>
      </div>

      <p className="mt-5 flex items-start gap-2 rounded-[10px] bg-[#f4f7f5] px-3.5 py-3 text-[11.5px] leading-relaxed text-[#5f7069]">
        <PortalIcon name="shield" className="mt-0.5 h-4 w-4 shrink-0 text-[#44736b]" />
        Your account is verified by email before any care details can be
        viewed. Session access expires automatically for your privacy.
      </p>
    </PortalAuthShell>
  );
}
