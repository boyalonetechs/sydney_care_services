"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FormEvent, useState } from "react";
import {
  ApiError,
  errorMessage,
  teamAcceptInvitation,
} from "@/lib/team";
import {
  FieldError,
  PasswordField,
  portalInputClass,
  portalInputErrorClass,
  portalLabelClass,
} from "@/components/portal/PortalField";
import PortalIcon from "@/components/portal/icons";

const TEAM_FIELD_PASSWORD_LABEL = "Create a password";

export default function AcceptInvitation() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState<{ email: string | null } | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting || !token) return;
    setError(null);
    const nextErrors: Record<string, string> = {};
    if (password.length < 8) {
      nextErrors.password = "Choose a password with at least 8 characters.";
    } else if (password.length > 128) {
      nextErrors.password = "Password must be 128 characters or fewer.";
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
      const result = await teamAcceptInvitation(token, password);
      setSuccess({ email: result.user.email });
      const params = new URLSearchParams({ accepted: "1" });
      if (result.user.email) params.set("email", result.user.email);
      window.location.replace(`/team/login?${params.toString()}`);
    } catch (caught: unknown) {
      if (caught instanceof ApiError && caught.fields.password) {
        setFieldErrors({ password: caught.fields.password });
      } else {
        setError(errorMessage(caught));
      }
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f4f5f2] px-4 py-10 sm:px-6">
      <div className="w-full max-w-[480px] overflow-hidden rounded-2xl border border-[#e1e5e1] bg-white shadow-[0_20px_60px_rgba(18,63,59,0.10)]">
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
                Accept invitation
              </p>
            </div>
          </div>
        </div>

        <div className="px-6 py-7 sm:px-8">
          {success ? (
            <div aria-live="polite">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#ecf5f1] text-[#0f5f55]">
                <PortalIcon name="check" className="h-5 w-5" />
              </span>
              <h1 className="mt-4 text-[21px] leading-tight font-semibold tracking-[-0.015em] text-[#13231e]">
                Your password is set
              </h1>
              <p className="mt-2 text-[13px] leading-relaxed text-[#62706a]">
                Opening the team sign in page so you can log in with your email
                and new password...
              </p>
              <Link
                href={`/team/login?accepted=1${success.email ? `&email=${encodeURIComponent(success.email)}` : ""}`}
                className="mt-4 inline-flex h-10 items-center justify-center rounded-lg bg-[#123f3b] px-4 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#0e322f]"
              >
                Continue to team sign in
              </Link>
            </div>
          ) : !token ? (
            <div role="alert">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#fdf1f0] text-[#a1281e]">
                <PortalIcon name="alert" className="h-5 w-5" />
              </span>
              <h1 className="mt-4 text-[21px] leading-tight font-semibold tracking-[-0.015em] text-[#13231e]">
                Invitation link unavailable
              </h1>
              <p className="mt-2 text-[13px] leading-relaxed text-[#62706a]">
                Open the invitation link from your email to set your password
                and join the team.
              </p>
              <p className="mt-3 rounded-lg border border-[#e5e9e6] bg-[#f7f9f7] px-3.5 py-3 text-[12px] leading-relaxed text-[#56645e]">
                Invitation links expire and can only be used once. Ask your
                administrator to resend your invitation if you still need
                access.
              </p>
            </div>
          ) : (
            <>
              <p className="text-[11px] font-semibold tracking-[0.08em] text-[#6b7872] uppercase">
                Team dashboard invitation
              </p>
              <h1 className="mt-2 text-[24px] leading-tight font-semibold tracking-[-0.02em] text-[#13231e]">
                Create your password
              </h1>
              <p className="mt-2.5 text-[13px] leading-relaxed text-[#62716c]">
                Set a password to protect your team account. You&apos;ll use
                your email address and this password to sign in to your team
                dashboard.
              </p>

              <form
                onSubmit={handleSubmit}
                className="mt-6 space-y-4"
                noValidate
              >
                <div>
                  <PasswordField
                    id="team-accept-password"
                    label={TEAM_FIELD_PASSWORD_LABEL}
                    required
                    autoFocus
                    autoComplete="new-password"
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
                    placeholder="At least 8 characters"
                    visible={showPassword}
                    onToggleVisible={() =>
                      setShowPassword((visible) => !visible)
                    }
                    error={fieldErrors.password}
                  />
                </div>

                <div>
                  <label
                    htmlFor="team-accept-confirm-password"
                    className={portalLabelClass}
                  >
                    Confirm password
                  </label>
                  <input
                    id="team-accept-confirm-password"
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="new-password"
                    maxLength={128}
                    value={confirmPassword}
                    onChange={(event) => {
                      setConfirmPassword(event.target.value);
                      setError(null);
                      if (fieldErrors.confirmPassword) {
                        setFieldErrors((current) => {
                          const next = { ...current };
                          delete next.confirmPassword;
                          return next;
                        });
                      }
                    }}
                    placeholder="Re-enter your password"
                    aria-invalid={
                      fieldErrors.confirmPassword ? true : undefined
                    }
                    className={`${portalInputClass} ${fieldErrors.confirmPassword ? portalInputErrorClass : ""}`}
                  />
                  <FieldError message={fieldErrors.confirmPassword} />
                </div>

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
                  {submitting
                    ? "Creating your password..."
                    : "Create password & continue"}
                </button>
              </form>

              <p className="mt-4 text-[11.5px] leading-relaxed text-[#7b8781]">
                This invitation link can only be used once. If you weren&apos;t
                expecting this invitation, you can close this page.
              </p>
            </>
          )}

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
