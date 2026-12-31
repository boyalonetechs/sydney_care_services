import type { PortalAppointment } from "@/lib/portal";
import PortalIcon from "./icons";

function statusTone(status: string) {
  switch (status) {
    case "confirmed":
      return "border-[#cfe4dc] bg-[#ecf5f1] text-[#0f5f55]";
    case "pending":
      return "border-[#efddb9] bg-[#fdf6e8] text-[#83540a]";
    case "cancelled":
      return "border-[#f3d4d0] bg-[#fdf1f0] text-[#a1281e]";
    default:
      return "border-[#dfe4e1] bg-[#f3f5f3] text-[#53615c]";
  }
}

function statusDotTone(status: string) {
  switch (status) {
    case "confirmed":
      return "bg-[#17806f]";
    case "pending":
      return "bg-[#b7791f]";
    case "cancelled":
      return "bg-[#b42318]";
    default:
      return "bg-[#7b8882]";
  }
}

export function PortalStatusPill({
  status,
  label,
}: {
  status: string;
  label: string;
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] leading-none font-semibold ${statusTone(status)}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}

export function carerLabel(carer: string) {
  return carer === "Unassigned" ? "Carer to be confirmed" : carer;
}

interface UpcomingVisitCardProps {
  appointment: PortalAppointment;
  onRequestChange: (
    appointment: PortalAppointment,
    kind: "reschedule" | "cancellation",
  ) => void;
}

