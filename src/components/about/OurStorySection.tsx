import Link from "next/link";

const STATS = [
  {
    value: "6+",
    title: "Trusted Care",
    description:
      "With over heartfelt service, our team brings seasoned expertise.",
  },
  {
    value: "10+",
    title: "Ones Cared For",
    description:
      "With over 10 residents and their families placing their trust in us.",
  },
  {
    value: "24/7",
    title: "Always Available",
    description:
      "Round-the-clock support from certified professionals ensures.",
  },
];

export default function OurStorySection() {
  return (
    <section className="w-full bg-white py-20 md:py-28">
      <div className="mx-auto max-w-[1240px] px-6 md:px-12">
        <div className="mb-20 grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-6">
            <div className="mb-4 flex items-center gap-3">
              <span className="h-[1.5px] w-7 bg-brand-gold" />
              <span className="text-[11.5px] font-semibold tracking-[0.08em] text-brand-dark uppercase">
                Our story
              </span>
            </div>

            <h2 className="max-w-[460px] text-[34px] leading-[1.15] font-medium tracking-[-0.02em] text-brand-dark sm:text-[40px]">
              Human support starts with human connection.
            </h2>
          </div>

          <div className="lg:col-span-6 lg:pt-6">
            <p className="mb-6 max-w-[520px] text-[15px] leading-[1.6] text-neutral-700 sm:text-[15.5px]">
              Our purpose is to help people live with greater choice, confidence
              and connection. We believe quality care comes from listening well,
              communicating clearly and treating every person as an individual.
            </p>

            <Link
              href="/contact"
              className="inline-flex items-center gap-2.5 rounded-lg bg-brand-dark py-2.5 pr-2.5 pl-4 text-[13.5px] font-medium text-white transition-colors hover:bg-brand-darkHover"
            >
              <span>Contact Us</span>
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

        <div className="grid grid-cols-1 gap-12 sm:grid-cols-3 lg:gap-16">
          {STATS.map((stat) => (
            <div key={stat.title}>
              <p className="mb-4 text-[54px] leading-none font-medium tracking-[-0.03em] text-brand-dark sm:text-[64px]">
                {stat.value}
              </p>

              <h3 className="mb-2.5 text-[22px] leading-snug font-normal tracking-[-0.01em] text-neutral-950">
                {stat.title}
              </h3>

              <p className="max-w-[290px] text-[14px] leading-[1.55] text-neutral-600">
                {stat.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
