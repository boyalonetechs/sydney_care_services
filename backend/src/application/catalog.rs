use crate::error::AppError;
use serde_json::Value;
use sqlx::PgPool;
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
    pub active_clients: i32,
    pub weekly_hours: i32,
    pub capacity: i32,
    pub trend: String,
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

pub async fn list_services(pool: &PgPool) -> Result<Vec<ServiceRecord>, AppError> {
    let mut services = sqlx::query_as::<_, ServiceRecord>(
        r#"
        SELECT id, slug, number, category, title, description, icon, image, image_alt,
               about, help_max_width, active_clients, weekly_hours, capacity, trend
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
               about, help_max_width, active_clients, weekly_hours, capacity, trend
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
