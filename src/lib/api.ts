import type {
  AdminAppointment,
  AdminCarer,
  AdminClient,
  AdminMessage,
  AdminNotification,
  AdminPost,
  AdminReferral,
  AdminService,
  AppointmentDay,
  AppointmentStatus,
  AppointmentStatusCode,
  ClientStatus,
  ClientStatusCode,
  ContentMetrics,
  DraftItem,
  DraftStatus,
  MessageCounts,
  MessageKind,
  ReferralStatus,
  ReferralStatusCode,
  ServiceStats,
} from "@/data/admin";

const API_BASE = "/api/v1";

export class ApiError extends Error {
  status: number;
  code: string;
  fields: Record<string, string>;

  constructor(
    status: number,
    code: string,
    message: string,
    fields: Record<string, string> = {},
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return "Something went wrong. Please try again.";
}

interface ErrorEnvelope {
  error?: {
    code?: string;
    message?: string;
    fields?: Record<string, string>;
  };
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      credentials: "include",
      ...options,
      headers: {
        Accept: "application/json",
        ...(options.body && !(typeof Blob !== "undefined" && options.body instanceof Blob)
          ? { "Content-Type": "application/json" }
          : {}),
        ...options.headers,
      },
    });
  } catch {
    throw new ApiError(
      0,
      "network_error",
      "Unable to reach the care service. Please check your connection and try again.",
    );
  }

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const envelope = (data ?? {}) as ErrorEnvelope;
    if (envelope.error?.message) {
      throw new ApiError(
        response.status,
        envelope.error.code ?? "request_failed",
        envelope.error.message,
        envelope.error.fields ?? {},
      );
    }
    throw new ApiError(
      response.status,
      "request_failed",
      response.status >= 500
        ? "The care service is temporarily unavailable. Please try again shortly."
        : `Request failed (${response.status}).`,
    );
  }

  if (data === null) {
    throw new ApiError(
      response.status,
      "invalid_response",
      "The care service returned an unexpected response.",
    );
  }

  return data as T;
}

// ---------- Raw API DTOs ----------

interface AuthUserDto {
  id: string;
  name: string;
  email: string;
  role: string;
  role_label: string;
  avatar_url: string | null;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
  roleLabel: string;
  avatarUrl: string | null;
}

function mapAuthUser(raw: AuthUserDto): AuthUser {
  return {
    id: raw.id,
    name: raw.name,
    email: raw.email,
    role: raw.role,
    roleLabel: raw.role_label,
    avatarUrl: raw.avatar_url ?? null,
  };
}

interface ReferralDto {
  id: string;
  ref: string;
  client_name: string;
  phone: string;
  contact_email: string | null;
  suburb: string;
  service_id: string | null;
  service: string;
  service_slug: string | null;
  referrer: string;
  received_at: string;
  received_label: string;
  status: string;
  status_label: string;
  note: string;
  created_at: string;
}

const REFERRAL_STATUS_BY_CODE: Record<
  string,
  { status: ReferralStatus; code: ReferralStatusCode }
> = {
  new: { status: "New", code: "new" },
  in_review: { status: "In review", code: "in_review" },
  scheduled: { status: "Scheduled", code: "scheduled" },
  active: { status: "Active", code: "active" },
};

const REFERRAL_CODE_BY_LABEL: Record<ReferralStatus, ReferralStatusCode> = {
  New: "new",
  "In review": "in_review",
  Scheduled: "scheduled",
  Active: "active",
};

function mapReferralStatus(
  code: string,
  label: string,
): { status: ReferralStatus; code: ReferralStatusCode } {
  const known = REFERRAL_STATUS_BY_CODE[code];
  if (known) return known;
  if (label in REFERRAL_CODE_BY_LABEL) {
    const status = label as ReferralStatus;
    return { status, code: REFERRAL_CODE_BY_LABEL[status] };
  }
  return REFERRAL_STATUS_BY_CODE.new;
}

function mapReferral(raw: ReferralDto): AdminReferral {
  const mappedStatus = mapReferralStatus(raw.status, raw.status_label);
  return {
    id: raw.id,
    ref: raw.ref,
    client: raw.client_name,
    phone: raw.phone,
    contactEmail: raw.contact_email,
    suburb: raw.suburb,
    service: raw.service,
    referrer: raw.referrer,
    received: raw.received_label,
    status: mappedStatus.status,
    statusCode: mappedStatus.code,
    note: raw.note,
  };
}

interface AppointmentDto {
  id: string;
  client_id: string | null;
  client: string;
  client_email: string | null;
  client_phone: string | null;
  carer_id: string | null;
  carer: string;
  service: string;
  service_slug: string | null;
  starts_at: string;
  iso_date: string;
  day: string;
  day_label: string;
  date_label: string;
  short_date: string;
  time: string;
  duration: string;
  duration_minutes: number;
  suburb: string;
  status: string;
  status_label: string;
  rejection_reason: string | null;
  team_rejection_reason: string | null;
  notes: string | null;
  source: string;
  pending_change_request: AdminPendingChangeRequestDto | null;
}

