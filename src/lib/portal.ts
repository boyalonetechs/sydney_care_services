import { apiRequest } from "./api";

export { ApiError, errorMessage } from "./api";

export interface PortalUser {
  id: string;
  clientId: string | null;
  firstName: string;
  lastName: string;
  name: string;
  email: string;
  phone: string;
  suburb: string;
  emailVerified: boolean;
  clientLinked: boolean;
  avatarUrl: string | null;
}

interface PortalUserDto {
  id: string;
  client_id: string | null;
  first_name: string;
  last_name: string;
  name: string;
  email: string;
  phone: string;
  suburb: string;
  email_verified: boolean;
  client_linked: boolean;
  avatar_url: string | null;
}

function mapPortalUser(raw: PortalUserDto): PortalUser {
  return {
    id: raw.id,
    clientId: raw.client_id,
    firstName: raw.first_name,
    lastName: raw.last_name,
    name: raw.name,
    email: raw.email,
    phone: raw.phone,
    suburb: raw.suburb,
    emailVerified: raw.email_verified,
    clientLinked: raw.client_linked,
    avatarUrl: raw.avatar_url ?? null,
  };
}

export interface PortalContact {
  firstName: string;
  lastName: string;
  name: string;
  email: string;
  phone: string;
  suburb: string;
  clientLinked: boolean;
  clientSinceLabel: string | null;
  serviceName: string | null;
  avatarUrl: string | null;
}

interface PortalContactDto {
  first_name: string;
  last_name: string;
  name: string;
  email: string;
  phone: string;
  suburb: string;
  client_linked: boolean;
  client_since_label: string | null;
  service_name: string | null;
  avatar_url: string | null;
}

function mapPortalContact(raw: PortalContactDto): PortalContact {
  return {
    firstName: raw.first_name,
    lastName: raw.last_name,
    name: raw.name,
    email: raw.email,
    phone: raw.phone,
    suburb: raw.suburb,
    clientLinked: raw.client_linked,
    clientSinceLabel: raw.client_since_label,
    serviceName: raw.service_name,
    avatarUrl: raw.avatar_url ?? null,
  };
}

export interface PortalChangeRequest {
  id: string;
  kind: string;
  kindLabel: string;
  preferredDateLabel: string | null;
  preferredTimeLabel: string | null;
  note: string;
  status: string;
  statusLabel: string;
  createdLabel: string;
}

interface PortalChangeRequestDto {
  id: string;
  kind: string;
  kind_label: string;
  preferred_date_label: string | null;
  preferred_time_label: string | null;
  note: string;
  status: string;
  status_label: string;
  created_label: string;
}

function mapPortalChangeRequest(
  raw: PortalChangeRequestDto,
): PortalChangeRequest {
  return {
    id: raw.id,
    kind: raw.kind,
    kindLabel: raw.kind_label,
    preferredDateLabel: raw.preferred_date_label,
    preferredTimeLabel: raw.preferred_time_label,
    note: raw.note,
    status: raw.status,
    statusLabel: raw.status_label,
    createdLabel: raw.created_label,
  };
}

export interface PortalAppointment {
  id: string;
  service: string;
  serviceSlug: string | null;
  carer: string;
  startsAt: string;
  weekday: string;
  dayShort: string;
  dateLabel: string;
  shortDate: string;
  time: string;
  duration: string;
  durationMinutes: number;
  suburb: string;
  status: string;
  statusLabel: string;
  canRequestChange: boolean;
  pendingRequest: PortalChangeRequest | null;
}

interface PortalAppointmentDto {
  id: string;
  service: string;
  service_slug: string | null;
  carer: string;
  starts_at: string;
  weekday: string;
  day_short: string;
  date_label: string;
  short_date: string;
  time: string;
  duration: string;
  duration_minutes: number;
  suburb: string;
  status: string;
  status_label: string;
  can_request_change: boolean;
  pending_request: PortalChangeRequestDto | null;
}

function mapPortalAppointment(raw: PortalAppointmentDto): PortalAppointment {
  return {
    id: raw.id,
    service: raw.service,
    serviceSlug: raw.service_slug,
    carer: raw.carer,
    startsAt: raw.starts_at,
    weekday: raw.weekday,
    dayShort: raw.day_short,
    dateLabel: raw.date_label,
    shortDate: raw.short_date,
    time: raw.time,
    duration: raw.duration,
    durationMinutes: raw.duration_minutes,
    suburb: raw.suburb,
    status: raw.status,
    statusLabel: raw.status_label,
    canRequestChange: raw.can_request_change,
    pendingRequest: raw.pending_request
      ? mapPortalChangeRequest(raw.pending_request)
      : null,
  };
}

export interface PortalService {
  slug: string;
  title: string;
}

interface PortalServiceDto {
  slug: string;
  title: string;
}

export interface PortalDashboardData {
  contact: PortalContact;
  upcoming: PortalAppointment[];
  past: PortalAppointment[];
  services: PortalService[];
}

export async function portalGetMe(): Promise<PortalUser> {
  const data = await apiRequest<{ user: PortalUserDto }>("/portal/auth/me");
  return mapPortalUser(data.user);
}

