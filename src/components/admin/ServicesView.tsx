"use client";

import Link from "next/link";
import { SERVICE_STATS, type AdminView } from "@/data/admin";
import { SERVICES } from "@/data/services";
import Icon from "./icons";
import { Card, ViewHeader, cn } from "./AdminUi";

interface ServicesViewProps {
  onNavigate: (view: AdminView) => void;
}

export default function ServicesView({ onNavigate }: ServicesViewProps) {
  return (
    <div className="space-y-6 lg:space-y-5 xl:space-y-6">
      <ViewHeader
        eyebrow="Service portfolio"
        title="Services"
        description="Monitor demand, capacity and delivery across the six support services offered by Sydney Care."
        aside={
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[#e3dccd] bg-white px-4 py-2 text-[12px] font-medium text-brand-text/70 lg:gap-1.5 lg:px-3 lg:py-1.5 lg:text-[10.5px] xl:gap-2 xl:px-4 xl:py-2 xl:text-[12px]">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-gold lg:h-1 lg:w-1 xl:h-1.5 xl:w-1.5" />
            6 services · 128 active clients
          </span>
        }
      />

      <div className="admin-rise-in relative overflow-hidden rounded-[22px] bg-[linear-gradient(120deg,#164e4a_0%,#0f3c38_100%)] p-5 text-brand-cream shadow-[0_12px_28px_rgba(22,78,74,0.14)] sm:p-6 lg:rounded-[18px] lg:p-4 xl:rounded-[22px] xl:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-14 h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(184,159,93,0.28),transparent_68%)]"
        />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between lg:gap-4 xl:gap-5">
          <div className="flex items-start gap-3.5 lg:gap-3 xl:gap-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] bg-white/10 text-[#e4d3a3] lg:h-8 lg:w-8 lg:rounded-[11px] xl:h-10 xl:w-10 xl:rounded-[13px]">
              <Icon
                name="spark"
                className="h-[18px] w-[18px] lg:h-4 lg:w-4 xl:h-[18px] xl:w-[18px]"
              />
            </span>
            <div>
              <p className="text-[10px] font-semibold tracking-[0.18em] text-brand-sage/80 uppercase lg:text-[9px] lg:tracking-[0.14em] xl:text-[10px] xl:tracking-[0.18em]">
                Operations note
              </p>
              <p className="mt-1.5 font-serif text-[21px] leading-snug font-semibold text-brand-cream sm:text-[23px] lg:mt-1 lg:text-[18.5px] xl:mt-1.5 xl:text-[23px]">
                Personal Care is at 92% capacity this fortnight.
              </p>
              <p className="mt-1 max-w-[560px] text-[12px] leading-relaxed text-[#d5e4dc]/70 lg:text-[10.5px] xl:text-[12px]">
                Consider rebalancing two visits to Social Support and reviewing
                new intake with the referrals team before capacity tightens.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("referrals")}
            className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 self-start rounded-full bg-brand-cream px-4 text-[12px] font-semibold text-brand-dark transition-colors hover:bg-white sm:self-auto lg:h-8 lg:gap-1 lg:px-3 lg:text-[10.5px] xl:h-9 xl:gap-1.5 xl:px-4 xl:text-[12px]"
          >
            Review referrals
            <Icon
              name="arrowRight"
              className="h-3.5 w-3.5 lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
            />
          </button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:gap-3 xl:gap-4">
        {SERVICES.map((service) => {
          const stat = SERVICE_STATS[service.slug];
          const capacityTone =
            stat.capacity >= 90
              ? "bg-brand-gold"
              : stat.capacity >= 70
                ? "bg-brand-dark"
                : "bg-brand-sage";

          return (
            <Card
              key={service.slug}
              className="flex flex-col p-5 sm:p-6 lg:p-4 xl:p-6"
            >
              <div className="flex items-start justify-between gap-3 lg:gap-2 xl:gap-3">
                <div className="flex items-center gap-3 lg:gap-2.5 xl:gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#f6f2e9] font-serif text-[15px] font-semibold text-brand-dark lg:h-8 lg:w-8 lg:text-[13px] xl:h-9 xl:w-9 xl:text-[15px]">
                    {service.number}
                  </span>
                  <span className="inline-flex items-center rounded-full bg-[#f6f2e9] px-2.5 py-1 text-[10px] font-semibold tracking-[0.06em] text-brand-dark/65 uppercase lg:px-2 lg:py-0.5 lg:text-[9px] lg:tracking-[0.04em] xl:px-2.5 xl:py-1 xl:text-[10px] xl:tracking-[0.06em]">
                    {service.category}
                  </span>
                </div>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-semibold lg:gap-0.5 lg:px-2 lg:py-0.5 lg:text-[9.5px] xl:gap-1 xl:px-2.5 xl:py-1 xl:text-[10.5px]",
                    stat.trend.startsWith("-")
                      ? "bg-[#f4e4de] text-[#8a4a35]"
                      : "bg-[#e3efe7] text-[#1f574b]",
                  )}
                >
                  <Icon
                    name="trendUp"
                    className={cn(
                      "h-3 w-3 lg:h-2.5 lg:w-2.5 xl:h-3 xl:w-3",
                      stat.trend.startsWith("-") && "rotate-180",
                    )}
                  />
                  {stat.trend}
                </span>
              </div>

              <h2 className="mt-4 font-serif text-[22px] leading-tight font-semibold text-brand-dark lg:mt-3 lg:text-[18px] xl:mt-4 xl:text-[22px]">
                {service.title}
              </h2>
              <p className="mt-2 text-[12.5px] leading-relaxed text-brand-text/65 lg:mt-1.5 lg:text-[11px] xl:mt-2 xl:text-[12.5px]">
                {service.description}
              </p>

              <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#f0ebe0] pt-4 lg:mt-4 lg:gap-2.5 lg:pt-3 xl:mt-5 xl:gap-3 xl:pt-4">
                <div>
                  <p className="text-[10px] font-semibold tracking-[0.14em] text-brand-muted uppercase lg:text-[9px] lg:tracking-[0.1em] xl:text-[10px] xl:tracking-[0.14em]">
                    Active clients
                  </p>
                  <p className="mt-1.5 font-serif text-[24px] leading-none font-semibold text-brand-dark tabular-nums lg:mt-1 lg:text-[20px] xl:mt-1.5 xl:text-[24px]">
                    {stat.activeClients}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold tracking-[0.14em] text-brand-muted uppercase lg:text-[9px] lg:tracking-[0.1em] xl:text-[10px] xl:tracking-[0.14em]">
                    Weekly hours
                  </p>
                  <p className="mt-1.5 font-serif text-[24px] leading-none font-semibold text-brand-dark tabular-nums lg:mt-1 lg:text-[20px] xl:mt-1.5 xl:text-[24px]">
                    {stat.weeklyHours}
                  </p>
                </div>
              </div>

              <div className="mt-4 lg:mt-3 xl:mt-4">
                <div className="flex items-center justify-between text-[11.5px] lg:text-[10px] xl:text-[11.5px]">
                  <span className="text-brand-text/60">Capacity used</span>
                  <span className="font-semibold text-brand-dark tabular-nums">
                    {stat.capacity}%
                  </span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#f1ece1] lg:mt-1.5 lg:h-1 xl:mt-2 xl:h-1.5">
                  <div
                    className={cn("h-full rounded-full", capacityTone)}
                    style={{ width: `${stat.capacity}%` }}
                  />
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-[#f0ebe0] pt-4 lg:mt-4 lg:pt-3 xl:mt-5 xl:pt-4">
                <Link
                  href={`/services/${service.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-brand-dark transition-colors hover:text-brand-darkHover lg:gap-1 lg:text-[10.5px] xl:gap-1.5 xl:text-[12px]"
                >
                  View service page
                  <Icon
                    name="arrowUpRight"
                    className="h-3.5 w-3.5 lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
                  />
                </Link>
                <span className="text-[10.5px] text-brand-muted lg:text-[9.5px] xl:text-[10.5px]">
                  Updated today
                </span>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
