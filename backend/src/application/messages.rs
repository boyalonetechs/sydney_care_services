use crate::application::auth::StaffUser;
use crate::error::AppError;
use chrono::{DateTime, Utc};
use sqlx::PgPool;
use uuid::Uuid;

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct ContactMessageRecord {
    pub id: Uuid,
    pub kind: String,
    pub first_name: String,
    pub last_name: String,
    pub email: String,
    pub phone: Option<String>,
    pub message: String,
    pub created_at: DateTime<Utc>,
    pub handled_at: Option<DateTime<Utc>>,
    pub handled_by_name: Option<String>,
}

#[derive(Debug, Default, Clone)]
pub struct MessageCounts {
    pub all: i64,
    pub unhandled: i64,
    pub handled: i64,
}

pub struct MessageListResult {
    pub messages: Vec<ContactMessageRecord>,
    pub counts: MessageCounts,
}

const MESSAGE_SELECT: &str = r#"
SELECT m.id,
       CASE
           WHEN m.first_name = 'Newsletter'
                AND m.message = 'Newsletter subscription request'
           THEN 'subscribe'
           ELSE 'contact'
       END AS kind,
       m.first_name,
       m.last_name,
       m.email,
       m.phone,
       m.message,
       m.created_at,
       m.handled_at,
       u.name AS handled_by_name
FROM contact_messages m
LEFT JOIN staff_users u ON u.id = m.handled_by
"#;

async fn counts(pool: &PgPool) -> Result<MessageCounts, AppError> {
    let row: (i64, i64, i64) = sqlx::query_as(
        r#"
        SELECT COUNT(*)::bigint,
               COUNT(*) FILTER (WHERE handled_at IS NULL)::bigint,
               COUNT(*) FILTER (WHERE handled_at IS NOT NULL)::bigint
        FROM contact_messages
        "#,
    )
    .fetch_one(pool)
    .await?;
    Ok(MessageCounts {
        all: row.0,
        unhandled: row.1,
        handled: row.2,
    })
}

pub async fn list(
    pool: &PgPool,
    handled: Option<bool>,
    q: Option<&str>,
) -> Result<MessageListResult, AppError> {
    let q_filter = q
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty());

    let sql = format!(
        r#"
        {MESSAGE_SELECT}
        WHERE ($1::bool IS NULL OR (m.handled_at IS NOT NULL) = $1)
          AND (
            $2::text IS NULL
            OR (m.first_name || ' ' || m.last_name) ILIKE '%' || $2 || '%'
            OR m.email ILIKE '%' || $2 || '%'
            OR COALESCE(m.phone, '') ILIKE '%' || $2 || '%'
            OR m.message ILIKE '%' || $2 || '%'
          )
        ORDER BY (m.handled_at IS NULL) DESC, m.created_at DESC, m.id DESC
        "#
    );
    let messages = sqlx::query_as::<_, ContactMessageRecord>(&sql)
        .bind(handled)
        .bind(q_filter)
        .fetch_all(pool)
        .await?;
    let counts = counts(pool).await?;
    Ok(MessageListResult { messages, counts })
}

pub async fn set_handled(
    pool: &PgPool,
    id: Uuid,
    handled: bool,
    actor: &StaffUser,
) -> Result<(ContactMessageRecord, MessageCounts), AppError> {
    let exists: bool =
        sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM contact_messages WHERE id = $1)")
            .bind(id)
            .fetch_one(pool)
            .await?;
    if !exists {
        return Err(AppError::not_found("Message not found."));
    }

    // Store SLOT date via NOW(). When reopening, the handled columns are cleared.
    // Keep the message body intact so the audit trail remains available.
    sqlx::query(
        r#"
        UPDATE contact_messages
        SET handled_at = CASE WHEN $2 THEN COALESCE(handled_at, NOW()) ELSE NULL END,
            handled_by = CASE WHEN $2 THEN $3 ELSE NULL END
        WHERE id = $1
        "#,
    )
    .bind(id)
    .bind(handled)
    .bind(actor.id)
    .execute(pool)
    .await?;

    let sql = format!("{MESSAGE_SELECT} WHERE m.id = $1 LIMIT 1");
    let message = sqlx::query_as::<_, ContactMessageRecord>(&sql)
        .bind(id)
        .fetch_one(pool)
        .await?;
    let counts = counts(pool).await?;
    Ok((message, counts))
}
