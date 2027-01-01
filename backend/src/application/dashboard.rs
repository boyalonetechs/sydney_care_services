use crate::application::appointments::{self, AppointmentRecord};
use crate::application::catalog::{self, CarerRecord};
use crate::application::clients;
use crate::application::referrals::{self, ReferralRecord};
use crate::config::Config;
use crate::domain::{format_long_date_label, sydney_local_to_utc, week_start};
use crate::error::AppError;
use chrono::{DateTime, Duration, Utc};
use sqlx::PgPool;
use std::collections::HashSet;
use uuid::Uuid;

#[derive(Debug, Clone)]
pub struct WeeklyHours {
    pub day: String,
    pub planned: f64,
    pub delivered: f64,
}

#[derive(Debug, Clone)]
pub struct ServiceDemand {
    pub slug: String,
    pub category: String,
    pub active_clients: i64,
}

pub struct DashboardData {
    pub today_label: String,
    pub week_label: String,
    pub weekly_hours: Vec<WeeklyHours>,
    pub delivered_total: f64,
    pub planned_total: f64,
    pub completion_percent: i64,
    pub active_clients: i64,
    pub new_referrals_total: i64,
    pub new_referral_count: i64,
    pub today_visits: Vec<AppointmentRecord>,
    pub upcoming_visits: usize,
    pub confirmed_visits: usize,
    pub pending_visits: usize,
    pub recent_referrals: Vec<ReferralRecord>,
    pub service_demand: Vec<ServiceDemand>,
    pub team_on_shift: Vec<CarerRecord>,
}

fn hours_from_minutes(minutes: i64) -> f64 {
    ((minutes as f64 / 60.0) * 100.0).round() / 100.0
}

pub async fn get_dashboard(pool: &PgPool, config: &Config) -> Result<DashboardData, AppError> {
    let tz = config.app_timezone;
    let now = Utc::now();
    let today = now.with_timezone(&tz).date_naive();
    let monday = week_start(today);
    let week_start_utc = sydney_local_to_utc(monday, 0, 0, tz)
        .ok_or_else(|| AppError::Internal(anyhow::anyhow!("invalid week start")))?;
    let week_end_utc = sydney_local_to_utc(monday + Duration::days(7), 0, 0, tz)
        .ok_or_else(|| AppError::Internal(anyhow::anyhow!("invalid week end")))?;

    #[derive(sqlx::FromRow)]
    struct WeekAppointmentRow {
        starts_at: DateTime<Utc>,
        duration_minutes: i32,
        status: String,
        carer_id: Option<Uuid>,
    }

    let scheduled_rows = sqlx::query_as::<_, WeekAppointmentRow>(
        r#"
        SELECT starts_at, duration_minutes, status, carer_id
        FROM appointments
        WHERE starts_at >= $1
          AND starts_at < $2
          AND status <> 'cancelled'
        ORDER BY starts_at ASC
        "#,
    )
    .bind(week_start_utc)
    .bind(week_end_utc)
    .fetch_all(pool)
    .await?;

    let mut planned_minutes = [0_i64; 7];
    let mut delivered_minutes = [0_i64; 7];
    let mut today_carers: HashSet<Uuid> = HashSet::new();

    for row in &scheduled_rows {
        let local = row.starts_at.with_timezone(&tz);
        let local_date = local.date_naive();
        let day_index = (local_date - monday).num_days();
        if (0..7).contains(&day_index) {
            let index = day_index as usize;
            let minutes = i64::from(row.duration_minutes);
            planned_minutes[index] += minutes;
            if row.status == "completed" {
                delivered_minutes[index] += minutes;
            }
        }
        if local_date == today {
            if let Some(carer_id) = row.carer_id {
                today_carers.insert(carer_id);
            }
        }
    }

    let weekly_hours: Vec<WeeklyHours> = (0..7)
        .map(|index| WeeklyHours {
            day: (monday + Duration::days(index as i64))
                .format("%a")
                .to_string(),
            planned: hours_from_minutes(planned_minutes[index]),
            delivered: hours_from_minutes(delivered_minutes[index]),
        })
        .collect();

    let planned_total = hours_from_minutes(planned_minutes.iter().sum());
    let delivered_total = hours_from_minutes(delivered_minutes.iter().sum());
    let completion_percent = if planned_total > 0.0 {
        ((delivered_total / planned_total) * 100.0).round() as i64
    } else {
        0
    };

    let active_clients = clients::counts(pool).await?.active;

    let counts = referrals::counts(pool).await?;
    let all_referrals = referrals::list(pool, None, None).await?;
    let recent_referrals = all_referrals.into_iter().take(5).collect();

    let week = appointments::list(
        pool,
        config,
        Some(monday),
        Some(monday + Duration::days(6)),
        None,
    )
    .await?;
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
    let upcoming_visits = confirmed_visits + pending_visits;

    let active_by_service = catalog::active_clients_by_service(pool).await?;
    let service_demand = catalog::list_services(pool)
        .await?
        .into_iter()
        .map(|service| ServiceDemand {
            slug: service.slug,
            category: service.category,
            active_clients: active_by_service.get(&service.id).copied().unwrap_or(0),
        })
        .collect();

    let team_on_shift = catalog::list_carers(pool)
        .await?
        .into_iter()
        .filter(|carer| today_carers.contains(&carer.id))
        .collect();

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
        service_demand,
        team_on_shift,
    })
}
