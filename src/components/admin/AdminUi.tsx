"use client";

import { useState, type ReactNode } from "react";
import type {
  AppointmentStatus,
  ClientStatus,
  DraftItem,
  ReferralStatus,
} from "@/data/admin";

export function cn(
  ...values: Array<string | false | null | undefined>
): string {
  return values.filter(Boolean).join(" ");
}

export function initialsOf(name: string): string {
  const parts = name
    .replace(/[^A-Za-z\s'-]/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "SC";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const AVATAR_TONES = [
  "bg-[#e3f0ed] text-[#164e4a]",
  "bg-[#eef2f6] text-[#344054]",
  "bg-[#f5edda] text-[#785a26]",
  "bg-[#e8eff5] text-[#2c4a63]",
  "bg-[#edeaf5] text-[#4c416d]",
];

const AVATAR_SIZES = {
  sm: "h-6 w-6 text-[9.5px] lg:h-5 lg:w-5 lg:text-[8px] xl:h-6 xl:w-6 xl:text-[9.5px]",
  md: "h-8 w-8 text-[10.5px] lg:h-7 lg:w-7 lg:text-[9.5px] xl:h-8 xl:w-8 xl:text-[10.5px]",
  lg: "h-10 w-10 text-[12px] lg:h-9 lg:w-9 lg:text-[11px] xl:h-10 xl:w-10 xl:text-[12px]",
  xl: "h-12 w-12 text-[14px] lg:h-10 lg:w-10 lg:text-[12px] xl:h-12 xl:w-12 xl:text-[14px]",
  profile: "h-16 w-16 text-[18px]",
} as const;

export function Avatar({
  name,
  src,
  size = "md",
  className,
  toneClassName,
}: {
  name: string;
  src?: string | null;
  size?: keyof typeof AVATAR_SIZES;
  className?: string;
  toneClassName?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const toneIndex =
    Array.from(name).reduce((total, char) => total + char.charCodeAt(0), 0) %
    AVATAR_TONES.length;
  const showImage = Boolean(src) && failedSrc !== src;

  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold tracking-[0.01em]",
        toneClassName ?? AVATAR_TONES[toneIndex],
        AVATAR_SIZES[size],
        className,
      )}
    >
      {showImage ? (
        <img
          src={src ?? undefined}
          alt=""
          className="h-full w-full object-cover"
          onError={() => setFailedSrc(src ?? null)}
        />
      ) : (
        initialsOf(name)
      )}
    </span>
  );
}

export type PillTone = "gold" | "sage" | "teal" | "dark" | "neutral" | "rose";

const PILL_TONES: Record<PillTone, string> = {
  gold: "bg-[#fffaeb] text-[#b54708] ring-[#fedf89]",
  sage: "bg-[#ecfdf3] text-[#067647] ring-[#abefc6]",
  teal: "bg-[#eff8f6] text-[#164e4a] ring-[#c9e2dc]",
  dark: "bg-brand-dark text-white ring-brand-dark",
  neutral: "bg-[#f2f4f7] text-[#344054] ring-[#e4e7ec]",
  rose: "bg-[#fef3f2] text-[#b42318] ring-[#fecdca]",
};

export function Pill({
  children,
  tone = "neutral",
  dot = true,
  className,
}: {
  children: ReactNode;
  tone?: PillTone;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[6px] px-2 py-[3px] text-[10.5px] leading-none font-medium whitespace-nowrap ring-1 ring-inset lg:gap-1 lg:px-1.5 lg:py-[2px] lg:text-[9.5px] xl:gap-1.5 xl:px-2 xl:py-[3px] xl:text-[10.5px]",
        PILL_TONES[tone],
        className,
      )}
    >
      {dot && (
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-full bg-current opacity-80 lg:h-1 lg:w-1 xl:h-1.5 xl:w-1.5"
        />
      )}
      {children}
    </span>
  );
}

const REFERRAL_TONES: Record<ReferralStatus, PillTone> = {
  New: "gold",
  "In review": "sage",
  Scheduled: "teal",
  Active: "dark",
};

export function ReferralStatusPill({ status }: { status: ReferralStatus }) {
  return <Pill tone={REFERRAL_TONES[status]}>{status}</Pill>;
}

const APPOINTMENT_TONES: Record<AppointmentStatus, PillTone> = {
  Confirmed: "sage",
  Pending: "gold",
  Completed: "neutral",
  Cancelled: "rose",
};

export function AppointmentStatusPill({
  status,
}: {
  status: AppointmentStatus;
}) {
  return <Pill tone={APPOINTMENT_TONES[status]}>{status}</Pill>;
}

const CLIENT_TONES: Record<ClientStatus, PillTone> = {
  Active: "dark",
  "On hold": "rose",
  New: "sage",
};

export function ClientStatusPill({ status }: { status: ClientStatus }) {
  return <Pill tone={CLIENT_TONES[status]}>{status}</Pill>;
}

const DRAFT_TONES: Record<DraftItem["status"], PillTone> = {
  Draft: "neutral",
  "In review": "gold",
  Scheduled: "sage",
};

export function DraftStatusPill({ status }: { status: DraftItem["status"] }) {
  return <Pill tone={DRAFT_TONES[status]}>{status}</Pill>;
}

export function ViewHeader({
  eyebrow,
  title,
  description,
  aside,
}: {
  eyebrow: string;
  title: string;
  description: string;
  aside?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between lg:gap-3 xl:gap-4">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold tracking-[0.08em] text-admin-muted uppercase lg:text-[10px] xl:text-[11px]">
          {eyebrow}
        </p>
        <h1 className="mt-1.5 text-[24px] leading-tight font-semibold tracking-[-0.015em] text-admin-ink lg:mt-1 lg:text-[21px] xl:mt-1.5 xl:text-[24px]">
          {title}
        </h1>
        <p className="mt-1.5 max-w-[640px] text-[13px] leading-relaxed text-admin-muted lg:mt-1 lg:text-[12px] xl:mt-1.5 xl:text-[13px]">
          {description}
        </p>
      </div>
      {aside}
    </div>
  );
}

export function Card({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-[10px] border border-admin-border bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)] lg:rounded-[9px] xl:rounded-[10px]",
        className,
      )}
    >
      {children}
    </section>
  );
}
