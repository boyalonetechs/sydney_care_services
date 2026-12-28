"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { BLOG_POSTS } from "@/data/blog";
import { ApiError, errorMessage, subscribeNewsletter } from "@/lib/api";

export default function BlogArchivePage() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubscribe = async (e: FormEvent<HTMLFormElement>) => {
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
    <main className="w-full bg-brand-cream py-16 md:py-24">
      <div className="mx-auto max-w-[1240px] px-6 md:px-12">
        <div className="mx-auto mb-14 max-w-[680px] text-center">
          <div className="mb-4 flex items-center justify-center gap-3">
            <span className="h-[1.5px] w-7 bg-brand-gold" />
            <span className="text-[11.5px] font-semibold tracking-[0.08em] text-brand-dark uppercase">
              Blogs
            </span>
          </div>

          <h1 className="text-[38px] leading-[1.12] font-medium tracking-[-0.02em] text-brand-dark sm:text-[48px] lg:text-[52px]">
            Insights, Guidance &amp;
            <br />
            Stories That Matter
          </h1>

          <p className="mx-auto mt-4 max-w-[540px] text-[14.5px] leading-[1.6] text-neutral-700 sm:text-[15.5px]">
            Explore expert advice, inspiring stories, and the latest updates on
            senior care, wellness, and meaningful living.
          </p>

          <form
            onSubmit={handleSubscribe}
            className="mx-auto mt-7 flex max-w-[420px] items-stretch overflow-hidden rounded-lg bg-white shadow-[0_6px_20px_rgba(30,82,69,0.04)]"
          >
            <div className="flex flex-1 items-center gap-2.5 px-4 py-3 text-neutral-600">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4 shrink-0 text-neutral-700"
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
              aria-label="Subscribe to newsletter"
              disabled={submitting}
              className="flex w-12 shrink-0 cursor-pointer items-center justify-center rounded-l-lg bg-[#A8C3B2] text-white transition-opacity hover:opacity-90 disabled:cursor-default disabled:opacity-60"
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
              className="mx-auto mt-2.5 max-w-[420px] text-[12px] leading-snug text-[#b42318]"
            >
              {error}
            </p>
          )}
          {success && (
            <p
              role="status"
              className="mx-auto mt-2.5 max-w-[420px] text-[12px] leading-snug text-brand-dark"
            >
              {success}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-7 md:grid-cols-2 lg:grid-cols-3">
          {BLOG_POSTS.map((article) => (
            <Link
              key={article.slug}
              href={`/blog/${article.slug}`}
              className="group flex flex-col overflow-hidden rounded-[22px] bg-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgba(30,82,69,0.06)]"
            >
              <div className="overflow-hidden bg-stone-200">
                <img
                  src={article.image}
                  alt={article.alt}
                  className="aspect-[4/2.7] w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>

              <div className="flex flex-1 flex-col p-6">
                <div className="mb-3 flex items-center gap-2 text-[12px] font-medium text-neutral-800">
                  <svg
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-3.5 w-3.5 text-brand-dark"
                  >
                    <rect x="3" y="4" width="14" height="13" rx="2" />
                    <path d="M3 8h14" />
                    <path d="M7 2.5v3" />
                    <path d="M13 2.5v3" />
                  </svg>
                  <span>{article.date}</span>
                </div>

                <p className="mb-2 text-[11.5px] font-medium tracking-[0.01em] text-brand-dark">
                  {article.category}
                </p>

                <h2 className="text-[19px] leading-[1.35] font-medium tracking-[-0.01em] text-neutral-950 transition-colors group-hover:text-brand-dark">
                  {article.title}
                </h2>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
