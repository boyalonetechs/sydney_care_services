export type AdminView =
  | "overview"
  | "referrals"
  | "appointments"
  | "clients"
  | "services"
  | "content";

export const VIEW_LABELS: Record<AdminView, string> = {
  overview: "Overview",
  referrals: "Referrals",
  appointments: "Appointments",
  clients: "Clients",
  services: "Services",
  content: "Content",
};

export type ReferralStatus = "New" | "In review" | "Scheduled" | "Active";

export interface AdminReferral {
  ref: string;
  client: string;
  phone: string;
  suburb: string;
  service: string;
  referrer: string;
  received: string;
  status: ReferralStatus;
  note: string;
}

export type AppointmentStatus = "Confirmed" | "Pending" | "Completed";

export interface AdminAppointment {
  id: string;
  day: "Mon" | "Tue" | "Wed" | "Thu" | "Fri";
  dateLabel: string;
  time: string;
  duration: string;
  client: string;
  suburb: string;
  service: string;
  carer: string;
  status: AppointmentStatus;
}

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
  joined: string;
}

export interface ServiceStat {
  slug: string;
  category: string;
  activeClients: number;
  weeklyHours: number;
  capacity: number;
  trend: string;
}

export interface DraftItem {
  title: string;
  category: string;
  status: "Draft" | "In review" | "Scheduled";
  owner: string;
  due: string;
}

export interface AdminNotification {
  id: string;
  title: string;
  body: string;
  time: string;
}

export const REFERRALS: AdminReferral[] = [
  {
    ref: "REF-2041",
    client: "Margaret Whitfield",
    phone: "+61 412 555 018",
    suburb: "Randwick",
    service: "Personal Care Assistance",
    referrer: "Dr. Helen Park — Prince of Wales",
    received: "Today, 9:12 am",
    status: "New",
    note: "Requires morning personal care support and gentle mobility assistance around the home. Client prefers a female carer and has a current care plan from her GP.",
  },
  {
    ref: "REF-2040",
    client: "Arthur Delaney",
    phone: "+61 438 555 204",
    suburb: "Marrickville",
    service: "Domestic Assistance",
    referrer: "Family — son, Michael Delaney",
    received: "Today, 8:40 am",
    status: "New",
    note: "Family is requesting fortnightly domestic assistance including laundry and light cleaning. Arthur lives independently and would like consistent support on Friday mornings.",
  },
  {
    ref: "REF-2039",
    client: "Rosa Napolitano",
    phone: "+61 401 555 672",
    suburb: "Leichhardt",
    service: "Social Support",
    referrer: "Self-referral",
    received: "Yesterday, 4:05 pm",
    status: "New",
    note: "Looking for companionship and accompanied outings twice a week. Rosa enjoys cooking, local markets and attends a weekly community group in Haberfield.",
  },
  {
    ref: "REF-2038",
    client: "Walter Nguyen",
    phone: "+61 419 555 330",
    suburb: "Hurstville",
    service: "Community Participation",
    referrer: "My Aged Care portal",
    received: "Yesterday, 1:22 pm",
    status: "In review",
    note: "Seeking support to attend community activities and appointments. A home assessment has been proposed for early next week to confirm transport needs.",
  },
  {
    ref: "REF-2037",
    client: "Evelyn Fitzgerald",
    phone: "+61 427 555 846",
    suburb: "Coogee",
    service: "Respite Care",
    referrer: "Carer — daughter, Claire",
    received: "27 Dec, 11:30 am",
    status: "In review",
    note: "Daughter provides full-time care and has asked about short-term respite one day per week. Flexible start date and a preference for Wednesday or Thursday.",
  },
  {
    ref: "REF-2036",
    client: "Stan Kowalski",
    phone: "+61 433 555 119",
    suburb: "Kensington",
    service: "Meal Preparation",
    referrer: "GP — Dr. Marcus Lee",
    received: "27 Dec, 9:50 am",
    status: "Scheduled",
    note: "Low-sodium, diabetic-friendly meal preparation twice weekly. Initial visit booked with Liam Walsh to discuss dietary preferences and safe food storage.",
  },
  {
    ref: "REF-2035",
    client: "Lorna Adeyemi",
    phone: "+61 448 555 902",
    suburb: "Botany",
    service: "Personal Care Assistance",
    referrer: "My Aged Care portal",
    received: "24 Dec, 2:15 pm",
    status: "Scheduled",
    note: "Morning showering and dressing support requested three days per week. Care plan has been approved and the first visit is confirmed with Aisha Rahman.",
  },
  {
    ref: "REF-2034",
    client: "Desmond O'Connell",
    phone: "+61 405 555 477",
    suburb: "Kingsford",
    service: "Domestic Assistance",
    referrer: "Family — niece, Sarah",
    received: "23 Dec, 10:05 am",
    status: "Scheduled",
    note: "Weekly laundry, vacuuming and kitchen support. Desmond is hard of hearing, so please confirm visits by SMS as well as phone.",
  },
  {
    ref: "REF-2033",
    client: "Priya Raman",
    phone: "+61 416 555 285",
    suburb: "Mascot",
    service: "Community Participation",
    referrer: "Self-referral",
    received: "22 Dec, 3:40 pm",
    status: "Active",
    note: "Supports community garden visits and a weekly library group. Client is independent with personal care and only requires transport and accompaniment.",
  },
  {
    ref: "REF-2032",
    client: "Gordon Blackwood",
    phone: "+61 422 555 763",
    suburb: "Paddington",
    service: "Social Support",
    referrer: "GP — Dr. Amelia Ross",
    received: "20 Dec, 12:10 pm",
    status: "Active",
    note: "Weekly companionship visits and a fortnightly coffee outing. Gordon enjoys crossword puzzles, cricket and talking about his time as a teacher.",
  },
  {
    ref: "REF-2031",
    client: "Nancy Zhao",
    phone: "+61 435 555 608",
    suburb: "Rosebery",
    service: "Meal Preparation",
    referrer: "Family — son, David",
    received: "19 Dec, 9:25 am",
    status: "Active",
    note: "Culturally familiar meals prepared weekly. Family is temporarily pausing visits while Nancy recovers from a hospital stay; resume date to be confirmed.",
  },
  {
    ref: "REF-2030",
    client: "Keith Morrison",
    phone: "+61 414 555 951",
    suburb: "Alexandria",
    service: "Respite Care",
    referrer: "My Aged Care portal",
    received: "18 Dec, 4:45 pm",
    status: "Active",
    note: "Ongoing Thursday respite visits so his wife can attend her own appointments. Care notes are reviewed monthly with the family.",
  },
];

