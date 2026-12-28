"use client";

import {
  SERVICE_STATS,
  TEAM_ON_SHIFT,
  WEEKLY_HOURS,
  type AdminAppointment,
  type AdminReferral,
  type AdminView,
} from "@/data/admin";
import { SERVICES } from "@/data/services";
import Icon, { type IconName } from "./icons";
import {
  AppointmentStatusPill,
  Avatar,
  Card,
  ReferralStatusPill,
  ViewHeader,
  cn,
} from "./AdminUi";

interface OverviewViewProps {
  referrals: AdminReferral[];
  appointments: AdminAppointment[];
  onNavigate: (view: AdminView) => void;
}

type TrendTone = "positive" | "warning" | "neutral";

interface OverviewStat {
  label: string;
  value: string;
  unit?: string;
  trend: string;
  trendTone: TrendTone;
  footer: string;
  icon: IconName;
  tone: string;
}

const TREND_TONES: Record<TrendTone, string> = {
  positive: "bg-[#ecfdf3] text-[#067647]",
  warning: "bg-[#fffaeb] text-[#b54708]",
  neutral: "bg-admin-elevated text-admin-secondary",
};

const CHART = {
  width: 680,
  height: 232,
  top: 16,
  right: 14,
  bottom: 30,
  left: 38,
  max: 80,
};

const PLOT_WIDTH = CHART.width - CHART.left - CHART.right;
const PLOT_HEIGHT = CHART.height - CHART.top - CHART.bottom;
const BASELINE = CHART.top + PLOT_HEIGHT;

function chartPoint(value: number, index: number, total: number) {
  return {
    x: CHART.left + (PLOT_WIDTH * index) / (total - 1),
    y: CHART.top + PLOT_HEIGHT * (1 - value / CHART.max),
  };
}

const DELIVERED_POINTS = WEEKLY_HOURS.map((entry, index) =>
  chartPoint(entry.delivered, index, WEEKLY_HOURS.length),
);
const PLANNED_POINTS = WEEKLY_HOURS.map((entry, index) =>
  chartPoint(entry.planned, index, WEEKLY_HOURS.length),
);

function linePath(points: { x: number; y: number }[]) {
  return points
    .map(
      (point, index) =>
        `${index === 0 ? "M" : "L"}${point.x.toFixed(1)} ${point.y.toFixed(1)}`,
    )
    .join(" ");
}

const DELIVERED_LINE = linePath(DELIVERED_POINTS);
const DELIVERED_AREA = `${DELIVERED_LINE} L${DELIVERED_POINTS[DELIVERED_POINTS.length - 1].x.toFixed(1)} ${BASELINE} L${DELIVERED_POINTS[0].x.toFixed(1)} ${BASELINE} Z`;
const PLANNED_LINE = linePath(PLANNED_POINTS);

