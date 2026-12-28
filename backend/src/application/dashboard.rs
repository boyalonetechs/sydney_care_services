use crate::application::appointments::{self, AppointmentRecord};
use crate::application::catalog::{self, CarerRecord, ServiceRecord};
use crate::application::referrals::{self, ReferralRecord};
use crate::config::Config;
use crate::domain::{format_long_date_label, week_start};
use crate::error::AppError;
use chrono::Utc;
use sqlx::PgPool;

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct WeeklyHours {
    pub day: String,
    pub planned: i64,
    pub delivered: i64,
}

pub struct DashboardData {
    pub today_label: String,
    pub week_label: String,
    pub weekly_hours: Vec<WeeklyHours>,
    pub delivered_total: i64,
    pub planned_total: i64,
    pub completion_percent: i64,
    pub active_clients: i64,
    pub new_referrals_total: i64,
    pub new_referral_count: i64,
    pub today_visits: Vec<AppointmentRecord>,
    pub upcoming_visits: usize,
    pub confirmed_visits: usize,
    pub pending_visits: usize,
    pub recent_referrals: Vec<ReferralRecord>,
    pub service_demand: Vec<ServiceRecord>,
    pub team_on_shift: Vec<CarerRecord>,
}

pub async fn get_dashboard(pool: &PgPool, config: &Config) -> Result<DashboardData, AppError> {
    let tz = config.app_timezone;
    let now = Utc::now();
    let today = now.with_timezone(&tz).date_naive();
    let monday = week_start(today);

    let weekly_hours = sqlx::query_as::<_, WeeklyHours>(
        r#"
        SELECT day, planned::bigint AS planned, delivered::bigint AS delivered
        FROM daily_care_hours
        ORDER BY position ASC
        "#,
    )
    .fetch_all(pool)
    .await?;

    let delivered_total: i64 = weekly_hours.iter().map(|entry| entry.delivered).sum();
    let planned_total: i64 = weekly_hours.iter().map(|entry| entry.planned).sum();
    let completion_percent = if planned_total > 0 {
        ((delivered_total as f64 / planned_total as f64) * 100.0).round() as i64
    } else {
        0
    };

    let services = catalog::list_services(pool).await?;
    let active_clients: i64 = services.iter().map(|service| service.active_clients as i64).sum();

    let counts = referrals::counts(pool).await?;
    let all_referrals = referrals::list(pool, None, None).await?;
    let recent_referrals = all_referrals.into_iter().take(5).collect();

    let week = appointments::list(pool, config, None, None, None).await?;
    let today_visits: Vec<AppointmentRecord> = week
        .appointments
        .iter()
        .filter(|appointment| appointment.starts_at.with_timezone(&tz).date_naive() == today)
        .cloned()
        .collect();
    let confirmed_visits = week
        .appointments
        .iter()
        .filter(|appointment| appointment.status == "confirmed")
        .count();
    let pending_visits = week
        .appointments
        .iter()
        .filter(|appointment| appointment.status == "pending")
        .count();
    let upcoming_visits = week.appointments.len();

    let team_on_shift = catalog::list_carers(pool).await?;

    Ok(DashboardData {
        today_label: format_long_date_label(now, tz),
        week_label: format!("Week of {}", monday.format("%-d %b")),
        weekly_hours,
        delivered_total,
        planned_total,
        completion_percent,
        active_clients,
        new_referrals_total: counts.all,
        new_referral_count: counts.new,
        today_visits,
        upcoming_visits,
        confirmed_visits,
        pending_visits,
        recent_referrals,
        service_demand: services,
        team_on_shift,
    })
}
