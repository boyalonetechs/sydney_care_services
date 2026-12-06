type FocusIconType = "vitals" | "memory" | "chronic";

interface FocusItem {
  icon: FocusIconType;
  title: string;
  description: string;
}

const FOCUS_ITEMS: FocusItem[] = [
  {
    icon: "vitals",
    title: "Assisted Living",
    description:
      "Our program is focused on the daily, real-time monitoring of vital health data for individuals with chronic.",
  },
  {
    icon: "memory",
    title: "Memory Card",
    description:
      "Our Chronic Conditions Monitoring service is ideal for anyone who wants a more proactive, personalized.",
  },
  {
    icon: "chronic",
    title: "Chronic condition monitor",
    description:
      "Managing a long-term health condition can be difficult and, at times, overwhelming—not just for individuals.",
  },
];

function FocusIcon({ type }: { type: FocusIconType }) {
  if (type === "vitals") {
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
        <path d="M12 20.5l-1.35-1.23C5.8 14.88 2.6 11.98 2.6 8.45 2.6 5.56 4.86 3.3 7.75 3.3c1.63 0 3.2.76 4.25 1.96 1.05-1.2 2.62-1.96 4.25-1.96 2.89 0 5.15 2.26 5.15 5.15 0 3.53-3.2 6.43-8.05 10.82L12 20.5z" />
        <path d="M7.5 11.5h2.2l1.3-2.5 2 5 1.3-2.5h2.2" />
      </svg>
    );
  }

  if (type === "memory") {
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
        <path d="M9.5 21H15l1-4c2.2-1 3.5-3.2 3.5-5.8C19.5 7 16.2 4 12 4S4.5 7 4.5 11.2c0 2.3 1.1 4.3 2.8 5.6L7 21" />
        <path d="M12 13.5l-.9-.82C9.5 11.2 8.5 10.2 8.5 9c0-.8.6-1.4 1.4-1.4.5 0 1 .25 1.3.65.3-.4.8-.65 1.3-.65.8 0 1.4.6 1.4 1.4 0 1.2-1 2.2-2.6 3.68l-.4.49z" />
      </svg>
    );
  }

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
      <path d="M9.5 3h5v5h5v5h-5v5h-5v-5h-5V8h5V3z" />
      <path d="M7.5 10.5h2.2l1.2-2 1.8 4 1.2-2h2.4" />
    </svg>
  );
}

export default function OurFocusSection() {
  return (
    <section className="w-full bg-white py-20 md:py-28">
      <div className="mx-auto max-w-[1240px] px-6 md:px-12">
        <div className="mx-auto mb-14 max-w-[760px] text-center">
          <div className="mb-3 flex items-center justify-center gap-3">
            <span className="h-[1.5px] w-7 bg-brand-gold" />
            <span className="text-[11.5px] font-semibold tracking-[0.08em] text-brand-dark uppercase">
              Our focus
            </span>
          </div>

          <h2 className="text-[32px] leading-[1.2] font-medium tracking-[-0.02em] text-brand-dark sm:text-[38px] lg:text-[42px]">
            Ensuring Regular Health Check-Ups, Proper Medication Management, and
            24/7 Support.
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {FOCUS_ITEMS.map((item) => (
            <div
              key={item.title}
              className="rounded-[20px] bg-[#FAF9F5] p-7 sm:p-8"
            >
              <div className="mb-7 flex h-11 w-11 items-center justify-center rounded-xl bg-[#A8C3B2] text-brand-dark">
                <FocusIcon type={item.icon} />
              </div>

              <h3 className="mb-3 text-[20px] font-medium tracking-[-0.01em] text-neutral-950">
                {item.title}
              </h3>

              <p className="max-w-[310px] text-[13.5px] leading-[1.6] text-neutral-600">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
