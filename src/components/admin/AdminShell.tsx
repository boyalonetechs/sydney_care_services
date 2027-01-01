"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  VIEW_LABELS,
  type AdminAppointment,
  type AdminCarer,
  type AdminNotification,
  type AdminReferral,
  type AdminView,
  type ReferralStatus,
  type ReferralStatusCode,
} from "@/data/admin";
import {
  ApiError,
  confirmAppointment as confirmAppointmentRequest,
  createAppointment as createAppointmentRequest,
  createCarer as createCarerRequest,
  deleteCarer as deleteCarerRequest,
  errorMessage,
  getAdminServices,
  getAppointmentOptions,
  getContent,
  getDashboard,
  listAdminCarers,
  listAppointments,
  listClients,
  listMessages,
  listNotifications,
  listReferrals,
  logoutRequest,
  markAllNotificationsRead,
  markMessageHandled,
  markNotificationRead,
  rejectAppointment as rejectAppointmentRequest,
  resendCarerInvite as resendCarerInviteRequest,
  resolveAppointmentChangeRequest,
  sendReferralMessage,
  updateCarer as updateCarerRequest,
  updateReferralStatus,
  type AdminCarersResult,
  type AdminContentResult,
  type AdminServicesResult,
  type AppointmentOptions,
  type AuthUser,
  type ClientListResult,
  type DashboardData,
  type MessageListResult,
} from "@/lib/api";
import AdminSidebar from "./AdminSidebar";
import AppointmentsView from "./AppointmentsView";
import CarerDialog, { type CarerFormInput } from "./CarerDialog";
import ClientsView from "./ClientsView";
import ContentView from "./ContentView";
import Icon, { type IconName } from "./icons";
import MessagesView from "./MessagesView";
import type { NewAppointmentInput } from "./NewAppointmentDialog";
import OverviewView from "./OverviewView";
import ProfileDialog from "./ProfileDialog";
import ReferralsView from "./ReferralsView";
import ServicesView from "./ServicesView";
import TeamView from "./TeamView";
import { Avatar, cn } from "./AdminUi";
import { avatarImageSrc } from "@/lib/avatar";

type ReferralFilter = ReferralStatus | "All";

interface Toast {
  message: string;
  tone: "success" | "error";
}

const REFERRAL_STATUS_CODE: Record<ReferralStatus, ReferralStatusCode> = {
  New: "new",
  "In review": "in_review",
  Scheduled: "scheduled",
  Active: "active",
};

function formatTodayLabel() {
  try {
    return new Intl.DateTimeFormat("en-AU", {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone: "Australia/Sydney",
    }).format(new Date());
  } catch {
    return "";
  }
}


function sortCarers(carers: AdminCarer[]): AdminCarer[] {
  return [...carers].sort((left, right) => {
    if (left.isActive !== right.isActive) return left.isActive ? -1 : 1;
    return left.name.localeCompare(right.name, "en", { sensitivity: "base" });
  });
}

function sortCarerOptions(
  carers: AppointmentOptions["carers"],
): AppointmentOptions["carers"] {
  return [...carers].sort((left, right) =>
    left.name.localeCompare(right.name, "en", { sensitivity: "base" }),
  );
}

function notificationVisual(type: string): { icon: IconName; tone: string } {
  const normalized = type.toLowerCase();
  if (normalized.includes("referral")) {
    return {
      icon: "referrals",
      tone: "bg-[#fffaeb] text-[#b54708]",
    };
  }
  if (normalized.includes("appointment")) {
    return {
      icon: "calendar",
      tone: "bg-[#eff8f6] text-[#164e4a]",
    };
  }
  if (normalized.includes("subscribe") || normalized.includes("contact")) {
    return {
      icon: "mail",
      tone: "bg-[#fef3f2] text-[#b42318]",
    };
  }
  return {
    icon: "bell",
    tone: "bg-[#eef2f6] text-[#344054]",
  };
}

interface AdminShellProps {
  initialUser: AuthUser;
}

