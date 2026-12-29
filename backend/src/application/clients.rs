use crate::domain::ClientStatus;
use crate::error::AppError;
use chrono::{DateTime, NaiveDate, Utc};
use sqlx::PgPool;
use uuid::Uuid;

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct ClientRecord {
    pub id: Uuid,
    pub first_name: String,
    pub last_name: String,
    pub date_of_birth: Option<NaiveDate>,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub suburb: String,
    pub service_id: Option<Uuid>,
    pub service: String,
    pub carer_id: Option<Uuid>,
    pub carer: String,
    pub status: String,
    pub joined_at: DateTime<Utc>,
    pub review_date: Option<NaiveDate>,
    pub next_visit_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Default, Clone)]
pub struct ClientCounts {
    pub all: i64,
    pub active: i64,
    pub new: i64,
    pub on_hold: i64,
}

pub struct ClientListResult {
    pub clients: Vec<ClientRecord>,
    pub counts: ClientCounts,
}

pub async fn counts(pool: &PgPool) -> Result<ClientCounts, AppError> {
    let rows: Vec<(String, i64)> =
        sqlx::query_as("SELECT status, COUNT(*)::bigint FROM clients GROUP BY status")
            .fetch_all(pool)
            .await?;
    let mut counts = ClientCounts::default();
    for (status, count) in rows {
        counts.all += count;
        match status.as_str() {
            "active" => counts.active = count,
            "new" => counts.new = count,
            "on_hold" => counts.on_hold = count,
            _ => {}
        }
    }
    Ok(counts)
}

pub async fn list(
    pool: &PgPool,
    status: Option<ClientStatus>,
    q: Option<&str>,
) -> Result<ClientListResult, AppError> {
    let status_filter = status.map(|value| value.as_str().to_string());
    let q_filter = q
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty());

    let clients = sqlx::query_as::<_, ClientRecord>(
        r#"
        SELECT c.id,
               c.first_name,
               c.last_name,
               c.date_of_birth,
               c.email,
               c.phone,
               c.suburb,
               c.service_id,
               COALESCE(s.title, 'General support') AS service,
               c.carer_id,
               COALESCE(k.name, 'Unassigned') AS carer,
               c.status,
               c.joined_at,
               c.review_date,
               na.starts_at AS next_visit_at
        FROM clients c
        LEFT JOIN services s ON s.id = c.service_id
        LEFT JOIN carers k ON k.id = c.carer_id
        LEFT JOIN LATERAL (
            SELECT a.starts_at
            FROM appointments a
            WHERE a.client_id = c.id
              AND a.starts_at >= NOW()
              AND a.status IN ('confirmed', 'pending')
            ORDER BY a.starts_at ASC
            LIMIT 1
        ) na ON TRUE
        WHERE ($1::text IS NULL OR c.status = $1)
          AND (
            $2::text IS NULL
            OR (c.first_name || ' ' || c.last_name) ILIKE '%' || $2 || '%'
            OR c.suburb ILIKE '%' || $2 || '%'
            OR COALESCE(s.title, '') ILIKE '%' || $2 || '%'
            OR COALESCE(k.name, '') ILIKE '%' || $2 || '%'
          )
        ORDER BY c.id ASC
        "#,
    )
    .bind(status_filter)
    .bind(q_filter)
    .fetch_all(pool)
    .await?;

    let counts = counts(pool).await?;

    Ok(ClientListResult { clients, counts })
}
