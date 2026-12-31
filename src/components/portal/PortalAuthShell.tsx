import Link from "next/link";
import type { ReactNode } from "react";
import PortalBrand from "./PortalBrand";
import PortalIcon from "./icons";

interface PortalAuthShellProps {
  children: ReactNode;
  asideTitle?: string;
  asideDescription?: string;
}

const FEATURES = [
  "Book appointments and track confirmation",
  "See upcoming and past visits at a glance",
  "Request a reschedule or cancellation",
  "Keep your contact details up to date",
];

export default function PortalAuthShell({
  children,
  asideTitle = "Your care, in one secure place.",
  asideDescription = "Book appointments, view your visits, request changes and keep your details current — whenever it suits you.",
}: PortalAuthShellProps) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f4f5f2] px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      <div className="grid w-full max-w-[1080px] overflow-hidden rounded-2xl border border-[#e1e5e1] bg-white shadow-[0_20px_60px_rgba(18,63,59,0.10)] lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
        <aside className="relative hidden flex-col justify-between bg-[#123f3b] p-9 text-white lg:flex xl:p-11">
          <div>
            <PortalBrand tone="light" href="/" />
            <h1 className="mt-12 max-w-[330px] text-[32px] leading-[1.16] font-semibold tracking-[-0.02em] xl:text-[35px]">
              {asideTitle}
            </h1>
            <p className="mt-4 max-w-[310px] text-[13.5px] leading-relaxed text-white/65">
              {asideDescription}
            </p>

            <ul className="mt-8 space-y-3.5">
              {FEATURES.map((feature) => (
                <li
                  key={feature}
                  className="flex items-start gap-3 text-[13px] leading-snug text-white/85"
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-white/10 text-white/85">
                    <PortalIcon name="check" className="h-3 w-3" />
                  </span>
                  {feature}
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-12 rounded-xl border border-white/10 bg-white/[0.06] p-4">
            <div className="flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white/85">
                <PortalIcon name="shield" className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[12px] font-semibold text-white/90">
                  Private by design
                </p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-white/55">
                  Only you can see your visit details. Internal care notes stay
                  with your care team and are never shown in the portal.
                </p>
              </div>
            </div>
          </div>
        </aside>

        <main className="relative flex flex-col px-6 py-7 sm:px-10 sm:py-9 lg:px-12 lg:py-10 xl:px-14">
          <div className="flex items-center justify-between gap-3">
            <div className="lg:hidden">
              <PortalBrand tone="dark" href="/" />
            </div>
            <Link
              href="/"
              className="ml-auto inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#56645e] transition-colors hover:text-[#14544c]"
            >
              <PortalIcon name="arrowLeft" className="h-3.5 w-3.5" />
              Back to website
            </Link>
          </div>

          <div className="my-auto w-full max-w-[420px] self-center py-8 lg:py-4">
            {children}
          </div>

          <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-[10.5px] text-[#7b8781]">
            <PortalIcon name="lock" className="h-3 w-3" />
            Secure client portal · Sydney Care Services
          </p>
        </main>
      </div>
    </div>
  );
}
