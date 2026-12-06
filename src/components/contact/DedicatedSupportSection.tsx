import Link from "next/link";

type ChannelType = "email" | "phone" | "location";

interface SupportChannel {
  type: ChannelType;
  title: string;
  description: string;
  actionLabel: string;
  href: string;
}

const SUPPORT_CHANNELS: SupportChannel[] = [
  {
    type: "email",
    title: "Email",
    description:
      "Have a question or need assistance? Reach out to us via email.",
    actionLabel: "Contact info@gmail.com",
    href: "mailto:info@gmail.com",
  },
  {
    type: "phone",
    title: "Call",
    description: "Get instant help from our team—no waiting, no hassle.",
    actionLabel: "+61 478 675 222",
    href: "tel:+61478675222",
  },
  {
    type: "location",
    title: "Visit Us",
    description:
      "We'd love to welcome you to our headquarters — stop by for a chat.",
    actionLabel: "See on google map",
    href: "https://maps.google.com/?q=Sydney+NSW+Australia",
  },
];

function ChannelIcon({ type }: { type: ChannelType }) {
  if (type === "email") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
      >
        <rect width="20" height="16" x="2" y="4" rx="2" />
        <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
      </svg>
    );
  }

  if (type === "phone") {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
        <path d="M6.62 10.79a15.053 15.053 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.01-.24c1.12.37 2.33.57 3.58.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.61 21 3 13.39 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.46.57 3.58a1 1 0 0 1-.25 1.01l-2.2 2.2z" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
    >
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
      <circle cx="12" cy="10" r="2.5" fill="currentColor" />
    </svg>
  );
}

export default function DedicatedSupportSection() {
  return (
    <section className="w-full bg-white py-20 md:py-24">
      <div className="mx-auto max-w-[1240px] px-6 md:px-12">
        <h2 className="mb-12 text-center text-[32px] leading-[1.2] font-medium tracking-[-0.02em] text-brand-dark sm:text-[40px] lg:text-[44px]">
          For Other Dedicated Support
        </h2>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {SUPPORT_CHANNELS.map((item) => {
            const isExternal = item.href.startsWith("https://");

            return (
              <div
                key={item.title}
                className="flex flex-col justify-between rounded-[20px] bg-[#FAF9F5] p-7 sm:p-8"
              >
                <div>
                  <div className="mb-6 flex h-11 w-11 items-center justify-center rounded-xl bg-[#A8C3B2] text-brand-dark">
                    <ChannelIcon type={item.type} />
                  </div>

                  <h3 className="mb-2.5 text-[21px] font-medium tracking-[-0.01em] text-brand-dark">
                    {item.title}
                  </h3>

                  <p className="max-w-[280px] text-[14px] leading-[1.6] text-neutral-600">
                    {item.description}
                  </p>
                </div>

                <div className="mt-7">
                  {isExternal ? (
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[14.5px] font-semibold text-brand-dark transition-opacity hover:opacity-80"
                    >
                      {item.actionLabel}
                    </a>
                  ) : (
                    <Link
                      href={item.href}
                      className="text-[14.5px] font-semibold text-brand-dark transition-opacity hover:opacity-80"
                    >
                      {item.actionLabel}
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
