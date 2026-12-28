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

#[cfg(test)]
mod tests {
    use super::*;

    fn sydney() -> Tz {
        "Australia/Sydney".parse::<Tz>().unwrap()
    }

    #[test]
    fn referral_status_transitions_are_strictly_ordered() {
        assert_eq!(ReferralStatus::New.next(), Some(ReferralStatus::InReview));
        assert_eq!(
            ReferralStatus::InReview.next(),
            Some(ReferralStatus::Scheduled)
        );
        assert_eq!(
            ReferralStatus::Scheduled.next(),
            Some(ReferralStatus::Active)
        );
        assert_eq!(ReferralStatus::Active.next(), None);
    }

    #[test]
    fn status_parsers_accept_codes_and_labels() {
        assert_eq!(
            ReferralStatus::parse_lenient("In review"),
            Some(ReferralStatus::InReview)
        );
        assert_eq!(
            ReferralStatus::parse_lenient("in_review"),
            Some(ReferralStatus::InReview)
        );
        assert_eq!(
            AppointmentStatus::parse_lenient("confirm"),
            Some(AppointmentStatus::Confirmed)
        );
        assert_eq!(
            ClientStatus::parse_lenient("On hold"),
            Some(ClientStatus::OnHold)
        );
        assert_eq!(PostStatus::from_db("in_review"), Some(PostStatus::InReview));
        assert_eq!(ReferralStatus::parse_lenient("unknown"), None);
    }

    #[test]
    fn email_validation_rejects_obvious_invalid_values() {
        assert!(is_valid_email("hello@sydneycare.local"));
        assert!(is_valid_email("first.last+tag@example.com.au"));
        assert!(!is_valid_email(""));
        assert!(!is_valid_email("missing-at.example.com"));
        assert!(!is_valid_email("two@@example.com"));
        assert!(!is_valid_email("user@localhost"));
        assert!(!is_valid_email("user@example..com"));
        assert!(!is_valid_email("user name@example.com"));
    }

    #[test]
    fn duration_labels_match_ui_copy() {
        assert_eq!(format_duration_label(60), "1 hr");
        assert_eq!(format_duration_label(90), "1.5 hr");
        assert_eq!(format_duration_label(120), "2 hr");
    }

    #[test]
    fn week_start_returns_monday() {
        let wednesday = NaiveDate::from_ymd_opt(2026, 12, 30).unwrap();
        let monday = NaiveDate::from_ymd_opt(2026, 12, 28).unwrap();
        assert_eq!(week_start(wednesday), monday);
        assert_eq!(week_start(monday), monday);
    }

    #[test]
    fn sydney_local_time_handles_dst() {
        let tz = sydney();
        let summer = sydney_local_to_utc(
            NaiveDate::from_ymd_opt(2026, 12, 29).unwrap(),
            9,
            12,
            tz,
        )
        .unwrap();
        assert_eq!(summer.to_string(), "2026-12-28 22:12:00 UTC");

        let winter =
            sydney_local_to_utc(NaiveDate::from_ymd_opt(2026, 7, 1).unwrap(), 9, 0, tz).unwrap();
        assert_eq!(winter.to_string(), "2026-06-30 23:00:00 UTC");
    }

    #[test]
    fn received_labels_roll_over_by_sydney_day() {
        let tz = sydney();
        let now = "2026-12-29T00:00:00Z".parse::<DateTime<Utc>>().unwrap();
        let today = "2026-12-28T22:12:00Z".parse::<DateTime<Utc>>().unwrap();
        let yesterday = "2026-12-28T05:05:00Z".parse::<DateTime<Utc>>().unwrap();
        let older = "2026-12-26T23:30:00Z".parse::<DateTime<Utc>>().unwrap();

        assert_eq!(format_received_label(today, now, tz), "Today, 9:12 am");
        assert_eq!(
            format_received_label(yesterday, now, tz),
            "Yesterday, 4:05 pm"
        );
        assert_eq!(format_received_label(older, now, tz), "27 Dec, 10:30 am");
    }

    #[test]
    fn age_handles_birthday_boundaries() {
        let today = NaiveDate::from_ymd_opt(2026, 12, 29).unwrap();
        let dob = NaiveDate::from_ymd_opt(1948, 12, 30).unwrap();
        assert_eq!(age_from_dob(Some(dob), today), 77);
        let dob = NaiveDate::from_ymd_opt(1948, 3, 14).unwrap();
        assert_eq!(age_from_dob(Some(dob), today), 78);
        assert_eq!(age_from_dob(None, today), 0);
    }
}
