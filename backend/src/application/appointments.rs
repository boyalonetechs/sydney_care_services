use crate::application::auth::StaffUser;
use crate::application::catalog::{self, CarerRecord};
use crate::application::outbox::{enqueue_email, insert_notification, NewEmail};
use crate::application::portal;
use crate::config::Config;
use crate::domain::{
    format_duration_label, format_long_date_label, format_time_label, is_valid_email,
    sydney_local_to_utc, week_start, AppointmentStatus,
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

pub struct PublicAppointmentInput {
    pub first_name: String,
    pub last_name: String,
    pub email: String,
    pub phone: String,
    pub service: String,
    pub date: String,
    pub time: String,
    pub duration_minutes: Option<i32>,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct AppointmentRecord {
    pub id: Uuid,
    pub client_id: Option<Uuid>,
    pub client_name: String,
    pub client_email: Option<String>,
    pub client_phone: Option<String>,
    pub carer_id: Option<Uuid>,
    pub carer_name: String,
    pub service: String,
    pub service_slug: Option<String>,
    pub starts_at: DateTime<Utc>,
    pub duration_minutes: i32,
    pub suburb: String,
    pub status: String,
    pub rejection_reason: Option<String>,
    pub team_rejection_reason: Option<String>,
    pub notes: Option<String>,
    pub source: String,
    pub pending_request_id: Option<Uuid>,
    pub pending_request_kind: Option<String>,
    pub pending_request_preferred_at: Option<DateTime<Utc>>,
    pub pending_request_note: Option<String>,
    pub pending_request_status: Option<String>,
    pub pending_request_created_at: Option<DateTime<Utc>>,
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
       c.phone AS client_phone,
       a.carer_id,
       COALESCE(k.name, 'Unassigned') AS carer_name,
       COALESCE(s.title, 'General support') AS service,
       s.slug AS service_slug,
       a.starts_at,
       a.duration_minutes,
       a.suburb,
       a.status,
       a.rejection_reason,
       a.team_rejection_reason,
       a.notes,
       a.source,
       pr.id AS pending_request_id,
       pr.kind AS pending_request_kind,
       pr.preferred_starts_at AS pending_request_preferred_at,
       pr.note AS pending_request_note,
       pr.status AS pending_request_status,
       pr.created_at AS pending_request_created_at
FROM appointments a
LEFT JOIN clients c ON c.id = a.client_id
LEFT JOIN carers k ON k.id = a.carer_id
LEFT JOIN services s ON s.id = a.service_id
LEFT JOIN LATERAL (
    SELECT r.id, r.kind, r.preferred_starts_at, r.note, r.status, r.created_at
    FROM appointment_change_requests r
    WHERE r.appointment_id = a.id AND r.status = 'pending'
    ORDER BY r.created_at DESC
    LIMIT 1
) pr ON TRUE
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

    if let (Some(start), Some(end)) = (from, to) {
        if end < start {
            return Err(AppError::validation_fields(BTreeMap::from([(
                "to".to_string(),
                "'to' date must be on or after 'from'.".to_string(),
            )])));
        }
    }

    let start_utc = match from {
        Some(start) => Some(
            sydney_local_to_utc(start, 0, 0, tz)
                .ok_or_else(|| AppError::validation("Invalid start date."))?,
        ),
        None => None,
    };
    let end_utc = match to {
        Some(end) => Some(
            sydney_local_to_utc(end + Duration::days(1), 0, 0, tz)
                .ok_or_else(|| AppError::validation("Invalid end date."))?,
        ),
        None => None,
    };

    let status_filter = status.map(|value| value.as_str().to_string());
    let sql = format!(
        r#"
        {APPOINTMENT_SELECT}
        WHERE ($1::timestamptz IS NULL OR a.starts_at >= $1)
          AND ($2::timestamptz IS NULL OR a.starts_at < $2)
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

    // Calendar metadata remains available for callers that render week tabs.
    // Without date filters the appointment query returns every visit, while
    // the metadata anchors on the current week for backwards compatibility.
    let anchor_start = from.unwrap_or_else(|| to.map(week_start).unwrap_or(monday));
    let anchor_end = match (from, to) {
        (None, None) => monday + Duration::days(6),
        (Some(_), None) => anchor_start + Duration::days(6),
        (_, Some(end)) if end < anchor_start => anchor_start,
        (_, Some(end)) => end,
    };
    let days_end = if (anchor_end - anchor_start).num_days() > 13 {
        anchor_start + Duration::days(13)
    } else {
        anchor_end
    };

    let mut days = Vec::new();
    let mut cursor = anchor_start;
    while cursor <= days_end {
        days.push(AppointmentDay {
            day: cursor.format("%a").to_string(),
            label: cursor.format("%A").to_string(),
            date: cursor.format("%-d %b").to_string(),
            iso_date: cursor,
        });
        cursor += Duration::days(1);
    }

    let week_label = format!("Week of {}", anchor_start.format("%-d %b"));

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

pub(crate) async fn carer_has_conflict(
    conn: &mut sqlx::PgConnection,
    carer_id: Uuid,
    starts_at: DateTime<Utc>,
    duration_minutes: i32,
    exclude_appointment_id: Option<Uuid>,
) -> Result<bool, AppError> {
    let ends_at = starts_at + Duration::minutes(i64::from(duration_minutes));
    let conflict: bool = sqlx::query_scalar(
        r#"
        SELECT EXISTS (
            SELECT 1
            FROM appointments
            WHERE carer_id = $1
              AND status <> 'cancelled'
              AND ($4::uuid IS NULL OR id <> $4)
              AND starts_at < $3
              AND starts_at + (duration_minutes * INTERVAL '1 minute') > $2
        )
        "#,
    )
    .bind(carer_id)
    .bind(starts_at)
    .bind(ends_at)
    .bind(exclude_appointment_id)
    .fetch_one(&mut *conn)
    .await?;
    Ok(conflict)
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

    if status == AppointmentStatus::Confirmed
        && carer_id.is_none()
        && !errors.contains_key("carer_id")
    {
        errors.insert(
            "carer_id".to_string(),
            "Select an available carer before confirming.".to_string(),
        );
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

    let mut assigned_carer_name: Option<String> = None;
    if let Some(id) = carer_id {
        let name: Option<String> = sqlx::query_scalar(
            "SELECT name FROM carers WHERE id = $1 AND is_active = TRUE FOR UPDATE",
        )
        .bind(id)
        .fetch_optional(&mut *tx)
        .await?;
        let Some(name) = name else {
            return Err(AppError::validation_fields(BTreeMap::from([(
                "carer_id".to_string(),
                "Selected carer is not available.".to_string(),
            )])));
        };
        if carer_has_conflict(&mut tx, id, starts_at, duration_minutes, None).await? {
            return Err(AppError::validation_fields(BTreeMap::from([(
                "carer_id".to_string(),
                "Selected carer already has another visit at this time.".to_string(),
            )])));
        }
        assigned_carer_name = Some(name);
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
            suburb, status, notes, source
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'admin')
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
                        "carer": assigned_carer_name.as_deref().unwrap_or("Unassigned"),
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

pub async fn create_public(
    pool: &PgPool,
    config: &Config,
    input: PublicAppointmentInput,
) -> Result<(AppointmentRecord, bool), AppError> {
    let mut errors = BTreeMap::new();

    let first_name = input.first_name.trim().to_string();
    if first_name.is_empty() {
        errors.insert(
            "first_name".to_string(),
            "First name is required.".to_string(),
        );
    } else if first_name.chars().count() > 100 {
        errors.insert(
            "first_name".to_string(),
            "First name must be 100 characters or fewer.".to_string(),
        );
    }

    let last_name = input.last_name.trim().to_string();
    if last_name.is_empty() {
        errors.insert(
            "last_name".to_string(),
            "Last name is required.".to_string(),
        );
    } else if last_name.chars().count() > 100 {
        errors.insert(
            "last_name".to_string(),
            "Last name must be 100 characters or fewer.".to_string(),
        );
    }

    let email = input.email.trim().to_lowercase();
    if email.is_empty() {
        errors.insert("email".to_string(), "Email is required.".to_string());
    } else if !is_valid_email(&email) {
        errors.insert(
            "email".to_string(),
            "Must be a valid email address.".to_string(),
        );
    }

    let phone = input.phone.trim().to_string();
    if phone.is_empty() {
        errors.insert("phone".to_string(), "Phone number is required.".to_string());
    } else if phone.chars().count() > 40 {
        errors.insert(
            "phone".to_string(),
            "Phone number must be 40 characters or fewer.".to_string(),
        );
    }

    let service_query = input.service.trim().to_string();
    if service_query.is_empty() {
        errors.insert("service".to_string(), "Choose a service.".to_string());
    }

    let today = Utc::now().with_timezone(&config.app_timezone).date_naive();
    let date = NaiveDate::parse_from_str(input.date.trim(), "%Y-%m-%d").ok();
    match date {
        None => {
            errors.insert("date".to_string(), "Choose a preferred day.".to_string());
        }
        Some(value) if value < today => {
            errors.insert(
                "date".to_string(),
                "Choose today or a future date.".to_string(),
            );
        }
        Some(_) => {}
    }

    let time_text = input.time.trim();
    let time = NaiveTime::parse_from_str(time_text, "%H:%M")
        .or_else(|_| NaiveTime::parse_from_str(time_text, "%H:%M:%S"))
        .ok();
    if time.is_none() {
        errors.insert("time".to_string(), "Choose a preferred time.".to_string());
    }

    let duration_minutes = input.duration_minutes.unwrap_or(60);
    if !(30..=480).contains(&duration_minutes) {
        errors.insert(
            "duration_minutes".to_string(),
            "Visit length must be between 30 minutes and 8 hours.".to_string(),
        );
    }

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

    let starts_at = match (date, time) {
        (Some(date), Some(time)) => {
            match sydney_local_to_utc(date, time.hour(), time.minute(), config.app_timezone) {
                Some(value) => Some(value),
                None => {
                    errors.insert(
                        "date".to_string(),
                        "That date and time is not valid in Sydney.".to_string(),
                    );
                    None
                }
            }
        }
        _ => None,
    };
    if let Some(value) = starts_at {
        if value <= Utc::now() {
            errors.insert(
                "time".to_string(),
                "Choose a future date and time.".to_string(),
            );
        }
    }

    if !errors.is_empty() {
        return Err(AppError::validation_fields(errors));
    }

    let starts_at = starts_at.expect("validated booking start");
    let full_name = format!("{first_name} {last_name}").trim().to_string();

    let mut tx = pool.begin().await?;

    let service_row: Option<(Uuid, String)> = sqlx::query_as(
        r#"
        SELECT id, title
        FROM services
        WHERE is_active = TRUE
          AND (slug = $1 OR lower(title) = lower($1))
        LIMIT 1
        "#,
    )
    .bind(&service_query)
    .fetch_optional(&mut *tx)
    .await?;
    let (service_id, service_title) = service_row.ok_or_else(|| {
        AppError::validation_fields(BTreeMap::from([(
            "service".to_string(),
            "Choose a valid service.".to_string(),
        )]))
    })?;

    #[derive(sqlx::FromRow)]
    struct ExistingClient {
        id: Uuid,
        first_name: String,
        last_name: String,
        phone: Option<String>,
        suburb: String,
    }

    let existing_client = sqlx::query_as::<_, ExistingClient>(
        r#"
        SELECT id, first_name, last_name, phone, suburb
        FROM clients
        WHERE lower(email) = $1
        ORDER BY created_at ASC, id ASC
        LIMIT 1
        FOR UPDATE
        "#,
    )
    .bind(&email)
    .fetch_optional(&mut *tx)
    .await?;

    let (client_id, client_name, suburb) = if let Some(client) = existing_client {
        if client
            .phone
            .as_deref()
            .map(str::trim)
            .unwrap_or("")
            .is_empty()
        {
            sqlx::query("UPDATE clients SET phone = $2, updated_at = NOW() WHERE id = $1")
                .bind(client.id)
                .bind(&phone)
                .execute(&mut *tx)
                .await?;
        }
        let name = format!("{} {}", client.first_name, client.last_name)
            .trim()
            .to_string();
        let suburb = if client.suburb.trim().is_empty() {
            "Sydney".to_string()
        } else {
            client.suburb
        };
        (client.id, name, suburb)
    } else {
        let client_id = Uuid::now_v7();
        sqlx::query(
            r#"
            INSERT INTO clients (
                id, first_name, last_name, email, phone, suburb, service_id,
                status, joined_at
            )
            VALUES ($1, $2, $3, $4, $5, 'Sydney', $6, 'new', NOW())
            "#,
        )
        .bind(client_id)
        .bind(&first_name)
        .bind(&last_name)
        .bind(&email)
        .bind(&phone)
        .bind(service_id)
        .execute(&mut *tx)
        .await?;
        (client_id, full_name.clone(), "Sydney".to_string())
    };

    let appointment_id = Uuid::now_v7();
    sqlx::query(
        r#"
        INSERT INTO appointments (
            id, client_id, carer_id, service_id, starts_at, duration_minutes,
            suburb, status, notes, source
        )
        VALUES ($1, $2, NULL, $3, $4, $5, $6, 'pending', $7, 'public')
        "#,
    )
    .bind(appointment_id)
    .bind(client_id)
    .bind(service_id)
    .bind(starts_at)
    .bind(duration_minutes)
    .bind(&suburb)
    .bind(&notes)
    .execute(&mut *tx)
    .await?;

    sqlx::query(
        r#"
        INSERT INTO appointment_events (
            id, appointment_id, event_type, from_status, to_status, actor_staff_id
        )
        VALUES ($1, $2, 'created', NULL, 'pending', NULL)
        "#,
    )
    .bind(Uuid::now_v7())
    .bind(appointment_id)
    .execute(&mut *tx)
    .await?;

    let tz = config.app_timezone;
    let date_label = format_long_date_label(starts_at, tz);
    let time_label = format_time_label(starts_at, tz);
    let duration_label = format_duration_label(duration_minutes);
    let staff_note = notes.clone().unwrap_or_default();

    insert_notification(
        &mut tx,
        "appointment",
        "New appointment booking",
        &format!("{client_name} · {service_title} · {date_label}, {time_label} · {phone}"),
        Some("appointment"),
        Some(appointment_id),
    )
    .await?;

    let enqueued = enqueue_email(
        &mut tx,
        NewEmail {
            to_email: email.clone(),
            to_name: Some(client_name.clone()),
            template_key: "appointment_request_received".to_string(),
            subject: format!(
                "We've received your appointment request — {date_label} at {time_label}"
            ),
            payload: json!({
                "client_name": client_name,
                "service": service_title,
                "suburb": suburb,
                "phone": phone,
                "date_label": date_label,
                "time_label": time_label,
                "duration_label": duration_label,
                "note": staff_note,
            }),
            idempotency_key: format!("appointment:{appointment_id}:requested"),
            related_type: Some("appointment".to_string()),
            related_id: Some(appointment_id),
            max_attempts: config.email_max_attempts,
        },
    )
    .await?;

    enqueue_email(
        &mut tx,
        NewEmail {
            to_email: config.staff_notification_email.clone(),
            to_name: Some("Sydney Care team".to_string()),
            template_key: "staff_new_appointment".to_string(),
            subject: format!(
                "New appointment booking: {client_name} — {date_label} at {time_label}"
            ),
            payload: json!({
                "client_name": client_name,
                "phone": phone,
                "email": email,
                "service": service_title,
                "suburb": suburb,
                "date_label": date_label,
                "time_label": time_label,
                "duration_label": duration_label,
                "note": staff_note,
            }),
            idempotency_key: format!("appointment:{appointment_id}:staff-new"),
            related_type: Some("appointment".to_string()),
            related_id: Some(appointment_id),
            max_attempts: config.email_max_attempts,
        },
    )
    .await?;

    let appointment = fetch_appointment(&mut tx, appointment_id).await?;
    tx.commit().await?;

    Ok((appointment, enqueued.is_some()))
}

pub async fn confirm(
    pool: &PgPool,
    config: &Config,
    id: Uuid,
    carer_id: Option<String>,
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
               COALESCE(s.title, 'General support') AS service
        FROM appointments a
        LEFT JOIN clients c ON c.id = a.client_id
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

    let selected_carer_id = match carer_id
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
    {
        Some(value) => Uuid::parse_str(value).map_err(|_| {
            AppError::validation_fields(BTreeMap::from([(
                "carer_id".to_string(),
                "Select a valid carer.".to_string(),
            )]))
        })?,
        None => {
            return Err(AppError::validation_fields(BTreeMap::from([(
                "carer_id".to_string(),
                "Select an available carer before confirming.".to_string(),
            )])))
        }
    };

    let carer_name: Option<String> = sqlx::query_scalar(
        "SELECT name FROM carers WHERE id = $1 AND is_active = TRUE FOR UPDATE",
    )
    .bind(selected_carer_id)
    .fetch_optional(&mut *tx)
    .await?;
    let Some(carer_name) = carer_name else {
        return Err(AppError::validation_fields(BTreeMap::from([(
            "carer_id".to_string(),
            "Selected carer is not available.".to_string(),
        )])));
    };

    if carer_has_conflict(
        &mut tx,
        selected_carer_id,
        row.starts_at,
        row.duration_minutes,
        Some(id),
    )
    .await?
    {
        return Err(AppError::validation_fields(BTreeMap::from([(
            "carer_id".to_string(),
            "Selected carer already has another visit at this time.".to_string(),
        )])));
    }

    sqlx::query(
        r#"
        UPDATE appointments
        SET status = 'confirmed',
            carer_id = $2,
            rejection_reason = NULL,
            team_rejection_reason = NULL,
            updated_at = NOW()
        WHERE id = $1
        "#,
    )
    .bind(id)
    .bind(selected_carer_id)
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
            "{} · {} · {date_label}, {time_label} · {}",
            row.client_name, row.service, carer_name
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
                    "carer": carer_name,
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

pub async fn reject(
    pool: &PgPool,
    config: &Config,
    id: Uuid,
    reason: &str,
    actor: &StaffUser,
) -> Result<(AppointmentRecord, bool), AppError> {
    let reason = reason.trim().to_string();
    let mut errors = BTreeMap::new();
    if reason.is_empty() {
        errors.insert(
            "reason".to_string(),
            "Enter a reason for rejecting this appointment.".to_string(),
        );
    } else if reason.chars().count() > 1000 {
        errors.insert(
            "reason".to_string(),
            "Reason must be 1000 characters or fewer.".to_string(),
        );
    }
    if !errors.is_empty() {
        return Err(AppError::validation_fields(errors));
    }

    let mut tx = pool.begin().await?;

    #[derive(sqlx::FromRow)]
    struct RejectRow {
        status: String,
        starts_at: DateTime<Utc>,
        duration_minutes: i32,
        suburb: String,
        client_id: Option<Uuid>,
        client_name: String,
        client_email: Option<String>,
        service: String,
    }

    let row = sqlx::query_as::<_, RejectRow>(
        r#"
        SELECT a.status,
               a.starts_at,
               a.duration_minutes,
               a.suburb,
               a.client_id,
               COALESCE(c.first_name || ' ' || c.last_name, 'Client') AS client_name,
               c.email AS client_email,
               COALESCE(s.title, 'General support') AS service
        FROM appointments a
        LEFT JOIN clients c ON c.id = a.client_id
        LEFT JOIN services s ON s.id = a.service_id
        WHERE a.id = $1
        FOR UPDATE OF a
        "#,
    )
    .bind(id)
    .fetch_optional(&mut *tx)
    .await?
    .ok_or_else(|| AppError::not_found("Appointment not found."))?;

    if row.status != "pending" {
        let label = AppointmentStatus::from_db(&row.status)
            .map(|status| status.label().to_string())
            .unwrap_or_else(|| row.status.clone());
        return Err(AppError::conflict(format!(
            "Visits marked {label} cannot be rejected."
        )));
    }

    sqlx::query(
        r#"
        UPDATE appointments
        SET status = 'cancelled',
            rejection_reason = $2,
            updated_at = NOW()
        WHERE id = $1
        "#,
    )
    .bind(id)
    .bind(&reason)
    .execute(&mut *tx)
    .await?;

    sqlx::query(
        r#"
        INSERT INTO appointment_events (
            id, appointment_id, event_type, from_status, to_status, actor_staff_id
        )
        VALUES ($1, $2, 'rejected', 'pending', 'cancelled', $3)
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
        "Appointment rejected",
        &format!(
            "{} · {} · {date_label}, {time_label} · Reason: {reason}",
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
                template_key: "appointment_rejected".to_string(),
                subject: format!(
                    "Update on your appointment request — {date_label} at {time_label}"
                ),
                payload: json!({
                    "client_name": row.client_name,
                    "service": row.service,
                    "date_label": date_label,
                    "time_label": time_label,
                    "duration_label": duration_label,
                    "suburb": row.suburb,
                    "reason": reason,
                }),
                idempotency_key: format!("appointment:{id}:rejected"),
                related_type: Some("appointment".to_string()),
                related_id: Some(id),
                max_attempts: config.email_max_attempts,
            },
        )
        .await?;
        email_queued = enqueued.is_some();
    }

    portal::log_audit(
        &mut tx,
        None,
        row.client_id,
        "appointment_rejected",
        json!({
            "appointment_id": id,
            "reason": reason,
            "actor_staff_id": actor.id,
        }),
    )
    .await?;

    let appointment = fetch_appointment(&mut tx, id).await?;
    tx.commit().await?;

    Ok((appointment, email_queued))
}

/// Approves or declines a pending portal change request. Approving a
/// cancellation cancels the visit; approving a reschedule moves the visit to
/// the requested date/time. The client is notified through the outbox.
pub async fn resolve_change_request(
    pool: &PgPool,
    config: &Config,
    appointment_id: Uuid,
    request_id: Uuid,
    action: &str,
    actor: &StaffUser,
) -> Result<(AppointmentRecord, bool), AppError> {
    let approve = match action.trim().to_ascii_lowercase().as_str() {
        "approve" | "approved" | "accept" | "accepted" => true,
        "decline" | "declined" | "reject" | "rejected" => false,
        _ => {
            return Err(AppError::validation_fields(BTreeMap::from([(
                "action".to_string(),
                "Choose approve or decline.".to_string(),
            )])))
        }
    };

    let mut tx = pool.begin().await?;

    #[derive(sqlx::FromRow)]
    struct RequestRow {
        kind: String,
        preferred_starts_at: Option<DateTime<Utc>>,
        request_status: String,
        client_account_id: Option<Uuid>,
        appointment_status: String,
        starts_at: DateTime<Utc>,
        duration_minutes: i32,
        suburb: String,
        client_id: Option<Uuid>,
        client_name: String,
        client_email: Option<String>,
        account_first_name: Option<String>,
        service: String,
        carer: String,
    }

    let row = sqlx::query_as::<_, RequestRow>(
        r#"
        SELECT r.kind,
               r.preferred_starts_at,
               r.status AS request_status,
               r.client_account_id,
               a.status AS appointment_status,
               a.starts_at,
               a.duration_minutes,
               a.suburb,
               a.client_id,
               COALESCE(c.first_name || ' ' || c.last_name, 'Client') AS client_name,
               c.email AS client_email,
               ca.first_name AS account_first_name,
               COALESCE(s.title, 'General support') AS service,
               COALESCE(k.name, 'Unassigned') AS carer
        FROM appointment_change_requests r
        JOIN appointments a ON a.id = r.appointment_id
        LEFT JOIN clients c ON c.id = a.client_id
        LEFT JOIN client_accounts ca ON ca.id = r.client_account_id
        LEFT JOIN services s ON s.id = a.service_id
        LEFT JOIN carers k ON k.id = a.carer_id
        WHERE r.id = $1 AND r.appointment_id = $2
        FOR UPDATE OF r, a
        "#,
    )
    .bind(request_id)
    .bind(appointment_id)
    .fetch_optional(&mut *tx)
    .await?
    .ok_or_else(|| AppError::not_found("Change request not found."))?;

    if row.request_status != "pending" {
        return Err(AppError::conflict(
            "This change request has already been resolved.",
        ));
    }
    if approve && matches!(row.appointment_status.as_str(), "completed" | "cancelled") {
        return Err(AppError::conflict("This visit can no longer be changed."));
    }

    let resolved_status = if approve { "approved" } else { "declined" };
    sqlx::query(
        r#"
        UPDATE appointment_change_requests
        SET status = $2, reviewed_by_staff_id = $3, reviewed_at = NOW(), updated_at = NOW()
        WHERE id = $1
        "#,
    )
    .bind(request_id)
    .bind(resolved_status)
    .bind(actor.id)
    .execute(&mut *tx)
    .await?;

    let tz = config.app_timezone;
    let previous_date_label = format_long_date_label(row.starts_at, tz);
    let previous_time_label = format_time_label(row.starts_at, tz);
    let duration_label = format_duration_label(row.duration_minutes);
    let first_name = row.account_first_name.clone().unwrap_or_else(|| {
        row.client_name
            .split_whitespace()
            .next()
            .unwrap_or("there")
            .to_string()
    });
    let portal_url = format!("{}/portal", config.app_base_url.trim_end_matches('/'));

    let mut email_queued = false;
    if approve {
        match row.kind.as_str() {
            "cancellation" => {
                sqlx::query(
                    "UPDATE appointments SET status = 'cancelled', updated_at = NOW() WHERE id = $1",
                )
                .bind(appointment_id)
                .execute(&mut *tx)
                .await?;
                sqlx::query(
                    r#"
                    INSERT INTO appointment_events (
                        id, appointment_id, event_type, from_status, to_status, actor_staff_id
                    )
                    VALUES ($1, $2, 'change_request_cancelled', $3, 'cancelled', $4)
                    "#,
                )
                .bind(Uuid::now_v7())
                .bind(appointment_id)
                .bind(&row.appointment_status)
                .bind(actor.id)
                .execute(&mut *tx)
                .await?;

                if let Some(email) = row.client_email.as_deref() {
                    email_queued = enqueue_email(
                        &mut tx,
                        NewEmail {
                            to_email: email.to_string(),
                            to_name: Some(row.client_name.clone()),
                            template_key: "portal_cancellation_confirmed".to_string(),
                            subject: format!(
                                "Your visit on {previous_date_label} has been cancelled"
                            ),
                            payload: json!({
                                "first_name": first_name,
                                "service": row.service,
                                "carer": row.carer,
                                "date_label": previous_date_label,
                                "time_label": previous_time_label,
                                "portal_url": portal_url,
                            }),
                            idempotency_key: format!("change_request:{request_id}:resolved"),
                            related_type: Some("appointment_change_request".to_string()),
                            related_id: Some(request_id),
                            max_attempts: config.email_max_attempts,
                        },
                    )
                    .await?
                    .is_some();
                }
            }
            "reschedule" => {
                let new_starts_at = row.preferred_starts_at.ok_or_else(|| {
                    AppError::conflict("This reschedule request is missing a preferred time.")
                })?;
                sqlx::query(
                    "UPDATE appointments SET starts_at = $2, updated_at = NOW() WHERE id = $1",
                )
                .bind(appointment_id)
                .bind(new_starts_at)
                .execute(&mut *tx)
                .await?;
                sqlx::query(
                    r#"
                    INSERT INTO appointment_events (
                        id, appointment_id, event_type, from_status, to_status, actor_staff_id
                    )
                    VALUES ($1, $2, 'change_request_rescheduled', $3, $3, $4)
                    "#,
                )
                .bind(Uuid::now_v7())
                .bind(appointment_id)
                .bind(&row.appointment_status)
                .bind(actor.id)
                .execute(&mut *tx)
                .await?;

                let new_date_label = format_long_date_label(new_starts_at, tz);
                let new_time_label = format_time_label(new_starts_at, tz);
                if let Some(email) = row.client_email.as_deref() {
                    email_queued = enqueue_email(
                        &mut tx,
                        NewEmail {
                            to_email: email.to_string(),
                            to_name: Some(row.client_name.clone()),
                            template_key: "portal_reschedule_confirmed".to_string(),
                            subject: format!(
                                "Your visit has been rescheduled to {new_date_label} at {new_time_label}"
                            ),
                            payload: json!({
                                "first_name": first_name,
                                "service": row.service,
                                "carer": row.carer,
                                "previous_date_label": previous_date_label,
                                "previous_time_label": previous_time_label,
                                "new_date_label": new_date_label,
                                "new_time_label": new_time_label,
                                "duration_label": duration_label,
                                "suburb": row.suburb,
                                "portal_url": portal_url,
                            }),
                            idempotency_key: format!("change_request:{request_id}:resolved"),
                            related_type: Some("appointment_change_request".to_string()),
                            related_id: Some(request_id),
                            max_attempts: config.email_max_attempts,
                        },
                    )
                    .await?
                    .is_some();
                }
            }
            _ => {}
        }
    } else {
        sqlx::query(
            r#"
            INSERT INTO appointment_events (
                id, appointment_id, event_type, from_status, to_status, actor_staff_id
            )
            VALUES ($1, $2, 'change_request_declined', $3, $3, $4)
            "#,
        )
        .bind(Uuid::now_v7())
        .bind(appointment_id)
        .bind(&row.appointment_status)
        .bind(actor.id)
        .execute(&mut *tx)
        .await?;

        if let Some(email) = row.client_email.as_deref() {
            let kind_label = if row.kind == "reschedule" {
                "Reschedule"
            } else {
                "Cancellation"
            };
            email_queued = enqueue_email(
                &mut tx,
                NewEmail {
                    to_email: email.to_string(),
                    to_name: Some(row.client_name.clone()),
                    template_key: "portal_change_declined".to_string(),
                    subject: format!(
                        "Update on your {kind_label} request for {previous_date_label}"
                    ),
                    payload: json!({
                        "first_name": first_name,
                        "kind_label": kind_label,
                        "service": row.service,
                        "date_label": previous_date_label,
                        "time_label": previous_time_label,
                        "portal_url": portal_url,
                    }),
                    idempotency_key: format!("change_request:{request_id}:resolved"),
                    related_type: Some("appointment_change_request".to_string()),
                    related_id: Some(request_id),
                    max_attempts: config.email_max_attempts,
                },
            )
            .await?
            .is_some();
        }
    }

    portal::log_audit(
        &mut tx,
        row.client_account_id,
        row.client_id,
        "change_request_resolved",
        json!({
            "appointment_id": appointment_id,
            "request_id": request_id,
            "kind": row.kind,
            "resolution": resolved_status,
        }),
    )
    .await?;

    let appointment = fetch_appointment(&mut tx, appointment_id).await?;
    tx.commit().await?;

    Ok((appointment, email_queued))
}
