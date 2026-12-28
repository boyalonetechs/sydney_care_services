"use client";

import {
  CARE_HOURS_TREND,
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

interface OverviewStat {
  label: string;
  value: string;
  delta: string;
  footer: string;
  icon: IconName;
  tone: string;
}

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

const SPARK_POINTS = CARE_HOURS_TREND.map((value, index) => {
  const min = Math.min(...CARE_HOURS_TREND);
  const max = Math.max(...CARE_HOURS_TREND);
  return {
    x: (index / (CARE_HOURS_TREND.length - 1)) * 128 + 2,
    y: 38 - ((value - min) / (max - min)) * 30,
  };
});
const SPARK_LINE = SPARK_POINTS.map(
  (point, index) =>
    `${index === 0 ? "M" : "L"}${point.x.toFixed(1)} ${point.y.toFixed(1)}`,
).join(" ");
const SPARK_AREA = `${SPARK_LINE} L130 40 L2 40 Z`;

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
      label: "Active clients",
      value: "128",
      delta: "+6 this month",
      footer: "Across six support services",
      icon: "clients",
      tone: "bg-[#e3efe7] text-[#1f574b]",
    },
    {
      label: "New referrals",
      value: String(referrals.length),
      delta: newReferralCount > 0 ? `${newReferralCount} to review` : "All reviewed",
      footer: "Average response 4.2 hrs",
      icon: "referrals",
      tone: "bg-[#f5edd8] text-[#786224]",
    },
    {
      label: "Upcoming visits",
      value: String(appointments.length),
      delta: "Mon–Fri",
      footer: `${confirmedVisits} confirmed · ${pendingVisits} pending`,
      icon: "calendar",
      tone: "bg-[#dcebe9] text-[#164e4a]",
    },
  ];

  return (
    <div className="space-y-6 lg:space-y-5 xl:space-y-6">
      <ViewHeader
        eyebrow="Monday, 28 December"
        title="Good morning, Amara."
        description={
          newReferralCount > 0
            ? `${newReferralCount} new ${newReferralCount === 1 ? "referral awaits" : "referrals await"} a first review and ${todayVisits.length} visits are scheduled today.`
            : `You're all caught up on new referrals. ${todayVisits.length} visits are scheduled today.`
        }
      />

      <div className="grid gap-4 lg:gap-3 xl:grid-cols-12 xl:gap-4">
        <section className="relative overflow-hidden rounded-[24px] bg-[linear-gradient(135deg,#164e4a_0%,#0f3c38_100%)] p-6 text-brand-cream shadow-[0_12px_32px_rgba(22,78,74,0.16)] lg:rounded-[20px] lg:p-4 xl:col-span-4 xl:rounded-[24px] xl:p-6">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -right-12 h-48 w-48 rounded-full bg-[radial-gradient(circle,rgba(184,159,93,0.32),transparent_68%)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-20 -left-14 h-48 w-48 rounded-full border border-white/[0.07]"
          />

          <div className="relative flex items-start justify-between">
            <div>
              <p className="text-[10.5px] font-semibold tracking-[0.18em] text-brand-sage/85 uppercase lg:text-[9px] lg:tracking-[0.14em] xl:text-[10.5px] xl:tracking-[0.18em]">
                Care hours delivered
              </p>
              <p className="mt-4 flex items-baseline gap-2 lg:mt-3 xl:mt-4">
                <span className="font-serif text-[52px] leading-none font-semibold text-brand-cream tabular-nums lg:text-[42px] xl:text-[52px]">
                  412
                </span>
                <span className="text-[13px] font-medium text-brand-sage/80 lg:text-[11.5px] xl:text-[13px]">
                  hrs
                </span>
              </p>
              <p className="mt-2 text-[12px] text-[#d5e4dc]/70 lg:mt-1.5 lg:text-[11px] xl:mt-2 xl:text-[12px]">
                This week across six services
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-white/10 text-[#e4d3a3] lg:h-8 lg:w-8 lg:rounded-[11px] xl:h-10 xl:w-10 xl:rounded-[14px]">
              <Icon
                name="heart"
                className="h-5 w-5 lg:h-4 lg:w-4 xl:h-5 xl:w-5"
              />
            </span>
          </div>

          <div className="relative mt-5 flex items-end justify-between gap-4 lg:mt-4 xl:mt-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-[#e7efe9] lg:gap-1 lg:px-2 lg:py-0.5 lg:text-[10px] xl:gap-1.5 xl:px-2.5 xl:py-1 xl:text-[11px]">
              <Icon
                name="trendUp"
                className="h-3.5 w-3.5 text-[#d9c187] lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
              />
              +12% vs last week
            </span>
            <svg
              viewBox="0 0 132 42"
              className="h-[42px] w-[132px] shrink-0 lg:h-[34px] lg:w-[104px] xl:h-[42px] xl:w-[132px]"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#b89f5d" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#b89f5d" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d={SPARK_AREA} fill="url(#sparkFill)" />
              <path
                d={SPARK_LINE}
                fill="none"
                stroke="#d9c187"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle
                cx={SPARK_POINTS[SPARK_POINTS.length - 1].x}
                cy={SPARK_POINTS[SPARK_POINTS.length - 1].y}
                r="2.8"
                fill="#f4f1ea"
              />
            </svg>
          </div>
        </section>

        <div className="grid gap-4 sm:grid-cols-3 lg:gap-3 xl:col-span-8 xl:gap-4">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="rounded-[22px] border border-[#e7e0d1] bg-white p-5 lg:rounded-[18px] lg:p-4 xl:rounded-[22px] xl:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-[12px] lg:h-8 lg:w-8 lg:rounded-[10px] xl:h-9 xl:w-9 xl:rounded-[12px]",
                    stat.tone,
                  )}
                >
                  <Icon
                    name={stat.icon}
                    className="h-[18px] w-[18px] lg:h-4 lg:w-4 xl:h-[18px] xl:w-[18px]"
                  />
                </span>
                <span className="rounded-full bg-[#f6f2e9] px-2 py-1 text-[10px] font-semibold whitespace-nowrap text-brand-dark/65 lg:px-1.5 lg:py-0.5 lg:text-[9px] xl:px-2 xl:py-1 xl:text-[10px]">
                  {stat.delta}
                </span>
              </div>
              <p className="mt-4 font-serif text-[36px] leading-none font-semibold text-brand-dark tabular-nums lg:mt-3 lg:text-[30px] xl:mt-4 xl:text-[36px]">
                {stat.value}
              </p>
              <p className="mt-2 text-[13px] font-semibold text-brand-text/80 lg:mt-1.5 lg:text-[11.5px] xl:mt-2 xl:text-[13px]">
                {stat.label}
              </p>
              <p className="mt-1 text-[11.5px] text-brand-muted lg:text-[10px] xl:text-[11.5px]">
                {stat.footer}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:gap-3 xl:grid-cols-12 xl:gap-4">
        <Card className="flex flex-col p-5 sm:p-6 lg:p-4 xl:col-span-7 xl:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4 lg:gap-3 xl:gap-4">
            <div>
              <h2 className="font-serif text-[21px] leading-tight font-semibold text-brand-dark lg:text-[18px] xl:text-[21px]">
                Care hours by day
              </h2>
              <p className="mt-1 text-[12px] text-brand-muted lg:text-[10.5px] xl:mt-1 xl:text-[12px]">
                Delivered against planned · week of 28 Dec
              </p>
            </div>
            <div className="flex items-center gap-4 text-[11px] font-medium text-brand-text/65 lg:gap-3 lg:text-[10px] xl:gap-4 xl:text-[11px]">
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

          <div className="mt-5 overflow-x-auto pb-1 lg:mt-3 xl:mt-5">
            <svg
              viewBox={`0 0 ${CHART.width} ${CHART.height}`}
              className="h-auto w-full min-w-[520px] lg:min-w-0 xl:min-w-[520px]"
              role="img"
              aria-label="Line chart showing care hours delivered and planned from Monday to Sunday, peaking at 72 delivered hours on Monday."
            >
              <defs>
                <linearGradient id="hoursFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#9dbbae" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#9dbbae" stopOpacity="0.03" />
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
                      stroke="#ece6da"
                      strokeWidth="1"
                      strokeDasharray={value === 0 ? undefined : "3 5"}
                    />
                    <text
                      x={CHART.left - 10}
                      y={y + 3}
                      textAnchor="end"
                      fontSize="10"
                      fill="#8b958f"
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
                strokeWidth="1.6"
                strokeDasharray="5 5"
                strokeLinecap="round"
                opacity="0.85"
              />
              <path
                d={DELIVERED_LINE}
                fill="none"
                stroke="#164e4a"
                strokeWidth="2.4"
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
                    r={isLast ? 4 : 3}
                    fill={isLast ? "#b89f5d" : "#ffffff"}
                    stroke={isLast ? "#f4f1ea" : "#164e4a"}
                    strokeWidth={isLast ? 1.5 : 2}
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
                  fill="#6f7b75"
                >
                  {entry.day}
                </text>
              ))}
            </svg>
          </div>

          <div className="mt-4 grid grid-cols-3 divide-x divide-[#eee8dc] border-t border-[#f0ebe0] pt-4 lg:mt-3 lg:pt-3 xl:mt-4 xl:pt-4">
            <div className="pr-3">
              <p className="text-[10px] font-semibold tracking-[0.14em] text-brand-muted uppercase lg:text-[8.5px] lg:tracking-[0.1em] xl:text-[10px] xl:tracking-[0.14em]">
                Delivered
              </p>
              <p className="mt-1.5 font-serif text-[20px] leading-none font-semibold text-brand-dark tabular-nums lg:mt-1 lg:text-[17px] xl:mt-1.5 xl:text-[20px]">
                412 hrs
              </p>
            </div>
            <div className="px-3">
              <p className="text-[10px] font-semibold tracking-[0.14em] text-brand-muted uppercase lg:text-[8.5px] lg:tracking-[0.1em] xl:text-[10px] xl:tracking-[0.14em]">
                Planned
              </p>
              <p className="mt-1.5 font-serif text-[20px] leading-none font-semibold text-brand-dark tabular-nums lg:mt-1 lg:text-[17px] xl:mt-1.5 xl:text-[20px]">
                428 hrs
              </p>
            </div>
            <div className="pl-3">
              <p className="text-[10px] font-semibold tracking-[0.14em] text-brand-muted uppercase lg:text-[8.5px] lg:tracking-[0.1em] xl:text-[10px] xl:tracking-[0.14em]">
                Completion
              </p>
              <p className="mt-1.5 font-serif text-[20px] leading-none font-semibold text-brand-dark tabular-nums lg:mt-1 lg:text-[17px] xl:mt-1.5 xl:text-[20px]">
                96%
              </p>
            </div>
          </div>
        </Card>

        <Card className="flex h-full flex-col p-5 sm:p-6 lg:p-4 xl:col-span-5 xl:p-6">
          <div className="flex items-start justify-between gap-3 lg:gap-2 xl:gap-3">
            <div>
              <h2 className="font-serif text-[21px] leading-tight font-semibold text-brand-dark lg:text-[18px] xl:text-[21px]">
                Today&apos;s schedule
              </h2>
              <p className="mt-1 text-[12px] text-brand-muted lg:text-[10.5px] xl:mt-1 xl:text-[12px]">
                Monday, 28 December · {todayVisits.length} visits
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("appointments")}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-2 py-1 text-[11.5px] font-semibold text-brand-dark transition-colors hover:bg-[#f4f0e6] lg:text-[10px] xl:text-[11.5px]"
            >
              Calendar
              <Icon
                name="arrowRight"
                className="h-3.5 w-3.5 lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
              />
            </button>
          </div>

          <ul className="mt-4 flex flex-1 flex-col divide-y divide-[#f0ebe0] lg:mt-3 xl:mt-4">
            {todayVisits.map((appointment) => (
              <li
                key={appointment.id}
                className="flex items-center gap-3 py-2.5 lg:gap-2.5 lg:py-2 xl:gap-3 xl:py-2.5"
              >
                <span className="w-[52px] shrink-0 text-[12px] leading-tight font-semibold text-brand-dark tabular-nums lg:w-[46px] lg:text-[11px] xl:w-[52px] xl:text-[12px]">
                  {appointment.time}
                  <span className="mt-0.5 block text-[10px] font-normal text-brand-muted lg:text-[9px] xl:text-[10px]">
                    {appointment.duration}
                  </span>
                </span>
                <Avatar
                  name={appointment.client}
                  size="md"
                  className="lg:h-8 lg:w-8 lg:text-[10.5px] xl:h-9 xl:w-9 xl:text-[11.5px]"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-semibold text-brand-text lg:text-[11.5px] xl:text-[12.5px]">
                    {appointment.client}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-brand-muted lg:text-[10px] xl:text-[11px]">
                    {appointment.service} · {appointment.carer}
                  </p>
                </div>
                <AppointmentStatusPill status={appointment.status} />
              </li>
            ))}
          </ul>

          <div className="mt-3 flex items-center justify-between border-t border-[#f0ebe0] pt-4 lg:mt-2 lg:pt-3 xl:mt-3 xl:pt-4">
            <div className="flex items-center gap-2.5 lg:gap-2 xl:gap-2.5">
              <div className="flex -space-x-2">
                {TEAM_ON_SHIFT.map((member) => (
                  <Avatar
                    key={member.name}
                    name={member.name}
                    size="sm"
                    className="ring-2 ring-white"
                  />
                ))}
              </div>
              <p className="text-[11.5px] text-brand-text/65 lg:text-[10.5px] xl:text-[11.5px]">
                {TEAM_ON_SHIFT.length} carers on shift
              </p>
            </div>
            <span className="text-[10.5px] font-semibold tracking-[0.12em] text-brand-muted uppercase lg:text-[9.5px] lg:tracking-[0.08em] xl:text-[10.5px] xl:tracking-[0.12em]">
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
        <Card className="p-5 sm:p-6 lg:p-4 xl:col-span-8 xl:p-6">
          <div className="flex items-start justify-between gap-3 lg:gap-2 xl:gap-3">
            <div>
              <h2 className="font-serif text-[21px] leading-tight font-semibold text-brand-dark lg:text-[18px] xl:text-[21px]">
                Recent referrals
              </h2>
              <p className="mt-1 text-[12px] text-brand-muted lg:text-[10.5px] xl:mt-1 xl:text-[12px]">
                Latest enquiries across all services
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("referrals")}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-[#f6f2e9] px-3 py-1.5 text-[11.5px] font-semibold text-brand-dark transition-colors hover:bg-[#efe9dc] lg:px-2.5 lg:py-1 lg:text-[10.5px] xl:px-3 xl:py-1.5 xl:text-[11.5px]"
            >
              View all
              <Icon
                name="arrowRight"
                className="h-3.5 w-3.5 lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
              />
            </button>
          </div>

          <div className="mt-5 hidden grid-cols-[minmax(0,1.5fr)_minmax(0,1.2fr)_auto] gap-4 px-3 pb-2 text-[10px] font-semibold tracking-[0.14em] text-brand-muted/85 uppercase sm:grid lg:mt-3 lg:gap-3 lg:px-2 lg:pb-1.5 lg:text-[9px] lg:tracking-[0.1em] xl:mt-5 xl:gap-4 xl:px-3 xl:pb-2 xl:text-[10px] xl:tracking-[0.14em]">
            <span>Client</span>
            <span>Service</span>
            <span className="text-right">Status</span>
          </div>

          <div className="divide-y divide-[#f0ebe0] sm:mt-0">
            {recentReferrals.map((referral) => (
              <button
                key={referral.ref}
                type="button"
                onClick={() => onNavigate("referrals")}
                className="grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-xl px-3 py-3 text-left transition-colors hover:bg-[#faf7f1] sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1.2fr)_auto] lg:gap-3 lg:px-2 lg:py-2 xl:gap-4 xl:px-3 xl:py-3"
              >
                <span className="flex min-w-0 items-center gap-3 lg:gap-2.5 xl:gap-3">
                  <Avatar
                    name={referral.client}
                    size="md"
                    className="lg:h-8 lg:w-8 lg:text-[10.5px] xl:h-9 xl:w-9 xl:text-[11.5px]"
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-semibold text-brand-text lg:text-[11.5px] xl:text-[13px]">
                      {referral.client}
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] text-brand-muted lg:text-[10px] xl:text-[11px]">
                      {referral.ref} · {referral.received}
                    </span>
                  </span>
                </span>
                <span className="hidden truncate text-[12.5px] text-brand-text/70 sm:block lg:text-[11px] xl:text-[12.5px]">
                  {referral.service}
                </span>
                <ReferralStatusPill status={referral.status} />
              </button>
            ))}
          </div>
        </Card>

        <Card className="flex flex-col p-5 sm:p-6 lg:p-4 xl:col-span-4 xl:p-6">
          <div className="flex items-start justify-between gap-3 lg:gap-2 xl:gap-3">
            <div>
              <h2 className="font-serif text-[21px] leading-tight font-semibold text-brand-dark lg:text-[18px] xl:text-[21px]">
                Service demand
              </h2>
              <p className="mt-1 text-[12px] text-brand-muted lg:text-[10.5px] xl:mt-1 xl:text-[12px]">
                Active clients by service
              </p>
            </div>
            <span className="rounded-full bg-[#f6f2e9] px-2.5 py-1 text-[10.5px] font-semibold text-brand-dark/70 lg:px-2 lg:py-0.5 lg:text-[9.5px] xl:px-2.5 xl:py-1 xl:text-[10.5px]">
              128 active
            </span>
          </div>

          <ul className="mt-5 space-y-3.5 lg:mt-3 lg:space-y-2.5 xl:mt-5 xl:space-y-3.5">
            {SERVICES.map((service, index) => {
              const stat = SERVICE_STATS[service.slug];
              return (
                <li key={service.slug}>
                  <div className="flex items-baseline justify-between gap-3 lg:gap-2 xl:gap-3">
                    <span className="text-[12px] font-medium text-brand-text/80 lg:text-[11px] xl:text-[12px]">
                      {stat.category}
                    </span>
                    <span className="text-[12px] font-semibold text-brand-dark tabular-nums lg:text-[11px] xl:text-[12px]">
                      {stat.activeClients}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#f1ece1] lg:mt-1 lg:h-1 xl:mt-1.5 xl:h-1.5">
                    <div
                      className={cn(
                        "h-full rounded-full",
                        index === 0 ? "bg-brand-dark" : "bg-brand-sage",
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

          <div className="mt-auto flex items-start gap-2.5 border-t border-[#f0ebe0] pt-4 lg:gap-2 lg:pt-3 xl:gap-2.5 xl:pt-4">
            <Icon
              name="spark"
              className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold lg:h-3.5 lg:w-3.5 xl:h-4 xl:w-4"
            />
            <p className="text-[11.5px] leading-relaxed text-brand-text/65 lg:text-[10px] xl:text-[11.5px]">
              Personal Care is at 92% capacity this fortnight.
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
