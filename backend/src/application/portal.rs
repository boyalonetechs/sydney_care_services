use crate::application::outbox::{enqueue_email, insert_notification, NewEmail};
use crate::config::Config;
use crate::domain::{
    format_duration_label, format_long_date_label, format_time_label, is_valid_email,
    sydney_local_to_utc,
};
use crate::error::AppError;
use crate::infrastructure::password::{generate_token, hash_password, hash_token, verify_password};
use chrono::{DateTime, Duration, NaiveDate, NaiveTime, Timelike, Utc};
use serde_json::json;
use sqlx::{PgConnection, PgPool};
use std::collections::BTreeMap;
use uuid::Uuid;

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct ClientAccount {
    pub id: Uuid,
    pub client_id: Option<Uuid>,
    pub first_name: String,
    pub last_name: String,
    pub email: String,
    pub phone: String,
    pub suburb: String,
    pub email_verified_at: Option<DateTime<Utc>>,
    pub is_active: bool,
    pub has_avatar: bool,
}

impl ClientAccount {
    pub fn full_name(&self) -> String {
        format!("{} {}", self.first_name, self.last_name)
            .trim()
            .to_string()
    }
}

pub struct ClientLoginResult {
    pub account: ClientAccount,
    pub token: String,
    pub expires_at: DateTime<Utc>,
}

