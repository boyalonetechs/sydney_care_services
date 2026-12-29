use crate::application::auth::StaffUser;
use crate::application::catalog::{self, CarerRecord};
use crate::application::outbox::{enqueue_email, insert_notification, NewEmail};
use crate::config::Config;
use crate::domain::{
    format_duration_label, format_long_date_label, format_time_label, sydney_local_to_utc,
    week_start, AppointmentStatus,
};
use crate::error::AppError;
use chrono::{DateTime, Duration, NaiveDate, NaiveTime, Timelike, Utc};
use serde_json::json;
use sqlx::PgPool;
use std::collections::BTreeMap;
use uuid::Uuid;

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct AppointmentClientOption {
    pub id: Uuid,
    pub first_name: String,
    pub last_name: String,
    pub suburb: String,
    pub service_id: Option<Uuid>,
    pub service: String,
}

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct AppointmentServiceOption {
    pub id: Uuid,
    pub title: String,
}

pub struct AppointmentOptions {
    pub clients: Vec<AppointmentClientOption>,
    pub carers: Vec<CarerRecord>,
    pub services: Vec<AppointmentServiceOption>,
}

pub struct CreateAppointmentInput {
    pub client_id: String,
    pub carer_id: Option<String>,
    pub service_id: Option<String>,
    pub date: String,
    pub time: String,
    pub duration_minutes: Option<i32>,
    pub notes: Option<String>,
    pub status: Option<String>,
}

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
        return Err(AppError::validation(
            "'to' date must be on or after 'from'.",
        ));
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

pub async fn options(pool: &PgPool) -> Result<AppointmentOptions, AppError> {
    let clients = sqlx::query_as::<_, AppointmentClientOption>(
        r#"
        SELECT c.id,
               c.first_name,
               c.last_name,
               c.suburb,
               c.service_id,
               COALESCE(s.title, 'General support') AS service
        FROM clients c
        LEFT JOIN services s ON s.id = c.service_id
        ORDER BY c.first_name ASC, c.last_name ASC, c.id ASC
        "#,
    )
    .fetch_all(pool)
    .await?;

    let carers = catalog::list_carers(pool).await?;

    let services = sqlx::query_as::<_, AppointmentServiceOption>(
        r#"
        SELECT id, title
        FROM services
        WHERE is_active = TRUE
        ORDER BY number ASC
        "#,
    )
    .fetch_all(pool)
    .await?;

    Ok(AppointmentOptions {
        clients,
        carers,
        services,
    })
}

