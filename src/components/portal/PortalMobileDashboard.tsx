"use client";

import Link from "next/link";
import { useState } from "react";
import type {
  PortalAppointment,
  PortalContact,
  PortalDashboardData,
  PortalUser,
} from "@/lib/portal";
import PortalContactCard from "./PortalContactCard";
import PortalIcon, { type PortalIconName } from "./icons";
import {
  MobileVisitCard,
  MobileVisitPreviewRow,
  PastVisitRow,
} from "./PortalVisitCard";

type MobileTab = "home" | "visits" | "details" | "help";
type VisitsSegment = "upcoming" | "past";

interface PortalMobileDashboardProps {
  initialUser: PortalUser;
  data: PortalDashboardData | null;
  loading: boolean;
  loadError: string | null;
  signingOut: boolean;
  onRetry: () => void;
  onLogout: () => void;
  onRequestChange: (
    appointment: PortalAppointment,
    kind: "reschedule" | "cancellation",
  ) => void;
  onBook: () => void;
  onContactUpdated: (contact: PortalContact, message: string) => void;
  onUnauthorized: () => void;
}

const MOBILE_NAV: { key: MobileTab; label: string; icon: PortalIconName }[] = [
  { key: "home", label: "Home", icon: "home" },
  { key: "visits", label: "Visits", icon: "calendar" },
  { key: "details", label: "Details", icon: "user" },
  { key: "help", label: "Help", icon: "help" },
];