export interface AdminPendingChangeRequestDto {
  id: string;
  kind: string;
  kind_label: string;
  preferred_date_label: string | null;
  preferred_time_label: string | null;
  note: string;
  created_label: string;
}

const APPOINTMENT_STATUS_BY_CODE: Record<
  string,
  { status: AppointmentStatus; code: AppointmentStatusCode }
> = {
  confirmed: { status: "Confirmed", code: "confirmed" },
  pending: { status: "Pending", code: "pending" },
  completed: { status: "Completed", code: "completed" },
  cancelled: { status: "Cancelled", code: "cancelled" },
};

const APPOINTMENT_CODE_BY_LABEL: Record<
  AppointmentStatus,
  AppointmentStatusCode
> = {
  Confirmed: "confirmed",
  Pending: "pending",
  Completed: "completed",
  Cancelled: "cancelled",
};

function mapAppointmentStatus(
  code: string,
  label: string,
): { status: AppointmentStatus; code: AppointmentStatusCode } {
  const known = APPOINTMENT_STATUS_BY_CODE[code];
  if (known) return known;
  if (label in APPOINTMENT_CODE_BY_LABEL) {
    const status = label as AppointmentStatus;
    return { status, code: APPOINTMENT_CODE_BY_LABEL[status] };
  }
  return APPOINTMENT_STATUS_BY_CODE.pending;
}

function mapAppointment(raw: AppointmentDto): AdminAppointment {
  const mappedStatus = mapAppointmentStatus(raw.status, raw.status_label);
  return {
    id: raw.id,
    isoDate: raw.iso_date,
    startsAt: raw.starts_at,
    day: raw.day,
    dateLabel: raw.date_label,
    time: raw.time,
    duration: raw.duration,
    durationMinutes: raw.duration_minutes,
    client: raw.client,
    clientEmail: raw.client_email,
    clientPhone: raw.client_phone,
    suburb: raw.suburb,
    service: raw.service,
    carerId: raw.carer_id,
    carer: raw.carer,
    status: mappedStatus.status,
    statusCode: mappedStatus.code,
    rejectionReason: raw.rejection_reason,
    teamRejectionReason: raw.team_rejection_reason ?? null,
    notes: raw.notes,
    source:
      raw.source === "public"
        ? "public"
        : raw.source === "portal"
          ? "portal"
          : "admin",
    pendingChangeRequest: raw.pending_change_request
      ? {
          id: raw.pending_change_request.id,
          kind: raw.pending_change_request.kind,
          kindLabel: raw.pending_change_request.kind_label,
          preferredDateLabel:
            raw.pending_change_request.preferred_date_label,
          preferredTimeLabel:
            raw.pending_change_request.preferred_time_label,
          note: raw.pending_change_request.note,
          createdLabel: raw.pending_change_request.created_label,
        }
      : null,
  };
}

interface AppointmentDayDto {
  day: string;
  label: string;
  date: string;
  iso_date: string;
}

function mapAppointmentDay(raw: AppointmentDayDto): AppointmentDay {
  return {
    day: raw.day,
    label: raw.label,
    date: raw.date,
    isoDate: raw.iso_date,
  };
}

interface ClientDto {
  id: string;
  name: string;
  age: number;
  suburb: string;
  service: string;
  carer: string;
  next_visit: string;
  status: string;
  status_label: string;
  joined: string;
  joined_label: string;
  date_of_birth: string | null;
  email: string | null;
  phone: string | null;
}

const CLIENT_STATUS_BY_CODE: Record<
  string,
  { status: ClientStatus; code: ClientStatusCode }
> = {
  active: { status: "Active", code: "active" },
  new: { status: "New", code: "new" },
  on_hold: { status: "On hold", code: "on_hold" },
};

const CLIENT_CODE_BY_LABEL: Record<ClientStatus, ClientStatusCode> = {
  Active: "active",
  New: "new",
  "On hold": "on_hold",
};

function mapClientStatus(
  code: string,
  label: string,
): { status: ClientStatus; code: ClientStatusCode } {
  const known = CLIENT_STATUS_BY_CODE[code];
  if (known) return known;
  if (label in CLIENT_CODE_BY_LABEL) {
    const status = label as ClientStatus;
    return { status, code: CLIENT_CODE_BY_LABEL[status] };
  }
  return CLIENT_STATUS_BY_CODE.active;
}