#[derive(Debug, Clone)]
pub struct ContactRecord {
    pub first_name: String,
    pub last_name: String,
    pub email: String,
    pub phone: String,
    pub suburb: String,
    pub client_linked: bool,
    pub client_since: Option<DateTime<Utc>>,
    pub service_name: Option<String>,
    pub has_avatar: bool,
}

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct PortalChangeRequestRecord {
    pub id: Uuid,
    pub kind: String,
    pub preferred_starts_at: Option<DateTime<Utc>>,
    pub note: String,
    pub status: String,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct PortalAppointmentRecord {
    pub id: Uuid,
    pub service: String,
    pub service_slug: Option<String>,
    pub carer: String,
    pub starts_at: DateTime<Utc>,
    pub duration_minutes: i32,
    pub suburb: String,
    pub status: String,
    pub pending_request_id: Option<Uuid>,
    pub pending_request_kind: Option<String>,
    pub pending_request_preferred_at: Option<DateTime<Utc>>,
    pub pending_request_note: Option<String>,
    pub pending_request_status: Option<String>,
    pub pending_request_created_at: Option<DateTime<Utc>>,
}

impl PortalAppointmentRecord {
    pub fn pending_request(&self) -> Option<PortalChangeRequestRecord> {
        let id = self.pending_request_id?;
        Some(PortalChangeRequestRecord {
            id,
            kind: self.pending_request_kind.clone().unwrap_or_default(),
            preferred_starts_at: self.pending_request_preferred_at,
            note: self.pending_request_note.clone().unwrap_or_default(),
            status: self
                .pending_request_status
                .clone()
                .unwrap_or_else(|| "pending".to_string()),
            created_at: self.pending_request_created_at.unwrap_or_else(Utc::now),
        })
    }
}

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct PortalServiceOption {
    pub slug: String,
    pub title: String,
}

pub struct PortalDashboard {
    pub contact: ContactRecord,
    pub upcoming: Vec<PortalAppointmentRecord>,
    pub past: Vec<PortalAppointmentRecord>,
    pub services: Vec<PortalServiceOption>,
}

#[derive(Debug, Clone)]
pub struct SignupInput {
    pub first_name: String,
    pub last_name: String,
    pub email: String,
    pub phone: Option<String>,
    pub password: String,
}

#[derive(Debug, Clone)]
pub struct NewChangeRequestInput {
    pub appointment_id: Uuid,
    pub kind: String,
    pub preferred_date: Option<String>,
    pub preferred_time: Option<String>,
    pub note: Option<String>,
}

#[derive(Debug, Clone)]
pub struct CreatedChangeRequest {
    pub request: PortalChangeRequestRecord,
}

#[derive(Debug, Clone)]
pub struct NewBookingInput {
    pub service: String,
    pub date: String,
    pub time: String,
    pub duration_minutes: Option<i32>,
    pub notes: Option<String>,
}

pub struct CreatedBooking {
    pub appointment: PortalAppointmentRecord,
}

pub async fn log_audit(
    conn: &mut PgConnection,
    account_id: Option<Uuid>,
    client_id: Option<Uuid>,
    event_type: &str,
    metadata: serde_json::Value,
) -> Result<(), AppError> {
    sqlx::query(
        r#"
        INSERT INTO client_audit_events (
            id, client_account_id, client_id, event_type, metadata
        )
        VALUES ($1, $2, $3, $4, $5)
        "#,
    )
    .bind(Uuid::now_v7())
    .bind(account_id)
    .bind(client_id)
    .bind(event_type)
    .bind(metadata)
    .execute(conn)
    .await?;
    Ok(())
}

fn validate_password(password: &str, errors: &mut BTreeMap<String, String>) {
    if password.is_empty() {
        errors.insert(
            "password".to_string(),
            "Choose a password to protect your account.".to_string(),
        );
    } else if password.chars().count() < 8 {
        errors.insert(
            "password".to_string(),
            "Password must be at least 8 characters.".to_string(),
        );
    } else if password.chars().count() > 128 {
        errors.insert(
            "password".to_string(),
            "Password must be 128 characters or fewer.".to_string(),
        );
    }
}

fn validate_name(
    value: &str,
    field: &str,
    label: &str,
    errors: &mut BTreeMap<String, String>,
) -> String {
    let trimmed = value.trim().to_string();
    if trimmed.is_empty() {
        errors.insert(field.to_string(), format!("{label} is required."));
    } else if trimmed.chars().count() > 100 {
        errors.insert(
            field.to_string(),
            format!("{label} must be 100 characters or fewer."),
        );
    }
    trimmed
}

async fn hash_password_blocking(password: String) -> Result<String, AppError> {
    tokio::task::spawn_blocking(move || hash_password(&password))
        .await
        .map_err(|err| AppError::Internal(anyhow::anyhow!("password hashing task failed: {err}")))?
        .map_err(|err| AppError::Internal(anyhow::anyhow!("failed to hash password: {err}")))
}

async fn issue_action_token(
    conn: &mut PgConnection,
    account_id: Uuid,
    purpose: &str,
    ttl: Duration,
) -> Result<(Uuid, String), AppError> {
    let token_id = Uuid::now_v7();
    let token = generate_token();
    let token_hash = hash_token(&token);
    let expires_at = Utc::now() + ttl;

    sqlx::query(
        r#"
        UPDATE client_action_tokens
        SET used_at = NOW()
        WHERE client_account_id = $1 AND purpose = $2 AND used_at IS NULL
        "#,
    )
    .bind(account_id)
    .bind(purpose)
    .execute(&mut *conn)
    .await?;

    sqlx::query(
        r#"
        INSERT INTO client_action_tokens (
            id, client_account_id, purpose, token_hash, expires_at
        )
        VALUES ($1, $2, $3, $4, $5)
        "#,
    )
    .bind(token_id)
    .bind(account_id)
    .bind(purpose)
    .bind(&token_hash)
    .bind(expires_at)
    .execute(&mut *conn)
    .await?;

    Ok((token_id, token))
}

/// Links a verified account to the matching client record when one exists.
/// Existing links are never overwritten.
async fn link_account_to_client(
    conn: &mut PgConnection,
    account_id: Uuid,
    email: &str,
) -> Result<Option<Uuid>, AppError> {
    let current: Option<Uuid> =
        sqlx::query_scalar("SELECT client_id FROM client_accounts WHERE id = $1 FOR UPDATE")
            .bind(account_id)
            .fetch_one(&mut *conn)
            .await?;
    if current.is_some() {
        return Ok(current);
    }

    #[derive(sqlx::FromRow)]
    struct ClientRow {
        id: Uuid,
        first_name: String,
        last_name: String,
        phone: Option<String>,
        suburb: String,
    }

    let client = sqlx::query_as::<_, ClientRow>(
        r#"
        SELECT id, first_name, last_name, phone, suburb
        FROM clients
        WHERE lower(email) = lower($1)
        ORDER BY created_at ASC, id ASC
        LIMIT 1
        "#,
    )
    .bind(email)
    .fetch_optional(&mut *conn)
    .await?;

    let Some(client) = client else {
        return Ok(None);
    };

    sqlx::query(
        r#"
        UPDATE client_accounts
        SET client_id = $2,
            first_name = $3,
            last_name = $4,
            phone = CASE WHEN btrim(COALESCE($5, '')) <> '' THEN $5 ELSE phone END,
            suburb = CASE WHEN btrim($6) <> '' THEN $6 ELSE suburb END,
            updated_at = NOW()
        WHERE id = $1 AND client_id IS NULL
        "#,
    )
    .bind(account_id)
    .bind(client.id)
    .bind(&client.first_name)
    .bind(&client.last_name)
    .bind(&client.phone)
    .bind(&client.suburb)
    .execute(&mut *conn)
    .await?;

    Ok(Some(client.id))
}

/// Creates a pending portal account and sends the verification email.
///
/// The response is deliberately identical for new, unverified and existing
/// verified accounts so signup cannot be used to enumerate accounts.
pub async fn signup(pool: &PgPool, config: &Config, input: SignupInput) -> Result<(), AppError> {
    let mut errors = BTreeMap::new();
    let first_name = validate_name(&input.first_name, "first_name", "First name", &mut errors);
    let last_name = validate_name(&input.last_name, "last_name", "Last name", &mut errors);
    let email = input.email.trim().to_lowercase();
    if email.is_empty() {
        errors.insert(
            "email".to_string(),
            "Email address is required.".to_string(),
        );
    } else if !is_valid_email(&email) {
        errors.insert(
            "email".to_string(),
            "Must be a valid email address.".to_string(),
        );
    }
    let phone = input.phone.unwrap_or_default().trim().to_string();
    if phone.chars().count() > 40 {
        errors.insert(
            "phone".to_string(),
            "Phone number must be 40 characters or fewer.".to_string(),
        );
    }
    validate_password(&input.password, &mut errors);
    if !errors.is_empty() {
        return Err(AppError::validation_fields(errors));
    }

    let password_hash = hash_password_blocking(input.password.clone()).await?;
    let base_url = config.app_base_url.trim_end_matches('/').to_string();

    let mut tx = pool.begin().await?;
    sqlx::query("SELECT pg_advisory_xact_lock(hashtext($1))")
        .bind(&email)
        .execute(&mut *tx)
        .await?;

    #[derive(sqlx::FromRow)]
    struct ExistingAccount {
        id: Uuid,
        email_verified_at: Option<DateTime<Utc>>,
        is_active: bool,
    }

    let existing = sqlx::query_as::<_, ExistingAccount>(
        r#"
        SELECT id, email_verified_at, is_active
        FROM client_accounts
        WHERE lower(email) = lower($1)
        FOR UPDATE
        "#,
    )
    .bind(&email)
    .fetch_optional(&mut *tx)
    .await?;

    match existing {
        Some(account) if account.email_verified_at.is_some() || !account.is_active => {
            if account.is_active {
                let login_url = format!("{base_url}/portal/login");
                let reset_url = format!("{base_url}/portal/forgot-password");
                enqueue_email(
                    &mut tx,
                    NewEmail {
                        to_email: email.clone(),
                        to_name: Some(format!("{first_name} {last_name}")),
                        template_key: "portal_account_exists".to_string(),
                        subject: "Your Sydney Care client portal account".to_string(),
                        payload: json!({
                            "first_name": first_name,
                            "login_url": login_url,
                            "reset_url": reset_url,
                        }),
                        idempotency_key: format!(
                            "client_account:{}:exists:{}",
                            account.id,
                            Utc::now().timestamp_millis()
                        ),
                        related_type: Some("client_account".to_string()),
                        related_id: Some(account.id),
                        max_attempts: config.email_max_attempts,
                    },
                )
                .await?;
            }
        }
        Some(account) => {
            sqlx::query(
                r#"
                UPDATE client_accounts
                SET first_name = $2,
                    last_name = $3,
                    phone = $4,
                    password_hash = $5,
                    updated_at = NOW()
                WHERE id = $1
                "#,
            )
            .bind(account.id)
            .bind(&first_name)
            .bind(&last_name)
            .bind(&phone)
            .bind(&password_hash)
            .execute(&mut *tx)
            .await?;

            let (token_id, token) = issue_action_token(
                &mut tx,
                account.id,
                "email_verification",
                Duration::hours(config.client_verification_ttl_hours),
            )
            .await?;
            let verify_url = format!("{base_url}/portal/verify?token={token}");
            enqueue_email(
                &mut tx,
                NewEmail {
                    to_email: email.clone(),
                    to_name: Some(format!("{first_name} {last_name}")),
                    template_key: "portal_verify_email".to_string(),
                    subject: "Verify your email for the Sydney Care client portal".to_string(),
                    payload: json!({
                        "first_name": first_name,
                        "verify_url": verify_url,
                        "expires_hours": config.client_verification_ttl_hours,
                    }),
                    idempotency_key: format!("client_account:{}:verify:{token_id}", account.id),
                    related_type: Some("client_account".to_string()),
                    related_id: Some(account.id),
                    max_attempts: config.email_max_attempts,
                },
            )
            .await?;
            log_audit(
                &mut tx,
                Some(account.id),
                None,
                "signup_verification_resent",
                json!({}),
            )
            .await?;
        }
        None => {
            let account_id = Uuid::now_v7();
            sqlx::query(
                r#"
                INSERT INTO client_accounts (
                    id, first_name, last_name, email, phone, password_hash
                )
                VALUES ($1, $2, $3, $4, $5, $6)
                "#,
            )
            .bind(account_id)
            .bind(&first_name)
            .bind(&last_name)
            .bind(&email)
            .bind(&phone)
            .bind(&password_hash)
            .execute(&mut *tx)
            .await?;

            let (token_id, token) = issue_action_token(
                &mut tx,
                account_id,
                "email_verification",
                Duration::hours(config.client_verification_ttl_hours),
            )
            .await?;
            let verify_url = format!("{base_url}/portal/verify?token={token}");
            enqueue_email(
                &mut tx,
                NewEmail {
                    to_email: email.clone(),
                    to_name: Some(format!("{first_name} {last_name}")),
                    template_key: "portal_verify_email".to_string(),
                    subject: "Verify your email for the Sydney Care client portal".to_string(),
                    payload: json!({
                        "first_name": first_name,
                        "verify_url": verify_url,
                        "expires_hours": config.client_verification_ttl_hours,
                    }),
                    idempotency_key: format!("client_account:{account_id}:verify:{token_id}"),
                    related_type: Some("client_account".to_string()),
                    related_id: Some(account_id),
                    max_attempts: config.email_max_attempts,
                },
            )
            .await?;
            log_audit(&mut tx, Some(account_id), None, "signup", json!({})).await?;
        }
    }

    tx.commit().await?;
    Ok(())
}

pub async fn resend_verification(
    pool: &PgPool,
    config: &Config,
    email: &str,
) -> Result<(), AppError> {
    let email = email.trim().to_lowercase();
    if email.is_empty() || !is_valid_email(&email) {
        return Err(AppError::validation_fields(BTreeMap::from([(
            "email".to_string(),
            "Must be a valid email address.".to_string(),
        )])));
    }

    let base_url = config.app_base_url.trim_end_matches('/').to_string();
    let mut tx = pool.begin().await?;

    #[derive(sqlx::FromRow)]
    struct PendingAccount {
        id: Uuid,
        first_name: String,
        email: String,
    }

    let account = sqlx::query_as::<_, PendingAccount>(
        r#"
        SELECT id, first_name, email
        FROM client_accounts
        WHERE lower(email) = lower($1)
          AND email_verified_at IS NULL
          AND is_active = TRUE
        LIMIT 1
        FOR UPDATE
        "#,
    )
    .bind(&email)
    .fetch_optional(&mut *tx)
    .await?;

    if let Some(account) = account {
        let (token_id, token) = issue_action_token(
            &mut tx,
            account.id,
            "email_verification",
            Duration::hours(config.client_verification_ttl_hours),
        )
        .await?;
        let verify_url = format!("{base_url}/portal/verify?token={token}");
        enqueue_email(
            &mut tx,
            NewEmail {
                to_email: account.email,
                to_name: Some(account.first_name.clone()),
                template_key: "portal_verify_email".to_string(),
                subject: "Verify your email for the Sydney Care client portal".to_string(),
                payload: json!({
                    "first_name": account.first_name,
                    "verify_url": verify_url,
                    "expires_hours": config.client_verification_ttl_hours,
                }),
                idempotency_key: format!("client_account:{}:verify:{token_id}", account.id),
                related_type: Some("client_account".to_string()),
                related_id: Some(account.id),
                max_attempts: config.email_max_attempts,
            },
        )
        .await?;
        log_audit(
            &mut tx,
            Some(account.id),
            None,
            "verification_resent",
            json!({}),
        )
        .await?;
    }

    tx.commit().await?;
    Ok(())
}

pub async fn verify_email(pool: &PgPool, config: &Config, token: &str) -> Result<Uuid, AppError> {
    let token = token.trim();
    if token.is_empty() {
        return Err(AppError::validation(
            "This verification link is invalid or has expired.",
        ));
    }
    let token_hash = hash_token(token);
    let base_url = config.app_base_url.trim_end_matches('/').to_string();

    let mut tx = pool.begin().await?;

    #[derive(sqlx::FromRow)]
    struct TokenRow {
        token_id: Uuid,
        account_id: Uuid,
        first_name: String,
        email: String,
        email_verified_at: Option<DateTime<Utc>>,
    }

    let row = sqlx::query_as::<_, TokenRow>(
        r#"
        SELECT t.id AS token_id,
               t.client_account_id AS account_id,
               a.first_name,
               a.email,
               a.email_verified_at
        FROM client_action_tokens t
        JOIN client_accounts a ON a.id = t.client_account_id
        WHERE t.token_hash = $1
          AND t.purpose = 'email_verification'
          AND t.used_at IS NULL
          AND t.expires_at > NOW()
          AND a.is_active = TRUE
        FOR UPDATE OF t
        "#,
    )
    .bind(&token_hash)
    .fetch_optional(&mut *tx)
    .await?
    .ok_or_else(|| AppError::validation("This verification link is invalid or has expired."))?;

    let newly_verified = row.email_verified_at.is_none();
    if newly_verified {
        sqlx::query("UPDATE client_accounts SET email_verified_at = NOW(), updated_at = NOW() WHERE id = $1")
            .bind(row.account_id)
            .execute(&mut *tx)
            .await?;
    }
    let linked_client = link_account_to_client(&mut tx, row.account_id, &row.email).await?;

    sqlx::query("UPDATE client_action_tokens SET used_at = NOW() WHERE id = $1")
        .bind(row.token_id)
        .execute(&mut *tx)
        .await?;

    if newly_verified {
        log_audit(
            &mut tx,
            Some(row.account_id),
            linked_client,
            "email_verified",
            json!({ "client_linked": linked_client.is_some() }),
        )
        .await?;
        let portal_url = format!("{base_url}/portal");
        enqueue_email(
            &mut tx,
            NewEmail {
                to_email: row.email.clone(),
                to_name: Some(row.first_name.clone()),
                template_key: "portal_welcome".to_string(),
                subject: "Welcome to your Sydney Care client portal".to_string(),
                payload: json!({
                    "first_name": row.first_name,
                    "portal_url": portal_url,
                }),
                idempotency_key: format!("client_account:{}:welcome", row.account_id),
                related_type: Some("client_account".to_string()),
                related_id: Some(row.account_id),
                max_attempts: config.email_max_attempts,
            },
        )
        .await?;
    }

    tx.commit().await?;
    Ok(row.account_id)
}

pub async fn login(
    pool: &PgPool,
    config: &Config,
    email: &str,
    password: &str,
) -> Result<ClientLoginResult, AppError> {
    let email = email.trim().to_lowercase();
    if email.is_empty() || password.is_empty() {
        return Err(AppError::validation("Email and password are required."));
    }

    #[derive(sqlx::FromRow)]
    struct AccountRow {
        id: Uuid,
        client_id: Option<Uuid>,
        first_name: String,
        last_name: String,
        email: String,
        phone: String,
        suburb: String,
        password_hash: String,
        email_verified_at: Option<DateTime<Utc>>,
        is_active: bool,
        has_avatar: bool,
    }

    let row = sqlx::query_as::<_, AccountRow>(
        r#"
        SELECT id, client_id, first_name, last_name, email, phone, suburb,
               password_hash, email_verified_at, is_active,
               (avatar IS NOT NULL) AS has_avatar
        FROM client_accounts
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
    if !row.is_active {
        return Err(AppError::unauthorized("Invalid email or password."));
    }

    let hash = row.password_hash.clone();
    let password_owned = password.to_string();
    let valid = tokio::task::spawn_blocking(move || verify_password(&password_owned, &hash))
        .await
        .unwrap_or(false);
    if !valid {
        return Err(AppError::unauthorized("Invalid email or password."));
    }
    if row.email_verified_at.is_none() {
        return Err(AppError::forbidden(
            "Please verify your email address before signing in.",
        ));
    }

    let token = generate_token();
    let token_hash = hash_token(&token);
    let expires_at = Utc::now() + Duration::hours(config.client_session_ttl_hours);
    let mut tx = pool.begin().await?;
    sqlx::query(
        r#"
        INSERT INTO client_sessions (id, client_account_id, token_hash, expires_at)
        VALUES ($1, $2, $3, $4)
        "#,
    )
    .bind(Uuid::now_v7())
    .bind(row.id)
    .bind(&token_hash)
    .bind(expires_at)
    .execute(&mut *tx)
    .await?;
    sqlx::query(
        "UPDATE client_accounts SET last_login_at = NOW(), updated_at = NOW() WHERE id = $1",
    )
    .bind(row.id)
    .execute(&mut *tx)
    .await?;
    log_audit(&mut tx, Some(row.id), row.client_id, "login", json!({})).await?;
    tx.commit().await?;

    Ok(ClientLoginResult {
        account: ClientAccount {
            id: row.id,
            client_id: row.client_id,
            first_name: row.first_name,
            last_name: row.last_name,
            email: row.email,
            phone: row.phone,
            suburb: row.suburb,
            email_verified_at: row.email_verified_at,
            is_active: row.is_active,
            has_avatar: row.has_avatar,
        },
        token,
        expires_at,
    })
}

pub async fn logout(pool: &PgPool, token: &str) -> Result<(), AppError> {
    let token_hash = hash_token(token);
    let mut tx = pool.begin().await?;
    let account_id: Option<Uuid> = sqlx::query_scalar(
        r#"
        UPDATE client_sessions
        SET revoked_at = NOW()
        WHERE token_hash = $1 AND revoked_at IS NULL
        RETURNING client_account_id
        "#,
    )
    .bind(token_hash)
    .fetch_optional(&mut *tx)
    .await?;
    if let Some(account_id) = account_id {
        log_audit(&mut tx, Some(account_id), None, "logout", json!({})).await?;
    }
    tx.commit().await?;
    Ok(())
}

pub async fn get_session(pool: &PgPool, token: &str) -> Result<ClientAccount, AppError> {
    if token.trim().is_empty() {
        return Err(AppError::unauthorized("Please sign in to continue."));
    }
    let token_hash = hash_token(token);
    let account = sqlx::query_as::<_, ClientAccount>(
        r#"
        SELECT a.id, a.client_id, a.first_name, a.last_name, a.email, a.phone,
               a.suburb, a.email_verified_at, a.is_active,
               (a.avatar IS NOT NULL) AS has_avatar
        FROM client_sessions s
        JOIN client_accounts a ON a.id = s.client_account_id
        WHERE s.token_hash = $1
          AND s.revoked_at IS NULL
          AND s.expires_at > NOW()
          AND a.is_active = TRUE
          AND a.email_verified_at IS NOT NULL
        LIMIT 1
        "#,
    )
    .bind(token_hash)
    .fetch_optional(pool)
    .await?;

    account.ok_or_else(|| AppError::unauthorized("Your session has expired. Please sign in again."))
}

pub async fn request_password_reset(
    pool: &PgPool,
    config: &Config,
    email: &str,
) -> Result<(), AppError> {
    let email = email.trim().to_lowercase();
    if email.is_empty() || !is_valid_email(&email) {
        return Err(AppError::validation_fields(BTreeMap::from([(
            "email".to_string(),
            "Must be a valid email address.".to_string(),
        )])));
    }

    let base_url = config.app_base_url.trim_end_matches('/').to_string();
    let mut tx = pool.begin().await?;

    #[derive(sqlx::FromRow)]
    struct AccountRow {
        id: Uuid,
        first_name: String,
        email: String,
        client_id: Option<Uuid>,
    }

    let account = sqlx::query_as::<_, AccountRow>(
        r#"
        SELECT id, first_name, email, client_id
        FROM client_accounts
        WHERE lower(email) = lower($1)
          AND email_verified_at IS NOT NULL
          AND is_active = TRUE
        LIMIT 1
        FOR UPDATE
        "#,
    )
    .bind(&email)
    .fetch_optional(&mut *tx)
    .await?;

    if let Some(account) = account {
        let (token_id, token) = issue_action_token(
            &mut tx,
            account.id,
            "password_reset",
            Duration::minutes(config.client_password_reset_ttl_minutes),
        )
        .await?;
        let reset_url = format!("{base_url}/portal/reset-password?token={token}");
        enqueue_email(
            &mut tx,
            NewEmail {
                to_email: account.email,
                to_name: Some(account.first_name.clone()),
                template_key: "portal_password_reset".to_string(),
                subject: "Reset your Sydney Care client portal password".to_string(),
                payload: json!({
                    "first_name": account.first_name,
                    "reset_url": reset_url,
                    "expires_minutes": config.client_password_reset_ttl_minutes,
                }),
                idempotency_key: format!("client_account:{}:reset:{token_id}", account.id),
                related_type: Some("client_account".to_string()),
                related_id: Some(account.id),
                max_attempts: config.email_max_attempts,
            },
        )
        .await?;
        log_audit(
            &mut tx,
            Some(account.id),
            account.client_id,
            "password_reset_requested",
            json!({}),
        )
        .await?;
    }

    tx.commit().await?;
    Ok(())
}

pub async fn reset_password(pool: &PgPool, token: &str, password: &str) -> Result<(), AppError> {
    let mut errors = BTreeMap::new();
    validate_password(password, &mut errors);
    if !errors.is_empty() {
        return Err(AppError::validation_fields(errors));
    }
    let token = token.trim();
    if token.is_empty() {
        return Err(AppError::validation(
            "This reset link is invalid or has expired.",
        ));
    }

    let token_hash = hash_token(token);
    let password_hash = hash_password_blocking(password.to_string()).await?;
    let mut tx = pool.begin().await?;

    #[derive(sqlx::FromRow)]
    struct TokenRow {
        token_id: Uuid,
        account_id: Uuid,
        client_id: Option<Uuid>,
    }

    let row = sqlx::query_as::<_, TokenRow>(
        r#"
        SELECT t.id AS token_id,
               t.client_account_id AS account_id,
               a.client_id
        FROM client_action_tokens t
        JOIN client_accounts a ON a.id = t.client_account_id
        WHERE t.token_hash = $1
          AND t.purpose = 'password_reset'
          AND t.used_at IS NULL
          AND t.expires_at > NOW()
          AND a.is_active = TRUE
        FOR UPDATE OF t
        "#,
    )
    .bind(&token_hash)
    .fetch_optional(&mut *tx)
    .await?
    .ok_or_else(|| AppError::validation("This reset link is invalid or has expired."))?;

    sqlx::query("UPDATE client_accounts SET password_hash = $2, updated_at = NOW() WHERE id = $1")
        .bind(row.account_id)
        .bind(&password_hash)
        .execute(&mut *tx)
        .await?;
    sqlx::query("UPDATE client_action_tokens SET used_at = NOW() WHERE id = $1")
        .bind(row.token_id)
        .execute(&mut *tx)
        .await?;
    sqlx::query(
        r#"
        UPDATE client_sessions
        SET revoked_at = NOW()
        WHERE client_account_id = $1 AND revoked_at IS NULL
        "#,
    )
    .bind(row.account_id)
    .execute(&mut *tx)
    .await?;
    log_audit(
        &mut tx,
        Some(row.account_id),
        row.client_id,
        "password_reset_completed",
        json!({}),
    )
    .await?;
    tx.commit().await?;
    Ok(())
}

pub async fn record_failed_login(pool: &PgPool, email: &str) {
    // Failed attempts are deliberately audited only when an account exists,
    // without revealing existence to the caller.
    let email = email.trim().to_lowercase();
    let account_id: Option<Uuid> =
        sqlx::query_scalar("SELECT id FROM client_accounts WHERE lower(email) = lower($1) LIMIT 1")
            .bind(&email)
            .fetch_optional(pool)
            .await
            .unwrap_or(None);
    if let Some(account_id) = account_id {
        if let Ok(mut conn) = pool.acquire().await {
            let _ = log_audit(&mut conn, Some(account_id), None, "login_failed", json!({})).await;
        }
    }
}

async fn ensure_account_linked(
    conn: &mut PgConnection,
    account: &ClientAccount,
) -> Result<Option<Uuid>, AppError> {
    if let Some(client_id) = account.client_id {
        return Ok(Some(client_id));
    }
    let linked = link_account_to_client(conn, account.id, &account.email).await?;
    if linked.is_some() {
        log_audit(conn, Some(account.id), linked, "account_linked", json!({})).await?;
    }
    Ok(linked)
}

const PORTAL_APPOINTMENT_SELECT: &str = r#"
SELECT a.id,
       COALESCE(s.title, 'General support') AS service,
       s.slug AS service_slug,
       COALESCE(k.name, 'Unassigned') AS carer,
       a.starts_at,
       a.duration_minutes,
       a.suburb,
       a.status,
       pr.id AS pending_request_id,
       pr.kind AS pending_request_kind,
       pr.preferred_starts_at AS pending_request_preferred_at,
       pr.note AS pending_request_note,
       pr.status AS pending_request_status,
       pr.created_at AS pending_request_created_at
FROM appointments a
LEFT JOIN services s ON s.id = a.service_id
LEFT JOIN carers k ON k.id = a.carer_id
LEFT JOIN LATERAL (
    SELECT r.id, r.kind, r.preferred_starts_at, r.note, r.status, r.created_at
    FROM appointment_change_requests r
    WHERE r.appointment_id = a.id
      AND r.status = 'pending'
      AND (r.client_account_id = $2 OR r.client_account_id IS NULL)
    ORDER BY r.created_at DESC
    LIMIT 1
) pr ON TRUE
"#;

pub async fn get_dashboard(
    pool: &PgPool,
    account: &ClientAccount,
) -> Result<PortalDashboard, AppError> {
    let mut tx = pool.begin().await?;
    let linked_client_id = ensure_account_linked(&mut tx, account).await?;

    #[derive(sqlx::FromRow)]
    struct ContactRow {
        first_name: String,
        last_name: String,
        email: String,
        phone: String,
        suburb: String,
        client_linked: bool,
        joined_at: Option<DateTime<Utc>>,
        service_name: Option<String>,
        has_avatar: bool,
    }

    let contact_row = sqlx::query_as::<_, ContactRow>(
        r#"
        SELECT a.first_name,
               a.last_name,
               a.email,
               a.phone,
               a.suburb,
               (a.client_id IS NOT NULL) AS client_linked,
               c.joined_at,
               s.title AS service_name,
               (a.avatar IS NOT NULL) AS has_avatar
        FROM client_accounts a
        LEFT JOIN clients c ON c.id = a.client_id
        LEFT JOIN services s ON s.id = c.service_id
        WHERE a.id = $1
        "#,
    )
    .bind(account.id)
    .fetch_one(&mut *tx)
    .await?;

    let (upcoming, past) = if let Some(client_id) = linked_client_id {
        let upcoming_sql = format!(
            r#"
            {PORTAL_APPOINTMENT_SELECT}
            WHERE a.client_id = $1
              AND a.starts_at >= NOW()
              AND a.status IN ('pending', 'confirmed')
            ORDER BY a.starts_at ASC
            "#
        );
        let upcoming = sqlx::query_as::<_, PortalAppointmentRecord>(&upcoming_sql)
            .bind(client_id)
            .bind(account.id)
            .fetch_all(&mut *tx)
            .await?;

        let past_sql = format!(
            r#"
            {PORTAL_APPOINTMENT_SELECT}
            WHERE a.client_id = $1
              AND (a.starts_at < NOW() OR a.status IN ('completed', 'cancelled'))
            ORDER BY a.starts_at DESC
            LIMIT 50
            "#
        );
        let past = sqlx::query_as::<_, PortalAppointmentRecord>(&past_sql)
            .bind(client_id)
            .bind(account.id)
            .fetch_all(&mut *tx)
            .await?;
        (upcoming, past)
    } else {
        (Vec::new(), Vec::new())
    };

    let services = sqlx::query_as::<_, PortalServiceOption>(
        r#"
        SELECT slug, title
        FROM services
        WHERE is_active = TRUE
        ORDER BY number ASC, title ASC
        "#,
    )
    .fetch_all(&mut *tx)
    .await?;

    tx.commit().await?;

    Ok(PortalDashboard {
        contact: ContactRecord {
            first_name: contact_row.first_name,
            last_name: contact_row.last_name,
            email: contact_row.email,
            phone: contact_row.phone,
            suburb: contact_row.suburb,
            client_linked: contact_row.client_linked,
            client_since: contact_row.joined_at,
            service_name: contact_row.service_name,
            has_avatar: contact_row.has_avatar,
        },
        upcoming,
        past,
        services,
    })
}

pub async fn update_contact(
    pool: &PgPool,
    account: &ClientAccount,
    phone: &str,
    suburb: &str,
) -> Result<ContactRecord, AppError> {
    let phone = phone.trim().to_string();
    let suburb = suburb.trim().to_string();
    let mut errors = BTreeMap::new();
    if phone.is_empty() {
        errors.insert(
            "phone".to_string(),
            "Contact phone number is required.".to_string(),
        );
    } else if phone.chars().count() > 40 {
        errors.insert(
            "phone".to_string(),
            "Phone number must be 40 characters or fewer.".to_string(),
        );
    }
    if suburb.is_empty() {
        errors.insert("suburb".to_string(), "Location is required.".to_string());
    } else if suburb.chars().count() > 100 {
        errors.insert(
            "suburb".to_string(),
            "Location must be 100 characters or fewer.".to_string(),
        );
    }
    if !errors.is_empty() {
        return Err(AppError::validation_fields(errors));
    }

    let mut tx = pool.begin().await?;
    let linked_client_id = ensure_account_linked(&mut tx, account).await?;
    sqlx::query(
        r#"
        UPDATE client_accounts
        SET phone = $2, suburb = $3, updated_at = NOW()
        WHERE id = $1
        "#,
    )
    .bind(account.id)
    .bind(&phone)
    .bind(&suburb)
    .execute(&mut *tx)
    .await?;
    if let Some(client_id) = linked_client_id {
        sqlx::query(
            r#"
            UPDATE clients
            SET phone = $2, suburb = $3, updated_at = NOW()
            WHERE id = $1
            "#,
        )
        .bind(client_id)
        .bind(&phone)
        .bind(&suburb)
        .execute(&mut *tx)
        .await?;
    }
    log_audit(
        &mut tx,
        Some(account.id),
        linked_client_id,
        "contact_updated",
        json!({ "fields": ["phone", "suburb"] }),
    )
    .await?;

    let contact = fetch_contact(&mut tx, account.id).await?;
    tx.commit().await?;
    Ok(contact)
}

async fn fetch_contact(
    conn: &mut PgConnection,
    account_id: Uuid,
) -> Result<ContactRecord, AppError> {
    #[derive(sqlx::FromRow)]
    struct ContactRow {
        first_name: String,
        last_name: String,
        email: String,
        phone: String,
        suburb: String,
        client_linked: bool,
        joined_at: Option<DateTime<Utc>>,
        service_name: Option<String>,
        has_avatar: bool,
    }
    let row = sqlx::query_as::<_, ContactRow>(
        r#"
        SELECT a.first_name,
               a.last_name,
               a.email,
               a.phone,
               a.suburb,
               (a.client_id IS NOT NULL) AS client_linked,
               c.joined_at,
               s.title AS service_name,
               (a.avatar IS NOT NULL) AS has_avatar
        FROM client_accounts a
        LEFT JOIN clients c ON c.id = a.client_id
        LEFT JOIN services s ON s.id = c.service_id
        WHERE a.id = $1
        "#,
    )
    .bind(account_id)
    .fetch_one(&mut *conn)
    .await?;
    Ok(ContactRecord {
        first_name: row.first_name,
        last_name: row.last_name,
        email: row.email,
        phone: row.phone,
        suburb: row.suburb,
        client_linked: row.client_linked,
        client_since: row.joined_at,
        service_name: row.service_name,
        has_avatar: row.has_avatar,
    })
}

pub async fn create_change_request(
    pool: &PgPool,
    config: &Config,
    account: &ClientAccount,
    input: NewChangeRequestInput,
) -> Result<CreatedChangeRequest, AppError> {
    let kind = match input.kind.trim().to_ascii_lowercase().as_str() {
        "reschedule" | "reschedule_request" => "reschedule",
        "cancellation" | "cancel" | "cancel_request" => "cancellation",
        _ => {
            return Err(AppError::validation_fields(BTreeMap::from([(
                "kind".to_string(),
                "Choose reschedule or cancellation.".to_string(),
            )])))
        }
    };

    let note = input.note.unwrap_or_default().trim().to_string();
    if note.chars().count() > 1000 {
        return Err(AppError::validation_fields(BTreeMap::from([(
            "note".to_string(),
            "Please keep your note under 1000 characters.".to_string(),
        )])));
    }

    let mut preferred_starts_at: Option<DateTime<Utc>> = None;
    if kind == "reschedule" {
        let mut errors = BTreeMap::new();
        let date_text = input
            .preferred_date
            .as_deref()
            .map(str::trim)
            .filter(|value| !value.is_empty());
        let time_text = input
            .preferred_time
            .as_deref()
            .map(str::trim)
            .filter(|value| !value.is_empty());
        let date = date_text.and_then(|value| NaiveDate::parse_from_str(value, "%Y-%m-%d").ok());
        if date_text.is_none() {
            errors.insert(
                "preferred_date".to_string(),
                "Choose a preferred date.".to_string(),
            );
        } else if date.is_none() {
            errors.insert(
                "preferred_date".to_string(),
                "Choose a valid preferred date.".to_string(),
            );
        }
        let time = time_text.and_then(|value| {
            NaiveTime::parse_from_str(value, "%H:%M")
                .or_else(|_| NaiveTime::parse_from_str(value, "%H:%M:%S"))
                .ok()
        });
        if time_text.is_none() {
            errors.insert(
                "preferred_time".to_string(),
                "Choose a preferred time.".to_string(),
            );
        } else if time.is_none() {
            errors.insert(
                "preferred_time".to_string(),
                "Choose a valid preferred time.".to_string(),
            );
        }
        if let (Some(date), Some(time)) = (date, time) {
            match sydney_local_to_utc(date, time.hour(), time.minute(), config.app_timezone) {
                Some(value) if value > Utc::now() => preferred_starts_at = Some(value),
                Some(_) => {
                    errors.insert(
                        "preferred_date".to_string(),
                        "Choose a future date and time.".to_string(),
                    );
                }
                None => {
                    errors.insert(
                        "preferred_date".to_string(),
                        "That date and time is not valid in Sydney.".to_string(),
                    );
                }
            }
        }
        if !errors.is_empty() {
            return Err(AppError::validation_fields(errors));
        }
    }

    let mut tx = pool.begin().await?;
    let client_id = ensure_account_linked(&mut tx, account)
        .await?
        .ok_or_else(|| AppError::not_found("Appointment not found."))?;

    #[derive(sqlx::FromRow)]
    struct AppointmentRow {
        id: Uuid,
        status: String,
        starts_at: DateTime<Utc>,
        duration_minutes: i32,
        service: String,
        carer: String,
        client_name: String,
        client_email: Option<String>,
    }

    let appointment = sqlx::query_as::<_, AppointmentRow>(
        r#"
        SELECT a.id,
               a.status,
               a.starts_at,
               a.duration_minutes,
               COALESCE(s.title, 'General support') AS service,
               COALESCE(k.name, 'Unassigned') AS carer,
               COALESCE(c.first_name || ' ' || c.last_name, 'Client') AS client_name,
               c.email AS client_email
        FROM appointments a
        JOIN clients c ON c.id = a.client_id
        LEFT JOIN services s ON s.id = a.service_id
        LEFT JOIN carers k ON k.id = a.carer_id
        WHERE a.id = $1 AND a.client_id = $2
        FOR UPDATE OF a
        "#,
    )
    .bind(input.appointment_id)
    .bind(client_id)
    .fetch_optional(&mut *tx)
    .await?
    .ok_or_else(|| AppError::not_found("Appointment not found."))?;

    if appointment.status == "completed" || appointment.status == "cancelled" {
        return Err(AppError::conflict(
            "This visit can no longer be changed online. Please contact our team.",
        ));
    }
    if appointment.starts_at <= Utc::now() {
        return Err(AppError::conflict(
            "This visit has already passed. Please contact our team for help.",
        ));
    }

    let has_pending: bool = sqlx::query_scalar(
        r#"
        SELECT EXISTS(
            SELECT 1 FROM appointment_change_requests
            WHERE appointment_id = $1 AND status = 'pending'
        )
        "#,
    )
    .bind(appointment.id)
    .fetch_one(&mut *tx)
    .await?;
    if has_pending {
        return Err(AppError::conflict(
            "There is already a change request awaiting review for this visit.",
        ));
    }

    let request_id = Uuid::now_v7();
    sqlx::query(
        r#"
        INSERT INTO appointment_change_requests (
            id, appointment_id, client_account_id, kind, preferred_starts_at, note
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        "#,
    )
    .bind(request_id)
    .bind(appointment.id)
    .bind(account.id)
    .bind(kind)
    .bind(preferred_starts_at)
    .bind(&note)
    .execute(&mut *tx)
    .await?;

    let created_at: DateTime<Utc> =
        sqlx::query_scalar("SELECT created_at FROM appointment_change_requests WHERE id = $1")
            .bind(request_id)
            .fetch_one(&mut *tx)
            .await?;

    let request = PortalChangeRequestRecord {
        id: request_id,
        kind: kind.to_string(),
        preferred_starts_at,
        note: note.clone(),
        status: "pending".to_string(),
        created_at,
    };

    log_audit(
        &mut tx,
        Some(account.id),
        Some(client_id),
        "change_request_created",
        json!({
            "appointment_id": appointment.id,
            "request_id": request_id,
            "kind": kind,
        }),
    )
    .await?;

    let tz = config.app_timezone;
    let date_label = format_long_date_label(appointment.starts_at, tz);
    let time_label = format_time_label(appointment.starts_at, tz);
    let duration_label = format_duration_label(appointment.duration_minutes);
    let kind_label = if kind == "reschedule" {
        "Reschedule"
    } else {
        "Cancellation"
    };
    let preferred_date_label = preferred_starts_at
        .map(|value| format_long_date_label(value, tz))
        .unwrap_or_default();
    let preferred_time_label = preferred_starts_at
        .map(|value| format_time_label(value, tz))
        .unwrap_or_default();

    insert_notification(
        &mut tx,
        "appointment",
        &format!("{kind_label} requested"),
        &format!(
            "{} · {} · {date_label}, {time_label}",
            appointment.client_name, appointment.service
        ),
        Some("appointment"),
        Some(appointment.id),
    )
    .await?;

    enqueue_email(
        &mut tx,
        NewEmail {
            to_email: account.email.clone(),
            to_name: Some(appointment.client_name.clone()),
            template_key: "portal_change_request_received".to_string(),
            subject: if kind == "reschedule" {
                format!("We've received your reschedule request — {date_label}")
            } else {
                format!("We've received your cancellation request — {date_label}")
            },
            payload: json!({
                "first_name": account.first_name.clone(),
                "kind": kind,
                "kind_label": kind_label,
                "service": appointment.service.clone(),
                "carer": appointment.carer.clone(),
                "date_label": date_label,
                "time_label": time_label,
                "duration_label": duration_label,
                "preferred_date_label": preferred_date_label,
                "preferred_time_label": preferred_time_label,
                "note": note,
                "portal_url": format!("{}/portal", config.app_base_url.trim_end_matches('/')),
            }),
            idempotency_key: format!("change_request:{request_id}:received"),
            related_type: Some("appointment_change_request".to_string()),
            related_id: Some(request_id),
            max_attempts: config.email_max_attempts,
        },
    )
    .await?;

    let staff_email = config.staff_notification_email.clone();
    enqueue_email(
        &mut tx,
        NewEmail {
            to_email: staff_email,
            to_name: Some("Sydney Care team".to_string()),
            template_key: "staff_change_request".to_string(),
            subject: format!(
                "{kind_label} request: {} — {date_label} at {time_label}",
                appointment.client_name
            ),
            payload: json!({
                "client_name": appointment.client_name.clone(),
                "phone": account.phone.clone(),
                "email": appointment.client_email.clone().unwrap_or_else(|| account.email.clone()),
                "service": appointment.service.clone(),
                "kind_label": kind_label,
                "date_label": date_label,
                "time_label": time_label,
                "preferred_date_label": preferred_date_label,
                "preferred_time_label": preferred_time_label,
                "note": note,
            }),
            idempotency_key: format!("change_request:{request_id}:staff"),
            related_type: Some("appointment_change_request".to_string()),
            related_id: Some(request_id),
            max_attempts: config.email_max_attempts,
        },
    )
    .await?;

    tx.commit().await?;
    Ok(CreatedChangeRequest { request })
}

async fn fetch_portal_appointment(
    conn: &mut PgConnection,
    appointment_id: Uuid,
    account_id: Uuid,
) -> Result<PortalAppointmentRecord, AppError> {
    let sql = format!(
        r#"
        {PORTAL_APPOINTMENT_SELECT}
        WHERE a.id = $1
          AND a.client_id = (
              SELECT client_id FROM client_accounts WHERE id = $2
          )
        "#
    );
    let record = sqlx::query_as::<_, PortalAppointmentRecord>(&sql)
        .bind(appointment_id)
        .bind(account_id)
        .fetch_one(&mut *conn)
        .await?;
    Ok(record)
}

pub async fn create_appointment(
    pool: &PgPool,
    config: &Config,
    account: &ClientAccount,
    input: NewBookingInput,
) -> Result<CreatedBooking, AppError> {
    let mut errors = BTreeMap::new();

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
        if value.chars().count() > 1000 {
            errors.insert(
                "notes".to_string(),
                "Please keep your note under 1000 characters.".to_string(),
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
    let (service_id, service_title) = match service_row {
        Some(row) => row,
        None => {
            return Err(AppError::validation_fields(BTreeMap::from([(
                "service".to_string(),
                "Choose a valid service.".to_string(),
            )])));
        }
    };

    let existing_client_id = ensure_account_linked(&mut tx, account).await?;
    let (client_id, client_name, client_phone, suburb) = if let Some(client_id) = existing_client_id
    {
        #[derive(sqlx::FromRow)]
        struct ClientRow {
            first_name: String,
            last_name: String,
            phone: Option<String>,
            suburb: String,
        }
        let row = sqlx::query_as::<_, ClientRow>(
            r#"
            SELECT first_name, last_name, phone, suburb
            FROM clients
            WHERE id = $1
            "#,
        )
        .bind(client_id)
        .fetch_one(&mut *tx)
        .await?;
        let name = format!("{} {}", row.first_name, row.last_name)
            .trim()
            .to_string();
        let phone = row.phone.unwrap_or_default();
        let suburb = if row.suburb.trim().is_empty() {
            "Sydney".to_string()
        } else {
            row.suburb
        };
        (client_id, name, phone, suburb)
    } else {
        let client_id = Uuid::now_v7();
        let name = account.full_name();
        let phone = account.phone.trim().to_string();
        let suburb = if account.suburb.trim().is_empty() {
            "Sydney".to_string()
        } else {
            account.suburb.trim().to_string()
        };
        sqlx::query(
            r#"
            INSERT INTO clients (
                id, first_name, last_name, email, phone, suburb, service_id,
                status, joined_at
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, 'new', NOW())
            "#,
        )
        .bind(client_id)
        .bind(&account.first_name)
        .bind(&account.last_name)
        .bind(&account.email)
        .bind(&phone)
        .bind(&suburb)
        .bind(service_id)
        .execute(&mut *tx)
        .await?;
        sqlx::query(
            r#"
            UPDATE client_accounts
            SET client_id = $2, updated_at = NOW()
            WHERE id = $1 AND client_id IS NULL
            "#,
        )
        .bind(account.id)
        .bind(client_id)
        .execute(&mut *tx)
        .await?;
        log_audit(
            &mut tx,
            Some(account.id),
            Some(client_id),
            "account_linked",
            json!({ "source": "appointment_booking" }),
        )
        .await?;
        (client_id, name, phone, suburb)
    };

    let appointment_id = Uuid::now_v7();
    sqlx::query(
        r#"
        INSERT INTO appointments (
            id, client_id, carer_id, service_id, starts_at, duration_minutes,
            suburb, status, notes, source
        )
        VALUES ($1, $2, NULL, $3, $4, $5, $6, 'pending', $7, 'portal')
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
    let contact_line = if client_phone.trim().is_empty() {
        account.email.clone()
    } else {
        client_phone.clone()
    };

    insert_notification(
        &mut tx,
        "appointment",
        "New appointment booking",
        &format!("{client_name} · {service_title} · {date_label}, {time_label} · {contact_line}"),
        Some("appointment"),
        Some(appointment_id),
    )
    .await?;

    enqueue_email(
        &mut tx,
        NewEmail {
            to_email: account.email.clone(),
            to_name: Some(client_name.clone()),
            template_key: "appointment_request_received".to_string(),
            subject: format!(
                "We've received your appointment request — {date_label} at {time_label}"
            ),
            payload: json!({
                "client_name": client_name,
                "service": service_title,
                "suburb": suburb,
                "phone": client_phone,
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
                "phone": client_phone,
                "email": account.email,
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

    log_audit(
        &mut tx,
        Some(account.id),
        Some(client_id),
        "appointment_requested",
        json!({
            "appointment_id": appointment_id,
            "service": service_title,
            "starts_at": starts_at,
            "duration_minutes": duration_minutes,
            "source": "portal",
        }),
    )
    .await?;

    let appointment = fetch_portal_appointment(&mut tx, appointment_id, account.id).await?;
    tx.commit().await?;
    Ok(CreatedBooking { appointment })
}

/// Optional appointment reminders. Runs from the outbox worker when
/// `APPOINTMENT_REMINDERS_ENABLED=true`; idempotency prevents duplicates.
pub async fn enqueue_due_appointment_reminders(
    pool: &PgPool,
    config: &Config,
) -> Result<usize, AppError> {
    if !config.appointment_reminders_enabled {
        return Ok(0);
    }

    #[derive(sqlx::FromRow)]
    struct ReminderRow {
        appointment_id: Uuid,
        account_id: Uuid,
        client_id: Uuid,
        first_name: String,
        email: String,
        service: String,
        carer: String,
        starts_at: DateTime<Utc>,
        duration_minutes: i32,
        suburb: String,
    }

    let rows = sqlx::query_as::<_, ReminderRow>(
        r#"
        SELECT a.id AS appointment_id,
               ca.id AS account_id,
               c.id AS client_id,
               ca.first_name,
               ca.email,
               COALESCE(s.title, 'General support') AS service,
               COALESCE(k.name, 'Unassigned') AS carer,
               a.starts_at,
               a.duration_minutes,
               a.suburb
        FROM appointments a
        JOIN clients c ON c.id = a.client_id
        JOIN client_accounts ca ON ca.client_id = c.id
        LEFT JOIN services s ON s.id = a.service_id
        LEFT JOIN carers k ON k.id = a.carer_id
        WHERE a.status = 'confirmed'
          AND a.starts_at > NOW()
          AND a.starts_at <= NOW() + ($1::int * INTERVAL '1 hour')
          AND ca.is_active = TRUE
          AND ca.email_verified_at IS NOT NULL
          AND NOT EXISTS (
              SELECT 1 FROM email_outbox eo
              WHERE eo.idempotency_key = 'appointment:' || a.id::text || ':reminder'
          )
        ORDER BY a.starts_at ASC
        LIMIT 100
        "#,
    )
    .bind(config.appointment_reminder_hours as i32)
    .fetch_all(pool)
    .await?;

    let mut enqueued = 0;
    let tz = config.app_timezone;
    let portal_url = format!("{}/portal", config.app_base_url.trim_end_matches('/'));
    let mut conn = pool.acquire().await?;
    for row in rows {
        let date_label = format_long_date_label(row.starts_at, tz);
        let time_label = format_time_label(row.starts_at, tz);
        let duration_label = format_duration_label(row.duration_minutes);
        let id = enqueue_email(
            &mut conn,
            NewEmail {
                to_email: row.email.clone(),
                to_name: Some(row.first_name.clone()),
                template_key: "portal_appointment_reminder".to_string(),
                subject: format!("Reminder: your visit on {date_label} at {time_label}"),
                payload: json!({
                    "first_name": row.first_name,
                    "service": row.service,
                    "carer": row.carer,
                    "date_label": date_label,
                    "time_label": time_label,
                    "duration_label": duration_label,
                    "suburb": row.suburb,
                    "portal_url": portal_url,
                }),
                idempotency_key: format!("appointment:{}:reminder", row.appointment_id),
                related_type: Some("appointment".to_string()),
                related_id: Some(row.appointment_id),
                max_attempts: config.email_max_attempts,
            },
        )
        .await?;
        if id.is_some() {
            enqueued += 1;
            let _ = log_audit(
                &mut conn,
                Some(row.account_id),
                Some(row.client_id),
                "appointment_reminder_queued",
                json!({ "appointment_id": row.appointment_id }),
            )
            .await;
        }
    }
    Ok(enqueued)
}
