"use client";

import Link from "next/link";
import type { AdminView } from "@/data/admin";
import Icon, { type IconName } from "./icons";
import { cn } from "./AdminUi";

interface NavItem {
  view: AdminView;
  label: string;
  icon: IconName;
  badge?: "newReferrals" | "pending";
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
    ],
  },
  {
    label: "Operations",
    items: [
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
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export default function AdminSidebar({
  view,
  onNavigate,
  newReferralCount,
  pendingCount,
  mobileOpen,
  onCloseMobile,
}: AdminSidebarProps) {
  const badgeCount = (badge: NavItem["badge"]) => {
    if (badge === "newReferrals") return newReferralCount;
    if (badge === "pending") return pendingCount;
    return 0;
  };

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 cursor-default bg-[#0b2f2c]/55 backdrop-blur-sm lg:hidden"
        />
      )}

      <aside
        id="admin-navigation"
        aria-label="Admin navigation"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[272px] flex-col overflow-hidden bg-[linear-gradient(180deg,#164e4a_0%,#103d39_55%,#0c322f_100%)] text-[#e7efe9] transition-transform duration-300 ease-out lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-20 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(184,159,93,0.28),transparent_68%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -left-24 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(157,187,174,0.16),transparent_68%)]"
        />

        <div className="relative flex h-[78px] shrink-0 items-center justify-between border-b border-white/10 px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-[13px] bg-brand-cream/95 text-brand-dark shadow-[0_4px_14px_rgba(0,0,0,0.18)]">
              <svg viewBox="0 0 44 48" className="h-7 w-7" fill="none" aria-hidden="true">
                <circle cx="15" cy="11" r="4.5" fill="currentColor" />
                <path
                  d="M5 17C8 24 14 27 22 25C25 24 28 21 30 18C27 25 20 29 13 28C8 27 5 22 5 17Z"
                  fill="currentColor"
                />
                <path
                  d="M32 14C26 21 20 31 18 44H24C25 33 29 23 35 16L32 14Z"
                  fill="#b89f5d"
                />
              </svg>
            </span>
            <div>
              <p className="font-serif text-[22px] leading-none font-semibold text-brand-cream">
                Sydney Care
              </p>
              <p className="mt-1.5 text-[9px] font-semibold tracking-[0.22em] text-brand-sage/85 uppercase">
                Operations hub
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-brand-cream/75 transition-colors hover:bg-white/10 hover:text-white lg:hidden"
          >
            <Icon name="close" className="h-4.5 w-4.5" />
          </button>
        </div>

        <nav className="relative flex-1 overflow-y-auto px-4 py-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="mb-7 last:mb-0">
              <p className="px-3 pb-2.5 text-[9.5px] font-semibold tracking-[0.2em] text-brand-sage/55 uppercase">
                {group.label}
              </p>
              <ul className="space-y-1">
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
                          "group flex w-full cursor-pointer items-center gap-3 rounded-[14px] px-3 py-2.5 text-left text-[13.5px] font-medium transition-all",
                          active
                            ? "bg-brand-cream text-brand-dark shadow-[0_8px_20px_rgba(0,0,0,0.18)]"
                            : "text-[#d8e5de]/75 hover:bg-white/[0.06] hover:text-white",
                        )}
                      >
                        <Icon
                          name={item.icon}
                          className={cn(
                            "h-[18px] w-[18px] shrink-0 transition-colors",
                            active
                              ? "text-brand-dark"
                              : "text-brand-sage/70 group-hover:text-brand-sage",
                          )}
                        />
                        <span className="flex-1">{item.label}</span>
                        {item.badge && count > 0 && (
                          <span
                            className={cn(
                              "inline-flex min-w-[22px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10.5px] leading-none font-semibold",
                              item.badge === "newReferrals"
                                ? active
                                  ? "bg-brand-dark text-brand-cream"
                                  : "bg-brand-gold/90 text-[#12322f]"
                                : active
                                  ? "bg-brand-dark/10 text-brand-dark"
                                  : "bg-white/10 text-[#e7efe9]/80",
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

          <div className="mt-8 rounded-[18px] border border-white/10 bg-white/[0.045] p-4">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full rounded-full bg-[#8fcaa7] opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#a9d9bc]" />
              </span>
              <p className="text-[11px] font-semibold tracking-[0.04em] text-brand-cream/90">
                All systems normal
              </p>
            </div>
            <p className="mt-2 text-[11.5px] leading-relaxed text-[#cfe0d7]/60">
              {newReferralCount > 0
                ? `${newReferralCount} ${newReferralCount === 1 ? "referral needs" : "referrals need"} a first review this morning.`
                : "Every new referral has been reviewed today."}
            </p>
            <Link
              href="/"
              target="_blank"
              rel="noreferrer"
              className="mt-3.5 inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-brand-gold transition-colors hover:text-[#d9c087]"
            >
              View public site
              <Icon name="external" className="h-3.5 w-3.5" />
            </Link>
          </div>
        </nav>

        <div className="relative shrink-0 border-t border-white/10 p-4">
          <div className="flex items-center gap-3 rounded-[16px] bg-white/[0.05] p-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-gold text-[12px] font-semibold text-[#12322f]">
              AO
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12.5px] font-semibold text-brand-cream">
                Amara Okafor
              </p>
              <p className="truncate text-[10.5px] text-[#cfe0d7]/60">
                Care Coordinator
              </p>
            </div>
            <Icon
              name="chevronDown"
              className="h-4 w-4 shrink-0 text-[#cfe0d7]/50"
            />
          </div>
        </div>
      </aside>
    </>
  );
}
