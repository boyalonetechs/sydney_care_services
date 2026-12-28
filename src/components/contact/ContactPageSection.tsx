"use client";

import { FormEvent, useState } from "react";
import {
  ApiError,
  errorMessage,
  submitPublicContact,
  type PublicContactResult,
} from "@/lib/api";

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1.5 text-[12px] leading-snug text-[#b42318]">{message}</p>
  );
}

export default function ContactPageSection() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState<PublicContactResult | null>(null);

  const clearFieldError = (field: string) => {
    if (!fieldErrors[field]) return;
    setFieldErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setFieldErrors({});
    setSubmitting(true);
    try {
      const result = await submitPublicContact({
        firstName,
        lastName,
        email,
        phone: phone.trim() || undefined,
        message,
      });
      setSuccess(result);
      setFirstName("");
      setLastName("");
      setEmail("");
      setPhone("");
      setMessage("");
    } catch (caught: unknown) {
      if (caught instanceof ApiError) setFieldErrors(caught.fields);
      setError(errorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="w-full bg-brand-cream">
      <section className="py-16 md:py-24">
        <div className="mx-auto max-w-[1240px] px-6 md:px-12">
          <div className="mx-auto mb-14 max-w-[660px] text-center">
            <div className="mb-3 flex items-center justify-center gap-3">
              <span className="h-[1.5px] w-7 bg-brand-gold" />
              <span className="text-[11.5px] font-semibold tracking-[0.08em] text-brand-dark uppercase">
                Contact us
              </span>
            </div>

            <h1 className="text-[38px] leading-[1.12] font-medium tracking-[-0.02em] text-brand-dark sm:text-[48px] lg:text-[52px]">
              Get in Touch with Us
            </h1>

            <p className="mx-auto mt-3.5 max-w-[490px] text-[14.5px] leading-[1.6] text-neutral-700 sm:text-[15px]">
              Whether you have questions, need support, or just want to share
              feedback, our team is here to listen.
            </p>
          </div>

          <div className="grid grid-cols-1 items-stretch gap-8 rounded-[28px] bg-white p-6 shadow-[0_14px_40px_rgba(30,82,69,0.04)] sm:p-10 lg:grid-cols-12 lg:gap-10">
            <div className="flex flex-col justify-between py-2 lg:col-span-5">
              <div>
                <h2 className="text-[28px] leading-[1.2] font-medium tracking-[-0.015em] text-neutral-950 sm:text-[32px]">
                  Our Team is highly dedicated to help you with your queries.
                </h2>

                <p className="mt-5 max-w-[410px] text-[14.5px] leading-[1.65] text-neutral-600">
                  We understand that every question comes from a place of
                  concern, love, and hope. That&apos;s why we respond not just
                  with answers, but with empathy, clarity, and genuine care.
                </p>
              </div>

              <div className="mt-12 pt-4">
                <blockquote className="max-w-[390px] text-[15px] leading-[1.55] font-normal text-neutral-900">
                  &ldquo;Exceptional, compassionate care that gave our family
                  peace of mind. Highly recommend their professional
                  team!&rdquo;
                </blockquote>

                <div className="mt-5 flex items-center gap-3.5">
                  <img
                    src="https://ik.imagekit.io/tabletalk/syndeycare/home/avatar3.png"
                    alt="Dr. Olivia Bennett"
                    className="h-11 w-11 rounded-full object-cover object-top"
                  />
                  <div>
                    <p className="text-[14px] font-medium text-neutral-950">
                      Dr. Olivia Bennett
                    </p>
                    <p className="text-[11.5px] text-neutral-500">
                      Senior Clinical Care Specialist, RN
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-[22px] bg-[#FAF9F5] p-6 sm:p-8 lg:col-span-7">
              {success ? (
                <div
                  role="status"
                  className="flex h-full flex-col items-center justify-center py-10 text-center"
                >
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-dark text-white">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="h-7 w-7"
                      aria-hidden="true"
                    >
                      <path d="m5 12.5 4.5 4.5L19 7.5" />
                    </svg>
                  </span>
                  <h2 className="mt-5 text-[26px] leading-tight font-semibold text-neutral-950 sm:text-[30px]">
                    Message sent
                  </h2>
                  <p className="mt-3 max-w-[360px] text-[14px] leading-relaxed text-neutral-600">
                    {success.message}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSuccess(null)}
                    className="mt-7 cursor-pointer rounded-md bg-brand-dark px-6 py-3 text-[13.5px] font-medium text-white transition-colors hover:bg-brand-darkHover"
                  >
                    Send another message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="contactFirstName"
                        className="block text-[13px] font-medium text-neutral-900"
                      >
                        First Name
                      </label>
                      <input
                        id="contactFirstName"
                        type="text"
                        required
                        value={firstName}
                        onChange={(e) => {
                          setFirstName(e.target.value);
                          clearFieldError("first_name");
                        }}
                        placeholder="First name"
                        className="mt-2 w-full rounded-lg border border-neutral-200 bg-white px-3.5 py-2.5 text-[13.5px] text-neutral-800 placeholder:text-neutral-400 focus:border-brand-dark focus:outline-none"
                      />
                      <FieldError message={fieldErrors.first_name} />
                    </div>

                    <div>
                      <label
                        htmlFor="contactLastName"
                        className="block text-[13px] font-medium text-neutral-900"
                      >
                        Last Name
                      </label>
                      <input
                        id="contactLastName"
                        type="text"
                        required
                        value={lastName}
                        onChange={(e) => {
                          setLastName(e.target.value);
                          clearFieldError("last_name");
                        }}
                        placeholder="Last name"
                        className="mt-2 w-full rounded-lg border border-neutral-200 bg-white px-3.5 py-2.5 text-[13.5px] text-neutral-800 placeholder:text-neutral-400 focus:border-brand-dark focus:outline-none"
                      />
                      <FieldError message={fieldErrors.last_name} />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="contactEmail"
                      className="block text-[13px] font-medium text-neutral-900"
                    >
                      Email
                    </label>
                    <input
                      id="contactEmail"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        clearFieldError("email");
                      }}
                      placeholder="Enter your email"
                      className="mt-2 w-full rounded-lg border border-neutral-200 bg-white px-3.5 py-2.5 text-[13.5px] text-neutral-800 placeholder:text-neutral-400 focus:border-brand-dark focus:outline-none"
                    />
                    <FieldError message={fieldErrors.email} />
                  </div>

                  <div>
                    <label
                      htmlFor="contactPhone"
                      className="block text-[13px] font-medium text-neutral-900"
                    >
                      Phone Number (with country code)
                    </label>
                    <input
                      id="contactPhone"
                      type="tel"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        clearFieldError("phone");
                      }}
                      placeholder="+61 4XX XXX XXX"
                      className="mt-2 w-full rounded-lg border border-neutral-200 bg-white px-3.5 py-2.5 text-[13.5px] text-neutral-800 placeholder:text-neutral-400 focus:border-brand-dark focus:outline-none"
                    />
                    <FieldError message={fieldErrors.phone} />
                  </div>

                  <div>
                    <label
                      htmlFor="contactMessage"
                      className="block text-[13px] font-medium text-neutral-900"
                    >
                      Your Message
                    </label>
                    <textarea
                      id="contactMessage"
                      rows={4}
                      required
                      value={message}
                      onChange={(e) => {
                        setMessage(e.target.value);
                        clearFieldError("message");
                      }}
                      placeholder="Provide any details regarding your query...."
                      className="mt-2 w-full resize-none rounded-lg border border-neutral-200 bg-white px-3.5 py-2.5 text-[13.5px] text-neutral-800 placeholder:text-neutral-400 focus:border-brand-dark focus:outline-none"
                    />
                    <FieldError message={fieldErrors.message} />
                  </div>

                  {error && (
                    <p
                      role="alert"
                      className="rounded-[8px] border border-[#fecdca] bg-[#fef3f2] px-3.5 py-2.5 text-[12.5px] leading-snug text-[#b42318]"
                    >
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full cursor-pointer rounded-md bg-brand-dark py-3 text-[13.5px] font-medium text-white transition-colors hover:bg-brand-darkHover disabled:cursor-default disabled:opacity-60"
                  >
                    {submitting ? "Sending..." : "Send Message"}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
