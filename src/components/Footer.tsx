"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { ApiError, errorMessage, subscribeNewsletter } from "@/lib/api";

const NAV_LINKS = [
  { label: "Home", href: "/" },
  { label: "About Us", href: "/about" },
  { label: "Services", href: "/services" },
  { label: "Referrals", href: "/referrals" },
  { label: "Teams", href: "/team" },
  { label: "Blog", href: "/blog" },
  { label: "Contact Us", href: "/contact" },
  { label: "Client Portal", href: "/portal" },
];

const LEGAL_LINKS = [
  { label: "Clients rights", href: "/rights-and-safety" },
  { label: "Complaints & feedback", href: "/complaints" },
  { label: "Terms & Conditions", href: "/terms" },
  { label: "Policies & documents", href: "/policies" },
];

export default function Footer() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    const value = email.trim();
    if (!value) {
      setSuccess(null);
      setError("Enter your email address to subscribe.");
      return;
    }
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      const result = await subscribeNewsletter(value);
      setSuccess(result.message || "You're subscribed. Thanks for staying in touch.");
      setEmail("");
    } catch (caught: unknown) {
      setError(
        caught instanceof ApiError && caught.fields.email
          ? caught.fields.email
          : errorMessage(caught),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="w-full bg-brand-dark py-16 text-white md:py-20">
      <div className="mx-auto max-w-[1240px] px-6 md:px-12">
        <div className="grid grid-cols-1 gap-12 sm:grid-cols-2 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-4">
            <Link
              href="/"
              className="mb-6 inline-flex items-center gap-2.5 bg-white px-3.5 py-2.5 select-none"
            >
              <svg viewBox="0 0 44 48" className="h-9 w-8 shrink-0" fill="none">
                <circle cx="15" cy="11" r="4.5" fill="#1E5245" />
                <path
                  d="M5 17C8 24 14 27 22 25C25 24 28 21 30 18C27 25 20 29 13 28C8 27 5 22 5 17Z"
                  fill="#1E5245"
                />
                <path
                  d="M32 14C26 21 20 31 18 44H24C25 33 29 23 35 16L32 14Z"
                  fill="#9DBBAE"
                />
              </svg>
              <div className="flex flex-col leading-none">
                <span className="font-serif text-[25px] font-normal tracking-tight text-brand-dark">
                  SIC
                </span>
                <span className="mt-0.5 text-[8.5px] leading-[1.2] tracking-[0.14em] text-brand-muted uppercase">
                  Sydney Care
                  <br />
                  Services
                </span>
              </div>
            </Link>

            <p className="mb-6 max-w-[300px] text-[13.5px] leading-[1.6] text-white/85">
              Personalised care and community support, delivered with dignity,
              warmth and respect.
            </p>

            <p className="mb-4 text-[13.5px] font-medium text-white">
              Follow Our Socials Below
            </p>

            <div className="flex items-center gap-3.5">
              <a
                href="https://facebook.com"
                target="_blank"
                rel="noreferrer"
                aria-label="Facebook"
                className="flex h-11 w-11 items-center justify-center rounded-lg bg-brand-cream text-brand-dark transition-opacity hover:opacity-90"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-4 w-4"
                >
                  <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
                </svg>
              </a>

              <a
                href="https://instagram.com"
                target="_blank"
                rel="noreferrer"
                aria-label="Instagram"
                className="flex h-11 w-11 items-center justify-center rounded-lg bg-brand-cream text-brand-dark transition-opacity hover:opacity-90"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-4 w-4"
                >
                  <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                </svg>
              </a>

              <a
                href="https://youtube.com"
                target="_blank"
                rel="noreferrer"
                aria-label="YouTube"
                className="flex h-11 w-11 items-center justify-center rounded-lg bg-brand-cream text-brand-dark transition-opacity hover:opacity-90"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-4 w-4"
                >
                  <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
                  <path d="m10 15 5-3-5-3z" />
                </svg>
              </a>
            </div>
          </div>

          <div className="lg:col-span-2">
            <h3 className="mb-5 text-[19px] font-normal tracking-[-0.01em] text-white">
              Navigation
            </h3>
            <ul className="space-y-3.5 text-[13.5px] text-white/85">
              {NAV_LINKS.map((item) => (
                <li key={item.label}>
                  <Link
                    href={item.href}
                    className="transition-colors hover:text-white"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-2">
            <h3 className="mb-5 text-[19px] font-normal tracking-[-0.01em] text-white">
              Legal
            </h3>
            <ul className="space-y-3.5 text-[13.5px] text-white/85">
              {LEGAL_LINKS.map((item) => (
                <li key={item.label}>
                  <Link
                    href={item.href}
                    className="transition-colors hover:text-white"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-4">
            <h3 className="mb-5 text-[19px] font-normal tracking-[-0.01em] text-white">
              Stay Updated
            </h3>

            <form
              onSubmit={handleSubmit}
              className="flex max-w-[340px] items-stretch overflow-hidden rounded-lg bg-white"
            >
              <div className="flex flex-1 items-center gap-2.5 px-3.5 py-2.5 text-neutral-500">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-4 w-4 shrink-0 text-neutral-600"
                >
                  <rect width="20" height="16" x="2" y="4" rx="2" />
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>

                <input
                  type="email"
                  required
                  aria-label="Email address"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Enter Your Email"
                  className="w-full bg-transparent text-[13.5px] text-neutral-800 placeholder:text-neutral-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                aria-label="Subscribe"
                disabled={submitting}
                className="flex w-11 shrink-0 cursor-pointer items-center justify-center rounded-l-lg bg-[#A8C3B2] text-white transition-opacity hover:opacity-90 disabled:cursor-default disabled:opacity-60"
              >
                {submitting ? (
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                ) : (
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4"
                  >
                    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                  </svg>
                )}
              </button>
            </form>

            {error && (
              <p
                role="alert"
                className="mt-2.5 max-w-[340px] text-[12px] leading-snug text-[#fecdca]"
              >
                {error}
              </p>
            )}
            {success && (
              <p
                role="status"
                className="mt-2.5 max-w-[340px] text-[12px] leading-snug text-[#b7e4c7]"
              >
                {success}
              </p>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
