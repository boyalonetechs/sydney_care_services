use crate::application::auth::StaffUser;
use crate::application::outbox::{enqueue_email, NewEmail};
use crate::config::Config;
use crate::domain::{
    format_duration_label, format_long_date_label, format_time_label, sydney_local_to_utc,
    week_start, AppointmentStatus,
};
use crate::error::AppError;
use chrono::{DateTime, Duration, NaiveDate, Utc};
use serde_json::json;
use sqlx::PgPool;
use uuid::Uuid;

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct AppointmentRecord {
    pub id: Uuid,
    pub client_id: Option<Uuid>,
    pub client_name: String,
    pub client_email: Option<String>,
    pub carer_name: String,
    pub service: String,
    pub service_slug: Option<String>,
    pub starts_at: DateTime<Utc>,
    pub duration_minutes: i32,
    pub suburb: String,
    pub status: String,
    pub notes: Option<String>,
}

#[derive(Debug, Clone)]
pub struct AppointmentDay {
    pub day: String,
    pub label: String,
    pub date: String,
    pub iso_date: NaiveDate,
}

pub struct AppointmentListResult {
    pub appointments: Vec<AppointmentRecord>,
    pub days: Vec<AppointmentDay>,
    pub week_label: String,
}

const APPOINTMENT_SELECT: &str = r#"
SELECT a.id,
       a.client_id,
       COALESCE(c.first_name || ' ' || c.last_name, 'Client') AS client_name,
       c.email AS client_email,
       COALESCE(k.name, 'Unassigned') AS carer_name,
       COALESCE(s.title, 'General support') AS service,
       s.slug AS service_slug,
       a.starts_at,
       a.duration_minutes,
       a.suburb,
       a.status,
       a.notes
FROM appointments a
LEFT JOIN clients c ON c.id = a.client_id
LEFT JOIN carers k ON k.id = a.carer_id
LEFT JOIN services s ON s.id = a.service_id
"#;

pub async fn list(
    pool: &PgPool,
    config: &Config,
    from: Option<NaiveDate>,
    to: Option<NaiveDate>,
    status: Option<AppointmentStatus>,
) -> Result<AppointmentListResult, AppError> {
    let tz = config.app_timezone;
    let today = Utc::now().with_timezone(&tz).date_naive();
    let monday = week_start(today);

    let (range_start, range_end, days_start, days_end) = match (from, to) {
        (None, None) => (
            monday,
            monday + Duration::days(6),
            monday,
            monday + Duration::days(4),
        ),
        (Some(start), None) => (
            start,
            start + Duration::days(6),
            start,
            start + Duration::days(4),
        ),
        (Some(start), Some(end)) => (start, end, start, end),
        (None, Some(end)) => {
            let start = week_start(end);
            let days_end = if end > start + Duration::days(4) {
                start + Duration::days(4)
            } else {
                end
            };
            (start, end, start, days_end)
        }
    };

    if range_end < range_start {
        return Err(AppError::validation("'to' date must be on or after 'from'."));
    }
    if (range_end - range_start).num_days() > 62 {
        return Err(AppError::validation("Date range cannot exceed 62 days."));
    }

    let start_utc = sydney_local_to_utc(range_start, 0, 0, tz)
        .ok_or_else(|| AppError::validation("Invalid start date."))?;
    let end_day = range_end + Duration::days(1);
    let end_utc = sydney_local_to_utc(end_day, 0, 0, tz)
        .ok_or_else(|| AppError::validation("Invalid end date."))?;

    let status_filter = status.map(|value| value.as_str().to_string());
    let sql = format!(
        r#"
        {APPOINTMENT_SELECT}
        WHERE a.starts_at >= $1
          AND a.starts_at < $2
          AND ($3::text IS NULL OR a.status = $3)
        ORDER BY a.starts_at ASC, a.id ASC
        "#
    );
    let appointments = sqlx::query_as::<_, AppointmentRecord>(&sql)
        .bind(start_utc)
        .bind(end_utc)
        .bind(status_filter)
        .fetch_all(pool)
        .await?;

    let mut days = Vec::new();
    let mut cursor = days_start;
    while cursor <= days_end && days.len() < 14 {
        days.push(AppointmentDay {
            day: cursor.format("%a").to_string(),
            label: cursor.format("%A").to_string(),
            date: cursor.format("%-d %b").to_string(),
            iso_date: cursor,
        });
        cursor += Duration::days(1);
    }

    let display_start = if from.is_some() { range_start } else { monday };
    let week_label = format!("Week of {}", display_start.format("%-d %b"));

    Ok(AppointmentListResult {
        appointments,
        days,
        week_label,
    })
}

