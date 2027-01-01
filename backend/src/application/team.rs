use crate::application::appointments;
use crate::application::outbox::{enqueue_email, insert_notification, NewEmail};
use crate::application::portal;
use crate::config::Config;
use crate::domain::{
    format_duration_label, format_long_date_label, format_time_label, AppointmentStatus,
};
use crate::error::AppError;
use crate::infrastructure::password::{generate_token, hash_password, hash_token, verify_password};
use chrono::{DateTime, Duration, Utc};
use serde_json::{json, Value};
use sqlx::{PgConnection, PgPool};
use std::collections::BTreeMap;
use uuid::Uuid;

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct TeamMember {
    pub id: Uuid,
    pub name: String,
    pub role: String,
    pub email: Option<String>,
    pub is_active: bool,
    pub invitation_status: String,
    pub accepted_at: Option<DateTime<Utc>>,
    pub has_avatar: bool,
}

impl TeamMember {
    pub fn first_name(&self) -> String {
        self.name
            .split_whitespace()
            .next()
            .unwrap_or(&self.name)
            .to_string()
    }
}

pub struct TeamLoginResult {
    pub member: TeamMember,
    pub token: String,
    pub expires_at: DateTime<Utc>,
}

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct TeamAppointmentRecord {
    pub id: Uuid,
    pub client: String,
    pub service: String,
    pub service_slug: Option<String>,
    pub starts_at: DateTime<Utc>,
    pub duration_minutes: i32,
    pub suburb: String,
    pub status: String,
    pub notes: Option<String>,
}

pub struct TeamDashboard {
    pub pending: Vec<TeamAppointmentRecord>,
    pub upcoming: Vec<TeamAppointmentRecord>,
    pub past: Vec<TeamAppointmentRecord>,
}

#[derive(Debug, sqlx::FromRow)]
struct TeamAppointmentLockRow {
    status: String,
    carer_id: Option<Uuid>,
    starts_at: DateTime<Utc>,
    duration_minutes: i32,
    suburb: String,
    client_id: Option<Uuid>,
    client_name: String,
    client_email: Option<String>,
    service: String,
    carer_name: String,
}

