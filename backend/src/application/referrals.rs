use crate::application::auth::StaffUser;
use crate::application::outbox::{enqueue_email, insert_notification, NewEmail};
use crate::config::Config;
use crate::domain::{is_valid_email, ReferralStatus};
use crate::error::AppError;
use chrono::{DateTime, Utc};
use serde_json::{json, Value};
use sqlx::{PgConnection, PgPool};
use std::collections::BTreeMap;
use uuid::Uuid;

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct ReferralRecord {
    pub id: Uuid,
    pub reference: String,
    pub client_name: String,
    pub phone: String,
    pub contact_email: Option<String>,
    pub suburb: String,
    pub service_id: Option<Uuid>,
    pub service: Option<String>,
    pub service_slug: Option<String>,
    pub referrer: String,
    pub received_at: DateTime<Utc>,
    pub status: String,
    pub note: String,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct ReferralEventRecord {
    pub id: Uuid,
    pub event_type: String,
    pub from_status: Option<String>,
    pub to_status: Option<String>,
    pub metadata: Value,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct ReferralMessageRecord {
    pub id: Uuid,
    pub body: String,
    pub emailed_to: Option<String>,
    pub created_at: DateTime<Utc>,
    pub sender_name: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ReferralSource {
    PublicReferral,
    AppointmentRequest,
    Admin,
}

impl ReferralSource {
    pub fn as_str(&self) -> &'static str {
        match self {
            ReferralSource::PublicReferral => "public_referral",
            ReferralSource::AppointmentRequest => "appointment_request",
            ReferralSource::Admin => "admin",
        }
    }
}

pub struct CreateReferralInput {
    pub client_name: String,
    pub phone: String,
    pub contact_email: Option<String>,
    pub suburb: Option<String>,
    pub service: Option<String>,
    pub referrer: Option<String>,
    pub note: Option<String>,
}

pub struct CreateReferralResult {
    pub referral: ReferralRecord,
    pub email_queued: bool,
}

#[derive(Debug, Default, Clone, sqlx::FromRow)]
pub struct ReferralCounts {
    pub all: i64,
    pub new: i64,
    pub in_review: i64,
    pub scheduled: i64,
    pub active: i64,
}

pub const REFERRAL_SELECT: &str = r#"
SELECT r.id,
       r.ref AS reference,
       r.client_name,
       r.phone,
       r.contact_email,
       r.suburb,
       r.service_id,
       s.title AS service,
       s.slug AS service_slug,
       r.referrer,
       r.received_at,
       r.status,
       r.note,
       r.created_at
FROM referrals r
LEFT JOIN services s ON s.id = r.service_id
"#;

pub async fn resolve_id(pool: &PgPool, identifier: &str) -> Result<Uuid, AppError> {
    if let Ok(id) = Uuid::parse_str(identifier) {
        return Ok(id);
    }
    let found: Option<Uuid> = sqlx::query_scalar("SELECT id FROM referrals WHERE ref = $1")
        .bind(identifier.trim())
        .fetch_optional(pool)
        .await?;
    found.ok_or_else(|| AppError::not_found("Referral not found."))
}

async fn fetch_referral(conn: &mut PgConnection, id: Uuid) -> Result<ReferralRecord, AppError> {
    let sql = format!("{REFERRAL_SELECT} WHERE r.id = $1 LIMIT 1");
    sqlx::query_as::<_, ReferralRecord>(&sql)
        .bind(id)
        .fetch_optional(conn)
        .await?
        .ok_or_else(|| AppError::not_found("Referral not found."))
}

pub async fn list(
    pool: &PgPool,
    status: Option<ReferralStatus>,
    q: Option<&str>,
) -> Result<Vec<ReferralRecord>, AppError> {
    let status_filter = status.map(|value| value.as_str().to_string());
    let q_filter = q
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty());

    let sql = format!(
        r#"
        {REFERRAL_SELECT}
        WHERE ($1::text IS NULL OR r.status = $1)
          AND (
            $2::text IS NULL
            OR r.client_name ILIKE '%' || $2 || '%'
            OR r.ref ILIKE '%' || $2 || '%'
            OR COALESCE(s.title, '') ILIKE '%' || $2 || '%'
            OR r.referrer ILIKE '%' || $2 || '%'
            OR r.suburb ILIKE '%' || $2 || '%'
            OR r.phone ILIKE '%' || $2 || '%'
          )
        ORDER BY r.received_at DESC, r.created_at DESC
        "#
    );

    let rows = sqlx::query_as::<_, ReferralRecord>(&sql)
        .bind(status_filter)
        .bind(q_filter)
        .fetch_all(pool)
        .await?;
    Ok(rows)
}

pub async fn counts(pool: &PgPool) -> Result<ReferralCounts, AppError> {
    let rows: Vec<(String, i64)> =
        sqlx::query_as("SELECT status, COUNT(*)::bigint FROM referrals GROUP BY status")
            .fetch_all(pool)
            .await?;
    let mut counts = ReferralCounts::default();
    for (status, count) in rows {
        counts.all += count;
        match status.as_str() {
            "new" => counts.new = count,
            "in_review" => counts.in_review = count,
            "scheduled" => counts.scheduled = count,
            "active" => counts.active = count,
            _ => {}
        }
    }
    Ok(counts)
}

pub async fn detail(
    pool: &PgPool,
    id: Uuid,
) -> Result<
    (
        ReferralRecord,
        Vec<ReferralEventRecord>,
        Vec<ReferralMessageRecord>,
    ),
    AppError,
> {
    let mut conn = pool.acquire().await?;
    let referral = fetch_referral(&mut conn, id).await?;

    let events = sqlx::query_as::<_, ReferralEventRecord>(
        r#"
        SELECT id, event_type, from_status, to_status, metadata, created_at
        FROM referral_events
        WHERE referral_id = $1
        ORDER BY created_at ASC, id ASC
        "#,
    )
    .bind(id)
    .fetch_all(&mut *conn)
    .await?;

    let messages = sqlx::query_as::<_, ReferralMessageRecord>(
        r#"
        SELECT m.id,
               m.body,
               m.emailed_to,
               m.created_at,
               u.name AS sender_name
        FROM referral_messages m
        LEFT JOIN staff_users u ON u.id = m.sender_staff_id
        WHERE m.referral_id = $1
        ORDER BY m.created_at ASC, m.id ASC
        "#,
    )
    .bind(id)
    .fetch_all(&mut *conn)
    .await?;

    Ok((referral, events, messages))
}

pub async fn create_referral(
    pool: &PgPool,
    config: &Config,
    input: CreateReferralInput,
    actor_staff_id: Option<Uuid>,
    source: ReferralSource,
) -> Result<CreateReferralResult, AppError> {
    let mut errors = BTreeMap::new();

    let client_name = input.client_name.trim().to_string();
    if client_name.is_empty() {
        errors.insert(
            "client_name".to_string(),
            "Client name is required.".to_string(),
        );
    } else if client_name.chars().count() > 200 {
        errors.insert(
            "client_name".to_string(),
            "Client name must be 200 characters or fewer.".to_string(),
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

    let contact_email = input
        .contact_email
        .map(|value| value.trim().to_lowercase())
        .filter(|value| !value.is_empty());
    if let Some(email) = &contact_email {
        if !is_valid_email(email) {
            errors.insert(
                "contact_email".to_string(),
                "Must be a valid email address.".to_string(),
            );
        }
    }

    let suburb = input.suburb.unwrap_or_default().trim().to_string();
    let suburb = if suburb.is_empty() {
        "Sydney".to_string()
    } else {
        suburb
    };
    if suburb.chars().count() > 100 {
        errors.insert(
            "suburb".to_string(),
            "Location must be 100 characters or fewer.".to_string(),
        );
    }

    let referrer = input.referrer.unwrap_or_default().trim().to_string();
    let referrer = if referrer.is_empty() {
        match source {
            ReferralSource::AppointmentRequest => "Appointment request".to_string(),
            _ => "Direct enquiry".to_string(),
        }
    } else {
        referrer
    };
    if referrer.chars().count() > 200 {
        errors.insert(
            "referrer".to_string(),
            "Referrer must be 200 characters or fewer.".to_string(),
        );
    }

    let service_query = input
        .service
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty());

    let note = input.note.unwrap_or_default().trim().to_string();
    let note = if note.is_empty() && source == ReferralSource::AppointmentRequest {
        format!(
            "Appointment request for {}.",
            service_query.as_deref().unwrap_or("general support")
        )
    } else {
        note
    };
    if note.chars().count() > 5000 {
        errors.insert(
            "note".to_string(),
            "Notes must be 5000 characters or fewer.".to_string(),
        );
    }

    if !errors.is_empty() {
        return Err(AppError::validation_fields(errors));
    }

    let mut tx = pool.begin().await?;

    let resolved_service: Option<(Uuid, String)> = if let Some(service_filter) = &service_query {
        let row: Option<(Uuid, String)> = sqlx::query_as(
            r#"
            SELECT id, title
            FROM services
            WHERE slug = $1 OR lower(title) = lower($1)
            LIMIT 1
            "#,
        )
        .bind(service_filter)
        .fetch_optional(&mut *tx)
        .await?;
        if row.is_none() {
            return Err(AppError::validation_fields(BTreeMap::from([(
                "service".to_string(),
                "Unknown service selected.".to_string(),
            )])));
        }
        row
    } else {
        None
    };

    let service_id = resolved_service.as_ref().map(|(id, _)| *id);
    let service_title = resolved_service.as_ref().map(|(_, title)| title.clone());
    let service_label = service_title
        .clone()
        .unwrap_or_else(|| "General enquiry".to_string());

    let next_ref: i64 = sqlx::query_scalar("SELECT nextval('referrals_ref_seq')")
        .fetch_one(&mut *tx)
        .await?;
    let reference = format!("REF-{next_ref}");
    let referral_id = Uuid::now_v7();

    sqlx::query(
        r#"
        INSERT INTO referrals (
            id, ref, client_name, phone, contact_email, suburb, service_id,
            referrer, received_at, status, note
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), 'new', $9)
        "#,
    )
    .bind(referral_id)
    .bind(&reference)
    .bind(&client_name)
    .bind(&phone)
    .bind(&contact_email)
    .bind(&suburb)
    .bind(service_id)
    .bind(&referrer)
    .bind(&note)
    .execute(&mut *tx)
    .await?;

    sqlx::query(
        r#"
        INSERT INTO referral_events (
            id, referral_id, event_type, from_status, to_status, actor_staff_id, metadata
        )
        VALUES ($1, $2, 'created', NULL, 'new', $3, $4)
        "#,
    )
    .bind(Uuid::now_v7())
    .bind(referral_id)
    .bind(actor_staff_id)
    .bind(json!({ "source": source.as_str() }))
    .execute(&mut *tx)
    .await?;

    let notification_title = if source == ReferralSource::AppointmentRequest {
        "New appointment request"
    } else {
        "New referral received"
    };
    insert_notification(
        &mut tx,
        "referral",
        notification_title,
        &format!("{client_name} · {service_label}"),
        Some("referral"),
        Some(referral_id),
    )
    .await?;

    let is_appointment_request = source == ReferralSource::AppointmentRequest;
    let client_template = if is_appointment_request {
        "appointment_request_received"
    } else {
        "referral_received"
    };
    let client_subject = if is_appointment_request {
        format!("We've received your appointment request — {reference}")
    } else {
        format!("We've received your referral — {reference}")
    };

    let mut email_queued = false;
    if let Some(email) = &contact_email {
        let enqueued = enqueue_email(
            &mut tx,
            NewEmail {
                to_email: email.clone(),
                to_name: None,
                template_key: client_template.to_string(),
                subject: client_subject,
                payload: json!({
                    "reference": reference,
                    "client_name": client_name,
                    "service": service_label,
                    "suburb": suburb,
                    "phone": phone,
                    "referrer": referrer,
                }),
                idempotency_key: format!("referral:{referral_id}:received"),
                related_type: Some("referral".to_string()),
                related_id: Some(referral_id),
                max_attempts: config.email_max_attempts,
            },
        )
        .await?;
        email_queued = enqueued.is_some();
    }

    let staff_subject = if is_appointment_request {
        format!("New appointment request {reference}: {client_name}")
    } else {
        format!("New referral {reference}: {client_name}")
    };
    let staff_text = if note.is_empty() {
        "(no notes provided)".to_string()
    } else {
        note.clone()
    };
    enqueue_email(
        &mut tx,
        NewEmail {
            to_email: config.staff_notification_email.clone(),
            to_name: Some("Sydney Care team".to_string()),
            template_key: "staff_new_referral".to_string(),
            subject: staff_subject,
            payload: json!({
                "reference": reference,
                "client_name": client_name,
                "phone": phone,
                "email": contact_email,
                "service": service_label,
                "suburb": suburb,
                "referrer": referrer,
                "note": staff_text,
                "is_appointment_request": is_appointment_request,
            }),
            idempotency_key: format!("referral:{referral_id}:staff-new"),
            related_type: Some("referral".to_string()),
            related_id: Some(referral_id),
            max_attempts: config.email_max_attempts,
        },
    )
    .await?;

    let referral = fetch_referral(&mut tx, referral_id).await?;
    tx.commit().await?;

    Ok(CreateReferralResult {
        referral,
        email_queued,
    })
}

pub async fn advance_status(
    pool: &PgPool,
    config: &Config,
    id: Uuid,
    target: ReferralStatus,
    actor: &StaffUser,
) -> Result<(ReferralRecord, bool), AppError> {
    let mut tx = pool.begin().await?;

    #[derive(sqlx::FromRow)]
    struct LockRow {
        reference: String,
        client_name: String,
        status: String,
        contact_email: Option<String>,
        suburb: String,
        phone: String,
        service_id: Option<Uuid>,
        service: Option<String>,
    }

    let current = sqlx::query_as::<_, LockRow>(
        r#"
        SELECT r.ref AS reference,
               r.client_name,
               r.status,
               r.contact_email,
               r.suburb,
               r.phone,
               r.service_id,
               s.title AS service
        FROM referrals r
        LEFT JOIN services s ON s.id = r.service_id
        WHERE r.id = $1
        FOR UPDATE OF r
        "#,
    )
    .bind(id)
    .fetch_optional(&mut *tx)
    .await?
    .ok_or_else(|| AppError::not_found("Referral not found."))?;

    let current_status = ReferralStatus::from_db(&current.status).ok_or_else(|| {
        AppError::Internal(anyhow::anyhow!("unknown referral status in database"))
    })?;

    if current_status == target {
        return Err(AppError::conflict(format!(
            "Referral is already {}.",
            target.label()
        )));
    }
    if current_status.next() != Some(target) {
        return Err(AppError::conflict(format!(
            "Referral cannot move from {} to {}.",
            current_status.label(),
            target.label()
        )));
    }

    sqlx::query(
        r#"
        UPDATE referrals
        SET status = $2, updated_at = NOW()
        WHERE id = $1
        "#,
    )
    .bind(id)
    .bind(target.as_str())
    .execute(&mut *tx)
    .await?;

    let service_label = current
        .service
        .clone()
        .unwrap_or_else(|| "General enquiry".to_string());

    let mut event_metadata = json!({});
    if target == ReferralStatus::Active {
        // Activating a referral turns it into a real client record. The
        // unique clients.referral_id column keeps this idempotent if the
        // same transition is ever retried.
        let mut name_parts = current.client_name.split_whitespace();
        let first_name = name_parts.next().unwrap_or("Client").to_string();
        let last_name = name_parts.collect::<Vec<_>>().join(" ");
        let client_id: Uuid = sqlx::query_scalar(
            r#"
            INSERT INTO clients (
                id, first_name, last_name, email, phone, suburb, service_id,
                status, joined_at, referral_id
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, 'active', NOW(), $8)
            ON CONFLICT (referral_id) DO UPDATE
            SET first_name = EXCLUDED.first_name,
                last_name = EXCLUDED.last_name,
                email = EXCLUDED.email,
                phone = EXCLUDED.phone,
                suburb = EXCLUDED.suburb,
                service_id = EXCLUDED.service_id,
                status = 'active',
                updated_at = NOW()
            RETURNING id
            "#,
        )
        .bind(Uuid::now_v7())
        .bind(&first_name)
        .bind(&last_name)
        .bind(&current.contact_email)
        .bind(&current.phone)
        .bind(&current.suburb)
        .bind(current.service_id)
        .bind(id)
        .fetch_one(&mut *tx)
        .await?;
        event_metadata = json!({ "client_id": client_id });
    }

    sqlx::query(
        r#"
        INSERT INTO referral_events (
            id, referral_id, event_type, from_status, to_status, actor_staff_id, metadata
        )
        VALUES ($1, $2, 'status_changed', $3, $4, $5, $6)
        "#,
    )
    .bind(Uuid::now_v7())
    .bind(id)
    .bind(current_status.as_str())
    .bind(target.as_str())
    .bind(actor.id)
    .bind(&event_metadata)
    .execute(&mut *tx)
    .await?;

    insert_notification(
        &mut tx,
        "referral",
        &format!("Referral {} is now {}", current.reference, target.label()),
        &format!("{} · {}", current.client_name, service_label),
        Some("referral"),
        Some(id),
    )
    .await?;

    let mut email_queued = false;
    if let Some(email) = current.contact_email.as_deref() {
        let enqueued = enqueue_email(
            &mut tx,
            NewEmail {
                to_email: email.to_string(),
                to_name: None,
                template_key: "referral_status_updated".to_string(),
                subject: format!("Referral {} is now {}", current.reference, target.label()),
                payload: json!({
                    "reference": current.reference,
                    "client_name": current.client_name,
                    "service": service_label,
                    "status": target.as_str(),
                    "status_label": target.label(),
                }),
                idempotency_key: format!("referral:{id}:status:{}", target.as_str()),
                related_type: Some("referral".to_string()),
                related_id: Some(id),
                max_attempts: config.email_max_attempts,
            },
        )
        .await?;
        email_queued = enqueued.is_some();
    }

    let referral = fetch_referral(&mut tx, id).await?;
    tx.commit().await?;

    Ok((referral, email_queued))
}

pub async fn send_message(
    pool: &PgPool,
    config: &Config,
    id: Uuid,
    body: &str,
    actor: &StaffUser,
) -> Result<(ReferralMessageRecord, bool), AppError> {
    let body = body.trim().to_string();
    if body.is_empty() {
        return Err(AppError::validation_fields(BTreeMap::from([(
            "body".to_string(),
            "Message cannot be empty.".to_string(),
        )])));
    }
    if body.chars().count() > 5000 {
        return Err(AppError::validation_fields(BTreeMap::from([(
            "body".to_string(),
            "Message must be 5000 characters or fewer.".to_string(),
        )])));
    }

    let mut tx = pool.begin().await?;

    #[derive(sqlx::FromRow)]
    struct LockRow {
        reference: String,
        client_name: String,
        contact_email: Option<String>,
        service: Option<String>,
    }

    let referral = sqlx::query_as::<_, LockRow>(
        r#"
        SELECT r.ref AS reference,
               r.client_name,
               r.contact_email,
               s.title AS service
        FROM referrals r
        LEFT JOIN services s ON s.id = r.service_id
        WHERE r.id = $1
        FOR UPDATE OF r
        "#,
    )
    .bind(id)
    .fetch_optional(&mut *tx)
    .await?
    .ok_or_else(|| AppError::not_found("Referral not found."))?;

    let message_id = Uuid::now_v7();
    let now = Utc::now();

    sqlx::query(
        r#"
        INSERT INTO referral_messages (
            id, referral_id, sender_staff_id, body, emailed_to, created_at
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        "#,
    )
    .bind(message_id)
    .bind(id)
    .bind(actor.id)
    .bind(&body)
    .bind(&referral.contact_email)
    .bind(now)
    .execute(&mut *tx)
    .await?;

    sqlx::query(
        r#"
        INSERT INTO referral_events (
            id, referral_id, event_type, metadata, actor_staff_id
        )
        VALUES ($1, $2, 'reply_sent', $3, $4)
        "#,
    )
    .bind(Uuid::now_v7())
    .bind(id)
    .bind(json!({ "message_id": message_id }))
    .bind(actor.id)
    .execute(&mut *tx)
    .await?;

    let mut email_queued = false;
    if let Some(email) = referral.contact_email.as_deref() {
        let enqueued = enqueue_email(
            &mut tx,
            NewEmail {
                to_email: email.to_string(),
                to_name: None,
                template_key: "referral_reply".to_string(),
                subject: format!("Message about referral {}", referral.reference),
                payload: json!({
                    "reference": referral.reference,
                    "client_name": referral.client_name,
                    "service": referral.service.unwrap_or_else(|| "General enquiry".to_string()),
                    "message": body,
                    "coordinator_name": actor.name,
                }),
                idempotency_key: format!("referral:{id}:message:{message_id}"),
                related_type: Some("referral".to_string()),
                related_id: Some(id),
                max_attempts: config.email_max_attempts,
            },
        )
        .await?;
        email_queued = enqueued.is_some();
    }

    tx.commit().await?;

    Ok((
        ReferralMessageRecord {
            id: message_id,
            body,
            emailed_to: referral.contact_email,
            created_at: now,
            sender_name: Some(actor.name.clone()),
        },
        email_queued,
    ))
}
