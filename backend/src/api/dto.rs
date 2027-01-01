use crate::application::appointments::{AppointmentDay, AppointmentOptions, AppointmentRecord};
use crate::application::auth::StaffUser;
use crate::application::carers::CarerDetailRecord;
use crate::application::catalog::{CarerRecord, PostRecord, ServiceRecord, ServiceStats};
use crate::application::clients::{ClientCounts, ClientRecord};
use crate::application::content::ContentMetrics;
use crate::application::dashboard::{DashboardData, WeeklyHours};
use crate::application::messages::{ContactMessageRecord, MessageCounts};
use crate::application::notifications::NotificationRecord;
use crate::application::portal::{
    ClientAccount, ContactRecord, PortalAppointmentRecord, PortalChangeRequestRecord,
};
use crate::application::referrals::{
    ReferralCounts, ReferralEventRecord, ReferralMessageRecord, ReferralRecord,
};
use crate::application::team::{TeamAppointmentRecord, TeamMember};
use crate::domain::{
    age_from_dob, format_date_label, format_day_code, format_duration_label,
    format_long_date_label, format_received_label, format_relative_time, format_time_label,
    AppointmentStatus, ClientStatus, PostStatus, ReferralStatus,
};
use crate::error::AppError;
use chrono::{DateTime, Datelike, Duration, NaiveDate, Utc};
use chrono_tz::Tz;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use uuid::Uuid;

// ---------- Requests ----------

#[derive(Debug, Deserialize)]
pub struct LoginRequest {
    pub email: String,
    pub password: String,
}