export default function AdminShell({ initialUser }: AdminShellProps) {
  const router = useRouter();
  const [user, setUser] = useState(initialUser);
  const [avatarVersion, setAvatarVersion] = useState(0);
  const [profileOpen, setProfileOpen] = useState(false);
  const [view, setView] = useState<AdminView>("overview");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [referrals, setReferrals] = useState<AdminReferral[]>([]);
  const [appointments, setAppointments] = useState<AdminAppointment[]>([]);
  const [appointmentFrom, setAppointmentFrom] = useState("");
  const [appointmentTo, setAppointmentTo] = useState("");
  const [clientsResult, setClientsResult] = useState<ClientListResult | null>(
    null,
  );
  const [carersResult, setCarersResult] = useState<AdminCarersResult | null>(
    null,
  );
  const [servicesResult, setServicesResult] =
    useState<AdminServicesResult | null>(null);
  const [contentResult, setContentResult] = useState<AdminContentResult | null>(
    null,
  );
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [messagesResult, setMessagesResult] = useState<MessageListResult | null>(
    null,
  );
  const [appointmentOptions, setAppointmentOptions] =
    useState<AppointmentOptions | null>(null);
  const [query, setQuery] = useState("");
  const [referralFilter, setReferralFilter] =
    useState<ReferralFilter>("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const appointmentRange =
      appointmentFrom || appointmentTo
        ? {
            from: appointmentFrom || undefined,
            to: appointmentTo || undefined,
          }
        : undefined;

    Promise.all([
      getDashboard(),
      listReferrals(),
      listAppointments(appointmentRange),
      listClients(),
      listAdminCarers(),
      getAdminServices(),
      getContent(),
      listNotifications(),
      listMessages(),
      getAppointmentOptions(),
    ])
      .then(
        ([
          dashboardData,
          referralsData,
          appointmentsData,
          clientsData,
          carersData,
          servicesData,
          contentData,
          notificationsData,
          messagesData,
          appointmentOptionsData,
        ]) => {
          if (cancelled) return;
          setDashboard(dashboardData);
          setReferrals(referralsData.referrals);
          setAppointments(appointmentsData.appointments);
          setClientsResult(clientsData);
          setCarersResult(carersData);
          setServicesResult(servicesData);
          setContentResult(contentData);
          setNotifications(notificationsData.notifications);
          setUnreadCount(notificationsData.unreadCount);
          setMessagesResult(messagesData);
          setAppointmentOptions(appointmentOptionsData);
        },
      )
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 401) {
          router.replace("/admin/login");
          router.refresh();
          return;
        }
        setLoadError(errorMessage(error));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadToken, router, appointmentFrom, appointmentTo]);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(null), 3500);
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

  const showToast = useCallback((message: string, tone: Toast["tone"]) => {
    setToast({ message, tone });
  }, []);

  const refreshData = useCallback(() => {
    setReloadToken((value) => value + 1);
  }, []);

  const handleUnauthorizedOrMessage = useCallback(
    (error: unknown) => {
      if (error instanceof ApiError && error.status === 401) {
        router.replace("/admin/login");
        router.refresh();
        return null;
      }
      return errorMessage(error);
    },
    [router],
  );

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

  const handleStatusChange = async (
    ref: string,
    status: ReferralStatus,
  ): Promise<boolean> => {
    try {
      const result = await updateReferralStatus(
        ref,
        REFERRAL_STATUS_CODE[status],
      );
      setReferrals((previous) =>
        previous.map((referral) =>
          referral.ref === ref ? result.referral : referral,
        ),
      );
      setDashboard((previous) =>
        previous
          ? {
              ...previous,
              recentReferrals: previous.recentReferrals.map((referral) =>
                referral.ref === ref ? result.referral : referral,
              ),
              newReferralCount:
                status === "In review"
                  ? Math.max(0, previous.newReferralCount - 1)
                  : previous.newReferralCount,
            }
          : previous,
      );
      refreshData();
      showToast(
        `${ref} moved to ${status}${status === "Active" ? " · client record linked" : ""}${result.emailQueued ? " · status email queued" : ""}`,
        "success",
      );
      return true;
    } catch (error) {
      const message = handleUnauthorizedOrMessage(error);
      if (message) showToast(message, "error");
      return false;
    }
  };

  const handleSendMessage = async (
    ref: string,
    body: string,
  ): Promise<boolean> => {
    try {
      const result = await sendReferralMessage(ref, body);
      const delivery =
        result.emailQueued && result.message.emailedTo
          ? `emailed to ${result.message.emailedTo}`
          : result.message.emailedTo
            ? "added to referral history"
            : "saved without email";
      showToast(`Reply for ${ref} ${delivery}`, "success");
      return true;
    } catch (error) {
      const message = handleUnauthorizedOrMessage(error);
      if (message) showToast(message, "error");
      return false;
    }
  };

  const handleConfirmAppointment = async (
    id: string,
    carerId: string,
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const result = await confirmAppointmentRequest(id, carerId);
      setAppointments((previous) =>
        previous.map((appointment) =>
          appointment.id === id ? result.appointment : appointment,
        ),
      );
      setDashboard((previous) =>
        previous
          ? {
              ...previous,
              todayVisits: previous.todayVisits.map((visit) =>
                visit.id === id ? result.appointment : visit,
              ),
            }
          : previous,
      );
      refreshData();
      showToast(
        `Visit assigned to ${result.appointment.carer} · awaiting acceptance`,
        "success",
      );
      return { ok: true };
    } catch (error) {
      const message = handleUnauthorizedOrMessage(error);
      if (message) showToast(message, "error");
      return { ok: false, error: message ?? undefined };
    }
  };

  const handleRejectAppointment = async (
    id: string,
    reason: string,
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const result = await rejectAppointmentRequest(id, reason);
      setAppointments((previous) =>
        previous.map((appointment) =>
          appointment.id === id ? result.appointment : appointment,
        ),
      );
      setDashboard((previous) =>
        previous
          ? {
              ...previous,
              todayVisits: previous.todayVisits.map((visit) =>
                visit.id === id ? result.appointment : visit,
              ),
              pendingVisits: Math.max(0, previous.pendingVisits - 1),
            }
          : previous,
      );
      refreshData();
      showToast(
        `Appointment rejected for ${result.appointment.client}${result.emailQueued ? " · client email queued" : ""}`,
        "success",
      );
      return { ok: true };
    } catch (error) {
      const message = handleUnauthorizedOrMessage(error);
      if (message) showToast(message, "error");
      return { ok: false, error: message ?? undefined };
    }
  };

  const handleResolveChangeRequest = async (
    appointmentId: string,
    requestId: string,
    action: "approve" | "decline",
  ): Promise<boolean> => {
    try {
      const result = await resolveAppointmentChangeRequest(
        appointmentId,
        requestId,
        action,
      );
      setAppointments((previous) =>
        previous.map((appointment) =>
          appointment.id === appointmentId ? result.appointment : appointment,
        ),
      );
      refreshData();
      const verb = action === "approve" ? "approved" : "declined";
      showToast(
        `Change request ${verb} for ${result.appointment.client}${result.emailQueued ? " · client email queued" : ""}`,
        "success",
      );
      return true;
    } catch (error) {
      const message = handleUnauthorizedOrMessage(error);
      if (message) showToast(message, "error");
      return false;
    }
  };

  const handleAppointmentDateFilterChange = (from: string, to: string) => {
    setAppointmentFrom(from);
    setAppointmentTo(to);
  };

  const handleCreateAppointment = async (
    input: NewAppointmentInput,
  ): Promise<void> => {
    try {
      const result = await createAppointmentRequest({
        clientId: input.clientId,
        carerId: input.carerId || undefined,
        serviceId: input.serviceId || undefined,
        date: input.date,
        time: input.time,
        durationMinutes: input.durationMinutes,
        notes: input.notes || undefined,
        status: input.status,
      });
      refreshData();
      showToast(
        `Visit scheduled for ${result.appointment.client} · ${result.appointment.dateLabel}, ${result.appointment.time}${result.emailQueued ? " · confirmation email queued" : ""}`,
        "success",
      );
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        router.replace("/admin/login");
        router.refresh();
        return;
      }
      throw error;
    }
  };

  const syncCarerState = useCallback((carer: AdminCarer) => {
    setCarersResult((previous) => {
      const current = previous?.carers ?? [];
      const exists = current.some((entry) => entry.id === carer.id);
      const next = exists
        ? current.map((entry) => (entry.id === carer.id ? carer : entry))
        : [...current, carer];
      return { carers: sortCarers(next) };
    });
    setAppointmentOptions((previous) => {
      if (!previous) return previous;
      const remaining = previous.carers.filter(
        (entry) => entry.id !== carer.id,
      );
      if (!carer.isActive) {
        return { ...previous, carers: remaining };
      }
      return {
        ...previous,
        carers: sortCarerOptions([
          ...remaining,
          { id: carer.id, name: carer.name, role: carer.role },
        ]),
      };
    });
    setDashboard((previous) => {
      if (!previous) return previous;
      const onShift = previous.teamOnShift.some(
        (member) => member.id === carer.id,
      );
      if (!carer.isActive) {
        return {
          ...previous,
          teamOnShift: previous.teamOnShift.filter(
            (member) => member.id !== carer.id,
          ),
        };
      }
      if (!onShift) return previous;
      return {
        ...previous,
        teamOnShift: previous.teamOnShift.map((member) =>
          member.id === carer.id
            ? { id: carer.id, name: carer.name, role: carer.role }
            : member,
        ),
      };
    });
  }, []);

  const handleSaveCarer = async (
    id: string | null,
    input: CarerFormInput,
  ): Promise<void> => {
    try {
      if (id) {
        const carer = await updateCarerRequest(id, {
          name: input.name,
          role: input.role,
        });
        syncCarerState(carer);
        showToast(`${carer.name} updated`, "success");
        return;
      }
      const result = await createCarerRequest({
        name: input.name,
        role: input.role,
        email: input.email,
      });
      syncCarerState(result.carer);
      showToast(
        result.emailQueued
          ? `Invitation sent to ${result.carer.email ?? input.email}`
          : `${result.carer.name} added as pending`,
        "success",
      );
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        router.replace("/admin/login");
        router.refresh();
        return;
      }
      throw error;
    }
  };

  const handleResendCarerInvite = async (
    carer: AdminCarer,
  ): Promise<boolean> => {
    try {
      const result = await resendCarerInviteRequest(carer.id);
      syncCarerState(result.carer);
      showToast(
        result.emailQueued
          ? `Invitation re-sent to ${result.carer.email ?? carer.email ?? carer.name}`
          : `Invitation refreshed for ${carer.name}`,
        "success",
      );
      return true;
    } catch (error) {
      const message = handleUnauthorizedOrMessage(error);
      if (message) showToast(message, "error");
      return false;
    }
  };

  const handleSetCarerActive = async (
    carer: AdminCarer,
    isActive: boolean,
  ): Promise<boolean> => {
    try {
      const updated = await updateCarerRequest(carer.id, { isActive });
      syncCarerState(updated);
      showToast(
        isActive
          ? `${updated.name} reactivated and available for rostering`
          : `${updated.name} deactivated and removed from new assignments`,
        "success",
      );
      return true;
    } catch (error) {
      const message = handleUnauthorizedOrMessage(error);
      if (message) showToast(message, "error");
      return false;
    }
  };

  const handleDeleteCarer = async (carer: AdminCarer): Promise<boolean> => {
    try {
      const result = await deleteCarerRequest(carer.id);
      setCarersResult((previous) =>
        previous
          ? {
              carers: previous.carers.filter(
                (entry) => entry.id !== carer.id,
              ),
            }
          : previous,
      );
      setAppointmentOptions((previous) =>
        previous
          ? {
              ...previous,
              carers: previous.carers.filter(
                (entry) => entry.id !== carer.id,
              ),
            }
          : previous,
      );
      setDashboard((previous) =>
        previous
          ? {
              ...previous,
              teamOnShift: previous.teamOnShift.filter(
                (member) => member.id !== carer.id,
              ),
            }
          : previous,
      );
      const unassigned = result.unassignedClients + result.unassignedAppointments;
      showToast(
        unassigned > 0
          ? `${carer.name} deleted · ${result.unassignedClients} client${result.unassignedClients === 1 ? "" : "s"} and ${result.unassignedAppointments} visit${result.unassignedAppointments === 1 ? "" : "s"} unassigned`
          : `${carer.name} deleted`,
        "success",
      );
      refreshData();
      return true;
    } catch (error) {
      const message = handleUnauthorizedOrMessage(error);
      if (message) showToast(message, "error");
      return false;
    }
  };

  const handleToggleMessage = async (
    id: string,
    handled: boolean,
  ): Promise<boolean> => {
    try {
      const result = await markMessageHandled(id, handled);
      setMessagesResult((previous) =>
        previous
          ? {
              messages: previous.messages.map((message) =>
                message.id === id ? result.message : message,
              ),
              counts: result.counts,
            }
          : previous,
      );
      showToast(
        handled ? "Message marked as handled" : "Message marked as unhandled",
        "success",
      );
      return true;
    } catch (error) {
      const message = handleUnauthorizedOrMessage(error);
      if (message) showToast(message, "error");
      return false;
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0) return;
    try {
      await markAllNotificationsRead();
      setNotifications((previous) =>
        previous.map((notification) => ({
          ...notification,
          isRead: true,
        })),
      );
      setUnreadCount(0);
    } catch (error) {
      const message = handleUnauthorizedOrMessage(error);
      if (message) showToast(message, "error");
    }
  };

  const handleNotificationClick = async (notification: AdminNotification) => {
    if (!notification.isRead) {
      try {
        await markNotificationRead(notification.id);
        setNotifications((previous) =>
          previous.map((item) =>
            item.id === notification.id ? { ...item, isRead: true } : item,
          ),
        );
        setUnreadCount((count) => Math.max(0, count - 1));
      } catch (error) {
        const message = handleUnauthorizedOrMessage(error);
        if (message) showToast(message, "error");
        return;
      }
    }
    const type = notification.type.toLowerCase();
    setNotificationsOpen(false);
    if (
      notification.relatedType === "contact_message" ||
      type.includes("contact") ||
      type.includes("subscribe")
    ) {
      handleNavigate("messages");
      return;
    }
    if (type.includes("referral")) handleNavigate("referrals");
    if (type.includes("appointment")) handleNavigate("appointments");
  };

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logoutRequest();
      router.replace("/admin/login");
      router.refresh();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        router.replace("/admin/login");
        router.refresh();
        return;
      }
      showToast(errorMessage(error), "error");
      setLoggingOut(false);
    }
  };

  const handleRetry = () => {
    setLoadError(null);
    setLoading(true);
    setReloadToken((value) => value + 1);
  };

  const handleProfileUpdated = (updated: AuthUser) => {
    setUser(updated);
    setAvatarVersion((value) => value + 1);
  };

  const handleProfileUnauthorized = () => {
    setProfileOpen(false);
    router.replace("/admin/login");
    router.refresh();
  };

  const profileAvatarSrc = avatarImageSrc(user.avatarUrl, avatarVersion);

  const newReferralCount = referrals.filter(
    (referral) => referral.status === "New",
  ).length;
  const pendingCount = appointments.filter(
    (appointment) => appointment.status === "Pending",
  ).length;
  const unhandledMessageCount = messagesResult?.counts.unhandled ?? 0;
  const todayLabel = dashboard?.todayLabel ?? formatTodayLabel();

  if (loadError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-admin-bg px-4 text-admin-secondary">
        <div className="w-full max-w-[420px] rounded-[12px] border border-admin-border bg-white p-6 text-center shadow-[0_12px_32px_rgba(16,24,40,0.08)]">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-[9px] border border-[#fecdca] bg-[#fef3f2] text-[#b42318]">
            <Icon name="note" className="h-5 w-5" />
          </span>
          <h1 className="mt-4 text-[17px] font-semibold text-admin-ink">
            Unable to load the operations hub
          </h1>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-admin-muted">
            {loadError}
          </p>
          <div className="mt-5 flex justify-center gap-2.5">
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="h-9 cursor-pointer rounded-[7px] border border-admin-border-strong bg-white px-3.5 text-[12px] font-semibold text-admin-secondary transition-colors hover:bg-admin-subtle disabled:cursor-default disabled:opacity-50"
            >
              {loggingOut ? "Signing out..." : "Sign out"}
            </button>
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-[7px] bg-brand-dark px-3.5 text-[12px] font-semibold text-white transition-colors hover:bg-brand-darkHover"
            >
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (loading && !dashboard) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-admin-bg px-4">
        <div className="flex flex-col items-center gap-3 rounded-[12px] border border-admin-border bg-white px-8 py-7 text-center shadow-[0_12px_32px_rgba(16,24,40,0.06)]">
          <span className="h-8 w-8 animate-spin rounded-full border-[3px] border-admin-elevated border-t-brand-dark" />
          <p className="text-[13px] font-semibold text-admin-ink">
            Loading operations hub
          </p>
          <p className="text-[11.5px] text-admin-muted">
            Fetching referrals, appointments and care updates...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-admin-bg text-admin-secondary">
      <AdminSidebar
        view={view}
        onNavigate={handleNavigate}
        newReferralCount={newReferralCount}
        pendingCount={pendingCount}
        unhandledMessageCount={unhandledMessageCount}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        user={user}
        avatarSrc={profileAvatarSrc}
        onProfile={() => setProfileOpen(true)}
        onLogout={handleLogout}
        loggingOut={loggingOut}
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
                  {todayLabel}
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
                  aria-label={
                    unreadCount > 0
                      ? `Notifications (${unreadCount} unread)`
                      : "Notifications"
                  }
                  aria-expanded={notificationsOpen}
                  className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-[7px] border border-admin-border bg-white text-admin-secondary transition-colors hover:bg-admin-subtle lg:h-8 lg:w-8 xl:h-9 xl:w-9"
                >
                  <Icon
                    name="bell"
                    className="h-4 w-4 lg:h-3.5 lg:w-3.5 xl:h-4 xl:w-4"
                  />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#b54708] px-1 text-[9px] leading-none font-semibold text-white ring-2 ring-white">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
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
                          onClick={handleMarkAllRead}
                          disabled={unreadCount === 0}
                          className="cursor-pointer text-[11px] font-semibold text-brand-dark transition-colors hover:text-brand-darkHover disabled:cursor-default disabled:text-admin-faint"
                        >
                          {unreadCount === 0 ? "All caught up" : "Mark all read"}
                        </button>
                      </div>
                      <ul className="max-h-[360px] divide-y divide-admin-divider overflow-y-auto">
                        {notifications.length > 0 ? (
                          notifications.map((notification) => {
                            const visual = notificationVisual(notification.type);
                            return (
                              <li key={notification.id}>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleNotificationClick(notification)
                                  }
                                  className="flex w-full cursor-pointer items-start gap-2.5 px-4 py-3 text-left transition-colors hover:bg-admin-subtle"
                                >
                                  <span
                                    className={cn(
                                      "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px]",
                                      visual.tone,
                                    )}
                                  >
                                    <Icon
                                      name={visual.icon}
                                      className="h-3.5 w-3.5"
                                    />
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <p
                                      className={cn(
                                        "text-[12px]",
                                        notification.isRead
                                          ? "font-medium text-admin-secondary"
                                          : "font-semibold text-admin-ink",
                                      )}
                                    >
                                      {notification.title}
                                    </p>
                                    <p className="mt-0.5 text-[11px] leading-snug text-admin-muted">
                                      {notification.body}
                                    </p>
                                    <p className="mt-1 text-[10px] text-admin-faint">
                                      {notification.time}
                                    </p>
                                  </div>
                                  {!notification.isRead && (
                                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#b54708]" />
                                  )}
                                </button>
                              </li>
                            );
                          })
                        ) : (
                          <li className="px-4 py-8 text-center text-[12px] text-admin-muted">
                            No notifications yet.
                          </li>
                        )}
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
                aria-label="New member"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center gap-1.5 rounded-[7px] bg-brand-dark px-0 text-[12px] font-semibold text-white transition-colors hover:bg-brand-darkHover sm:w-auto sm:px-3.5 lg:h-8 lg:px-3 lg:text-[11px] xl:h-9 xl:px-3.5 xl:text-[12px]"
              >
                <Icon
                  name="plus"
                  className="h-4 w-4 lg:h-3.5 lg:w-3.5 xl:h-4 xl:w-4"
                />
                <span className="hidden sm:inline">New member</span>
              </button>

              <button
                type="button"
                onClick={() => setProfileOpen(true)}
                aria-label="Profile settings"
                title="Profile settings"
                className="hidden cursor-pointer items-center gap-2.5 rounded-[8px] border-l border-admin-border py-1 pr-1 pl-3 text-left transition-colors hover:bg-admin-subtle lg:flex"
              >
                <Avatar
                  name={user.name}
                  src={profileAvatarSrc}
                  size="md"
                  toneClassName="bg-brand-dark text-white"
                />
                <div className="leading-tight">
                  <p className="text-[12px] font-semibold text-admin-ink lg:text-[11px] xl:text-[12px]">
                    {user.name}
                  </p>
                  <p className="mt-0.5 text-[10px] text-admin-muted lg:text-[9px] xl:text-[10px]">
                    {user.roleLabel}
                  </p>
                </div>
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pt-5 pb-12 sm:px-6 lg:px-5 lg:pt-4 lg:pb-10 xl:px-8 xl:pt-6 xl:pb-12">
          {view === "overview" && dashboard && (
            <OverviewView
              dashboard={dashboard}
              user={user}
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
              onSendMessage={handleSendMessage}
            />
          )}

          {view === "appointments" && (
            <AppointmentsView
              appointments={appointments}
              options={appointmentOptions}
              fromDate={appointmentFrom}
              toDate={appointmentTo}
              onDateFilterChange={handleAppointmentDateFilterChange}
              onConfirm={handleConfirmAppointment}
              onReject={handleRejectAppointment}
              onCreate={handleCreateAppointment}
              onResolveChangeRequest={handleResolveChangeRequest}
            />
          )}

          {view === "clients" && clientsResult && (
            <ClientsView
              clients={clientsResult.clients}
              counts={clientsResult.counts}
            />
          )}

          {view === "messages" && messagesResult && (
            <MessagesView
              messages={messagesResult.messages}
              counts={messagesResult.counts}
              onToggleHandled={handleToggleMessage}
            />
          )}

          {view === "team" && carersResult && (
            <TeamView
              carers={carersResult.carers}
              onSave={handleSaveCarer}
              onSetActive={handleSetCarerActive}
              onResendInvite={handleResendCarerInvite}
              onDelete={handleDeleteCarer}
            />
          )}

          {view === "services" && servicesResult && (
            <ServicesView
              services={servicesResult.services}
              activeClientsTotal={servicesResult.activeClientsTotal}
              scheduledVisitsTotal={servicesResult.scheduledVisitsTotal}
              scheduledMinutesTotal={servicesResult.scheduledMinutesTotal}
              totalServices={servicesResult.totalServices}
              weekLabel={servicesResult.weekLabel}
              onNavigate={handleNavigate}
            />
          )}

          {view === "content" && contentResult && (
            <ContentView
              published={contentResult.published}
              drafts={contentResult.drafts}
              metrics={contentResult.metrics}
            />
          )}
        </main>
      </div>

      {profileOpen && (
        <ProfileDialog
          user={user}
          avatarSrc={profileAvatarSrc}
          onClose={() => setProfileOpen(false)}
          onUpdated={handleProfileUpdated}
          onUnauthorized={handleProfileUnauthorized}
        />
      )}

      {modalOpen && (
        <CarerDialog
          onClose={closeModal}
          onSubmit={async (input) => {
            await handleSaveCarer(null, input);
            closeModal();
          }}
        />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={cn(
            "admin-rise-in fixed right-1/2 bottom-5 z-[80] flex max-w-[calc(100vw-2rem)] translate-x-1/2 items-center gap-2.5 rounded-[8px] px-3.5 py-2.5 text-[12px] font-medium text-white shadow-[0_12px_32px_rgba(16,24,40,0.22)] sm:right-6 sm:translate-x-0 lg:gap-2 lg:px-3 lg:py-2 lg:text-[11px] xl:gap-2.5 xl:px-3.5 xl:py-2.5 xl:text-[12px]",
            toast.tone === "error" ? "bg-[#7a271a]" : "bg-brand-dark",
          )}
        >
          <span
            className={cn(
              "flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
              toast.tone === "error"
                ? "bg-[#fecdca] text-[#7a271a]"
                : "bg-[#c8ad6a] text-[#0e2f2c]",
            )}
          >
            <Icon
              name={toast.tone === "error" ? "close" : "check"}
              className="h-3 w-3"
            />
          </span>
          <span className="truncate">{toast.message}</span>
        </div>
      )}
    </div>
  );
}
