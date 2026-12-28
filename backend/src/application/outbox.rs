use crate::domain::is_valid_email;
use crate::error::AppError;
use serde_json::Value;
use sqlx::PgConnection;
use uuid::Uuid;

pub struct NewEmail {
    pub to_email: String,
    pub to_name: Option<String>,
    pub template_key: String,
    pub subject: String,
    pub payload: Value,
    pub idempotency_key: String,
    pub related_type: Option<String>,
    pub related_id: Option<Uuid>,
    pub max_attempts: i32,
}

/// Inserts an outbox entry inside the caller's transaction.
///
/// Returns `Ok(None)` when the recipient address is missing/invalid, or when
/// the idempotency key already exists. Emails are never sent inline.
pub async fn enqueue_email(
    conn: &mut PgConnection,
    email: NewEmail,
) -> Result<Option<Uuid>, AppError> {
    let to = email.to_email.trim().to_lowercase();
    if to.is_empty() || !is_valid_email(&to) {
        tracing::info!(
            template = %email.template_key,
            "skipping email: recipient address missing or invalid"
        );
        return Ok(None);
    }

    let id = Uuid::now_v7();
    let inserted: Option<Uuid> = sqlx::query_scalar(
        r#"
        INSERT INTO email_outbox (
            id, to_email, to_name, template_key, subject, payload, status,
            max_attempts, next_attempt_at, idempotency_key, related_type, related_id
        )
        VALUES ($1, $2, $3, $4, $5, $6, 'queued', $7, NOW(), $8, $9, $10)
        ON CONFLICT (idempotency_key) DO NOTHING
        RETURNING id
        "#,
    )
    .bind(id)
    .bind(&to)
    .bind(email.to_name)
    .bind(&email.template_key)
    .bind(&email.subject)
    .bind(email.payload)
    .bind(email.max_attempts)
    .bind(&email.idempotency_key)
    .bind(email.related_type)
    .bind(email.related_id)
    .fetch_optional(conn)
    .await?;

    Ok(inserted)
}

pub async fn insert_notification(
    conn: &mut PgConnection,
    kind: &str,
    title: &str,
    body: &str,
    related_type: Option<&str>,
    related_id: Option<Uuid>,
) -> Result<Uuid, AppError> {
    let id = Uuid::now_v7();
    sqlx::query(
        r#"
        INSERT INTO notifications (id, type, title, body, related_type, related_id)
        VALUES ($1, $2, $3, $4, $5, $6)
        "#,
    )
    .bind(id)
    .bind(kind)
    .bind(title)
    .bind(body)
    .bind(related_type)
    .bind(related_id)
    .execute(conn)
    .await?;
    Ok(id)
}