function mapClient(raw: ClientDto): AdminClient {
  const mappedStatus = mapClientStatus(raw.status, raw.status_label);
  return {
    id: raw.id,
    name: raw.name,
    age: raw.age,
    suburb: raw.suburb,
    service: raw.service,
    carer: raw.carer,
    nextVisit: raw.next_visit,
    status: mappedStatus.status,
    statusCode: mappedStatus.code,
    joined: raw.joined_label || raw.joined,
  };
}

interface ServiceDto {
  id: string;
  slug: string;
  number: string;
  category: string;
  title: string;
  description: string;
  icon: string;
  image: string;
  image_alt: string;
  about: string;
  help_max_width: number;
  help_items: string[];
  updated_at: string;
}

interface ServiceStatsDto {
  active_clients: number;
  scheduled_visits: number;
  scheduled_minutes: number;
  confirmed_visits: number;
  completed_visits: number;
  pending_visits: number;
}

interface AdminServiceDto extends ServiceDto {
  stats: ServiceStatsDto;
}

function mapServiceStats(raw: ServiceStatsDto): ServiceStats {
  return {
    activeClients: raw.active_clients,
    scheduledVisits: raw.scheduled_visits,
    scheduledMinutes: raw.scheduled_minutes,
    confirmedVisits: raw.confirmed_visits,
    completedVisits: raw.completed_visits,
    pendingVisits: raw.pending_visits,
  };
}

function mapService(raw: AdminServiceDto): AdminService {
  return {
    id: raw.id,
    slug: raw.slug,
    number: raw.number,
    category: raw.category,
    title: raw.title,
    description: raw.description,
    icon: raw.icon,
    image: raw.image,
    imageAlt: raw.image_alt,
    about: raw.about,
    helpMaxWidth: raw.help_max_width,
    helpItems: raw.help_items,
    updatedAt: raw.updated_at,
    stats: mapServiceStats(raw.stats),
  };
}

interface PostDto {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  category: string;
  date: string;
  image: string;
  alt: string;
  author_name: string;
  author_avatar: string;
  article_date: string;
  content: unknown;
  status: string;
}

function mapPost(raw: PostDto): AdminPost {
  return {
    id: raw.id,
    slug: raw.slug,
    title: raw.title,
    subtitle: raw.subtitle,
    category: raw.category,
    date: raw.date,
    image: raw.image,
    alt: raw.alt,
    author: {
      name: raw.author_name,
      avatar: raw.author_avatar,
    },
    articleDate: raw.article_date || raw.date,
    status: raw.status,
  };
}

interface DraftDto {
  id: string;
  title: string;
  category: string;
  status: string;
  status_label: string;
  owner_name: string;
  due_label: string;
}

const DRAFT_STATUS_BY_CODE: Record<string, DraftStatus> = {
  draft: "Draft",
  in_review: "In review",
  scheduled: "Scheduled",
};

function mapDraft(raw: DraftDto): DraftItem {
  const status =
    DRAFT_STATUS_BY_CODE[raw.status] ??
    (["Draft", "In review", "Scheduled"].includes(raw.status_label)
      ? (raw.status_label as DraftStatus)
      : "Draft");
  return {
    id: raw.id,
    title: raw.title,
    category: raw.category,
    status,
    owner: raw.owner_name,
    due: raw.due_label,
  };
}

interface NotificationDto {
  id: string;
  type: string;
  title: string;
  body: string;
  related_type: string | null;
  related_id: string | null;
  created_at: string;
  time_label: string;
  is_read: boolean;
}

function mapNotification(raw: NotificationDto): AdminNotification {
  return {
    id: raw.id,
    type: raw.type,
    title: raw.title,
    body: raw.body,
    time: raw.time_label,
    isRead: raw.is_read,
    relatedType: raw.related_type,
    relatedId: raw.related_id,
  };
}

// ---------- Auth ----------

export async function loginRequest(
  email: string,
  password: string,
): Promise<AuthUser> {
  const data = await apiRequest<{ user: AuthUserDto }>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  return mapAuthUser(data.user);
}

export async function logoutRequest(): Promise<void> {
  await apiRequest<{ ok: boolean }>("/auth/logout", { method: "POST" });
}

export async function getCurrentUser(): Promise<AuthUser> {
  const data = await apiRequest<{ user: AuthUserDto }>("/auth/me");
  return mapAuthUser(data.user);
}

export async function uploadAdminAvatar(file: File): Promise<AuthUser> {
  const data = await apiRequest<{ user: AuthUserDto }>("/auth/avatar", {
    method: "POST",
    body: file,
    headers: { "Content-Type": file.type || "application/octet-stream" },
  });
  return mapAuthUser(data.user);
}

export async function removeAdminAvatar(): Promise<AuthUser> {
  const data = await apiRequest<{ user: AuthUserDto }>("/auth/avatar", {
    method: "DELETE",
  });
  return mapAuthUser(data.user);
}