pub async fn create(
    pool: &PgPool,
    config: &Config,
    input: CreateAppointmentInput,
    actor: &StaffUser,
) -> Result<(AppointmentRecord, bool), AppError> {
    let mut errors = BTreeMap::new();

    let client_id = Uuid::parse_str(input.client_id.trim()).ok();
    if client_id.is_none() {
        errors.insert("client_id".to_string(), "Select a client.".to_string());
    }

    let carer_id = match input
        .carer_id
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
    {
        None => None,
        Some(value) => match Uuid::parse_str(value) {
            Ok(id) => Some(id),
            Err(_) => {
                errors.insert("carer_id".to_string(), "Select a valid carer.".to_string());
                None
            }
        },
    };

    let service_id = match input
        .service_id
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
    {
        None => None,
        Some(value) => match Uuid::parse_str(value) {
            Ok(id) => Some(id),
            Err(_) => {
                errors.insert(
                    "service_id".to_string(),
                    "Select a valid service.".to_string(),
                );
                None
            }
        },
    };

    let date = NaiveDate::parse_from_str(input.date.trim(), "%Y-%m-%d").ok();
    if date.is_none() {
        errors.insert("date".to_string(), "Choose a valid date.".to_string());
    }

    let time_text = input.time.trim();
    let time = NaiveTime::parse_from_str(time_text, "%H:%M")
        .or_else(|_| NaiveTime::parse_from_str(time_text, "%H:%M:%S"))
        .ok();
    if time.is_none() {
        errors.insert(
            "time".to_string(),
            "Choose a valid time (HH:MM).".to_string(),
        );
    }

    let duration_minutes = input.duration_minutes.unwrap_or(60);
    if !(15..=720).contains(&duration_minutes) {
        errors.insert(
            "duration_minutes".to_string(),
            "Duration must be between 15 minutes and 12 hours.".to_string(),
        );
    }

    let status = match input
        .status
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
    {
        None => AppointmentStatus::Confirmed,
        Some(value) => match AppointmentStatus::parse_lenient(value) {
            Some(status) => status,
            None => {
                errors.insert(
                    "status".to_string(),
                    "Select a valid appointment status.".to_string(),
                );
                AppointmentStatus::Confirmed
            }
        },
    };

    let notes = input
        .notes
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty());
    if let Some(value) = &notes {
        if value.chars().count() > 5000 {
            errors.insert(
                "notes".to_string(),
                "Notes must be 5000 characters or fewer.".to_string(),
            );
        }
    }

    if !errors.is_empty() {
        return Err(AppError::validation_fields(errors));
    }

    let client_id = client_id.expect("validated client id");
    let date = date.expect("validated date");
    let time = time.expect("validated time");
    let starts_at = sydney_local_to_utc(date, time.hour(), time.minute(), config.app_timezone)
        .ok_or_else(|| AppError::validation("That date and time is not valid in Sydney."))?;

    let mut tx = pool.begin().await?;

    #[derive(sqlx::FromRow)]
    struct ClientRow {
        first_name: String,
        last_name: String,
        email: Option<String>,
        suburb: String,
        service_id: Option<Uuid>,
    }

    let client = sqlx::query_as::<_, ClientRow>(
        r#"
        SELECT first_name, last_name, email, suburb, service_id
        FROM clients
        WHERE id = $1
        FOR UPDATE
        "#,
    )
    .bind(client_id)
    .fetch_optional(&mut *tx)
    .await?
    .ok_or_else(|| {
        AppError::validation_fields(BTreeMap::from([(
            "client_id".to_string(),
            "Selected client no longer exists.".to_string(),
        )]))
    })?;

    if let Some(id) = carer_id {
        let exists: bool = sqlx::query_scalar(
            "SELECT EXISTS(SELECT 1 FROM carers WHERE id = $1 AND is_active = TRUE)",
        )
        .bind(id)
        .fetch_one(&mut *tx)
        .await?;
        if !exists {
            return Err(AppError::validation_fields(BTreeMap::from([(
                "carer_id".to_string(),
                "Selected carer is not available.".to_string(),
            )])));
        }
    }

    let resolved_service_id = service_id.or(client.service_id);
    let service_title = if let Some(id) = resolved_service_id {
        let title: Option<String> =
            sqlx::query_scalar("SELECT title FROM services WHERE id = $1 AND is_active = TRUE")
                .bind(id)
                .fetch_optional(&mut *tx)
                .await?;
        match title {
            Some(title) => title,
            None if service_id.is_some() => {
                return Err(AppError::validation_fields(BTreeMap::from([(
                    "service_id".to_string(),
                    "Selected service is not available.".to_string(),
                )])));
            }
            None => "General support".to_string(),
        }
    } else {
        "General support".to_string()
    };

    let appointment_id = Uuid::now_v7();
    sqlx::query(
        r#"
        INSERT INTO appointments (
            id, client_id, carer_id, service_id, starts_at, duration_minutes,
            suburb, status, notes
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        "#,
    )
    .bind(appointment_id)
    .bind(client_id)
    .bind(carer_id)
    .bind(resolved_service_id)
    .bind(starts_at)
    .bind(duration_minutes)
    .bind(&client.suburb)
    .bind(status.as_str())
    .bind(&notes)
    .execute(&mut *tx)
    .await?;

    sqlx::query(
        r#"
        INSERT INTO appointment_events (
            id, appointment_id, event_type, from_status, to_status, actor_staff_id
        )
        VALUES ($1, $2, 'created', NULL, $3, $4)
        "#,
    )
    .bind(Uuid::now_v7())
    .bind(appointment_id)
    .bind(status.as_str())
    .bind(actor.id)
    .execute(&mut *tx)
    .await?;

    let client_name = format!("{} {}", client.first_name, client.last_name)
        .trim()
        .to_string();
    let tz = config.app_timezone;
    let date_label = format_long_date_label(starts_at, tz);
    let time_label = format_time_label(starts_at, tz);
    insert_notification(
        &mut tx,
        "appointment",
        "New visit scheduled",
        &format!("{client_name} · {service_title} · {date_label}, {time_label}"),
        Some("appointment"),
        Some(appointment_id),
    )
    .await?;

    let duration_label = format_duration_label(duration_minutes);
    let mut email_queued = false;
    if status == AppointmentStatus::Confirmed {
        if let Some(email) = client.email.as_deref() {
            let enqueued = enqueue_email(
                &mut tx,
                NewEmail {
                    to_email: email.to_string(),
                    to_name: Some(client_name.clone()),
                    template_key: "appointment_confirmed".to_string(),
                    subject: format!("Your visit is confirmed — {date_label} at {time_label}"),
                    payload: json!({
                        "client_name": client_name,
                        "service": service_title,
                        "carer": carer_id.map(|_| "Assigned carer").unwrap_or("Unassigned"),
                        "date_label": date_label,
                        "time_label": time_label,
                        "duration_label": duration_label,
                        "suburb": client.suburb,
                    }),
                    idempotency_key: format!("appointment:{appointment_id}:confirmed"),
                    related_type: Some("appointment".to_string()),
                    related_id: Some(appointment_id),
                    max_attempts: config.email_max_attempts,
                },
            )
            .await?;
            email_queued = enqueued.is_some();
        }
    }

    let appointment = fetch_appointment(&mut tx, appointment_id).await?;
    tx.commit().await?;

    Ok((appointment, email_queued))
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

    insert_notification(
        &mut tx,
        "appointment",
        "Visit confirmed",
        &format!(
            "{} · {} · {date_label}, {time_label}",
            row.client_name, row.service
        ),
        Some("appointment"),
        Some(id),
    )
    .await?;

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
