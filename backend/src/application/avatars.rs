use crate::application::portal::{self, ClientAccount};
use crate::application::team::{self, TeamMember};
use crate::error::AppError;
use serde_json::json;
use sqlx::PgPool;
use std::collections::BTreeMap;
use uuid::Uuid;

pub const MAX_AVATAR_BYTES: usize = 2 * 1024 * 1024;

pub fn avatar_validation(message: &str) -> AppError {
    AppError::validation_fields(BTreeMap::from([(
        "avatar".to_string(),
        message.to_string(),
    )]))
}

/// Returns the MIME type for the supported avatar image formats. The bytes are
/// checked by signature rather than trusting the browser supplied MIME type.
pub fn detect_avatar_content_type(bytes: &[u8]) -> Option<&'static str> {
    if bytes.len() >= 3 && bytes[0] == 0xff && bytes[1] == 0xd8 && bytes[2] == 0xff {
        return Some("image/jpeg");
    }
    if bytes.len() >= 8 && bytes[..8] == [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] {
        return Some("image/png");
    }
    if bytes.len() >= 12 && &bytes[..4] == b"RIFF" && &bytes[8..12] == b"WEBP" {
        return Some("image/webp");
    }
    None
}

pub fn validate_avatar(bytes: &[u8]) -> Result<&'static str, AppError> {
    if bytes.is_empty() {
        return Err(avatar_validation("Choose an image to upload."));
    }
    if bytes.len() > MAX_AVATAR_BYTES {
        return Err(avatar_validation(
            "Profile photo must be 2 MB or smaller.",
        ));
    }
    detect_avatar_content_type(bytes)
        .ok_or_else(|| avatar_validation("Upload a JPEG, PNG or WebP image."))
}

pub async fn update_staff_avatar(
    pool: &PgPool,
    staff_id: Uuid,
    bytes: &[u8],
) -> Result<(), AppError> {
    validate_avatar(bytes)?;
    let result = sqlx::query(
        r#"
        UPDATE staff_users
        SET avatar = $2, updated_at = NOW()
        WHERE id = $1
        "#,
    )
    .bind(staff_id)
    .bind(bytes)
    .execute(pool)
    .await?;
    if result.rows_affected() == 0 {
        return Err(AppError::not_found("Account not found."));
    }
    Ok(())
}

pub async fn clear_staff_avatar(pool: &PgPool, staff_id: Uuid) -> Result<(), AppError> {
    let result = sqlx::query(
        r#"
        UPDATE staff_users
        SET avatar = NULL, updated_at = NOW()
        WHERE id = $1
        "#,
    )
    .bind(staff_id)
    .execute(pool)
    .await?;
    if result.rows_affected() == 0 {
        return Err(AppError::not_found("Account not found."));
    }
    Ok(())
}

pub async fn staff_avatar(pool: &PgPool, staff_id: Uuid) -> Result<Vec<u8>, AppError> {
    sqlx::query_scalar(
        r#"
        SELECT avatar
        FROM staff_users
        WHERE id = $1 AND avatar IS NOT NULL
        "#,
    )
    .bind(staff_id)
    .fetch_optional(pool)
    .await?
    .ok_or_else(|| AppError::not_found("No profile photo has been uploaded."))
}

pub async fn update_client_avatar(
    pool: &PgPool,
    account: &ClientAccount,
    bytes: &[u8],
) -> Result<(), AppError> {
    validate_avatar(bytes)?;
    let mut tx = pool.begin().await?;
    let result = sqlx::query(
        r#"
        UPDATE client_accounts
        SET avatar = $2, updated_at = NOW()
        WHERE id = $1
        "#,
    )
    .bind(account.id)
    .bind(bytes)
    .execute(&mut *tx)
    .await?;
    if result.rows_affected() == 0 {
        return Err(AppError::not_found("Account not found."));
    }
    portal::log_audit(
        &mut tx,
        Some(account.id),
        account.client_id,
        "avatar_updated",
        json!({}),
    )
    .await?;
    tx.commit().await?;
    Ok(())
}

pub async fn clear_client_avatar(
    pool: &PgPool,
    account: &ClientAccount,
) -> Result<(), AppError> {
    let mut tx = pool.begin().await?;
    let result = sqlx::query(
        r#"
        UPDATE client_accounts
        SET avatar = NULL, updated_at = NOW()
        WHERE id = $1
        "#,
    )
    .bind(account.id)
    .execute(&mut *tx)
    .await?;
    if result.rows_affected() == 0 {
        return Err(AppError::not_found("Account not found."));
    }
    portal::log_audit(
        &mut tx,
        Some(account.id),
        account.client_id,
        "avatar_removed",
        json!({}),
    )
    .await?;
    tx.commit().await?;
    Ok(())
}

pub async fn client_avatar(pool: &PgPool, account_id: Uuid) -> Result<Vec<u8>, AppError> {
    sqlx::query_scalar(
        r#"
        SELECT avatar
        FROM client_accounts
        WHERE id = $1 AND avatar IS NOT NULL
        "#,
    )
    .bind(account_id)
    .fetch_optional(pool)
    .await?
    .ok_or_else(|| AppError::not_found("No profile photo has been uploaded."))
}

pub async fn update_team_avatar(
    pool: &PgPool,
    member: &TeamMember,
    bytes: &[u8],
) -> Result<(), AppError> {
    validate_avatar(bytes)?;
    let mut tx = pool.begin().await?;
    let result = sqlx::query(
        r#"
        UPDATE carers
        SET avatar = $2, updated_at = NOW()
        WHERE id = $1
        "#,
    )
    .bind(member.id)
    .bind(bytes)
    .execute(&mut *tx)
    .await?;
    if result.rows_affected() == 0 {
        return Err(AppError::not_found("Account not found."));
    }
    team::log_audit(
        &mut tx,
        Some(member.id),
        None,
        Some(member.id),
        "avatar_updated",
        json!({}),
    )
    .await?;
    tx.commit().await?;
    Ok(())
}

pub async fn clear_team_avatar(pool: &PgPool, member: &TeamMember) -> Result<(), AppError> {
    let mut tx = pool.begin().await?;
    let result = sqlx::query(
        r#"
        UPDATE carers
        SET avatar = NULL, updated_at = NOW()
        WHERE id = $1
        "#,
    )
    .bind(member.id)
    .execute(&mut *tx)
    .await?;
    if result.rows_affected() == 0 {
        return Err(AppError::not_found("Account not found."));
    }
    team::log_audit(
        &mut tx,
        Some(member.id),
        None,
        Some(member.id),
        "avatar_removed",
        json!({}),
    )
    .await?;
    tx.commit().await?;
    Ok(())
}

pub async fn team_avatar(pool: &PgPool, member_id: Uuid) -> Result<Vec<u8>, AppError> {
    sqlx::query_scalar(
        r#"
        SELECT avatar
        FROM carers
        WHERE id = $1 AND avatar IS NOT NULL
        "#,
    )
    .bind(member_id)
    .fetch_optional(pool)
    .await?
    .ok_or_else(|| AppError::not_found("No profile photo has been uploaded."))
}
