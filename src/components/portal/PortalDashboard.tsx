"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  ApiError,
  errorMessage,
  portalGetDashboard,
  portalLogout,
  type PortalAppointment,
  type PortalChangeRequest,
  type PortalContact,
  type PortalDashboardData,
  type PortalUser,
} from "@/lib/portal";
import BookingDialog from "./BookingDialog";
import ChangeRequestDialog from "./ChangeRequestDialog";
import PortalBrand from "./PortalBrand";
import PortalContactCard from "./PortalContactCard";
import PortalMobileDashboard from "./PortalMobileDashboard";
import { PastVisitRow, UpcomingVisitCard } from "./PortalVisitCard";
import PortalIcon from "./icons";

interface PortalDashboardProps {
  initialUser: PortalUser;
}

interface ToastState {
  message: string;
  tone: "success" | "error";
}

type ModalState = {
  appointment: PortalAppointment;
  kind: "reschedule" | "cancellation";
};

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

function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading your client portal...</span>
      <div className="flex items-end justify-between gap-4">
        <div className="space-y-2.5">
          <div className="h-3 w-24 animate-pulse rounded bg-[#e4e8e4]" />
          <div className="h-8 w-64 animate-pulse rounded-lg bg-[#e7eae7]" />
          <div className="h-4 w-80 animate-pulse rounded bg-[#edf0ed]" />
        </div>
        <div className="h-11 w-40 animate-pulse rounded-lg bg-[#dfe7e3]" />
      </div>
      <div className="mt-6 grid grid-cols-3 divide-x divide-[#eef0ee] overflow-hidden rounded-xl border border-[#e1e5e1] bg-white">
        {[0, 1, 2].map((item) => (
          <div key={item} className="space-y-2.5 px-5 py-4">
            <div className="h-3 w-24 animate-pulse rounded bg-[#e8ece8]" />
            <div className="h-7 w-12 animate-pulse rounded bg-[#e3e7e3]" />
            <div className="h-3 w-32 animate-pulse rounded bg-[#eef0ee]" />
          </div>
        ))}
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_350px]">
        <div className="space-y-4">
          <div className="h-5 w-36 animate-pulse rounded bg-[#e4e8e4]" />
          <div className="h-40 animate-pulse rounded-xl border border-[#e8ebe8] bg-white" />
          <div className="h-40 animate-pulse rounded-xl border border-[#e8ebe8] bg-white" />
          <div className="h-24 animate-pulse rounded-xl border border-[#e8ebe8] bg-white/70" />
        </div>
        <div className="space-y-5">
          <div className="h-[300px] animate-pulse rounded-xl border border-[#e8ebe8] bg-white" />
          <div className="h-[130px] animate-pulse rounded-xl border border-[#e8ebe8] bg-white" />
        </div>
      </div>
    </div>
  );
}

