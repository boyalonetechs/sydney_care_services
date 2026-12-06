import Link from "next/link";

type EverydayIconType = "heart" | "home" | "community";

interface EverydayServiceItem {
  number: string;
  category: string;
  title: string;
  description: string;
  icon: EverydayIconType;
  href: string;
}

const EVERYDAY_SERVICES: EverydayServiceItem[] = [
  {
    number: "01",
    category: "Personal Care",
    title: "Personal Care Assistance",
    description:
      "Respectful help with personal routines, comfort and independence.",
    icon: "heart",
    href: "/services/personal-care",
  },
  {
    number: "02",
    category: "Home Support",
    title: "Domestic Assistance",
    description:
      "Practical support to keep your home safe, comfortable and welcoming.",
    icon: "home",
    href: "/services/domestic-assistance",
  },
  {
    number: "03",
    category: "Community",
    title: "Community Participation",
    description:
      "Support to connect with activities, appointments and your community.",
    icon: "community",
    href: "/services/community-participation",
  },
  {
    number: "04",
    category: "Companionship",
    title: "Social Support",
    description:
      "Meaningful conversation, shared activities and consistent connection.",
    icon: "heart",
    href: "/services/social-support",
  },
  {
    number: "05",
    category: "Carer Support",
    title: "Respite Care",
    description:
      "Flexible support that gives families and informal carers time to rest.",
    icon: "home",
    href: "/services/respite-care",
  },
  {
    number: "06",
    category: "Daily Living",
    title: "Meal Preparation",
    description:
      "Help planning and preparing nourishing meals around your preferences.",
    icon: "community",
    href: "/services/meal-preparation",
  },
];

function EverydayIcon({ type }: { type: EverydayIconType }) {
  if (type === "heart") {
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
      </svg>
    );
  }

  if (type === "home") {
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
        <path d="M3 10.5L12 3l9 7.5" />
        <path d="M5 9.5V20h14V9.5" />
        <path d="M12 16.5c-1.8-1.4-3-2.5-3-3.8a1.7 1.7 0 0 1 3-1.1 1.7 1.7 0 0 1 3 1.1c0 1.3-1.2 2.4-3 3.8z" />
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
      <circle cx="9" cy="8.5" r="2.5" />
      <path d="M4.5 17.5c0-2.3 2-4 4.5-4s4.5 1.7 4.5 4" />
      <circle cx="16.5" cy="9.5" r="2" />
      <path d="M15 13.8c2 0 4.5 1.3 4.5 3.7" />
    </svg>
  );
}

export default function EverydayServicesSection() {
  return (
    <section className="w-full bg-brand-cream py-20 md:py-28">
      <div className="mx-auto max-w-[1240px] px-6 md:px-12">
        <div className="mb-12 flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <div className="mb-4 flex items-center gap-3">
              <span className="h-[1.5px] w-7 bg-brand-gold" />
              <span className="text-[11.5px] font-semibold tracking-[0.08em] text-brand-dark uppercase">
                How we can help
              </span>
            </div>

            <h2 className="text-[34px] leading-[1.15] font-medium tracking-[-0.02em] text-brand-dark sm:text-[42px]">
              Support for everyday life
            </h2>
          </div>

          <Link
            href="/services"
            className="inline-flex items-center gap-3 self-start rounded-lg bg-brand-dark py-2.5 pr-2.5 pl-4 text-[13.5px] font-medium text-white transition-colors hover:bg-brand-darkHover sm:self-auto"
          >
            <span>Explore our services</span>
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

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {EVERYDAY_SERVICES.map((service) => (
            <Link
              key={service.number}
              href={service.href}
              className="group flex flex-col justify-between rounded-2xl bg-white p-7 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgba(30,82,69,0.06)]"
            >
              <div>
                <div className="mb-7 flex items-start justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-sage/85 text-brand-dark">
                    <EverydayIcon type={service.icon} />
                  </div>
                  <span className="text-[13px] font-medium text-neutral-300">
                    {service.number}
                  </span>
                </div>

                <p className="mb-2 text-[11.5px] font-semibold tracking-[0.06em] text-brand-dark uppercase">
                  {service.category}
                </p>

                <h3 className="mb-3 text-[21px] leading-[1.3] font-medium tracking-[-0.01em] text-neutral-950">
                  {service.title}
                </h3>

                <p className="max-w-[290px] text-[14px] leading-[1.6] text-neutral-600">
                  {service.description}
                </p>
              </div>

              <div className="mt-8 flex justify-end">
                <span className="flex h-9 w-9 items-center justify-center rounded-full border border-brand-sage text-brand-sage transition-colors duration-200 group-hover:border-brand-dark group-hover:bg-brand-dark group-hover:text-white">
                  <svg
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4"
                  >
                    <path d="M5 10h10" />
                    <path d="M11 6l4 4-4 4" />
                  </svg>
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