// ---------- Dashboard ----------

export interface WeeklyHoursPoint {
  day: string;
  planned: number;
  delivered: number;
}

export interface ServiceDemand {
  slug: string;
  category: string;
  activeClients: number;
}

export interface TeamMember {
  id: string;
  name: string;
  role: string;
}

export interface DashboardData {
  todayLabel: string;
  weekLabel: string;
  weeklyHours: WeeklyHoursPoint[];
  deliveredTotal: number;
  plannedTotal: number;
  completionPercent: number;
  activeClients: number;
  newReferralsTotal: number;
  newReferralCount: number;
  todayVisits: AdminAppointment[];
  upcomingVisits: number;
  confirmedVisits: number;
  pendingVisits: number;
  recentReferrals: AdminReferral[];
  serviceDemand: ServiceDemand[];
  teamOnShift: TeamMember[];
}

interface DashboardDto {
  today_label: string;
  week_label: string;
  weekly_hours: { day: string; planned: number; delivered: number }[];
  delivered_total: number;
  planned_total: number;
  completion_percent: number;
  active_clients: number;
  new_referrals_total: number;
  new_referral_count: number;
  today_visits: AppointmentDto[];
  upcoming_visits: number;
  confirmed_visits: number;
  pending_visits: number;
  recent_referrals: ReferralDto[];
  service_demand: {
    slug: string;
    category: string;
    active_clients: number;
  }[];
  team_on_shift: { id: string; name: string; role: string }[];
}

export async function getDashboard(): Promise<DashboardData> {
  const raw = await apiRequest<DashboardDto>("/admin/dashboard");
  return {
    todayLabel: raw.today_label,
    weekLabel: raw.week_label,
    weeklyHours: raw.weekly_hours.map((point) => ({
      day: point.day,
      planned: point.planned,
      delivered: point.delivered,
    })),
    deliveredTotal: raw.delivered_total,
    plannedTotal: raw.planned_total,
    completionPercent: raw.completion_percent,
    activeClients: raw.active_clients,
    newReferralsTotal: raw.new_referrals_total,
    newReferralCount: raw.new_referral_count,
    todayVisits: raw.today_visits.map(mapAppointment),
    upcomingVisits: raw.upcoming_visits,
    confirmedVisits: raw.confirmed_visits,
    pendingVisits: raw.pending_visits,
    recentReferrals: raw.recent_referrals.map(mapReferral),
    serviceDemand: raw.service_demand.map((service) => ({
      slug: service.slug,
      category: service.category,
      activeClients: service.active_clients,
    })),
    teamOnShift: raw.team_on_shift.map((member) => ({
      id: member.id,
      name: member.name,
      role: member.role,
    })),
  };
}

// ---------- Referrals ----------

export interface ReferralCounts {
  all: number;
  new: number;
  inReview: number;
  scheduled: number;
  active: number;
}

export interface ReferralListResult {
  referrals: AdminReferral[];
  counts: ReferralCounts;
}

interface ReferralListDto {
  referrals: ReferralDto[];
  counts: {
    all: number;
    new: number;
    in_review: number;
    scheduled: number;
    active: number;
  };
}

export async function listReferrals(): Promise<ReferralListResult> {
  const raw = await apiRequest<ReferralListDto>("/admin/referrals");
  return {
    referrals: raw.referrals.map(mapReferral),
    counts: {
      all: raw.counts.all,
      new: raw.counts.new,
      inReview: raw.counts.in_review,
      scheduled: raw.counts.scheduled,
      active: raw.counts.active,
    },
  };
}

export interface ReferralEvent {
  id: string;
  eventType: string;
  fromStatus: string | null;
  toStatus: string | null;
  createdLabel: string;
}

export interface ReferralMessageItem {
  id: string;
  body: string;
  emailedTo: string | null;
  createdLabel: string;
  senderName: string | null;
}

export interface ReferralDetail {
  referral: AdminReferral;
  events: ReferralEvent[];
  messages: ReferralMessageItem[];
}

interface ReferralDetailDto {
  referral: ReferralDto;
  events: {
    id: string;
    event_type: string;
    from_status: string | null;
    to_status: string | null;
    created_label: string;
  }[];
  messages: {
    id: string;
    body: string;
    emailed_to: string | null;
    created_label: string;
    sender_name: string | null;
  }[];
}

export async function getReferralDetail(
  identifier: string,
): Promise<ReferralDetail> {
  const raw = await apiRequest<ReferralDetailDto>(
    `/admin/referrals/${encodeURIComponent(identifier)}`,
  );
  return {
    referral: mapReferral(raw.referral),
    events: raw.events.map((event) => ({
      id: event.id,
      eventType: event.event_type,
      fromStatus: event.from_status,
      toStatus: event.to_status,
      createdLabel: event.created_label,
    })),
    messages: raw.messages.map((message) => ({
      id: message.id,
      body: message.body,
      emailedTo: message.emailed_to,
      createdLabel: message.created_label,
      senderName: message.sender_name,
    })),
  };
}

