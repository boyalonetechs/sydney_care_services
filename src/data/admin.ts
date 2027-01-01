export type AdminView =
  | "overview"
  | "referrals"
  | "appointments"
  | "clients"
  | "messages"
  | "team"
  | "services"
  | "content";

export const VIEW_LABELS: Record<AdminView, string> = {
  overview: "Overview",
  referrals: "Referrals",
  appointments: "Appointments",
  clients: "Clients",
  messages: "Messages",
  team: "Team",
  services: "Services",
  content: "Content",
};

export type ReferralStatusCode = "new" | "in_review" | "scheduled" | "active";
export type ReferralStatus = "New" | "In review" | "Scheduled" | "Active";

export interface AdminReferral {
  id: string;
  ref: string;
  client: string;
  phone: string;
  contactEmail: string | null;
  suburb: string;
  service: string;
  referrer: string;
  received: string;
  status: ReferralStatus;
  statusCode: ReferralStatusCode;
  note: string;
}

export type AppointmentStatusCode =
  | "confirmed"
  | "pending"
  | "completed"
  | "cancelled";
export type AppointmentStatus =
  | "Confirmed"
  | "Pending"
  | "Completed"
  | "Cancelled";

export interface AdminPendingChangeRequest {
  id: string;
  kind: string;
  kindLabel: string;
  preferredDateLabel: string | null;
  preferredTimeLabel: string | null;
  note: string;
  createdLabel: string;
}

export interface AdminAppointment {
  id: string;
  isoDate: string;
  startsAt: string;
  day: string;
  dateLabel: string;
  time: string;
  duration: string;
  durationMinutes: number;
  client: string;
  clientEmail: string | null;
  clientPhone: string | null;
  suburb: string;
  service: string;
  carerId: string | null;
  carer: string;
  status: AppointmentStatus;
  statusCode: AppointmentStatusCode;
  rejectionReason: string | null;
  teamRejectionReason: string | null;
  notes: string | null;
  source: "admin" | "public" | "portal";
  pendingChangeRequest: AdminPendingChangeRequest | null;
}

export interface AppointmentDay {
  day: string;
  label: string;
  date: string;
  isoDate: string;
}

export type ClientStatusCode = "active" | "new" | "on_hold";
export type ClientStatus = "Active" | "On hold" | "New";

export interface AdminClient {
  id: string;
  name: string;
  age: number;
  suburb: string;
  service: string;
  carer: string;
  nextVisit: string;
  status: ClientStatus;
  statusCode: ClientStatusCode;
  joined: string;
}

export type InvitationStatus = "pending" | "accepted" | "deactivated";

export interface AdminCarer {
  id: string;
  name: string;
  role: string;
  email: string | null;
  isActive: boolean;
  invitationStatus: InvitationStatus;
  invitedAt: string | null;
  acceptedAt: string | null;
  activeClients: number;
  upcomingVisits: number;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceStats {
  activeClients: number;
  scheduledVisits: number;
  scheduledMinutes: number;
  confirmedVisits: number;
  completedVisits: number;
  pendingVisits: number;
}

export interface AdminService {
  id: string;
  slug: string;
  number: string;
  category: string;
  title: string;
  description: string;
  icon: string;
  image: string;
  imageAlt: string;
  about: string;
  helpMaxWidth: number;
  helpItems: string[];
  updatedAt: string;
  stats: ServiceStats;
}

export type MessageKind = "contact" | "subscribe";

export interface AdminMessage {
  id: string;
  kind: MessageKind;
  name: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  message: string;
  created: string;
  handled: boolean;
  handledLabel: string | null;
  handledByName: string | null;
}

export interface MessageCounts {
  all: number;
  unhandled: number;
  handled: number;
}

export type DraftStatus = "Draft" | "In review" | "Scheduled";

export interface DraftItem {
  id: string;
  title: string;
  category: string;
  status: DraftStatus;
  owner: string;
  due: string;
}

export interface AdminPost {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  category: string;
  date: string;
  image: string;
  alt: string;
  author: {
    name: string;
    avatar: string;
  };
  articleDate: string;
  status: string;
}

export interface ContentMetrics {
  publishedCount: number;
  pipelineCount: number;
  publishedWords: number;
  avgReadTime: string;
}

export interface AdminNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  time: string;
  isRead: boolean;
  relatedType: string | null;
  relatedId: string | null;
}
