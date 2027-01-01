"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { ApiError, errorMessage, teamGetMe, teamLogin } from "@/lib/team";
import {
  FieldError,
  PasswordField,
  portalInputClass,
  portalInputErrorClass,
  portalLabelClass,
} from "@/components/portal/PortalField";
import PortalIcon from "@/components/portal/icons";

export default function TeamLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const accepted = searchParams.get("accepted") === "1";
  const prefilledEmail = searchParams.get("email")?.trim() ?? "";
  const [email, setEmail] = useState(prefilledEmail);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    teamGetMe()
      .then(() => {
        if (!cancelled) {
          router.replace("/team/dashboard");
          router.refresh();
        }
      })
      .catch(() => {
        // No active team session yet — stay on the sign-in form.
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setError(null);
    const nextErrors: Record<string, string> = {};
    if (!email.trim()) nextErrors.email = "Enter your email address.";
    if (!password) nextErrors.password = "Enter your password.";
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      await teamLogin(email.trim(), password);
      router.replace("/team/dashboard");
      router.refresh();
    } catch (caught: unknown) {
      if (caught instanceof ApiError) {
        if (caught.fields.email || caught.fields.password) {
          setFieldErrors(caught.fields);
        }
        setError(caught.message);
      } else {
        setError(errorMessage(caught));
      }
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f4f5f2] px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      <div className="w-full max-w-[460px] overflow-hidden rounded-2xl border border-[#e1e5e1] bg-white shadow-[0_20px_60px_rgba(18,63,59,0.10)]">
        <div className="border-b border-[#e8ece8] bg-[#123f3b] px-6 py-5 text-white">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10">
              <PortalIcon name="users" className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[15px] font-semibold tracking-[-0.01em]">
                Sydney Care Team
              </p>
              <p className="mt-0.5 text-[10px] font-semibold tracking-[0.12em] text-white/55 uppercase">
                Team dashboard
              </p>
            </div>
          </div>
        </div>

        <div className="px-6 py-7 sm:px-8">
          <p className="text-[11px] font-semibold tracking-[0.08em] text-[#6b7872] uppercase">
            Team member sign in
          </p>
          <h1 className="mt-2 text-[26px] leading-tight font-semibold tracking-[-0.02em] text-[#13231e]">
            Welcome back
          </h1>
          <p className="mt-2.5 text-[13px] leading-relaxed text-[#62716c]">
            Sign in with the email address you were invited with and the
            password you created to review your assigned visits.
          </p>

          {accepted && !error && (
            <p
              role="status"
              className="mt-4 rounded-lg border border-[#cfe4dc] bg-[#ecf5f1] px-3.5 py-2.5 text-[12px] leading-relaxed text-[#0f5f55]"
            >
              Your password has been created. Sign in to open your team
              dashboard.
            </p>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            <div>
              <label htmlFor="team-login-email" className={portalLabelClass}>
                Email address
              </label>
              <input
                id="team-login-email"
                type="email"
                required
                autoFocus={!prefilledEmail}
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
              id="team-login-password"
              label="Password"
              required
              autoFocus={Boolean(prefilledEmail)}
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
            />

            {error && (
              <p
                role="alert"
                className="rounded-lg border border-[#f3d4d0] bg-[#fdf1f0] px-3.5 py-2.5 text-[12px] leading-relaxed text-[#912018]"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-10 w-full cursor-pointer items-center justify-center rounded-lg bg-[#123f3b] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#0e322f] disabled:cursor-default disabled:opacity-60"
            >
              {submitting ? "Signing in..." : "Sign in to team dashboard"}
            </button>
          </form>

          <p className="mt-6 rounded-lg border border-[#e5e9e6] bg-[#f7f9f7] px-3.5 py-3 text-[11.5px] leading-relaxed text-[#56645e]">
            New team members: open the invitation link from your invitation
            email to create your password first.
          </p>

          <div className="mt-6 border-t border-[#edf0ed] pt-4">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#56645e] transition-colors hover:text-[#14544c]"
            >
              <PortalIcon name="arrowLeft" className="h-3.5 w-3.5" />
              Back to Sydney Care Services
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
