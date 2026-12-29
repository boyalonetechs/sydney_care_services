"use client";

import Link from "next/link";
import type { AdminService, AdminView } from "@/data/admin";
import Icon from "./icons";
import { Card, ViewHeader, cn } from "./AdminUi";

interface ServicesViewProps {
  services: AdminService[];
  activeClientsTotal: number;
  scheduledVisitsTotal: number;
  scheduledMinutesTotal: number;
  totalServices: number;
  weekLabel: string;
  onNavigate: (view: AdminView) => void;
}

function formatHoursFromMinutes(minutes: number) {
  const hours = minutes / 60;
  return Number.isInteger(hours)
    ? String(hours)
    : hours.toFixed(1).replace(/\.0$/, "");
}

function formatUpdated(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Catalog up to date";
  try {
    return `Updated ${new Intl.DateTimeFormat("en-AU", {
      day: "numeric",
      month: "short",
      timeZone: "Australia/Sydney",
    }).format(date)}`;
  } catch {
    return "Catalog up to date";
  }
}

export default function ServicesView({
  services,
  activeClientsTotal,
  scheduledVisitsTotal,
  scheduledMinutesTotal,
  totalServices,
  weekLabel,
  onNavigate,
}: ServicesViewProps) {
  const pendingTotal = services.reduce(
    (sum, service) => sum + service.stats.pendingVisits,
    0,
  );
  const rosteredHours = formatHoursFromMinutes(scheduledMinutesTotal);

  const operationsNote =
    totalServices === 0
      ? null
      : pendingTotal > 0
        ? `${pendingTotal} ${pendingTotal === 1 ? "visit is" : "visits are"} awaiting confirmation this week.`
        : scheduledVisitsTotal > 0
          ? `All ${scheduledVisitsTotal} scheduled ${scheduledVisitsTotal === 1 ? "visit is" : "visits are"} confirmed this week.`
          : "No visits are scheduled this week yet.";

  const operationsDetail =
    totalServices === 0
      ? null
      : scheduledVisitsTotal > 0
        ? `${scheduledVisitsTotal} ${scheduledVisitsTotal === 1 ? "visit" : "visits"} · ${rosteredHours}h rostered across ${totalServices} ${totalServices === 1 ? "service" : "services"} (${weekLabel}).`
        : "Schedule visits from Appointments to see service delivery totals update here.";

  return (
    <div className="space-y-5 lg:space-y-4 xl:space-y-5">
      <ViewHeader
        eyebrow="Service portfolio"
        title="Services"
        description={`Monitor demand and scheduled delivery across the ${totalServices} support ${totalServices === 1 ? "service" : "services"} offered by Sydney Care.`}
        aside={
          <span className="inline-flex w-fit items-center gap-1.5 rounded-[7px] border border-admin-border bg-white px-2.5 py-1.5 text-[11.5px] font-medium text-admin-secondary shadow-[0_1px_2px_rgba(16,24,40,0.03)] lg:gap-1 lg:px-2 lg:py-1 lg:text-[10.5px] xl:gap-1.5 xl:px-2.5 xl:py-1.5 xl:text-[11.5px]">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-gold lg:h-1 lg:w-1 xl:h-1.5 xl:w-1.5" />
            {totalServices} {totalServices === 1 ? "service" : "services"} ·{" "}
            {activeClientsTotal} active{" "}
            {activeClientsTotal === 1 ? "client" : "clients"}
          </span>
        }
      />

      {operationsNote && operationsDetail && (
        <div className="admin-rise-in flex flex-col gap-4 rounded-[10px] border border-[#fedf89] bg-[#fffaeb] p-4 sm:flex-row sm:items-center sm:justify-between lg:gap-3 lg:rounded-[9px] lg:p-3.5 xl:gap-4 xl:rounded-[10px] xl:p-4">
          <div className="flex items-start gap-3 lg:gap-2.5 xl:gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px] bg-white text-[#b54708] ring-1 ring-[#fedf89] lg:h-7 lg:w-7 xl:h-8 xl:w-8">
              <Icon
                name="spark"
                className="h-4 w-4 lg:h-3.5 lg:w-3.5 xl:h-4 xl:w-4"
              />
            </span>
            <div>
              <p className="text-[12.5px] leading-snug font-semibold text-[#7a2e0e] lg:text-[11.5px] xl:text-[12.5px]">
                This week: {operationsNote}
              </p>
              <p className="mt-1 max-w-[620px] text-[11.5px] leading-relaxed text-[#b54708] lg:text-[10.5px] xl:text-[11.5px]">
                {operationsDetail}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("appointments")}
            className="inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 self-start rounded-[7px] bg-brand-dark px-3 text-[11.5px] font-semibold text-white transition-colors hover:bg-brand-darkHover sm:self-auto lg:h-7 lg:gap-1 lg:px-2.5 lg:text-[10.5px] xl:h-8 xl:gap-1.5 xl:px-3 xl:text-[11.5px]"
          >
            Open appointments
            <Icon
              name="arrowRight"
              className="h-3.5 w-3.5 lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
            />
          </button>
        </div>
      )}

      {services.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2 lg:gap-3 xl:gap-4">
          {services.map((service) => {
            const { stats } = service;
            return (
              <Card
                key={service.slug}
                className="flex flex-col p-4 sm:p-5 lg:p-3.5 xl:p-4"
              >
                <div className="flex items-start justify-between gap-3 lg:gap-2 xl:gap-3">
                  <div className="flex items-center gap-2.5 lg:gap-2 xl:gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-[7px] bg-admin-elevated text-[12px] font-semibold text-admin-secondary tabular-nums lg:h-7 lg:w-7 lg:text-[11px] xl:h-8 xl:w-8 xl:text-[12px]">
                      {service.number}
                    </span>
                    <span className="inline-flex items-center rounded-[5px] bg-admin-elevated px-2 py-1 text-[10px] font-medium tracking-[0.04em] text-admin-secondary uppercase lg:px-1.5 lg:py-0.5 lg:text-[9px] xl:px-2 xl:py-1 xl:text-[10px]">
                      {service.category}
                    </span>
                  </div>
                  <span
                    className={cn(
                      "inline-flex items-center rounded-[5px] px-1.5 py-0.5 text-[10.5px] font-semibold lg:text-[9.5px] xl:text-[10.5px]",
                      stats.scheduledVisits > 0
                        ? "bg-[#eff8f6] text-brand-dark"
                        : "bg-admin-elevated text-admin-secondary",
                    )}
                  >
                    {stats.scheduledVisits}{" "}
                    {stats.scheduledVisits === 1 ? "visit" : "visits"} this
                    week
                  </span>
                </div>

                <h2 className="mt-3.5 text-[16px] leading-tight font-semibold tracking-[-0.01em] text-admin-ink lg:mt-3 lg:text-[14px] xl:mt-3.5 xl:text-[16px]">
                  {service.title}
                </h2>
                <p className="mt-1.5 text-[12px] leading-relaxed text-admin-muted lg:mt-1 lg:text-[11px] xl:mt-1.5 xl:text-[12px]">
                  {service.description}
                </p>

                <div className="mt-4 grid grid-cols-2 divide-x divide-admin-border rounded-[8px] border border-admin-border bg-admin-subtle p-3 lg:mt-3.5 lg:rounded-[7px] lg:p-2.5 xl:mt-4 xl:rounded-[8px] xl:p-3">
                  <div className="pr-3">
                    <p className="text-[10px] font-semibold tracking-[0.06em] text-admin-muted uppercase lg:text-[9px] xl:text-[10px]">
                      Active clients
                    </p>
                    <p className="mt-1.5 text-[20px] leading-none font-semibold tracking-[-0.01em] text-admin-ink tabular-nums lg:mt-1 lg:text-[17px] xl:mt-1.5 xl:text-[20px]">
                      {stats.activeClients}
                    </p>
                  </div>
                  <div className="pl-3">
                    <p className="text-[10px] font-semibold tracking-[0.06em] text-admin-muted uppercase lg:text-[9px] xl:text-[10px]">
                      Scheduled visits
                    </p>
                    <p className="mt-1.5 text-[20px] leading-none font-semibold tracking-[-0.01em] text-admin-ink tabular-nums lg:mt-1 lg:text-[17px] xl:mt-1.5 xl:text-[20px]">
                      {stats.scheduledVisits}
                    </p>
                  </div>
                </div>

                <div className="mt-3.5 lg:mt-3 xl:mt-3.5">
                  <div className="flex items-center justify-between text-[11.5px] lg:text-[10px] xl:text-[11.5px]">
                    <span className="text-admin-muted">
                      This week&apos;s schedule
                    </span>
                    <span className="font-semibold text-admin-ink tabular-nums">
                      {formatHoursFromMinutes(stats.scheduledMinutes)}h
                      rostered
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2 lg:mt-1.5">
                    <div className="rounded-[6px] border border-admin-border bg-white px-2 py-1.5 text-center">
                      <p className="text-[10px] font-medium text-admin-muted">
                        Confirmed
                      </p>
                      <p className="mt-0.5 text-[13px] font-semibold text-admin-ink tabular-nums">
                        {stats.confirmedVisits}
                      </p>
                    </div>
                    <div className="rounded-[6px] border border-admin-border bg-white px-2 py-1.5 text-center">
                      <p className="text-[10px] font-medium text-admin-muted">
                        Pending
                      </p>
                      <p
                        className={cn(
                          "mt-0.5 text-[13px] font-semibold tabular-nums",
                          stats.pendingVisits > 0
                            ? "text-[#b54708]"
                            : "text-admin-ink",
                        )}
                      >
                        {stats.pendingVisits}
                      </p>
                    </div>
                    <div className="rounded-[6px] border border-admin-border bg-white px-2 py-1.5 text-center">
                      <p className="text-[10px] font-medium text-admin-muted">
                        Completed
                      </p>
                      <p className="mt-0.5 text-[13px] font-semibold text-admin-ink tabular-nums">
                        {stats.completedVisits}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-admin-divider pt-3.5 lg:mt-3.5 lg:pt-3 xl:mt-4 xl:pt-3.5">
                  <Link
                    href={`/services/${service.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-brand-dark transition-colors hover:text-brand-darkHover lg:gap-0.5 lg:text-[10.5px] xl:gap-1 xl:text-[11.5px]"
                  >
                    View service page
                    <Icon
                      name="arrowUpRight"
                      className="h-3.5 w-3.5 lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
                    />
                  </Link>
                  <span className="text-[10.5px] text-admin-muted lg:text-[9.5px] xl:text-[10.5px]">
                    {formatUpdated(service.updatedAt)}
                  </span>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-[8px] border border-admin-border bg-admin-subtle text-admin-muted">
            <Icon name="services" className="h-4 w-4" />
          </span>
          <p className="mt-3 text-[14px] font-semibold text-admin-ink">
            No services configured
          </p>
          <p className="mt-1 max-w-[320px] text-[12px] leading-relaxed text-admin-muted">
            Services added to the catalog will appear here with their client
            demand and weekly schedule.
          </p>
        </Card>
      )}
    </div>
  );
}