function initialsOf(name: string) {
  const parts = name
    .replace(/[^A-Za-z\s'-]/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "SC";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function MobileSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite" className="space-y-4">
      <span className="sr-only">Loading your client portal...</span>
      <div className="h-[210px] animate-pulse rounded-2xl border border-[#e1e5e1] bg-white" />
      <div className="grid grid-cols-2 gap-3">
        <div className="h-[54px] animate-pulse rounded-xl bg-[#e7ebe7]" />
        <div className="h-[54px] animate-pulse rounded-xl bg-white" />
      </div>
      <div className="h-[66px] animate-pulse rounded-xl border border-[#e1e5e1] bg-white" />
      <div className="h-[120px] animate-pulse rounded-xl border border-[#e1e5e1] bg-white/80" />
    </div>
  );
}

function MobileErrorCard({
  message,
  signingOut,
  onRetry,
  onLogout,
}: {
  message: string;
  signingOut: boolean;
  onRetry: () => void;
  onLogout: () => void;
}) {
  return (
    <section className="rounded-2xl border border-[#e1e5e1] bg-white p-6 text-center">
      <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg border border-[#f3d4d0] bg-[#fdf1f0] text-[#a1281e]">
        <PortalIcon name="alert" className="h-5 w-5" />
      </span>
      <h2 className="mt-3.5 text-[20px] leading-tight font-semibold tracking-[-0.015em] text-[#13231e]">
        We couldn&apos;t load your portal
      </h2>
      <p className="mt-2 text-[12.5px] leading-relaxed text-[#5c6b65]">
        {message}
      </p>
      <div className="mt-5 space-y-2.5">
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex h-11 w-full touch-manipulation cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#14544c] px-4 text-[13px] font-semibold text-white transition active:scale-[0.99]"
        >
          <PortalIcon name="refresh" className="h-4 w-4" />
          Try again
        </button>
        <Link
          href="/contact"
          className="flex h-11 items-center justify-center rounded-lg border border-[#d5dbd6] bg-white px-4 text-[13px] font-semibold text-[#374842] transition active:bg-[#f4f6f4]"
        >
          Contact support
        </Link>
        <button
          type="button"
          onClick={onLogout}
          disabled={signingOut}
          className="inline-flex h-10 w-full touch-manipulation cursor-pointer items-center justify-center text-[12px] font-semibold text-[#74827c] disabled:cursor-default disabled:opacity-60"
        >
          {signingOut ? "Signing out..." : "Sign out"}
        </button>
      </div>
    </section>
  );
}

function MobileUnlinkedNotice() {
  return (
    <section className="rounded-xl border border-[#eadbb8] border-l-4 border-l-[#bf8a22] bg-[#fdfaf2] p-4">
      <div className="flex items-start gap-3">
        <PortalIcon
          name="alert"
          className="mt-0.5 h-4 w-4 shrink-0 text-[#946812]"
        />
        <div className="min-w-0 flex-1">
          <h2 className="text-[13px] font-semibold text-[#654407]">
            Your account is ready to book
          </h2>
          <p className="mt-1 text-[12px] leading-relaxed text-[#7a5e26]">
            We haven&apos;t found an existing care record for this email yet.
            You can request an appointment now and we&apos;ll link it to your
            account, or contact our team if you already receive support.
          </p>
          <Link
            href="/contact"
            className="mt-2.5 inline-flex h-9 touch-manipulation items-center justify-center gap-1.5 rounded-lg border border-[#dfc997] bg-white px-3 text-[12px] font-semibold text-[#6f4a09] transition active:bg-[#fffdf8]"
          >
            Contact our team
            <PortalIcon name="arrowRight" className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}

function MobileEmptyNextVisit({ onBook }: { onBook: () => void }) {
  return (
    <section className="rounded-2xl border border-[#e1e5e1] bg-white p-5 text-center shadow-[0_4px_16px_rgba(18,63,59,0.04)]">
      <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg border border-[#dbe5e0] bg-[#f1f6f4] text-[#14544c]">
        <PortalIcon name="calendar" className="h-5 w-5" />
      </span>
      <h2 className="mt-3 text-[17px] leading-tight font-semibold tracking-[-0.015em] text-[#13231e]">
        No upcoming visits
      </h2>
      <p className="mx-auto mt-1.5 max-w-[290px] text-[12.5px] leading-relaxed text-[#6b7872]">
        Book an appointment and our care team will confirm the time with you.
      </p>
      <button
        type="button"
        onClick={onBook}
        className="mt-4 inline-flex h-11 w-full touch-manipulation cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#14544c] px-4 text-[13px] font-semibold text-white transition active:scale-[0.99]"
      >
        <PortalIcon name="calendar" className="h-4 w-4" />
        Book an appointment
      </button>
      <Link
        href="/contact"
        className="mt-2 inline-flex h-10 w-full items-center justify-center rounded-lg border border-[#d5dbd6] bg-white px-4 text-[12.5px] font-semibold text-[#374842] transition active:bg-[#f4f6f4]"
      >
        Contact our team
      </Link>
    </section>
  );
}

function MobilePrivacyCard() {
  return (
    <section className="rounded-xl border border-[#e1e5e1] bg-white p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#dbe6e1] bg-[#f1f6f4] text-[#14544c]">
          <PortalIcon name="shield" className="h-4 w-4" />
        </span>
        <div>
          <h2 className="text-[13px] font-semibold text-[#23352f]">
            Privacy and access
          </h2>
          <p className="mt-1 text-[11.5px] leading-relaxed text-[#5c6b65]">
            This portal shows your visit schedule and contact details only.
            Private care notes stay with your care team and are never shown
            here.
          </p>
        </div>
      </div>
    </section>
  );
}

function MobileAccountLinks({
  signingOut,
  onLogout,
}: {
  signingOut: boolean;
  onLogout: () => void;
}) {
  return (
    <section
      aria-label="Account and website"
      className="overflow-hidden rounded-xl border border-[#e1e5e1] bg-white"
    >
      <Link
        href="/"
        className="flex items-center gap-3 px-4 py-3.5 transition active:bg-[#f8f9f8]"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#e1e5e1] bg-[#f6f7f6] text-[#56645e]">
          <PortalIcon name="external" className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1 text-[13px] font-semibold text-[#23352f]">
          Main website
        </span>
        <PortalIcon
          name="arrowUpRight"
          className="h-4 w-4 shrink-0 text-[#98a29e]"
        />
      </Link>
      <div className="mx-4 h-px bg-[#edf0ed]" />
      <button
        type="button"
        onClick={onLogout}
        disabled={signingOut}
        className="flex w-full touch-manipulation cursor-pointer items-center gap-3 px-4 py-3.5 text-left transition active:bg-[#f8f9f8] disabled:cursor-default disabled:opacity-60"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#f0dcd8] bg-[#fdf5f4] text-[#a04438]">
          <PortalIcon name="logout" className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1 text-[13px] font-semibold text-[#23352f]">
          {signingOut ? "Signing out..." : "Sign out"}
        </span>
        <PortalIcon
          name="arrowRight"
          className="h-4 w-4 shrink-0 text-[#98a29e]"
        />
      </button>
    </section>
  );
}

function MobileHomeView({
  data,
  onRequestChange,
  onBook,
  onSelectTab,
}: {
  data: PortalDashboardData;
  onRequestChange: (
    appointment: PortalAppointment,
    kind: "reschedule" | "cancellation",
  ) => void;
  onBook: () => void;
  onSelectTab: (tab: MobileTab) => void;
}) {
  const nextVisit = data.upcoming[0] ?? null;
  const moreVisits = data.upcoming.slice(1, 3);

  return (
    <div className="space-y-4">
      {!data.contact.clientLinked && <MobileUnlinkedNotice />}

      {nextVisit ? (
        <MobileVisitCard
          featured
          appointment={nextVisit}
          onRequestChange={onRequestChange}
        />
      ) : (
        <MobileEmptyNextVisit onBook={onBook} />
      )}

      {nextVisit && (
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onBook}
            className="inline-flex h-[52px] touch-manipulation cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#d5dbd6] bg-white px-3 text-[12.5px] font-semibold text-[#23352f] transition active:scale-[0.98] active:bg-[#f4f6f4]"
          >
            <PortalIcon name="calendar" className="h-4 w-4 text-[#14544c]" />
            Book appointment
          </button>
          <button
            type="button"
            onClick={() => onSelectTab("help")}
            className="inline-flex h-[52px] touch-manipulation cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#d5dbd6] bg-white px-3 text-[12.5px] font-semibold text-[#23352f] transition active:scale-[0.98] active:bg-[#f4f6f4]"
          >
            <PortalIcon name="phone" className="h-4 w-4 text-[#14544c]" />
            Contact team
          </button>
        </div>
      )}

      {moreVisits.length > 0 && (
        <section aria-labelledby="mobile-coming-up-heading" className="pt-1">
          <div className="flex items-center justify-between gap-3 px-0.5">
            <h2
              id="mobile-coming-up-heading"
              className="text-[14px] font-semibold tracking-[-0.01em] text-[#13231e]"
            >
              Coming up
            </h2>
            <button
              type="button"
              onClick={() => onSelectTab("visits")}
              className="inline-flex min-h-9 touch-manipulation cursor-pointer items-center gap-1 rounded-lg px-1 text-[12px] font-semibold text-[#14544c] active:opacity-70"
            >
              View all ({data.upcoming.length})
              <PortalIcon name="arrowRight" className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-2 space-y-2.5">
            {moreVisits.map((appointment) => (
              <MobileVisitPreviewRow
                key={appointment.id}
                appointment={appointment}
                onOpen={() => onSelectTab("visits")}
              />
            ))}
          </div>
        </section>
      )}

      <MobilePrivacyCard />

      <section className="flex items-center justify-between gap-3 rounded-xl border border-[#e1e5e1] bg-white p-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#dbe6e1] bg-[#f1f6f4] text-[#14544c]">
            <PortalIcon name="help" className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-[#23352f]">
              Need a hand?
            </p>
            <p className="mt-0.5 truncate text-[11.5px] text-[#74827c]">
              Visit changes, account help and support.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onSelectTab("help")}
          className="inline-flex h-9 shrink-0 touch-manipulation cursor-pointer items-center justify-center rounded-lg border border-[#d5dbd6] bg-white px-3 text-[12px] font-semibold text-[#23352f] transition active:scale-[0.98] active:bg-[#f4f6f4]"
        >
          Get help
        </button>
      </section>
    </div>
  );
}

function MobileVisitsView({
  data,
  onRequestChange,
  onBook,
}: {
  data: PortalDashboardData;
  onRequestChange: (
    appointment: PortalAppointment,
    kind: "reschedule" | "cancellation",
  ) => void;
  onBook: () => void;
}) {
  const [segment, setSegment] = useState<VisitsSegment>("upcoming");
  const [showAllPast, setShowAllPast] = useState(false);
  const visiblePast = showAllPast ? data.past : data.past.slice(0, 5);

  return (
    <div>
      <div
        role="group"
        aria-label="Visit list"
        className="flex items-center gap-1 rounded-xl border border-[#e1e5e1] bg-white p-1"
      >
        <button
          type="button"
          onClick={() => setSegment("upcoming")}
          aria-pressed={segment === "upcoming"}
          className={`inline-flex h-10 flex-1 touch-manipulation cursor-pointer items-center justify-center gap-1.5 rounded-lg text-[12.5px] font-semibold transition ${
            segment === "upcoming"
              ? "bg-[#14544c] text-white"
              : "text-[#56645e] active:bg-[#f4f6f4]"
          }`}
        >
          Upcoming
          <span
            className={`rounded px-1.5 py-0.5 text-[10px] leading-none ${
              segment === "upcoming"
                ? "bg-white/15 text-white"
                : "bg-[#f1f3f1] text-[#6b7872]"
            }`}
          >
            {data.upcoming.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setSegment("past")}
          aria-pressed={segment === "past"}
          className={`inline-flex h-10 flex-1 touch-manipulation cursor-pointer items-center justify-center gap-1.5 rounded-lg text-[12.5px] font-semibold transition ${
            segment === "past"
              ? "bg-[#14544c] text-white"
              : "text-[#56645e] active:bg-[#f4f6f4]"
          }`}
        >
          History
          <span
            className={`rounded px-1.5 py-0.5 text-[10px] leading-none ${
              segment === "past"
                ? "bg-white/15 text-white"
                : "bg-[#f1f3f1] text-[#6b7872]"
            }`}
          >
            {data.past.length}
          </span>
        </button>
      </div>

      {segment === "upcoming" ? (
        data.upcoming.length > 0 ? (
          <div className="mt-4 space-y-3">
            {data.upcoming.map((appointment) => (
              <MobileVisitCard
                key={appointment.id}
                appointment={appointment}
                onRequestChange={onRequestChange}
              />
            ))}
            <button
              type="button"
              onClick={onBook}
              className="inline-flex h-11 w-full touch-manipulation cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#d5dbd6] bg-white px-4 text-[12.5px] font-semibold text-[#23352f] transition active:scale-[0.99] active:bg-[#f4f6f4]"
            >
              <PortalIcon name="calendar" className="h-4 w-4 text-[#14544c]" />
              Book another appointment
            </button>
          </div>
        ) : (
          <div className="mt-4 rounded-2xl border border-dashed border-[#cfd7d1] bg-white px-5 py-8 text-center">
            <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg border border-[#dbe5e0] bg-[#f1f6f4] text-[#14544c]">
              <PortalIcon name="calendar" className="h-5 w-5" />
            </span>
            <p className="mt-3 text-[14px] font-semibold text-[#23352f]">
              No upcoming visits
            </p>
            <p className="mx-auto mt-1 max-w-[270px] text-[12px] leading-relaxed text-[#6b7872]">
              Book an appointment and our care team will confirm the time with
              you.
            </p>
            <button
              type="button"
              onClick={onBook}
              className="mt-4 inline-flex h-11 w-full touch-manipulation cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#14544c] px-4 text-[13px] font-semibold text-white transition active:scale-[0.99]"
            >
              <PortalIcon name="calendar" className="h-4 w-4" />
              Book an appointment
            </button>
            <Link
              href="/contact"
              className="mt-2 inline-flex h-10 w-full items-center justify-center rounded-lg border border-[#d5dbd6] bg-white px-4 text-[12.5px] font-semibold text-[#374842] transition active:bg-[#f4f6f4]"
            >
              Contact our team
            </Link>
          </div>
        )
      ) : data.past.length > 0 ? (
        <div className="mt-4">
          <ul className="divide-y divide-[#edf0ed] overflow-hidden rounded-xl border border-[#e1e5e1] bg-white">
            {visiblePast.map((appointment) => (
              <PastVisitRow key={appointment.id} appointment={appointment} />
            ))}
          </ul>
          {data.past.length > 5 && (
            <button
              type="button"
              onClick={() => setShowAllPast((value) => !value)}
              className="mt-3 inline-flex min-h-10 touch-manipulation cursor-pointer items-center gap-1.5 px-1 text-[12.5px] font-semibold text-[#14544c] active:opacity-70"
            >
              {showAllPast
                ? "Show fewer visits"
                : `Show all ${data.past.length} visits`}
              <PortalIcon
                name="chevronDown"
                className={`h-3.5 w-3.5 transition-transform ${
                  showAllPast ? "rotate-180" : ""
                }`}
              />
            </button>
          )}
        </div>
      ) : (
        <div className="mt-4 rounded-2xl border border-dashed border-[#cfd7d1] bg-white px-5 py-8 text-center">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg border border-[#e1e5e1] bg-[#f5f7f5] text-[#5b6963]">
            <PortalIcon name="clock" className="h-5 w-5" />
          </span>
          <p className="mt-3 text-[14px] font-semibold text-[#23352f]">
            No past visits yet
          </p>
          <p className="mx-auto mt-1 max-w-[270px] text-[12px] leading-relaxed text-[#6b7872]">
            Completed and cancelled visits will appear here.
          </p>
        </div>
      )}
    </div>
  );
}

function MobileDetailsView({
  initialUser,
  data,
  signingOut,
  onLogout,
  onContactUpdated,
  onUnauthorized,
}: {
  initialUser: PortalUser;
  data: PortalDashboardData;
  signingOut: boolean;
  onLogout: () => void;
  onContactUpdated: (contact: PortalContact, message: string) => void;
  onUnauthorized: () => void;
}) {
  const displayName = data.contact.name || initialUser.name;

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-[#e1e5e1] bg-white p-4">
        <div className="flex items-center gap-3.5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#14544c] text-[14px] font-semibold text-white">
            {initialsOf(displayName)}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[17px] font-semibold tracking-[-0.015em] text-[#13231e]">
              {displayName}
            </h2>
            <p className="mt-0.5 truncate text-[12px] text-[#74827c]">
              {initialUser.email}
            </p>
            {(data.contact.serviceName || data.contact.clientSinceLabel) && (
              <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
                {data.contact.serviceName && (
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-[#dbe6e1] bg-[#f1f6f4] px-2 py-1 text-[10.5px] font-semibold text-[#14544c]">
                    <PortalIcon name="heart" className="h-3 w-3" />
                    {data.contact.serviceName}
                  </span>
                )}
                {data.contact.clientSinceLabel && (
                  <span className="text-[10.5px] text-[#7e8b85]">
                    {data.contact.clientSinceLabel}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      <PortalContactCard
        contact={data.contact}
        idPrefix="portal-contact-mobile"
        onUpdated={onContactUpdated}
        onUnauthorized={onUnauthorized}
      />

      <MobilePrivacyCard />
      <MobileAccountLinks signingOut={signingOut} onLogout={onLogout} />
    </div>
  );
}

function MobileHelpView({
  signingOut,
  onLogout,
  onBook,
}: {
  signingOut: boolean;
  onLogout: () => void;
  onBook: () => void;
}) {
  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-[#e1e5e1] bg-white p-5">
        <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#dbe6e1] bg-[#f1f6f4] text-[#14544c]">
          <PortalIcon name="help" className="h-5 w-5" />
        </span>
        <h2 className="mt-3.5 text-[19px] leading-tight font-semibold tracking-[-0.015em] text-[#13231e]">
          How can we help?
        </h2>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#5c6b65]">
          Our care team can help with visit changes, account questions or
          anything else you need.
        </p>
        <Link
          href="/contact"
          className="mt-4 flex h-11 touch-manipulation items-center justify-center gap-2 rounded-lg bg-[#14544c] px-4 text-[13px] font-semibold text-white transition active:scale-[0.99]"
        >
          Contact our team
          <PortalIcon name="arrowRight" className="h-4 w-4" />
        </Link>
        <button
          type="button"
          onClick={onBook}
          className="mt-2 inline-flex h-11 w-full touch-manipulation cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#d5dbd6] bg-white px-4 text-[12.5px] font-semibold text-[#23352f] transition active:scale-[0.99] active:bg-[#f4f6f4]"
        >
          <PortalIcon name="calendar" className="h-4 w-4 text-[#14544c]" />
          Book an appointment
        </button>
        <p className="mt-3 text-center text-[11px] leading-relaxed text-[#7b8781]">
          For urgent concerns, please contact our team directly rather than
          waiting for a portal request.
        </p>
      </section>

      <MobilePrivacyCard />
      <MobileAccountLinks signingOut={signingOut} onLogout={onLogout} />
    </div>
  );
}

export default function PortalMobileDashboard({
  initialUser,
  data,
  loading,
  loadError,
  signingOut,
  onRetry,
  onLogout,
  onRequestChange,
  onBook,
  onContactUpdated,
  onUnauthorized,
}: PortalMobileDashboardProps) {
  const [mobileTab, setMobileTab] = useState<MobileTab>("home");

  const displayName = data?.contact.name || initialUser.name;
  const firstName = data?.contact.firstName || initialUser.firstName;
  const pendingRequestCount = data
    ? data.upcoming.filter((appointment) => appointment.pendingRequest).length
    : 0;

  const selectTab = (tab: MobileTab) => {
    setMobileTab(tab);
    window.scrollTo(0, 0);
  };

  const header =
    mobileTab === "home"
      ? {
          eyebrow: "Client portal",
          title: `Welcome back, ${firstName}`,
          subtitle:
            "Review your visits, request appointments and keep your details current.",
        }
      : mobileTab === "visits"
        ? {
            eyebrow: "Your schedule",
            title: "Your visits",
            subtitle:
              "Upcoming appointments and visit history at a glance.",
          }
        : mobileTab === "details"
          ? {
              eyebrow: "Account",
              title: "Your details",
              subtitle:
                "Keep your contact information up to date for our care team.",
            }
          : {
              eyebrow: "Support",
              title: "Help and support",
              subtitle:
                "Visit changes, account questions or anything else — our team is here.",
            };

  return (
    <div className="md:hidden">
      <header className="bg-[#123f3b] text-white">
        <div
          className="mx-auto w-full max-w-[560px] px-5 pb-5"
          style={{ paddingTop: "max(0.9rem, env(safe-area-inset-top))" }}
        >
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => selectTab("home")}
              aria-label="Sydney Care client portal home"
              className="flex touch-manipulation items-center gap-2.5 text-left"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10">
                <svg viewBox="0 0 44 48" className="h-[22px] w-[20px]" fill="none">
                  <circle cx="15" cy="11" r="4.5" fill="#f4f6f4" />
                  <path
                    d="M5 17C8 24 14 27 22 25C25 24 28 21 30 18C27 25 20 29 13 28C8 27 5 22 5 17Z"
                    fill="#f4f6f4"
                  />
                  <path
                    d="M32 14C26 21 20 31 18 44H24C25 33 29 23 35 16L32 14Z"
                    fill="#9bb8ab"
                  />
                </svg>
              </span>
              <span className="flex flex-col leading-none">
                <span className="text-[17px] font-semibold tracking-[-0.02em] text-white">
                  Sydney Care
                </span>
                <span className="mt-1 text-[8.5px] font-semibold tracking-[0.12em] text-white/55 uppercase">
                  Client portal
                </span>
              </span>
            </button>

            <div className="flex items-center gap-2">
              {data && (
                <button
                  type="button"
                  onClick={onBook}
                  className="inline-flex h-9 touch-manipulation cursor-pointer items-center gap-1.5 rounded-lg bg-white/10 px-2.5 text-[11.5px] font-semibold text-white transition active:scale-[0.97] active:bg-white/15"
                >
                  <PortalIcon name="calendar" className="h-3.5 w-3.5" />
                  Book
                </button>
              )}
              <button
                type="button"
                onClick={() => selectTab("details")}
                disabled={!data}
                aria-label="Open your details"
                className={`flex h-9 w-9 touch-manipulation items-center justify-center rounded-full bg-white/10 text-[11px] font-semibold text-white transition active:scale-95 disabled:opacity-60 ${
                  mobileTab === "details" ? "ring-2 ring-white/40" : ""
                }`}
              >
                {initialsOf(displayName)}
              </button>
            </div>
          </div>

          <div className="mt-5">
            <p className="text-[10px] font-semibold tracking-[0.1em] text-white/55 uppercase">
              {header.eyebrow}
            </p>
            <h1 className="mt-1.5 max-w-[330px] text-[24px] leading-[1.15] font-semibold tracking-[-0.02em] text-white">
              {header.title}
            </h1>
            <p className="mt-1.5 max-w-[350px] text-[12.5px] leading-relaxed text-white/65">
              {header.subtitle}
            </p>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-[560px] bg-[#f4f5f2] px-4 pt-4 pb-[calc(6.5rem_+_env(safe-area-inset-bottom))]">
        {loading && !data ? (
          <MobileSkeleton />
        ) : loadError && !data ? (
          <MobileErrorCard
            message={loadError}
            signingOut={signingOut}
            onRetry={onRetry}
            onLogout={onLogout}
          />
        ) : data ? (
          <div key={mobileTab} className="portal-rise-in">
            {mobileTab === "home" && (
              <MobileHomeView
                data={data}
                onRequestChange={onRequestChange}
                onBook={onBook}
                onSelectTab={selectTab}
              />
            )}
            {mobileTab === "visits" && (
              <MobileVisitsView
                data={data}
                onRequestChange={onRequestChange}
                onBook={onBook}
              />
            )}
            {mobileTab === "details" && (
              <MobileDetailsView
                initialUser={initialUser}
                data={data}
                signingOut={signingOut}
                onLogout={onLogout}
                onContactUpdated={onContactUpdated}
                onUnauthorized={onUnauthorized}
              />
            )}
            {mobileTab === "help" && (
              <MobileHelpView
                signingOut={signingOut}
                onLogout={onLogout}
                onBook={onBook}
              />
            )}
          </div>
        ) : null}
      </main>

      {data && (
        <nav
          aria-label="Portal sections"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-[#e1e5e1] bg-white/95 shadow-[0_-6px_24px_rgba(18,63,59,0.06)] backdrop-blur-xl"
        >
          <div
            className="mx-auto grid w-full max-w-[560px] grid-cols-4 gap-1 px-3 pt-1.5"
            style={{
              paddingBottom: "max(0.4rem, env(safe-area-inset-bottom))",
            }}
          >
            {MOBILE_NAV.map((item) => {
              const active = mobileTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => selectTab(item.key)}
                  aria-current={active ? "page" : undefined}
                  className="group flex min-h-[54px] touch-manipulation cursor-pointer flex-col items-center justify-center gap-1 rounded-lg px-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14544c]/30"
                >
                  <span
                    className={`relative flex h-8 w-11 items-center justify-center rounded-lg transition-colors duration-150 ${
                      active
                        ? "bg-[#eaf2ef] text-[#14544c]"
                        : "text-[#7b8781] group-active:bg-[#f2f4f2]"
                    }`}
                  >
                    <PortalIcon
                      name={item.icon}
                      className="h-[19px] w-[19px]"
                    />
                    {item.key === "visits" && pendingRequestCount > 0 && (
                      <span className="absolute top-0.5 right-1.5 flex h-[15px] min-w-[15px] items-center justify-center rounded-full bg-[#b7791f] px-1 text-[8.5px] leading-none font-bold text-white ring-2 ring-white">
                        {pendingRequestCount}
                      </span>
                    )}
                  </span>
                  <span
                    className={`text-[10px] leading-none font-semibold ${
                      active ? "text-[#14544c]" : "text-[#7b8781]"
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
