import Link from "next/link";

export default function WellnessCtaBanner() {
  return (
    <section className="relative flex min-h-[420px] w-full items-center justify-center overflow-hidden bg-neutral-900 py-20 md:min-h-[470px] md:py-24">
      <img
        src="https://images.unsplash.com/photo-1584515933487-779824d29309?auto=format&fit=crop&w=1600&q=85"
        alt="Clinician speaking attentively with an older adult during a care consultation"
        className="absolute inset-0 h-full w-full object-cover object-center"
      />

      <div className="absolute inset-0 bg-black/55" />

      <div className="relative z-10 mx-auto max-w-[1240px] px-6 text-center md:px-12">
        <h2 className="mx-auto max-w-[820px] text-[32px] leading-[1.18] font-medium tracking-[-0.02em] text-white sm:text-[44px] lg:text-[48px]">
          Your Wellness Journey Starts Here
        </h2>

        <div className="mt-7 flex justify-center">
          <Link
            href="/contact"
            className="inline-flex items-center gap-2.5 rounded-lg bg-brand-dark py-2.5 pr-2.5 pl-4 text-[13.5px] font-medium text-white transition-colors hover:bg-brand-darkHover"
          >
            <span>Book A Call</span>
            <span className="flex h-5 w-5 items-center justify-center rounded bg-white text-brand-dark">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-3 w-3"
              >
                <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
              </svg>
            </span>
          </Link>
        </div>
      </div>
    </section>
  );
}