async fn fetch_appointment(
    conn: &mut sqlx::PgConnection,
    id: Uuid,
) -> Result<AppointmentRecord, AppError> {
    let sql = format!("{APPOINTMENT_SELECT} WHERE a.id = $1 LIMIT 1");
    sqlx::query_as::<_, AppointmentRecord>(&sql)
        .bind(id)
        .fetch_optional(conn)
        .await?
        .ok_or_else(|| AppError::not_found("Appointment not found."))
}

pub async fn confirm(
    pool: &PgPool,
    config: &Config,
    id: Uuid,
    actor: &StaffUser,
) -> Result<(AppointmentRecord, bool), AppError> {
    let mut tx = pool.begin().await?;

    #[derive(sqlx::FromRow)]
    struct LockRow {
        status: String,
        starts_at: DateTime<Utc>,
        duration_minutes: i32,
        suburb: String,
        client_name: String,
        client_email: Option<String>,
        carer_name: String,
        service: String,
    }

    let row = sqlx::query_as::<_, LockRow>(
        r#"
        SELECT a.status,
               a.starts_at,
               a.duration_minutes,
               a.suburb,
               COALESCE(c.first_name || ' ' || c.last_name, 'Client') AS client_name,
               c.email AS client_email,
               COALESCE(k.name, 'Unassigned') AS carer_name,
               COALESCE(s.title, 'General support') AS service
        FROM appointments a
        LEFT JOIN clients c ON c.id = a.client_id
        LEFT JOIN carers k ON k.id = a.carer_id
        LEFT JOIN services s ON s.id = a.service_id
        WHERE a.id = $1
        FOR UPDATE OF a
        "#,
    )
    .bind(id)
    .fetch_optional(&mut *tx)
    .await?
    .ok_or_else(|| AppError::not_found("Appointment not found."))?;

    if row.status == "confirmed" {
        return Err(AppError::conflict("This visit is already confirmed."));
    }
    if row.status != "pending" {
        let label = AppointmentStatus::from_db(&row.status)
            .map(|status| status.label().to_string())
            .unwrap_or_else(|| row.status.clone());
        return Err(AppError::conflict(format!(
            "Visits marked {label} cannot be confirmed."
        )));
    }

    sqlx::query(
        r#"
        UPDATE appointments
        SET status = 'confirmed', updated_at = NOW()
        WHERE id = $1
        "#,
    )
    .bind(id)
    .execute(&mut *tx)
    .await?;

    sqlx::query(
        r#"
        INSERT INTO appointment_events (
            id, appointment_id, event_type, from_status, to_status, actor_staff_id
        )
        VALUES ($1, $2, 'confirmed', 'pending', 'confirmed', $3)
        "#,
    )
    .bind(Uuid::now_v7())
    .bind(id)
    .bind(actor.id)
    .execute(&mut *tx)
    .await?;

    let tz = config.app_timezone;
    let date_label = format_long_date_label(row.starts_at, tz);
    let time_label = format_time_label(row.starts_at, tz);
    let duration_label = format_duration_label(row.duration_minutes);

    let mut email_queued = false;
    if let Some(email) = row.client_email.as_deref() {
        let enqueued = enqueue_email(
            &mut tx,
            NewEmail {
                to_email: email.to_string(),
                to_name: Some(row.client_name.clone()),
                template_key: "appointment_confirmed".to_string(),
                subject: format!("Your visit is confirmed — {date_label} at {time_label}"),
                payload: json!({
                    "client_name": row.client_name,
                    "service": row.service,
                    "carer": row.carer_name,
                    "date_label": date_label,
                    "time_label": time_label,
                    "duration_label": duration_label,
                    "suburb": row.suburb,
                }),
                idempotency_key: format!("appointment:{id}:confirmed"),
                related_type: Some("appointment".to_string()),
                related_id: Some(id),
                max_attempts: config.email_max_attempts,
            },
        )
        .await?;
        email_queued = enqueued.is_some();
    }

    let appointment = fetch_appointment(&mut tx, id).await?;
    tx.commit().await?;

    Ok((appointment, email_queued))
}
