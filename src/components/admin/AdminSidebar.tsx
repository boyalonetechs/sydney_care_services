"use client";

import Link from "next/link";
import type { AdminView } from "@/data/admin";
import type { AuthUser } from "@/lib/api";
import Icon, { type IconName } from "./icons";
import { Avatar, cn } from "./AdminUi";

interface NavItem {
  view: AdminView;
  label: string;
  icon: IconName;
  badge?: "newReferrals" | "pending" | "unhandledMessages";
}

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Workspace",
    items: [
      { view: "overview", label: "Overview", icon: "overview" },
      {
        view: "referrals",
        label: "Referrals",
        icon: "referrals",
        badge: "newReferrals",
      },
      {
        view: "appointments",
        label: "Appointments",
        icon: "calendar",
        badge: "pending",
      },
      { view: "clients", label: "Clients", icon: "clients" },
      {
        view: "messages",
        label: "Messages",
        icon: "mail",
        badge: "unhandledMessages",
      },
    ],
  },
  {
    label: "Operations",
    items: [
      { view: "team", label: "Team", icon: "users" },
      { view: "services", label: "Services", icon: "services" },
      { view: "content", label: "Content", icon: "content" },
    ],
  },
];

interface AdminSidebarProps {
  view: AdminView;
  onNavigate: (view: AdminView) => void;
  newReferralCount: number;
  pendingCount: number;
  unhandledMessageCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  user: AuthUser;
  avatarSrc?: string | null;
  onProfile?: () => void;
  onLogout: () => void;
  loggingOut?: boolean;
}