pub async fn log_audit(
    conn: &mut PgConnection,
    carer_id: Option<Uuid>,
    actor_staff_id: Option<Uuid>,
    actor_carer_id: Option<Uuid>,
    event_type: &str,
    metadata: Value,
) -> Result<(), AppError> {
    sqlx::query(
        r#"
        INSERT INTO team_audit_events (
            id, carer_id, actor_staff_id, actor_carer_id, event_type, metadata
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        "#,
    )
    .bind(Uuid::now_v7())
    .bind(carer_id)
    .bind(actor_staff_id)
    .bind(actor_carer_id)
    .bind(event_type)
    .bind(metadata)
    .execute(conn)
    .await?;
    Ok(())
}

/// Issues a fresh invitation token and queues the invitation email inside the
/// caller's transaction. Earlier unused invitations for the same carer are
/// invalidated so only the newest link works.
pub async fn queue_invitation_email(
    conn: &mut PgConnection,
    config: &Config,
    carer_id: Uuid,
    name: &str,
    role: &str,
    email: &str,
) -> Result<bool, AppError> {
    sqlx::query(
        r#"
        UPDATE team_action_tokens
        SET used_at = NOW()
        WHERE carer_id = $1 AND purpose = 'invitation' AND used_at IS NULL
        "#,
    )
    .bind(carer_id)
    .execute(&mut *conn)
    .await?;

    let token_id = Uuid::now_v7();
    let token = generate_token();
    let token_hash = hash_token(&token);
    let expires_at = Utc::now() + Duration::hours(config.team_invitation_ttl_hours);

    sqlx::query(
        r#"
        INSERT INTO team_action_tokens (
            id, carer_id, purpose, token_hash, expires_at
        )
        VALUES ($1, $2, 'invitation', $3, $4)
        "#,
    )
    .bind(token_id)
    .bind(carer_id)
    .bind(&token_hash)
    .bind(expires_at)
    .execute(&mut *conn)
    .await?;

    let base_url = config.app_base_url.trim_end_matches('/');
    let invite_url = format!("{base_url}/team/accept?token={token}");
    let enqueued = enqueue_email(
        conn,
        NewEmail {
            to_email: email.to_string(),
            to_name: Some(name.to_string()),
            template_key: "team_invitation".to_string(),
            subject: "You're invited to join the Sydney Care team".to_string(),
            payload: json!({
                "name": name,
                "role": role,
                "invite_url": invite_url,
                "expires_hours": config.team_invitation_ttl_hours,
            }),
            idempotency_key: format!("carer:{carer_id}:invite:{token_id}"),
            related_type: Some("carer".to_string()),
            related_id: Some(carer_id),
            max_attempts: config.email_max_attempts,
        },
    )
    .await?;

    Ok(enqueued.is_some())
}

fn invalid_invitation_error() -> AppError {
    AppError::validation("This invitation link is invalid or has expired.")
}

fn validate_new_password(password: &str) -> Result<(), AppError> {
    let length = password.chars().count();
    if password.is_empty() {
        return Err(AppError::validation_fields(BTreeMap::from([(
            "password".to_string(),
            "Choose a password to protect your team account.".to_string(),
        )])));
    }
    if length < 8 {
        return Err(AppError::validation_fields(BTreeMap::from([(
            "password".to_string(),
            "Password must be at least 8 characters.".to_string(),
        )])));
    }
    if length > 128 {
        return Err(AppError::validation_fields(BTreeMap::from([(
            "password".to_string(),
            "Password must be 128 characters or fewer.".to_string(),
        )])));
    }
    Ok(())
}

async fn hash_password_blocking(password: String) -> Result<String, AppError> {
    tokio::task::spawn_blocking(move || hash_password(&password))
        .await
        .map_err(|err| AppError::Internal(anyhow::anyhow!("password hashing task failed: {err}")))?
        .map_err(|err| AppError::Internal(anyhow::anyhow!("failed to hash password: {err}")))
}

pub async fn accept_invitation(
    pool: &PgPool,
    token: &str,
    password: &str,
) -> Result<TeamMember, AppError> {
    let token = token.trim();
    if token.is_empty() {
        return Err(invalid_invitation_error());
    }
    validate_new_password(password)?;
    let password_hash = hash_password_blocking(password.to_string()).await?;
    let token_hash = hash_token(token);
    let mut tx = pool.begin().await?;

    #[derive(sqlx::FromRow)]
    struct InvitationRow {
        token_id: Uuid,
        carer_id: Uuid,
        name: String,
        role: String,
        email: Option<String>,
        invitation_status: String,
        accepted_at: Option<DateTime<Utc>>,
        has_avatar: bool,
    }

    let row = sqlx::query_as::<_, InvitationRow>(
        r#"
        SELECT t.id AS token_id,
               t.carer_id,
               k.name,
               k.role,
               k.email,
               k.invitation_status,
               k.accepted_at,
               (k.avatar IS NOT NULL) AS has_avatar
        FROM team_action_tokens t
        JOIN carers k ON k.id = t.carer_id
        WHERE t.token_hash = $1
          AND t.purpose = 'invitation'
          AND t.used_at IS NULL
          AND t.expires_at > NOW()
        FOR UPDATE OF t, k
        "#,
    )
    .bind(&token_hash)
    .fetch_optional(&mut *tx)
    .await?
    .ok_or_else(invalid_invitation_error)?;

    if row.invitation_status != "pending" {
        return Err(invalid_invitation_error());
    }

    sqlx::query(
        r#"
        UPDATE carers
        SET invitation_status = 'accepted',
            accepted_at = COALESCE(accepted_at, NOW()),
            is_active = TRUE,
            password_hash = $2,
            updated_at = NOW()
        WHERE id = $1
        "#,
    )
    .bind(row.carer_id)
    .bind(&password_hash)
    .execute(&mut *tx)
    .await?;

    sqlx::query("UPDATE team_action_tokens SET used_at = NOW() WHERE id = $1")
        .bind(row.token_id)
        .execute(&mut *tx)
        .await?;

    sqlx::query(
        r#"
        UPDATE team_action_tokens
        SET used_at = NOW()
        WHERE carer_id = $1 AND purpose = 'invitation' AND used_at IS NULL
        "#,
    )
    .bind(row.carer_id)
    .execute(&mut *tx)
    .await?;

    log_audit(
        &mut tx,
        Some(row.carer_id),
        None,
        Some(row.carer_id),
        "invitation_accepted",
        json!({ "password_created": true }),
    )
    .await?;

    tx.commit().await?;

    Ok(TeamMember {
        id: row.carer_id,
        name: row.name,
        role: row.role,
        email: row.email,
        is_active: true,
        invitation_status: "accepted".to_string(),
        accepted_at: row.accepted_at.or_else(|| Some(Utc::now())),
        has_avatar: row.has_avatar,
    })
}

pub async fn login(
    pool: &PgPool,
    config: &Config,
    email: &str,
    password: &str,
) -> Result<TeamLoginResult, AppError> {
    let email = email.trim().to_lowercase();
    if email.is_empty() || password.is_empty() {
        return Err(AppError::validation("Email and password are required."));
    }

    #[derive(sqlx::FromRow)]
    struct LoginRow {
        id: Uuid,
        name: String,
        role: String,
        email: Option<String>,
        password_hash: Option<String>,
        is_active: bool,
        invitation_status: String,
        accepted_at: Option<DateTime<Utc>>,
        has_avatar: bool,
    }

    let row = sqlx::query_as::<_, LoginRow>(
        r#"
        SELECT id, name, role, email, password_hash, is_active,
               invitation_status, accepted_at,
               (avatar IS NOT NULL) AS has_avatar
        FROM carers
        WHERE lower(email) = lower($1)
        LIMIT 1
        "#,
    )
    .bind(&email)
    .fetch_optional(pool)
    .await?;

    let Some(row) = row else {
        return Err(AppError::unauthorized("Invalid email or password."));
    };
    if !row.is_active || row.invitation_status != "accepted" {
        return Err(AppError::unauthorized("Invalid email or password."));
    }
    let Some(hash) = row.password_hash.clone() else {
        return Err(AppError::unauthorized("Invalid email or password."));
    };
    let password_owned = password.to_string();
    let valid = tokio::task::spawn_blocking(move || verify_password(&password_owned, &hash))
        .await
        .unwrap_or(false);
    if !valid {
        return Err(AppError::unauthorized("Invalid email or password."));
    }

    let session_token = generate_token();
    let session_token_hash = hash_token(&session_token);
    let expires_at = Utc::now() + Duration::hours(config.team_session_ttl_hours);
    let mut tx = pool.begin().await?;
    sqlx::query(
        r#"
        INSERT INTO team_sessions (id, carer_id, token_hash, expires_at)
        VALUES ($1, $2, $3, $4)
        "#,
    )
    .bind(Uuid::now_v7())
    .bind(row.id)
    .bind(&session_token_hash)
    .bind(expires_at)
    .execute(&mut *tx)
    .await?;
    log_audit(
        &mut tx,
        Some(row.id),
        None,
        Some(row.id),
        "login",
        json!({}),
    )
    .await?;
    tx.commit().await?;

    Ok(TeamLoginResult {
        member: TeamMember {
            id: row.id,
            name: row.name,
            role: row.role,
            email: row.email,
            is_active: row.is_active,
            invitation_status: row.invitation_status,
            accepted_at: row.accepted_at,
            has_avatar: row.has_avatar,
        },
        token: session_token,
        expires_at,
    })
}

pub async fn get_session(pool: &PgPool, token: &str) -> Result<TeamMember, AppError> {
    if token.trim().is_empty() {
        return Err(AppError::unauthorized("Please sign in to continue."));
    }
    let token_hash = hash_token(token);
    let member = sqlx::query_as::<_, TeamMember>(
        r#"
        SELECT k.id,
               k.name,
               k.role,
               k.email,
               k.is_active,
               k.invitation_status,
               k.accepted_at,
               (k.avatar IS NOT NULL) AS has_avatar
        FROM team_sessions s
        JOIN carers k ON k.id = s.carer_id
        WHERE s.token_hash = $1
          AND s.revoked_at IS NULL
          AND s.expires_at > NOW()
          AND k.is_active = TRUE
          AND k.invitation_status = 'accepted'
        LIMIT 1
        "#,
    )
    .bind(token_hash)
    .fetch_optional(pool)
    .await?;

    member.ok_or_else(|| {
        AppError::unauthorized("Your team session has expired. Please sign in again.")
    })
}

pub async fn logout(pool: &PgPool, token: &str) -> Result<(), AppError> {
    let token_hash = hash_token(token.trim());
    let mut tx = pool.begin().await?;
    let carer_id: Option<Uuid> = sqlx::query_scalar(
        r#"
        UPDATE team_sessions
        SET revoked_at = NOW()
        WHERE token_hash = $1 AND revoked_at IS NULL
        RETURNING carer_id
        "#,
    )
    .bind(token_hash)
    .fetch_optional(&mut *tx)
    .await?;
    if let Some(carer_id) = carer_id {
        log_audit(
            &mut tx,
            Some(carer_id),
            None,
            Some(carer_id),
            "logout",
            json!({}),
        )
        .await?;
    }
    tx.commit().await?;
    Ok(())
}

fn team_appointment_select() -> &'static str {
    r#"
    SELECT a.id,
           COALESCE(c.first_name || ' ' || c.last_name, 'Client') AS client,
           COALESCE(s.title, 'General support') AS service,
           s.slug AS service_slug,
           a.starts_at,
           a.duration_minutes,
           a.suburb,
           a.status,
           a.notes
    FROM appointments a
    LEFT JOIN clients c ON c.id = a.client_id
    LEFT JOIN services s ON s.id = a.service_id
    "#
}

