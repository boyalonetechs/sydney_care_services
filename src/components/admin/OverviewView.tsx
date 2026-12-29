"use client";

import type { AdminView } from "@/data/admin";
import type { AuthUser, DashboardData, WeeklyHoursPoint } from "@/lib/api";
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
  dashboard: DashboardData;
  user: AuthUser;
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
};

const PLOT_WIDTH = CHART.width - CHART.left - CHART.right;
const PLOT_HEIGHT = CHART.height - CHART.top - CHART.bottom;
const BASELINE = CHART.top + PLOT_HEIGHT;

function chartPoint(value: number, index: number, total: number, max: number) {
  return {
    x: CHART.left + (PLOT_WIDTH * index) / Math.max(total - 1, 1),
    y: CHART.top + PLOT_HEIGHT * (1 - value / max),
  };
}

function linePath(points: { x: number; y: number }[]) {
  return points
    .map(
      (point, index) =>
        `${index === 0 ? "M" : "L"}${point.x.toFixed(1)} ${point.y.toFixed(1)}`,
    )
    .join(" ");
}

function chartScale(points: WeeklyHoursPoint[]) {
  const highest = points.reduce(
    (max, point) => Math.max(max, point.planned, point.delivered),
    0,
  );
  return Math.max(20, Math.ceil(highest / 20) * 20);
}

function formatHours(value: number) {
  return Number.isInteger(value)
    ? String(value)
    : value.toFixed(1).replace(/\.0$/, "");
}

