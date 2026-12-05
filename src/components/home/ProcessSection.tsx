const STEPS = [
  {
    number: "01",
    title: "Enquiry",
    description: "Tell us what you're looking for.",
  },
  {
    number: "02",
    title: "Conversation",
    description: "We listen and explore service fit.",
  },
  {
    number: "03",
    title: "Care planning",
    description: "Together, we shape your support.",
  },
  {
    number: "04",
    title: "Ongoing support",
    description: "Care begins, with regular check-ins.",
  },
];

export default function ProcessSection() {
  return (
    <section className="w-full bg-brand-cream py-20 md:py-24">
      <div className="mx-auto max-w-[1240px] px-6 md:px-12">
        <div className="flex flex-col justify-between gap-6 pb-10 lg:flex-row lg:items-end">
          <div>
            <div className="mb-4 flex items-center gap-3">
              <span className="h-[1.5px] w-7 bg-brand-gold" />
              <span className="text-[11.5px] font-semibold tracking-[0.08em] text-brand-dark uppercase">
                Getting started
              </span>
            </div>
            <h2 className="text-[32px] leading-[1.15] font-medium tracking-[-0.02em] text-brand-dark sm:text-[40px]">
              A simple, supportive process
            </h2>
          </div>

          <p className="max-w-[440px] text-[15px] leading-[1.6] text-neutral-600 sm:text-[15.5px]">
            We explain each step clearly, so you always know what happens next.
          </p>
        </div>

        <div className="border-t border-neutral-400/50 pt-11">
          <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
            {STEPS.map((step, index) => (
              <div key={step.number} className="relative">
                <div className="mb-6 flex items-center justify-between pr-4">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-sage/85 text-[15px] font-medium text-brand-dark">
                    {step.number}
                  </span>

                  {index < STEPS.length - 1 && (
                    <svg
                      viewBox="0 0 20 20"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="hidden h-4 w-4 text-brand-sage lg:block"
                    >
                      <path d="M5 10h10" />
                      <path d="M11 6l4 4-4 4" />
                    </svg>
                  )}
                </div>

                <h3 className="mb-2 text-[20px] font-medium tracking-[-0.01em] text-neutral-950">
                  {step.title}
                </h3>

                <p className="text-[13.5px] leading-[1.55] text-neutral-600">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
