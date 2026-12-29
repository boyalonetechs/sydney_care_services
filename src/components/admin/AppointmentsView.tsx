"use client";

import { useState } from "react";
import type { AdminAppointment, AppointmentDay } from "@/data/admin";
import type { AppointmentOptions } from "@/lib/api";
import Icon from "./icons";
import {
  AppointmentStatusPill,
  Avatar,
  Card,
  ViewHeader,
  cn,
} from "./AdminUi";
import NewAppointmentDialog, {
  type NewAppointmentInput,
} from "./NewAppointmentDialog";

interface AppointmentsViewProps {
  appointments: AdminAppointment[];
  days: AppointmentDay[];
  weekLabel: string;
  options: AppointmentOptions | null;
  onConfirm: (id: string) => Promise<boolean>;
  onCreate: (input: NewAppointmentInput) => Promise<void>;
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
  days,
  weekLabel,
  options,
  onConfirm,
  onCreate,
}: AppointmentsViewProps) {
  const [selectedDay, setSelectedDay] = useState(days[0]?.day ?? "Mon");
  const [pendingOnly, setPendingOnly] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const activeDayKey = days.some((entry) => entry.day === selectedDay)
    ? selectedDay
    : (days[0]?.day ?? selectedDay);
  const activeDay =
    days.find((entry) => entry.day === activeDayKey) ?? {
      day: activeDayKey,
      label: activeDayKey,
      date: "",
      isoDate: "",
    };
  const dayAppointments = appointments.filter(
    (appointment) => appointment.day === activeDayKey,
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

  const handleConfirm = async (id: string) => {
    if (confirmingId) return;
    setConfirmingId(id);
    try {
      await onConfirm(id);
    } finally {
      setConfirmingId(null);
    }
  };

  const handleCreate = async (input: NewAppointmentInput) => {
    await onCreate(input);
    setCreateOpen(false);
  };

  return (
    <div className="space-y-5 lg:space-y-4 xl:space-y-5">
      <ViewHeader
        eyebrow="Scheduling"
        title="Appointments"
        description="Plan visits, confirm pending bookings and keep carers and clients in sync across the week."
        aside={
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-[7px] border border-admin-border bg-white px-2.5 py-1.5 text-[11.5px] font-medium text-admin-secondary shadow-[0_1px_2px_rgba(16,24,40,0.03)] lg:gap-1 lg:px-2 lg:py-1 lg:text-[10.5px] xl:gap-1.5 xl:px-2.5 xl:py-1.5 xl:text-[11.5px]">
              <Icon
                name="calendar"
                className="h-3.5 w-3.5 text-admin-muted lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
              />
              {weekLabel}
            </span>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              disabled={!options}
              className="inline-flex h-[34px] cursor-pointer items-center justify-center gap-1.5 rounded-[7px] bg-brand-dark px-3 text-[11.5px] font-semibold text-white transition-colors hover:bg-brand-darkHover disabled:cursor-default disabled:opacity-50 lg:h-8 lg:gap-1 lg:px-2.5 lg:text-[10.5px] xl:h-[34px] xl:gap-1.5 xl:px-3 xl:text-[11.5px]"
            >
              <Icon
                name="plus"
                className="h-3.5 w-3.5 lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
              />
              New visit
            </button>
          </div>
        }
      />

      <div
        className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5 lg:gap-2 xl:gap-2.5"
        role="group"
        aria-label="Choose a day"
      >
        {days.map((entry) => {
          const active = entry.day === activeDayKey;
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
                "flex cursor-pointer flex-col gap-1.5 rounded-[10px] border p-3.5 text-left transition-all lg:gap-1 lg:rounded-[9px] lg:p-2.5 xl:gap-1.5 xl:rounded-[10px] xl:p-3.5",
                active
                  ? "border-brand-dark bg-brand-dark text-white shadow-[0_2px_8px_rgba(16,24,40,0.12)]"
                  : "border-admin-border bg-white text-admin-ink shadow-[0_1px_2px_rgba(16,24,40,0.03)] hover:border-admin-border-strong",
              )}
            >
              <span
                className={cn(
                  "flex items-center justify-between gap-2 text-[10px] font-semibold tracking-[0.06em] uppercase lg:gap-1.5 lg:text-[9px] xl:gap-2 xl:text-[10px]",
                  active ? "text-white/60" : "text-admin-muted",
                )}
              >
                {entry.label}
                <span
                  className={cn(
                    "inline-flex min-w-[20px] items-center justify-center rounded-[4px] px-1.5 py-0.5 text-[10px] leading-none font-semibold tracking-normal tabular-nums lg:min-w-[17px] lg:px-1 lg:text-[9px] xl:min-w-[20px] xl:px-1.5 xl:text-[10px]",
                    active
                      ? "bg-white/10 text-white"
                      : "bg-admin-elevated text-admin-secondary",
                  )}
                >
                  {count}
                </span>
              </span>
              <span className="text-[18px] leading-tight font-semibold tracking-[-0.01em] lg:text-[15px] xl:text-[18px]">
                {entry.date}
              </span>
              <span
                className={cn(
                  "text-[11px] lg:text-[10px] xl:text-[11px]",
                  active ? "text-white/55" : "text-admin-muted",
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
        <Card className="p-4 sm:p-5 lg:p-3.5 xl:col-span-8 xl:p-4">
          <div className="flex flex-wrap items-start justify-between gap-3 lg:gap-2 xl:gap-3">
            <div>
              <h2 className="text-[15px] leading-tight font-semibold text-admin-ink lg:text-[13.5px] xl:text-[15px]">
                Visit timeline
              </h2>
              <p className="mt-1 text-[12px] text-admin-muted lg:text-[10.5px] xl:mt-1 xl:text-[12px]">
                {activeDay.label}, {activeDay.date} · {dayAppointments.length}{" "}
                {dayAppointments.length === 1 ? "visit" : "visits"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPendingOnly((current) => !current)}
              aria-pressed={pendingOnly}
              className={cn(
                "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[6px] border px-2.5 text-[11px] font-semibold transition-colors lg:h-7 lg:gap-1 lg:px-2 lg:text-[10px] xl:h-8 xl:gap-1.5 xl:px-2.5 xl:text-[11px]",
                pendingOnly
                  ? "border-[#fedf89] bg-[#fffaeb] text-[#b54708]"
                  : "border-admin-border-strong bg-white text-admin-secondary hover:bg-admin-subtle",
              )}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70 lg:h-1 lg:w-1 xl:h-1.5 xl:w-1.5" />
              Pending only ({pendingCount})
            </button>
          </div>

          <div className="mt-4 grid grid-cols-3 divide-x divide-admin-border rounded-[8px] border border-admin-border bg-admin-subtle p-3 lg:mt-3 lg:rounded-[7px] lg:p-2.5 xl:mt-4 xl:rounded-[8px] xl:p-3">
            <div className="px-2">
              <p className="text-[10px] font-semibold tracking-[0.06em] text-admin-muted uppercase lg:text-[9px] xl:text-[10px]">
                Confirmed
              </p>
              <p className="mt-1.5 text-[20px] leading-none font-semibold tracking-[-0.01em] text-admin-ink tabular-nums lg:mt-1 lg:text-[17px] xl:mt-1.5 xl:text-[20px]">
                {confirmedCount}
              </p>
            </div>
            <div className="px-2">
              <p className="text-[10px] font-semibold tracking-[0.06em] text-admin-muted uppercase lg:text-[9px] xl:text-[10px]">
                Pending
              </p>
              <p
                className={cn(
                  "mt-1.5 text-[20px] leading-none font-semibold tracking-[-0.01em] tabular-nums lg:mt-1 lg:text-[17px] xl:mt-1.5 xl:text-[20px]",
                  pendingCount > 0 ? "text-[#b54708]" : "text-admin-ink",
                )}
              >
                {pendingCount}
              </p>
            </div>
            <div className="px-2">
              <p className="text-[10px] font-semibold tracking-[0.06em] text-admin-muted uppercase lg:text-[9px] xl:text-[10px]">
                Rostered
              </p>
              <p className="mt-1.5 text-[20px] leading-none font-semibold tracking-[-0.01em] text-admin-ink tabular-nums lg:mt-1 lg:text-[17px] xl:mt-1.5 xl:text-[20px]">
                {rosteredHours(dayAppointments)}h
              </p>
            </div>
          </div>

          {visibleAppointments.length > 0 ? (
            <ol className="mt-4 lg:mt-3 xl:mt-4">
              {visibleAppointments.map((appointment, index) => (
                <li
                  key={appointment.id}
                  className="flex gap-3 sm:gap-4 lg:gap-2.5 xl:gap-4"
                >
                  <div className="w-[58px] shrink-0 pt-3.5 text-right lg:w-[48px] lg:pt-2.5 xl:w-[58px] xl:pt-3.5">
                    <p className="text-[12px] font-semibold text-admin-ink tabular-nums lg:text-[11px] xl:text-[12px]">
                      {appointment.time}
                    </p>
                    <p className="mt-0.5 text-[10.5px] text-admin-muted lg:text-[9.5px] xl:text-[10.5px]">
                      {appointment.duration}
                    </p>
                  </div>

                  <div className="flex flex-col items-center pt-[19px] lg:pt-[15px] xl:pt-[19px]">
                    <span
                      className={cn(
                        "h-2.5 w-2.5 shrink-0 rounded-full ring-4 ring-white lg:h-2 lg:w-2 xl:h-2.5 xl:w-2.5",
                        appointment.status === "Pending"
                          ? "bg-[#d97706]"
                          : "bg-brand-dark",
                      )}
                    />
                    {index < visibleAppointments.length - 1 && (
                      <span className="mt-1 w-px flex-1 bg-admin-border" />
                    )}
                  </div>

                  <div
                    className={cn(
                      "mb-3 min-w-0 flex-1 rounded-[8px] border p-3.5 lg:mb-2.5 lg:rounded-[7px] lg:p-2.5 xl:mb-3 xl:rounded-[8px] xl:p-3.5",
                      appointment.status === "Pending"
                        ? "border-[#fedf89] bg-[#fffdf7]"
                        : "border-admin-border bg-white",
                    )}
                  >
                    <div className="flex items-start justify-between gap-3 lg:gap-2 xl:gap-3">
                      <div className="flex min-w-0 items-center gap-2.5 lg:gap-2 xl:gap-2.5">
                        <Avatar name={appointment.client} size="md" />
                        <div className="min-w-0">
                          <p className="truncate text-[12.5px] font-semibold text-admin-ink lg:text-[11.5px] xl:text-[12.5px]">
                            {appointment.client}
                          </p>
                          <p className="mt-0.5 truncate text-[11.5px] text-admin-muted lg:text-[10px] xl:text-[11.5px]">
                            {appointment.service}
                          </p>
                        </div>
                      </div>
                      <AppointmentStatusPill status={appointment.status} />
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-admin-divider pt-3 lg:mt-2.5 lg:pt-2.5 xl:mt-3 xl:pt-3">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] text-admin-secondary lg:gap-x-3 lg:text-[10.5px] xl:gap-x-4 xl:text-[11.5px]">
                        <span className="flex items-center gap-1.5 lg:gap-1 xl:gap-1.5">
                          <Avatar name={appointment.carer} size="sm" />
                          {appointment.carer}
                        </span>
                        <span className="flex items-center gap-1 text-admin-muted">
                          <Icon
                            name="pin"
                            className="h-3.5 w-3.5 text-admin-faint lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
                          />
                          {appointment.suburb}
                        </span>
                      </div>
                      {appointment.status === "Pending" && (
                        <button
                          type="button"
                          onClick={() => handleConfirm(appointment.id)}
                          disabled={confirmingId !== null}
                          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[7px] bg-brand-dark px-3 text-[11.5px] font-semibold text-white transition-colors hover:bg-brand-darkHover disabled:cursor-default disabled:opacity-60 lg:h-7 lg:gap-1 lg:px-2.5 lg:text-[10px] xl:h-8 xl:gap-1.5 xl:px-3 xl:text-[11.5px]"
                        >
                          <Icon
                            name="check"
                            className="h-3.5 w-3.5 lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
                          />
                          {confirmingId === appointment.id
                            ? "Confirming..."
                            : "Confirm visit"}
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <div className="mt-4 flex flex-col items-center justify-center rounded-[10px] border border-dashed border-admin-border-strong bg-admin-subtle px-6 py-10 text-center lg:mt-3 lg:rounded-[9px] lg:px-5 lg:py-8 xl:mt-4 xl:rounded-[10px] xl:px-6 xl:py-10">
              <span className="flex h-10 w-10 items-center justify-center rounded-[8px] border border-[#abefc6] bg-[#ecfdf3] text-[#067647] lg:h-9 lg:w-9 xl:h-10 xl:w-10">
                <Icon
                  name="check"
                  className="h-[18px] w-[18px] lg:h-4 lg:w-4 xl:h-[18px] xl:w-[18px]"
                />
              </span>
              <p className="mt-3 text-[14px] font-semibold text-admin-ink lg:mt-2.5 lg:text-[13px] xl:mt-3 xl:text-[14px]">
                {pendingOnly
                  ? "No pending visits on this day"
                  : "No visits scheduled"}
              </p>
              <p className="mt-1 max-w-[300px] text-[12px] leading-relaxed text-admin-muted lg:text-[10.5px] xl:text-[12px]">
                {pendingOnly
                  ? "Every visit for this day has been confirmed."
                  : "Pick another day above to see the visit timeline."}
              </p>
              {pendingOnly && (
                <button
                  type="button"
                  onClick={() => setPendingOnly(false)}
                  className="mt-4 cursor-pointer rounded-[7px] border border-admin-border-strong bg-white px-3 py-1.5 text-[11.5px] font-semibold text-admin-secondary transition-colors hover:bg-admin-subtle lg:mt-3 lg:px-2.5 lg:py-1 lg:text-[10.5px] xl:mt-4 xl:px-3 xl:py-1.5 xl:text-[11.5px]"
                >
                  Show all visits
                </button>
              )}
            </div>
          )}
        </Card>

        <Card className="flex flex-col p-4 sm:p-5 lg:p-3.5 xl:col-span-4 xl:p-4">
          <div className="flex items-start justify-between gap-3 lg:gap-2 xl:gap-3">
            <div>
              <h2 className="text-[15px] leading-tight font-semibold text-admin-ink lg:text-[13.5px] xl:text-[15px]">
                Pending confirmations
              </h2>
              <p className="mt-1 text-[12px] text-admin-muted lg:text-[10.5px] xl:mt-1 xl:text-[12px]">
                Visits waiting on a reply this week
              </p>
            </div>
            <span className="inline-flex min-w-[22px] shrink-0 items-center justify-center rounded-[5px] bg-[#fffaeb] px-1.5 py-0.5 text-[11px] font-semibold text-[#b54708] ring-1 ring-[#fedf89] ring-inset lg:min-w-[19px] lg:px-1 lg:text-[10px] xl:min-w-[22px] xl:px-1.5 xl:text-[11px]">
              {pendingWeek.length}
            </span>
          </div>

          {pendingWeek.length > 0 ? (
            <ul className="mt-3 flex-1 divide-y divide-admin-divider lg:mt-2.5 xl:mt-3">
              {pendingWeek.map((appointment) => (
                <li
                  key={appointment.id}
                  className="flex items-center gap-3 py-3 lg:gap-2.5 lg:py-2.5 xl:gap-3 xl:py-3"
                >
                  <Avatar name={appointment.client} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-medium text-admin-ink lg:text-[11px] xl:text-[12px]">
                      {appointment.client}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-admin-muted lg:text-[9.5px] xl:text-[11px]">
                      {appointment.dateLabel} · {appointment.time} ·{" "}
                      {appointment.carer}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleConfirm(appointment.id)}
                    disabled={confirmingId !== null}
                    className="inline-flex h-7 shrink-0 cursor-pointer items-center rounded-[6px] border border-admin-border-strong bg-white px-2.5 text-[11px] font-semibold text-brand-dark transition-colors hover:border-brand-dark hover:bg-admin-subtle disabled:cursor-default disabled:opacity-60 lg:h-6 lg:px-2 lg:text-[10px] xl:h-7 xl:px-2.5 xl:text-[11px]"
                  >
                    {confirmingId === appointment.id ? "Saving..." : "Confirm"}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-3 flex flex-1 flex-col items-center justify-center rounded-[8px] border border-dashed border-admin-border-strong bg-admin-subtle px-5 py-8 text-center lg:mt-2.5 lg:rounded-[7px] lg:px-4 lg:py-7 xl:mt-3 xl:rounded-[8px] xl:px-5 xl:py-8">
              <span className="flex h-10 w-10 items-center justify-center rounded-[8px] border border-[#abefc6] bg-[#ecfdf3] text-[#067647] lg:h-9 lg:w-9 xl:h-10 xl:w-10">
                <Icon
                  name="check"
                  className="h-[18px] w-[18px] lg:h-4 lg:w-4 xl:h-[18px] xl:w-[18px]"
                />
              </span>
              <p className="mt-3 text-[14px] font-semibold text-admin-ink lg:mt-2.5 lg:text-[13px] xl:mt-3 xl:text-[14px]">
                All visits confirmed
              </p>
              <p className="mt-1 max-w-[240px] text-[11.5px] leading-relaxed text-admin-muted lg:text-[10px] xl:text-[11.5px]">
                Every scheduled visit this week has been confirmed with the
                client and carer.
              </p>
            </div>
          )}

          <p className="mt-3 flex items-start gap-2 border-t border-admin-divider pt-3 text-[11px] leading-relaxed text-admin-muted lg:mt-2.5 lg:gap-1.5 lg:pt-2.5 lg:text-[10px] xl:mt-3 xl:gap-2 xl:pt-3 xl:text-[11px]">
            <Icon
              name="spark"
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-gold lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
            />
            Confirming a visit updates the schedule and queues a confirmation
            email when the client has an email on file.
          </p>
        </Card>
      </div>

      {createOpen && options && (
        <NewAppointmentDialog
          options={options}
          minDate={days[0]?.isoDate}
          maxDate={days[days.length - 1]?.isoDate}
          onClose={() => setCreateOpen(false)}
          onSubmit={handleCreate}
        />
      )}
    </div>
  );
}