export const APPOINTMENTS: AdminAppointment[] = [
  {
    id: "apt-01",
    day: "Mon",
    dateLabel: "Mon 28 Dec",
    time: "8:30 am",
    duration: "1.5 hr",
    client: "Margaret Whitfield",
    suburb: "Randwick",
    service: "Personal Care Assistance",
    carer: "Ngozi Eze",
    status: "Confirmed",
  },
  {
    id: "apt-02",
    day: "Mon",
    dateLabel: "Mon 28 Dec",
    time: "10:15 am",
    duration: "1 hr",
    client: "Arthur Delaney",
    suburb: "Marrickville",
    service: "Domestic Assistance",
    carer: "Liam Walsh",
    status: "Confirmed",
  },
  {
    id: "apt-03",
    day: "Mon",
    dateLabel: "Mon 28 Dec",
    time: "12:30 pm",
    duration: "2 hr",
    client: "Rosa Napolitano",
    suburb: "Leichhardt",
    service: "Social Support",
    carer: "Sofia Marino",
    status: "Pending",
  },
  {
    id: "apt-04",
    day: "Mon",
    dateLabel: "Mon 28 Dec",
    time: "2:00 pm",
    duration: "1 hr",
    client: "Walter Nguyen",
    suburb: "Hurstville",
    service: "Community Participation",
    carer: "Ngozi Eze",
    status: "Confirmed",
  },
  {
    id: "apt-05",
    day: "Mon",
    dateLabel: "Mon 28 Dec",
    time: "3:30 pm",
    duration: "1 hr",
    client: "Evelyn Fitzgerald",
    suburb: "Coogee",
    service: "Respite Care",
    carer: "Aisha Rahman",
    status: "Confirmed",
  },
  {
    id: "apt-06",
    day: "Tue",
    dateLabel: "Tue 29 Dec",
    time: "9:00 am",
    duration: "1 hr",
    client: "Stan Kowalski",
    suburb: "Kensington",
    service: "Meal Preparation",
    carer: "Liam Walsh",
    status: "Confirmed",
  },
  {
    id: "apt-07",
    day: "Tue",
    dateLabel: "Tue 29 Dec",
    time: "11:00 am",
    duration: "1.5 hr",
    client: "Lorna Adeyemi",
    suburb: "Botany",
    service: "Personal Care Assistance",
    carer: "Aisha Rahman",
    status: "Confirmed",
  },
  {
    id: "apt-08",
    day: "Tue",
    dateLabel: "Tue 29 Dec",
    time: "1:30 pm",
    duration: "1 hr",
    client: "Desmond O'Connell",
    suburb: "Kingsford",
    service: "Domestic Assistance",
    carer: "Sofia Marino",
    status: "Pending",
  },
  {
    id: "apt-09",
    day: "Wed",
    dateLabel: "Wed 30 Dec",
    time: "8:45 am",
    duration: "1 hr",
    client: "Priya Raman",
    suburb: "Mascot",
    service: "Community Participation",
    carer: "Ngozi Eze",
    status: "Confirmed",
  },
  {
    id: "apt-10",
    day: "Wed",
    dateLabel: "Wed 30 Dec",
    time: "10:30 am",
    duration: "2 hr",
    client: "Gordon Blackwood",
    suburb: "Paddington",
    service: "Social Support",
    carer: "Sofia Marino",
    status: "Confirmed",
  },
  {
    id: "apt-11",
    day: "Wed",
    dateLabel: "Wed 30 Dec",
    time: "2:15 pm",
    duration: "1 hr",
    client: "Nancy Zhao",
    suburb: "Rosebery",
    service: "Meal Preparation",
    carer: "Liam Walsh",
    status: "Confirmed",
  },
  {
    id: "apt-12",
    day: "Thu",
    dateLabel: "Thu 31 Dec",
    time: "9:30 am",
    duration: "1 hr",
    client: "Keith Morrison",
    suburb: "Alexandria",
    service: "Respite Care",
    carer: "Aisha Rahman",
    status: "Confirmed",
  },
  {
    id: "apt-13",
    day: "Thu",
    dateLabel: "Thu 31 Dec",
    time: "12:00 pm",
    duration: "1 hr",
    client: "Margaret Whitfield",
    suburb: "Randwick",
    service: "Personal Care Assistance",
    carer: "Ngozi Eze",
    status: "Pending",
  },
  {
    id: "apt-14",
    day: "Fri",
    dateLabel: "Fri 1 Jan",
    time: "9:00 am",
    duration: "1 hr",
    client: "Arthur Delaney",
    suburb: "Marrickville",
    service: "Domestic Assistance",
    carer: "Liam Walsh",
    status: "Confirmed",
  },
  {
    id: "apt-15",
    day: "Fri",
    dateLabel: "Fri 1 Jan",
    time: "11:30 am",
    duration: "2 hr",
    client: "Rosa Napolitano",
    suburb: "Leichhardt",
    service: "Social Support",
    carer: "Sofia Marino",
    status: "Confirmed",
  },
];

