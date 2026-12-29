use crate::domain::{sydney_local_to_utc, week_start};
use crate::error::AppError;
use chrono::{DateTime, Duration, Utc};
use chrono_tz::Tz;
use serde_json::Value;
use sqlx::PgPool;
use std::collections::HashMap;
use uuid::Uuid;

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct ServiceRecord {
    pub id: Uuid,
    pub slug: String,
    pub number: String,
    pub category: String,
    pub title: String,
    pub description: String,
    pub icon: String,
    pub image: String,
    pub image_alt: String,
    pub about: String,
    pub help_max_width: i32,
    pub updated_at: DateTime<Utc>,
    #[sqlx(skip)]
    pub help_items: Vec<String>,
}

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct CarerRecord {
    pub id: Uuid,
    pub name: String,
    pub role: String,
    pub is_active: bool,
}

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct PostRecord {
    pub id: Uuid,
    pub slug: String,
    pub title: String,
    pub subtitle: String,
    pub category: String,
    pub image: String,
    pub alt: String,
    pub author_name: String,
    pub author_avatar: String,
    pub published_date: Option<chrono::NaiveDate>,
    pub article_date: Option<chrono::NaiveDate>,
    pub content: Value,
    pub status: String,
    pub owner_name: Option<String>,
    pub due_date: Option<chrono::NaiveDate>,
    pub created_at: chrono::DateTime<chrono::Utc>,
}

#[derive(Debug, Default, Clone)]
pub struct ServiceStats {
    pub active_clients: i64,
    pub scheduled_visits: i64,
    pub scheduled_minutes: i64,
    pub confirmed_visits: i64,
    pub completed_visits: i64,
    pub pending_visits: i64,
}

pub async fn list_services(pool: &PgPool) -> Result<Vec<ServiceRecord>, AppError> {
    let mut services = sqlx::query_as::<_, ServiceRecord>(
        r#"
        SELECT id, slug, number, category, title, description, icon, image, image_alt,
               about, help_max_width, updated_at
        FROM services
        WHERE is_active = TRUE
        ORDER BY number ASC
        "#,
    )
    .fetch_all(pool)
    .await?;

    let items: Vec<(Uuid, String)> = sqlx::query_as(
        r#"
        SELECT service_id, text
        FROM service_help_items
        ORDER BY service_id ASC, position ASC
        "#,
    )
    .fetch_all(pool)
    .await?;

    for service in &mut services {
        service.help_items = items
            .iter()
            .filter(|(service_id, _)| *service_id == service.id)
            .map(|(_, text)| text.clone())
            .collect();
    }

    Ok(services)
}

pub async fn get_service_by_slug(pool: &PgPool, slug: &str) -> Result<ServiceRecord, AppError> {
    let mut service = sqlx::query_as::<_, ServiceRecord>(
        r#"
        SELECT id, slug, number, category, title, description, icon, image, image_alt,
               about, help_max_width, updated_at
        FROM services
        WHERE slug = $1 AND is_active = TRUE
        LIMIT 1
        "#,
    )
    .bind(slug)
    .fetch_optional(pool)
    .await?
    .ok_or_else(|| AppError::not_found("Service not found."))?;

    service.help_items = sqlx::query_scalar(
        r#"
        SELECT text
        FROM service_help_items
        WHERE service_id = $1
        ORDER BY position ASC
        "#,
    )
    .bind(service.id)
    .fetch_all(pool)
    .await?;

    Ok(service)
}

pub async fn list_carers(pool: &PgPool) -> Result<Vec<CarerRecord>, AppError> {
    let rows = sqlx::query_as::<_, CarerRecord>(
        r#"
        SELECT id, name, role, is_active
        FROM carers
        WHERE is_active = TRUE
        ORDER BY id ASC
        "#,
    )
    .fetch_all(pool)
    .await?;
    Ok(rows)
}

/// Counts active clients grouped by their assigned service.
pub async fn active_clients_by_service(pool: &PgPool) -> Result<HashMap<Uuid, i64>, AppError> {
    let rows: Vec<(Uuid, i64)> = sqlx::query_as(
        r#"
        SELECT service_id, COUNT(*)::bigint
        FROM clients
        WHERE status = 'active' AND service_id IS NOT NULL
        GROUP BY service_id
        "#,
    )
    .fetch_all(pool)
    .await?;
    Ok(rows.into_iter().collect())
}