async fn fetch_team_appointment(
    conn: &mut PgConnection,
    id: Uuid,
) -> Result<TeamAppointmentRecord, AppError> {
    let sql = format!(
        "{} WHERE a.id = $1 LIMIT 1",
        team_appointment_select()
    );
    sqlx::query_as::<_, TeamAppointmentRecord>(&sql)
        .bind(id)
        .fetch_optional(conn)
        .await?
        .ok_or_else(|| AppError::not_found("Appointment not found."))
}

pub async fn get_dashboard(pool: &PgPool, member_id: Uuid) -> Result<TeamDashboard, AppError> {
    let pending_sql = format!(
        "{} WHERE a.carer_id = $1 AND a.status = 'pending' AND a.starts_at >= NOW() ORDER BY a.starts_at ASC, a.id ASC",
        team_appointment_select()
    );
    let pending = sqlx::query_as::<_, TeamAppointmentRecord>(&pending_sql)
        .bind(member_id)
        .fetch_all(pool)
        .await?;

    let upcoming_sql = format!(
        "{} WHERE a.carer_id = $1 AND a.status = 'confirmed' AND a.starts_at >= NOW() ORDER BY a.starts_at ASC, a.id ASC",
        team_appointment_select()
    );
    let upcoming = sqlx::query_as::<_, TeamAppointmentRecord>(&upcoming_sql)
        .bind(member_id)
        .fetch_all(pool)
        .await?;

    let past_sql = format!(
        "{} WHERE a.carer_id = $1 AND (a.starts_at < NOW() OR a.status IN ('completed', 'cancelled')) ORDER BY a.starts_at DESC, a.id DESC LIMIT 100",
        team_appointment_select()
    );
    let past = sqlx::query_as::<_, TeamAppointmentRecord>(&past_sql)
        .bind(member_id)
        .fetch_all(pool)
        .await?;

    Ok(TeamDashboard {
        pending,
        upcoming,
        past,
    })
}