export default function PortalDashboard({ initialUser }: PortalDashboardProps) {
  const router = useRouter();
  const [data, setData] = useState<PortalDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [modal, setModal] = useState<ModalState | null>(null);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [showAllPast, setShowAllPast] = useState(false);

  useEffect(() => {
    let cancelled = false;
    portalGetDashboard()
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setLoadError(null);
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        if (caught instanceof ApiError && caught.status === 401) {
          router.replace("/portal/login");
          router.refresh();
          return;
        }
        setLoadError(errorMessage(caught));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadToken, router]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleUnauthorized = useCallback(() => {
    router.replace("/portal/login");
    router.refresh();
  }, [router]);

  const closeModal = useCallback(() => setModal(null), []);
  const closeBooking = useCallback(() => setBookingOpen(false), []);

  const handleLogout = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await portalLogout();
      router.replace("/portal/login");
      router.refresh();
    } catch (caught: unknown) {
      setSigningOut(false);
      if (caught instanceof ApiError && caught.status === 401) {
        handleUnauthorized();
        return;
      }
      setToast({ message: errorMessage(caught), tone: "error" });
    }
  };

  const handleContactUpdated = (contact: PortalContact, message: string) => {
    setData((previous) =>
      previous ? { ...previous, contact } : previous,
    );
    setToast({ message, tone: "success" });
  };

  const handleRequestSubmitted = useCallback(
    (request: PortalChangeRequest, message: string) => {
      const appointmentId = modal?.appointment.id;
      if (appointmentId) {
        setData((previous) =>
          previous
            ? {
                ...previous,
                upcoming: previous.upcoming.map((appointment) =>
                  appointment.id === appointmentId
                    ? {
                        ...appointment,
                        canRequestChange: false,
                        pendingRequest: request,
                      }
                    : appointment,
                ),
              }
            : previous,
        );
      }
      setToast({ message, tone: "success" });
      setModal(null);
    },
    [modal],
  );

  const handleBooked = useCallback(
    (appointment: PortalAppointment, message: string) => {
      setData((previous) => {
        if (!previous) return previous;
        const exists = previous.upcoming.some(
          (visit) => visit.id === appointment.id,
        );
        const upcoming = exists
          ? previous.upcoming
          : [...previous.upcoming, appointment].sort(
              (a, b) =>
                new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
            );
        return {
          ...previous,
          contact: { ...previous.contact, clientLinked: true },
          upcoming,
        };
      });
      setBookingOpen(false);
      setToast({ message, tone: "success" });
    },
    [],
  );

  const handleRetry = () => {
    setLoadError(null);
    setLoading(true);
    setReloadToken((value) => value + 1);
  };

  const displayName = data?.contact.name ?? initialUser.name;
  const firstName = data?.contact.firstName ?? initialUser.firstName;
  const visiblePast = data
    ? showAllPast
      ? data.past
      : data.past.slice(0, 5)
    : [];
  const pendingRequestCount = data
    ? data.upcoming.filter((appointment) => appointment.pendingRequest).length
    : 0;

  return (
    <div className="min-h-screen bg-[#f4f5f2] text-[#172721]">
      <PortalMobileDashboard
        initialUser={initialUser}
        data={data}
        loading={loading}
        loadError={loadError}
        signingOut={signingOut}
        onRetry={handleRetry}
        onLogout={handleLogout}
        onRequestChange={(appointment, kind) =>
          setModal({ appointment, kind })
        }
        onBook={() => setBookingOpen(true)}
        onContactUpdated={handleContactUpdated}
        onUnauthorized={handleUnauthorized}
      />

      <header className="sticky top-0 z-30 hidden border-b border-[#e1e5e1] bg-white md:block">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-8">
            <PortalBrand href="/portal" showPortalTag />
            <nav
              aria-label="Portal sections"
              className="hidden items-center gap-6 text-[13px] font-medium text-[#56645e] lg:flex"
            >
              <a href="#overview" className="transition-colors hover:text-[#14544c]">
                Overview
              </a>
              <a href="#visits" className="transition-colors hover:text-[#14544c]">
                Visits
              </a>
              <a href="#history" className="transition-colors hover:text-[#14544c]">
                History
              </a>
              <a href="#details" className="transition-colors hover:text-[#14544c]">
                Details
              </a>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="hidden items-center gap-2.5 border-r border-[#e7eae7] pr-3.5 xl:flex">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#eaf2ef] text-[11px] font-semibold text-[#14544c]">
                {initialsOf(displayName)}
              </span>
              <div className="leading-tight">
                <p className="max-w-[140px] truncate text-[12px] font-semibold text-[#23352f]">
                  {displayName}
                </p>
                <p className="mt-0.5 max-w-[160px] truncate text-[10.5px] text-[#74827c]">
                  {initialUser.email}
                </p>
              </div>
            </div>

            <Link
              href="/"
              className="hidden h-9 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-semibold text-[#56645e] transition-colors hover:bg-[#f2f4f2] lg:inline-flex"
            >
              Main website
              <PortalIcon name="external" className="h-3.5 w-3.5" />
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              disabled={signingOut}
              className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#d9dedb] bg-white px-3 text-[12px] font-semibold text-[#374842] transition-colors hover:bg-[#f4f6f4] disabled:cursor-default disabled:opacity-60"
            >
              <PortalIcon name="logout" className="h-3.5 w-3.5" />
              <span>{signingOut ? "Signing out..." : "Sign out"}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto hidden w-full max-w-[1200px] px-6 py-8 pb-16 md:block lg:px-8">
        {loading && !data ? (
          <DashboardSkeleton />
        ) : loadError && !data ? (
          <div className="mx-auto mt-8 max-w-[460px] rounded-xl border border-[#e1e5e1] bg-white p-7 text-center">
            <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg border border-[#f3d4d0] bg-[#fdf1f0] text-[#a1281e]">
              <PortalIcon name="alert" className="h-5 w-5" />
            </span>
            <h1 className="mt-4 text-[21px] leading-tight font-semibold tracking-[-0.015em] text-[#13231e]">
              We couldn&apos;t load your portal
            </h1>
            <p className="mt-2 text-[13px] leading-relaxed text-[#5c6b65]">
              {loadError}
            </p>
            <div className="mt-5 flex flex-col justify-center gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={handleRetry}
                className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#14544c] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#0f423c]"
              >
                <PortalIcon name="refresh" className="h-4 w-4" />
                Try again
              </button>
              <Link
                href="/contact"
                className="inline-flex h-10 items-center justify-center rounded-lg border border-[#d5dbd6] bg-white px-4 text-[13px] font-semibold text-[#374842] transition-colors hover:bg-[#f4f6f4]"
              >
                Contact support
              </Link>
            </div>
          </div>
        ) : data ? (
          <>
            <section
              id="overview"
              className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between"
            >
              <div className="min-w-0">
                <p className="text-[11px] font-semibold tracking-[0.08em] text-[#6b7872] uppercase">
                  Client portal
                </p>
                <h1 className="mt-1 text-[28px] leading-tight font-semibold tracking-[-0.02em] text-[#13231e] sm:text-[30px]">
                  Welcome back, {firstName}
                </h1>
                <p className="mt-1.5 max-w-[560px] text-[13.5px] leading-relaxed text-[#5c6b65]">
                  Review your upcoming visits, request appointments and keep
                  your contact details current.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBookingOpen(true)}
                className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#14544c] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#0f423c]"
              >
                <PortalIcon name="calendar" className="h-4 w-4" />
                Book appointment
              </button>
            </section>

            {!data.contact.clientLinked && (
              <div className="mt-5 flex flex-col gap-3 rounded-xl border border-[#eadbb8] border-l-4 border-l-[#bf8a22] bg-[#fdfaf2] p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <PortalIcon
                    name="alert"
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#946812]"
                  />
                  <div>
                    <p className="text-[13px] font-semibold text-[#654407]">
                      Your account is ready to book
                    </p>
                    <p className="mt-0.5 max-w-[680px] text-[12.5px] leading-relaxed text-[#7a5e26]">
                      We haven&apos;t found an existing care record for this
                      email yet. You can request an appointment now and
                      we&apos;ll link it to your account, or contact our team if
                      you already receive support from us.
                    </p>
                  </div>
                </div>
                <Link
                  href="/contact"
                  className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#dfc997] bg-white px-3 text-[12px] font-semibold text-[#6f4a09] transition-colors hover:bg-[#fffdf8]"
                >
                  Contact our team
                  <PortalIcon name="arrowRight" className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}

            <section
              aria-label="Account summary"
              className="mt-6 grid grid-cols-3 divide-x divide-[#e7eae7] overflow-hidden rounded-xl border border-[#e1e5e1] bg-white"
            >
              <div className="px-5 py-4">
                <p className="text-[10.5px] font-semibold tracking-[0.07em] text-[#6b7872] uppercase">
                  Upcoming visits
                </p>
                <p className="mt-1.5 text-[24px] leading-none font-semibold tracking-[-0.02em] text-[#13231e]">
                  {data.upcoming.length}
                </p>
                <p className="mt-1.5 text-[11.5px] leading-snug text-[#74827c]">
                  Scheduled or awaiting confirmation
                </p>
              </div>
              <div className="px-5 py-4">
                <p className="text-[10.5px] font-semibold tracking-[0.07em] text-[#6b7872] uppercase">
                  Change requests
                </p>
                <p className="mt-1.5 text-[24px] leading-none font-semibold tracking-[-0.02em] text-[#13231e]">
                  {pendingRequestCount}
                </p>
                <p className="mt-1.5 text-[11.5px] leading-snug text-[#74827c]">
                  Awaiting care team review
                </p>
              </div>
              <div className="px-5 py-4">
                <p className="text-[10.5px] font-semibold tracking-[0.07em] text-[#6b7872] uppercase">
                  Visit history
                </p>
                <p className="mt-1.5 text-[24px] leading-none font-semibold tracking-[-0.02em] text-[#13231e]">
                  {data.past.length}
                </p>
                <p className="mt-1.5 text-[11.5px] leading-snug text-[#74827c]">
                  Completed and cancelled visits
                </p>
              </div>
            </section>

            <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_350px]">
              <div className="min-w-0 space-y-8">
                <section id="visits" aria-labelledby="upcoming-heading">
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <h2
                        id="upcoming-heading"
                        className="text-[19px] leading-tight font-semibold tracking-[-0.015em] text-[#13231e]"
                      >
                        Upcoming visits
                      </h2>
                      <p className="mt-1 text-[13px] leading-relaxed text-[#5c6b65]">
                        Visit details and change requests. Changes are reviewed
                        by our care team before anything moves.
                      </p>
                    </div>
                    {data.upcoming.length > 0 && (
                      <span className="text-[11.5px] font-medium text-[#6b7872]">
                        {data.upcoming.length}{" "}
                        {data.upcoming.length === 1 ? "visit" : "visits"}
                        {pendingRequestCount > 0
                          ? ` · ${pendingRequestCount} awaiting review`
                          : ""}
                      </span>
                    )}
                  </div>

                  <div className="mt-4 space-y-3">
                    {data.upcoming.length > 0 ? (
                      data.upcoming.map((appointment) => (
                        <UpcomingVisitCard
                          key={appointment.id}
                          appointment={appointment}
                          onRequestChange={(visit, kind) =>
                            setModal({ appointment: visit, kind })
                          }
                        />
                      ))
                    ) : (
                      <div className="rounded-xl border border-dashed border-[#cfd7d1] bg-white px-6 py-10 text-center">
                        <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-[#dbe5e0] bg-[#f1f6f4] text-[#14544c]">
                          <PortalIcon name="calendar" className="h-5 w-5" />
                        </span>
                        <p className="mt-3 text-[14px] font-semibold text-[#23352f]">
                          No upcoming visits
                        </p>
                        <p className="mx-auto mt-1 max-w-[380px] text-[12.5px] leading-relaxed text-[#6b7872]">
                          Book an appointment and our care team will confirm
                          the details with you. You can also contact us directly
                          for urgent support.
                        </p>
                        <div className="mt-4 flex flex-col items-center justify-center gap-2 sm:flex-row">
                          <button
                            type="button"
                            onClick={() => setBookingOpen(true)}
                            className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#14544c] px-4 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#0f423c]"
                          >
                            <PortalIcon name="calendar" className="h-3.5 w-3.5" />
                            Book an appointment
                          </button>
                          <Link
                            href="/contact"
                            className="inline-flex h-10 items-center justify-center rounded-lg border border-[#d5dbd6] bg-white px-4 text-[12.5px] font-semibold text-[#374842] transition-colors hover:bg-[#f4f6f4]"
                          >
                            Contact our team
                          </Link>
                        </div>
                      </div>
                    )}
                  </div>
                </section>

                <section id="history" aria-labelledby="past-heading">
                  <div>
                    <h2
                      id="past-heading"
                      className="text-[19px] leading-tight font-semibold tracking-[-0.015em] text-[#13231e]"
                    >
                      Visit history
                    </h2>
                    <p className="mt-1 text-[13px] leading-relaxed text-[#5c6b65]">
                      Your completed and cancelled visits.
                    </p>
                  </div>

                  {data.past.length > 0 ? (
                    <>
                      <ul className="mt-4 divide-y divide-[#edf0ed] overflow-hidden rounded-xl border border-[#e1e5e1] bg-white">
                        {visiblePast.map((appointment) => (
                          <PastVisitRow
                            key={appointment.id}
                            appointment={appointment}
                          />
                        ))}
                      </ul>
                      {data.past.length > 5 && (
                        <button
                          type="button"
                          onClick={() => setShowAllPast((value) => !value)}
                          className="mt-3 inline-flex cursor-pointer items-center gap-1.5 text-[12.5px] font-semibold text-[#14544c] transition-colors hover:text-[#0f423c]"
                        >
                          {showAllPast
                            ? "Show fewer visits"
                            : `Show all ${data.past.length} visits`}
                          <PortalIcon
                            name="chevronDown"
                            className={`h-3.5 w-3.5 transition-transform ${showAllPast ? "rotate-180" : ""}`}
                          />
                        </button>
                      )}
                    </>
                  ) : (
                    <div className="mt-4 rounded-xl border border-[#e1e5e1] bg-white px-5 py-7 text-center text-[12.5px] text-[#74827c]">
                      No past visits to show yet.
                    </div>
                  )}
                </section>
              </div>

              <aside className="space-y-5">
                <div id="details">
                  <PortalContactCard
                    contact={data.contact}
                    onUpdated={handleContactUpdated}
                    onUnauthorized={handleUnauthorized}
                  />
                </div>

                <section className="rounded-xl border border-[#e1e5e1] bg-white p-5">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#dbe6e1] bg-[#f1f6f4] text-[#14544c]">
                      <PortalIcon name="shield" className="h-4 w-4" />
                    </span>
                    <h2 className="text-[13.5px] font-semibold text-[#23352f]">
                      Privacy and access
                    </h2>
                  </div>
                  <p className="mt-3 text-[12px] leading-relaxed text-[#5c6b65]">
                    This portal shows your visit schedule and contact details
                    only. Private care notes stay with your care team and are
                    never shown here.
                  </p>
                </section>

                <section className="rounded-xl border border-[#e1e5e1] bg-white p-5">
                  <h2 className="text-[13.5px] font-semibold text-[#23352f]">
                    Need support?
                  </h2>
                  <p className="mt-1.5 text-[12px] leading-relaxed text-[#5c6b65]">
                    Our care team can help with visit changes, account
                    questions or anything else you need.
                  </p>
                  <Link
                    href="/contact"
                    className="mt-4 flex h-10 items-center justify-center gap-2 rounded-lg border border-[#d5dbd6] bg-white px-4 text-[12.5px] font-semibold text-[#23352f] transition-colors hover:bg-[#f4f6f4]"
                  >
                    Contact our team
                    <PortalIcon name="arrowRight" className="h-3.5 w-3.5" />
                  </Link>
                  <p className="mt-3 text-[11px] leading-relaxed text-[#7b8781]">
                    For urgent concerns, please contact our team directly rather
                    than waiting for a portal request.
                  </p>
                </section>
              </aside>
            </div>
          </>
        ) : null}
      </main>

      {modal && (
        <ChangeRequestDialog
          appointment={modal.appointment}
          kind={modal.kind}
          onClose={closeModal}
          onSubmitted={handleRequestSubmitted}
          onUnauthorized={handleUnauthorized}
        />
      )}

      {bookingOpen && data && (
        <BookingDialog
          services={data.services}
          clientName={data.contact.name}
          onClose={closeBooking}
          onBooked={handleBooked}
          onUnauthorized={handleUnauthorized}
        />
      )}

      {toast && (
        <div className="pointer-events-none fixed inset-x-4 bottom-[calc(5.75rem_+_env(safe-area-inset-bottom))] z-[60] flex justify-center md:inset-x-auto md:right-6 md:bottom-6 md:justify-end">
          <div
            role="status"
            aria-live="polite"
            className={`portal-rise-in pointer-events-auto flex max-w-[420px] items-start gap-2.5 rounded-xl px-4 py-3 text-[12.5px] leading-relaxed font-medium text-white shadow-[0_16px_40px_rgba(16,42,39,0.24)] ${
              toast.tone === "success" ? "bg-[#14544c]" : "bg-[#8f2d21]"
            }`}
          >
            <PortalIcon
              name={toast.tone === "success" ? "check" : "alert"}
              className="mt-0.5 h-4 w-4 shrink-0"
            />
            <span>{toast.message}</span>
          </div>
        </div>
      )}
    </div>
  );
}
