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
    <div className="min-h-screen bg-brand-cream bg-[radial-gradient(ellipse_at_top_right,rgba(157,187,174,0.16),transparent_42%)] text-brand-text">
      <AdminSidebar
        view={view}
        onNavigate={handleNavigate}
        newReferralCount={newReferralCount}
        pendingCount={pendingCount}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex min-h-screen flex-col lg:pl-[232px] xl:pl-[272px]">
        <header className="sticky top-0 z-30 border-b border-[#e2dbcb] bg-brand-cream/90 backdrop-blur-md">
          <div className="flex h-[72px] items-center justify-between gap-3 px-4 sm:px-6 lg:h-[60px] lg:px-4 xl:h-[72px] xl:px-8">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open navigation"
                aria-expanded={mobileNavOpen}
                aria-controls="admin-navigation"
                className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#e3dccd] bg-white text-brand-dark transition-colors hover:bg-[#faf7f1] lg:hidden"
              >
                <Icon name="menu" className="h-[18px] w-[18px]" />
              </button>

              <div className="hidden sm:block">
                <p className="text-[9.5px] font-semibold tracking-[0.18em] text-brand-muted uppercase lg:text-[8.5px] xl:text-[9.5px]">
                  Operations hub
                </p>
                <p className="mt-0.5 flex items-center gap-1.5 text-[13.5px] font-semibold text-brand-dark lg:text-[12px] xl:text-[13.5px]">
                  {VIEW_LABELS[view]}
                  <span className="ml-1 hidden items-center gap-1.5 text-[10.5px] font-medium text-brand-muted lg:inline-flex lg:text-[9.5px] xl:text-[10.5px]">
                    <span className="h-1 w-1 rounded-full bg-brand-gold" />
                    Monday, 28 December
                  </span>
                </p>
              </div>
              <p className="truncate font-serif text-[20px] leading-none font-semibold text-brand-dark sm:hidden">
                {VIEW_LABELS[view]}
              </p>
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5 lg:gap-2 xl:gap-2.5">
              <form
                role="search"
                onSubmit={handleSearchSubmit}
                className="relative hidden md:block"
              >
                <Icon
                  name="search"
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-brand-muted lg:left-2.5 lg:h-3.5 lg:w-3.5 xl:left-3 xl:h-4 xl:w-4"
                />
                <input
                  type="text"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search referrals..."
                  aria-label="Search referrals"
                  className="h-10 w-[190px] rounded-full border border-[#e3dccd] bg-white/80 pr-3 pl-9 text-[12.5px] text-brand-text placeholder:text-brand-muted focus:border-brand-dark focus:bg-white focus:outline-none lg:h-8 lg:w-[150px] lg:pl-8 lg:text-[11px] xl:h-10 xl:w-[230px] xl:pl-9 xl:text-[12.5px]"
                />
              </form>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotificationsOpen((open) => !open)}
                  aria-label="Notifications"
                  aria-expanded={notificationsOpen}
                  className="relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#e3dccd] bg-white text-brand-dark transition-colors hover:bg-[#faf7f1] lg:h-8 lg:w-8 xl:h-10 xl:w-10"
                >
                  <Icon
                    name="bell"
                    className="h-[18px] w-[18px] lg:h-4 lg:w-4 xl:h-[18px] xl:w-[18px]"
                  />
                  {!notificationsRead && (
                    <span className="absolute top-2 right-2.5 h-2 w-2 rounded-full bg-brand-gold ring-2 ring-white lg:top-1.5 lg:right-2 lg:h-1.5 lg:w-1.5 xl:top-2 xl:right-2.5 xl:h-2 xl:w-2" />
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
                    <div className="admin-rise-in absolute top-[calc(100%+14px)] right-0 z-40 w-[300px] overflow-hidden rounded-[20px] border border-[#e7e0d1] bg-white shadow-[0_20px_50px_rgba(11,47,44,0.18)] sm:w-[330px]">
                      <div className="flex items-center justify-between border-b border-[#f0ebe0] px-4 py-3.5">
                        <p className="text-[12.5px] font-semibold text-brand-dark">
                          Notifications
                        </p>
                        <button
                          type="button"
                          onClick={() => setNotificationsRead(true)}
                          disabled={notificationsRead}
                          className="cursor-pointer text-[11px] font-semibold text-brand-dark/60 transition-colors hover:text-brand-dark disabled:cursor-default disabled:opacity-50"
                        >
                          {notificationsRead ? "All caught up" : "Mark all read"}
                        </button>
                      </div>
                      <ul className="divide-y divide-[#f0ebe0]">
                        {NOTIFICATIONS.map((notification, index) => (
                          <li
                            key={notification.id}
                            className="flex items-start gap-3 px-4 py-3"
                          >
                            <span
                              className={cn(
                                "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full",
                                index === 0
                                  ? "bg-[#f5edd8] text-[#786224]"
                                  : index === 1
                                    ? "bg-[#f4e4de] text-[#8a4a35]"
                                    : "bg-[#e3efe7] text-[#1f574b]",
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
                              <p className="text-[12px] font-semibold text-brand-text">
                                {notification.title}
                              </p>
                              <p className="mt-0.5 text-[11px] leading-snug text-brand-text/60">
                                {notification.body}
                              </p>
                              <p className="mt-1 text-[10px] text-brand-muted">
                                {notification.time}
                              </p>
                            </div>
                            {!notificationsRead && index === 0 && (
                              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-gold" />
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
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center gap-2 rounded-full bg-brand-dark text-[12.5px] font-semibold text-brand-cream transition-colors hover:bg-brand-darkHover sm:w-auto sm:px-4 lg:h-8 lg:gap-1.5 lg:px-3 lg:text-[11px] xl:h-10 xl:gap-2 xl:px-4 xl:text-[12.5px]"
              >
                <Icon
                  name="plus"
                  className="h-4 w-4 lg:h-3.5 lg:w-3.5 xl:h-4 xl:w-4"
                />
                <span className="hidden sm:inline">New referral</span>
              </button>

              <div className="hidden items-center gap-2.5 border-l border-[#e2dbcb] pl-3 xl:flex">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-gold text-[11px] font-semibold text-[#12322f]">
                  AO
                </span>
                <div className="leading-tight">
                  <p className="text-[12px] font-semibold text-brand-dark">
                    Amara Okafor
                  </p>
                  <p className="mt-0.5 text-[10px] text-brand-muted">
                    Care Coordinator
                  </p>
                </div>
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 pt-6 pb-16 sm:px-6 lg:px-4 lg:pt-5 lg:pb-12 xl:px-8 xl:pt-8 xl:pb-16">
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
          className="admin-rise-in fixed right-1/2 bottom-5 z-[80] flex max-w-[calc(100vw-2rem)] translate-x-1/2 items-center gap-2.5 rounded-full bg-brand-dark px-4 py-3 text-[12.5px] font-medium text-brand-cream shadow-[0_16px_40px_rgba(11,47,44,0.3)] sm:right-6 sm:translate-x-0 lg:gap-2 lg:px-3.5 lg:py-2.5 lg:text-[11.5px] xl:gap-2.5 xl:px-4 xl:py-3 xl:text-[12.5px]"
        >
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-gold text-[#12322f]">
            <Icon name="check" className="h-3 w-3" />
          </span>
          <span className="truncate">{toast}</span>
        </div>
      )}
    </div>
  );
}
