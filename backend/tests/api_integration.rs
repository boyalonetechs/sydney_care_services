use async_trait::async_trait;
use axum::body::Body;
use axum::http::{header, Method, Request, StatusCode};
use axum::Router;
use chrono::{Duration as ChronoDuration, Utc};
use chrono_tz::Tz;
use serde_json::{json, Value};
use sqlx::postgres::PgPoolOptions;
use sqlx::PgPool;
use std::sync::Arc;
use sydney_care_backend::config::{Config, EmailProvider};
use sydney_care_backend::domain::{sydney_local_to_utc, week_start};
use sydney_care_backend::infrastructure::connect_with_retry;
use sydney_care_backend::infrastructure::email::{
    dispatch_pending, CapturingSender, EmailSender, OutgoingEmail,
};
use sydney_care_backend::infrastructure::password::hash_password;
use sydney_care_backend::{create_app, run_migrations};
use tower::ServiceExt;
use uuid::Uuid;

const ADMIN_EMAIL: &str = "admin@test.local";
const ADMIN_PASSWORD: &str = "TestPass!123";
const CLIENT_EMAIL: &str = "client@example.com";

static DB_LOCK: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

struct Fixture {
    client_id: Uuid,
    pending_appointment_id: Uuid,
    confirmed_appointment_id: Uuid,
    completed_appointment_id: Uuid,
}

struct TestApp {
    app: Router,
    pool: PgPool,
    config: Arc<Config>,
    fixture: Fixture,
}

fn test_database_url() -> String {
    std::env::var("TEST_DATABASE_URL")
        .unwrap_or_else(|_| "postgres://sydney:sydney@127.0.0.1:55432/sydney_care_test".to_string())
}

fn test_config(database_url: String) -> Config {
    Config {
        app_env: "test".into(),
        app_port: 0,
        app_timezone: "Australia/Sydney".parse::<Tz>().unwrap(),
        app_base_url: "http://localhost:3000".into(),
        database_url,
        run_migrations: false,
        session_cookie_name: "sydney_admin_session".into(),
        session_ttl_hours: 12,
        cookie_secure: false,
        cors_allowed_origins: vec!["http://localhost:3000".into()],
        seed_admin_name: "Test Admin".into(),
        seed_admin_email: ADMIN_EMAIL.into(),
        seed_admin_password: ADMIN_PASSWORD.into(),
        email_provider: EmailProvider::Resend,
        email_from_name: "Sydney Care Services".into(),
        email_from_address: "no-reply@sydneycare.local".into(),
        email_reply_to: "hello@sydneycare.local".into(),
        staff_notification_email: "hello@sydneycare.local".into(),
        resend_api_key: None,
        smtp_host: "127.0.0.1".into(),
        smtp_port: 1025,
        smtp_username: None,
        smtp_password: None,
        smtp_starttls: false,
        email_worker_poll_seconds: 1,
        email_max_attempts: 3,
    }
}

async fn reset_test_database(url: &str) {
    let (base, db_part) = url
        .rsplit_once('/')
        .expect("database URL must include a database name");
    let db_name = db_part.split('?').next().unwrap_or("sydney_care_test");
    assert!(
        db_name.ends_with("_test"),
        "refusing to reset a database whose name does not end with _test"
    );
    assert!(
        db_name
            .chars()
            .all(|character| character.is_ascii_alphanumeric() || character == '_'),
        "invalid test database name"
    );

    let admin_url = format!("{base}/postgres");
    let admin = PgPoolOptions::new()
        .max_connections(1)
        .connect(&admin_url)
        .await
        .expect("connect to postgres admin database");
    sqlx::query(&format!(
        "DROP DATABASE IF EXISTS \"{db_name}\" WITH (FORCE)"
    ))
    .execute(&admin)
    .await
    .expect("drop test database");
    sqlx::query(&format!("CREATE DATABASE \"{db_name}\""))
        .execute(&admin)
        .await
        .expect("create test database");
    admin.close().await;
}