#[derive(Debug, Deserialize)]
pub struct PublicReferralRequest {
    #[serde(default)]
    pub first_name: String,
    #[serde(default)]
    pub last_name: String,
    #[serde(default)]
    pub email: String,
    #[serde(default)]
    pub relationship: Option<String>,
    #[serde(default)]
    pub phone: String,
    #[serde(default)]
    pub overview: Option<String>,
    #[serde(default)]
    pub service: Option<String>,
    #[serde(default)]
    pub source: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct PublicAppointmentRequest {
    #[serde(default)]
    pub first_name: String,
    #[serde(default)]
    pub last_name: String,
    #[serde(default)]
    pub email: String,
    #[serde(default)]
    pub phone: String,
    #[serde(default)]
    pub service: String,
    #[serde(default)]
    pub date: String,
    #[serde(default)]
    pub time: String,
    #[serde(default)]
    pub duration_minutes: Option<i32>,
    #[serde(default)]
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct PublicContactRequest {
    #[serde(default)]
    pub first_name: String,
    #[serde(default)]
    pub last_name: String,
    #[serde(default)]
    pub email: String,
    #[serde(default)]
    pub phone: Option<String>,
    #[serde(default)]
    pub message: String,
}

#[derive(Debug, Deserialize)]
pub struct SubscribeRequest {
    #[serde(default)]
    pub email: String,
}

#[derive(Debug, Deserialize)]
pub struct CreateReferralRequest {
    #[serde(default)]
    pub client_name: String,
    #[serde(default)]
    pub phone: String,
    #[serde(default)]
    pub contact_email: Option<String>,
    #[serde(default)]
    pub suburb: Option<String>,
    #[serde(default)]
    pub service: Option<String>,
    #[serde(default)]
    pub referrer: Option<String>,
    #[serde(default)]
    pub note: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateStatusRequest {
    #[serde(default)]
    pub status: String,
    #[serde(default)]
    pub carer_id: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct RejectAppointmentRequest {
    #[serde(default)]
    pub reason: String,
}

#[derive(Debug, Deserialize)]
pub struct CreateMessageRequest {
    #[serde(default)]
    pub body: String,
}

#[derive(Debug, Deserialize)]
pub struct ReferralListQuery {
    pub status: Option<String>,
    pub q: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct AppointmentListQuery {
    pub from: Option<String>,
    pub to: Option<String>,
    pub status: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CreateAppointmentRequest {
    #[serde(default)]
    pub client_id: String,
    #[serde(default)]
    pub carer_id: Option<String>,
    #[serde(default)]
    pub service_id: Option<String>,
    #[serde(default)]
    pub date: String,
    #[serde(default)]
    pub time: String,
    #[serde(default)]
    pub duration_minutes: Option<i32>,
    #[serde(default)]
    pub notes: Option<String>,
    #[serde(default)]
    pub status: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CreateCarerRequest {
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub role: String,
    #[serde(default)]
    pub email: String,
}

#[derive(Debug, Deserialize)]
pub struct UpdateCarerRequest {
    #[serde(default)]
    pub name: Option<String>,
    #[serde(default)]
    pub role: Option<String>,
    #[serde(default)]
    pub is_active: Option<bool>,
}

#[derive(Debug, Deserialize)]
pub struct ClientListQuery {
    pub status: Option<String>,
    pub q: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct MessageListQuery {
    pub handled: Option<String>,
    pub q: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateMessageRequest {
    #[serde(default)]
    pub handled: bool,
}

// ---------- Auth ----------

#[derive(Debug, Clone, Serialize)]
pub struct AuthUserDto {
    pub id: Uuid,
    pub name: String,
    pub email: String,
    pub role: String,
    pub role_label: String,
    pub avatar_url: Option<String>,
}

pub fn auth_user_dto(user: StaffUser) -> AuthUserDto {
    let role_label = match user.role.as_str() {
        "admin" => "Administrator",
        "coordinator" => "Care Coordinator",
        _ => "Staff",
    };
    AuthUserDto {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        role_label: role_label.to_string(),
        avatar_url: user
            .has_avatar
            .then(|| "/api/v1/auth/avatar".to_string()),
    }
}

#[derive(Debug, Serialize)]
pub struct AuthResponse {
    pub user: AuthUserDto,
}

#[derive(Debug, Serialize)]
pub struct OkResponse {
    pub ok: bool,
}

// ---------- Public / catalog ----------

#[derive(Debug, Clone, Serialize)]
pub struct ServiceDto {
    pub id: Uuid,
    pub slug: String,
    pub number: String,
    pub category: String,
    pub title: String,
    pub description: String,
    pub icon: String,
    pub image: String,
    pub image_alt: String,
    pub about: String,
    pub help_max_width: i32,
    pub help_items: Vec<String>,
    pub updated_at: DateTime<Utc>,
}

pub fn service_dto(service: ServiceRecord) -> ServiceDto {
    ServiceDto {
        id: service.id,
        slug: service.slug,
        number: service.number,
        category: service.category,
        title: service.title,
        description: service.description,
        icon: service.icon,
        image: service.image,
        image_alt: service.image_alt,
        about: service.about,
        help_max_width: service.help_max_width,
        help_items: service.help_items,
        updated_at: service.updated_at,
    }
}

#[derive(Debug, Serialize)]
pub struct ServicesResponse {
    pub services: Vec<ServiceDto>,
}

#[derive(Debug, Serialize)]
pub struct ServiceResponse {
    pub service: ServiceDto,
}

#[derive(Debug, Serialize)]
pub struct PublicReferralResponse {
    pub id: Uuid,
    pub reference: String,
    pub status: String,
    pub email_queued: bool,
    pub message: String,
}

#[derive(Debug, Serialize)]
pub struct PublicAppointmentResponse {
    pub id: Uuid,
    pub status: String,
    pub status_label: String,
    pub email_queued: bool,
    pub date_label: String,
    pub time_label: String,
    pub duration_label: String,
    pub message: String,
}

#[derive(Debug, Serialize)]
pub struct PublicContactResponse {
    pub id: Uuid,
    pub email_queued: bool,
    pub message: String,
}

pub fn post_dto(post: PostRecord) -> PostDto {
    let date = post
        .published_date
        .map(|date| date.format("%-d %b %Y").to_string())
        .unwrap_or_default();
    let article_date = post
        .article_date
        .map(|date| date.format("%-d %b %Y").to_string())
        .unwrap_or_default();
    PostDto {
        id: post.id,
        slug: post.slug,
        title: post.title,
        subtitle: post.subtitle,
        category: post.category,
        date,
        image: post.image,
        alt: post.alt,
        author_name: post.author_name,
        author_avatar: post.author_avatar,
        article_date,
        content: post.content,
        status: post.status,
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct PostDto {
    pub id: Uuid,
    pub slug: String,
    pub title: String,
    pub subtitle: String,
    pub category: String,
    pub date: String,
    pub image: String,
    pub alt: String,
    pub author_name: String,
    pub author_avatar: String,
    pub article_date: String,
    pub content: Value,
    pub status: String,
}

#[derive(Debug, Serialize)]
pub struct PostsResponse {
    pub posts: Vec<PostDto>,
}

#[derive(Debug, Serialize)]
pub struct PostResponse {
    pub post: PostDto,
}

// ---------- Referrals ----------

#[derive(Debug, Clone, Serialize)]
pub struct ReferralDto {
    pub id: Uuid,
    #[serde(rename = "ref")]
    pub reference: String,
    pub client_name: String,
    pub phone: String,
    pub contact_email: Option<String>,
    pub suburb: String,
    pub service_id: Option<Uuid>,
    pub service: String,
    pub service_slug: Option<String>,
    pub referrer: String,
    pub received_at: DateTime<Utc>,
    pub received_label: String,
    pub status: String,
    pub status_label: String,
    pub note: String,
    pub created_at: DateTime<Utc>,
}

pub fn referral_dto(record: ReferralRecord, tz: Tz, now: DateTime<Utc>) -> ReferralDto {
    let status_label = ReferralStatus::from_db(&record.status)
        .map(|status| status.label().to_string())
        .unwrap_or_else(|| record.status.clone());
    ReferralDto {
        id: record.id,
        reference: record.reference,
        client_name: record.client_name,
        phone: record.phone,
        contact_email: record.contact_email,
        suburb: record.suburb,
        service_id: record.service_id,
        service: record
            .service
            .unwrap_or_else(|| "General enquiry".to_string()),
        service_slug: record.service_slug,
        referrer: record.referrer,
        received_at: record.received_at,
        received_label: format_received_label(record.received_at, now, tz),
        status: record.status,
        status_label,
        note: record.note,
        created_at: record.created_at,
    }
}

#[derive(Debug, Serialize)]
pub struct ReferralCountsDto {
    pub all: i64,
    #[serde(rename = "new")]
    pub new_count: i64,
    pub in_review: i64,
    pub scheduled: i64,
    pub active: i64,
}

impl From<ReferralCounts> for ReferralCountsDto {
    fn from(counts: ReferralCounts) -> Self {
        Self {
            all: counts.all,
            new_count: counts.new,
            in_review: counts.in_review,
            scheduled: counts.scheduled,
            active: counts.active,
        }
    }
}

#[derive(Debug, Serialize)]
pub struct ReferralListResponse {
    pub referrals: Vec<ReferralDto>,
    pub counts: ReferralCountsDto,
}

#[derive(Debug, Serialize)]
pub struct ReferralResponse {
    pub referral: ReferralDto,
    pub email_queued: bool,
}

#[derive(Debug, Serialize)]
pub struct ReferralEventDto {
    pub id: Uuid,
    pub event_type: String,
    pub from_status: Option<String>,
    pub to_status: Option<String>,
    pub metadata: Value,
    pub created_at: DateTime<Utc>,
    pub created_label: String,
}

pub fn event_dto(event: ReferralEventRecord, tz: Tz, now: DateTime<Utc>) -> ReferralEventDto {
    ReferralEventDto {
        id: event.id,
        event_type: event.event_type,
        from_status: event.from_status,
        to_status: event.to_status,
        metadata: event.metadata,
        created_at: event.created_at,
        created_label: format_received_label(event.created_at, now, tz),
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct MessageDto {
    pub id: Uuid,
    pub body: String,
    pub emailed_to: Option<String>,
    pub created_at: DateTime<Utc>,
    pub created_label: String,
    pub sender_name: Option<String>,
}

pub fn message_dto(message: ReferralMessageRecord, tz: Tz, now: DateTime<Utc>) -> MessageDto {
    MessageDto {
        id: message.id,
        body: message.body,
        emailed_to: message.emailed_to,
        created_at: message.created_at,
        created_label: format_received_label(message.created_at, now, tz),
        sender_name: message.sender_name,
    }
}

#[derive(Debug, Serialize)]
pub struct ReferralDetailResponse {
    pub referral: ReferralDto,
    pub events: Vec<ReferralEventDto>,
    pub messages: Vec<MessageDto>,
}

#[derive(Debug, Serialize)]
pub struct ReferralMessageResponse {
    pub message: MessageDto,
    pub email_queued: bool,
}

// ---------- Appointments ----------

#[derive(Debug, Clone, Serialize)]
pub struct AppointmentDto {
    pub id: Uuid,
    pub client_id: Option<Uuid>,
    pub client: String,
    pub client_email: Option<String>,
    pub client_phone: Option<String>,
    pub carer_id: Option<Uuid>,
    pub carer: String,
    pub service: String,
    pub service_slug: Option<String>,
    pub starts_at: DateTime<Utc>,
    pub iso_date: NaiveDate,
    pub day: String,
    pub day_label: String,
    pub date_label: String,
    pub short_date: String,
    pub time: String,
    pub duration: String,
    pub duration_minutes: i32,
    pub suburb: String,
    pub status: String,
    pub status_label: String,
    pub rejection_reason: Option<String>,
    pub team_rejection_reason: Option<String>,
    pub notes: Option<String>,
    pub source: String,
    pub pending_change_request: Option<AdminChangeRequestDto>,
}

#[derive(Debug, Clone, Serialize)]
pub struct AdminChangeRequestDto {
    pub id: Uuid,
    pub kind: String,
    pub kind_label: String,
    pub preferred_date_label: Option<String>,
    pub preferred_time_label: Option<String>,
    pub note: String,
    pub created_label: String,
}

pub fn appointment_dto(record: AppointmentRecord, tz: Tz) -> AppointmentDto {
    let local = record.starts_at.with_timezone(&tz);
    let status_label = AppointmentStatus::from_db(&record.status)
        .map(|status| status.label().to_string())
        .unwrap_or_else(|| record.status.clone());
    let pending_change_request = record.pending_request_id.map(|id| {
        let kind = record.pending_request_kind.clone().unwrap_or_default();
        AdminChangeRequestDto {
            id,
            kind_label: if kind == "reschedule" {
                "Reschedule".to_string()
            } else {
                "Cancellation".to_string()
            },
            kind,
            preferred_date_label: record
                .pending_request_preferred_at
                .map(|value| format_long_date_label(value, tz)),
            preferred_time_label: record
                .pending_request_preferred_at
                .map(|value| format_time_label(value, tz)),
            note: record.pending_request_note.clone().unwrap_or_default(),
            created_label: record
                .pending_request_created_at
                .map(|value| format_received_label(value, Utc::now(), tz))
                .unwrap_or_default(),
        }
    });
    AppointmentDto {
        id: record.id,
        client_id: record.client_id,
        client: record.client_name,
        client_email: record.client_email,
        client_phone: record.client_phone,
        carer_id: record.carer_id,
        carer: record.carer_name,
        service: record.service,
        service_slug: record.service_slug,
        starts_at: record.starts_at,
        iso_date: local.date_naive(),
        day: format_day_code(record.starts_at, tz),
        day_label: local.format("%A").to_string(),
        date_label: format_date_label(record.starts_at, tz),
        short_date: local.format("%-d %b").to_string(),
        time: format_time_label(record.starts_at, tz),
        duration: format_duration_label(record.duration_minutes),
        duration_minutes: record.duration_minutes,
        suburb: record.suburb,
        status: record.status,
        status_label,
        rejection_reason: record.rejection_reason,
        team_rejection_reason: record.team_rejection_reason,
        notes: record.notes,
        source: record.source,
        pending_change_request,
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct AppointmentDayDto {
    pub day: String,
    pub label: String,
    pub date: String,
    pub iso_date: NaiveDate,
}

pub fn appointment_day_dto(day: AppointmentDay) -> AppointmentDayDto {
    AppointmentDayDto {
        day: day.day,
        label: day.label,
        date: day.date,
        iso_date: day.iso_date,
    }
}

#[derive(Debug, Serialize)]
pub struct AppointmentListResponse {
    pub appointments: Vec<AppointmentDto>,
    pub days: Vec<AppointmentDayDto>,
    pub week_label: String,
}

#[derive(Debug, Serialize)]
pub struct AppointmentResponse {
    pub appointment: AppointmentDto,
    pub email_queued: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct AppointmentClientOptionDto {
    pub id: Uuid,
    pub name: String,
    pub suburb: String,
    pub service_id: Option<Uuid>,
    pub service: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct AppointmentServiceOptionDto {
    pub id: Uuid,
    pub title: String,
}

#[derive(Debug, Serialize)]
pub struct AppointmentOptionsDto {
    pub clients: Vec<AppointmentClientOptionDto>,
    pub carers: Vec<CarerDto>,
    pub services: Vec<AppointmentServiceOptionDto>,
}

pub fn appointment_options_dto(options: AppointmentOptions) -> AppointmentOptionsDto {
    AppointmentOptionsDto {
        clients: options
            .clients
            .into_iter()
            .map(|client| AppointmentClientOptionDto {
                id: client.id,
                name: format!("{} {}", client.first_name, client.last_name)
                    .trim()
                    .to_string(),
                suburb: client.suburb,
                service_id: client.service_id,
                service: client.service,
            })
            .collect(),
        carers: options.carers.into_iter().map(CarerDto::from).collect(),
        services: options
            .services
            .into_iter()
            .map(|service| AppointmentServiceOptionDto {
                id: service.id,
                title: service.title,
            })
            .collect(),
    }
}

// ---------- Clients ----------

#[derive(Debug, Clone, Serialize)]
pub struct ClientDto {
    pub id: Uuid,
    pub name: String,
    pub age: i32,
    pub suburb: String,
    pub service: String,
    pub carer: String,
    pub next_visit: String,
    pub status: String,
    pub status_label: String,
    pub joined: String,
    pub joined_label: String,
    pub date_of_birth: Option<NaiveDate>,
    pub email: Option<String>,
    pub phone: Option<String>,
}

pub fn client_dto(record: ClientRecord, tz: Tz, now: DateTime<Utc>) -> ClientDto {
    let now_local = now.with_timezone(&tz);
    let today = now_local.date_naive();
    let name = format!("{} {}", record.first_name, record.last_name)
        .trim()
        .to_string();
    let status = ClientStatus::from_db(&record.status);
    let status_label = status
        .map(|value| value.label().to_string())
        .unwrap_or_else(|| record.status.clone());

    let next_visit = if let Some(starts_at) = record.next_visit_at {
        let local = starts_at.with_timezone(&tz);
        let date = local.date_naive();
        let time = format_time_label(starts_at, tz);
        if date == today {
            format!("Today, {time}")
        } else if date == today + Duration::days(1) {
            format!("Tomorrow, {time}")
        } else {
            format!("{}, {time}", local.format("%a %-d"))
        }
    } else if status == Some(ClientStatus::OnHold) {
        match record.review_date {
            Some(date) => format!("Review {}", date.format("%-d %b")),
            None => "On hold".to_string(),
        }
    } else {
        "Not scheduled".to_string()
    };

    let joined_local = record.joined_at.with_timezone(&tz);
    let joined_label =
        if joined_local.year() == now_local.year() && (now - record.joined_at).num_days() <= 31 {
            format!("Joined {}", joined_local.format("%-d %b %Y"))
        } else {
            format!("Joined {}", joined_local.format("%b %Y"))
        };

    ClientDto {
        id: record.id,
        name,
        age: age_from_dob(record.date_of_birth, today),
        suburb: record.suburb,
        service: record.service,
        carer: record.carer,
        next_visit,
        status: record.status,
        status_label,
        joined: joined_label.clone(),
        joined_label,
        date_of_birth: record.date_of_birth,
        email: record.email,
        phone: record.phone,
    }
}

#[derive(Debug, Serialize)]
pub struct ClientCountsDto {
    pub all: i64,
    pub active: i64,
    #[serde(rename = "new")]
    pub new_count: i64,
    pub on_hold: i64,
}

impl From<ClientCounts> for ClientCountsDto {
    fn from(counts: ClientCounts) -> Self {
        Self {
            all: counts.all,
            active: counts.active,
            new_count: counts.new,
            on_hold: counts.on_hold,
        }
    }
}

#[derive(Debug, Serialize)]
pub struct ClientListResponse {
    pub clients: Vec<ClientDto>,
    pub counts: ClientCountsDto,
}

// ---------- Messages ----------

#[derive(Debug, Clone, Serialize)]
pub struct ContactMessageDto {
    pub id: Uuid,
    pub kind: String,
    pub name: String,
    pub first_name: String,
    pub last_name: String,
    pub email: String,
    pub phone: Option<String>,
    pub message: String,
    pub created_at: DateTime<Utc>,
    pub created_label: String,
    pub handled: bool,
    pub handled_at: Option<DateTime<Utc>>,
    pub handled_label: Option<String>,
    pub handled_by_name: Option<String>,
}

pub fn contact_message_dto(
    record: ContactMessageRecord,
    tz: Tz,
    now: DateTime<Utc>,
) -> ContactMessageDto {
    let name = if record.kind == "subscribe" {
        "Newsletter subscriber".to_string()
    } else {
        format!("{} {}", record.first_name, record.last_name)
            .trim()
            .to_string()
    };
    let handled = record.handled_at.is_some();
    ContactMessageDto {
        id: record.id,
        kind: record.kind,
        name,
        first_name: record.first_name,
        last_name: record.last_name,
        email: record.email,
        phone: record.phone,
        message: record.message,
        created_at: record.created_at,
        created_label: format_received_label(record.created_at, now, tz),
        handled,
        handled_at: record.handled_at,
        handled_label: record
            .handled_at
            .map(|at| format_received_label(at, now, tz)),
        handled_by_name: record.handled_by_name,
    }
}

#[derive(Debug, Serialize)]
pub struct ContactMessageCountsDto {
    pub all: i64,
    pub unhandled: i64,
    pub handled: i64,
}

impl From<MessageCounts> for ContactMessageCountsDto {
    fn from(counts: MessageCounts) -> Self {
        Self {
            all: counts.all,
            unhandled: counts.unhandled,
            handled: counts.handled,
        }
    }
}

#[derive(Debug, Serialize)]
pub struct ContactMessageListResponse {
    pub messages: Vec<ContactMessageDto>,
    pub counts: ContactMessageCountsDto,
}

#[derive(Debug, Serialize)]
pub struct ContactMessageResponse {
    pub message: ContactMessageDto,
    pub counts: ContactMessageCountsDto,
}

// ---------- Services / content / notifications ----------

#[derive(Debug, Clone, Serialize)]
pub struct ServiceStatsDto {
    pub active_clients: i64,
    pub scheduled_visits: i64,
    pub scheduled_minutes: i64,
    pub confirmed_visits: i64,
    pub completed_visits: i64,
    pub pending_visits: i64,
}

impl From<ServiceStats> for ServiceStatsDto {
    fn from(stats: ServiceStats) -> Self {
        Self {
            active_clients: stats.active_clients,
            scheduled_visits: stats.scheduled_visits,
            scheduled_minutes: stats.scheduled_minutes,
            confirmed_visits: stats.confirmed_visits,
            completed_visits: stats.completed_visits,
            pending_visits: stats.pending_visits,
        }
    }
}

#[derive(Debug, Serialize)]
pub struct AdminServiceDto {
    #[serde(flatten)]
    pub service: ServiceDto,
    pub stats: ServiceStatsDto,
}

#[derive(Debug, Serialize)]
pub struct AdminServicesResponse {
    pub services: Vec<AdminServiceDto>,
    pub active_clients_total: i64,
    pub scheduled_visits_total: i64,
    pub scheduled_minutes_total: i64,
    pub total_services: usize,
    pub week_label: String,
}

#[derive(Debug, Serialize)]
pub struct DraftDto {
    pub id: Uuid,
    pub title: String,
    pub category: String,
    pub status: String,
    pub status_label: String,
    pub owner_name: String,
    pub due_label: String,
}

pub fn draft_dto(post: PostRecord) -> DraftDto {
    let status_label = PostStatus::from_db(&post.status)
        .map(|status| status.label().to_string())
        .unwrap_or_else(|| post.status.clone());
    let due_label = post
        .due_date
        .map(|date| date.format("%-d %b").to_string())
        .unwrap_or_default();
    DraftDto {
        id: post.id,
        title: post.title,
        category: post.category,
        status: post.status,
        status_label,
        owner_name: post
            .owner_name
            .unwrap_or_else(|| "Sydney Care team".to_string()),
        due_label,
    }
}

#[derive(Debug, Serialize)]
pub struct ContentMetricsDto {
    pub published_count: usize,
    pub pipeline_count: usize,
    pub published_words: usize,
    pub avg_read_time: String,
}

impl From<ContentMetrics> for ContentMetricsDto {
    fn from(metrics: ContentMetrics) -> Self {
        Self {
            published_count: metrics.published_count,
            pipeline_count: metrics.pipeline_count,
            published_words: metrics.published_words,
            avg_read_time: metrics.avg_read_time,
        }
    }
}

#[derive(Debug, Serialize)]
pub struct ContentResponse {
    pub published: Vec<PostDto>,
    pub drafts: Vec<DraftDto>,
    pub metrics: ContentMetricsDto,
}

#[derive(Debug, Serialize)]
pub struct NotificationDto {
    pub id: Uuid,
    #[serde(rename = "type")]
    pub notification_type: String,
    pub title: String,
    pub body: String,
    pub related_type: Option<String>,
    pub related_id: Option<Uuid>,
    pub created_at: DateTime<Utc>,
    pub time_label: String,
    pub is_read: bool,
}

pub fn notification_dto(record: NotificationRecord, now: DateTime<Utc>) -> NotificationDto {
    NotificationDto {
        id: record.id,
        notification_type: record.notification_type,
        title: record.title,
        body: record.body,
        related_type: record.related_type,
        related_id: record.related_id,
        created_at: record.created_at,
        time_label: format_relative_time(record.created_at, now),
        is_read: record.is_read,
    }
}

#[derive(Debug, Serialize)]
pub struct NotificationsResponse {
    pub notifications: Vec<NotificationDto>,
    pub unread_count: i64,
}

// ---------- Dashboard ----------

#[derive(Debug, Clone, Serialize)]
pub struct WeeklyHoursDto {
    pub day: String,
    pub planned: f64,
    pub delivered: f64,
}

impl From<WeeklyHours> for WeeklyHoursDto {
    fn from(value: WeeklyHours) -> Self {
        Self {
            day: value.day,
            planned: value.planned,
            delivered: value.delivered,
        }
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct CarerDto {
    pub id: Uuid,
    pub name: String,
    pub role: String,
}

impl From<CarerRecord> for CarerDto {
    fn from(value: CarerRecord) -> Self {
        Self {
            id: value.id,
            name: value.name,
            role: value.role,
        }
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct AdminCarerDto {
    pub id: Uuid,
    pub name: String,
    pub role: String,
    pub email: Option<String>,
    pub is_active: bool,
    pub invitation_status: String,
    pub invited_at: Option<DateTime<Utc>>,
    pub accepted_at: Option<DateTime<Utc>>,
    pub active_clients: i64,
    pub upcoming_visits: i64,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

impl From<CarerDetailRecord> for AdminCarerDto {
    fn from(value: CarerDetailRecord) -> Self {
        Self {
            id: value.id,
            name: value.name,
            role: value.role,
            email: value.email,
            is_active: value.is_active,
            invitation_status: value.invitation_status,
            invited_at: value.invited_at,
            accepted_at: value.accepted_at,
            active_clients: value.active_clients,
            upcoming_visits: value.upcoming_visits,
            created_at: value.created_at,
            updated_at: value.updated_at,
        }
    }
}

#[derive(Debug, Serialize)]
pub struct AdminCarersResponse {
    pub carers: Vec<AdminCarerDto>,
}

#[derive(Debug, Serialize)]
pub struct AdminCarerResponse {
    pub carer: AdminCarerDto,
    pub email_queued: bool,
}

#[derive(Debug, Serialize)]
pub struct DeleteCarerResponse {
    pub deleted: bool,
    pub id: Uuid,
    pub unassigned_clients: i64,
    pub unassigned_appointments: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct ServiceDemandDto {
    pub slug: String,
    pub category: String,
    pub active_clients: i64,
}

#[derive(Debug, Serialize)]
pub struct DashboardResponse {
    pub today_label: String,
    pub week_label: String,
    pub weekly_hours: Vec<WeeklyHoursDto>,
    pub delivered_total: f64,
    pub planned_total: f64,
    pub completion_percent: i64,
    pub active_clients: i64,
    pub new_referrals_total: i64,
    pub new_referral_count: i64,
    pub today_visits: Vec<AppointmentDto>,
    pub upcoming_visits: usize,
    pub confirmed_visits: usize,
    pub pending_visits: usize,
    pub recent_referrals: Vec<ReferralDto>,
    pub service_demand: Vec<ServiceDemandDto>,
    pub team_on_shift: Vec<CarerDto>,
}

pub fn dashboard_dto(data: DashboardData, config: &crate::config::Config) -> DashboardResponse {
    let tz = config.app_timezone;
    let now = Utc::now();
    DashboardResponse {
        today_label: data.today_label,
        week_label: data.week_label,
        weekly_hours: data
            .weekly_hours
            .into_iter()
            .map(WeeklyHoursDto::from)
            .collect(),
        delivered_total: data.delivered_total,
        planned_total: data.planned_total,
        completion_percent: data.completion_percent,
        active_clients: data.active_clients,
        new_referrals_total: data.new_referrals_total,
        new_referral_count: data.new_referral_count,
        today_visits: data
            .today_visits
            .into_iter()
            .map(|appointment| appointment_dto(appointment, tz))
            .collect(),
        upcoming_visits: data.upcoming_visits,
        confirmed_visits: data.confirmed_visits,
        pending_visits: data.pending_visits,
        recent_referrals: data
            .recent_referrals
            .into_iter()
            .map(|referral| referral_dto(referral, tz, now))
            .collect(),
        service_demand: data
            .service_demand
            .into_iter()
            .map(|service| ServiceDemandDto {
                slug: service.slug,
                category: service.category,
                active_clients: service.active_clients,
            })
            .collect(),
        team_on_shift: data.team_on_shift.into_iter().map(CarerDto::from).collect(),
    }
}

pub fn validation_error(message: &str) -> AppError {
    AppError::validation(message)
}

// ---------- Client portal ----------

#[derive(Debug, Deserialize)]
pub struct PortalSignupRequest {
    #[serde(default)]
    pub first_name: String,
    #[serde(default)]
    pub last_name: String,
    #[serde(default)]
    pub email: String,
    #[serde(default)]
    pub phone: Option<String>,
    #[serde(default)]
    pub password: String,
}

#[derive(Debug, Deserialize)]
pub struct PortalLoginRequest {
    #[serde(default)]
    pub email: String,
    #[serde(default)]
    pub password: String,
}

#[derive(Debug, Deserialize)]
pub struct PortalTokenRequest {
    #[serde(default)]
    pub token: String,
}

#[derive(Debug, Deserialize)]
pub struct PortalEmailRequest {
    #[serde(default)]
    pub email: String,
}

#[derive(Debug, Deserialize)]
pub struct PortalResetPasswordRequest {
    #[serde(default)]
    pub token: String,
    #[serde(default)]
    pub password: String,
}

#[derive(Debug, Deserialize)]
pub struct PortalUpdateContactRequest {
    #[serde(default)]
    pub phone: String,
    #[serde(default)]
    pub suburb: String,
}

#[derive(Debug, Deserialize)]
pub struct PortalChangeRequestCreate {
    #[serde(default)]
    pub kind: String,
    #[serde(default)]
    pub preferred_date: Option<String>,
    #[serde(default)]
    pub preferred_time: Option<String>,
    #[serde(default)]
    pub note: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct PortalBookingRequest {
    #[serde(default)]
    pub service: String,
    #[serde(default)]
    pub date: String,
    #[serde(default)]
    pub time: String,
    #[serde(default)]
    pub duration_minutes: Option<i32>,
    #[serde(default)]
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct ResolveChangeRequestRequest {
    #[serde(default)]
    pub action: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct PortalUserDto {
    pub id: Uuid,
    pub client_id: Option<Uuid>,
    pub first_name: String,
    pub last_name: String,
    pub name: String,
    pub email: String,
    pub phone: String,
    pub suburb: String,
    pub email_verified: bool,
    pub client_linked: bool,
    pub avatar_url: Option<String>,
}

pub fn portal_user_dto(account: &ClientAccount) -> PortalUserDto {
    PortalUserDto {
        id: account.id,
        client_id: account.client_id,
        first_name: account.first_name.clone(),
        last_name: account.last_name.clone(),
        name: account.full_name(),
        email: account.email.clone(),
        phone: account.phone.clone(),
        suburb: account.suburb.clone(),
        email_verified: account.email_verified_at.is_some(),
        client_linked: account.client_id.is_some(),
        avatar_url: account
            .has_avatar
            .then(|| "/api/v1/portal/auth/avatar".to_string()),
    }
}

#[derive(Debug, Serialize)]
pub struct PortalAuthResponse {
    pub user: PortalUserDto,
}

#[derive(Debug, Serialize)]
pub struct PortalMessageResponse {
    pub message: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct PortalContactDto {
    pub first_name: String,
    pub last_name: String,
    pub name: String,
    pub email: String,
    pub phone: String,
    pub suburb: String,
    pub client_linked: bool,
    pub client_since_label: Option<String>,
    pub service_name: Option<String>,
    pub avatar_url: Option<String>,
}

pub fn portal_contact_dto(record: ContactRecord, tz: Tz) -> PortalContactDto {
    let name = format!("{} {}", record.first_name, record.last_name)
        .trim()
        .to_string();
    PortalContactDto {
        first_name: record.first_name,
        last_name: record.last_name,
        name,
        email: record.email,
        phone: record.phone,
        suburb: record.suburb,
        client_linked: record.client_linked,
        client_since_label: record
            .client_since
            .map(|value| format!("Client since {}", value.with_timezone(&tz).format("%B %Y"))),
        service_name: record.service_name,
        avatar_url: record
            .has_avatar
            .then(|| "/api/v1/portal/auth/avatar".to_string()),
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct PortalChangeRequestDto {
    pub id: Uuid,
    pub kind: String,
    pub kind_label: String,
    pub preferred_date_label: Option<String>,
    pub preferred_time_label: Option<String>,
    pub note: String,
    pub status: String,
    pub status_label: String,
    pub created_label: String,
}

pub fn portal_change_request_dto(
    record: &PortalChangeRequestRecord,
    tz: Tz,
    now: DateTime<Utc>,
) -> PortalChangeRequestDto {
    let kind_label = match record.kind.as_str() {
        "reschedule" => "Reschedule",
        "cancellation" => "Cancellation",
        _ => "Change request",
    };
    let status_label = match record.status.as_str() {
        "pending" => "Awaiting review",
        "approved" => "Approved",
        "declined" => "Declined",
        "withdrawn" => "Withdrawn",
        _ => "Pending",
    };
    PortalChangeRequestDto {
        id: record.id,
        kind: record.kind.clone(),
        kind_label: kind_label.to_string(),
        preferred_date_label: record
            .preferred_starts_at
            .map(|value| format_long_date_label(value, tz)),
        preferred_time_label: record
            .preferred_starts_at
            .map(|value| format_time_label(value, tz)),
        note: record.note.clone(),
        status: record.status.clone(),
        status_label: status_label.to_string(),
        created_label: format_received_label(record.created_at, now, tz),
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct PortalAppointmentDto {
    pub id: Uuid,
    pub service: String,
    pub service_slug: Option<String>,
    pub carer: String,
    pub starts_at: DateTime<Utc>,
    pub weekday: String,
    pub day_short: String,
    pub date_label: String,
    pub short_date: String,
    pub time: String,
    pub duration: String,
    pub duration_minutes: i32,
    pub suburb: String,
    pub status: String,
    pub status_label: String,
    pub can_request_change: bool,
    pub pending_request: Option<PortalChangeRequestDto>,
}

pub fn portal_appointment_dto(
    record: PortalAppointmentRecord,
    tz: Tz,
    now: DateTime<Utc>,
) -> PortalAppointmentDto {
    let local = record.starts_at.with_timezone(&tz);
    let status_label = AppointmentStatus::from_db(&record.status)
        .map(|status| status.label().to_string())
        .unwrap_or_else(|| record.status.clone());
    let pending_request = record
        .pending_request()
        .map(|request| portal_change_request_dto(&request, tz, now));
    let can_request_change = matches!(record.status.as_str(), "pending" | "confirmed")
        && record.starts_at > now
        && pending_request.is_none();
    PortalAppointmentDto {
        id: record.id,
        service: record.service,
        service_slug: record.service_slug,
        carer: record.carer,
        starts_at: record.starts_at,
        weekday: local.format("%A").to_string(),
        day_short: local.format("%a").to_string(),
        date_label: local.format("%-d %B %Y").to_string(),
        short_date: local.format("%-d %b").to_string(),
        time: format_time_label(record.starts_at, tz),
        duration: format_duration_label(record.duration_minutes),
        duration_minutes: record.duration_minutes,
        suburb: record.suburb,
        status: record.status,
        status_label,
        can_request_change,
        pending_request,
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct PortalServiceDto {
    pub slug: String,
    pub title: String,
}

#[derive(Debug, Serialize)]
pub struct PortalDashboardResponse {
    pub contact: PortalContactDto,
    pub upcoming: Vec<PortalAppointmentDto>,
    pub past: Vec<PortalAppointmentDto>,
    pub services: Vec<PortalServiceDto>,
}

#[derive(Debug, Serialize)]
pub struct PortalBookingResponse {
    pub appointment: PortalAppointmentDto,
    pub message: String,
}

#[derive(Debug, Serialize)]
pub struct PortalChangeRequestResponse {
    pub request: PortalChangeRequestDto,
    pub message: String,
}

#[derive(Debug, Serialize)]
pub struct PortalContactResponse {
    pub contact: PortalContactDto,
    pub message: String,
}

// ---------- Team member portal ----------

#[derive(Debug, Deserialize)]
pub struct TeamAcceptInvitationRequest {
    #[serde(default)]
    pub token: String,
    #[serde(default)]
    pub password: String,
}

#[derive(Debug, Deserialize)]
pub struct TeamLoginRequest {
    #[serde(default)]
    pub email: String,
    #[serde(default)]
    pub password: String,
}

#[derive(Debug, Deserialize)]
pub struct TeamRejectAppointmentRequest {
    #[serde(default)]
    pub reason: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct TeamUserDto {
    pub id: Uuid,
    pub name: String,
    pub role: String,
    pub email: Option<String>,
    pub first_name: String,
    pub avatar_url: Option<String>,
}

impl From<TeamMember> for TeamUserDto {
    fn from(member: TeamMember) -> Self {
        let first_name = member.first_name();
        Self {
            id: member.id,
            name: member.name,
            role: member.role,
            email: member.email,
            first_name,
            avatar_url: member
                .has_avatar
                .then(|| "/api/v1/team/auth/avatar".to_string()),
        }
    }
}

#[derive(Debug, Serialize)]
pub struct TeamAuthResponse {
    pub user: TeamUserDto,
}

#[derive(Debug, Serialize)]
pub struct TeamAcceptResponse {
    pub user: TeamUserDto,
    pub message: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct TeamAppointmentDto {
    pub id: Uuid,
    pub client: String,
    pub service: String,
    pub service_slug: Option<String>,
    pub starts_at: DateTime<Utc>,
    pub day_label: String,
    pub date_label: String,
    pub short_date: String,
    pub time: String,
    pub duration: String,
    pub duration_minutes: i32,
    pub suburb: String,
    pub status: String,
    pub status_label: String,
    pub can_respond: bool,
    pub notes: Option<String>,
}

pub fn team_appointment_dto(
    record: TeamAppointmentRecord,
    tz: Tz,
    now: DateTime<Utc>,
) -> TeamAppointmentDto {
    let local = record.starts_at.with_timezone(&tz);
    let status_label = AppointmentStatus::from_db(&record.status)
        .map(|status| status.label().to_string())
        .unwrap_or_else(|| record.status.clone());
    let can_respond = record.status == "pending" && record.starts_at > now;
    TeamAppointmentDto {
        id: record.id,
        client: record.client,
        service: record.service,
        service_slug: record.service_slug,
        starts_at: record.starts_at,
        day_label: local.format("%A").to_string(),
        date_label: format_date_label(record.starts_at, tz),
        short_date: local.format("%-d %b").to_string(),
        time: format_time_label(record.starts_at, tz),
        duration: format_duration_label(record.duration_minutes),
        duration_minutes: record.duration_minutes,
        suburb: record.suburb,
        status: record.status,
        status_label,
        can_respond,
        notes: record.notes,
    }
}

#[derive(Debug, Serialize)]
pub struct TeamDashboardResponse {
    pub pending: Vec<TeamAppointmentDto>,
    pub upcoming: Vec<TeamAppointmentDto>,
    pub past: Vec<TeamAppointmentDto>,
}

#[derive(Debug, Serialize)]
pub struct TeamAppointmentResponse {
    pub appointment: TeamAppointmentDto,
    pub email_queued: bool,
}
