import { apiRequest } from "./api";

export { ApiError, errorMessage } from "./api";

export interface TeamUser {
  id: string;
  name: string;
  role: string;
  email: string | null;
  firstName: string;
  avatarUrl: string | null;
}

export interface TeamUserDto {
  id: string;
  name: string;
  role: string;
  email: string | null;
  first_name: string;
  avatar_url: string | null;
}

export function mapTeamUser(raw: TeamUserDto): TeamUser {
  return {
    id: raw.id,
    name: raw.name,
    role: raw.role,
    email: raw.email,
    firstName: raw.first_name,
    avatarUrl: raw.avatar_url ?? null,
  };
}

export interface TeamAppointment {
  id: string;
  client: string;
  service: string;
  serviceSlug: string | null;
  startsAt: string;
  dayLabel: string;
  dateLabel: string;
  shortDate: string;
  time: string;
  duration: string;
  durationMinutes: number;
  suburb: string;
  status: string;
  statusLabel: string;
  canRespond: boolean;
  notes: string | null;
}

interface TeamAppointmentDto {
  id: string;
  client: string;
  service: string;
  service_slug: string | null;
  starts_at: string;
  day_label: string;
  date_label: string;
  short_date: string;
  time: string;
  duration: string;
  duration_minutes: number;
  suburb: string;
  status: string;
  status_label: string;
  can_respond: boolean;
  notes: string | null;
}

function mapTeamAppointment(raw: TeamAppointmentDto): TeamAppointment {
  return {
    id: raw.id,
    client: raw.client,
    service: raw.service,
    serviceSlug: raw.service_slug,
    startsAt: raw.starts_at,
    dayLabel: raw.day_label,
    dateLabel: raw.date_label,
    shortDate: raw.short_date,
    time: raw.time,
    duration: raw.duration,
    durationMinutes: raw.duration_minutes,
    suburb: raw.suburb,
    status: raw.status,
    statusLabel: raw.status_label,
    canRespond: raw.can_respond,
    notes: raw.notes ?? null,
  };
}

export interface TeamDashboardData {
  pending: TeamAppointment[];
  upcoming: TeamAppointment[];
  past: TeamAppointment[];
}

export async function teamAcceptInvitation(
  token: string,
  password: string,
): Promise<{ user: TeamUser; message: string }> {
  const raw = await apiRequest<{ user: TeamUserDto; message: string }>(
    "/team/auth/accept",
    {
      method: "POST",
      body: JSON.stringify({ token, password }),
    },
  );
  return { user: mapTeamUser(raw.user), message: raw.message };
}

export async function teamLogin(
  email: string,
  password: string,
): Promise<TeamUser> {
  const raw = await apiRequest<{ user: TeamUserDto }>("/team/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  return mapTeamUser(raw.user);
}

export async function teamGetMe(): Promise<TeamUser> {
  const raw = await apiRequest<{ user: TeamUserDto }>("/team/auth/me");
  return mapTeamUser(raw.user);
}

export async function teamUploadAvatar(file: File): Promise<TeamUser> {
  const raw = await apiRequest<{ user: TeamUserDto }>("/team/auth/avatar", {
    method: "POST",
    body: file,
    headers: { "Content-Type": file.type || "application/octet-stream" },
  });
  return mapTeamUser(raw.user);
}

export async function teamRemoveAvatar(): Promise<TeamUser> {
  const raw = await apiRequest<{ user: TeamUserDto }>("/team/auth/avatar", {
    method: "DELETE",
  });
  return mapTeamUser(raw.user);
}

export async function teamLogout(): Promise<void> {
  await apiRequest<{ ok: boolean }>("/team/auth/logout", { method: "POST" });
}

export async function teamGetDashboard(): Promise<TeamDashboardData> {
  const raw = await apiRequest<{
    pending: TeamAppointmentDto[];
    upcoming: TeamAppointmentDto[];
    past: TeamAppointmentDto[];
  }>("/team/dashboard");
  return {
    pending: raw.pending.map(mapTeamAppointment),
    upcoming: raw.upcoming.map(mapTeamAppointment),
    past: raw.past.map(mapTeamAppointment),
  };
}

export interface TeamAppointmentActionResult {
  appointment: TeamAppointment;
  emailQueued: boolean;
}

export async function teamAcceptAppointment(
  id: string,
): Promise<TeamAppointmentActionResult> {
  const raw = await apiRequest<{
    appointment: TeamAppointmentDto;
    email_queued: boolean;
  }>(`/team/appointments/${encodeURIComponent(id)}/accept`, {
    method: "POST",
  });
  return {
    appointment: mapTeamAppointment(raw.appointment),
    emailQueued: raw.email_queued,
  };
}

export async function teamRejectAppointment(
  id: string,
  reason: string,
): Promise<TeamAppointmentActionResult> {
  const raw = await apiRequest<{
    appointment: TeamAppointmentDto;
    email_queued: boolean;
  }>(`/team/appointments/${encodeURIComponent(id)}/reject`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
  return {
    appointment: mapTeamAppointment(raw.appointment),
    emailQueued: raw.email_queued,
  };
}
