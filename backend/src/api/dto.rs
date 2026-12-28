use crate::application::appointments::{AppointmentDay, AppointmentRecord};
use crate::application::auth::StaffUser;
use crate::application::catalog::{CarerRecord, PostRecord, ServiceRecord};
use crate::application::clients::{ClientCounts, ClientRecord};
use crate::application::content::ContentMetrics;
use crate::application::dashboard::{DashboardData, WeeklyHours};
use crate::application::notifications::NotificationRecord;
use crate::application::referrals::{
    ReferralCounts, ReferralEventRecord, ReferralMessageRecord, ReferralRecord,
};
use crate::domain::{
    age_from_dob, format_date_label, format_day_code, format_duration_label, format_received_label,
    format_relative_time, format_time_label, AppointmentStatus, ClientStatus, PostStatus,
    ReferralStatus,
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
pub struct ClientListQuery {
    pub status: Option<String>,
    pub q: Option<String>,
}

// ---------- Auth ----------

#[derive(Debug, Clone, Serialize)]
pub struct AuthUserDto {
    pub id: Uuid,
    pub name: String,
    pub email: String,
    pub role: String,
    pub role_label: String,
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
    pub active_clients: i32,
    pub weekly_hours: i32,
    pub capacity: i32,
    pub trend: String,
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
        active_clients: service.active_clients,
        weekly_hours: service.weekly_hours,
        capacity: service.capacity,
        trend: service.trend,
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
    pub carer: String,
    pub service: String,
    pub service_slug: Option<String>,
    pub starts_at: DateTime<Utc>,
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
    pub notes: Option<String>,
}

pub fn appointment_dto(record: AppointmentRecord, tz: Tz) -> AppointmentDto {
    let local = record.starts_at.with_timezone(&tz);
    let status_label = AppointmentStatus::from_db(&record.status)
        .map(|status| status.label().to_string())
        .unwrap_or_else(|| record.status.clone());
    AppointmentDto {
        id: record.id,
        client_id: record.client_id,
        client: record.client_name,
        client_email: record.client_email,
        carer: record.carer_name,
        service: record.service,
        service_slug: record.service_slug,
        starts_at: record.starts_at,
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
        notes: record.notes,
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
    let joined_label = if joined_local.year() == now_local.year()
        && (now - record.joined_at).num_days() <= 31
    {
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

// ---------- Services / content / notifications ----------

#[derive(Debug, Serialize)]
pub struct AdminServicesResponse {
    pub services: Vec<ServiceDto>,
    pub active_clients_total: i64,
    pub total_services: usize,
    pub capacity_note: String,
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
        owner_name: post.owner_name.unwrap_or_else(|| "Sydney Care team".to_string()),
        due_label,
    }
}

#[derive(Debug, Serialize)]
pub struct ContentMetricsDto {
    pub published_count: usize,
    pub pipeline_count: usize,
    pub monthly_readers: String,
    pub avg_read_time: String,
}

impl From<ContentMetrics> for ContentMetricsDto {
    fn from(metrics: ContentMetrics) -> Self {
        Self {
            published_count: metrics.published_count,
            pipeline_count: metrics.pipeline_count,
            monthly_readers: metrics.monthly_readers.to_string(),
            avg_read_time: metrics.avg_read_time.to_string(),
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

pub fn notification_dto(
    record: NotificationRecord,
    now: DateTime<Utc>,
) -> NotificationDto {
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
    pub planned: i64,
    pub delivered: i64,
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
pub struct ServiceDemandDto {
    pub slug: String,
    pub category: String,
    pub active_clients: i32,
    pub capacity: i32,
}

#[derive(Debug, Serialize)]
pub struct DashboardResponse {
    pub today_label: String,
    pub week_label: String,
    pub weekly_hours: Vec<WeeklyHoursDto>,
    pub delivered_total: i64,
    pub planned_total: i64,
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
        weekly_hours: data.weekly_hours.into_iter().map(WeeklyHoursDto::from).collect(),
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
                capacity: service.capacity,
            })
            .collect(),
        team_on_shift: data
            .team_on_shift
            .into_iter()
            .map(CarerDto::from)
            .collect(),
    }
}

pub fn validation_error(message: &str) -> AppError {
    AppError::validation(message)
}
