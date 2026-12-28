use chrono::{DateTime, Datelike, Duration, NaiveDate, Timelike, Utc};
use chrono_tz::Tz;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum StaffRole {
    Admin,
    Coordinator,
}

impl StaffRole {
    pub fn as_str(&self) -> &'static str {
        match self {
            StaffRole::Admin => "admin",
            StaffRole::Coordinator => "coordinator",
        }
    }

    pub fn from_db(value: &str) -> Option<Self> {
        match value {
            "admin" => Some(StaffRole::Admin),
            "coordinator" => Some(StaffRole::Coordinator),
            _ => None,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ReferralStatus {
    New,
    InReview,
    Scheduled,
    Active,
}

impl ReferralStatus {
    pub fn as_str(&self) -> &'static str {
        match self {
            ReferralStatus::New => "new",
            ReferralStatus::InReview => "in_review",
            ReferralStatus::Scheduled => "scheduled",
            ReferralStatus::Active => "active",
        }
    }

    pub fn label(&self) -> &'static str {
        match self {
            ReferralStatus::New => "New",
            ReferralStatus::InReview => "In review",
            ReferralStatus::Scheduled => "Scheduled",
            ReferralStatus::Active => "Active",
        }
    }

    pub fn from_db(value: &str) -> Option<Self> {
        match value {
            "new" => Some(ReferralStatus::New),
            "in_review" => Some(ReferralStatus::InReview),
            "scheduled" => Some(ReferralStatus::Scheduled),
            "active" => Some(ReferralStatus::Active),
            _ => None,
        }
    }

    /// Accepts snake_case codes (`in_review`) and display labels (`In review`).
    pub fn parse_lenient(value: &str) -> Option<Self> {
        let normalized = value.trim().to_ascii_lowercase();
        match normalized.as_str() {
            "new" => Some(ReferralStatus::New),
            "in_review" | "in review" | "in-review" => Some(ReferralStatus::InReview),
            "scheduled" => Some(ReferralStatus::Scheduled),
            "active" => Some(ReferralStatus::Active),
            _ => None,
        }
    }

    pub fn next(&self) -> Option<Self> {
        match self {
            ReferralStatus::New => Some(ReferralStatus::InReview),
            ReferralStatus::InReview => Some(ReferralStatus::Scheduled),
            ReferralStatus::Scheduled => Some(ReferralStatus::Active),
            ReferralStatus::Active => None,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum AppointmentStatus {
    Confirmed,
    Pending,
    Completed,
    Cancelled,
}

impl AppointmentStatus {
    pub fn as_str(&self) -> &'static str {
        match self {
            AppointmentStatus::Confirmed => "confirmed",
            AppointmentStatus::Pending => "pending",
            AppointmentStatus::Completed => "completed",
            AppointmentStatus::Cancelled => "cancelled",
        }
    }

    pub fn label(&self) -> &'static str {
        match self {
            AppointmentStatus::Confirmed => "Confirmed",
            AppointmentStatus::Pending => "Pending",
            AppointmentStatus::Completed => "Completed",
            AppointmentStatus::Cancelled => "Cancelled",
        }
    }

    pub fn from_db(value: &str) -> Option<Self> {
        match value {
            "confirmed" => Some(AppointmentStatus::Confirmed),
            "pending" => Some(AppointmentStatus::Pending),
            "completed" => Some(AppointmentStatus::Completed),
            "cancelled" => Some(AppointmentStatus::Cancelled),
            _ => None,
        }
    }

    pub fn parse_lenient(value: &str) -> Option<Self> {
        match value.trim().to_ascii_lowercase().as_str() {
            "confirmed" | "confirm" => Some(AppointmentStatus::Confirmed),
            "pending" => Some(AppointmentStatus::Pending),
            "completed" | "complete" => Some(AppointmentStatus::Completed),
            "cancelled" | "canceled" | "cancel" => Some(AppointmentStatus::Cancelled),
            _ => None,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ClientStatus {
    Active,
    New,
    OnHold,
}

impl ClientStatus {
    pub fn as_str(&self) -> &'static str {
        match self {
            ClientStatus::Active => "active",
            ClientStatus::New => "new",
            ClientStatus::OnHold => "on_hold",
        }
    }

    pub fn label(&self) -> &'static str {
        match self {
            ClientStatus::Active => "Active",
            ClientStatus::New => "New",
            ClientStatus::OnHold => "On hold",
        }
    }

    pub fn from_db(value: &str) -> Option<Self> {
        match value {
            "active" => Some(ClientStatus::Active),
            "new" => Some(ClientStatus::New),
            "on_hold" => Some(ClientStatus::OnHold),
            _ => None,
        }
    }

    pub fn parse_lenient(value: &str) -> Option<Self> {
        match value.trim().to_ascii_lowercase().as_str() {
            "active" => Some(ClientStatus::Active),
            "new" => Some(ClientStatus::New),
            "on_hold" | "on hold" | "on-hold" => Some(ClientStatus::OnHold),
            _ => None,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum PostStatus {
    Draft,
    InReview,
    Scheduled,
    Published,
}

impl PostStatus {
    pub fn as_str(&self) -> &'static str {
        match self {
            PostStatus::Draft => "draft",
            PostStatus::InReview => "in_review",
            PostStatus::Scheduled => "scheduled",
            PostStatus::Published => "published",
        }
    }

    pub fn label(&self) -> &'static str {
        match self {
            PostStatus::Draft => "Draft",
            PostStatus::InReview => "In review",
            PostStatus::Scheduled => "Scheduled",
            PostStatus::Published => "Published",
        }
    }

    pub fn from_db(value: &str) -> Option<Self> {
        match value {
            "draft" => Some(PostStatus::Draft),
            "in_review" => Some(PostStatus::InReview),
            "scheduled" => Some(PostStatus::Scheduled),
            "published" => Some(PostStatus::Published),
            _ => None,
        }
    }
}

/// Formats a timestamp for the admin activity feed:
/// "Today, 9:12 am", "Yesterday, 4:05 pm", or "27 Dec, 11:30 am".
pub fn format_received_label(dt: DateTime<Utc>, now: DateTime<Utc>, tz: Tz) -> String {
    let local = dt.with_timezone(&tz);
    let now_local = now.with_timezone(&tz);
    let time = local.format("%-I:%M %p").to_string().to_lowercase();
    let local_date = local.date_naive();
    let today = now_local.date_naive();

    if local_date == today {
        format!("Today, {time}")
    } else if local_date == today.pred_opt().unwrap_or(today) {
        format!("Yesterday, {time}")
    } else {
        format!("{}, {time}", local.format("%-d %b"))
    }
}

pub fn format_time_label(dt: DateTime<Utc>, tz: Tz) -> String {
    dt.with_timezone(&tz)
        .format("%-I:%M %p")
        .to_string()
        .to_lowercase()
}

pub fn format_date_label(dt: DateTime<Utc>, tz: Tz) -> String {
    dt.with_timezone(&tz).format("%a %-d %b").to_string()
}

pub fn format_long_date_label(dt: DateTime<Utc>, tz: Tz) -> String {
    dt.with_timezone(&tz).format("%A, %-d %B").to_string()
}

pub fn format_day_code(dt: DateTime<Utc>, tz: Tz) -> String {
    dt.with_timezone(&tz).format("%a").to_string()
}

pub fn format_duration_label(minutes: i32) -> String {
    if minutes % 60 == 0 {
        format!("{} hr", minutes / 60)
    } else {
        let hours = minutes as f64 / 60.0;
        let text = format!("{hours:.1}");
        format!("{} hr", text.trim_end_matches('0').trim_end_matches('.'))
    }
}

pub fn format_joined_label(dt: DateTime<Utc>, tz: Tz) -> String {
    dt.with_timezone(&tz).format("Joined %b %Y").to_string()
}

pub fn format_relative_time(dt: DateTime<Utc>, now: DateTime<Utc>) -> String {
    let delta = now.signed_duration_since(dt);
    let minutes = delta.num_minutes().max(0);
    if minutes < 1 {
        "Just now".to_string()
    } else if minutes < 60 {
        format!("{minutes} min ago")
    } else {
        let hours = minutes / 60;
        if hours < 24 {
            if hours == 1 {
                "1 hr ago".to_string()
            } else {
                format!("{hours} hrs ago")
            }
        } else {
            let days = hours / 24;
            if days == 1 {
                "Yesterday".to_string()
            } else {
                format!("{days} days ago")
            }
        }
    }
}

pub fn age_from_dob(dob: Option<NaiveDate>, today: NaiveDate) -> i32 {
    match dob {
        Some(dob) => {
            let mut age = today.year() - dob.year();
            if (today.month(), today.day()) < (dob.month(), dob.day()) {
                age -= 1;
            }
            age.max(0)
        }
        None => 0,
    }
}

/// Returns the Monday of the week containing `date`.
pub fn week_start(date: NaiveDate) -> NaiveDate {
    let weekday = date.weekday().num_days_from_monday() as i64;
    date - Duration::days(weekday)
}

/// Constructs a Sydney-local date/time as a UTC instant.
pub fn sydney_local_to_utc(
    date: NaiveDate,
    hour: u32,
    minute: u32,
    tz: Tz,
) -> Option<DateTime<Utc>> {
    let naive = date.and_hms_opt(hour, minute, 0)?;
    let local = naive.and_local_timezone(tz).single()?;
    Some(local.with_timezone(&Utc))
}

pub fn is_valid_email(value: &str) -> bool {
    let value = value.trim();
    if value.len() < 3 || value.len() > 254 || value.contains(char::is_whitespace) {
        return false;
    }
    let mut parts = value.split('@');
    let Some(local) = parts.next() else {
        return false;
    };
    let Some(domain) = parts.next() else {
        return false;
    };
    if parts.next().is_some() || local.is_empty() || domain.is_empty() {
        return false;
    }
    if !domain.contains('.') || domain.starts_with('.') || domain.ends_with('.') {
        return false;
    }
    !domain.contains("..")
}

pub fn truncate_time(dt: DateTime<Utc>) -> DateTime<Utc> {
    dt.with_second(0).and_then(|v| v.with_nanosecond(0)).unwrap_or(dt)
}
