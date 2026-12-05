import Link from "next/link";

export default function ActionCardsSection() {
  return (
    <section className="w-full bg-white py-20 md:py-24">
      <div className="mx-auto max-w-[1240px] px-6 md:px-12">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="flex flex-col justify-between rounded-[24px] bg-[#A8C3B2] p-8 sm:p-11">
            <div>
              <div className="mb-7 flex h-12 w-12 items-center justify-center rounded-full bg-brand-cream text-brand-dark">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-5 w-5"
                >
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  <path d="M9 12l2 2 4-4" />
                </svg>
              </div>

              <p className="mb-3 text-[11.5px] font-semibold tracking-[0.08em] text-brand-dark uppercase">
                Rights &amp; safety
              </p>

              <h3 className="mb-3.5 text-[28px] leading-[1.2] font-medium tracking-[-0.015em] text-neutral-950 sm:text-[32px]">
                Your voice matters at every step.
              </h3>

              <p className="max-w-[440px] text-[15px] leading-[1.6] text-neutral-800/85">
                Understand your rights, responsibilities and the safeguards
                designed to support you.
              </p>
            </div>

            <div className="mt-8">
              <Link
                href="/rights-and-safety"
                className="group inline-flex items-center gap-2.5 text-[14.5px] font-medium text-brand-dark transition-opacity hover:opacity-80"
              >
                <span>Read about your rights</span>
                <svg
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                >
                  <path d="M4 10h12" />
                  <path d="M11 5l5 5-5 5" />
                </svg>
              </Link>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-[24px] bg-brand-cream p-8 sm:p-11">
            <div>
              <div className="mb-7 flex h-12 w-12 items-center justify-center rounded-full bg-white text-brand-dark">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-5 w-5"
                >
                  <circle cx="9" cy="8.5" r="2.5" />
                  <path d="M4.5 17.5c0-2.3 2-4 4.5-4s4.5 1.7 4.5 4" />
                  <circle cx="16.5" cy="9.5" r="2" />
                  <path d="M15 13.8c2 0 4.5 1.3 4.5 3.7" />
                </svg>
              </div>

              <p className="mb-3 text-[11.5px] font-semibold tracking-[0.08em] text-brand-dark uppercase">
                For professionals &amp; families
              </p>

              <h3 className="mb-3.5 text-[28px] leading-[1.2] font-medium tracking-[-0.015em] text-neutral-950 sm:text-[32px]">
                Refer someone with confidence.
              </h3>

              <p className="max-w-[440px] text-[15px] leading-[1.6] text-neutral-600">
                A clear, respectful pathway from first referral through to care
                commencement.
              </p>
            </div>

            <div className="mt-8">
              <Link
                href="/referrals"
                className="group inline-flex items-center gap-2.5 text-[14.5px] font-medium text-brand-dark transition-opacity hover:opacity-80"
              >
                <span>Start a referral</span>
                <svg
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                >
                  <path d="M4 10h12" />
                  <path d="M11 5l5 5-5 5" />
                </svg>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
