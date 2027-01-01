import Link from "next/link";

interface AppointmentSectionProps {
  defaultService?: string;
}

const STEPS = [
  {
    number: "1",
    title: "Sign in or create your portal account",
    description: "Use the email address you use for Sydney Care.",
  },
  {
    number: "2",
    title: "Verify your email",
    description: "Open the secure link we send you to activate your account.",
  },
  {
    number: "3",
    title: "Book and track visits",
    description: "Request a visit, see its status and manage changes in your dashboard.",
  },
];

const CARD_CLASS =
  "w-full max-w-[560px] rounded-2xl border border-white/20 bg-[#fbfaf6] px-7 py-9 shadow-[0_24px_60px_rgba(0,0,0,0.22)] sm:px-10 sm:py-10";

export default function AppointmentSection({
  defaultService = "",
}: AppointmentSectionProps) {
  return (
    <section
      id="book-appointment"
      className="relative flex scroll-mt-20 min-h-[560px] w-full items-center overflow-hidden bg-neutral-900 py-16 md:min-h-[620px] md:py-20"
    >
      <img
        src="https://ik.imagekit.io/tabletalk/syndeycare/about/appointment.jpg"
        alt="Older man seated outdoors on a park bench in calm natural light"
        className="absolute inset-0 h-full w-full object-cover object-left"
      />

      <div className="absolute inset-0 bg-black/40" />

      <div className="relative z-10 mx-auto w-full max-w-[1240px] px-6 md:px-12">
        <div className="flex justify-center lg:justify-end">
          <div className={CARD_CLASS}>
            <span className="inline-flex items-center gap-2 rounded-lg border border-brand-dark/15 bg-[#eef3ef] px-3 py-1.5 text-[11px] font-semibold tracking-[0.06em] text-brand-dark uppercase">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-3.5 w-3.5"
                aria-hidden="true"
              >
                <rect x="4" y="10" width="16" height="10.5" rx="2.5" />
                <path d="M8 10V7.5a4 4 0 0 1 8 0V10M12 14v2.5" />
              </svg>
              Client portal booking
            </span>

            <h2 className="mt-4 text-[28px] leading-[1.18] font-semibold tracking-[-0.02em] text-brand-dark sm:text-[32px]">
              Book an appointment
            </h2>
            <p className="mt-3 max-w-[430px] text-[14px] leading-[1.6] text-neutral-700">
              {defaultService
                ? `Request ${defaultService} through your secure Sydney Care client portal.`
                : "Appointments are requested through your secure Sydney Care client portal."}{" "}
              Sign in to your client dashboard or create an account to get
              started.
            </p>

            <ol className="mt-6 space-y-3.5">
              {STEPS.map((step) => (
                <li key={step.number} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-brand-dark text-[11.5px] font-semibold text-white">
                    {step.number}
                  </span>
                  <div>
                    <p className="text-[13.5px] font-semibold text-brand-dark">
                      {step.title}
                    </p>
                    <p className="mt-0.5 text-[12.5px] leading-relaxed text-neutral-700">
                      {step.description}
                    </p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="mt-7">
              <Link
                href="/portal"
                className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-brand-dark px-5 text-[14px] font-semibold text-white transition-colors hover:bg-brand-darkHover"
              >
                Book Appointment
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-4 w-4"
                  aria-hidden="true"
                >
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </Link>
            </div>

            <p className="mt-5 border-t border-brand-dark/10 pt-4 text-[12px] leading-relaxed text-neutral-700">
              Already receive support from us? Use the same email address when
              you sign up so your visits appear in your dashboard. For general
              questions,{" "}
              <Link
                href="/contact"
                className="font-semibold text-brand-dark underline decoration-brand-dark/30 underline-offset-2 hover:decoration-brand-dark"
              >
                contact our team
              </Link>
              .
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