export interface CreateReferralPayload {
  clientName: string;
  phone: string;
  contactEmail?: string;
  suburb?: string;
  service?: string;
  referrer?: string;
  note?: string;
}

export interface ReferralMutationResult {
  referral: AdminReferral;
  emailQueued: boolean;
}

export async function createReferral(
  input: CreateReferralPayload,
): Promise<ReferralMutationResult> {
  const raw = await apiRequest<{
    referral: ReferralDto;
    email_queued: boolean;
  }>("/admin/referrals", {
    method: "POST",
    body: JSON.stringify({
      client_name: input.clientName,
      phone: input.phone,
      contact_email: input.contactEmail?.trim() || null,
      suburb: input.suburb,
      service: input.service,
      referrer: input.referrer,
      note: input.note,
    }),
  });
  return {
    referral: mapReferral(raw.referral),
    emailQueued: raw.email_queued,
  };
}

export async function updateReferralStatus(
  identifier: string,
  status: ReferralStatusCode,
): Promise<ReferralMutationResult> {
  const raw = await apiRequest<{
    referral: ReferralDto;
    email_queued: boolean;
  }>(`/admin/referrals/${encodeURIComponent(identifier)}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
  return {
    referral: mapReferral(raw.referral),
    emailQueued: raw.email_queued,
  };
}

export async function sendReferralMessage(
  identifier: string,
  body: string,
): Promise<{ message: ReferralMessageItem; emailQueued: boolean }> {
  const raw = await apiRequest<{
    message: {
      id: string;
      body: string;
      emailed_to: string | null;
      created_label: string;
      sender_name: string | null;
    };
    email_queued: boolean;
  }>(`/admin/referrals/${encodeURIComponent(identifier)}/messages`, {
    method: "POST",
    body: JSON.stringify({ body }),
  });
  return {
    message: {
      id: raw.message.id,
      body: raw.message.body,
      emailedTo: raw.message.emailed_to,
      createdLabel: raw.message.created_label,
      senderName: raw.message.sender_name,
    },
    emailQueued: raw.email_queued,
  };
}

// ---------- Appointments ----------

export interface AppointmentListResult {
  appointments: AdminAppointment[];
  days: AppointmentDay[];
  weekLabel: string;
}

export async function listAppointments(range?: {
  from?: string;
  to?: string;
  status?: AppointmentStatusCode;
}): Promise<AppointmentListResult> {
  const params = new URLSearchParams();
  if (range?.from) params.set("from", range.from);
  if (range?.to) params.set("to", range.to);
  if (range?.status) params.set("status", range.status);
  const query = params.toString();
  const raw = await apiRequest<{
    appointments: AppointmentDto[];
    days: AppointmentDayDto[];
    week_label: string;
  }>(`/admin/appointments${query ? `?${query}` : ""}`);
  return {
    appointments: raw.appointments.map(mapAppointment),
    days: raw.days.map(mapAppointmentDay),
    weekLabel: raw.week_label,
  };
}

export async function confirmAppointment(
  id: string,
  carerId: string,
): Promise<{ appointment: AdminAppointment; emailQueued: boolean }> {
  const raw = await apiRequest<{
    appointment: AppointmentDto;
    email_queued: boolean;
  }>(`/admin/appointments/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status: "confirmed", carer_id: carerId }),
  });
  return {
    appointment: mapAppointment(raw.appointment),
    emailQueued: raw.email_queued,
  };
}

export async function rejectAppointment(
  id: string,
  reason: string,
): Promise<{ appointment: AdminAppointment; emailQueued: boolean }> {
  const raw = await apiRequest<{
    appointment: AppointmentDto;
    email_queued: boolean;
  }>(`/admin/appointments/${encodeURIComponent(id)}/reject`, {
    method: "PATCH",
    body: JSON.stringify({ reason }),
  });
  return {
    appointment: mapAppointment(raw.appointment),
    emailQueued: raw.email_queued,
  };
}

export async function resolveAppointmentChangeRequest(
  appointmentId: string,
  requestId: string,
  action: "approve" | "decline",
): Promise<{ appointment: AdminAppointment; emailQueued: boolean }> {
  const raw = await apiRequest<{
    appointment: AppointmentDto;
    email_queued: boolean;
  }>(
    `/admin/appointments/${encodeURIComponent(appointmentId)}/change-requests/${encodeURIComponent(requestId)}`,
    {
      method: "PATCH",
      body: JSON.stringify({ action }),
    },
  );
  return {
    appointment: mapAppointment(raw.appointment),
    emailQueued: raw.email_queued,
  };
}