async fn lock_assigned_appointment(
    conn: &mut PgConnection,
    member_id: Uuid,
    appointment_id: Uuid,
) -> Result<TeamAppointmentLockRow, AppError> {
    let row = sqlx::query_as::<_, TeamAppointmentLockRow>(
        r#"
        SELECT a.status,
               a.carer_id,
               a.starts_at,
               a.duration_minutes,
               a.suburb,
               a.client_id,
               COALESCE(c.first_name || ' ' || c.last_name, 'Client') AS client_name,
               c.email AS client_email,
               COALESCE(s.title, 'General support') AS service,
               COALESCE(k.name, 'Team member') AS carer_name
        FROM appointments a
        LEFT JOIN clients c ON c.id = a.client_id
        LEFT JOIN services s ON s.id = a.service_id
        LEFT JOIN carers k ON k.id = a.carer_id
        WHERE a.id = $1
        FOR UPDATE OF a
        "#,
    )
    .bind(appointment_id)
    .fetch_optional(&mut *conn)
    .await?
    .ok_or_else(|| AppError::not_found("Appointment not found."))?;

    if row.carer_id != Some(member_id) {
        return Err(AppError::not_found("Appointment not found."));
    }
    if row.status != "pending" {
        let label = AppointmentStatus::from_db(&row.status)
            .map(|status| status.label().to_string())
            .unwrap_or_else(|| row.status.clone());
        return Err(AppError::conflict(format!(
            "This visit is already {label} and no longer needs a response."
        )));
    }
    if row.starts_at <= Utc::now() {
        return Err(AppError::conflict(
            "This visit is no longer upcoming and can't be updated.",
        ));
    }
    Ok(row)
}

