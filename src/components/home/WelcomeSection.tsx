import Link from "next/link";

const CLIENT_PHOTO =
  "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=120&h=120&fit=crop&crop=face";

export default function WelcomeSection() {
  return (
    <section className="w-full bg-white py-20 md:py-28">
      <div className="mx-auto max-w-[1240px] px-6 md:px-12">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-6">
            <div className="mb-5 flex items-center gap-3">
              <span className="h-[1.5px] w-7 bg-brand-gold" />
              <span className="text-[11.5px] font-semibold tracking-[0.08em] text-brand-dark uppercase">
                Welcome to SIC Sydney Care Services
              </span>
            </div>

            <h2 className="max-w-[490px] text-[34px] leading-[1.18] font-normal tracking-[-0.02em] text-neutral-950 sm:text-[42px] lg:text-[44px]">
              Every person{" "}
              <img
                src={CLIENT_PHOTO}
                alt="Smiling client"
                className="mx-1 -mt-1.5 inline-block h-10 w-10 rounded-full object-cover align-middle sm:h-11 sm:w-11"
              />{" "}
              deserves to feel heard, valued and supported.
            </h2>
          </div>

          <div className="lg:col-span-6 lg:pt-8">
            <p className="max-w-[540px] text-[19px] leading-[1.45] font-normal tracking-[-0.01em] text-neutral-900 sm:text-[22px]">
              We work alongside individuals, families and professionals to
              create practical support that fits real lives—not the other way
              around.
            </p>

            <Link
              href="/about"
              className="group mt-7 inline-flex items-center gap-2 text-[14.5px] font-medium text-brand-dark transition-opacity hover:opacity-80"
            >
              <span>Meet our organization</span>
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
    </section>
  );
}
