import Link from "next/link";

const MAP_CARDS = [1, 2, 3, 4];

export default function ServiceAreaSection() {
  return (
    <section className="w-full bg-[#A8C3B2] py-20 md:py-24">
      <div className="mx-auto max-w-[1240px] px-6 md:px-12">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-5">
            <div className="mb-5 flex items-center gap-3">
              <span className="h-[1.5px] w-7 bg-brand-gold" />
              <span className="text-[11.5px] font-semibold tracking-[0.08em] text-brand-dark uppercase">
                Service area
              </span>
            </div>

            <h2 className="mb-5 text-[40px] leading-[1.1] font-medium tracking-[-0.02em] text-brand-dark sm:text-[48px] lg:text-[52px]">
              Local support,
              <br />
              meaningful
              <br />
              connection.
            </h2>

            <p className="mb-8 max-w-[420px] text-[15px] leading-[1.6] text-neutral-800/85 sm:text-[15.5px]">
              Our service coverage is shaped by local team availability. Tell us
              where you live and we&apos;ll help you understand the options.
            </p>

            <Link
              href="/contact"
              className="inline-flex items-center gap-3 rounded-lg bg-brand-cream py-2.5 pr-2.5 pl-4 text-[13.5px] font-medium text-neutral-900 transition-colors hover:bg-white"
            >
              <span>Check Your Area</span>
              <span className="flex h-5 w-5 items-center justify-center rounded bg-[#A8C3B2] text-white">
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

          <div className="lg:col-span-7">
            <div className="grid grid-cols-2 gap-4 sm:gap-5">
              {MAP_CARDS.map((card) => (
                <div
                  key={card}
                  className="flex aspect-[4/3.1] items-center justify-center overflow-hidden rounded-[22px] bg-[#F7F8FA] p-4 shadow-xs"
                >
                  <img
                    src="https://upload.wikimedia.org/wikipedia/commons/8/80/World_map_-_low_resolution.svg"
                    alt="Service coverage map"
                    className="h-full w-full object-contain opacity-80 drop-shadow-[0_6px_6px_rgba(30,58,82,0.18)]"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
