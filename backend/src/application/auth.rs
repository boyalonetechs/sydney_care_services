use crate::config::Config;
use crate::domain::StaffRole;
use crate::error::AppError;
use crate::infrastructure::password::{generate_token, hash_token, verify_password};
use chrono::{DateTime, Duration, Utc};
use serde::Serialize;
use sqlx::PgPool;
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, sqlx::FromRow)]
pub struct StaffUser {
    pub id: Uuid,
    pub name: String,
    pub email: String,
    pub role: String,
    pub has_avatar: bool,
}

impl StaffUser {
    pub fn role_enum(&self) -> Option<StaffRole> {
        StaffRole::from_db(&self.role)
    }
}

pub struct LoginResult {
    pub user: StaffUser,
    pub token: String,
    pub expires_at: DateTime<Utc>,
}

#[derive(sqlx::FromRow)]
struct StaffRow {
    id: Uuid,
    name: String,
    email: String,
    role: String,
    password_hash: String,
    is_active: bool,
    has_avatar: bool,
}

pub async fn login(
    pool: &PgPool,
    config: &Config,
    email: &str,
    password: &str,
) -> Result<LoginResult, AppError> {
    let email = email.trim().to_lowercase();
    if email.is_empty() || password.is_empty() {
        return Err(AppError::validation("Email and password are required."));
    }

    let row = sqlx::query_as::<_, StaffRow>(
        r#"
        SELECT id, name, email, role, password_hash, is_active,
               (avatar IS NOT NULL) AS has_avatar
        FROM staff_users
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
        return Err(AppError::unauthorized("This account is inactive."));
    }

    let hash = row.password_hash.clone();
    let password_owned = password.to_string();
    let valid = tokio::task::spawn_blocking(move || verify_password(&password_owned, &hash))
        .await
        .unwrap_or(false);
    if !valid {
        return Err(AppError::unauthorized("Invalid email or password."));
    }

    let token = generate_token();
    let token_hash = hash_token(&token);
    let expires_at = Utc::now() + Duration::hours(config.session_ttl_hours);
    let session_id = Uuid::now_v7();

    sqlx::query(
        r#"
        INSERT INTO staff_sessions (id, staff_user_id, token_hash, expires_at)
        VALUES ($1, $2, $3, $4)
        "#,
    )
    .bind(session_id)
    .bind(row.id)
    .bind(&token_hash)
    .bind(expires_at)
    .execute(pool)
    .await?;

    Ok(LoginResult {
        user: StaffUser {
            id: row.id,
            name: row.name,
            email: row.email,
            role: row.role,
            has_avatar: row.has_avatar,
        },
        token,
        expires_at,
    })
}

pub async fn logout(pool: &PgPool, token: &str) -> Result<(), AppError> {
    let token_hash = hash_token(token);
    sqlx::query(
        r#"
        UPDATE staff_sessions
        SET revoked_at = NOW()
        WHERE token_hash = $1 AND revoked_at IS NULL
        "#,
    )
    .bind(token_hash)
    .execute(pool)
    .await?;
    Ok(())
}

pub async fn get_session(pool: &PgPool, token: &str) -> Result<StaffUser, AppError> {
    if token.trim().is_empty() {
        return Err(AppError::unauthorized("Please sign in to continue."));
    }
    let token_hash = hash_token(token);
    let user = sqlx::query_as::<_, StaffUser>(
        r#"
        SELECT u.id, u.name, u.email, u.role,
               (u.avatar IS NOT NULL) AS has_avatar
        FROM staff_sessions s
        JOIN staff_users u ON u.id = s.staff_user_id
        WHERE s.token_hash = $1
          AND s.revoked_at IS NULL
          AND s.expires_at > NOW()
          AND u.is_active = TRUE
        LIMIT 1
        "#,
    )
    .bind(token_hash)
    .fetch_optional(pool)
    .await?;

    user.ok_or_else(|| AppError::unauthorized("Your session has expired. Please sign in again."))
}
