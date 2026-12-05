interface PillarItem {
  title: string;
  description: string;
}

const PILLARS: PillarItem[] = [
  {
    title: "Qualified, caring people",
    description:
      "Support workers are carefully selected and prepared for their role.",
  },
  {
    title: "Your choices guide the plan",
    description:
      "Your preferences, culture and goals shape every conversation.",
  },
  {
    title: "Safety without compromise",
    description:
      "Clear processes support wellbeing, privacy and peace of mind.",
  },
  {
    title: "Reliable, ongoing support",
    description:
      "We value communication, continuity and responsive relationships.",
  },
];

export default function WhyChooseUsSection() {
  return (
    <section className="w-full bg-white py-20 md:py-28">
      <div className="mx-auto max-w-[1240px] px-6 md:px-12">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-[26px] bg-neutral-100">
              <img
                src="https://images.unsplash.com/photo-1584515933487-779824d29309?auto=format&fit=crop&w=1000&q=85"
                alt="Caregiver smiling while speaking with a senior woman next to a wheelchair"
                className="aspect-[4/4.6] w-full object-cover object-top"
              />
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="mb-4 flex items-center gap-3">
              <span className="h-[1.5px] w-7 bg-brand-gold" />
              <span className="text-[11.5px] font-semibold tracking-[0.08em] text-brand-dark uppercase">
                Why families choose us
              </span>
            </div>

            <h2 className="mb-4 text-[34px] leading-[1.15] font-medium tracking-[-0.02em] text-brand-dark sm:text-[42px]">
              Care you can feel confident in
            </h2>

            <p className="mb-8 max-w-[520px] text-[15px] leading-[1.6] text-neutral-600 sm:text-[15.5px]">
              Good support starts with listening. We take time to understand what
              matters and build consistency around it.
            </p>

            <div className="divide-y divide-neutral-200/80 border-t border-neutral-200/80">
              {PILLARS.map((pillar) => (
                <div key={pillar.title} className="py-5">
                  <div className="flex items-center gap-3.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-dark text-white">
                      <svg
                        viewBox="0 0 16 16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="h-3.5 w-3.5"
                      >
                        <path d="M3.5 8.5l2.5 2.5 6.5-6.5" />
                      </svg>
                    </span>
                    <h3 className="text-[16.5px] font-medium tracking-[-0.01em] text-neutral-900">
                      {pillar.title}
                    </h3>
                  </div>
                  <p className="mt-1.5 pl-[38px] text-[13.5px] leading-[1.55] text-neutral-500">
                    {pillar.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