export const APPOINTMENT_DAYS: {
  day: AdminAppointment["day"];
  label: string;
  date: string;
}[] = [
  { day: "Mon", label: "Monday", date: "28 Dec" },
  { day: "Tue", label: "Tuesday", date: "29 Dec" },
  { day: "Wed", label: "Wednesday", date: "30 Dec" },
  { day: "Thu", label: "Thursday", date: "31 Dec" },
  { day: "Fri", label: "Friday", date: "1 Jan" },
];

export const CLIENTS: AdminClient[] = [
  {
    id: "client-01",
    name: "Margaret Whitfield",
    age: 78,
    suburb: "Randwick",
    service: "Personal Care Assistance",
    carer: "Ngozi Eze",
    nextVisit: "Today, 8:30 am",
    status: "Active",
    joined: "Joined Oct 2026",
  },
  {
    id: "client-02",
    name: "Arthur Delaney",
    age: 74,
    suburb: "Marrickville",
    service: "Domestic Assistance",
    carer: "Liam Walsh",
    nextVisit: "Today, 10:15 am",
    status: "Active",
    joined: "Joined Nov 2026",
  },
  {
    id: "client-03",
    name: "Rosa Napolitano",
    age: 82,
    suburb: "Leichhardt",
    service: "Social Support",
    carer: "Sofia Marino",
    nextVisit: "Today, 12:30 pm",
    status: "Active",
    joined: "Joined Sep 2026",
  },
  {
    id: "client-04",
    name: "Walter Nguyen",
    age: 69,
    suburb: "Hurstville",
    service: "Community Participation",
    carer: "Ngozi Eze",
    nextVisit: "Today, 2:00 pm",
    status: "Active",
    joined: "Joined Aug 2026",
  },
  {
    id: "client-05",
    name: "Evelyn Fitzgerald",
    age: 85,
    suburb: "Coogee",
    service: "Respite Care",
    carer: "Aisha Rahman",
    nextVisit: "Today, 3:30 pm",
    status: "Active",
    joined: "Joined Jun 2026",
  },
  {
    id: "client-06",
    name: "Stan Kowalski",
    age: 71,
    suburb: "Kensington",
    service: "Meal Preparation",
    carer: "Liam Walsh",
    nextVisit: "Tue 29, 9:00 am",
    status: "New",
    joined: "Joined 22 Dec 2026",
  },
  {
    id: "client-07",
    name: "Lorna Adeyemi",
    age: 80,
    suburb: "Botany",
    service: "Personal Care Assistance",
    carer: "Aisha Rahman",
    nextVisit: "Tue 29, 11:00 am",
    status: "New",
    joined: "Joined 24 Dec 2026",
  },
  {
    id: "client-08",
    name: "Desmond O'Connell",
    age: 76,
    suburb: "Kingsford",
    service: "Domestic Assistance",
    carer: "Sofia Marino",
    nextVisit: "Tue 29, 1:30 pm",
    status: "Active",
    joined: "Joined Jul 2026",
  },
  {
    id: "client-09",
    name: "Nancy Zhao",
    age: 68,
    suburb: "Rosebery",
    service: "Meal Preparation",
    carer: "Liam Walsh",
    nextVisit: "Review 6 Jan",
    status: "On hold",
    joined: "Joined Apr 2026",
  },
];

