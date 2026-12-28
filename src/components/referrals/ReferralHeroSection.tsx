"use client";

import { ChangeEvent, FormEvent, useState } from "react";
import {
  ApiError,
  errorMessage,
  submitPublicReferral,
  type PublicReferralResult,
} from "@/lib/api";

const INITIAL_FORM = {
  firstName: "",
  lastName: "",
  email: "",
  relationship: "",
  phone: "",
  overview: "",
};

const inputClass =
  "mt-5 block w-full rounded-[10px] border border-[#a8c3ae] bg-white px-[15px] py-[15px] text-[16px] leading-5 font-medium text-black placeholder:text-black/50 focus:border-brand-dark focus:outline-none sm:text-[18px]";

const labelClass =
  "block text-[18px] leading-7 font-normal text-black sm:text-[22px]";

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1.5 text-[13px] leading-snug text-[#b42318] sm:text-[15px]">
      {message}
    </p>
  );
}

export default function ReferralHeroSection() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState<PublicReferralResult | null>(null);

  const handleChange =
    (field: keyof typeof INITIAL_FORM) =>
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setForm((current) => ({
        ...current,
        [field]: event.target.value,
      }));
      if (fieldErrors[field]) {
        setFieldErrors((current) => {
          const next = { ...current };
          delete next[field];
          return next;
        });
      }
    };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setError(null);
    setFieldErrors({});
    setSubmitting(true);
    try {
      const result = await submitPublicReferral({
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email,
        phone: form.phone,
        relationship: form.relationship,
        overview: form.overview,
      });
      setSuccess(result);
      setForm(INITIAL_FORM);
    } catch (caught: unknown) {
      if (caught instanceof ApiError) setFieldErrors(caught.fields);
      setError(errorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="w-full bg-brand-cream pt-14 pb-16 sm:pt-16 sm:pb-20 lg:pt-[123px] lg:pb-[90px]">
      <div className="mx-auto max-w-[1440px]md:px-12 xl:px-[70px]">
        <div className="mx-auto max-w-[941px] px-2 text-center">
          <div className="flex items-center justify-center gap-3">
            <img
              src="/common/accent-line.svg"
              alt=""
              width={35}
              height={2}
              className="h-[2px] w-[35px] shrink-0"
            />
            <span className="text-[14px] leading-5 font-medium tracking-[0.1px] text-brand-dark sm:text-[16px] lg:text-[18px]">
              REFERRAL
            </span>
          </div>

          <h1 className="mt-[30px] text-[42px] leading-[1.06] font-semibold text-brand-dark sm:text-[56px] md:text-[68px] lg:text-[85px] lg:leading-[82px]">
            Refer Someone for Compassionate Care
          </h1>

          <p className="mx-auto mt-5 max-w-[790px] text-[17px] leading-[1.55] font-normal text-black/80 sm:text-[19px] lg:text-[22px] lg:leading-7">
            Straightforward referrals for families, coordinators, clinicians
            and community partners.
          </p>
        </div>

        <div className="mt-12 rounded-[30px] bg-white p-5 sm:p-8 lg:mt-[123px] lg:p-10">
          <div className="grid grid-cols-1 gap-10 xl:grid-cols-[minmax(0,1fr)_591px] xl:gap-16">
            <div className="flex flex-col">
              <h2 className="text-[28px] leading-[1.15] font-semibold text-black sm:text-[34px] lg:text-[40px] lg:leading-[44px]">
                Start a secure referral
              </h2>

              <p className="mt-5 max-w-[565px] text-[17px] leading-[1.55] font-normal text-black/70 sm:text-[19px] lg:mt-[30px] lg:text-[22px] lg:leading-7">
                Help someone access the care and support they deserve. Complete
                our referral form to share their needs with our team, and
                we&apos;ll guide you through the next steps towards
                personalised, reliable home-based care.
              </p>

              <div className="mt-8 max-w-[565px] overflow-hidden rounded-[20px] bg-white lg:mt-[59px]">
                <img
                  src="/referrals/illustration.jpg"
                  alt="Illustration of a person connected to a circle of community and support contacts"
                  width={565}
                  height={527}
                  className="aspect-[565/527] w-full object-cover"
                />
              </div>
            </div>

            {success ? (
              <div
                role="status"
                className="flex flex-col items-start justify-center rounded-[30px] bg-brand-cream p-6 sm:p-8 xl:min-h-[800px] xl:px-[30px] xl:py-[50px]"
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
                <h3 className="mt-6 text-[28px] leading-[1.15] font-semibold text-brand-dark sm:text-[34px]">
                  Referral received
                </h3>
                <p className="mt-4 max-w-[430px] text-[16px] leading-[1.55] text-black/75 sm:text-[18px]">
                  {success.message}
                </p>
                <p className="mt-6 rounded-[10px] border border-[#a8c3ae] bg-white px-4 py-3 text-[15px] text-black sm:text-[17px]">
                  Your reference is{" "}
                  <span className="font-semibold text-brand-dark">
                    {success.reference}
                  </span>
                  . Keep it handy if you need to contact our team.
                </p>
                <p className="mt-3 text-[14px] leading-relaxed text-black/60 sm:text-[15px]">
                  A confirmation email has been sent to the address you
                  provided.
                </p>
                <button
                  type="button"
                  onClick={() => setSuccess(null)}
                  className="mt-8 flex h-12 cursor-pointer items-center justify-center rounded-[10px] bg-brand-dark px-7 text-[16px] leading-5 font-medium tracking-[0.1px] text-white transition-colors hover:bg-brand-darkHover sm:text-[18px]"
                >
                  Submit another referral
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                className="rounded-[30px] lg:bg-brand-cream sm:p-8 xl:min-h-[800px] xl:px-[30px] xl:py-[50px]"
              >
                <div className="grid grid-cols-1 gap-y-6 sm:grid-cols-2 sm:gap-x-[38px] xl:gap-y-[34px]">
                  <div>
                    <label htmlFor="referral-first-name" className={labelClass}>
                      First Name
                    </label>
                    <input
                      id="referral-first-name"
                      type="text"
                      required
                      value={form.firstName}
                      onChange={handleChange("firstName")}
                      placeholder="First name"
                      className={inputClass}
                    />
                    <FieldError message={fieldErrors.first_name} />
                  </div>

                  <div>
                    <label htmlFor="referral-last-name" className={labelClass}>
                      Last Name
                    </label>
                    <input
                      id="referral-last-name"
                      type="text"
                      required
                      value={form.lastName}
                      onChange={handleChange("lastName")}
                      placeholder="Last name"
                      className={inputClass}
                    />
                    <FieldError message={fieldErrors.last_name} />
                  </div>

                  <div>
                    <label htmlFor="referral-email" className={labelClass}>
                      Email
                    </label>
                    <input
                      id="referral-email"
                      type="email"
                      required
                      value={form.email}
                      onChange={handleChange("email")}
                      placeholder="Enter your email"
                      className={inputClass}
                    />
                    <FieldError message={fieldErrors.email} />
                  </div>

                  <div>
                    <label htmlFor="referral-relationship" className={labelClass}>
                      Relationship
                    </label>
                    <input
                      id="referral-relationship"
                      type="text"
                      value={form.relationship}
                      onChange={handleChange("relationship")}
                      placeholder="Your relationship"
                      className={inputClass}
                    />
                    <FieldError message={fieldErrors.relationship} />
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="referral-phone" className={labelClass}>
                      Phone Number (with country code)
                    </label>
                    <input
                      id="referral-phone"
                      type="tel"
                      required
                      value={form.phone}
                      onChange={handleChange("phone")}
                      placeholder="+61 4XX XXX XXX"
                      className={inputClass}
                    />
                    <FieldError message={fieldErrors.phone} />
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="referral-overview" className={labelClass}>
                      Referral overview
                    </label>
                    <textarea
                      id="referral-overview"
                      required
                      value={form.overview}
                      onChange={handleChange("overview")}
                      placeholder="Provide any details regarding your query...."
                      className={`${inputClass} h-[152px] resize-none`}
                    />
                    <FieldError message={fieldErrors.overview} />
                  </div>
                </div>

                {error && (
                  <p
                    role="alert"
                    className="mt-5 rounded-[10px] border border-[#f3c1bc] bg-[#fef3f2] px-4 py-3 text-[14px] leading-snug text-[#b42318] sm:text-[15px]"
                  >
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-8 flex h-12 w-full cursor-pointer items-center justify-center rounded-[10px] bg-brand-dark px-[10px] text-[18px] leading-5 font-medium tracking-[0.1px] text-white transition-colors hover:bg-brand-darkHover disabled:cursor-default disabled:opacity-60 xl:mt-[50px]"
                >
                  {submitting ? "Submitting..." : "Submit Referral"}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
