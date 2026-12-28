use crate::application::outbox::{enqueue_email, insert_notification, NewEmail};
use crate::config::Config;
use crate::domain::is_valid_email;
use crate::error::AppError;
use serde_json::json;
use sqlx::PgPool;
use std::collections::BTreeMap;
use uuid::Uuid;

pub struct ContactInput {
    pub first_name: String,
    pub last_name: String,
    pub email: String,
    pub phone: Option<String>,
    pub message: String,
}

pub async fn submit_contact(
    pool: &PgPool,
    config: &Config,
    input: ContactInput,
) -> Result<(Uuid, bool), AppError> {
    let mut errors = BTreeMap::new();

    let first_name = input.first_name.trim().to_string();
    if first_name.is_empty() {
        errors.insert(
            "first_name".to_string(),
            "First name is required.".to_string(),
        );
    } else if first_name.chars().count() > 100 {
        errors.insert(
            "first_name".to_string(),
            "First name must be 100 characters or fewer.".to_string(),
        );
    }

    let last_name = input.last_name.trim().to_string();
    if last_name.chars().count() > 100 {
        errors.insert(
            "last_name".to_string(),
            "Last name must be 100 characters or fewer.".to_string(),
        );
    }

    let email = input.email.trim().to_lowercase();
    if email.is_empty() {
        errors.insert("email".to_string(), "Email is required.".to_string());
    } else if !is_valid_email(&email) {
        errors.insert(
            "email".to_string(),
            "Must be a valid email address.".to_string(),
        );
    }

    let phone = input
        .phone
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty());
    if let Some(phone) = &phone {
        if phone.chars().count() > 40 {
            errors.insert(
                "phone".to_string(),
                "Phone number must be 40 characters or fewer.".to_string(),
            );
        }
    }

    let message = input.message.trim().to_string();
    if message.is_empty() {
        errors.insert("message".to_string(), "Message is required.".to_string());
    } else if message.chars().count() > 5000 {
        errors.insert(
            "message".to_string(),
            "Message must be 5000 characters or fewer.".to_string(),
        );
    }

    if !errors.is_empty() {
        return Err(AppError::validation_fields(errors));
    }

    let mut tx = pool.begin().await?;
    let contact_id = Uuid::now_v7();
    let full_name = format!("{first_name} {last_name}").trim().to_string();

    sqlx::query(
        r#"
        INSERT INTO contact_messages (id, first_name, last_name, email, phone, message)
        VALUES ($1, $2, $3, $4, $5, $6)
        "#,
    )
    .bind(contact_id)
    .bind(&first_name)
    .bind(&last_name)
    .bind(&email)
    .bind(&phone)
    .bind(&message)
    .execute(&mut *tx)
    .await?;

    insert_notification(
        &mut tx,
        "contact",
        "New contact message",
        &format!("{full_name} · {email}"),
        Some("contact_message"),
        Some(contact_id),
    )
    .await?;

    let enqueued = enqueue_email(
        &mut tx,
        NewEmail {
            to_email: email.clone(),
            to_name: Some(full_name.clone()),
            template_key: "contact_received".to_string(),
            subject: "We've received your message".to_string(),
            payload: json!({
                "first_name": first_name,
                "message": message,
            }),
            idempotency_key: format!("contact:{contact_id}:received"),
            related_type: Some("contact_message".to_string()),
            related_id: Some(contact_id),
            max_attempts: config.email_max_attempts,
        },
    )
    .await?;

    enqueue_email(
        &mut tx,
        NewEmail {
            to_email: config.staff_notification_email.clone(),
            to_name: Some("Sydney Care team".to_string()),
            template_key: "staff_contact_message".to_string(),
            subject: format!("New contact message from {full_name}"),
            payload: json!({
                "name": full_name,
                "email": email,
                "phone": phone,
                "message": message,
            }),
            idempotency_key: format!("contact:{contact_id}:staff-new"),
            related_type: Some("contact_message".to_string()),
            related_id: Some(contact_id),
            max_attempts: config.email_max_attempts,
        },
    )
    .await?;

    tx.commit().await?;
    Ok((contact_id, enqueued.is_some()))
}

pub async fn subscribe(
    pool: &PgPool,
    config: &Config,
    email: &str,
) -> Result<(Uuid, bool), AppError> {
    let email = email.trim().to_lowercase();
    if email.is_empty() || !is_valid_email(&email) {
        return Err(AppError::validation_fields(BTreeMap::from([(
            "email".to_string(),
            "Must be a valid email address.".to_string(),
        )])));
    }

    let mut tx = pool.begin().await?;
    let contact_id = Uuid::now_v7();
    let message = "Newsletter subscription request";

    sqlx::query(
        r#"
        INSERT INTO contact_messages (id, first_name, last_name, email, message)
        VALUES ($1, 'Newsletter', '', $2, $3)
        "#,
    )
    .bind(contact_id)
    .bind(&email)
    .bind(message)
    .execute(&mut *tx)
    .await?;

    insert_notification(
        &mut tx,
        "subscribe",
        "New newsletter subscriber",
        &email,
        Some("contact_message"),
        Some(contact_id),
    )
    .await?;

    let enqueued = enqueue_email(
        &mut tx,
        NewEmail {
            to_email: email.clone(),
            to_name: None,
            template_key: "newsletter_subscribed".to_string(),
            subject: "You're subscribed to Sydney Care updates".to_string(),
            payload: json!({ "email": email }),
            idempotency_key: format!("contact:{contact_id}:subscribed"),
            related_type: Some("contact_message".to_string()),
            related_id: Some(contact_id),
            max_attempts: config.email_max_attempts,
        },
    )
    .await?;

    enqueue_email(
        &mut tx,
        NewEmail {
            to_email: config.staff_notification_email.clone(),
            to_name: Some("Sydney Care team".to_string()),
            template_key: "staff_contact_message".to_string(),
            subject: format!("New newsletter subscriber: {email}"),
            payload: json!({
                "name": "Newsletter subscriber",
                "email": email,
                "phone": null,
                "message": message,
            }),
            idempotency_key: format!("contact:{contact_id}:staff-new"),
            related_type: Some("contact_message".to_string()),
            related_id: Some(contact_id),
            max_attempts: config.email_max_attempts,
        },
    )
    .await?;

    tx.commit().await?;
    Ok((contact_id, enqueued.is_some()))
}