export interface AppointmentClientOption {
  id: string;
  name: string;
  suburb: string;
  serviceId: string | null;
  service: string;
}

export interface AppointmentCarerOption {
  id: string;
  name: string;
  role: string;
}

export interface AppointmentServiceOption {
  id: string;
  title: string;
}

export interface AppointmentOptions {
  clients: AppointmentClientOption[];
  carers: AppointmentCarerOption[];
  services: AppointmentServiceOption[];
}

export async function getAppointmentOptions(): Promise<AppointmentOptions> {
  const raw = await apiRequest<{
    clients: {
      id: string;
      name: string;
      suburb: string;
      service_id: string | null;
      service: string;
    }[];
    carers: { id: string; name: string; role: string }[];
    services: { id: string; title: string }[];
  }>("/admin/appointments/options");
  return {
    clients: raw.clients.map((client) => ({
      id: client.id,
      name: client.name,
      suburb: client.suburb,
      serviceId: client.service_id,
      service: client.service,
    })),
    carers: raw.carers.map((carer) => ({
      id: carer.id,
      name: carer.name,
      role: carer.role,
    })),
    services: raw.services.map((service) => ({
      id: service.id,
      title: service.title,
    })),
  };
}

export interface CreateAppointmentPayload {
  clientId: string;
  carerId?: string;
  serviceId?: string;
  date: string;
  time: string;
  durationMinutes: number;
  notes?: string;
  status?: AppointmentStatusCode;
}

export async function createAppointment(
  input: CreateAppointmentPayload,
): Promise<{ appointment: AdminAppointment; emailQueued: boolean }> {
  const raw = await apiRequest<{
    appointment: AppointmentDto;
    email_queued: boolean;
  }>("/admin/appointments", {
    method: "POST",
    body: JSON.stringify({
      client_id: input.clientId,
      carer_id: input.carerId || null,
      service_id: input.serviceId || null,
      date: input.date,
      time: input.time,
      duration_minutes: input.durationMinutes,
      notes: input.notes || null,
      status: input.status ?? "confirmed",
    }),
  });
  return {
    appointment: mapAppointment(raw.appointment),
    emailQueued: raw.email_queued,
  };
}

// ---------- Clients ----------

export interface ClientListResult {
  clients: AdminClient[];
  counts: { all: number; active: number; new: number; onHold: number };
}

export async function listClients(): Promise<ClientListResult> {
  const raw = await apiRequest<{
    clients: ClientDto[];
    counts: { all: number; active: number; new: number; on_hold: number };
  }>("/admin/clients");
  return {
    clients: raw.clients.map(mapClient),
    counts: {
      all: raw.counts.all,
      active: raw.counts.active,
      new: raw.counts.new,
      onHold: raw.counts.on_hold,
    },
  };
}

// ---------- Team (carers & support workers) ----------

interface AdminCarerDto {
  id: string;
  name: string;
  role: string;
  email: string | null;
  is_active: boolean;
  invitation_status: "pending" | "accepted" | "deactivated";
  invited_at: string | null;
  accepted_at: string | null;
  active_clients: number;
  upcoming_visits: number;
  created_at: string;
  updated_at: string;
}

function mapAdminCarer(raw: AdminCarerDto): AdminCarer {
  return {
    id: raw.id,
    name: raw.name,
    role: raw.role,
    email: raw.email,
    isActive: raw.is_active,
    invitationStatus: raw.invitation_status,
    invitedAt: raw.invited_at,
    acceptedAt: raw.accepted_at,
    activeClients: raw.active_clients,
    upcomingVisits: raw.upcoming_visits,
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
  };
}

export interface AdminCarersResult {
  carers: AdminCarer[];
}

export async function listAdminCarers(): Promise<AdminCarersResult> {
  const raw = await apiRequest<{ carers: AdminCarerDto[] }>("/admin/carers");
  return {
    carers: raw.carers.map(mapAdminCarer),
  };
}

export interface CarerPayload {
  name: string;
  role: string;
  email: string;
}

export async function createCarer(
  input: CarerPayload,
): Promise<{ carer: AdminCarer; emailQueued: boolean }> {
  const raw = await apiRequest<{
    carer: AdminCarerDto;
    email_queued: boolean;
  }>("/admin/carers", {
    method: "POST",
    body: JSON.stringify({
      name: input.name,
      role: input.role,
      email: input.email,
    }),
  });
  return { carer: mapAdminCarer(raw.carer), emailQueued: raw.email_queued };
}

export async function resendCarerInvite(
  id: string,
): Promise<{ carer: AdminCarer; emailQueued: boolean }> {
  const raw = await apiRequest<{
    carer: AdminCarerDto;
    email_queued: boolean;
  }>(`/admin/carers/${encodeURIComponent(id)}/invite`, {
    method: "POST",
  });
  return { carer: mapAdminCarer(raw.carer), emailQueued: raw.email_queued };
}

