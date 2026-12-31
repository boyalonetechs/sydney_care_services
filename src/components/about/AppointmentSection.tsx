import Link from "next/link";
import { cookies } from "next/headers";
import { Suspense } from "react";
import PortalAppointmentForm from "@/components/portal/PortalAppointmentForm";
import type { PortalService } from "@/lib/portal";

interface AppointmentSectionProps {
  defaultService?: string;
}

interface PortalBookingContext {
  firstName: string;
  services: PortalService[];
}

const STEPS = [
  {
    number: "1",
    title: "Create your portal account",
    description: "Sign up with the email address you use for Sydney Care.",
  },
  {
    number: "2",
    title: "Verify your email",
    description: "Open the secure link we send you to activate your account.",
  },
  {
    number: "3",
    title: "Book and track visits",
    description: "Request a visit, see its status and manage changes in one place.",
  },
];

const CARD_CLASS =
  "w-full max-w-[560px] rounded-2xl border border-white/20 bg-[#fbfaf6] px-7 py-9 shadow-[0_24px_60px_rgba(0,0,0,0.22)] sm:px-10 sm:py-10";

function apiBaseUrl() {
  return (process.env.API_INTERNAL_URL ?? "http://127.0.0.1:8080").replace(
    /\/+$/,
    "",
  );
}

async function getPortalBookingContext(): Promise<PortalBookingContext | null> {
  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map(({ name, value }) => `${name}=${value}`)
    .join("; ");

  if (!cookieHeader) return null;

  const response = await fetch(`${apiBaseUrl()}/api/v1/portal/dashboard`, {
    headers: { Accept: "application/json", Cookie: cookieHeader },
    cache: "no-store",
  }).catch(() => null);

  if (!response || !response.ok) return null;

  const data = (await response.json().catch(() => null)) as {
    contact?: { first_name?: string; name?: string };
    services?: { slug?: string; title?: string }[];
  } | null;

  if (!data?.contact) return null;

  const services = (data.services ?? [])
    .filter(
      (service): service is PortalService =>
        typeof service?.slug === "string" &&
        service.slug.length > 0 &&
        typeof service?.title === "string" &&
        service.title.length > 0,
    )
    .map((service) => ({ slug: service.slug, title: service.title }));

  const firstName =
    data.contact.first_name?.trim() ||
    data.contact.name?.trim().split(/\s+/)[0] ||
    "there";

  return { firstName, services };
}

function PortalBookingSkeleton() {
  return (
    <div className="flex justify-center lg:justify-end">
      <div
        className={`${CARD_CLASS} min-h-[540px] animate-pulse`}
        aria-hidden="true"
      >
        <div className="h-6 w-40 rounded-md bg-brand-dark/10" />
        <div className="mt-5 h-8 w-56 rounded-md bg-brand-dark/10" />
        <div className="mt-4 h-4 w-full rounded bg-brand-dark/5" />
        <div className="mt-2 h-4 w-4/5 rounded bg-brand-dark/5" />
        <div className="mt-7 space-y-4">
          {[0, 1, 2].map((item) => (
            <div key={item} className="flex items-center gap-3">
              <div className="h-6 w-6 shrink-0 rounded-md bg-brand-dark/10" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3.5 w-44 rounded bg-brand-dark/10" />
                <div className="h-3 w-64 rounded bg-brand-dark/5" />
              </div>
            </div>
          ))}
        </div>
        <div className="mt-7 h-12 w-full rounded-lg bg-brand-dark/10" />
        <div className="mt-2.5 h-11 w-full rounded-lg bg-brand-dark/5" />
      </div>
    </div>
  );
}

function AppointmentCardLoggedOut({
  defaultService,
}: {
  defaultService: string;
}) {
  return (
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
          Create an account to book a visit and track confirmation from our care
          team.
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

        <div className="mt-7 space-y-2.5">
          <Link
            href="/portal/signup"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-brand-dark px-5 text-[14px] font-semibold text-white transition-colors hover:bg-brand-darkHover"
          >
            Create a portal account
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
          <Link
            href="/portal/login"
            className="flex h-11 w-full items-center justify-center rounded-lg border border-brand-dark/20 bg-white px-5 text-[13.5px] font-semibold text-brand-dark transition-colors hover:bg-[#f3f4ef]"
          >
            Already have an account? Sign in
          </Link>
        </div>

        <p className="mt-5 border-t border-brand-dark/10 pt-4 text-[12px] leading-relaxed text-neutral-700">
          Already receive support from us? Use the same email address when you
          sign up so your visits appear in your portal. For general questions,{" "}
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
  );
}

function AppointmentCardLoggedIn({
  firstName,
  services,
  defaultService,
  defaultServiceSlug,
}: {
  firstName: string;
  services: PortalService[];
  defaultService: string;
  defaultServiceSlug: string;
}) {
  return (
    <div className="flex justify-center lg:justify-end">
      <div className={CARD_CLASS}>
        <div className="flex flex-wrap items-center justify-between gap-2">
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
          <span className="inline-flex max-w-[180px] items-center gap-1.5 truncate text-[11.5px] font-medium text-[#486e63]">
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#2e8b6f]"
              aria-hidden="true"
            />
            Signed in as {firstName}
          </span>
        </div>

        <h2 className="mt-4 text-[28px] leading-[1.18] font-semibold tracking-[-0.02em] text-brand-dark sm:text-[32px]">
          Book an appointment
        </h2>
        <p className="mt-3 max-w-[440px] text-[14px] leading-[1.6] text-neutral-700">
          {defaultService
            ? `Request ${defaultService} through your secure Sydney Care client portal. Choose a preferred day and time and our care team will confirm your visit.`
            : "Book a visit through your secure Sydney Care client portal. Choose a service, preferred day and time and our care team will confirm your visit."}
        </p>

        <PortalAppointmentForm
          key={defaultServiceSlug || "default"}
          services={services}
          defaultServiceSlug={defaultServiceSlug}
        />
      </div>
    </div>
  );
}

async function PortalAppointmentGate({
  defaultService,
}: {
  defaultService: string;
}) {
  const context = await getPortalBookingContext();

  if (!context) {
    return <AppointmentCardLoggedOut defaultService={defaultService} />;
  }

  const normalizedDefault = defaultService.trim().toLowerCase();
  const matched =
    context.services.find(
      (service) => service.title.trim().toLowerCase() === normalizedDefault,
    ) ?? context.services[0];

  return (
    <AppointmentCardLoggedIn
      firstName={context.firstName}
      services={context.services}
      defaultService={defaultService}
      defaultServiceSlug={matched?.slug ?? ""}
    />
  );
}

export default function AppointmentSection({
  defaultService = "",
}: AppointmentSectionProps) {
  return (
    <section className="relative flex min-h-[560px] w-full items-center overflow-hidden bg-neutral-900 py-16 md:min-h-[620px] md:py-20">
      <img
        src="https://ik.imagekit.io/tabletalk/syndeycare/about/appointment.jpg"
        alt="Older man seated outdoors on a park bench in calm natural light"
        className="absolute inset-0 h-full w-full object-cover object-left"
      />

      <div className="absolute inset-0 bg-black/40" />

      <div className="relative z-10 mx-auto w-full max-w-[1240px] px-6 md:px-12">
        <Suspense fallback={<PortalBookingSkeleton />}>
          <PortalAppointmentGate defaultService={defaultService} />
        </Suspense>
      </div>
    </section>
  );
}