export function UpcomingVisitCard({
  appointment,
  onRequestChange,
}: UpcomingVisitCardProps) {
  const pendingRequest = appointment.pendingRequest;
  return (
    <article className="rounded-xl border border-[#e1e5e1] bg-white p-5 transition-colors hover:border-[#cdd6d0]">
      <div className="flex gap-4">
        <div className="flex h-fit w-[64px] shrink-0 flex-col items-center rounded-lg border border-[#dbe5e0] bg-[#f1f6f4] px-2 py-2.5 text-center text-[#14544c]">
          <span className="text-[10px] font-semibold tracking-[0.08em] uppercase opacity-70">
            {appointment.dayShort}
          </span>
          <span className="mt-0.5 text-[15px] leading-tight font-semibold tracking-[-0.01em]">
            {appointment.shortDate}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
            <div className="min-w-0">
              <h3 className="text-[16px] leading-snug font-semibold tracking-[-0.01em] text-[#13231e]">
                {appointment.service}
              </h3>
              <p className="mt-0.5 text-[12px] text-[#6b7872]">
                {appointment.weekday}, {appointment.dateLabel}
              </p>
            </div>
            <PortalStatusPill
              status={appointment.status}
              label={appointment.statusLabel}
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12.5px] text-[#42524c]">
            <span className="flex items-center gap-2">
              <PortalIcon
                name="clock"
                className="h-3.5 w-3.5 shrink-0 text-[#7e8b85]"
              />
              <span>
                <span className="font-semibold text-[#23352f]">
                  {appointment.time}
                </span>{" "}
                · {appointment.duration}
              </span>
            </span>
            <span className="flex items-center gap-2">
              <PortalIcon
                name="users"
                className="h-3.5 w-3.5 shrink-0 text-[#7e8b85]"
              />
              <span className="truncate">{carerLabel(appointment.carer)}</span>
            </span>
            <span className="flex items-center gap-2">
              <PortalIcon
                name="pin"
                className="h-3.5 w-3.5 shrink-0 text-[#7e8b85]"
              />
              <span className="truncate">{appointment.suburb}</span>
            </span>
          </div>

          {pendingRequest ? (
            <div className="mt-4 rounded-lg border border-[#efe0c2] bg-[#fcf8ef] p-3.5">
              <div className="flex items-start gap-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#f8ecd2] text-[#8b5e0e]">
                  <PortalIcon name="clock" className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                    <p className="text-[12.5px] font-semibold text-[#704809]">
                      {pendingRequest.kindLabel} request ·{" "}
                      {pendingRequest.statusLabel}
                    </p>
                    <p className="text-[10.5px] text-[#947234]">
                      Sent {pendingRequest.createdLabel}
                    </p>
                  </div>
                  {pendingRequest.kind === "reschedule" &&
                    pendingRequest.preferredDateLabel && (
                      <p className="mt-1 text-[12px] text-[#6d531f]">
                        Preferred:{" "}
                        <strong className="font-semibold">
                          {pendingRequest.preferredDateLabel}
                        </strong>
                        {pendingRequest.preferredTimeLabel
                          ? ` at ${pendingRequest.preferredTimeLabel}`
                          : ""}
                      </p>
                    )}
                  {pendingRequest.note && (
                    <p className="mt-1.5 text-[12px] leading-relaxed text-[#695832]">
                      <span className="font-medium">Your note:</span>{" "}
                      {pendingRequest.note}
                    </p>
                  )}
                  <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#857047]">
                    Our care team will review this request. Your visit stays as
                    scheduled until we confirm the change with you.
                  </p>
                </div>
              </div>
            </div>
          ) : appointment.canRequestChange ? (
            <div className="mt-4 flex flex-wrap gap-2 border-t border-[#edf0ed] pt-4">
              <button
                type="button"
                onClick={() => onRequestChange(appointment, "reschedule")}
                className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#d5dbd6] bg-white px-3 text-[12px] font-semibold text-[#2a3c36] transition-colors hover:bg-[#f4f6f4]"
              >
                <PortalIcon name="edit" className="h-3.5 w-3.5" />
                Request reschedule
              </button>
              <button
                type="button"
                onClick={() => onRequestChange(appointment, "cancellation")}
                className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 text-[12px] font-semibold text-[#8a4035] transition-colors hover:bg-[#fdf1f0]"
              >
                <PortalIcon name="calendarX" className="h-3.5 w-3.5" />
                Request cancellation
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}

interface MobileVisitCardProps {
  appointment: PortalAppointment;
  featured?: boolean;
  onRequestChange: (
    appointment: PortalAppointment,
    kind: "reschedule" | "cancellation",
  ) => void;
}

export function MobileVisitCard({
  appointment,
  featured = false,
  onRequestChange,
}: MobileVisitCardProps) {
  const pendingRequest = appointment.pendingRequest;

  return (
    <article
      className={`rounded-2xl border border-[#e1e5e1] bg-white ${
        featured
          ? "p-4 shadow-[0_8px_24px_rgba(18,63,59,0.08)]"
          : "p-4 shadow-[0_2px_10px_rgba(18,63,59,0.04)]"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-[10.5px] font-semibold tracking-[0.08em] text-[#6b7872] uppercase">
          {featured ? "Next visit" : "Upcoming visit"}
        </p>
        <PortalStatusPill
          status={appointment.status}
          label={appointment.statusLabel}
        />
      </div>

      <div className="mt-3.5 flex items-start gap-3.5">
        <div className="flex h-[56px] w-[54px] shrink-0 flex-col items-center justify-center rounded-lg border border-[#dbe5e0] bg-[#f1f6f4] text-[#14544c]">
          <span className="text-[9px] font-semibold tracking-[0.08em] uppercase opacity-70">
            {appointment.dayShort}
          </span>
          <span className="mt-0.5 text-[14px] leading-tight font-semibold tracking-[-0.01em]">
            {appointment.shortDate}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-[15.5px] leading-snug font-semibold tracking-[-0.01em] text-[#13231e]">
            {appointment.service}
          </h3>
          <p className="mt-0.5 text-[12px] text-[#6b7872]">
            {appointment.weekday}, {appointment.dateLabel}
          </p>
          <p className="mt-1 text-[13px] font-semibold text-[#23352f]">
            {appointment.time}{" "}
            <span className="font-normal text-[#6b7872]">
              · {appointment.duration}
            </span>
          </p>
        </div>
      </div>

      <div className="mt-3.5 space-y-2 border-t border-[#edf0ed] pt-3 text-[12.5px] text-[#42524c]">
        <div className="flex items-center gap-2.5">
          <PortalIcon
            name="users"
            className="h-3.5 w-3.5 shrink-0 text-[#7e8b85]"
          />
          <span className="min-w-0 truncate">
            {carerLabel(appointment.carer)}
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <PortalIcon
            name="pin"
            className="h-3.5 w-3.5 shrink-0 text-[#7e8b85]"
          />
          <span className="min-w-0 truncate">{appointment.suburb}</span>
        </div>
      </div>

      {pendingRequest ? (
        <div className="mt-3.5 rounded-xl border border-[#efe0c2] bg-[#fcf8ef] p-3.5">
          <div className="flex items-start gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#f8ecd2] text-[#8b5e0e]">
              <PortalIcon name="clock" className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[12.5px] font-semibold text-[#704809]">
                {pendingRequest.kindLabel} request
              </p>
              <p className="mt-0.5 text-[10.5px] text-[#947234]">
                {pendingRequest.statusLabel} · Sent{" "}
                {pendingRequest.createdLabel}
              </p>
              {pendingRequest.kind === "reschedule" &&
                pendingRequest.preferredDateLabel && (
                  <p className="mt-1 text-[12px] text-[#6d531f]">
                    Preferred:{" "}
                    <strong className="font-semibold">
                      {pendingRequest.preferredDateLabel}
                    </strong>
                    {pendingRequest.preferredTimeLabel
                      ? ` at ${pendingRequest.preferredTimeLabel}`
                      : ""}
                  </p>
                )}
              {pendingRequest.note && (
                <p className="mt-1.5 text-[12px] leading-relaxed text-[#695832]">
                  <span className="font-medium">Your note:</span>{" "}
                  {pendingRequest.note}
                </p>
              )}
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#857047]">
                Our care team will review this request. Your visit stays as
                scheduled until we confirm the change with you.
              </p>
            </div>
          </div>
        </div>
      ) : appointment.canRequestChange ? (
        <div className="mt-3.5 grid grid-cols-2 gap-2 border-t border-[#edf0ed] pt-3.5">
          <button
            type="button"
            onClick={() => onRequestChange(appointment, "reschedule")}
            className="inline-flex h-10 touch-manipulation cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#d5dbd6] bg-white px-3 text-[12px] font-semibold text-[#2a3c36] transition active:scale-[0.98] active:bg-[#f4f6f4]"
          >
            <PortalIcon name="edit" className="h-3.5 w-3.5" />
            Reschedule
          </button>
          <button
            type="button"
            onClick={() => onRequestChange(appointment, "cancellation")}
            className="inline-flex h-10 touch-manipulation cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#f0dcd8] bg-white px-3 text-[12px] font-semibold text-[#8a4035] transition active:scale-[0.98] active:bg-[#fdf1f0]"
          >
            <PortalIcon name="calendarX" className="h-3.5 w-3.5" />
            Cancel visit
          </button>
        </div>
      ) : null}
    </article>
  );
}

export function MobileVisitPreviewRow({
  appointment,
  onOpen,
}: {
  appointment: PortalAppointment;
  onOpen: () => void;
}) {
  const reviewPending = Boolean(appointment.pendingRequest);

  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full touch-manipulation cursor-pointer items-center gap-3 rounded-xl border border-[#e1e5e1] bg-white p-3.5 text-left transition active:scale-[0.99] active:bg-[#f8f9f8]"
    >
      <span className="flex h-[46px] w-[44px] shrink-0 flex-col items-center justify-center rounded-lg border border-[#dbe5e0] bg-[#f1f6f4] text-[#14544c]">
        <span className="text-[8.5px] font-semibold tracking-[0.08em] uppercase opacity-70">
          {appointment.dayShort}
        </span>
        <span className="mt-0.5 text-[11.5px] leading-tight font-semibold">
          {appointment.shortDate}
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2">
          <span className="truncate text-[13.5px] font-semibold text-[#13231e]">
            {appointment.service}
          </span>
          <PortalIcon
            name="arrowRight"
            className="h-3.5 w-3.5 shrink-0 text-[#98a29e]"
          />
        </span>
        <span className="mt-0.5 block truncate text-[11.5px] text-[#6b7872]">
          {appointment.weekday}, {appointment.dateLabel} ·{" "}
          {appointment.time}
        </span>
        <span className="mt-1 inline-flex items-center gap-1.5 text-[10.5px] font-semibold text-[#5b6963]">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              reviewPending
                ? "bg-[#b7791f]"
                : statusDotTone(appointment.status)
            }`}
          />
          {reviewPending ? "Change under review" : appointment.statusLabel}
        </span>
      </span>
    </button>
  );
}

export function PastVisitRow({
  appointment,
}: {
  appointment: PortalAppointment;
}) {
  return (
    <li className="flex items-start gap-3 px-4 py-3.5">
      <div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-lg border border-[#e1e5e1] bg-[#f5f7f5] text-[#5b6963]">
        <span className="text-[8px] font-semibold tracking-[0.08em] uppercase opacity-70">
          {appointment.dayShort}
        </span>
        <span className="text-[10.5px] leading-tight font-semibold">
          {appointment.shortDate}
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
          <p className="text-[13.5px] font-semibold text-[#23352f]">
            {appointment.service}
          </p>
          <PortalStatusPill
            status={appointment.status}
            label={appointment.statusLabel}
          />
        </div>
        <p className="mt-0.5 text-[11.5px] leading-relaxed text-[#6b7872]">
          {appointment.weekday}, {appointment.dateLabel} · {appointment.time} ·{" "}
          {appointment.duration}
        </p>
        <p className="mt-0.5 truncate text-[11px] text-[#7e8b85]">
          {carerLabel(appointment.carer)} · {appointment.suburb}
        </p>
      </div>
    </li>
  );
}
