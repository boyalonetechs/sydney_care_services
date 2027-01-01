use crate::application::auth::StaffUser;
use crate::application::team::{log_audit, queue_invitation_email};
use crate::config::Config;
use crate::domain::is_valid_email;
use crate::error::AppError;
use chrono::{DateTime, Utc};
use serde_json::json;
use sqlx::PgPool;
use std::collections::BTreeMap;
use uuid::Uuid;

const CARER_SELECT: &str = r#"
SELECT k.id,
       k.name,
       k.role,
       k.email,
       k.is_active,
       k.invitation_status,
       k.invited_at,
       k.accepted_at,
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
    pub email: Option<String>,
    pub is_active: bool,
    pub invitation_status: String,
    pub invited_at: Option<DateTime<Utc>>,
    pub accepted_at: Option<DateTime<Utc>>,
    pub active_clients: i64,
    pub upcoming_visits: i64,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

pub struct CarerInput {
    pub name: String,
    pub role: String,
    pub email: String,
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
    invitation_status: String,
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

fn validate_email(email: &str) -> Result<String, AppError> {
    let email = email.trim().to_lowercase();
    if email.is_empty() {
        return Err(AppError::validation_fields(BTreeMap::from([(
            "email".to_string(),
            "Enter the team member's email address.".to_string(),
        )])));
    }
    if email.chars().count() > 254 || !is_valid_email(&email) {
        return Err(AppError::validation_fields(BTreeMap::from([(
            "email".to_string(),
            "Must be a valid email address.".to_string(),
        )])));
    }
    Ok(email)
}

fn name_conflict() -> AppError {
    AppError::validation_fields(BTreeMap::from([(
        "name".to_string(),
        "A team member with this name already exists.".to_string(),
    )]))
}

fn email_conflict() -> AppError {
    AppError::validation_fields(BTreeMap::from([(
        "email".to_string(),
        "A team member with this email already exists.".to_string(),
    )]))
}

fn is_unique_violation(error: &sqlx::Error) -> bool {
    matches!(
        error,
        sqlx::Error::Database(db_error) if db_error.code().as_deref() == Some("23505")
    )
}

fn unique_constraint(error: &sqlx::Error) -> Option<&str> {
    match error {
        sqlx::Error::Database(db_error) => db_error.constraint(),
        _ => None,
    }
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

pub async fn create(
    pool: &PgPool,
    config: &Config,
    input: CarerInput,
    actor: &StaffUser,
) -> Result<(CarerDetailRecord, bool), AppError> {
    let (name, role) = validate_fields(&input.name, &input.role)?;
    let email = validate_email(&input.email)?;
    let mut tx = pool.begin().await?;

    let duplicate_name: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM carers WHERE lower(name) = lower($1))",
    )
    .bind(&name)
    .fetch_one(&mut *tx)
    .await?;
    if duplicate_name {
        return Err(name_conflict());
    }

    let duplicate_email: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM carers WHERE lower(email) = lower($1))",
    )
    .bind(&email)
    .fetch_one(&mut *tx)
    .await?;
    if duplicate_email {
        return Err(email_conflict());
    }

    let id = Uuid::now_v7();
    let insert = sqlx::query(
        r#"
        INSERT INTO carers (
            id, name, role, email, is_active, invitation_status, invited_at
        )
        VALUES ($1, $2, $3, $4, FALSE, 'pending', NOW())
        "#,
    )
    .bind(id)
    .bind(&name)
    .bind(&role)
    .bind(&email)
    .execute(&mut *tx)
    .await;

    match insert {
        Ok(_) => {}
        Err(error) if is_unique_violation(&error) => {
            if unique_constraint(&error)
                .map(|constraint| constraint.contains("email"))
                .unwrap_or(false)
            {
                return Err(email_conflict());
            }
            return Err(name_conflict());
        }
        Err(error) => return Err(error.into()),
    }

    let email_queued =
        queue_invitation_email(&mut tx, config, id, &name, &role, &email).await?;
    log_audit(
        &mut tx,
        Some(id),
        Some(actor.id),
        None,
        "invitation_sent",
        json!({
            "email": email,
            "role": role,
        }),
    )
    .await?;

    tx.commit().await?;
    let carer = get(pool, id).await?;
    Ok((carer, email_queued))
}

pub async fn resend_invitation(
    pool: &PgPool,
    config: &Config,
    id: Uuid,
    actor: &StaffUser,
) -> Result<(CarerDetailRecord, bool), AppError> {
    let mut tx = pool.begin().await?;
    #[derive(sqlx::FromRow)]
    struct PendingInviteRow {
        name: String,
        role: String,
        email: Option<String>,
        invitation_status: String,
    }
    let row = sqlx::query_as::<_, PendingInviteRow>(
        r#"
        SELECT name, role, email, invitation_status
        FROM carers
        WHERE id = $1
        FOR UPDATE
        "#,
    )
    .bind(id)
    .fetch_optional(&mut *tx)
    .await?
    .ok_or_else(|| AppError::not_found("Team member not found."))?;

    if row.invitation_status != "pending" {
        return Err(AppError::conflict(
            "Only pending team member invitations can be resent.",
        ));
    }
    let Some(email) = row.email else {
        return Err(AppError::conflict(
            "This team member does not have an email address on file.",
        ));
    };

    let email_queued =
        queue_invitation_email(&mut tx, config, id, &row.name, &row.role, &email).await?;
    log_audit(
        &mut tx,
        Some(id),
        Some(actor.id),
        None,
        "invitation_resent",
        json!({ "email": email }),
    )
    .await?;

    tx.commit().await?;
    let carer = get(pool, id).await?;
    Ok((carer, email_queued))
}

