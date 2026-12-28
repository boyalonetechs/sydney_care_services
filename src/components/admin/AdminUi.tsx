import type { ReactNode } from "react";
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
  "bg-[#e1eee7] text-[#1f5147]",
  "bg-[#f4ead3] text-[#7a6425]",
  "bg-[#f2e4dd] text-[#8a4b36]",
  "bg-[#dfe9ee] text-[#2c5768]",
  "bg-[#e8e4f0] text-[#53466f]",
];

const AVATAR_SIZES = {
  sm: "h-7 w-7 text-[10px] lg:h-6 lg:w-6 lg:text-[9px] xl:h-7 xl:w-7 xl:text-[10px]",
  md: "h-9 w-9 text-[11.5px] lg:h-8 lg:w-8 lg:text-[10px] xl:h-9 xl:w-9 xl:text-[11.5px]",
  lg: "h-11 w-11 text-[13px] lg:h-9 lg:w-9 lg:text-[11px] xl:h-11 xl:w-11 xl:text-[13px]",
  xl: "h-14 w-14 text-[16px] lg:h-11 lg:w-11 lg:text-[13px] xl:h-14 xl:w-14 xl:text-[16px]",
} as const;

export function Avatar({
  name,
  size = "md",
  className,
}: {
  name: string;
  size?: keyof typeof AVATAR_SIZES;
  className?: string;
}) {
  const toneIndex =
    Array.from(name).reduce((total, char) => total + char.charCodeAt(0), 0) %
    AVATAR_TONES.length;

  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold tracking-[0.02em]",
        AVATAR_TONES[toneIndex],
        AVATAR_SIZES[size],
        className,
      )}
    >
      {initialsOf(name)}
    </span>
  );
}

export type PillTone = "gold" | "sage" | "teal" | "dark" | "neutral" | "rose";

const PILL_TONES: Record<PillTone, string> = {
  gold: "bg-[#f5edd8] text-[#786224]",
  sage: "bg-[#e3efe7] text-[#1f574b]",
  teal: "bg-[#dcebe9] text-[#164e4a]",
  dark: "bg-brand-dark text-brand-cream",
  neutral: "bg-[#efebe2] text-[#5b655f]",
  rose: "bg-[#f4e4de] text-[#8a4a35]",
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
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] leading-none font-semibold whitespace-nowrap lg:gap-1 lg:px-2 lg:py-[3px] lg:text-[9.5px] xl:gap-1.5 xl:px-2.5 xl:py-1 xl:text-[11px]",
        PILL_TONES[tone],
        className,
      )}
    >
      {dot && (
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-full bg-current opacity-70 lg:h-1 lg:w-1 xl:h-1.5 xl:w-1.5"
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
    <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between lg:gap-4 xl:gap-5">
      <div>
        <p className="flex items-center gap-2.5 text-[10.5px] font-semibold tracking-[0.18em] text-brand-dark/55 uppercase lg:gap-2 lg:text-[9px] lg:tracking-[0.15em] xl:gap-2.5 xl:text-[10.5px] xl:tracking-[0.18em]">
          <span
            aria-hidden="true"
            className="h-px w-5 bg-brand-gold lg:w-4 xl:w-5"
          />
          {eyebrow}
        </p>
        <h1 className="mt-2.5 font-serif text-[32px] leading-[1.08] font-semibold text-brand-dark sm:text-[38px] lg:mt-2 lg:text-[29px] xl:mt-2.5 xl:text-[38px]">
          {title}
        </h1>
        <p className="mt-2 max-w-[580px] text-[14px] leading-relaxed text-brand-text/65 lg:mt-1.5 lg:text-[12.5px] xl:mt-2 xl:text-[14px]">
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
        "rounded-[22px] border border-[#e7e0d1] bg-white shadow-[0_1px_2px_rgba(22,78,74,0.04)] lg:rounded-[18px] xl:rounded-[22px]",
        className,
      )}
    >
      {children}
    </section>
  );
}
