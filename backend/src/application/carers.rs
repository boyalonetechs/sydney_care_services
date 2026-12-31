use crate::error::AppError;
use chrono::{DateTime, Utc};
use sqlx::PgPool;
use std::collections::BTreeMap;
use uuid::Uuid;

const CARER_SELECT: &str = r#"
SELECT k.id,
       k.name,
       k.role,
       k.is_active,
       (SELECT COUNT(*)::bigint
        FROM clients c
        WHERE c.carer_id = k.id AND c.status = 'active') AS active_clients,
       (SELECT COUNT(*)::bigint
        FROM appointments a
        WHERE a.carer_id = k.id
          AND a.starts_at >= NOW()
          AND a.status IN ('pending', 'confirmed')) AS upcoming_visits,
       k.created_at,
       k.updated_at
FROM carers k
"#;

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct CarerDetailRecord {
    pub id: Uuid,
    pub name: String,
    pub role: String,
    pub is_active: bool,
    pub active_clients: i64,
    pub upcoming_visits: i64,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

pub struct CarerInput {
    pub name: String,
    pub role: String,
}

pub struct UpdateCarerInput {
    pub name: Option<String>,
    pub role: Option<String>,
    pub is_active: Option<bool>,
}

#[derive(sqlx::FromRow)]
struct ExistingCarer {
    name: String,
    role: String,
    is_active: bool,
}

fn normalize_spaces(value: &str) -> String {
    value.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn validate_fields(name: &str, role: &str) -> Result<(String, String), AppError> {
    let mut errors = BTreeMap::new();
    let name = normalize_spaces(name);
    let role = normalize_spaces(role);

    if name.is_empty() {
        errors.insert(
            "name".to_string(),
            "Enter the team member's full name.".to_string(),
        );
    } else if name.chars().count() < 2 {
        errors.insert(
            "name".to_string(),
            "Name must be at least 2 characters.".to_string(),
        );
    } else if name.chars().count() > 120 {
        errors.insert(
            "name".to_string(),
            "Name must be 120 characters or fewer.".to_string(),
        );
    }

    if role.is_empty() {
        errors.insert(
            "role".to_string(),
            "Enter their role or job title.".to_string(),
        );
    } else if role.chars().count() > 80 {
        errors.insert(
            "role".to_string(),
            "Role must be 80 characters or fewer.".to_string(),
        );
    }

    if errors.is_empty() {
        Ok((name, role))
    } else {
        Err(AppError::validation_fields(errors))
    }
}

fn name_conflict() -> AppError {
    AppError::validation_fields(BTreeMap::from([(
        "name".to_string(),
        "A team member with this name already exists.".to_string(),
    )]))
}

fn is_unique_violation(error: &sqlx::Error) -> bool {
    matches!(
        error,
        sqlx::Error::Database(db_error) if db_error.code().as_deref() == Some("23505")
    )
}

pub async fn list(pool: &PgPool) -> Result<Vec<CarerDetailRecord>, AppError> {
    let query = format!(
        "{CARER_SELECT} ORDER BY k.is_active DESC, lower(k.name) ASC, k.id ASC"
    );
    let carers = sqlx::query_as::<_, CarerDetailRecord>(&query)
        .fetch_all(pool)
        .await?;
    Ok(carers)
}

pub async fn get(pool: &PgPool, id: Uuid) -> Result<CarerDetailRecord, AppError> {
    let query = format!("{CARER_SELECT} WHERE k.id = $1 LIMIT 1");
    sqlx::query_as::<_, CarerDetailRecord>(&query)
        .bind(id)
        .fetch_optional(pool)
        .await?
        .ok_or_else(|| AppError::not_found("Team member not found."))
}

pub async fn create(pool: &PgPool, input: CarerInput) -> Result<CarerDetailRecord, AppError> {
    let (name, role) = validate_fields(&input.name, &input.role)?;
    let mut tx = pool.begin().await?;

    let duplicate: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM carers WHERE lower(name) = lower($1))",
    )
    .bind(&name)
    .fetch_one(&mut *tx)
    .await?;
    if duplicate {
        return Err(name_conflict());
    }

    let id = Uuid::now_v7();
    let insert = sqlx::query(
        r#"
        INSERT INTO carers (id, name, role, is_active)
        VALUES ($1, $2, $3, TRUE)
        "#,
    )
    .bind(id)
    .bind(&name)
    .bind(&role)
    .execute(&mut *tx)
    .await;

    match insert {
        Ok(_) => {}
        Err(error) if is_unique_violation(&error) => return Err(name_conflict()),
        Err(error) => return Err(error.into()),
    }

    tx.commit().await?;
    get(pool, id).await
}

pub async fn update(
    pool: &PgPool,
    id: Uuid,
    input: UpdateCarerInput,
) -> Result<CarerDetailRecord, AppError> {
    if input.name.is_none() && input.role.is_none() && input.is_active.is_none() {
        return Err(AppError::validation(
            "Provide at least one field to update.",
        ));
    }

    let mut tx = pool.begin().await?;
    let existing = sqlx::query_as::<_, ExistingCarer>(
        r#"
        SELECT name, role, is_active
        FROM carers
        WHERE id = $1
        FOR UPDATE
        "#,
    )
    .bind(id)
    .fetch_optional(&mut *tx)
    .await?
    .ok_or_else(|| AppError::not_found("Team member not found."))?;

    let (name, role) = validate_fields(
        input.name.as_deref().unwrap_or(&existing.name),
        input.role.as_deref().unwrap_or(&existing.role),
    )?;
    let is_active = input.is_active.unwrap_or(existing.is_active);

    let duplicate: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM carers WHERE lower(name) = lower($1) AND id <> $2)",
    )
    .bind(&name)
    .bind(id)
    .fetch_one(&mut *tx)
    .await?;
    if duplicate {
        return Err(name_conflict());
    }

    let update = sqlx::query(
        r#"
        UPDATE carers
        SET name = $2,
            role = $3,
            is_active = $4,
            updated_at = NOW()
        WHERE id = $1
        "#,
    )
    .bind(id)
    .bind(&name)
    .bind(&role)
    .bind(is_active)
    .execute(&mut *tx)
    .await;

    match update {
        Ok(_) => {}
        Err(error) if is_unique_violation(&error) => return Err(name_conflict()),
        Err(error) => return Err(error.into()),
    }

    tx.commit().await?;
    get(pool, id).await
}
