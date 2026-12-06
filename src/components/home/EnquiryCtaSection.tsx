import Link from "next/link";

const PORTRAITS = [
  {
    src: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=85",
    alt: "Smiling older gentleman",
  },
  {
    src: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=85",
    alt: "Smiling senior woman",
  },
  {
    src: "https://images.unsplash.com/photo-1581579438747-1dc8d17bbce4?auto=format&fit=crop&w=400&q=85",
    alt: "Warm portrait of an older woman",
  },
  {
    src: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=85",
    alt: "Portrait of a senior man",
  },
];

export default function EnquiryCtaSection() {
  return (
    <section className="w-full bg-[#A8C3B2] py-20 md:py-24">
      <div className="mx-auto max-w-[1240px] px-6 md:px-12">
        <div className="flex flex-col justify-between gap-12 lg:flex-row lg:items-center">
          <div className="max-w-[540px]">
            <div className="mb-4 flex items-center gap-3">
              <span className="h-[1.5px] w-7 bg-brand-gold" />
              <span className="text-[11.5px] font-semibold tracking-[0.08em] text-brand-dark uppercase">
                Here when you&apos;re ready
              </span>
            </div>

            <h2 className="mb-4 text-[34px] leading-[1.15] font-medium tracking-[-0.02em] text-brand-dark sm:text-[42px]">
              Let&apos;s talk about the support that feels right.
            </h2>

            <p className="mb-8 max-w-[490px] text-[15px] leading-[1.6] text-neutral-800/85 sm:text-[15.5px]">
              A friendly conversation is the first step. Ask a question, tell
              us what matters, or request a call back.
            </p>

            <Link
              href="/enquiry"
              className="inline-flex items-center gap-3 rounded-lg border border-brand-dark/60 bg-transparent py-2.5 pr-2.5 pl-4 text-[13.5px] font-medium text-brand-dark transition-colors hover:bg-brand-dark/5"
            >
              <span>Make An Enquiry</span>
              <span className="flex h-5 w-5 items-center justify-center rounded bg-brand-dark text-white">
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

          <div className="grid w-full max-w-[290px] grid-cols-2 gap-2.5 self-start sm:max-w-[310px] lg:self-center">
            {PORTRAITS.map((portrait) => (
              <div
                key={portrait.alt}
                className="aspect-square overflow-hidden rounded-[20px] bg-stone-200"
              >
                <img
                  src={portrait.src}
                  alt={portrait.alt}
                  className="h-full w-full object-cover object-top"
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