export const SERVICE_STATS: Record<string, ServiceStat> = {
  "personal-care": {
    slug: "personal-care",
    category: "Personal Care",
    activeClients: 46,
    weeklyHours: 148,
    capacity: 92,
    trend: "+8%",
  },
  "domestic-assistance": {
    slug: "domestic-assistance",
    category: "Domestic Assistance",
    activeClients: 32,
    weeklyHours: 96,
    capacity: 78,
    trend: "+4%",
  },
  "community-participation": {
    slug: "community-participation",
    category: "Community Participation",
    activeClients: 21,
    weeklyHours: 72,
    capacity: 64,
    trend: "+11%",
  },
  "social-support": {
    slug: "social-support",
    category: "Social Support",
    activeClients: 16,
    weeklyHours: 48,
    capacity: 58,
    trend: "+3%",
  },
  "respite-care": {
    slug: "respite-care",
    category: "Respite Care",
    activeClients: 8,
    weeklyHours: 30,
    capacity: 46,
    trend: "-2%",
  },
  "meal-preparation": {
    slug: "meal-preparation",
    category: "Meal Preparation",
    activeClients: 5,
    weeklyHours: 18,
    capacity: 41,
    trend: "+6%",
  },
};

export const WEEKLY_HOURS = [
  { day: "Mon", planned: 74, delivered: 72 },
  { day: "Tue", planned: 72, delivered: 68 },
  { day: "Wed", planned: 66, delivered: 64 },
  { day: "Thu", planned: 64, delivered: 62 },
  { day: "Fri", planned: 62, delivered: 60 },
  { day: "Sat", planned: 48, delivered: 46 },
  { day: "Sun", planned: 42, delivered: 40 },
];

export const CARE_HOURS_TREND = [36, 44, 41, 52, 48, 58, 62];

export const DRAFTS: DraftItem[] = [
  {
    title: "Preparing for a home care assessment",
    category: "Health & Wellness",
    status: "In review",
    owner: "Amara Okafor",
    due: "6 Jan",
  },
  {
    title: "Supporting a parent through respite care",
    category: "Respite",
    status: "Scheduled",
    owner: "Amara Okafor",
    due: "2 Jan",
  },
  {
    title: "Five questions to ask before choosing a provider",
    category: "Caregiver",
    status: "Draft",
    owner: "Stephen Onyekwere",
    due: "12 Jan",
  },
];

export const NOTIFICATIONS: AdminNotification[] = [
  {
    id: "notif-1",
    title: "New referral received",
    body: "Margaret Whitfield · Personal Care Assistance",
    time: "10 min ago",
  },
  {
    id: "notif-2",
    title: "Visit needs confirmation",
    body: "Rosa Napolitano · 12:30 pm today",
    time: "1 hr ago",
  },
  {
    id: "notif-3",
    title: "Care plan review due",
    body: "Nancy Zhao · review scheduled 6 Jan",
    time: "3 hrs ago",
  },
];

export const TEAM_ON_SHIFT = [
  { name: "Ngozi Eze", role: "Registered Carer" },
  { name: "Liam Walsh", role: "Support Worker" },
  { name: "Sofia Marino", role: "Support Worker" },
  { name: "Aisha Rahman", role: "Respite Carer" },
];