/// Real operational stats for the current Sydney week, grouped by service.
pub async fn service_stats(pool: &PgPool, tz: Tz) -> Result<HashMap<Uuid, ServiceStats>, AppError> {
    let mut stats: HashMap<Uuid, ServiceStats> = active_clients_by_service(pool)
        .await?
        .into_iter()
        .map(|(service_id, active_clients)| {
            (
                service_id,
                ServiceStats {
                    active_clients,
                    ..ServiceStats::default()
                },
            )
        })
        .collect();

    let today = Utc::now().with_timezone(&tz).date_naive();
    let monday = week_start(today);
    let start_utc = sydney_local_to_utc(monday, 0, 0, tz)
        .ok_or_else(|| AppError::Internal(anyhow::anyhow!("invalid week start")))?;
    let end_day = monday + Duration::days(7);
    let end_utc = sydney_local_to_utc(end_day, 0, 0, tz)
        .ok_or_else(|| AppError::Internal(anyhow::anyhow!("invalid week end")))?;

    #[derive(sqlx::FromRow)]
    struct AppointmentStatsRow {
        service_id: Uuid,
        scheduled_visits: i64,
        scheduled_minutes: i64,
        confirmed_visits: i64,
        completed_visits: i64,
        pending_visits: i64,
    }

    let rows = sqlx::query_as::<_, AppointmentStatsRow>(
        r#"
        SELECT service_id,
               COUNT(*) FILTER (WHERE status <> 'cancelled')::bigint AS scheduled_visits,
               COALESCE(SUM(duration_minutes) FILTER (WHERE status <> 'cancelled'), 0)::bigint AS scheduled_minutes,
               COUNT(*) FILTER (WHERE status = 'confirmed')::bigint AS confirmed_visits,
               COUNT(*) FILTER (WHERE status = 'completed')::bigint AS completed_visits,
               COUNT(*) FILTER (WHERE status = 'pending')::bigint AS pending_visits
        FROM appointments
        WHERE service_id IS NOT NULL
          AND starts_at >= $1
          AND starts_at < $2
        GROUP BY service_id
        "#,
    )
    .bind(start_utc)
    .bind(end_utc)
    .fetch_all(pool)
    .await?;

    for row in rows {
        let entry = stats.entry(row.service_id).or_default();
        entry.scheduled_visits = row.scheduled_visits;
        entry.scheduled_minutes = row.scheduled_minutes;
        entry.confirmed_visits = row.confirmed_visits;
        entry.completed_visits = row.completed_visits;
        entry.pending_visits = row.pending_visits;
    }

    Ok(stats)
}

pub async fn list_published_posts(pool: &PgPool) -> Result<Vec<PostRecord>, AppError> {
    let rows = sqlx::query_as::<_, PostRecord>(
        r#"
        SELECT id, slug, title, subtitle, category, image, alt, author_name, author_avatar,
               published_date, article_date, content, status, owner_name, due_date, created_at
        FROM blog_posts
        WHERE status = 'published'
        ORDER BY published_date DESC NULLS LAST, created_at ASC
        "#,
    )
    .fetch_all(pool)
    .await?;
    Ok(rows)
}

pub async fn get_published_post(pool: &PgPool, slug: &str) -> Result<PostRecord, AppError> {
    sqlx::query_as::<_, PostRecord>(
        r#"
        SELECT id, slug, title, subtitle, category, image, alt, author_name, author_avatar,
               published_date, article_date, content, status, owner_name, due_date, created_at
        FROM blog_posts
        WHERE slug = $1 AND status = 'published'
        LIMIT 1
        "#,
    )
    .bind(slug)
    .fetch_optional(pool)
    .await?
    .ok_or_else(|| AppError::not_found("Post not found."))
}

pub async fn list_pipeline_posts(pool: &PgPool) -> Result<Vec<PostRecord>, AppError> {
    let rows = sqlx::query_as::<_, PostRecord>(
        r#"
        SELECT id, slug, title, subtitle, category, image, alt, author_name, author_avatar,
               published_date, article_date, content, status, owner_name, due_date, created_at
        FROM blog_posts
        WHERE status IN ('draft', 'in_review', 'scheduled')
        ORDER BY due_date ASC NULLS LAST, created_at ASC
        "#,
    )
    .fetch_all(pool)
    .await?;
    Ok(rows)
}