pub async fn update(
    pool: &PgPool,
    id: Uuid,
    input: UpdateCarerInput,
    actor: &StaffUser,
) -> Result<CarerDetailRecord, AppError> {
    if input.name.is_none() && input.role.is_none() && input.is_active.is_none() {
        return Err(AppError::validation(
            "Provide at least one field to update.",
        ));
    }

    let mut tx = pool.begin().await?;
    let existing = sqlx::query_as::<_, ExistingCarer>(
        r#"
        SELECT name, role, is_active, invitation_status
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

    if input.is_active == Some(true) {
        if existing.invitation_status == "pending" {
            return Err(AppError::conflict(
                "This team member must accept their invitation before being activated.",
            ));
        }
        if existing.invitation_status == "deactivated" {
            return Err(AppError::conflict(
                "This team member's invitation was cancelled. Delete them or invite them again.",
            ));
        }
    }

    let is_active = input.is_active.unwrap_or(existing.is_active);
    let deactivating_pending =
        input.is_active == Some(false) && existing.invitation_status == "pending";
    let invitation_status = if deactivating_pending {
        "deactivated"
    } else {
        existing.invitation_status.as_str()
    };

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
            invitation_status = $5,
            updated_at = NOW()
        WHERE id = $1
        "#,
    )
    .bind(id)
    .bind(&name)
    .bind(&role)
    .bind(is_active)
    .bind(invitation_status)
    .execute(&mut *tx)
    .await;

    match update {
        Ok(_) => {}
        Err(error) if is_unique_violation(&error) => return Err(name_conflict()),
        Err(error) => return Err(error.into()),
    }

    if input.is_active == Some(false) {
        sqlx::query(
            r#"
            UPDATE team_sessions
            SET revoked_at = NOW()
            WHERE carer_id = $1 AND revoked_at IS NULL
            "#,
        )
        .bind(id)
        .execute(&mut *tx)
        .await?;
    }
    if deactivating_pending {
        sqlx::query(
            r#"
            UPDATE team_action_tokens
            SET used_at = NOW()
            WHERE carer_id = $1 AND purpose = 'invitation' AND used_at IS NULL
            "#,
        )
        .bind(id)
        .execute(&mut *tx)
        .await?;
    }

    let event_type = if deactivating_pending {
        "invitation_cancelled"
    } else if input.is_active == Some(false) && existing.is_active {
        "team_member_deactivated"
    } else if input.is_active == Some(true) && !existing.is_active {
        "team_member_reactivated"
    } else {
        "team_member_updated"
    };
    log_audit(
        &mut tx,
        Some(id),
        Some(actor.id),
        None,
        event_type,
        json!({
            "name": name,
            "role": role,
            "is_active": is_active,
            "invitation_status": invitation_status,
        }),
    )
    .await?;

    tx.commit().await?;
    get(pool, id).await
}

pub struct DeleteCarerResult {
    pub id: Uuid,
    pub unassigned_clients: i64,
    pub unassigned_appointments: i64,
}

pub async fn delete(
    pool: &PgPool,
    id: Uuid,
    actor: &StaffUser,
) -> Result<DeleteCarerResult, AppError> {
    let mut tx = pool.begin().await?;
    #[derive(sqlx::FromRow)]
    struct DeleteCarerRow {
        name: String,
        role: String,
        email: Option<String>,
        is_active: bool,
        invitation_status: String,
    }

    let existing = sqlx::query_as::<_, DeleteCarerRow>(
        r#"
        SELECT name, role, email, is_active, invitation_status
        FROM carers
        WHERE id = $1
        FOR UPDATE
        "#,
    )
    .bind(id)
    .fetch_optional(&mut *tx)
    .await?
    .ok_or_else(|| AppError::not_found("Team member not found."))?;

    let unassigned_clients = sqlx::query(
        r#"
        UPDATE clients
        SET carer_id = NULL,
            updated_at = NOW()
        WHERE carer_id = $1
        "#,
    )
    .bind(id)
    .execute(&mut *tx)
    .await?
    .rows_affected() as i64;

    let unassigned_appointments = sqlx::query(
        r#"
        UPDATE appointments
        SET carer_id = NULL,
            updated_at = NOW()
        WHERE carer_id = $1
        "#,
    )
    .bind(id)
    .execute(&mut *tx)
    .await?
    .rows_affected() as i64;

    log_audit(
        &mut tx,
        Some(id),
        Some(actor.id),
        None,
        "team_member_deleted",
        json!({
            "name": existing.name,
            "role": existing.role,
            "email": existing.email,
            "is_active": existing.is_active,
            "invitation_status": existing.invitation_status,
            "unassigned_clients": unassigned_clients,
            "unassigned_appointments": unassigned_appointments,
        }),
    )
    .await?;

    sqlx::query("DELETE FROM carers WHERE id = $1")
        .bind(id)
        .execute(&mut *tx)
        .await?;

    tx.commit().await?;
    Ok(DeleteCarerResult {
        id,
        unassigned_clients,
        unassigned_appointments,
    })
}
