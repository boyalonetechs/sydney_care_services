"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  APPOINTMENTS,
  CLIENTS,
  NOTIFICATIONS,
  REFERRALS,
  VIEW_LABELS,
  type AdminAppointment,
  type AdminReferral,
  type AdminView,
  type ReferralStatus,
} from "@/data/admin";
import AdminSidebar from "./AdminSidebar";
import AppointmentsView from "./AppointmentsView";
import ClientsView from "./ClientsView";
import ContentView from "./ContentView";
import Icon from "./icons";
import NewReferralDialog, { type NewReferralInput } from "./NewReferralDialog";
import OverviewView from "./OverviewView";
import ReferralsView from "./ReferralsView";
import ServicesView from "./ServicesView";
import { cn } from "./AdminUi";

type ReferralFilter = ReferralStatus | "All";

export default function AdminShell() {
  const [view, setView] = useState<AdminView>("overview");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [referrals, setReferrals] = useState<AdminReferral[]>(REFERRALS);
  const [appointments, setAppointments] =
    useState<AdminAppointment[]>(APPOINTMENTS);
  const [query, setQuery] = useState("");
  const [referralFilter, setReferralFilter] =
    useState<ReferralFilter>("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationsRead, setNotificationsRead] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  useEffect(() => {
    if (!mobileNavOpen) return;

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileNavOpen(false);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [mobileNavOpen]);

  const closeModal = useCallback(() => setModalOpen(false), []);

  const handleNavigate = (next: AdminView) => {
    setView(next);
    setMobileNavOpen(false);
    setNotificationsOpen(false);
    setQuery("");
    setReferralFilter("All");
  };

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setView("referrals");
    setReferralFilter("All");
    setNotificationsOpen(false);
  };

  const handleStatusChange = (ref: string, status: ReferralStatus) => {
    setReferrals((previous) =>
      previous.map((referral): AdminReferral =>
        referral.ref === ref ? { ...referral, status } : referral,
      ),
    );
    setToast(`${ref} moved to ${status}`);
  };

  const handleAddReferral = (input: NewReferralInput) => {
    const highestRef = referrals.reduce((max, referral) => {
      const numeric = Number.parseInt(referral.ref.replace("REF-", ""), 10);
      return Number.isFinite(numeric) && numeric > max ? numeric : max;
    }, 2040);
    const ref = `REF-${highestRef + 1}`;

    setReferrals((previous) => [
      {
        ref,
        ...input,
        received: "Just now",
        status: "New",
      },
      ...previous,
    ]);
    setModalOpen(false);
    setQuery("");
    setReferralFilter("All");
    setView("referrals");
    setToast(`Referral ${ref} added for ${input.client}`);
  };

  const confirmAppointment = (id: string) => {
    const target = appointments.find((appointment) => appointment.id === id);
    if (!target || target.status === "Confirmed") return;

    setAppointments((previous) =>
      previous.map((appointment): AdminAppointment =>
        appointment.id === id
          ? { ...appointment, status: "Confirmed" }
          : appointment,
      ),
    );
    setToast(`Visit confirmed for ${target.client}`);
  };

  const newReferralCount = referrals.filter(
    (referral) => referral.status === "New",
  ).length;
  const pendingCount = appointments.filter(
    (appointment) => appointment.status === "Pending",
  ).length;

  return (
    <div className="min-h-screen bg-admin-bg text-admin-secondary">
      <AdminSidebar
        view={view}
        onNavigate={handleNavigate}
        newReferralCount={newReferralCount}
        pendingCount={pendingCount}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex min-h-screen flex-col lg:pl-[232px] xl:pl-[256px]">
        <header className="sticky top-0 z-30 border-b border-admin-border bg-white/95 backdrop-blur-md">
          <div className="flex h-[60px] items-center justify-between gap-3 px-4 sm:px-6 lg:h-[56px] lg:px-5 xl:h-[60px] xl:px-8">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open navigation"
                aria-expanded={mobileNavOpen}
                aria-controls="admin-navigation"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[7px] border border-admin-border-strong bg-white text-admin-secondary transition-colors hover:bg-admin-subtle lg:hidden"
              >
                <Icon name="menu" className="h-[18px] w-[18px]" />
              </button>

              <nav
                aria-label="Breadcrumb"
                className="hidden min-w-0 items-center gap-2 sm:flex"
              >
                <span className="text-[12.5px] font-medium text-admin-muted lg:text-[11.5px] xl:text-[12.5px]">
                  Operations
                </span>
                <Icon
                  name="chevronRight"
                  className="h-3.5 w-3.5 shrink-0 text-admin-faint lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
                />
                <span className="truncate text-[13px] font-semibold text-admin-ink lg:text-[12px] xl:text-[13px]">
                  {VIEW_LABELS[view]}
                </span>
                <span className="ml-2 hidden items-center gap-1.5 border-l border-admin-border pl-3 text-[11.5px] text-admin-muted lg:inline-flex lg:text-[10.5px] xl:text-[11.5px]">
                  <Icon
                    name="calendar"
                    className="h-3.5 w-3.5 text-admin-faint lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
                  />
                  Monday, 28 December
                </span>
              </nav>

              <p className="truncate text-[14px] font-semibold text-admin-ink sm:hidden">
                {VIEW_LABELS[view]}
              </p>
            </div>

            <div className="flex items-center gap-2 lg:gap-1.5 xl:gap-2">
              <form
                role="search"
                onSubmit={handleSearchSubmit}
                className="relative hidden md:block"
              >
                <Icon
                  name="search"
                  className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-admin-faint lg:left-2 lg:h-3 lg:w-3 xl:left-2.5 xl:h-3.5 xl:w-3.5"
                />
                <input
                  type="text"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search referrals..."
                  aria-label="Search referrals"
                  className="h-9 w-[190px] rounded-[7px] border border-admin-border bg-admin-subtle pr-3 pl-8 text-[12px] text-admin-secondary placeholder:text-admin-faint transition-colors focus:border-brand-dark focus:bg-white focus:outline-none lg:h-8 lg:w-[150px] lg:pl-7 lg:text-[11px] xl:h-9 xl:w-[220px] xl:pl-8 xl:text-[12px]"
                />
              </form>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotificationsOpen((open) => !open)}
                  aria-label="Notifications"
                  aria-expanded={notificationsOpen}
                  className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-[7px] border border-admin-border bg-white text-admin-secondary transition-colors hover:bg-admin-subtle lg:h-8 lg:w-8 xl:h-9 xl:w-9"
                >
                  <Icon
                    name="bell"
                    className="h-4 w-4 lg:h-3.5 lg:w-3.5 xl:h-4 xl:w-4"
                  />
                  {!notificationsRead && (
                    <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[#b54708] ring-2 ring-white lg:top-1 lg:right-1 xl:top-1.5 xl:right-1.5" />
                  )}
                </button>

                {notificationsOpen && (
                  <>
                    <button
                      type="button"
                      aria-label="Close notifications"
                      onClick={() => setNotificationsOpen(false)}
                      className="fixed inset-0 z-30 cursor-default"
                    />
                    <div className="admin-rise-in absolute top-[calc(100%+10px)] right-0 z-40 w-[300px] overflow-hidden rounded-[10px] border border-admin-border bg-white shadow-[0_12px_32px_rgba(16,24,40,0.12)] sm:w-[330px]">
                      <div className="flex items-center justify-between border-b border-admin-divider px-4 py-3">
                        <p className="text-[12.5px] font-semibold text-admin-ink">
                          Notifications
                        </p>
                        <button
                          type="button"
                          onClick={() => setNotificationsRead(true)}
                          disabled={notificationsRead}
                          className="cursor-pointer text-[11px] font-semibold text-brand-dark transition-colors hover:text-brand-darkHover disabled:cursor-default disabled:text-admin-faint"
                        >
                          {notificationsRead ? "All caught up" : "Mark all read"}
                        </button>
                      </div>
                      <ul className="divide-y divide-admin-divider">
                        {NOTIFICATIONS.map((notification, index) => (
                          <li
                            key={notification.id}
                            className="flex items-start gap-2.5 px-4 py-3 transition-colors hover:bg-admin-subtle"
                          >
                            <span
                              className={cn(
                                "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px]",
                                index === 0
                                  ? "bg-[#fffaeb] text-[#b54708]"
                                  : index === 1
                                    ? "bg-[#fef3f2] text-[#b42318]"
                                    : "bg-[#eff8f6] text-[#164e4a]",
                              )}
                            >
                              <Icon
                                name={
                                  index === 0
                                    ? "referrals"
                                    : index === 1
                                      ? "clock"
                                      : "calendar"
                                }
                                className="h-3.5 w-3.5"
                              />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-[12px] font-semibold text-admin-ink">
                                {notification.title}
                              </p>
                              <p className="mt-0.5 text-[11px] leading-snug text-admin-muted">
                                {notification.body}
                              </p>
                              <p className="mt-1 text-[10px] text-admin-faint">
                                {notification.time}
                              </p>
                            </div>
                            {!notificationsRead && index === 0 && (
                              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#b54708]" />
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setModalOpen(true);
                  setNotificationsOpen(false);
                }}
                aria-label="New referral"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center gap-1.5 rounded-[7px] bg-brand-dark px-0 text-[12px] font-semibold text-white transition-colors hover:bg-brand-darkHover sm:w-auto sm:px-3.5 lg:h-8 lg:px-3 lg:text-[11px] xl:h-9 xl:px-3.5 xl:text-[12px]"
              >
                <Icon
                  name="plus"
                  className="h-4 w-4 lg:h-3.5 lg:w-3.5 xl:h-4 xl:w-4"
                />
                <span className="hidden sm:inline">New referral</span>
              </button>

              <div className="hidden items-center gap-2.5 border-l border-admin-border pl-3 lg:flex">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-dark text-[11px] font-semibold text-white lg:h-7 lg:w-7 lg:text-[10px] xl:h-8 xl:w-8 xl:text-[11px]">
                  AO
                </span>
                <div className="leading-tight">
                  <p className="text-[12px] font-semibold text-admin-ink lg:text-[11px] xl:text-[12px]">
                    Amara Okafor
                  </p>
                  <p className="mt-0.5 text-[10px] text-admin-muted lg:text-[9px] xl:text-[10px]">
                    Care Coordinator
                  </p>
                </div>
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pt-5 pb-12 sm:px-6 lg:px-5 lg:pt-4 lg:pb-10 xl:px-8 xl:pt-6 xl:pb-12">
          {view === "overview" && (
            <OverviewView
              referrals={referrals}
              appointments={appointments}
              onNavigate={handleNavigate}
            />
          )}

          {view === "referrals" && (
            <ReferralsView
              referrals={referrals}
              query={query}
              onQueryChange={setQuery}
              statusFilter={referralFilter}
              onStatusFilterChange={setReferralFilter}
              onStatusChange={handleStatusChange}
            />
          )}

          {view === "appointments" && (
            <AppointmentsView
              appointments={appointments}
              onConfirm={confirmAppointment}
            />
          )}

          {view === "clients" && <ClientsView clients={CLIENTS} />}

          {view === "services" && <ServicesView onNavigate={handleNavigate} />}

          {view === "content" && <ContentView />}
        </main>
      </div>

      {modalOpen && (
        <NewReferralDialog onClose={closeModal} onSubmit={handleAddReferral} />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="admin-rise-in fixed right-1/2 bottom-5 z-[80] flex max-w-[calc(100vw-2rem)] translate-x-1/2 items-center gap-2.5 rounded-[8px] bg-brand-dark px-3.5 py-2.5 text-[12px] font-medium text-white shadow-[0_12px_32px_rgba(16,24,40,0.22)] sm:right-6 sm:translate-x-0 lg:gap-2 lg:px-3 lg:py-2 lg:text-[11px] xl:gap-2.5 xl:px-3.5 xl:py-2.5 xl:text-[12px]"
        >
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#c8ad6a] text-[#0e2f2c]">
            <Icon name="check" className="h-3 w-3" />
          </span>
          <span className="truncate">{toast}</span>
        </div>
      )}
    </div>
  );
}