export default function OverviewView({
  referrals,
  appointments,
  onNavigate,
}: OverviewViewProps) {
  const newReferralCount = referrals.filter(
    (referral) => referral.status === "New",
  ).length;
  const todayVisits = appointments.filter(
    (appointment) => appointment.day === "Mon",
  );
  const confirmedVisits = appointments.filter(
    (appointment) => appointment.status === "Confirmed",
  ).length;
  const pendingVisits = appointments.filter(
    (appointment) => appointment.status === "Pending",
  ).length;
  const recentReferrals = referrals.slice(0, 5);
  const maxServiceClients = Math.max(
    ...SERVICES.map((service) => SERVICE_STATS[service.slug].activeClients),
  );
  const stats: OverviewStat[] = [
    {
      label: "Care hours delivered",
      value: "412",
      unit: "hrs",
      trend: "+12% vs last week",
      trendTone: "positive",
      footer: "Across six support services",
      icon: "heart",
      tone: "bg-[#eff8f6] text-[#164e4a]",
    },
    {
      label: "Active clients",
      value: "128",
      trend: "+6 this month",
      trendTone: "positive",
      footer: "Receiving regular support",
      icon: "clients",
      tone: "bg-[#eef2f6] text-[#344054]",
    },
    {
      label: "New referrals",
      value: String(referrals.length),
      trend:
        newReferralCount > 0 ? `${newReferralCount} to review` : "All reviewed",
      trendTone: newReferralCount > 0 ? "warning" : "positive",
      footer: "Average response 4.2 hrs",
      icon: "referrals",
      tone: "bg-[#fffaeb] text-[#b54708]",
    },
    {
      label: "Upcoming visits",
      value: String(appointments.length),
      trend: `${confirmedVisits} confirmed`,
      trendTone: "neutral",
      footer: `${pendingVisits} pending this week`,
      icon: "calendar",
      tone: "bg-[#eff8f6] text-[#164e4a]",
    },
  ];

  return (
    <div className="space-y-5 lg:space-y-4 xl:space-y-5">
      <ViewHeader
        eyebrow="Monday, 28 December"
        title="Overview"
        description={
          newReferralCount > 0
            ? `Welcome back, Amara. ${newReferralCount} new ${newReferralCount === 1 ? "referral awaits" : "referrals await"} a first review and ${todayVisits.length} visits are scheduled today.`
            : `Welcome back, Amara. You're all caught up on new referrals and ${todayVisits.length} visits are scheduled today.`
        }
        aside={
          <span className="inline-flex w-fit items-center gap-1.5 rounded-[7px] border border-admin-border bg-white px-2.5 py-1.5 text-[11.5px] font-medium text-admin-secondary shadow-[0_1px_2px_rgba(16,24,40,0.03)] lg:px-2 lg:py-1 lg:text-[10.5px] xl:px-2.5 xl:py-1.5 xl:text-[11.5px]">
            <Icon
              name="calendar"
              className="h-3.5 w-3.5 text-admin-muted lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
            />
            Week of 28 Dec
          </span>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:gap-3 xl:grid-cols-4 xl:gap-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-[10px] border border-admin-border bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] lg:rounded-[9px] lg:p-3.5 xl:rounded-[10px] xl:p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <p className="text-[11.5px] font-medium text-admin-muted lg:text-[10.5px] xl:text-[11.5px]">
                {stat.label}
              </p>
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px] lg:h-7 lg:w-7 xl:h-8 xl:w-8",
                  stat.tone,
                )}
              >
                <Icon
                  name={stat.icon}
                  className="h-4 w-4 lg:h-3.5 lg:w-3.5 xl:h-4 xl:w-4"
                />
              </span>
            </div>
            <p className="mt-2 flex items-baseline gap-1.5 text-[28px] leading-none font-semibold tracking-[-0.02em] text-admin-ink tabular-nums lg:mt-1.5 lg:text-[24px] xl:mt-2 xl:text-[28px]">
              {stat.value}
              {stat.unit && (
                <span className="text-[12px] font-medium text-admin-muted lg:text-[11px] xl:text-[12px]">
                  {stat.unit}
                </span>
              )}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 lg:mt-2.5 xl:mt-3">
              <span
                className={cn(
                  "inline-flex items-center rounded-[5px] px-1.5 py-0.5 text-[10.5px] font-semibold lg:text-[9.5px] xl:text-[10.5px]",
                  TREND_TONES[stat.trendTone],
                )}
              >
                {stat.trend}
              </span>
              <span className="truncate text-[11px] text-admin-muted lg:text-[10px] xl:text-[11px]">
                {stat.footer}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:gap-3 xl:grid-cols-12 xl:gap-4">
        <Card className="flex flex-col p-4 sm:p-5 lg:p-3.5 xl:col-span-8 xl:p-4">
          <div className="flex flex-wrap items-start justify-between gap-4 lg:gap-3 xl:gap-4">
            <div>
              <h2 className="text-[15px] leading-tight font-semibold text-admin-ink lg:text-[13.5px] xl:text-[15px]">
                Care hours by day
              </h2>
              <p className="mt-1 text-[12px] text-admin-muted lg:text-[10.5px] xl:mt-1 xl:text-[12px]">
                Delivered against planned · week of 28 Dec
              </p>
            </div>
            <div className="flex items-center gap-4 text-[11px] font-medium text-admin-muted lg:gap-3 lg:text-[10px] xl:gap-4 xl:text-[11px]">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-brand-dark" />
                Delivered
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-px w-4 border-t border-dashed border-brand-gold" />
                Planned
              </span>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto pb-1 lg:mt-3 xl:mt-4">
            <svg
              viewBox={`0 0 ${CHART.width} ${CHART.height}`}
              className="h-auto w-full min-w-[520px] lg:min-w-0 xl:min-w-[520px]"
              role="img"
              aria-label="Line chart showing care hours delivered and planned from Monday to Sunday, peaking at 72 delivered hours on Monday."
            >
              <defs>
                <linearGradient id="hoursFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#164e4a" stopOpacity="0.14" />
                  <stop offset="100%" stopColor="#164e4a" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {[0, 20, 40, 60, 80].map((value) => {
                const y = CHART.top + PLOT_HEIGHT * (1 - value / CHART.max);
                return (
                  <g key={value}>
                    <line
                      x1={CHART.left}
                      x2={CHART.width - CHART.right}
                      y1={y}
                      y2={y}
                      stroke="#eef0f3"
                      strokeWidth="1"
                      strokeDasharray={value === 0 ? undefined : "3 5"}
                    />
                    <text
                      x={CHART.left - 10}
                      y={y + 3}
                      textAnchor="end"
                      fontSize="10"
                      fill="#98a2b3"
                    >
                      {value}
                    </text>
                  </g>
                );
              })}

              <path d={DELIVERED_AREA} fill="url(#hoursFill)" />
              <path
                d={PLANNED_LINE}
                fill="none"
                stroke="#b89f5d"
                strokeWidth="1.5"
                strokeDasharray="5 4"
                strokeLinecap="round"
                opacity="0.9"
              />
              <path
                d={DELIVERED_LINE}
                fill="none"
                stroke="#164e4a"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {DELIVERED_POINTS.map((point, index) => {
                const isLast = index === DELIVERED_POINTS.length - 1;
                return (
                  <circle
                    key={WEEKLY_HOURS[index].day}
                    cx={point.x}
                    cy={point.y}
                    r={isLast ? 3.5 : 2.5}
                    fill={isLast ? "#b89f5d" : "#ffffff"}
                    stroke={isLast ? "#ffffff" : "#164e4a"}
                    strokeWidth={isLast ? 1.5 : 1.8}
                  />
                );
              })}

              {WEEKLY_HOURS.map((entry, index) => (
                <text
                  key={entry.day}
                  x={DELIVERED_POINTS[index].x}
                  y={CHART.height - 8}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="500"
                  fill="#667085"
                >
                  {entry.day}
                </text>
              ))}
            </svg>
          </div>

          <div className="mt-3 grid grid-cols-3 divide-x divide-admin-border border-t border-admin-divider pt-3 lg:mt-2.5 lg:pt-2.5 xl:mt-3 xl:pt-3">
            <div className="pr-3">
              <p className="text-[10px] font-semibold tracking-[0.06em] text-admin-muted uppercase lg:text-[9px] xl:text-[10px]">
                Delivered
              </p>
              <p className="mt-1 text-[18px] leading-none font-semibold tracking-[-0.01em] text-admin-ink tabular-nums lg:mt-0.5 lg:text-[15px] xl:mt-1 xl:text-[18px]">
                412 hrs
              </p>
            </div>
            <div className="px-3">
              <p className="text-[10px] font-semibold tracking-[0.06em] text-admin-muted uppercase lg:text-[9px] xl:text-[10px]">
                Planned
              </p>
              <p className="mt-1 text-[18px] leading-none font-semibold tracking-[-0.01em] text-admin-ink tabular-nums lg:mt-0.5 lg:text-[15px] xl:mt-1 xl:text-[18px]">
                428 hrs
              </p>
            </div>
            <div className="pl-3">
              <p className="text-[10px] font-semibold tracking-[0.06em] text-admin-muted uppercase lg:text-[9px] xl:text-[10px]">
                Completion
              </p>
              <p className="mt-1 text-[18px] leading-none font-semibold tracking-[-0.01em] text-admin-ink tabular-nums lg:mt-0.5 lg:text-[15px] xl:mt-1 xl:text-[18px]">
                96%
              </p>
            </div>
          </div>
        </Card>

        <Card className="flex h-full flex-col p-4 sm:p-5 lg:p-3.5 xl:col-span-4 xl:p-4">
          <div className="flex items-start justify-between gap-3 lg:gap-2 xl:gap-3">
            <div>
              <h2 className="text-[15px] leading-tight font-semibold text-admin-ink lg:text-[13.5px] xl:text-[15px]">
                Today&apos;s schedule
              </h2>
              <p className="mt-1 text-[12px] text-admin-muted lg:text-[10.5px] xl:mt-1 xl:text-[12px]">
                Monday, 28 December · {todayVisits.length} visits
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("appointments")}
              className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-[6px] border border-admin-border bg-white px-2 text-[11px] font-medium text-admin-secondary transition-colors hover:bg-admin-subtle lg:h-6.5 lg:px-1.5 lg:text-[10px] xl:h-7 xl:px-2 xl:text-[11px]"
            >
              Calendar
              <Icon
                name="arrowRight"
                className="h-3 w-3 lg:h-2.5 lg:w-2.5 xl:h-3 xl:w-3"
              />
            </button>
          </div>

          <ul className="mt-3 flex flex-1 flex-col divide-y divide-admin-divider lg:mt-2.5 xl:mt-3">
            {todayVisits.map((appointment) => (
              <li
                key={appointment.id}
                className="flex items-center gap-2.5 py-2.5 lg:gap-2 lg:py-2 xl:gap-2.5 xl:py-2.5"
              >
                <span className="w-[48px] shrink-0 text-[11.5px] leading-tight font-semibold text-admin-ink tabular-nums lg:w-[44px] lg:text-[10.5px] xl:w-[48px] xl:text-[11.5px]">
                  {appointment.time}
                  <span className="mt-0.5 block text-[10px] font-normal text-admin-muted lg:text-[9px] xl:text-[10px]">
                    {appointment.duration}
                  </span>
                </span>
                <Avatar name={appointment.client} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-medium text-admin-ink lg:text-[11px] xl:text-[12px]">
                    {appointment.client}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-admin-muted lg:text-[10px] xl:text-[11px]">
                    {appointment.service} · {appointment.carer}
                  </p>
                </div>
                <AppointmentStatusPill status={appointment.status} />
              </li>
            ))}
          </ul>

          <div className="mt-2.5 flex items-center justify-between border-t border-admin-divider pt-3 lg:pt-2.5 xl:mt-3 xl:pt-3">
            <div className="flex items-center gap-2 lg:gap-1.5 xl:gap-2">
              <div className="flex -space-x-1.5">
                {TEAM_ON_SHIFT.map((member) => (
                  <Avatar
                    key={member.name}
                    name={member.name}
                    size="sm"
                    className="ring-2 ring-white"
                  />
                ))}
              </div>
              <p className="text-[11px] text-admin-muted lg:text-[10px] xl:text-[11px]">
                {TEAM_ON_SHIFT.length} carers on shift
              </p>
            </div>
            <span className="text-[10px] font-semibold tracking-[0.06em] text-admin-muted uppercase lg:text-[9px] xl:text-[10px]">
              {todayVisits.reduce((total, visit) => {
                const parsed = Number.parseFloat(visit.duration);
                return total + (Number.isFinite(parsed) ? parsed : 0);
              }, 0)}
              h rostered
            </span>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:gap-3 xl:grid-cols-12 xl:gap-4">
        <Card className="p-4 sm:p-5 lg:p-3.5 xl:col-span-8 xl:p-4">
          <div className="flex items-start justify-between gap-3 lg:gap-2 xl:gap-3">
            <div>
              <h2 className="text-[15px] leading-tight font-semibold text-admin-ink lg:text-[13.5px] xl:text-[15px]">
                Recent referrals
              </h2>
              <p className="mt-1 text-[12px] text-admin-muted lg:text-[10.5px] xl:mt-1 xl:text-[12px]">
                Latest enquiries across all services
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("referrals")}
              className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-[6px] border border-admin-border bg-white px-2 text-[11px] font-medium text-admin-secondary transition-colors hover:bg-admin-subtle lg:h-6.5 lg:px-1.5 lg:text-[10px] xl:h-7 xl:px-2 xl:text-[11px]"
            >
              View all
              <Icon
                name="arrowRight"
                className="h-3 w-3 lg:h-2.5 lg:w-2.5 xl:h-3 xl:w-3"
              />
            </button>
          </div>

          <div className="mt-4 hidden grid-cols-[minmax(0,1.5fr)_minmax(0,1.2fr)_auto] gap-3 border-b border-admin-divider px-2 pb-2 text-[10px] font-semibold tracking-[0.06em] text-admin-muted uppercase sm:grid lg:mt-3 lg:gap-2.5 lg:px-1.5 lg:pb-1.5 lg:text-[9px] xl:mt-4 xl:gap-3 xl:px-2 xl:pb-2 xl:text-[10px]">
            <span>Client</span>
            <span>Service</span>
            <span className="text-right">Status</span>
          </div>

          <div className="divide-y divide-admin-divider">
            {recentReferrals.map((referral) => (
              <button
                key={referral.ref}
                type="button"
                onClick={() => onNavigate("referrals")}
                className="grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-2 py-2.5 text-left transition-colors hover:bg-admin-subtle sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1.2fr)_auto] lg:gap-2.5 lg:px-1.5 lg:py-2 xl:gap-3 xl:px-2 xl:py-2.5"
              >
                <span className="flex min-w-0 items-center gap-2.5 lg:gap-2 xl:gap-2.5">
                  <Avatar name={referral.client} size="md" />
                  <span className="min-w-0">
                    <span className="block truncate text-[12.5px] font-medium text-admin-ink lg:text-[11.5px] xl:text-[12.5px]">
                      {referral.client}
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] text-admin-muted lg:text-[10px] xl:text-[11px]">
                      {referral.ref} · {referral.received}
                    </span>
                  </span>
                </span>
                <span className="hidden truncate text-[12px] text-admin-muted sm:block lg:text-[11px] xl:text-[12px]">
                  {referral.service}
                </span>
                <ReferralStatusPill status={referral.status} />
              </button>
            ))}
          </div>
        </Card>

        <Card className="flex flex-col p-4 sm:p-5 lg:p-3.5 xl:col-span-4 xl:p-4">
          <div className="flex items-start justify-between gap-3 lg:gap-2 xl:gap-3">
            <div>
              <h2 className="text-[15px] leading-tight font-semibold text-admin-ink lg:text-[13.5px] xl:text-[15px]">
                Service demand
              </h2>
              <p className="mt-1 text-[12px] text-admin-muted lg:text-[10.5px] xl:mt-1 xl:text-[12px]">
                Active clients by service
              </p>
            </div>
            <span className="inline-flex items-center rounded-[5px] bg-admin-elevated px-1.5 py-0.5 text-[10.5px] font-medium text-admin-secondary lg:text-[9.5px] xl:text-[10.5px]">
              128 active
            </span>
          </div>

          <ul className="mt-4 space-y-3 lg:mt-3 lg:space-y-2.5 xl:mt-4 xl:space-y-3">
            {SERVICES.map((service, index) => {
              const stat = SERVICE_STATS[service.slug];
              return (
                <li key={service.slug}>
                  <div className="flex items-baseline justify-between gap-3 lg:gap-2 xl:gap-3">
                    <span className="text-[11.5px] font-medium text-admin-secondary lg:text-[10.5px] xl:text-[11.5px]">
                      {stat.category}
                    </span>
                    <span className="text-[11.5px] font-semibold text-admin-ink tabular-nums lg:text-[10.5px] xl:text-[11.5px]">
                      {stat.activeClients}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-admin-elevated lg:mt-1 lg:h-1 xl:mt-1.5 xl:h-1.5">
                    <div
                      className={cn(
                        "h-full rounded-full",
                        index === 0 ? "bg-brand-dark" : "bg-[#9dbbae]",
                      )}
                      style={{
                        width: `${Math.round(
                          (stat.activeClients / maxServiceClients) * 100,
                        )}%`,
                      }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="mt-4 flex items-start gap-2 border-t border-admin-divider pt-3 lg:mt-3 lg:pt-2.5 xl:mt-4 xl:pt-3">
            <Icon
              name="spark"
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-gold lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
            />
            <p className="text-[11px] leading-relaxed text-admin-muted lg:text-[10px] xl:text-[11px]">
              Personal Care is at 92% capacity this fortnight.
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