async fn insert_fixture(pool: &PgPool) -> Fixture {
    let admin_id = Uuid::from_u128(0xaaaa_aaaa_aaaa_7aaa_8aaa_0000_0000_0001);
    let password = ADMIN_PASSWORD.to_string();
    let password_hash = tokio::task::spawn_blocking(move || hash_password(&password))
        .await
        .unwrap()
        .unwrap();
    sqlx::query(
        r#"
        INSERT INTO staff_users (id, name, email, role, password_hash, is_active)
        VALUES ($1, 'Test Admin', $2, 'admin', $3, TRUE)
        "#,
    )
    .bind(admin_id)
    .bind(ADMIN_EMAIL)
    .bind(password_hash)
    .execute(pool)
    .await
    .unwrap();

    let service_id = Uuid::from_u128(0xbbbb_bbbb_bbbb_7bbb_8bbb_0000_0000_0001);
    sqlx::query(
        r#"
        INSERT INTO services (
            id, slug, number, category, title, description, about, icon, image,
            image_alt, help_max_width
        )
        VALUES (
            $1, 'personal-care', '01', 'Personal Care', 'Personal Care Assistance',
            'Respectful help with personal routines.', 'About personal care.', 'heart',
            '/services/service_hero.jpg', 'Carer with client', 728
        )
        "#,
    )
    .bind(service_id)
    .execute(pool)
    .await
    .unwrap();

    let carer_id = Uuid::from_u128(0xcccc_cccc_cccc_7ccc_8ccc_0000_0000_0001);
    sqlx::query("INSERT INTO carers (id, name, role, is_active) VALUES ($1, 'Ngozi Eze', 'Registered Carer', TRUE)")
        .bind(carer_id)
        .execute(pool)
        .await
        .unwrap();

    let client_id = Uuid::from_u128(0xdddd_dddd_dddd_7ddd_8ddd_0000_0000_0001);
    let tz = "Australia/Sydney".parse::<Tz>().unwrap();
    let today = Utc::now().with_timezone(&tz).date_naive();
    let joined_at = sydney_local_to_utc(today - ChronoDuration::days(90), 9, 0, tz).unwrap();
    sqlx::query(
        r#"
        INSERT INTO clients (
            id, first_name, last_name, date_of_birth, email, phone, suburb,
            service_id, carer_id, status, joined_at
        )
        VALUES ($1, 'Alice', 'Example', '1948-03-14', $2, '+61 400 111 222', 'Randwick', $3, $4, 'active', $5)
        "#,
    )
    .bind(client_id)
    .bind(CLIENT_EMAIL)
    .bind(service_id)
    .bind(carer_id)
    .bind(joined_at)
    .execute(pool)
    .await
    .unwrap();

    let monday = week_start(today);
    let pending_appointment_id = Uuid::from_u128(0xeeee_eeee_eeee_7eee_8eee_0000_0000_0001);
    let confirmed_appointment_id = Uuid::from_u128(0xeeee_eeee_eeee_7eee_8eee_0000_0000_0002);
    let completed_appointment_id = Uuid::from_u128(0xeeee_eeee_eeee_7eee_8eee_0000_0000_0003);

    for (id, day_offset, hour, status) in [
        (pending_appointment_id, 0_i64, 9_u32, "pending"),
        (confirmed_appointment_id, 1_i64, 10_u32, "confirmed"),
        (completed_appointment_id, 2_i64, 11_u32, "completed"),
    ] {
        let starts_at =
            sydney_local_to_utc(monday + ChronoDuration::days(day_offset), hour, 0, tz).unwrap();
        sqlx::query(
            r#"
            INSERT INTO appointments (
                id, client_id, carer_id, service_id, starts_at, duration_minutes,
                suburb, status
            )
            VALUES ($1, $2, $3, $4, $5, 90, 'Randwick', $6)
            "#,
        )
        .bind(id)
        .bind(client_id)
        .bind(carer_id)
        .bind(service_id)
        .bind(starts_at)
        .bind(status)
        .execute(pool)
        .await
        .unwrap();
    }

    Fixture {
        client_id,
        pending_appointment_id,
        confirmed_appointment_id,
        completed_appointment_id,
    }
}

async fn setup() -> TestApp {
    let database_url = test_database_url();
    reset_test_database(&database_url).await;
    let pool = connect_with_retry(&database_url).await.unwrap();
    run_migrations(&pool).await.unwrap();
    let fixture = insert_fixture(&pool).await;
    let config = Arc::new(test_config(database_url));
    let app = create_app(pool.clone(), config.clone());
    TestApp {
        app,
        pool,
        config,
        fixture,
    }
}

async fn send(
    app: &Router,
    method: Method,
    uri: &str,
    cookie: Option<&str>,
    body: Option<Value>,
) -> (StatusCode, Value, Option<String>) {
    let mut builder = Request::builder().method(method).uri(uri);
    if let Some(cookie) = cookie {
        builder = builder.header(header::COOKIE, cookie);
    }
    let request = if let Some(body) = body {
        builder
            .header(header::CONTENT_TYPE, "application/json")
            .body(Body::from(body.to_string()))
            .unwrap()
    } else {
        builder.body(Body::empty()).unwrap()
    };

    let response = app.clone().oneshot(request).await.unwrap();
    let status = response.status();
    let set_cookie = response
        .headers()
        .get(header::SET_COOKIE)
        .and_then(|value| value.to_str().ok())
        .map(str::to_string);
    let bytes = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .unwrap();
    let json = if bytes.is_empty() {
        Value::Null
    } else {
        serde_json::from_slice(&bytes).unwrap_or_else(|_| {
            panic!(
                "response body was not JSON: {}",
                String::from_utf8_lossy(&bytes)
            )
        })
    };
    (status, json, set_cookie)
}