export async function portalUploadAvatar(file: File): Promise<PortalUser> {
  const data = await apiRequest<{ user: PortalUserDto }>(
    "/portal/auth/avatar",
    {
      method: "POST",
      body: file,
      headers: { "Content-Type": file.type || "application/octet-stream" },
    },
  );
  return mapPortalUser(data.user);
}

export async function portalRemoveAvatar(): Promise<PortalUser> {
  const data = await apiRequest<{ user: PortalUserDto }>(
    "/portal/auth/avatar",
    { method: "DELETE" },
  );
  return mapPortalUser(data.user);
}

export interface PortalSignupInput {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  password: string;
}

export async function portalSignup(
  input: PortalSignupInput,
): Promise<string> {
  const data = await apiRequest<{ message: string }>("/portal/auth/signup", {
    method: "POST",
    body: JSON.stringify({
      first_name: input.firstName,
      last_name: input.lastName,
      email: input.email,
      phone: input.phone?.trim() || null,
      password: input.password,
    }),
  });
  return data.message;
}

export async function portalLogin(
  email: string,
  password: string,
): Promise<PortalUser> {
  const data = await apiRequest<{ user: PortalUserDto }>("/portal/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  return mapPortalUser(data.user);
}

export async function portalLogout(): Promise<void> {
  await apiRequest<{ ok: boolean }>("/portal/auth/logout", { method: "POST" });
}

export async function portalVerifyEmail(token: string): Promise<string> {
  const data = await apiRequest<{ message: string }>(
    "/portal/auth/verify-email",
    {
      method: "POST",
      body: JSON.stringify({ token }),
    },
  );
  return data.message;
}

export async function portalResendVerification(
  email: string,
): Promise<string> {
  const data = await apiRequest<{ message: string }>(
    "/portal/auth/resend-verification",
    {
      method: "POST",
      body: JSON.stringify({ email }),
    },
  );
  return data.message;
}

export async function portalForgotPassword(email: string): Promise<string> {
  const data = await apiRequest<{ message: string }>(
    "/portal/auth/forgot-password",
    {
      method: "POST",
      body: JSON.stringify({ email }),
    },
  );
  return data.message;
}

export async function portalResetPassword(
  token: string,
  password: string,
): Promise<string> {
  const data = await apiRequest<{ message: string }>(
    "/portal/auth/reset-password",
    {
      method: "POST",
      body: JSON.stringify({ token, password }),
    },
  );
  return data.message;
}

export async function portalGetDashboard(): Promise<PortalDashboardData> {
  const raw = await apiRequest<{
    contact: PortalContactDto;
    upcoming: PortalAppointmentDto[];
    past: PortalAppointmentDto[];
    services: PortalServiceDto[];
  }>("/portal/dashboard");
  return {
    contact: mapPortalContact(raw.contact),
    upcoming: raw.upcoming.map(mapPortalAppointment),
    past: raw.past.map(mapPortalAppointment),
    services: (raw.services ?? []).map((service) => ({
      slug: service.slug,
      title: service.title,
    })),
  };
}

export async function portalUpdateContact(
  phone: string,
  suburb: string,
): Promise<{ contact: PortalContact; message: string }> {
  const raw = await apiRequest<{
    contact: PortalContactDto;
    message: string;
  }>("/portal/contact", {
    method: "PATCH",
    body: JSON.stringify({ phone, suburb }),
  });
  return {
    contact: mapPortalContact(raw.contact),
    message: raw.message,
  };
}

export interface PortalChangeRequestInput {
  kind: "reschedule" | "cancellation";
  preferredDate?: string;
  preferredTime?: string;
  note?: string;
}

export async function portalCreateChangeRequest(
  appointmentId: string,
  input: PortalChangeRequestInput,
): Promise<{ request: PortalChangeRequest; message: string }> {
  const raw = await apiRequest<{
    request: PortalChangeRequestDto;
    message: string;
  }>(
    `/portal/appointments/${encodeURIComponent(appointmentId)}/change-requests`,
    {
      method: "POST",
      body: JSON.stringify({
        kind: input.kind,
        preferred_date: input.preferredDate || null,
        preferred_time: input.preferredTime || null,
        note: input.note?.trim() || null,
      }),
    },
  );
  return {
    request: mapPortalChangeRequest(raw.request),
    message: raw.message,
  };
}

export interface PortalBookingInput {
  service: string;
  date: string;
  time: string;
  durationMinutes: number;
  notes?: string;
}

export async function portalBookAppointment(
  input: PortalBookingInput,
): Promise<{ appointment: PortalAppointment; message: string }> {
  const raw = await apiRequest<{
    appointment: PortalAppointmentDto;
    message: string;
  }>("/portal/appointments", {
    method: "POST",
    body: JSON.stringify({
      service: input.service,
      date: input.date,
      time: input.time,
      duration_minutes: input.durationMinutes,
      notes: input.notes?.trim() || null,
    }),
  });
  return {
    appointment: mapPortalAppointment(raw.appointment),
    message: raw.message,
  };
}
