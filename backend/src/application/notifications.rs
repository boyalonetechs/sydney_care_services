use crate::error::AppError;
use chrono::{DateTime, Utc};
use sqlx::PgPool;
use uuid::Uuid;

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct NotificationRecord {
    pub id: Uuid,
    pub notification_type: String,
    pub title: String,
    pub body: String,
    pub related_type: Option<String>,
    pub related_id: Option<Uuid>,
    pub created_at: DateTime<Utc>,
    pub is_read: bool,
}

pub struct NotificationListResult {
    pub notifications: Vec<NotificationRecord>,
    pub unread_count: i64,
}

pub async fn list(pool: &PgPool, staff_user_id: Uuid) -> Result<NotificationListResult, AppError> {
    let notifications = sqlx::query_as::<_, NotificationRecord>(
        r#"
        SELECT n.id,
               n.type AS notification_type,
               n.title,
               n.body,
               n.related_type,
               n.related_id,
               n.created_at,
               (r.notification_id IS NOT NULL) AS is_read
        FROM notifications n
        LEFT JOIN staff_notification_reads r
          ON r.notification_id = n.id AND r.staff_user_id = $1
        ORDER BY n.created_at DESC, n.id DESC
        "#,
    )
    .bind(staff_user_id)
    .fetch_all(pool)
    .await?;

    let unread_count = notifications.iter().filter(|n| !n.is_read).count() as i64;
    Ok(NotificationListResult {
        notifications,
        unread_count,
    })
}

pub async fn mark_read(
    pool: &PgPool,
    staff_user_id: Uuid,
    notification_id: Uuid,
) -> Result<(), AppError> {
    let exists: bool =
        sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM notifications WHERE id = $1)")
            .bind(notification_id)
            .fetch_one(pool)
            .await?;
    if !exists {
        return Err(AppError::not_found("Notification not found."));
    }

    sqlx::query(
        r#"
        INSERT INTO staff_notification_reads (staff_user_id, notification_id, read_at)
        VALUES ($1, $2, NOW())
        ON CONFLICT (staff_user_id, notification_id) DO NOTHING
        "#,
    )
    .bind(staff_user_id)
    .bind(notification_id)
    .execute(pool)
    .await?;
    Ok(())
}

pub async fn mark_all_read(pool: &PgPool, staff_user_id: Uuid) -> Result<u64, AppError> {
    let result = sqlx::query(
        r#"
        INSERT INTO staff_notification_reads (staff_user_id, notification_id, read_at)
        SELECT $1, id, NOW() FROM notifications
        ON CONFLICT (staff_user_id, notification_id) DO NOTHING
        "#,
    )
    .bind(staff_user_id)
    .execute(pool)
    .await?;
    Ok(result.rows_affected())
}