async fn login(app: &Router) -> (String, Value) {
    let (status, body, set_cookie) = send(
        app,
        Method::POST,
        "/api/v1/auth/login",
        None,
        Some(json!({ "email": ADMIN_EMAIL, "password": ADMIN_PASSWORD })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "login failed: {body}");
    let set_cookie = set_cookie.expect("login should set a session cookie");
    assert!(set_cookie.contains("HttpOnly"));
    assert!(set_cookie.contains("SameSite=Lax"));
    assert!(set_cookie.contains("Path=/"));
    let cookie_pair = set_cookie.split(';').next().unwrap().to_string();
    (cookie_pair, body)
}

#[tokio::test]
async fn auth_login_me_logout_flow() {
    let _guard = DB_LOCK.lock().await;
    let test = setup().await;

    let (status, body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/dashboard",
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    assert_eq!(body["error"]["code"], "unauthorized");

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/auth/login",
        None,
        Some(json!({ "email": ADMIN_EMAIL, "password": "wrong-password" })),
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    assert_eq!(body["error"]["code"], "unauthorized");

    let (cookie, login_body) = login(&test.app).await;
    assert_eq!(login_body["user"]["email"], ADMIN_EMAIL);
    assert_eq!(login_body["user"]["role"], "admin");
    assert_eq!(login_body["user"]["role_label"], "Administrator");
    assert_eq!(login_body["user"]["name"], "Test Admin");

    let (status, me_body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/auth/me",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(me_body["user"]["email"], ADMIN_EMAIL);

    let (status, logout_body, logout_cookie) = send(
        &test.app,
        Method::POST,
        "/api/v1/auth/logout",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(logout_body["ok"], true);
    let logout_cookie = logout_cookie.unwrap();
    assert!(logout_cookie.contains("Max-Age=0"));

    let (status, body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/auth/me",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(
        status,
        StatusCode::UNAUTHORIZED,
        "old session must be revoked"
    );
    assert_eq!(body["error"]["code"], "unauthorized");
}

#[tokio::test]
async fn public_forms_queue_outbox_and_validate() {
    let _guard = DB_LOCK.lock().await;
    let test = setup().await;

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/public/referrals",
        None,
        Some(json!({
            "first_name": "Test",
            "last_name": "Referral",
            "email": "test.referral@example.com",
            "relationship": "Dr Test",
            "phone": "+61 400 111 222",
            "overview": "Needs morning personal care support."
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "referral failed: {body}");
    assert_eq!(body["reference"], "REF-2042");
    assert_eq!(body["status"], "new");
    assert_eq!(body["email_queued"], true);

    let referral_id: Uuid = body["id"].as_str().unwrap().parse().unwrap();
    let outbox_count: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM email_outbox WHERE related_type = 'referral' AND related_id = $1 AND status = 'queued'")
            .bind(referral_id)
            .fetch_one(&test.pool)
            .await
            .unwrap();
    assert_eq!(outbox_count, 2);
    let notification_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM notifications WHERE related_type = 'referral' AND related_id = $1",
    )
    .bind(referral_id)
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(notification_count, 1);
    let event_count: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM referral_events WHERE referral_id = $1")
            .bind(referral_id)
            .fetch_one(&test.pool)
            .await
            .unwrap();
    assert_eq!(event_count, 1);

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/public/referrals",
        None,
        Some(json!({ "first_name": "", "email": "not-an-email" })),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(body["error"]["code"], "validation_error");
    assert!(body["error"]["fields"]["first_name"].is_string());
    assert!(body["error"]["fields"]["email"].is_string());
    assert!(body["error"]["fields"]["phone"].is_string());
    assert!(body["error"]["fields"]["overview"].is_string());

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/public/contact",
        None,
        Some(json!({
            "first_name": "Jane",
            "last_name": "Doe",
            "email": "jane.doe@example.com",
            "phone": "+61 400 555 666",
            "message": "I would like to ask about respite care options."
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "contact failed: {body}");
    assert_eq!(body["email_queued"], true);
    let contact_id: Uuid = body["id"].as_str().unwrap().parse().unwrap();
    let contact_outbox: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM email_outbox WHERE related_type = 'contact_message' AND related_id = $1",
    )
    .bind(contact_id)
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(contact_outbox, 2);

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/public/subscribe",
        None,
        Some(json!({ "email": "subscriber@example.com" })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "subscribe failed: {body}");
    assert_eq!(body["email_queued"], true);

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/public/subscribe",
        None,
        Some(json!({ "email": "bad-email" })),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(
        body["error"]["fields"]["email"],
        "Must be a valid email address."
    );

    let (status, body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/public/services",
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["services"].as_array().unwrap().len(), 1);
    assert_eq!(body["services"][0]["slug"], "personal-care");

    let (status, _, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/public/services/does-not-exist",
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::NOT_FOUND);

    let (status, body, _) = send(&test.app, Method::GET, "/api/v1/public/posts", None, None).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["posts"].as_array().unwrap().len(), 0);
}

#[tokio::test]
async fn public_rate_limit_returns_429() {
    let _guard = DB_LOCK.lock().await;
    let test = setup().await;

    for _ in 0..30 {
        let (status, _, _) = send(
            &test.app,
            Method::POST,
            "/api/v1/public/subscribe",
            None,
            Some(json!({ "email": "bad-email" })),
        )
        .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    }
    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/public/subscribe",
        None,
        Some(json!({ "email": "bad-email" })),
    )
    .await;
    assert_eq!(status, StatusCode::TOO_MANY_REQUESTS);
    assert_eq!(body["error"]["code"], "rate_limited");
}

#[tokio::test]
async fn referral_workflow_transitions_and_messages() {
    let _guard = DB_LOCK.lock().await;
    let test = setup().await;
    let (cookie, _) = login(&test.app).await;

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/admin/referrals",
        Some(&cookie),
        Some(json!({
            "client_name": "Admin Created",
            "phone": "+61 400 333 444",
            "contact_email": "admin.created@example.com",
            "suburb": "Newtown",
            "service": "Personal Care Assistance",
            "referrer": "Phone enquiry",
            "note": "Created by staff."
        })),
    )
    .await;
    assert_eq!(
        status,
        StatusCode::CREATED,
        "create referral failed: {body}"
    );
    assert_eq!(body["referral"]["ref"], "REF-2042");
    assert_eq!(body["referral"]["status"], "new");
    assert_eq!(body["referral"]["status_label"], "New");
    assert_eq!(body["referral"]["service"], "Personal Care Assistance");
    assert!(body["referral"]["received_label"]
        .as_str()
        .unwrap()
        .starts_with("Today"));
    assert_eq!(body["email_queued"], true);
    let referral_id = body["referral"]["id"].as_str().unwrap().to_string();

    let (status, detail, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/referrals/REF-2042",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(detail["events"].as_array().unwrap().len(), 1);
    assert_eq!(detail["events"][0]["event_type"], "created");
    assert_eq!(detail["messages"].as_array().unwrap().len(), 0);

    let (status, body, _) = send(
        &test.app,
        Method::PATCH,
        "/api/v1/admin/referrals/REF-2042/status",
        Some(&cookie),
        Some(json!({ "status": "in_review" })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "status update failed: {body}");
    assert_eq!(body["referral"]["status"], "in_review");
    assert_eq!(body["referral"]["status_label"], "In review");
    assert_eq!(body["email_queued"], true);

    let (status, body, _) = send(
        &test.app,
        Method::PATCH,
        &format!("/api/v1/admin/referrals/{referral_id}/status"),
        Some(&cookie),
        Some(json!({ "status": "active" })),
    )
    .await;
    assert_eq!(status, StatusCode::CONFLICT);
    assert_eq!(body["error"]["code"], "conflict");

    let (status, _, _) = send(
        &test.app,
        Method::PATCH,
        "/api/v1/admin/referrals/REF-2042/status",
        Some(&cookie),
        Some(json!({ "status": "in_review" })),
    )
    .await;
    assert_eq!(
        status,
        StatusCode::CONFLICT,
        "duplicate status must conflict"
    );

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/admin/referrals/REF-2042/messages",
        Some(&cookie),
        Some(json!({ "body": "Hello, we have started reviewing your referral." })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "message failed: {body}");
    assert_eq!(body["message"]["sender_name"], "Test Admin");
    assert_eq!(body["message"]["emailed_to"], "admin.created@example.com");
    assert_eq!(body["email_queued"], true);

    let (status, detail, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/referrals/REF-2042",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(detail["events"].as_array().unwrap().len(), 3);
    assert_eq!(detail["messages"].as_array().unwrap().len(), 1);
    assert_eq!(
        detail["messages"][0]["body"],
        "Hello, we have started reviewing your referral."
    );

    let (status, body, _) = send(
        &test.app,
        Method::PATCH,
        "/api/v1/admin/referrals/REF-2042/status",
        Some(&cookie),
        Some(json!({ "status": "Scheduled" })),
    )
    .await;
    assert_eq!(
        status,
        StatusCode::OK,
        "status label should be accepted: {body}"
    );
    assert_eq!(body["referral"]["status"], "scheduled");

    let (status, body, _) = send(
        &test.app,
        Method::PATCH,
        "/api/v1/admin/referrals/REF-2042/status",
        Some(&cookie),
        Some(json!({ "status": "active" })),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["referral"]["status_label"], "Active");

    let client_row: Option<(String, String, String, String, Option<Uuid>, String)> =
        sqlx::query_as(
            r#"
            SELECT first_name, last_name, status, suburb, service_id, COALESCE(email, '')
            FROM clients
            WHERE referral_id = $1
            "#,
        )
        .bind(referral_id.parse::<Uuid>().unwrap())
        .fetch_optional(&test.pool)
        .await
        .unwrap();
    let client_row = client_row.expect("activation must create a linked client");
    assert_eq!(client_row.0, "Admin");
    assert_eq!(client_row.1, "Created");
    assert_eq!(client_row.2, "active");
    assert_eq!(client_row.3, "Newtown");
    assert!(client_row.4.is_some());
    assert_eq!(client_row.5, "admin.created@example.com");

    let (status, detail, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/referrals/REF-2042",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    let events = detail["events"].as_array().unwrap();
    assert_eq!(events.len(), 5);
    assert_eq!(events[4]["event_type"], "status_changed");
    assert_eq!(events[4]["to_status"], "active");
    assert!(events[4]["metadata"]["client_id"].is_string());
    let referral_notifications: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM notifications WHERE related_type = 'referral' AND related_id = $1",
    )
    .bind(referral_id.parse::<Uuid>().unwrap())
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(referral_notifications, 4);

    let (status, _, _) = send(
        &test.app,
        Method::PATCH,
        "/api/v1/admin/referrals/REF-2042/status",
        Some(&cookie),
        Some(json!({ "status": "active" })),
    )
    .await;
    assert_eq!(status, StatusCode::CONFLICT, "Active is a terminal state");

    let (status, body, _) = send(
        &test.app,
        Method::PATCH,
        "/api/v1/admin/referrals/REF-2042/status",
        Some(&cookie),
        Some(json!({ "status": "bogus" })),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(body["error"]["code"], "validation_error");

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/admin/referrals/REF-2042/messages",
        Some(&cookie),
        Some(json!({ "body": "   " })),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(body["error"]["fields"]["body"].is_string());

    let (status, _, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/referrals/REF-9999",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::NOT_FOUND);

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/admin/referrals",
        Some(&cookie),
        Some(json!({
            "client_name": "No Email Referral",
            "phone": "+61 400 000 111",
            "service": "Personal Care Assistance"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "referral failed: {body}");
    assert_eq!(body["referral"]["ref"], "REF-2043");
    assert_eq!(body["email_queued"], false);

    let outbox_templates: Vec<String> = sqlx::query_scalar(
        "SELECT template_key FROM email_outbox WHERE related_id = $1 ORDER BY template_key",
    )
    .bind(referral_id.parse::<Uuid>().unwrap())
    .fetch_all(&test.pool)
    .await
    .unwrap();
    assert_eq!(
        outbox_templates,
        vec![
            "referral_received",
            "referral_reply",
            "referral_status_updated",
            "referral_status_updated",
            "referral_status_updated",
            "staff_new_referral",
        ]
    );
}

#[tokio::test]
async fn appointment_confirmation_and_admin_reads() {
    let _guard = DB_LOCK.lock().await;
    let test = setup().await;
    let (cookie, _) = login(&test.app).await;

    let (status, body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/appointments",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["appointments"].as_array().unwrap().len(), 3);
    assert_eq!(body["days"].as_array().unwrap().len(), 5);
    assert!(body["week_label"].as_str().unwrap().starts_with("Week of "));

    let (status, body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/appointments?status=pending",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["appointments"].as_array().unwrap().len(), 1);
    assert_eq!(
        body["appointments"][0]["id"],
        test.fixture.pending_appointment_id.to_string()
    );

    let (status, body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/appointments?from=not-a-date",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(body["error"]["fields"]["from"].is_string());

    let (status, body, _) = send(
        &test.app,
        Method::PATCH,
        &format!(
            "/api/v1/admin/appointments/{}/status",
            test.fixture.pending_appointment_id
        ),
        Some(&cookie),
        Some(json!({ "status": "Confirmed" })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "confirm failed: {body}");
    assert_eq!(body["appointment"]["status"], "confirmed");
    assert_eq!(body["appointment"]["status_label"], "Confirmed");
    assert_eq!(body["appointment"]["client"], "Alice Example");
    assert_eq!(body["appointment"]["duration"], "1.5 hr");
    assert_eq!(body["email_queued"], true);

    let event_count: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM appointment_events WHERE appointment_id = $1")
            .bind(test.fixture.pending_appointment_id)
            .fetch_one(&test.pool)
            .await
            .unwrap();
    assert_eq!(event_count, 1);
    let outbox_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM email_outbox WHERE related_type = 'appointment' AND related_id = $1 AND template_key = 'appointment_confirmed'",
    )
    .bind(test.fixture.pending_appointment_id)
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(outbox_count, 1);
    let confirm_notification_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM notifications WHERE related_type = 'appointment' AND related_id = $1",
    )
    .bind(test.fixture.pending_appointment_id)
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(confirm_notification_count, 1);

    let (status, _, _) = send(
        &test.app,
        Method::PATCH,
        &format!(
            "/api/v1/admin/appointments/{}/status",
            test.fixture.pending_appointment_id
        ),
        Some(&cookie),
        Some(json!({ "status": "Confirmed" })),
    )
    .await;
    assert_eq!(
        status,
        StatusCode::CONFLICT,
        "double confirmation must conflict"
    );

    let (status, body, _) = send(
        &test.app,
        Method::PATCH,
        &format!(
            "/api/v1/admin/appointments/{}/status",
            test.fixture.completed_appointment_id
        ),
        Some(&cookie),
        Some(json!({ "status": "Confirmed" })),
    )
    .await;
    assert_eq!(status, StatusCode::CONFLICT);
    assert!(body["error"]["message"]
        .as_str()
        .unwrap()
        .contains("Completed"));

    let (status, _, _) = send(
        &test.app,
        Method::PATCH,
        &format!(
            "/api/v1/admin/appointments/{}/status",
            test.fixture.confirmed_appointment_id
        ),
        Some(&cookie),
        Some(json!({ "status": "Completed" })),
    )
    .await;
    assert_eq!(status, StatusCode::CONFLICT);

    let (status, _, _) = send(
        &test.app,
        Method::PATCH,
        "/api/v1/admin/appointments/00000000-0000-7000-8000-000000000000/status",
        Some(&cookie),
        Some(json!({ "status": "Confirmed" })),
    )
    .await;
    assert_eq!(status, StatusCode::NOT_FOUND);

    let (status, body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/clients?q=Alice&status=active",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["clients"].as_array().unwrap().len(), 1);
    assert_eq!(body["clients"][0]["id"], test.fixture.client_id.to_string());
    assert_eq!(body["clients"][0]["age"], 78);
    assert_eq!(body["clients"][0]["name"], "Alice Example");
    assert_eq!(body["counts"]["active"], 1);
    assert_eq!(body["counts"]["all"], 1);

    let (status, body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/services",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["total_services"], 1);
    assert_eq!(body["active_clients_total"], 1);
    assert_eq!(body["scheduled_visits_total"], 3);
    assert_eq!(body["scheduled_minutes_total"], 270);
    assert!(body["week_label"].as_str().unwrap().starts_with("Week of "));
    assert_eq!(body["services"][0]["stats"]["active_clients"], 1);
    assert_eq!(body["services"][0]["stats"]["scheduled_visits"], 3);
    assert_eq!(body["services"][0]["stats"]["confirmed_visits"], 2);
    assert_eq!(body["services"][0]["stats"]["completed_visits"], 1);
    assert_eq!(body["services"][0]["stats"]["pending_visits"], 0);

    let (status, body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/content",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["published"].as_array().unwrap().len(), 0);
    assert_eq!(body["drafts"].as_array().unwrap().len(), 0);
    assert_eq!(body["metrics"]["published_count"], 0);
    assert_eq!(body["metrics"]["pipeline_count"], 0);
    assert_eq!(body["metrics"]["published_words"], 0);
    assert_eq!(body["metrics"]["avg_read_time"], "—");

    let (status, body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/dashboard",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["planned_total"], 4.5);
    assert_eq!(body["delivered_total"], 1.5);
    assert_eq!(body["completion_percent"], 33);
    assert_eq!(body["active_clients"], 1);
    assert_eq!(body["weekly_hours"].as_array().unwrap().len(), 7);
    assert_eq!(body["service_demand"].as_array().unwrap().len(), 1);
    assert_eq!(body["service_demand"][0]["active_clients"], 1);
    assert!(body["today_label"].is_string());
    assert!(body["week_label"].is_string());
}

#[tokio::test]
async fn notifications_mark_read_and_read_all() {
    let _guard = DB_LOCK.lock().await;
    let test = setup().await;
    let (cookie, _) = login(&test.app).await;

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/public/referrals",
        None,
        Some(json!({
            "first_name": "Notify",
            "last_name": "Me",
            "email": "notify@example.com",
            "phone": "+61 400 777 888",
            "overview": "Referral to generate notification."
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "referral failed: {body}");

    let (status, body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/notifications",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["unread_count"], 1);
    assert_eq!(body["notifications"].as_array().unwrap().len(), 1);
    let notification_id = body["notifications"][0]["id"].as_str().unwrap().to_string();
    assert_eq!(body["notifications"][0]["is_read"], false);

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        &format!("/api/v1/admin/notifications/{notification_id}/read"),
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["ok"], true);

    let (status, body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/notifications",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["unread_count"], 0);
    assert_eq!(body["notifications"][0]["is_read"], true);

    let (status, _, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/public/contact",
        None,
        Some(json!({
            "first_name": "Jane",
            "email": "jane@example.com",
            "message": "Please call me back."
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED);

    let (status, body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/notifications",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["unread_count"], 1);

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/admin/notifications/read-all",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["ok"], true);

    let (status, body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/notifications",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["unread_count"], 0);

    let (status, _, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/admin/notifications/00000000-0000-7000-8000-000000000000/read",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::NOT_FOUND);
}

#[tokio::test]
async fn appointment_create_options_and_validation() {
    let _guard = DB_LOCK.lock().await;
    let test = setup().await;
    let (cookie, _) = login(&test.app).await;

    let (status, body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/appointments/options",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["clients"].as_array().unwrap().len(), 1);
    assert_eq!(body["clients"][0]["id"], test.fixture.client_id.to_string());
    assert_eq!(body["clients"][0]["name"], "Alice Example");
    assert_eq!(body["clients"][0]["suburb"], "Randwick");
    assert_eq!(body["carers"].as_array().unwrap().len(), 1);
    assert_eq!(body["services"].as_array().unwrap().len(), 1);

    let tz = "Australia/Sydney".parse::<Tz>().unwrap();
    let tomorrow = Utc::now().with_timezone(&tz).date_naive() + ChronoDuration::days(1);
    let date = tomorrow.format("%Y-%m-%d").to_string();
    let carer_id = body["carers"][0]["id"].as_str().unwrap().to_string();
    let service_id = body["services"][0]["id"].as_str().unwrap().to_string();

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/admin/appointments",
        Some(&cookie),
        Some(json!({
            "client_id": test.fixture.client_id,
            "carer_id": carer_id,
            "service_id": service_id,
            "date": date,
            "time": "14:30",
            "duration_minutes": 120,
            "notes": "First visit",
            "status": "confirmed"
        })),
    )
    .await;
    assert_eq!(
        status,
        StatusCode::CREATED,
        "create appointment failed: {body}"
    );
    assert_eq!(body["appointment"]["client"], "Alice Example");
    assert_eq!(body["appointment"]["carer"], "Ngozi Eze");
    assert_eq!(body["appointment"]["service"], "Personal Care Assistance");
    assert_eq!(body["appointment"]["duration"], "2 hr");
    assert_eq!(body["appointment"]["status"], "confirmed");
    assert_eq!(body["email_queued"], true);
    let appointment_id: Uuid = body["appointment"]["id"].as_str().unwrap().parse().unwrap();

    let notification_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM notifications WHERE related_type = 'appointment' AND related_id = $1",
    )
    .bind(appointment_id)
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(notification_count, 1);
    let event_count: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM appointment_events WHERE appointment_id = $1")
            .bind(appointment_id)
            .fetch_one(&test.pool)
            .await
            .unwrap();
    assert_eq!(event_count, 1);

    let (status, body, _) = send(
        &test.app,
        Method::GET,
        &format!("/api/v1/admin/appointments?from={date}&to={date}"),
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert!(body["appointments"]
        .as_array()
        .unwrap()
        .iter()
        .any(|item| item["id"] == appointment_id.to_string()));

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/admin/appointments",
        Some(&cookie),
        Some(json!({ "client_id": "not-a-uuid", "date": "bad", "time": "25:00" })),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(body["error"]["fields"]["client_id"].is_string());
    assert!(body["error"]["fields"]["date"].is_string());
    assert!(body["error"]["fields"]["time"].is_string());
}

#[tokio::test]
async fn messages_list_filter_and_mark_handled() {
    let _guard = DB_LOCK.lock().await;
    let test = setup().await;
    let (cookie, _) = login(&test.app).await;

    for payload in [
        json!({
            "first_name": "Jane",
            "last_name": "Doe",
            "email": "jane@example.com",
            "message": "Question about respite care."
        }),
        json!({
            "first_name": "Bob",
            "last_name": "Smith",
            "email": "bob@example.com",
            "message": "Please call me about personal care."
        }),
    ] {
        let (status, body, _) = send(
            &test.app,
            Method::POST,
            "/api/v1/public/contact",
            None,
            Some(payload),
        )
        .await;
        assert_eq!(status, StatusCode::CREATED, "contact failed: {body}");
    }
    let (status, _, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/public/subscribe",
        None,
        Some(json!({ "email": "subscriber@example.com" })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED);

    let (status, body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/messages",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["messages"].as_array().unwrap().len(), 3);
    assert_eq!(body["counts"]["all"], 3);
    assert_eq!(body["counts"]["unhandled"], 3);
    assert_eq!(body["counts"]["handled"], 0);
    let kinds: Vec<&str> = body["messages"]
        .as_array()
        .unwrap()
        .iter()
        .map(|message| message["kind"].as_str().unwrap())
        .collect();
    assert!(kinds.contains(&"subscribe"));
    assert!(kinds.contains(&"contact"));

    let (status, body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/messages?q=respite&handled=false",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["messages"].as_array().unwrap().len(), 1);
    let message_id = body["messages"][0]["id"].as_str().unwrap().to_string();
    assert_eq!(body["messages"][0]["email"], "jane@example.com");

    let (status, body, _) = send(
        &test.app,
        Method::PATCH,
        &format!("/api/v1/admin/messages/{message_id}/handled"),
        Some(&cookie),
        Some(json!({ "handled": true })),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["message"]["handled"], true);
    assert_eq!(body["message"]["handled_by_name"], "Test Admin");
    assert_eq!(body["counts"]["handled"], 1);
    assert_eq!(body["counts"]["unhandled"], 2);

    let (status, body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/messages?handled=true",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["messages"].as_array().unwrap().len(), 1);

    let (status, body, _) = send(
        &test.app,
        Method::PATCH,
        &format!("/api/v1/admin/messages/{message_id}/handled"),
        Some(&cookie),
        Some(json!({ "handled": false })),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["message"]["handled"], false);
    assert_eq!(body["counts"]["handled"], 0);

    let (status, _, _) = send(
        &test.app,
        Method::PATCH,
        "/api/v1/admin/messages/00000000-0000-7000-8000-000000000000/handled",
        Some(&cookie),
        Some(json!({ "handled": true })),
    )
    .await;
    assert_eq!(status, StatusCode::NOT_FOUND);
}

struct FailingSender;

#[async_trait]
impl EmailSender for FailingSender {
    async fn send(&self, _message: OutgoingEmail) -> anyhow::Result<()> {
        Err(anyhow::anyhow!("simulated smtp outage"))
    }
}

#[tokio::test]
async fn outbox_dispatch_success_and_retry_failure() {
    let _guard = DB_LOCK.lock().await;
    let test = setup().await;

    let (status, _, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/public/contact",
        None,
        Some(json!({
            "first_name": "Outbox",
            "email": "outbox@example.com",
            "message": "Testing the email worker."
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED);

    let sender = CapturingSender::new();
    let report = dispatch_pending(&test.pool, &sender, &test.config, 10)
        .await
        .unwrap();
    assert_eq!(report.processed, 2);
    assert_eq!(report.sent, 2);
    assert_eq!(report.retried, 0);
    assert_eq!(report.failed, 0);

    let messages = sender.messages();
    assert_eq!(messages.len(), 2);
    let mut recipients: Vec<String> = messages.iter().map(|m| m.to_email.clone()).collect();
    recipients.sort();
    assert_eq!(
        recipients,
        vec![
            "hello@sydneycare.local".to_string(),
            "outbox@example.com".to_string()
        ]
    );
    assert!(messages
        .iter()
        .all(|message| message.html_body.contains("Sydney Care Services")));

    let sent_count: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM email_outbox WHERE status = 'sent' AND sent_at IS NOT NULL AND attempts = 1")
            .fetch_one(&test.pool)
            .await
            .unwrap();
    assert_eq!(sent_count, 2);

    let report = dispatch_pending(&test.pool, &sender, &test.config, 10)
        .await
        .unwrap();
    assert_eq!(report.processed, 0);

    let retry_id = Uuid::from_u128(0xffff_ffff_ffff_7fff_8fff_0000_0000_0001);
    sqlx::query(
        r#"
        INSERT INTO email_outbox (
            id, to_email, template_key, subject, payload, status, attempts,
            max_attempts, next_attempt_at, idempotency_key
        )
        VALUES ($1, 'retry@example.com', 'contact_received', 'Retry test', $2, 'queued', 0, 2, NOW(), 'test:failure')
        "#,
    )
    .bind(retry_id)
    .bind(json!({ "first_name": "Retry", "message": "Hello" }))
    .execute(&test.pool)
    .await
    .unwrap();

    let report = dispatch_pending(&test.pool, &FailingSender, &test.config, 10)
        .await
        .unwrap();
    assert_eq!(report.processed, 1);
    assert_eq!(report.retried, 1);
    assert_eq!(report.failed, 0);

    #[derive(sqlx::FromRow)]
    struct OutboxState {
        status: String,
        attempts: i32,
        last_error: Option<String>,
        due_in_future: bool,
    }
    let state = sqlx::query_as::<_, OutboxState>(
        r#"
        SELECT status, attempts, last_error, next_attempt_at > NOW() AS due_in_future
        FROM email_outbox WHERE id = $1
        "#,
    )
    .bind(retry_id)
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(state.status, "queued");
    assert_eq!(state.attempts, 1);
    assert!(state
        .last_error
        .as_deref()
        .unwrap_or("")
        .contains("simulated smtp outage"));
    assert!(state.due_in_future);

    sqlx::query("UPDATE email_outbox SET next_attempt_at = NOW() WHERE id = $1")
        .bind(retry_id)
        .execute(&test.pool)
        .await
        .unwrap();

    let report = dispatch_pending(&test.pool, &FailingSender, &test.config, 10)
        .await
        .unwrap();
    assert_eq!(report.processed, 1);
    assert_eq!(report.retried, 0);
    assert_eq!(report.failed, 1);

    let state = sqlx::query_as::<_, OutboxState>(
        r#"
        SELECT status, attempts, last_error, next_attempt_at > NOW() AS due_in_future
        FROM email_outbox WHERE id = $1
        "#,
    )
    .bind(retry_id)
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(state.status, "failed");
    assert_eq!(state.attempts, 2);
    assert!(state.last_error.is_some());

    let report = dispatch_pending(&test.pool, &FailingSender, &test.config, 10)
        .await
        .unwrap();
    assert_eq!(report.processed, 0, "failed rows must not be retried");
}
