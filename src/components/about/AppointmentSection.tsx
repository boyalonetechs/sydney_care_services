"use client";

import { FormEvent, useState } from "react";
import { SERVICES } from "@/data/services";
import {
  ApiError,
  errorMessage,
  submitPublicReferral,
  type PublicReferralResult,
} from "@/lib/api";

interface AppointmentSectionProps {
  defaultService?: string;
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1.5 text-[12px] leading-snug text-[#7a1a12]">{message}</p>
  );
}

export default function AppointmentSection({
  defaultService = "",
}: AppointmentSectionProps) {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [service, setService] = useState(defaultService);
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState<PublicReferralResult | null>(null);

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
      const result = await submitPublicReferral({
        firstName,
        lastName,
        email,
        phone,
        service,
        source: "appointment_request",
      });
      setSuccess(result);
      setFirstName("");
      setLastName("");
      setPhone("");
      setService(defaultService);
      setEmail("");
    } catch (caught: unknown) {
      if (caught instanceof ApiError) setFieldErrors(caught.fields);
      setError(errorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="relative flex min-h-[560px] w-full items-center overflow-hidden bg-neutral-900 py-16 md:min-h-[640px] md:py-20">
      <img
        src="https://ik.imagekit.io/tabletalk/syndeycare/about/appointment.jpg"
        alt="Older man seated outdoors on a park bench in calm natural light"
        className="absolute inset-0 h-full w-full object-cover object-left"
      />

      <div className="absolute inset-0 bg-black/35" />

      <div className="relative z-10 mx-auto w-full max-w-[1240px] px-6 md:px-12">
        <div className="flex justify-center lg:justify-end">
          <div className="w-full max-w-[540px] rounded-[28px] bg-[#B4CCB9] px-7 py-10 shadow-xl sm:px-12 sm:py-12">
            {success ? (
              <div role="status" className="py-4 text-center">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-dark text-white">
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
                <h2 className="mt-5 text-[28px] leading-[1.2] font-normal tracking-[-0.015em] text-brand-dark sm:text-[32px]">
                  Request received
                </h2>
                <p className="mx-auto mt-3 max-w-[380px] text-[14px] leading-[1.6] text-neutral-800">
                  {success.message}
                </p>
                <p className="mx-auto mt-5 inline-block rounded-[8px] border border-brand-dark/20 bg-white/60 px-4 py-2.5 text-[13.5px] text-brand-dark">
                  Reference:{" "}
                  <span className="font-semibold">{success.reference}</span>
                </p>
                <div className="mt-7">
                  <button
                    type="button"
                    onClick={() => setSuccess(null)}
                    className="w-full cursor-pointer rounded-md bg-brand-dark py-3.5 text-[14px] font-medium text-white transition-colors hover:bg-brand-darkHover"
                  >
                    Book another appointment
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="mb-8 text-center">
                  <h2 className="text-[28px] leading-[1.2] font-normal tracking-[-0.015em] text-brand-dark sm:text-[32px]">
                    Ready to Learn More?
                  </h2>
                  <p className="mx-auto mt-2.5 max-w-[400px] text-[13.5px] leading-[1.55] text-neutral-700">
                    Submit the form below and let us help you or your loved one
                    take the next step toward
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-8">
                    <div>
                      <label
                        htmlFor="firstName"
                        className="block text-[14.5px] font-medium text-brand-dark"
                      >
                        First Name
                      </label>
                      <input
                        id="firstName"
                        type="text"
                        required
                        value={firstName}
                        onChange={(e) => {
                          setFirstName(e.target.value);
                          clearFieldError("first_name");
                        }}
                        placeholder="First name"
                        className="mt-2 w-full border-b border-neutral-600/70 bg-transparent pb-2 text-[14px] text-neutral-800 placeholder:text-neutral-600/80 focus:border-brand-dark focus:outline-none"
                      />
                      <FieldError message={fieldErrors.first_name} />
                    </div>

                    <div>
                      <label
                        htmlFor="lastName"
                        className="block text-[14.5px] font-medium text-brand-dark"
                      >
                        Last Name
                      </label>
                      <input
                        id="lastName"
                        type="text"
                        required
                        value={lastName}
                        onChange={(e) => {
                          setLastName(e.target.value);
                          clearFieldError("last_name");
                        }}
                        placeholder="Last name"
                        className="mt-2 w-full border-b border-neutral-600/70 bg-transparent pb-2 text-[14px] text-neutral-800 placeholder:text-neutral-600/80 focus:border-brand-dark focus:outline-none"
                      />
                      <FieldError message={fieldErrors.last_name} />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-8">
                    <div>
                      <label
                        htmlFor="phone"
                        className="block text-[14.5px] font-medium text-brand-dark"
                      >
                        Phone
                      </label>
                      <input
                        id="phone"
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => {
                          setPhone(e.target.value);
                          clearFieldError("phone");
                        }}
                        placeholder="+61 4XX XXX XXX"
                        className="mt-2 w-full border-b border-neutral-600/70 bg-transparent pb-2 text-[14px] text-neutral-800 placeholder:text-neutral-600/80 focus:border-brand-dark focus:outline-none"
                      />
                      <FieldError message={fieldErrors.phone} />
                    </div>

                    <div>
                      <label
                        htmlFor="service"
                        className="block text-[14.5px] font-medium text-brand-dark"
                      >
                        Choose service
                      </label>
                      <div className="relative mt-2">
                        <select
                          id="service"
                          required
                          value={service}
                          onChange={(e) => {
                            setService(e.target.value);
                            clearFieldError("service");
                          }}
                          className="w-full appearance-none border-b border-neutral-600/70 bg-transparent pr-7 pb-2 text-[14px] text-neutral-700 focus:border-brand-dark focus:outline-none"
                        >
                          <option value="" disabled>
                            Choose Service
                          </option>
                          {SERVICES.map((option) => (
                            <option key={option.slug} value={option.title}>
                              {option.title}
                            </option>
                          ))}
                        </select>
                        <svg
                          viewBox="0 0 20 20"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="pointer-events-none absolute right-1 bottom-2.5 h-4 w-4 text-neutral-700"
                        >
                          <path d="M5 8l5 5 5-5" />
                        </svg>
                      </div>
                      <FieldError message={fieldErrors.service} />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="email"
                      className="block text-[14.5px] font-medium text-brand-dark"
                    >
                      Email
                    </label>
                    <input
                      id="email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        clearFieldError("email");
                      }}
                      placeholder="you@example.com"
                      className="mt-2 w-full border-b border-neutral-600/70 bg-transparent pb-2 text-[14px] text-neutral-800 placeholder:text-neutral-600/80 focus:border-brand-dark focus:outline-none"
                    />
                    <FieldError message={fieldErrors.email} />
                  </div>

                  {error && (
                    <p
                      role="alert"
                      className="rounded-[8px] border border-[#e6b5ae] bg-[#fef3f2] px-3.5 py-2.5 text-[12.5px] leading-snug text-[#8a2a20]"
                    >
                      {error}
                    </p>
                  )}

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full cursor-pointer rounded-md bg-brand-dark py-3.5 text-[14px] font-medium text-white transition-colors hover:bg-brand-darkHover disabled:cursor-default disabled:opacity-60"
                    >
                      {submitting
                        ? "Sending request..."
                        : "Book An Appointment"}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