export default function OverviewView({
  dashboard,
  user,
  onNavigate,
}: OverviewViewProps) {
  const firstName = user.name.split(/\s+/)[0] || user.name;
  const newReferralCount = dashboard.newReferralCount;
  const todayVisits = dashboard.todayVisits;

  const stats: OverviewStat[] = [
    {
      label: "Care hours delivered",
      value: formatHours(dashboard.deliveredTotal),
      unit: "hrs",
      trend: `${dashboard.completionPercent}% of plan`,
      trendTone: dashboard.completionPercent >= 95 ? "positive" : "warning",
      footer: `${formatHours(dashboard.plannedTotal)} hrs planned this week`,
      icon: "heart",
      tone: "bg-[#eff8f6] text-[#164e4a]",
    },
    {
      label: "Active clients",
      value: String(dashboard.activeClients),
      trend: `${dashboard.serviceDemand.length} services`,
      trendTone: "positive",
      footer: "Receiving regular support",
      icon: "clients",
      tone: "bg-[#eef2f6] text-[#344054]",
    },
    {
      label: "Referrals received",
      value: String(dashboard.newReferralsTotal),
      trend:
        newReferralCount > 0 ? `${newReferralCount} to review` : "All reviewed",
      trendTone: newReferralCount > 0 ? "warning" : "positive",
      footer: "Across all intake channels",
      icon: "referrals",
      tone: "bg-[#fffaeb] text-[#b54708]",
    },
    {
      label: "Upcoming visits",
      value: String(dashboard.upcomingVisits),
      trend: `${dashboard.confirmedVisits} confirmed`,
      trendTone: "neutral",
      footer: `${dashboard.pendingVisits} pending this week`,
      icon: "calendar",
      tone: "bg-[#eff8f6] text-[#164e4a]",
    },
  ];

  const chartMax = chartScale(dashboard.weeklyHours);
  const deliveredPoints = dashboard.weeklyHours.map((entry, index) =>
    chartPoint(
      entry.delivered,
      index,
      dashboard.weeklyHours.length,
      chartMax,
    ),
  );
  const plannedPoints = dashboard.weeklyHours.map((entry, index) =>
    chartPoint(entry.planned, index, dashboard.weeklyHours.length, chartMax),
  );
  const deliveredLine = linePath(deliveredPoints);
  const plannedLine = linePath(plannedPoints);
  const hasChartPoints =
    deliveredPoints.length > 0 &&
    dashboard.weeklyHours.some(
      (entry) => entry.planned > 0 || entry.delivered > 0,
    );
  const deliveredArea = deliveredPoints.length > 0
    ? `${deliveredLine} L${deliveredPoints[deliveredPoints.length - 1].x.toFixed(1)} ${BASELINE} L${deliveredPoints[0].x.toFixed(1)} ${BASELINE} Z`
    : "";
  const peakDelivered = dashboard.weeklyHours.reduce(
    (peak, entry) =>
      entry.delivered > peak.delivered ? entry : peak,
    dashboard.weeklyHours[0] ?? { day: "today", delivered: 0, planned: 0 },
  );
  const tickValues = Array.from({ length: 5 }, (_, index) =>
    Math.round((chartMax / 4) * index),
  );

  const maxServiceClients = Math.max(
    1,
    ...dashboard.serviceDemand.map((service) => service.activeClients),
  );
  const highestDemand = dashboard.serviceDemand.reduce<
    DashboardData["serviceDemand"][number] | null
  >(
    (top, service) =>
      !top || service.activeClients > top.activeClients ? service : top,
    null,
  );
  const demandNote =
    highestDemand && highestDemand.activeClients > 0
      ? `${highestDemand.category} has the largest active caseload (${highestDemand.activeClients} ${highestDemand.activeClients === 1 ? "client" : "clients"}).`
      : "No active clients are assigned to services yet.";

  return (
    <div className="space-y-5 lg:space-y-4 xl:space-y-5">
      <ViewHeader
        eyebrow={dashboard.todayLabel}
        title="Overview"
        description={
          newReferralCount > 0
            ? `Welcome back, ${firstName}. ${newReferralCount} new ${newReferralCount === 1 ? "referral awaits" : "referrals await"} a first review and ${todayVisits.length} ${todayVisits.length === 1 ? "visit is" : "visits are"} scheduled today.`
            : `Welcome back, ${firstName}. You're all caught up on new referrals and ${todayVisits.length} ${todayVisits.length === 1 ? "visit is" : "visits are"} scheduled today.`
        }
        aside={
          <span className="inline-flex w-fit items-center gap-1.5 rounded-[7px] border border-admin-border bg-white px-2.5 py-1.5 text-[11.5px] font-medium text-admin-secondary shadow-[0_1px_2px_rgba(16,24,40,0.03)] lg:px-2 lg:py-1 lg:text-[10.5px] xl:px-2.5 xl:py-1.5 xl:text-[11.5px]">
            <Icon
              name="calendar"
              className="h-3.5 w-3.5 text-admin-muted lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
            />
            {dashboard.weekLabel}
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
                Delivered against planned · {dashboard.weekLabel}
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

          {hasChartPoints ? (
            <div className="mt-4 overflow-x-auto pb-1 lg:mt-3 xl:mt-4">
              <svg
                viewBox={`0 0 ${CHART.width} ${CHART.height}`}
                className="h-auto w-full min-w-[520px] lg:min-w-0 xl:min-w-[520px]"
                role="img"
                aria-label={`Line chart showing care hours delivered and planned by day, peaking at ${peakDelivered.delivered} delivered hours on ${peakDelivered.day}.`}
              >
                <defs>
                  <linearGradient id="hoursFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#164e4a" stopOpacity="0.14" />
                    <stop offset="100%" stopColor="#164e4a" stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {tickValues.map((value) => {
                  const y =
                    CHART.top + PLOT_HEIGHT * (1 - value / chartMax);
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

                <path d={deliveredArea} fill="url(#hoursFill)" />
                <path
                  d={plannedLine}
                  fill="none"
                  stroke="#b89f5d"
                  strokeWidth="1.5"
                  strokeDasharray="5 4"
                  strokeLinecap="round"
                  opacity="0.9"
                />
                <path
                  d={deliveredLine}
                  fill="none"
                  stroke="#164e4a"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {deliveredPoints.map((point, index) => {
                  const isLast = index === deliveredPoints.length - 1;
                  return (
                    <circle
                      key={dashboard.weeklyHours[index].day}
                      cx={point.x}
                      cy={point.y}
                      r={isLast ? 3.5 : 2.5}
                      fill={isLast ? "#b89f5d" : "#ffffff"}
                      stroke={isLast ? "#ffffff" : "#164e4a"}
                      strokeWidth={isLast ? 1.5 : 1.8}
                    />
                  );
                })}

                {dashboard.weeklyHours.map((entry, index) => (
                  <text
                    key={entry.day}
                    x={deliveredPoints[index].x}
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
          ) : (
            <div className="mt-4 flex min-h-[200px] flex-1 items-center justify-center rounded-[8px] border border-dashed border-admin-border-strong bg-admin-subtle text-[12px] text-admin-muted">
              No care hours have been recorded for this week yet.
            </div>
          )}

          <div className="mt-3 grid grid-cols-3 divide-x divide-admin-border border-t border-admin-divider pt-3 lg:mt-2.5 lg:pt-2.5 xl:mt-3 xl:pt-3">
            <div className="pr-3">
              <p className="text-[10px] font-semibold tracking-[0.06em] text-admin-muted uppercase lg:text-[9px] xl:text-[10px]">
                Delivered
              </p>
              <p className="mt-1 text-[18px] leading-none font-semibold tracking-[-0.01em] text-admin-ink tabular-nums lg:mt-0.5 lg:text-[15px] xl:mt-1 xl:text-[18px]">
                {formatHours(dashboard.deliveredTotal)} hrs
              </p>
            </div>
            <div className="px-3">
              <p className="text-[10px] font-semibold tracking-[0.06em] text-admin-muted uppercase lg:text-[9px] xl:text-[10px]">
                Planned
              </p>
              <p className="mt-1 text-[18px] leading-none font-semibold tracking-[-0.01em] text-admin-ink tabular-nums lg:mt-0.5 lg:text-[15px] xl:mt-1 xl:text-[18px]">
                {formatHours(dashboard.plannedTotal)} hrs
              </p>
            </div>
            <div className="pl-3">
              <p className="text-[10px] font-semibold tracking-[0.06em] text-admin-muted uppercase lg:text-[9px] xl:text-[10px]">
                Completion
              </p>
              <p className="mt-1 text-[18px] leading-none font-semibold tracking-[-0.01em] text-admin-ink tabular-nums lg:mt-0.5 lg:text-[15px] xl:mt-1 xl:text-[18px]">
                {dashboard.completionPercent}%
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
                {dashboard.todayLabel} · {todayVisits.length}{" "}
                {todayVisits.length === 1 ? "visit" : "visits"}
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

          {todayVisits.length > 0 ? (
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
          ) : (
            <div className="mt-3 flex flex-1 items-center justify-center rounded-[8px] border border-dashed border-admin-border-strong bg-admin-subtle px-4 py-8 text-center text-[12px] text-admin-muted">
              No visits are scheduled for today.
            </div>
          )}

          <div className="mt-2.5 flex items-center justify-between border-t border-admin-divider pt-3 lg:pt-2.5 xl:mt-3 xl:pt-3">
            <div className="flex items-center gap-2 lg:gap-1.5 xl:gap-2">
              <div className="flex -space-x-1.5">
                {dashboard.teamOnShift.slice(0, 5).map((member) => (
                  <Avatar
                    key={member.id}
                    name={member.name}
                    size="sm"
                    className="ring-2 ring-white"
                  />
                ))}
              </div>
              <p className="text-[11px] text-admin-muted lg:text-[10px] xl:text-[11px]">
                {dashboard.teamOnShift.length} carers on shift
              </p>
            </div>
            <span className="text-[10px] font-semibold tracking-[0.06em] text-admin-muted uppercase lg:text-[9px] xl:text-[10px]">
              {todayVisits
                .reduce((total, visit) => {
                  const parsed = Number.parseFloat(visit.duration);
                  return total + (Number.isFinite(parsed) ? parsed : 0);
                }, 0)
                .toFixed(1)
                .replace(/\.0$/, "")}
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

          {dashboard.recentReferrals.length > 0 ? (
            <div className="divide-y divide-admin-divider">
              {dashboard.recentReferrals.map((referral) => (
                <button
                  key={referral.id}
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
          ) : (
            <p className="mt-4 rounded-[8px] border border-dashed border-admin-border-strong bg-admin-subtle px-4 py-8 text-center text-[12px] text-admin-muted">
              No referrals have been received yet.
            </p>
          )}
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
              {dashboard.activeClients} active
            </span>
          </div>

          <ul className="mt-4 space-y-3 lg:mt-3 lg:space-y-2.5 xl:mt-4 xl:space-y-3">
            {dashboard.serviceDemand.map((service, index) => (
              <li key={service.slug}>
                <div className="flex items-baseline justify-between gap-3 lg:gap-2 xl:gap-3">
                  <span className="text-[11.5px] font-medium text-admin-secondary lg:text-[10.5px] xl:text-[11.5px]">
                    {service.category}
                  </span>
                  <span className="text-[11.5px] font-semibold text-admin-ink tabular-nums lg:text-[10.5px] xl:text-[11.5px]">
                    {service.activeClients}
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
                        (service.activeClients / maxServiceClients) * 100,
                      )}%`,
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-4 flex items-start gap-2 border-t border-admin-divider pt-3 lg:mt-3 lg:pt-2.5 xl:mt-4 xl:pt-3">
            <Icon
              name="spark"
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-gold lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
            />
            <p className="text-[11px] leading-relaxed text-admin-muted lg:text-[10px] xl:text-[11px]">
              {demandNote}
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