pub async fn accept_appointment(
    pool: &PgPool,
    config: &Config,
    member: &TeamMember,
    appointment_id: Uuid,
) -> Result<(TeamAppointmentRecord, bool), AppError> {
    let mut tx = pool.begin().await?;
    let row = lock_assigned_appointment(&mut tx, member.id, appointment_id).await?;

    if appointments::carer_has_conflict(
        &mut tx,
        member.id,
        row.starts_at,
        row.duration_minutes,
        Some(appointment_id),
    )
    .await?
    {
        return Err(AppError::conflict(
            "Another accepted visit overlaps this time. Please reject this visit or contact the care team.",
        ));
    }

    sqlx::query(
        r#"
        UPDATE appointments
        SET status = 'confirmed',
            rejection_reason = NULL,
            team_rejection_reason = NULL,
            updated_at = NOW()
        WHERE id = $1
        "#,
    )
    .bind(appointment_id)
    .execute(&mut *tx)
    .await?;

    sqlx::query(
        r#"
        INSERT INTO appointment_events (
            id, appointment_id, event_type, from_status, to_status, actor_carer_id
        )
        VALUES ($1, $2, 'accepted_by_team_member', 'pending', 'confirmed', $3)
        "#,
    )
    .bind(Uuid::now_v7())
    .bind(appointment_id)
    .bind(member.id)
    .execute(&mut *tx)
    .await?;

    let tz = config.app_timezone;
    let date_label = format_long_date_label(row.starts_at, tz);
    let time_label = format_time_label(row.starts_at, tz);
    let duration_label = format_duration_label(row.duration_minutes);

    insert_notification(
        &mut tx,
        "appointment",
        "Team member accepted visit",
        &format!(
            "{} · {} · {date_label}, {time_label} · {}",
            row.client_name, row.service, member.name
        ),
        Some("appointment"),
        Some(appointment_id),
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
                idempotency_key: format!("appointment:{appointment_id}:confirmed"),
                related_type: Some("appointment".to_string()),
                related_id: Some(appointment_id),
                max_attempts: config.email_max_attempts,
            },
        )
        .await?;
        email_queued = enqueued.is_some();
    }

    log_audit(
        &mut tx,
        Some(member.id),
        None,
        Some(member.id),
        "appointment_accepted",
        json!({ "appointment_id": appointment_id }),
    )
    .await?;
    portal::log_audit(
        &mut tx,
        None,
        row.client_id,
        "appointment_accepted_by_team_member",
        json!({
            "appointment_id": appointment_id,
            "actor_carer_id": member.id,
        }),
    )
    .await?;

    let appointment = fetch_team_appointment(&mut tx, appointment_id).await?;
    tx.commit().await?;
    Ok((appointment, email_queued))
}

