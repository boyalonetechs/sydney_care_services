"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import {
  errorMessage,
  getCurrentUser,
  loginRequest,
} from "@/lib/api";
import Icon from "./icons";

const inputClass =
  "mt-1.5 block h-11 w-full rounded-[8px] border border-admin-border-strong bg-white px-3 text-[13px] text-admin-ink placeholder:text-admin-faint transition-colors focus:border-brand-dark focus:ring-2 focus:ring-brand-dark/10 focus:outline-none lg:h-10 lg:text-[12.5px]";
const labelClass =
  "block text-[12px] font-medium text-admin-secondary lg:text-[11.5px]";

export default function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getCurrentUser()
      .then(() => {
        if (!cancelled) {
          router.replace("/admin");
          router.refresh();
        }
      })
      .catch(() => {
        // Not signed in yet — stay on the login form.
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setError(null);
    if (!email.trim() || !password) {
      setError("Enter your email and password to sign in.");
      return;
    }
    setSubmitting(true);
    try {
      await loginRequest(email.trim(), password);
      router.replace("/admin");
      router.refresh();
    } catch (caught: unknown) {
      setError(errorMessage(caught));
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-admin-bg px-4 py-10 text-admin-secondary sm:px-6">
      <div className="grid w-full max-w-[920px] overflow-hidden rounded-[16px] border border-admin-border bg-white shadow-[0_24px_64px_rgba(16,24,40,0.1)] lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <aside className="relative hidden flex-col justify-between overflow-hidden bg-[#0e2f2c] p-8 text-white lg:flex">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[9px] bg-white/10 ring-1 ring-white/15">
                <svg
                  viewBox="0 0 44 48"
                  className="h-[22px] w-[22px]"
                  fill="none"
                  aria-hidden="true"
                >
                  <circle cx="15" cy="11" r="4.5" fill="#f4f1ea" />
                  <path
                    d="M5 17C8 24 14 27 22 25C25 24 28 21 30 18C27 25 20 29 13 28C8 27 5 22 5 17Z"
                    fill="#f4f1ea"
                  />
                  <path
                    d="M32 14C26 21 20 31 18 44H24C25 33 29 23 35 16L32 14Z"
                    fill="#b89f5d"
                  />
                </svg>
              </span>
              <div>
                <p className="text-[17px] leading-none font-semibold tracking-[-0.01em]">
                  Sydney Care
                </p>
                <p className="mt-1.5 text-[10px] font-medium tracking-[0.14em] text-white/45 uppercase">
                  Operations hub
                </p>
              </div>
            </div>

            <h1 className="mt-12 text-[30px] leading-[1.15] font-semibold tracking-[-0.02em]">
              Coordinate care with clarity and calm.
            </h1>
            <p className="mt-4 max-w-[300px] text-[13.5px] leading-relaxed text-white/65">
              Review referrals, confirm visits and keep clients, carers and
              referrers informed from one shared workspace.
            </p>
          </div>

          <div className="rounded-[10px] border border-white/10 bg-white/[0.04] p-4">
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#6ee7b7]" />
              <p className="text-[11.5px] font-medium text-white/85">
                Secure staff access
              </p>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-white/45">
              Sessions are encrypted, time-limited and required for every
              operations request.
            </p>
          </div>
        </aside>

        <div className="p-6 sm:p-10">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[10.5px] font-semibold tracking-[0.08em] text-admin-muted uppercase">
                Staff access
              </p>
              <h2 className="mt-1.5 text-[24px] leading-tight font-semibold tracking-[-0.015em] text-admin-ink">
                Sign in to your workspace
              </h2>
              <p className="mt-2 text-[12.5px] leading-relaxed text-admin-muted">
                Use your Sydney Care staff email and password to continue.
              </p>
            </div>
            <Link
              href="/"
              className="hidden shrink-0 items-center gap-1 text-[11.5px] font-semibold text-brand-dark transition-colors hover:text-brand-darkHover sm:inline-flex"
            >
              Public site
              <Icon name="arrowUpRight" className="h-3.5 w-3.5" />
            </Link>
          </div>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <div>
              <label htmlFor="login-email" className={labelClass}>
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoFocus
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@sydneycare.com.au"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="login-password" className={labelClass}>
                Password
              </label>
              <input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                className={inputClass}
              />
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-[8px] border border-[#fecdca] bg-[#fef3f2] px-3 py-2.5 text-[12px] leading-snug text-[#b42318]"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[8px] bg-brand-dark px-4 text-[13px] font-semibold text-white transition-colors hover:bg-brand-darkHover disabled:cursor-default disabled:opacity-60"
            >
              {submitting ? "Signing in..." : "Sign in"}
              <Icon
                name="arrowRight"
                className="h-4 w-4"
              />
            </button>
          </form>

          <p className="mt-6 border-t border-admin-divider pt-4 text-[11px] leading-relaxed text-admin-muted">
            Trouble signing in? Contact the Sydney Care operations
            administrator to reset your staff access.
          </p>
        </div>
      </div>
    </div>
  );
}
