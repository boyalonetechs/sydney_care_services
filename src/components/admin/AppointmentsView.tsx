"use client";

import { useState } from "react";
import {
  APPOINTMENT_DAYS,
  type AdminAppointment,
} from "@/data/admin";
import Icon from "./icons";
import {
  AppointmentStatusPill,
  Avatar,
  Card,
  ViewHeader,
  cn,
} from "./AdminUi";

interface AppointmentsViewProps {
  appointments: AdminAppointment[];
  onConfirm: (id: string) => void;
}

function rosteredHours(appointments: AdminAppointment[]) {
  const total = appointments.reduce((sum, appointment) => {
    const value = Number.parseFloat(appointment.duration);
    return sum + (Number.isFinite(value) ? value : 0);
  }, 0);
  return Number.isInteger(total) ? `${total}` : total.toFixed(1);
}

export default function AppointmentsView({
  appointments,
  onConfirm,
}: AppointmentsViewProps) {
  const [selectedDay, setSelectedDay] =
    useState<AdminAppointment["day"]>("Mon");
  const [pendingOnly, setPendingOnly] = useState(false);

  const activeDay =
    APPOINTMENT_DAYS.find((entry) => entry.day === selectedDay) ??
    APPOINTMENT_DAYS[0];
  const dayAppointments = appointments.filter(
    (appointment) => appointment.day === selectedDay,
  );
  const visibleAppointments = pendingOnly
    ? dayAppointments.filter((appointment) => appointment.status === "Pending")
    : dayAppointments;
  const confirmedCount = dayAppointments.filter(
    (appointment) => appointment.status === "Confirmed",
  ).length;
  const pendingCount = dayAppointments.filter(
    (appointment) => appointment.status === "Pending",
  ).length;
  const pendingWeek = appointments.filter(
    (appointment) => appointment.status === "Pending",
  );

  return (
    <div className="space-y-6 lg:space-y-5 xl:space-y-6">
      <ViewHeader
        eyebrow="Scheduling"
        title="Appointments"
        description="Plan visits, confirm pending bookings and keep carers and clients in sync across the week."
        aside={
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[#e3dccd] bg-white px-4 py-2 text-[12px] font-medium text-brand-text/70 lg:gap-1.5 lg:px-3 lg:py-1.5 lg:text-[10.5px] xl:gap-2 xl:px-4 xl:py-2 xl:text-[12px]">
            <Icon
              name="calendar"
              className="h-4 w-4 text-brand-dark lg:h-3.5 lg:w-3.5 xl:h-4 xl:w-4"
            />
            Week of 28 Dec
          </span>
        }
      />

      <div
        className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5 lg:gap-2 xl:grid-cols-5 xl:gap-2.5"
        role="group"
        aria-label="Choose a day"
      >
        {APPOINTMENT_DAYS.map((entry) => {
          const active = entry.day === selectedDay;
          const count = appointments.filter(
            (appointment) => appointment.day === entry.day,
          ).length;
          return (
            <button
              key={entry.day}
              type="button"
              onClick={() => {
                setSelectedDay(entry.day);
                setPendingOnly(false);
              }}
              aria-pressed={active}
              className={cn(
                "group flex cursor-pointer flex-col gap-2 rounded-[18px] border p-4 text-left transition-all lg:gap-1.5 lg:rounded-[14px] lg:p-3 xl:gap-2 xl:rounded-[18px] xl:p-4",
                active
                  ? "border-brand-dark bg-brand-dark text-brand-cream shadow-[0_10px_24px_rgba(22,78,74,0.18)]"
                  : "border-[#e7e0d1] bg-white text-brand-text hover:border-brand-sage",
              )}
            >
              <span
                className={cn(
                  "flex items-center justify-between gap-2 text-[10px] font-semibold tracking-[0.14em] uppercase lg:gap-1.5 lg:text-[9px] lg:tracking-[0.1em] xl:gap-2 xl:text-[10px] xl:tracking-[0.14em]",
                  active ? "text-brand-sage/85" : "text-brand-muted",
                )}
              >
                {entry.label}
                <span
                  className={cn(
                    "inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] leading-none font-semibold tracking-normal lg:min-w-[17px] lg:px-1 lg:py-[1px] lg:text-[9px] xl:min-w-[20px] xl:px-1.5 xl:py-0.5 xl:text-[10px]",
                    active
                      ? "bg-white/12 text-brand-cream"
                      : "bg-[#f4f0e6] text-brand-text/60",
                  )}
                >
                  {count}
                </span>
              </span>
              <span className="font-serif text-[22px] leading-none font-semibold lg:text-[19px] xl:text-[22px]">
                {entry.date}
              </span>
              <span
                className={cn(
                  "text-[11px] lg:text-[10px] xl:text-[11px]",
                  active ? "text-[#d5e4dc]/75" : "text-brand-muted",
                )}
              >
                {count === 1 ? "1 visit" : `${count} visits`} ·{" "}
                {rosteredHours(
                  appointments.filter(
                    (appointment) => appointment.day === entry.day,
                  ),
                )}
                h
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 lg:gap-3 xl:grid-cols-12 xl:gap-4">
        <Card className="p-5 sm:p-6 lg:p-4 xl:col-span-8 xl:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4 lg:gap-3 xl:gap-4">
            <div>
              <h2 className="font-serif text-[21px] leading-tight font-semibold text-brand-dark lg:text-[18px] xl:text-[21px]">
                Visit timeline
              </h2>
              <p className="mt-1 text-[12px] text-brand-muted lg:text-[10.5px] xl:mt-1 xl:text-[12px]">
                {activeDay.label}, {activeDay.date} · {dayAppointments.length}{" "}
                {dayAppointments.length === 1 ? "visit" : "visits"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPendingOnly((current) => !current)}
              aria-pressed={pendingOnly}
              className={cn(
                "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[11.5px] font-semibold transition-colors lg:h-7 lg:gap-1 lg:px-2.5 lg:text-[10px] xl:h-8 xl:gap-1.5 xl:px-3 xl:text-[11.5px]",
                pendingOnly
                  ? "border-brand-gold bg-[#f5edd8] text-[#786224]"
                  : "border-[#e3dccd] bg-white text-brand-text/65 hover:border-brand-gold/70 hover:text-brand-dark",
              )}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70 lg:h-1 lg:w-1 xl:h-1.5 xl:w-1.5" />
              Pending only ({dayAppointments.length - confirmedCount})
            </button>
          </div>

          <div className="mt-5 grid grid-cols-3 divide-x divide-[#eee8dc] rounded-[16px] border border-[#f0ebe0] bg-[#faf8f3] p-3.5 lg:mt-4 lg:rounded-[13px] lg:p-3 xl:mt-5 xl:rounded-[16px] xl:p-3.5">
            <div className="px-2">
              <p className="text-[10px] font-semibold tracking-[0.14em] text-brand-muted uppercase lg:text-[9px] lg:tracking-[0.1em] xl:text-[10px] xl:tracking-[0.14em]">
                Confirmed
              </p>
              <p className="mt-1.5 font-serif text-[22px] leading-none font-semibold text-brand-dark tabular-nums lg:mt-1 lg:text-[18px] xl:mt-1.5 xl:text-[22px]">
                {confirmedCount}
              </p>
            </div>
            <div className="px-2">
              <p className="text-[10px] font-semibold tracking-[0.14em] text-brand-muted uppercase lg:text-[9px] lg:tracking-[0.1em] xl:text-[10px] xl:tracking-[0.14em]">
                Pending
              </p>
              <p className="mt-1.5 font-serif text-[22px] leading-none font-semibold text-brand-dark tabular-nums lg:mt-1 lg:text-[18px] xl:mt-1.5 xl:text-[22px]">
                {pendingCount}
              </p>
            </div>
            <div className="px-2">
              <p className="text-[10px] font-semibold tracking-[0.14em] text-brand-muted uppercase lg:text-[9px] lg:tracking-[0.1em] xl:text-[10px] xl:tracking-[0.14em]">
                Rostered
              </p>
              <p className="mt-1.5 font-serif text-[22px] leading-none font-semibold text-brand-dark tabular-nums lg:mt-1 lg:text-[18px] xl:mt-1.5 xl:text-[22px]">
                {rosteredHours(dayAppointments)}h
              </p>
            </div>
          </div>

          {visibleAppointments.length > 0 ? (
            <ol className="mt-5 lg:mt-4 xl:mt-5">
              {visibleAppointments.map((appointment, index) => (
                <li
                  key={appointment.id}
                  className="flex gap-3 sm:gap-4 lg:gap-2.5 xl:gap-4"
                >
                  <div className="w-[58px] shrink-0 pt-4 text-right lg:w-[48px] lg:pt-3 xl:w-[58px] xl:pt-4">
                    <p className="text-[12.5px] font-semibold text-brand-dark tabular-nums lg:text-[11px] xl:text-[12.5px]">
                      {appointment.time}
                    </p>
                    <p className="mt-0.5 text-[10.5px] text-brand-muted lg:text-[9.5px] xl:text-[10.5px]">
                      {appointment.duration}
                    </p>
                  </div>

                  <div className="flex flex-col items-center pt-[21px] lg:pt-[17px] xl:pt-[21px]">
                    <span
                      className={cn(
                        "h-2.5 w-2.5 shrink-0 rounded-full ring-4 ring-white lg:h-2 lg:w-2 xl:h-2.5 xl:w-2.5",
                        appointment.status === "Pending"
                          ? "bg-brand-gold"
                          : "bg-brand-sage",
                      )}
                    />
                    {index < visibleAppointments.length - 1 && (
                      <span className="mt-1 w-px flex-1 bg-[#e7e0d1]" />
                    )}
                  </div>

                  <div
                    className={cn(
                      "mb-3 min-w-0 flex-1 rounded-[18px] border p-4 lg:mb-2.5 lg:rounded-[14px] lg:p-3 xl:mb-3 xl:rounded-[18px] xl:p-4",
                      appointment.status === "Pending"
                        ? "border-[#e9d9ae] bg-[#fdfbf4]"
                        : "border-[#ece5d8] bg-[#fcfbf8]",
                    )}
                  >
                    <div className="flex items-start justify-between gap-3 lg:gap-2 xl:gap-3">
                      <div className="flex min-w-0 items-center gap-3 lg:gap-2.5 xl:gap-3">
                        <Avatar name={appointment.client} size="md" />
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-semibold text-brand-text lg:text-[11.5px] xl:text-[13px]">
                            {appointment.client}
                          </p>
                          <p className="mt-0.5 truncate text-[11.5px] text-brand-muted lg:text-[10px] xl:text-[11.5px]">
                            {appointment.service}
                          </p>
                        </div>
                      </div>
                      <AppointmentStatusPill status={appointment.status} />
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#f0ebe0] pt-3 lg:mt-2.5 lg:pt-2.5 xl:mt-3 xl:pt-3">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] text-brand-text/65 lg:gap-x-3 lg:text-[10.5px] xl:gap-x-4 xl:text-[11.5px]">
                        <span className="flex items-center gap-1.5 lg:gap-1 xl:gap-1.5">
                          <Avatar
                            name={appointment.carer}
                            size="sm"
                            className="h-5 w-5 text-[8.5px] lg:h-4 lg:w-4 lg:text-[7.5px] xl:h-5 xl:w-5 xl:text-[8.5px]"
                          />
                          {appointment.carer}
                        </span>
                        <span className="flex items-center gap-1">
                          <Icon
                            name="pin"
                            className="h-3.5 w-3.5 text-brand-muted lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
                          />
                          {appointment.suburb}
                        </span>
                      </div>
                      {appointment.status === "Pending" && (
                        <button
                          type="button"
                          onClick={() => onConfirm(appointment.id)}
                          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-brand-dark px-3.5 text-[11.5px] font-semibold text-brand-cream transition-colors hover:bg-brand-darkHover lg:h-7 lg:gap-1 lg:px-3 lg:text-[10px] xl:h-8 xl:gap-1.5 xl:px-3.5 xl:text-[11.5px]"
                        >
                          <Icon
                            name="check"
                            className="h-3.5 w-3.5 lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
                          />
                          Confirm visit
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <div className="mt-5 flex flex-col items-center justify-center rounded-[18px] border border-dashed border-[#e3dccd] bg-[#fcfbf8] px-6 py-12 text-center lg:mt-4 lg:rounded-[14px] lg:px-5 lg:py-9 xl:mt-5 xl:rounded-[18px] xl:px-6 xl:py-12">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#e3efe7] text-[#1f574b] lg:h-9 lg:w-9 xl:h-11 xl:w-11">
                <Icon
                  name="check"
                  className="h-5 w-5 lg:h-4 lg:w-4 xl:h-5 xl:w-5"
                />
              </span>
              <p className="mt-3 font-serif text-[19px] font-semibold text-brand-dark lg:mt-2.5 lg:text-[16px] xl:mt-3 xl:text-[19px]">
                {pendingOnly
                  ? "No pending visits on this day"
                  : "No visits scheduled"}
              </p>
              <p className="mt-1 max-w-[300px] text-[12px] leading-relaxed text-brand-text/60 lg:text-[10.5px] xl:text-[12px]">
                {pendingOnly
                  ? "Every visit for this day has been confirmed."
                  : "Pick another day above to see the visit timeline."}
              </p>
              {pendingOnly && (
                <button
                  type="button"
                  onClick={() => setPendingOnly(false)}
                  className="mt-4 cursor-pointer rounded-full border border-[#e3dccd] bg-white px-3.5 py-1.5 text-[11.5px] font-semibold text-brand-dark transition-colors hover:bg-[#faf7f1] lg:mt-3 lg:px-3 lg:py-1 lg:text-[10.5px] xl:mt-4 xl:px-3.5 xl:py-1.5 xl:text-[11.5px]"
                >
                  Show all visits
                </button>
              )}
            </div>
          )}
        </Card>

        <Card className="flex flex-col p-5 sm:p-6 lg:p-4 xl:col-span-4 xl:p-6">
          <div className="flex items-start justify-between gap-3 lg:gap-2 xl:gap-3">
            <div>
              <h2 className="font-serif text-[21px] leading-tight font-semibold text-brand-dark lg:text-[18px] xl:text-[21px]">
                Pending confirmations
              </h2>
              <p className="mt-1 text-[12px] text-brand-muted lg:text-[10.5px] xl:mt-1 xl:text-[12px]">
                Visits waiting on a reply this week
              </p>
            </div>
            <span className="inline-flex min-w-[24px] items-center justify-center rounded-full bg-[#f5edd8] px-2 py-1 text-[11px] font-semibold text-[#786224] lg:min-w-[20px] lg:px-1.5 lg:py-0.5 lg:text-[10px] xl:min-w-[24px] xl:px-2 xl:py-1 xl:text-[11px]">
              {pendingWeek.length}
            </span>
          </div>

          {pendingWeek.length > 0 ? (
            <ul className="mt-4 flex-1 divide-y divide-[#f0ebe0] lg:mt-3 xl:mt-4">
              {pendingWeek.map((appointment) => (
                <li
                  key={appointment.id}
                  className="flex items-center gap-3 py-3.5 lg:gap-2.5 lg:py-2.5 xl:gap-3 xl:py-3.5"
                >
                  <Avatar name={appointment.client} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] font-semibold text-brand-text lg:text-[11px] xl:text-[12.5px]">
                      {appointment.client}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-brand-muted lg:text-[9.5px] xl:text-[11px]">
                      {appointment.dateLabel} · {appointment.time} ·{" "}
                      {appointment.carer}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onConfirm(appointment.id)}
                    className="inline-flex h-8 shrink-0 cursor-pointer items-center rounded-full border border-brand-sage/70 bg-[#f4f9f6] px-3 text-[11px] font-semibold text-brand-dark transition-colors hover:border-brand-dark hover:bg-[#e3efe7] lg:h-7 lg:px-2.5 lg:text-[10px] xl:h-8 xl:px-3 xl:text-[11px]"
                  >
                    Confirm
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-4 flex flex-1 flex-col items-center justify-center rounded-[18px] border border-dashed border-[#dce7df] bg-[#f6faf7] px-5 py-10 text-center lg:mt-3 lg:rounded-[14px] lg:px-4 lg:py-8 xl:mt-4 xl:rounded-[18px] xl:px-5 xl:py-10">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#e3efe7] text-[#1f574b] lg:h-9 lg:w-9 xl:h-11 xl:w-11">
                <Icon
                  name="check"
                  className="h-5 w-5 lg:h-4 lg:w-4 xl:h-5 xl:w-5"
                />
              </span>
              <p className="mt-3 font-serif text-[19px] font-semibold text-brand-dark lg:mt-2.5 lg:text-[16px] xl:mt-3 xl:text-[19px]">
                All visits confirmed
              </p>
              <p className="mt-1 max-w-[240px] text-[12px] leading-relaxed text-brand-text/60 lg:text-[10.5px] xl:text-[12px]">
                Every scheduled visit this week has been confirmed with the
                client and carer.
              </p>
            </div>
          )}

          <p className="mt-4 flex items-start gap-2 border-t border-[#f0ebe0] pt-4 text-[11.5px] leading-relaxed text-brand-muted lg:mt-3 lg:gap-1.5 lg:pt-3 lg:text-[10px] xl:mt-4 xl:gap-2 xl:pt-4 xl:text-[11.5px]">
            <Icon
              name="spark"
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-gold lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
            />
            Confirming a visit updates the timeline and notifies the assigned
            carer.
          </p>
        </Card>
      </div>
    </div>
  );
}