pub async fn reject_appointment(
    pool: &PgPool,
    config: &Config,
    member: &TeamMember,
    appointment_id: Uuid,
    reason: &str,
) -> Result<(TeamAppointmentRecord, bool), AppError> {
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
    let row = lock_assigned_appointment(&mut tx, member.id, appointment_id).await?;

    sqlx::query(
        r#"
        UPDATE appointments
        SET status = 'cancelled',
            rejection_reason = NULL,
            team_rejection_reason = $2,
            updated_at = NOW()
        WHERE id = $1
        "#,
    )
    .bind(appointment_id)
    .bind(&reason)
    .execute(&mut *tx)
    .await?;

    sqlx::query(
        r#"
        INSERT INTO appointment_events (
            id, appointment_id, event_type, from_status, to_status, actor_carer_id
        )
        VALUES ($1, $2, 'rejected_by_team_member', 'pending', 'cancelled', $3)
        "#,
    )
    .bind(Uuid::now_v7())
    .bind(appointment_id)
    .bind(member.id)
    .execute(&mut *tx)
    .await?;

    let tz = config.app_timezone;
    let date_label = format_long_date_label(row.starts_at, tz);
    let time_label = format_time_label(row.starts_at, tz);
    let duration_label = format_duration_label(row.duration_minutes);

    insert_notification(
        &mut tx,
        "appointment",
        "Team member rejected visit",
        &format!(
            "{} · {} · {date_label}, {time_label} · {} · Reason: {reason}",
            row.client_name, row.service, member.name
        ),
        Some("appointment"),
        Some(appointment_id),
    )
    .await?;

    // The client is notified that the visit can't go ahead, but the team
    // member's reason is intentionally kept admin-only.
    let mut email_queued = false;
    if let Some(email) = row.client_email.as_deref() {
        let enqueued = enqueue_email(
            &mut tx,
            NewEmail {
                to_email: email.to_string(),
                to_name: Some(row.client_name.clone()),
                template_key: "appointment_cancelled_notice".to_string(),
                subject: format!(
                    "Update on your appointment — {date_label} at {time_label}"
                ),
                payload: json!({
                    "client_name": row.client_name,
                    "service": row.service,
                    "carer": row.carer_name,
                    "date_label": date_label,
                    "time_label": time_label,
                    "duration_label": duration_label,
                    "suburb": row.suburb,
                }),
                idempotency_key: format!("appointment:{appointment_id}:cancelled-notice"),
                related_type: Some("appointment".to_string()),
                related_id: Some(appointment_id),
                max_attempts: config.email_max_attempts,
            },
        )
        .await?;
        email_queued = enqueued.is_some();
    }

    log_audit(
        &mut tx,
        Some(member.id),
        None,
        Some(member.id),
        "appointment_rejected",
        json!({
            "appointment_id": appointment_id,
            "reason": reason,
        }),
    )
    .await?;
    portal::log_audit(
        &mut tx,
        None,
        row.client_id,
        "appointment_cancelled_by_team_member",
        json!({
            "appointment_id": appointment_id,
            "actor_carer_id": member.id,
        }),
    )
    .await?;

    let appointment = fetch_team_appointment(&mut tx, appointment_id).await?;
    tx.commit().await?;
    Ok((appointment, email_queued))
}