export default function AdminSidebar({
  view,
  onNavigate,
  newReferralCount,
  pendingCount,
  unhandledMessageCount,
  mobileOpen,
  onCloseMobile,
  user,
  avatarSrc,
  onProfile,
  onLogout,
  loggingOut = false,
}: AdminSidebarProps) {
  const badgeCount = (badge: NavItem["badge"]) => {
    if (badge === "newReferrals") return newReferralCount;
    if (badge === "pending") return pendingCount;
    if (badge === "unhandledMessages") return unhandledMessageCount;
    return 0;
  };

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 cursor-default bg-[#0b1f1d]/55 backdrop-blur-sm lg:hidden"
        />
      )}

      <aside
        id="admin-navigation"
        aria-label="Admin navigation"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[272px] flex-col overflow-hidden border-r border-white/10 bg-[#0e2f2c] text-white transition-transform duration-300 ease-out lg:w-[232px] lg:translate-x-0 xl:w-[256px]",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-[60px] shrink-0 items-center justify-between border-b border-white/10 px-4 lg:px-3.5 xl:h-[64px] xl:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px] bg-white/10 text-white ring-1 ring-white/15 lg:h-7 lg:w-7 xl:h-8 xl:w-8">
              <svg
                viewBox="0 0 44 48"
                className="h-[19px] w-[19px] lg:h-4 lg:w-4 xl:h-[19px] xl:w-[19px]"
                fill="none"
                aria-hidden="true"
              >
                <circle cx="15" cy="11" r="4.5" fill="#f4f1ea" />
                <path
                  d="M5 17C8 24 14 27 22 25C25 24 28 21 30 18C27 25 20 29 13 28C8 27 5 22 5 17Z"
                  fill="#f4f1ea"
                />
                <path
                  d="M32 14C26 21 20 31 18 44H24C25 33 29 23 35 16L32 14Z"
                  fill="#b89f5d"
                />
              </svg>
            </span>
            <div className="min-w-0">
              <p className="truncate text-[15px] leading-none font-semibold tracking-[-0.01em] text-white lg:text-[13.5px] xl:text-[15px]">
                Sydney Care
              </p>
              <p className="mt-1 text-[9.5px] font-medium tracking-[0.14em] text-white/45 uppercase lg:text-[8px] lg:tracking-[0.1em] xl:text-[9.5px] xl:tracking-[0.14em]">
                Operations hub
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-[6px] text-white/60 transition-colors hover:bg-white/10 hover:text-white lg:hidden"
          >
            <Icon name="close" className="h-4 w-4" />
          </button>
        </div>

        <nav className="relative flex-1 overflow-y-auto px-3 py-4 lg:px-2.5 lg:py-3 xl:px-3 xl:py-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="mb-5 last:mb-0 lg:mb-4 xl:mb-5">
              <p className="px-2.5 pb-1.5 text-[10px] font-semibold tracking-[0.08em] text-white/35 uppercase lg:px-2 lg:pb-1 lg:text-[9px] xl:px-2.5 xl:pb-1.5 xl:text-[10px]">
                {group.label}
              </p>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active = view === item.view;
                  const count = badgeCount(item.badge);
                  return (
                    <li key={item.view}>
                      <button
                        type="button"
                        onClick={() => onNavigate(item.view)}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "group flex w-full cursor-pointer items-center gap-2.5 rounded-[6px] px-2.5 py-2 text-left text-[13px] font-medium transition-colors lg:gap-2 lg:px-2 lg:py-1.5 lg:text-[12px] xl:gap-2.5 xl:px-2.5 xl:py-2 xl:text-[13px]",
                          active
                            ? "bg-white/[0.09] text-white shadow-[inset_2px_0_0_0_#c8ad6a]"
                            : "text-white/65 hover:bg-white/[0.05] hover:text-white",
                        )}
                      >
                        <Icon
                          name={item.icon}
                          className={cn(
                            "h-[18px] w-[18px] shrink-0 transition-colors lg:h-4 lg:w-4 xl:h-[18px] xl:w-[18px]",
                            active
                              ? "text-[#e3d2a4]"
                              : "text-white/40 group-hover:text-white/70",
                          )}
                        />
                        <span className="flex-1">{item.label}</span>
                        {item.badge && count > 0 && (
                          <span
                            className={cn(
                              "inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] leading-none font-semibold tabular-nums lg:min-w-[17px] lg:px-1 lg:text-[9px] xl:min-w-[20px] xl:px-1.5 xl:text-[10px]",
                              item.badge === "newReferrals" ||
                              item.badge === "unhandledMessages"
                                ? "bg-[#c8ad6a] text-[#0e2f2c]"
                                : "bg-white/10 text-white/65",
                            )}
                          >
                            {count}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}

          <div className="mt-5 rounded-[8px] border border-white/10 bg-white/[0.03] p-3 lg:mt-4 lg:rounded-[7px] lg:p-2.5 xl:mt-5 xl:rounded-[8px] xl:p-3">
            <div className="flex items-center gap-2 lg:gap-1.5 xl:gap-2">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full rounded-full bg-[#6ee7b7] opacity-50" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#6ee7b7]" />
              </span>
              <p className="text-[11px] font-medium text-white/85 lg:text-[10px] xl:text-[11px]">
                Operations snapshot
              </p>
            </div>
            <p className="mt-1.5 text-[10.5px] leading-snug text-white/45 lg:mt-1 lg:text-[9.5px] xl:mt-1.5 xl:text-[10.5px]">
              {newReferralCount > 0
                ? `${newReferralCount} ${newReferralCount === 1 ? "referral is" : "referrals are"} waiting for review.`
                : "No referrals are waiting for review."}
              {pendingCount > 0
                ? ` ${pendingCount} ${pendingCount === 1 ? "visit is" : "visits are"} pending confirmation.`
                : ""}
              {unhandledMessageCount > 0
                ? ` ${unhandledMessageCount} ${unhandledMessageCount === 1 ? "message is" : "messages are"} unhandled.`
                : ""}
            </p>
            <Link
              href="/"
              target="_blank"
              rel="noreferrer"
              className="mt-2.5 inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#d8c28c] transition-colors hover:text-[#ead9ae] lg:mt-2 lg:text-[9.5px] xl:mt-2.5 xl:text-[10.5px]"
            >
              View public site
              <Icon
                name="external"
                className="h-3 w-3 lg:h-2.5 lg:w-2.5 xl:h-3 xl:w-3"
              />
            </Link>
          </div>
        </nav>

        <div className="shrink-0 border-t border-white/10 p-2.5 lg:p-2 xl:p-2.5">
          <div className="flex items-center gap-2.5 rounded-[6px] px-2 py-1.5 lg:gap-2 lg:px-1.5 xl:gap-2.5 xl:px-2">
            <button
              type="button"
              onClick={onProfile}
              aria-label="Profile settings"
              title="Profile settings"
              className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-[6px] text-left transition-opacity hover:opacity-85 lg:gap-2 xl:gap-2.5"
            >
              <Avatar
                name={user.name}
                src={avatarSrc}
                size="md"
                toneClassName="bg-[#b89f5d] text-[#0e2f2c]"
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12.5px] font-medium text-white lg:text-[11px] xl:text-[12.5px]">
                  {user.name}
                </span>
                <span className="block truncate text-[10.5px] text-white/45 lg:text-[9px] xl:text-[10.5px]">
                  {user.roleLabel}
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              disabled={loggingOut}
              aria-label="Sign out"
              title="Sign out"
              className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-white/45 transition-colors hover:bg-white/10 hover:text-white disabled:cursor-default disabled:opacity-50 lg:h-6 lg:w-6 xl:h-7 xl:w-7"
            >
              <Icon
                name="logout"
                className="h-3.5 w-3.5 lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
              />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