export interface UpdateCarerPayload {
  name?: string;
  role?: string;
  isActive?: boolean;
}

export async function updateCarer(
  id: string,
  input: UpdateCarerPayload,
): Promise<AdminCarer> {
  const raw = await apiRequest<{ carer: AdminCarerDto }>(
    `/admin/carers/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.role !== undefined ? { role: input.role } : {}),
        ...(input.isActive !== undefined
          ? { is_active: input.isActive }
          : {}),
      }),
    },
  );
  return mapAdminCarer(raw.carer);
}

export interface DeleteCarerResult {
  deleted: boolean;
  id: string;
  unassignedClients: number;
  unassignedAppointments: number;
}

export async function deleteCarer(id: string): Promise<DeleteCarerResult> {
  const raw = await apiRequest<{
    deleted: boolean;
    id: string;
    unassigned_clients: number;
    unassigned_appointments: number;
  }>(`/admin/carers/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  return {
    deleted: raw.deleted,
    id: raw.id,
    unassignedClients: raw.unassigned_clients,
    unassignedAppointments: raw.unassigned_appointments,
  };
}

// ---------- Services & content ----------

export interface AdminServicesResult {
  services: AdminService[];
  activeClientsTotal: number;
  scheduledVisitsTotal: number;
  scheduledMinutesTotal: number;
  totalServices: number;
  weekLabel: string;
}

export async function getAdminServices(): Promise<AdminServicesResult> {
  const raw = await apiRequest<{
    services: AdminServiceDto[];
    active_clients_total: number;
    scheduled_visits_total: number;
    scheduled_minutes_total: number;
    total_services: number;
    week_label: string;
  }>("/admin/services");
  return {
    services: raw.services.map(mapService),
    activeClientsTotal: raw.active_clients_total,
    scheduledVisitsTotal: raw.scheduled_visits_total,
    scheduledMinutesTotal: raw.scheduled_minutes_total,
    totalServices: raw.total_services,
    weekLabel: raw.week_label,
  };
}

export interface AdminContentResult {
  published: AdminPost[];
  drafts: DraftItem[];
  metrics: ContentMetrics;
}

export async function getContent(): Promise<AdminContentResult> {
  const raw = await apiRequest<{
    published: PostDto[];
    drafts: DraftDto[];
    metrics: {
      published_count: number;
      pipeline_count: number;
      published_words: number;
      avg_read_time: string;
    };
  }>("/admin/content");
  return {
    published: raw.published.map(mapPost),
    drafts: raw.drafts.map(mapDraft),
    metrics: {
      publishedCount: raw.metrics.published_count,
      pipelineCount: raw.metrics.pipeline_count,
      publishedWords: raw.metrics.published_words,
      avgReadTime: raw.metrics.avg_read_time,
    },
  };
}

// ---------- Messages ----------

export interface MessageListResult {
  messages: AdminMessage[];
  counts: MessageCounts;
}

interface ContactMessageDto {
  id: string;
  kind: string;
  name: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  message: string;
  created_at: string;
  created_label: string;
  handled: boolean;
  handled_at: string | null;
  handled_label: string | null;
  handled_by_name: string | null;
}

function mapMessageKind(kind: string): MessageKind {
  return kind === "subscribe" ? "subscribe" : "contact";
}

function mapMessage(raw: ContactMessageDto): AdminMessage {
  return {
    id: raw.id,
    kind: mapMessageKind(raw.kind),
    name: raw.name,
    firstName: raw.first_name,
    lastName: raw.last_name,
    email: raw.email,
    phone: raw.phone,
    message: raw.message,
    created: raw.created_label,
    handled: raw.handled,
    handledLabel: raw.handled_label,
    handledByName: raw.handled_by_name,
  };
}

function mapMessageCounts(raw: {
  all: number;
  unhandled: number;
  handled: number;
}): MessageCounts {
  return {
    all: raw.all,
    unhandled: raw.unhandled,
    handled: raw.handled,
  };
}

export interface ListMessagesFilter {
  handled?: "all" | "unhandled" | "handled";
  q?: string;
}

export async function listMessages(
  filter: ListMessagesFilter = {},
): Promise<MessageListResult> {
  const params = new URLSearchParams();
  if (filter.handled && filter.handled !== "all") {
    params.set("handled", filter.handled);
  }
  if (filter.q && filter.q.trim()) {
    params.set("q", filter.q.trim());
  }
  const suffix = params.toString() ? `?${params.toString()}` : "";
  const raw = await apiRequest<{
    messages: ContactMessageDto[];
    counts: { all: number; unhandled: number; handled: number };
  }>(`/admin/messages${suffix}`);
  return {
    messages: raw.messages.map(mapMessage),
    counts: mapMessageCounts(raw.counts),
  };
}

export async function markMessageHandled(
  id: string,
  handled: boolean,
): Promise<{ message: AdminMessage; counts: MessageCounts }> {
  const raw = await apiRequest<{
    message: ContactMessageDto;
    counts: { all: number; unhandled: number; handled: number };
  }>(`/admin/messages/${encodeURIComponent(id)}/handled`, {
    method: "PATCH",
    body: JSON.stringify({ handled }),
  });
  return {
    message: mapMessage(raw.message),
    counts: mapMessageCounts(raw.counts),
  };
}

// ---------- Notifications ----------

export interface NotificationListResult {
  notifications: AdminNotification[];
  unreadCount: number;
}

export async function listNotifications(): Promise<NotificationListResult> {
  const raw = await apiRequest<{
    notifications: NotificationDto[];
    unread_count: number;
  }>("/admin/notifications");
  return {
    notifications: raw.notifications.map(mapNotification),
    unreadCount: raw.unread_count,
  };
}

export async function markNotificationRead(id: string): Promise<void> {
  await apiRequest<{ ok: boolean }>(
    `/admin/notifications/${encodeURIComponent(id)}/read`,
    { method: "POST" },
  );
}

export async function markAllNotificationsRead(): Promise<void> {
  await apiRequest<{ ok: boolean }>("/admin/notifications/read-all", {
    method: "POST",
  });
}

// ---------- Public forms ----------

export interface PublicReferralPayload {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  relationship?: string;
  overview?: string;
  service?: string;
  source?: "public_referral" | "appointment_request";
}

export interface PublicReferralResult {
  id: string;
  reference: string;
  status: string;
  emailQueued: boolean;
  message: string;
}

export async function submitPublicReferral(
  input: PublicReferralPayload,
): Promise<PublicReferralResult> {
  const raw = await apiRequest<{
    id: string;
    reference: string;
    status: string;
    email_queued: boolean;
    message: string;
  }>("/public/referrals", {
    method: "POST",
    body: JSON.stringify({
      first_name: input.firstName,
      last_name: input.lastName,
      email: input.email,
      phone: input.phone,
      relationship: input.relationship ?? null,
      overview: input.overview ?? null,
      service: input.service ?? null,
      source: input.source ?? "public_referral",
    }),
  });
  return {
    id: raw.id,
    reference: raw.reference,
    status: raw.status,
    emailQueued: raw.email_queued,
    message: raw.message,
  };
}

export interface PublicAppointmentPayload {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  service: string;
  date: string;
  time: string;
  durationMinutes: number;
  notes?: string;
}

export interface PublicAppointmentResult {
  id: string;
  status: string;
  statusLabel: string;
  emailQueued: boolean;
  dateLabel: string;
  timeLabel: string;
  durationLabel: string;
  message: string;
}

export async function submitPublicAppointment(
  input: PublicAppointmentPayload,
): Promise<PublicAppointmentResult> {
  const raw = await apiRequest<{
    id: string;
    status: string;
    status_label: string;
    email_queued: boolean;
    date_label: string;
    time_label: string;
    duration_label: string;
    message: string;
  }>("/public/appointments", {
    method: "POST",
    body: JSON.stringify({
      first_name: input.firstName,
      last_name: input.lastName,
      email: input.email,
      phone: input.phone,
      service: input.service,
      date: input.date,
      time: input.time,
      duration_minutes: input.durationMinutes,
      notes: input.notes?.trim() || null,
    }),
  });
  return {
    id: raw.id,
    status: raw.status,
    statusLabel: raw.status_label,
    emailQueued: raw.email_queued,
    dateLabel: raw.date_label,
    timeLabel: raw.time_label,
    durationLabel: raw.duration_label,
    message: raw.message,
  };
}

export interface PublicContactPayload {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  message: string;
}

export interface PublicContactResult {
  id: string;
  emailQueued: boolean;
  message: string;
}

export async function submitPublicContact(
  input: PublicContactPayload,
): Promise<PublicContactResult> {
  const raw = await apiRequest<{
    id: string;
    email_queued: boolean;
    message: string;
  }>("/public/contact", {
    method: "POST",
    body: JSON.stringify({
      first_name: input.firstName,
      last_name: input.lastName,
      email: input.email,
      phone: input.phone ?? null,
      message: input.message,
    }),
  });
  return {
    id: raw.id,
    emailQueued: raw.email_queued,
    message: raw.message,
  };
}

export async function subscribeNewsletter(
  email: string,
): Promise<PublicContactResult> {
  const raw = await apiRequest<{
    id: string;
    email_queued: boolean;
    message: string;
  }>("/public/subscribe", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
  return {
    id: raw.id,
    emailQueued: raw.email_queued,
    message: raw.message,
  };
}
