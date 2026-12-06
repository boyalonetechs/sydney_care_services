type TeamValueIcon = "collaboration" | "integrity" | "innovation" | "excellence";

interface TeamValueItem {
  icon: TeamValueIcon;
  title: string;
  description: string;
}

const TEAM_VALUES: TeamValueItem[] = [
  {
    icon: "collaboration",
    title: "Collaboration",
    description: "We work together seamlessly to achieve a common vision.",
  },
  {
    icon: "integrity",
    title: "Integrity",
    description: "We uphold honesty and transparency all interactions",
  },
  {
    icon: "innovation",
    title: "Innovation",
    description: "We constantly explore new ideas and solutions.",
  },
  {
    icon: "excellence",
    title: "Excellence",
    description: "We go beyond expectations in every project.",
  },
];

function ValueIcon({ type }: { type: TeamValueIcon }) {
  if (type === "collaboration") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
      >
        <circle cx="9" cy="8.5" r="2.2" />
        <path d="M5 17c0-2 1.8-3.5 4-3.5s4 1.5 4 3.5" />
        <circle cx="16.5" cy="9.5" r="1.8" />
        <path d="M15 13.8c1.8 0 4 1.2 4 3.2" />
      </svg>
    );
  }

  if (type === "integrity") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
      >
        <path d="M12 3a9 9 0 0 1 8.5 6" />
        <path d="M21 5v4h-4" />
        <path d="M20.5 15a9 9 0 0 1-14 4.5" />
        <path d="M6 21v-4h4" />
        <path d="M3.5 14A9 9 0 0 1 9 3.5" />
        <path d="M9 12l2 2 4-4" />
      </svg>
    );
  }

  if (type === "innovation") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
      >
        <path d="M12 3l2.2 2.2-2.2 2.2-2.2-2.2L12 3z" />
        <rect x="6" y="10" width="12" height="4" rx="1" />
        <rect x="4" y="16" width="16" height="4" rx="1" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
      <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" />
    </svg>
  );
}

export default function TeamValuesSection() {
  return (
    <section className="w-full bg-white py-20 md:py-28">
      <div className="mx-auto max-w-[1240px] px-6 md:px-12">
        <div className="mb-14 flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
          <div>
            <div className="mb-4 flex items-center gap-3">
              <span className="h-[1.5px] w-7 bg-brand-gold" />
              <span className="text-[11.5px] font-semibold tracking-[0.08em] text-brand-dark uppercase">
                Team value
              </span>
            </div>

            <h2 className="max-w-[420px] text-[34px] leading-[1.15] font-medium tracking-[-0.02em] text-brand-dark sm:text-[40px]">
              What Makes Our Team Exceptional
            </h2>
          </div>

          <p className="max-w-[460px] text-[15px] leading-[1.6] text-neutral-700 sm:text-[15.5px]">
            We provide a safe, supportive, and nurturing environment where every
            resident is treated with dignity and love.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {TEAM_VALUES.map((item) => (
            <div key={item.title} className="rounded-[18px] bg-brand-cream p-7">
              <div className="mb-7 flex h-11 w-11 items-center justify-center rounded-xl bg-[#A8C3B2] text-brand-dark">
                <ValueIcon type={item.icon} />
              </div>

              <h3 className="mb-2.5 text-[20px] font-medium tracking-[-0.01em] text-brand-dark">
                {item.title}
              </h3>

              <p className="text-[13.5px] leading-[1.55] text-neutral-700">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
