use async_trait::async_trait;
use axum::body::Body;
use axum::http::{header, Method, Request, StatusCode};
use axum::Router;
use chrono::{Duration as ChronoDuration, NaiveDate, Utc};
use chrono_tz::Tz;
use serde_json::{json, Value};
use sqlx::postgres::PgPoolOptions;
use sqlx::PgPool;
use std::sync::Arc;
use sydney_care_backend::config::Config;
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
    carer_id: Uuid,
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
        client_session_cookie_name: "sydney_client_session".into(),
        client_session_ttl_hours: 24,
        client_verification_ttl_hours: 48,
        client_password_reset_ttl_minutes: 60,
        team_session_cookie_name: "sydney_team_session".into(),
        team_session_ttl_hours: 24,
        team_invitation_ttl_hours: 72,
        appointment_reminders_enabled: false,
        appointment_reminder_hours: 24,
        cors_allowed_origins: vec!["http://localhost:3000".into()],
        seed_admin_name: "Test Admin".into(),
        seed_admin_email: ADMIN_EMAIL.into(),
        seed_admin_password: ADMIN_PASSWORD.into(),
        email_from_name: "Sydney Care Services".into(),
        email_from_address: "no-reply@sydneycare.local".into(),
        email_reply_to: "hello@sydneycare.local".into(),
        staff_notification_email: "hello@sydneycare.local".into(),
        resend_api_key: None,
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
        carer_id,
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

async fn send_image(
    app: &Router,
    method: Method,
    uri: &str,
    cookie: Option<&str>,
    content_type: Option<&str>,
    body: Vec<u8>,
) -> (StatusCode, axum::http::HeaderMap, Vec<u8>) {
    let mut builder = Request::builder().method(method).uri(uri);
    if let Some(cookie) = cookie {
        builder = builder.header(header::COOKIE, cookie);
    }
    if let Some(content_type) = content_type {
        builder = builder.header(header::CONTENT_TYPE, content_type);
    }
    let request = builder.body(Body::from(body)).unwrap();
    let response = app.clone().oneshot(request).await.unwrap();
    let status = response.status();
    let headers = response.headers().clone();
    let bytes = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .unwrap()
        .to_vec();
    (status, headers, bytes)
}

fn header_text(headers: &axum::http::HeaderMap, name: header::HeaderName) -> Option<String> {
    headers
        .get(name)
        .and_then(|value| value.to_str().ok())
        .map(str::to_string)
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
async fn public_appointment_booking_requires_portal_account() {
    let _guard = DB_LOCK.lock().await;
    let test = setup().await;
    let tz = "Australia/Sydney".parse::<Tz>().unwrap();
    let today = Utc::now().with_timezone(&tz).date_naive();
    let booking_date = today + ChronoDuration::days(2);
    let date = booking_date.format("%Y-%m-%d").to_string();

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/public/appointments",
        None,
        Some(json!({
            "first_name": "Divine",
            "last_name": "Timothy",
            "email": "divine.booking@example.com",
            "phone": "+61 400 123 456",
            "service": "Personal Care Assistance",
            "date": date,
            "time": "10:30",
            "duration_minutes": 120,
            "notes": "Please call on arrival."
        })),
    )
    .await;
    assert_eq!(status, StatusCode::FORBIDDEN, "public booking: {body}");
    assert_eq!(body["error"]["code"], "forbidden");
    assert!(body["error"]["message"]
        .as_str()
        .unwrap()
        .to_lowercase()
        .contains("portal"));

    let appointment_count: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM appointments WHERE source = 'public'")
            .fetch_one(&test.pool)
            .await
            .unwrap();
    assert_eq!(appointment_count, 0);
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
    let days = body["days"].as_array().unwrap();
    assert_eq!(days.len(), 7);
    assert_eq!(days[0]["day"], "Mon");
    assert_eq!(days[6]["day"], "Sun");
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
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(body["error"]["fields"]["carer_id"].is_string());

    let (status, body, _) = send(
        &test.app,
        Method::PATCH,
        &format!(
            "/api/v1/admin/appointments/{}/status",
            test.fixture.pending_appointment_id
        ),
        Some(&cookie),
        Some(json!({
            "status": "Confirmed",
            "carer_id": test.fixture.carer_id.to_string()
        })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "assign failed: {body}");
    assert_eq!(body["appointment"]["status"], "pending");
    assert_eq!(body["appointment"]["status_label"], "Pending");
    assert_eq!(body["appointment"]["client"], "Alice Example");
    assert_eq!(
        body["appointment"]["carer_id"],
        test.fixture.carer_id.to_string()
    );
    assert_eq!(body["appointment"]["carer"], "Ngozi Eze");
    assert_eq!(body["appointment"]["duration"], "1.5 hr");
    assert_eq!(body["appointment"]["rejection_reason"], Value::Null);
    assert_eq!(body["email_queued"], false);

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
    assert_eq!(outbox_count, 0);
    let assign_notification_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM notifications WHERE related_type = 'appointment' AND related_id = $1",
    )
    .bind(test.fixture.pending_appointment_id)
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(assign_notification_count, 1);

    // Reassigning while still pending keeps the visit awaiting team acceptance.
    let (status, body, _) = send(
        &test.app,
        Method::PATCH,
        &format!(
            "/api/v1/admin/appointments/{}/status",
            test.fixture.pending_appointment_id
        ),
        Some(&cookie),
        Some(json!({
            "status": "Confirmed",
            "carer_id": test.fixture.carer_id.to_string()
        })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "reassign failed: {body}");
    assert_eq!(body["appointment"]["status"], "pending");

    let (status, body, _) = send(
        &test.app,
        Method::PATCH,
        &format!(
            "/api/v1/admin/appointments/{}/status",
            test.fixture.completed_appointment_id
        ),
        Some(&cookie),
        Some(json!({
            "status": "Confirmed",
            "carer_id": test.fixture.carer_id.to_string()
        })),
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
        Some(json!({
            "status": "Completed",
            "carer_id": test.fixture.carer_id.to_string()
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CONFLICT);

    let (status, _, _) = send(
        &test.app,
        Method::PATCH,
        "/api/v1/admin/appointments/00000000-0000-7000-8000-000000000000/status",
        Some(&cookie),
        Some(json!({
            "status": "Confirmed",
            "carer_id": test.fixture.carer_id.to_string()
        })),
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
    assert_eq!(body["services"][0]["stats"]["confirmed_visits"], 1);
    assert_eq!(body["services"][0]["stats"]["completed_visits"], 1);
    assert_eq!(body["services"][0]["stats"]["pending_visits"], 1);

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
    assert_eq!(body["appointment"]["status"], "pending");
    assert_eq!(body["appointment"]["status_label"], "Pending");
    assert_eq!(body["email_queued"], false);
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
        Some(json!({
            "client_id": test.fixture.client_id,
            "date": date,
            "time": "16:00",
            "duration_minutes": 60,
            "status": "confirmed"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(body["error"]["fields"]["carer_id"].is_string());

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
async fn appointment_list_returns_all_and_filters_by_date() {
    let _guard = DB_LOCK.lock().await;
    let test = setup().await;
    let (cookie, _) = login(&test.app).await;
    let tz = "Australia/Sydney".parse::<Tz>().unwrap();
    let today = Utc::now().with_timezone(&tz).date_naive();
    let future_date = (today + ChronoDuration::days(21))
        .format("%Y-%m-%d")
        .to_string();
    let later_date = (today + ChronoDuration::days(22))
        .format("%Y-%m-%d")
        .to_string();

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
    let initial_ids: Vec<String> = body["appointments"]
        .as_array()
        .unwrap()
        .iter()
        .map(|entry| entry["id"].as_str().unwrap().to_string())
        .collect();
    assert_eq!(
        initial_ids,
        vec![
            test.fixture.completed_appointment_id.to_string(),
            test.fixture.confirmed_appointment_id.to_string(),
            test.fixture.pending_appointment_id.to_string(),
        ],
        "appointments must be returned latest first"
    );

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/admin/appointments",
        Some(&cookie),
        Some(json!({
            "client_id": test.fixture.client_id,
            "date": future_date,
            "time": "15:00",
            "duration_minutes": 60,
            "status": "pending"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "create failed: {body}");
    let future_id = body["appointment"]["id"].as_str().unwrap().to_string();

    // With no date filters every appointment is returned, including visits
    // outside the current week.
    let (status, body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/appointments",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    let all = body["appointments"].as_array().unwrap();
    assert_eq!(all.len(), 4);
    assert!(all.iter().any(|entry| entry["id"] == future_id));
    assert_eq!(
        all[0]["id"], future_id,
        "the newest appointment must appear at the top"
    );
    let starts: Vec<&str> = all
        .iter()
        .map(|entry| entry["starts_at"].as_str().unwrap())
        .collect();
    let mut sorted = starts.clone();
    sorted.sort_by(|left, right| right.cmp(left));
    assert_eq!(starts, sorted, "appointments must stay latest first");

    let (status, body, _) = send(
        &test.app,
        Method::GET,
        &format!("/api/v1/admin/appointments?from={future_date}&to={future_date}"),
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    let filtered = body["appointments"].as_array().unwrap();
    assert_eq!(filtered.len(), 1);
    assert_eq!(filtered[0]["id"], future_id);

    let (status, body, _) = send(
        &test.app,
        Method::GET,
        &format!("/api/v1/admin/appointments?from={future_date}"),
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["appointments"].as_array().unwrap().len(), 1);

    let (status, body, _) = send(
        &test.app,
        Method::GET,
        &format!("/api/v1/admin/appointments?from={later_date}&to={future_date}"),
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(body["error"]["fields"]["to"].is_string());
}

#[tokio::test]
async fn appointment_rejection_and_carer_availability() {
    let _guard = DB_LOCK.lock().await;
    let test = setup().await;
    let (cookie, _) = login(&test.app).await;
    let tz = "Australia/Sydney".parse::<Tz>().unwrap();
    let today = Utc::now().with_timezone(&tz).date_naive();
    let monday = week_start(today);
    let monday_date = monday.format("%Y-%m-%d").to_string();

    let second_carer_id = Uuid::from_u128(0xcccc_cccc_cccc_7ccc_8ccc_0000_0000_0002);
    sqlx::query(
        "INSERT INTO carers (id, name, role, is_active) VALUES ($1, 'Liam Walsh', 'Support Worker', TRUE)",
    )
    .bind(second_carer_id)
    .execute(&test.pool)
    .await
    .unwrap();
    let inactive_carer_id = Uuid::from_u128(0xcccc_cccc_cccc_7ccc_8ccc_0000_0000_0003);
    sqlx::query(
        "INSERT INTO carers (id, name, role, is_active) VALUES ($1, 'Inactive Carer', 'Support Worker', FALSE)",
    )
    .bind(inactive_carer_id)
    .execute(&test.pool)
    .await
    .unwrap();

    // Inactive carers and overlapping bookings are rejected when scheduling.
    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/admin/appointments",
        Some(&cookie),
        Some(json!({
            "client_id": test.fixture.client_id,
            "carer_id": inactive_carer_id,
            "date": monday_date,
            "time": "11:00",
            "duration_minutes": 60,
            "status": "pending"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(body["error"]["fields"]["carer_id"].is_string());

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/admin/appointments",
        Some(&cookie),
        Some(json!({
            "client_id": test.fixture.client_id,
            "carer_id": test.fixture.carer_id,
            "date": monday_date,
            "time": "09:00",
            "duration_minutes": 60,
            "status": "pending"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(body["error"]["fields"]["carer_id"]
        .as_str()
        .unwrap()
        .contains("another visit"));

    // Another carer is free at 09:30, so this pending visit can be created.
    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/admin/appointments",
        Some(&cookie),
        Some(json!({
            "client_id": test.fixture.client_id,
            "carer_id": second_carer_id,
            "date": monday_date,
            "time": "09:30",
            "duration_minutes": 60,
            "status": "pending"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "create failed: {body}");
    let second_appointment_id = body["appointment"]["id"].as_str().unwrap().to_string();

    // Confirming the fixture visit with the busy second carer must fail.
    let (status, body, _) = send(
        &test.app,
        Method::PATCH,
        &format!(
            "/api/v1/admin/appointments/{}/status",
            test.fixture.pending_appointment_id
        ),
        Some(&cookie),
        Some(json!({
            "status": "Confirmed",
            "carer_id": second_carer_id
        })),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(body["error"]["fields"]["carer_id"]
        .as_str()
        .unwrap()
        .contains("another visit"));

    // Confirming with an available carer assigns them to the visit.
    let (status, body, _) = send(
        &test.app,
        Method::PATCH,
        &format!(
            "/api/v1/admin/appointments/{}/status",
            test.fixture.pending_appointment_id
        ),
        Some(&cookie),
        Some(json!({
            "status": "Confirmed",
            "carer_id": test.fixture.carer_id
        })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "assign failed: {body}");
    assert_eq!(body["appointment"]["status"], "pending");
    assert_eq!(body["appointment"]["status_label"], "Pending");
    assert_eq!(body["email_queued"], false);
    assert_eq!(
        body["appointment"]["carer_id"],
        test.fixture.carer_id.to_string()
    );
    assert_eq!(body["appointment"]["carer"], "Ngozi Eze");

    // Only pending visits can be rejected, and a reason is required.
    let (status, body, _) = send(
        &test.app,
        Method::PATCH,
        &format!(
            "/api/v1/admin/appointments/{}/reject",
            test.fixture.confirmed_appointment_id
        ),
        Some(&cookie),
        Some(json!({ "reason": "No capacity." })),
    )
    .await;
    assert_eq!(status, StatusCode::CONFLICT);
    assert!(body["error"]["message"]
        .as_str()
        .unwrap()
        .contains("cannot be rejected"));

    let (status, body, _) = send(
        &test.app,
        Method::PATCH,
        &format!("/api/v1/admin/appointments/{second_appointment_id}/reject"),
        Some(&cookie),
        Some(json!({ "reason": "   " })),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(body["error"]["fields"]["reason"].is_string());

    let rejection_reason = "No suitable carer is available for this time.";
    let (status, body, _) = send(
        &test.app,
        Method::PATCH,
        &format!("/api/v1/admin/appointments/{second_appointment_id}/reject"),
        Some(&cookie),
        Some(json!({ "reason": rejection_reason })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "reject failed: {body}");
    assert_eq!(body["appointment"]["status"], "cancelled");
    assert_eq!(body["appointment"]["status_label"], "Cancelled");
    assert_eq!(body["appointment"]["rejection_reason"], rejection_reason);
    assert_eq!(body["appointment"]["carer"], "Liam Walsh");
    assert_eq!(body["email_queued"], true);

    let event_row: String = sqlx::query_scalar(
        "SELECT event_type || ':' || from_status || ':' || to_status FROM appointment_events WHERE appointment_id = $1 ORDER BY created_at DESC LIMIT 1",
    )
    .bind(second_appointment_id.parse::<Uuid>().unwrap())
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(event_row, "rejected:pending:cancelled");

    let notification_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM notifications WHERE related_type = 'appointment' AND related_id = $1 AND title = 'Appointment rejected'",
    )
    .bind(second_appointment_id.parse::<Uuid>().unwrap())
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(notification_count, 1);

    let outbox_reason: Option<String> = sqlx::query_scalar(
        "SELECT payload->>'reason' FROM email_outbox WHERE template_key = 'appointment_rejected' AND related_id = $1",
    )
    .bind(second_appointment_id.parse::<Uuid>().unwrap())
    .fetch_optional(&test.pool)
    .await
    .unwrap();
    assert_eq!(outbox_reason.as_deref(), Some(rejection_reason));

    let audit_row: (String, Option<String>) = sqlx::query_as(
        "SELECT event_type, metadata->>'reason' FROM client_audit_events WHERE event_type = 'appointment_rejected' AND metadata->>'appointment_id' = $1",
    )
    .bind(&second_appointment_id)
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(audit_row.0, "appointment_rejected");
    assert_eq!(audit_row.1.as_deref(), Some(rejection_reason));

    let (status, _, _) = send(
        &test.app,
        Method::PATCH,
        &format!("/api/v1/admin/appointments/{second_appointment_id}/reject"),
        Some(&cookie),
        Some(json!({ "reason": "Again." })),
    )
    .await;
    assert_eq!(status, StatusCode::CONFLICT);

    let (status, body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/appointments?status=cancelled",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    let cancelled = body["appointments"].as_array().unwrap();
    assert_eq!(cancelled.len(), 1);
    assert_eq!(cancelled[0]["id"], second_appointment_id);
    assert_eq!(cancelled[0]["rejection_reason"], rejection_reason);
}

async fn team_invitation_token(pool: &PgPool, email: &str) -> String {
    let payload: Value = sqlx::query_scalar(
        r#"
        SELECT payload FROM email_outbox
        WHERE template_key = 'team_invitation' AND to_email = $1
        ORDER BY created_at DESC, id DESC
        LIMIT 1
        "#,
    )
    .bind(email)
    .fetch_one(pool)
    .await
    .expect("team invitation email should be queued");
    let url = payload["invite_url"].as_str().unwrap();
    url.split("token=").nth(1).unwrap().to_string()
}

#[tokio::test]
async fn avatar_columns_are_bytea_for_admin_client_and_team() {
    let _guard = DB_LOCK.lock().await;
    let test = setup().await;

    for table in ["staff_users", "client_accounts", "carers"] {
        let data_type: Option<String> = sqlx::query_scalar(
            r#"
            SELECT data_type
            FROM information_schema.columns
            WHERE table_schema = current_schema()
              AND table_name = $1
              AND column_name = 'avatar'
            "#,
        )
        .bind(table)
        .fetch_optional(&test.pool)
        .await
        .unwrap();
        assert_eq!(
            data_type.as_deref(),
            Some("bytea"),
            "{table}.avatar must be a BYTEA column"
        );
    }

    let bytes = vec![0_u8, 137, 80, 78, 71, 255];
    sqlx::query("UPDATE staff_users SET avatar = $1")
        .bind(&bytes)
        .execute(&test.pool)
        .await
        .unwrap();
    sqlx::query("UPDATE carers SET avatar = $1 WHERE id = $2")
        .bind(&bytes)
        .bind(test.fixture.carer_id)
        .execute(&test.pool)
        .await
        .unwrap();
    let stored_staff: Option<Vec<u8>> =
        sqlx::query_scalar("SELECT avatar FROM staff_users LIMIT 1")
            .fetch_one(&test.pool)
            .await
            .unwrap();
    let stored_carer: Option<Vec<u8>> =
        sqlx::query_scalar("SELECT avatar FROM carers WHERE id = $1")
            .bind(test.fixture.carer_id)
            .fetch_one(&test.pool)
            .await
            .unwrap();
    assert_eq!(stored_staff.as_deref(), Some(bytes.as_slice()));
    assert_eq!(stored_carer.as_deref(), Some(bytes.as_slice()));
}

#[tokio::test]
async fn avatar_upload_serve_delete_is_authenticated_and_domain_isolated() {
    let _guard = DB_LOCK.lock().await;
    let test = setup().await;
    let (admin_cookie, _) = login(&test.app).await;

    let png_bytes = {
        let mut bytes = vec![0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
        bytes.extend(std::iter::repeat_n(7_u8, 90_000));
        bytes
    };
    let jpeg_bytes = vec![0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4];
    let webp_bytes = b"RIFF\x04\x00\x00\x00WEBPVP8 ".to_vec();

    // Avatar endpoints are authenticated and reject non-images or oversized files.
    for (method, uri) in [
        (Method::GET, "/api/v1/auth/avatar"),
        (Method::POST, "/api/v1/auth/avatar"),
        (Method::DELETE, "/api/v1/auth/avatar"),
    ] {
        let (status, _, _) =
            send_image(&test.app, method, uri, None, Some("image/png"), png_bytes.clone()).await;
        assert_eq!(status, StatusCode::UNAUTHORIZED, "{uri}");
    }
    let (status, body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/auth/me",
        Some(&admin_cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert!(body["user"]["avatar_url"].is_null());

    let (status, _, body) = send_image(
        &test.app,
        Method::POST,
        "/api/v1/auth/avatar",
        Some(&admin_cookie),
        Some("image/png"),
        b"not an image".to_vec(),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    let error: Value = serde_json::from_slice(&body).unwrap();
    assert!(error["error"]["fields"]["avatar"].is_string());

    let oversized = {
        let mut bytes = vec![0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
        bytes.resize(2 * 1024 * 1024 + 1, 0);
        bytes
    };
    let (status, _, body) = send_image(
        &test.app,
        Method::POST,
        "/api/v1/auth/avatar",
        Some(&admin_cookie),
        Some("image/png"),
        oversized,
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    let error: Value = serde_json::from_slice(&body).unwrap();
    assert!(error["error"]["fields"]["avatar"]
        .as_str()
        .unwrap()
        .contains("2 MB"));

    let (status, _, body) = send_image(
        &test.app,
        Method::POST,
        "/api/v1/auth/avatar",
        Some(&admin_cookie),
        Some("image/png"),
        png_bytes.clone(),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    let body: Value = serde_json::from_slice(&body).unwrap();
    assert_eq!(body["user"]["avatar_url"], "/api/v1/auth/avatar");
    let stored: Option<Vec<u8>> = sqlx::query_scalar("SELECT avatar FROM staff_users LIMIT 1")
        .fetch_one(&test.pool)
        .await
        .unwrap();
    assert_eq!(stored.as_deref(), Some(png_bytes.as_slice()));

    let (status, headers, bytes) = send_image(
        &test.app,
        Method::GET,
        "/api/v1/auth/avatar",
        Some(&admin_cookie),
        None,
        Vec::new(),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(
        header_text(&headers, header::CONTENT_TYPE).as_deref(),
        Some("image/png")
    );
    assert_eq!(
        header_text(&headers, header::CACHE_CONTROL).as_deref(),
        Some("private, no-store, max-age=0")
    );
    assert_eq!(
        header_text(&headers, header::X_CONTENT_TYPE_OPTIONS).as_deref(),
        Some("nosniff")
    );
    assert_eq!(bytes, png_bytes);

    // Team member account.
    let team_email = "avatar.team@example.com";
    let team_password = "TeamAvatar!2026";
    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/admin/carers",
        Some(&admin_cookie),
        Some(json!({ "name": "Avery Team", "role": "Support Worker", "email": team_email })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "create team member failed: {body}");
    let team_carer_id = body["carer"]["id"].as_str().unwrap().to_string();
    let invite_token = team_invitation_token(&test.pool, team_email).await;
    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/team/auth/accept",
        None,
        Some(json!({ "token": invite_token, "password": team_password })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "accept invitation failed: {body}");
    let (status, body, set_cookie) = send(
        &test.app,
        Method::POST,
        "/api/v1/team/auth/login",
        None,
        Some(json!({ "email": team_email, "password": team_password })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "team login failed: {body}");
    assert!(body["user"]["avatar_url"].is_null());
    let team_cookie = cookie_pair(&set_cookie.expect("team login should set cookie"));

    let (status, _, body) = send_image(
        &test.app,
        Method::POST,
        "/api/v1/team/auth/avatar",
        Some(&team_cookie),
        Some("image/jpeg"),
        jpeg_bytes.clone(),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    let body: Value = serde_json::from_slice(&body).unwrap();
    assert_eq!(body["user"]["avatar_url"], "/api/v1/team/auth/avatar");
    let (status, headers, bytes) = send_image(
        &test.app,
        Method::GET,
        "/api/v1/team/auth/avatar",
        Some(&team_cookie),
        None,
        Vec::new(),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(
        header_text(&headers, header::CONTENT_TYPE).as_deref(),
        Some("image/jpeg")
    );
    assert_eq!(bytes, jpeg_bytes);

    // Cross-domain sessions cannot read or change another domain's avatar.
    let (status, _, _) = send_image(
        &test.app,
        Method::GET,
        "/api/v1/team/auth/avatar",
        Some(&admin_cookie),
        None,
        Vec::new(),
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    let (status, _, _) = send_image(
        &test.app,
        Method::GET,
        "/api/v1/auth/avatar",
        Some(&team_cookie),
        None,
        Vec::new(),
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);

    // Client portal account.
    let client_password = "ClientAvatar!2026";
    let (status, body) = portal_signup(
        &test.app,
        CLIENT_EMAIL,
        "Alice",
        "Example",
        client_password,
    )
    .await;
    assert_eq!(status, StatusCode::ACCEPTED, "signup failed: {body}");
    let verify_token = portal_verification_token(&test.pool, CLIENT_EMAIL).await;
    let (status, _, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/portal/auth/verify-email",
        None,
        Some(json!({ "token": verify_token })),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    let (client_cookie, login_body) =
        portal_login_cookie(&test.app, CLIENT_EMAIL, client_password).await;
    assert!(login_body["user"]["avatar_url"].is_null());

    let (status, _, _) = send_image(
        &test.app,
        Method::GET,
        "/api/v1/portal/auth/avatar",
        Some(&admin_cookie),
        None,
        Vec::new(),
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    let (status, _, _) = send_image(
        &test.app,
        Method::GET,
        "/api/v1/auth/avatar",
        Some(&client_cookie),
        None,
        Vec::new(),
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);

    let (status, _, body) = send_image(
        &test.app,
        Method::POST,
        "/api/v1/portal/auth/avatar",
        Some(&client_cookie),
        Some("image/webp"),
        webp_bytes.clone(),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    let body: Value = serde_json::from_slice(&body).unwrap();
    assert_eq!(body["user"]["avatar_url"], "/api/v1/portal/auth/avatar");
    let (status, dashboard_body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/portal/dashboard",
        Some(&client_cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(
        dashboard_body["contact"]["avatar_url"],
        "/api/v1/portal/auth/avatar"
    );
    let (status, headers, bytes) = send_image(
        &test.app,
        Method::GET,
        "/api/v1/portal/auth/avatar",
        Some(&client_cookie),
        None,
        Vec::new(),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(
        header_text(&headers, header::CONTENT_TYPE).as_deref(),
        Some("image/webp")
    );
    assert_eq!(bytes, webp_bytes);

    // Removing each avatar clears the DTO url and stored bytes.
    for (uri, cookie) in [
        ("/api/v1/portal/auth/avatar", &client_cookie),
        ("/api/v1/team/auth/avatar", &team_cookie),
        ("/api/v1/auth/avatar", &admin_cookie),
    ] {
        let (status, _, body) = send_image(
            &test.app,
            Method::DELETE,
            uri,
            Some(cookie),
            None,
            Vec::new(),
        )
        .await;
        assert_eq!(status, StatusCode::OK, "{uri}");
        let body: Value = serde_json::from_slice(&body).unwrap();
        assert!(body["user"]["avatar_url"].is_null(), "{uri}");
        let (status, _, _) =
            send_image(&test.app, Method::GET, uri, Some(cookie), None, Vec::new()).await;
        assert_eq!(status, StatusCode::NOT_FOUND, "{uri}");
    }

    let client_stored: Option<Vec<u8>> = sqlx::query_scalar(
        "SELECT avatar FROM client_accounts WHERE lower(email) = lower($1)",
    )
    .bind(CLIENT_EMAIL)
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert!(client_stored.is_none());
    let team_stored: Option<Vec<u8>> =
        sqlx::query_scalar("SELECT avatar FROM carers WHERE id = $1")
            .bind(team_carer_id.parse::<Uuid>().unwrap())
            .fetch_one(&test.pool)
            .await
            .unwrap();
    assert!(team_stored.is_none());
    let team_audit_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM team_audit_events WHERE carer_id = $1 AND event_type IN ('avatar_updated', 'avatar_removed')",
    )
    .bind(team_carer_id.parse::<Uuid>().unwrap())
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(team_audit_count, 2);
}

#[tokio::test]
async fn admin_carers_crud_validation_and_roster_availability() {
    let _guard = DB_LOCK.lock().await;
    let test = setup().await;

    let (status, _, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/carers",
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);

    let (cookie, _) = login(&test.app).await;

    let (status, body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/carers",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK, "list carers failed: {body}");
    let carers = body["carers"].as_array().unwrap();
    assert_eq!(carers.len(), 1);
    assert_eq!(carers[0]["name"], "Ngozi Eze");
    assert_eq!(carers[0]["role"], "Registered Carer");
    assert_eq!(carers[0]["is_active"], true);
    assert_eq!(carers[0]["invitation_status"], "accepted");
    assert_eq!(carers[0]["active_clients"], 1);
    assert!(carers[0]["upcoming_visits"].is_number());
    let existing_id = carers[0]["id"].as_str().unwrap().to_string();

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/admin/carers",
        Some(&cookie),
        Some(json!({ "name": "  ", "role": "" })),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(body["error"]["fields"]["name"].is_string());
    assert!(body["error"]["fields"]["role"].is_string());

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/admin/carers",
        Some(&cookie),
        Some(json!({
            "name": "Sophia Nguyen",
            "role": "Enrolled Nurse"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(body["error"]["fields"]["email"].is_string());

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/admin/carers",
        Some(&cookie),
        Some(json!({
            "name": "Sophia Nguyen",
            "role": "Enrolled Nurse",
            "email": "not-an-email"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(body["error"]["fields"]["email"].is_string());

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/admin/carers",
        Some(&cookie),
        Some(json!({
            "name": "  Sophia   Nguyen  ",
            "role": "  Enrolled Nurse ",
            "email": "  Sophia.Nguyen@Example.com "
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "create carer failed: {body}");
    assert_eq!(body["carer"]["name"], "Sophia Nguyen");
    assert_eq!(body["carer"]["role"], "Enrolled Nurse");
    assert_eq!(body["carer"]["email"], "sophia.nguyen@example.com");
    assert_eq!(body["carer"]["is_active"], false);
    assert_eq!(body["carer"]["invitation_status"], "pending");
    assert!(body["carer"]["invited_at"].is_string());
    assert!(body["carer"]["accepted_at"].is_null());
    assert_eq!(body["carer"]["active_clients"], 0);
    assert_eq!(body["carer"]["upcoming_visits"], 0);
    assert_eq!(body["email_queued"], true);
    let new_id = body["carer"]["id"].as_str().unwrap().to_string();

    let invite_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM email_outbox WHERE template_key = 'team_invitation' AND to_email = 'sophia.nguyen@example.com' AND status = 'queued'",
    )
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(invite_count, 1);

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/admin/carers",
        Some(&cookie),
        Some(json!({
            "name": "sophia nguyen",
            "role": "Support Worker",
            "email": "other@example.com"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(body["error"]["fields"]["name"]
        .as_str()
        .unwrap()
        .contains("already exists"));

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/admin/carers",
        Some(&cookie),
        Some(json!({
            "name": "Another Person",
            "role": "Support Worker",
            "email": "SOPHIA.NGUYEN@example.com"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(body["error"]["fields"]["email"]
        .as_str()
        .unwrap()
        .contains("already exists"));

    // Pending team members cannot be rostered until they accept the invitation.
    let (status, body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/appointments/options",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["carers"].as_array().unwrap().len(), 1);

    let (status, body, _) = send(
        &test.app,
        Method::PATCH,
        &format!("/api/v1/admin/carers/{new_id}"),
        Some(&cookie),
        Some(json!({ "name": "Sophia Tran", "role": "Registered Nurse" })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "update carer failed: {body}");
    assert_eq!(body["carer"]["name"], "Sophia Tran");
    assert_eq!(body["carer"]["role"], "Registered Nurse");
    assert_eq!(body["carer"]["is_active"], false);
    assert_eq!(body["carer"]["invitation_status"], "pending");

    let (status, body, _) = send(
        &test.app,
        Method::PATCH,
        &format!("/api/v1/admin/carers/{new_id}"),
        Some(&cookie),
        Some(json!({ "name": "NGOZI EZE" })),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(body["error"]["fields"]["name"].is_string());

    let (status, body, _) = send(
        &test.app,
        Method::PATCH,
        &format!("/api/v1/admin/carers/{new_id}"),
        Some(&cookie),
        Some(json!({ "is_active": true })),
    )
    .await;
    assert_eq!(status, StatusCode::CONFLICT);
    assert!(body["error"]["message"]
        .as_str()
        .unwrap()
        .contains("accept their invitation"));

    let invitation_token = team_invitation_token(&test.pool, "sophia.nguyen@example.com").await;
    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/team/auth/accept",
        None,
        Some(json!({ "token": invitation_token, "password": "short" })),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(body["error"]["fields"]["password"].is_string());

    let (status, body, set_cookie) = send(
        &test.app,
        Method::POST,
        "/api/v1/team/auth/accept",
        None,
        Some(json!({
            "token": invitation_token,
            "password": "TeamMember!2026"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "accept invitation failed: {body}");
    assert_eq!(body["user"]["name"], "Sophia Tran");
    assert_eq!(body["user"]["email"], "sophia.nguyen@example.com");
    assert!(
        set_cookie.is_none(),
        "accepting an invitation should not create a session before login"
    );

    let carer_row: (bool, String, Option<String>, Option<chrono::DateTime<Utc>>) = sqlx::query_as(
        "SELECT is_active, invitation_status, password_hash, accepted_at FROM carers WHERE id = $1",
    )
    .bind(new_id.parse::<Uuid>().unwrap())
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert!(carer_row.0);
    assert_eq!(carer_row.1, "accepted");
    assert!(carer_row
        .2
        .as_deref()
        .unwrap_or("")
        .starts_with("$argon2"));
    assert!(carer_row.3.is_some());

    let (status, body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/appointments/options",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["carers"].as_array().unwrap().len(), 2);
    assert!(body["carers"]
        .as_array()
        .unwrap()
        .iter()
        .any(|carer| carer["id"] == new_id));

    let (status, body, _) = send(
        &test.app,
        Method::PATCH,
        &format!("/api/v1/admin/carers/{existing_id}"),
        Some(&cookie),
        Some(json!({ "is_active": false })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "deactivate carer failed: {body}");
    assert_eq!(body["carer"]["is_active"], false);
    assert_eq!(body["carer"]["name"], "Ngozi Eze");
    assert_eq!(body["carer"]["active_clients"], 1);

    let (status, body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/carers",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    let carers = body["carers"].as_array().unwrap();
    assert_eq!(carers.len(), 2);
    assert_eq!(carers[0]["name"], "Sophia Tran");
    assert_eq!(carers[0]["is_active"], true);
    assert_eq!(carers[1]["name"], "Ngozi Eze");
    assert_eq!(carers[1]["is_active"], false);

    let (status, body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/appointments/options",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["carers"].as_array().unwrap().len(), 1);
    assert_eq!(body["carers"][0]["id"], new_id);

    let (status, body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/clients",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["clients"][0]["carer"], "Ngozi Eze");

    let tz = "Australia/Sydney".parse::<Tz>().unwrap();
    let tomorrow = Utc::now().with_timezone(&tz).date_naive() + ChronoDuration::days(1);
    let service_id = body_service_id(&test.app, &cookie).await;
    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/admin/appointments",
        Some(&cookie),
        Some(json!({
            "client_id": test.fixture.client_id,
            "carer_id": existing_id,
            "service_id": service_id,
            "date": tomorrow.format("%Y-%m-%d").to_string(),
            "time": "09:30",
            "duration_minutes": 60,
            "status": "confirmed"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(body["error"]["fields"]["carer_id"].is_string());

    let (status, body, _) = send(
        &test.app,
        Method::PATCH,
        &format!("/api/v1/admin/carers/{existing_id}"),
        Some(&cookie),
        Some(json!({ "is_active": true })),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["carer"]["is_active"], true);

    let (status, body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/appointments/options",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["carers"].as_array().unwrap().len(), 2);

    let (status, _, _) = send(
        &test.app,
        Method::PATCH,
        "/api/v1/admin/carers/00000000-0000-7000-8000-000000000000",
        Some(&cookie),
        Some(json!({ "is_active": false })),
    )
    .await;
    assert_eq!(status, StatusCode::NOT_FOUND);

    let (status, _, _) = send(
        &test.app,
        Method::PATCH,
        "/api/v1/admin/carers/not-a-uuid",
        Some(&cookie),
        Some(json!({ "is_active": false })),
    )
    .await;
    assert_eq!(status, StatusCode::NOT_FOUND);

    let (status, body, _) = send(
        &test.app,
        Method::PATCH,
        &format!("/api/v1/admin/carers/{new_id}"),
        Some(&cookie),
        Some(json!({})),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(body["error"]["message"].is_string());
}

#[tokio::test]
async fn team_member_invitation_login_dashboard_and_admin_only_rejection() {
    let _guard = DB_LOCK.lock().await;
    let test = setup().await;
    let (admin_cookie, _) = login(&test.app).await;
    let email = "team.member@example.com";
    let password = "TeamMember!2026";

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/admin/carers",
        Some(&admin_cookie),
        Some(json!({
            "name": "Jordan Lee",
            "role": "Support Worker",
            "email": email
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "create team member failed: {body}");
    let carer_id = body["carer"]["id"].as_str().unwrap().to_string();
    assert_eq!(body["email_queued"], true);

    // Resending invalidates the earlier invitation token.
    let first_token = team_invitation_token(&test.pool, email).await;
    let (status, body, _) = send(
        &test.app,
        Method::POST,
        &format!("/api/v1/admin/carers/{carer_id}/invite"),
        Some(&admin_cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK, "resend invitation failed: {body}");
    assert_eq!(body["email_queued"], true);
    assert_eq!(body["carer"]["invitation_status"], "pending");
    let second_token = team_invitation_token(&test.pool, email).await;
    assert_ne!(first_token, second_token);

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/team/auth/accept",
        None,
        Some(json!({ "token": first_token, "password": password })),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(body["error"]["message"]
        .as_str()
        .unwrap()
        .contains("invalid or has expired"));

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/team/auth/accept",
        None,
        Some(json!({ "token": second_token, "password": "short" })),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(body["error"]["fields"]["password"].is_string());

    let (status, body, set_cookie) = send(
        &test.app,
        Method::POST,
        "/api/v1/team/auth/accept",
        None,
        Some(json!({ "token": second_token, "password": password })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "accept invitation failed: {body}");
    assert_eq!(body["user"]["name"], "Jordan Lee");
    assert_eq!(body["user"]["first_name"], "Jordan");
    assert_eq!(body["user"]["email"], email);
    assert!(set_cookie.is_none());

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/team/auth/accept",
        None,
        Some(json!({ "token": second_token, "password": password })),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY, "token reuse: {body}");

    let member_row: (Option<String>, bool, String, Option<chrono::DateTime<Utc>>) = sqlx::query_as(
        "SELECT password_hash, is_active, invitation_status, accepted_at FROM carers WHERE id = $1",
    )
    .bind(carer_id.parse::<Uuid>().unwrap())
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert!(member_row
        .0
        .as_deref()
        .unwrap_or("")
        .starts_with("$argon2"));
    assert!(member_row.1);
    assert_eq!(member_row.2, "accepted");
    assert!(member_row.3.is_some());
    let unused_tokens: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM team_action_tokens WHERE carer_id = $1 AND purpose = 'invitation' AND used_at IS NULL",
    )
    .bind(carer_id.parse::<Uuid>().unwrap())
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(unused_tokens, 0);
    let accepted_audit: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM team_audit_events WHERE carer_id = $1 AND event_type = 'invitation_accepted'",
    )
    .bind(carer_id.parse::<Uuid>().unwrap())
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(accepted_audit, 1);

    // Login failures stay generic.
    let (status, wrong_body, wrong_cookie) = send(
        &test.app,
        Method::POST,
        "/api/v1/team/auth/login",
        None,
        Some(json!({ "email": email, "password": "WrongPass!2026" })),
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    assert_eq!(wrong_body["error"]["message"], "Invalid email or password.");
    assert!(wrong_cookie.is_none());

    let (status, body, set_cookie) = send(
        &test.app,
        Method::POST,
        "/api/v1/team/auth/login",
        None,
        Some(json!({ "email": "TEAM.MEMBER@example.com", "password": password })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "team login failed: {body}");
    assert_eq!(body["user"]["email"], email);
    assert_eq!(body["user"]["role"], "Support Worker");
    let set_cookie = set_cookie.expect("team login should set a session cookie");
    assert!(set_cookie.contains("sydney_team_session="));
    assert!(set_cookie.contains("HttpOnly"));
    assert!(set_cookie.contains("SameSite=Lax"));
    assert!(set_cookie.contains("Path=/"));
    let team_cookie = cookie_pair(&set_cookie);

    // Team, staff, and client sessions remain isolated.
    let (status, _, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/carers",
        Some(&team_cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    let (status, _, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/team/dashboard",
        Some(&admin_cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    let (status, _, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/portal/dashboard",
        Some(&team_cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);

    let (status, me_body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/team/auth/me",
        Some(&team_cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(me_body["user"]["id"], carer_id);

    // Create two upcoming visits assigned to the new team member.
    let tz = "Australia/Sydney".parse::<Tz>().unwrap();
    let today = Utc::now().with_timezone(&tz).date_naive();
    let accept_date = (today + ChronoDuration::days(10))
        .format("%Y-%m-%d")
        .to_string();
    let reject_date = (today + ChronoDuration::days(11))
        .format("%Y-%m-%d")
        .to_string();
    let service_id = body_service_id(&test.app, &admin_cookie).await;

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/admin/appointments",
        Some(&admin_cookie),
        Some(json!({
            "client_id": test.fixture.client_id,
            "carer_id": carer_id,
            "service_id": service_id,
            "date": accept_date,
            "time": "10:00",
            "duration_minutes": 60,
            "notes": "Use the side entrance and call on arrival.",
            "status": "pending"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "create visit failed: {body}");
    let accepted_id = body["appointment"]["id"].as_str().unwrap().to_string();

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/admin/appointments",
        Some(&admin_cookie),
        Some(json!({
            "client_id": test.fixture.client_id,
            "carer_id": carer_id,
            "service_id": service_id,
            "date": reject_date,
            "time": "10:00",
            "duration_minutes": 60,
            "status": "pending"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "create visit failed: {body}");
    let rejected_id = body["appointment"]["id"].as_str().unwrap().to_string();

    let (status, dashboard, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/team/dashboard",
        Some(&team_cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK, "team dashboard failed: {dashboard}");
    let pending = dashboard["pending"].as_array().unwrap();
    assert_eq!(pending.len(), 2);
    assert!(dashboard["upcoming"].as_array().unwrap().is_empty());
    let pending_visit = pending
        .iter()
        .find(|entry| entry["id"] == accepted_id)
        .expect("accepted visit should be pending in team dashboard");
    assert_eq!(pending_visit["client"], "Alice Example");
    assert_eq!(pending_visit["service"], "Personal Care Assistance");
    assert_eq!(pending_visit["status"], "pending");
    assert_eq!(pending_visit["can_respond"], true);
    assert_eq!(pending_visit["suburb"], "Randwick");
    assert_eq!(
        pending_visit["notes"],
        "Use the side entrance and call on arrival."
    );

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        &format!("/api/v1/team/appointments/{accepted_id}/accept"),
        Some(&team_cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK, "team accept failed: {body}");
    assert_eq!(body["appointment"]["status"], "confirmed");
    assert_eq!(body["appointment"]["can_respond"], false);
    assert_eq!(body["email_queued"], true);
    let confirmed_email_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM email_outbox WHERE template_key = 'appointment_confirmed' AND related_id = $1",
    )
    .bind(accepted_id.parse::<Uuid>().unwrap())
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(confirmed_email_count, 1);

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        &format!("/api/v1/team/appointments/{rejected_id}/reject"),
        Some(&team_cookie),
        Some(json!({ "reason": "   " })),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(body["error"]["fields"]["reason"].is_string());

    let rejection_reason = "I am unwell and cannot attend this visit.";
    let (status, body, _) = send(
        &test.app,
        Method::POST,
        &format!("/api/v1/team/appointments/{rejected_id}/reject"),
        Some(&team_cookie),
        Some(json!({ "reason": rejection_reason })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "team reject failed: {body}");
    assert_eq!(body["appointment"]["status"], "cancelled");
    assert_eq!(body["email_queued"], true);

    let stored: (String, Option<String>, Option<String>) = sqlx::query_as(
        "SELECT status, rejection_reason, team_rejection_reason FROM appointments WHERE id = $1",
    )
    .bind(rejected_id.parse::<Uuid>().unwrap())
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(stored.0, "cancelled");
    assert!(stored.1.is_none());
    assert_eq!(stored.2.as_deref(), Some(rejection_reason));

    // Admin dashboard DTO exposes the team member's reason.
    let (status, admin_list, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/appointments?status=cancelled",
        Some(&admin_cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    let admin_rejected = admin_list["appointments"]
        .as_array()
        .unwrap()
        .iter()
        .find(|entry| entry["id"] == rejected_id)
        .expect("admin list should include team rejection");
    assert_eq!(admin_rejected["status"], "cancelled");
    assert!(admin_rejected["rejection_reason"].is_null());
    assert_eq!(
        admin_rejected["team_rejection_reason"],
        rejection_reason
    );

    // The client email and client audit trail stay neutral; admin audit keeps
    // the reason for follow-up.
    let cancelled_payload: Value = sqlx::query_scalar(
        "SELECT payload FROM email_outbox WHERE template_key = 'appointment_cancelled_notice' AND related_id = $1",
    )
    .bind(rejected_id.parse::<Uuid>().unwrap())
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert!(cancelled_payload.get("reason").is_none());
    assert!(!cancelled_payload.to_string().contains(rejection_reason));
    let rendered_notice = sydney_care_backend::infrastructure::email::render_template(
        "appointment_cancelled_notice",
        &cancelled_payload,
        &test.config,
    )
    .unwrap();
    assert!(!rendered_notice.text.contains(rejection_reason));
    assert!(!rendered_notice.html.contains(rejection_reason));

    let client_audit_metadata: Value = sqlx::query_scalar(
        r#"
        SELECT metadata FROM client_audit_events
        WHERE event_type = 'appointment_cancelled_by_team_member'
          AND metadata->>'appointment_id' = $1
        "#,
    )
    .bind(&rejected_id)
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert!(client_audit_metadata.get("reason").is_none());

    let team_audit_reason: Option<String> = sqlx::query_scalar(
        r#"
        SELECT metadata->>'reason' FROM team_audit_events
        WHERE carer_id = $1
          AND event_type = 'appointment_rejected'
          AND metadata->>'appointment_id' = $2
        "#,
    )
    .bind(carer_id.parse::<Uuid>().unwrap())
    .bind(&rejected_id)
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(team_audit_reason.as_deref(), Some(rejection_reason));

    // A client dashboard shows the cancelled visit without exposing the reason.
    let portal_password = "PortalPass!123";
    let (status, signup_body) =
        portal_signup(&test.app, CLIENT_EMAIL, "Alice", "Example", portal_password).await;
    assert_eq!(status, StatusCode::ACCEPTED, "signup failed: {signup_body}");
    let verify_token = portal_verification_token(&test.pool, CLIENT_EMAIL).await;
    let (status, verify_body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/portal/auth/verify-email",
        None,
        Some(json!({ "token": verify_token })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "verify failed: {verify_body}");
    let (client_cookie, _) =
        portal_login_cookie(&test.app, CLIENT_EMAIL, portal_password).await;

    let (status, portal_dashboard, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/portal/dashboard",
        Some(&client_cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    let portal_rejected = portal_dashboard["past"]
        .as_array()
        .unwrap()
        .iter()
        .find(|entry| entry["id"] == rejected_id)
        .expect("cancelled visit should appear in portal history");
    assert_eq!(portal_rejected["status"], "cancelled");
    assert!(portal_rejected.get("rejection_reason").is_none());
    assert!(portal_rejected.get("team_rejection_reason").is_none());
    assert!(
        !portal_dashboard.to_string().contains(rejection_reason),
        "team rejection reason must never reach the client dashboard"
    );

    let (status, logout_body, logout_cookie) = send(
        &test.app,
        Method::POST,
        "/api/v1/team/auth/logout",
        Some(&team_cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(logout_body["ok"], true);
    assert!(logout_cookie.unwrap().contains("Max-Age=0"));
    let (status, _, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/team/dashboard",
        Some(&team_cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);

    // Deactivated team members cannot sign back in; the error stays generic.
    let (status, body, _) = send(
        &test.app,
        Method::PATCH,
        &format!("/api/v1/admin/carers/{carer_id}"),
        Some(&admin_cookie),
        Some(json!({ "is_active": false })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "deactivate failed: {body}");
    let (status, inactive_body, inactive_cookie) = send(
        &test.app,
        Method::POST,
        "/api/v1/team/auth/login",
        None,
        Some(json!({ "email": email, "password": password })),
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    assert_eq!(
        inactive_body["error"]["message"],
        "Invalid email or password."
    );
    assert!(inactive_cookie.is_none());

    // Login attempts are rate limited with a generic message.
    for _ in 0..10 {
        let (status, body, _) = send(
            &test.app,
            Method::POST,
            "/api/v1/team/auth/login",
            None,
            Some(json!({
                "email": "rate.limited@example.com",
                "password": "WrongPass!2026"
            })),
        )
        .await;
        assert_eq!(status, StatusCode::UNAUTHORIZED, "attempt failed: {body}");
        assert_eq!(body["error"]["message"], "Invalid email or password.");
    }
    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/team/auth/login",
        None,
        Some(json!({
            "email": "rate.limited@example.com",
            "password": "WrongPass!2026"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::TOO_MANY_REQUESTS);
    assert_eq!(body["error"]["code"], "rate_limited");
    assert!(body["error"]["message"]
        .as_str()
        .unwrap()
        .contains("Too many attempts"));
}

async fn body_service_id(app: &Router, cookie: &str) -> String {
    let (status, body, _) = send(
        app,
        Method::GET,
        "/api/v1/admin/appointments/options",
        Some(cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    body["services"][0]["id"].as_str().unwrap().to_string()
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
        Err(anyhow::anyhow!("simulated email outage"))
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
        .contains("simulated email outage"));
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

// ---------- Client portal ----------

fn cookie_pair(set_cookie: &str) -> String {
    set_cookie.split(';').next().unwrap().to_string()
}

async fn portal_verification_token(pool: &PgPool, email: &str) -> String {
    let payload: Value = sqlx::query_scalar(
        r#"
        SELECT payload FROM email_outbox
        WHERE template_key = 'portal_verify_email' AND to_email = $1
        ORDER BY created_at DESC, id DESC
        LIMIT 1
        "#,
    )
    .bind(email)
    .fetch_one(pool)
    .await
    .unwrap();
    let url = payload["verify_url"].as_str().unwrap();
    url.split("token=").nth(1).unwrap().to_string()
}

async fn portal_signup(
    app: &Router,
    email: &str,
    first_name: &str,
    last_name: &str,
    password: &str,
) -> (StatusCode, Value) {
    let (status, body, _) = send(
        app,
        Method::POST,
        "/api/v1/portal/auth/signup",
        None,
        Some(json!({
            "first_name": first_name,
            "last_name": last_name,
            "email": email,
            "phone": "+61 400 222 333",
            "password": password,
        })),
    )
    .await;
    (status, body)
}

async fn portal_login_cookie(app: &Router, email: &str, password: &str) -> (String, Value) {
    let (status, body, set_cookie) = send(
        app,
        Method::POST,
        "/api/v1/portal/auth/login",
        None,
        Some(json!({ "email": email, "password": password })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "portal login failed: {body}");
    let set_cookie = set_cookie.expect("portal login should set a session cookie");
    assert!(set_cookie.contains("sydney_client_session="));
    assert!(set_cookie.contains("HttpOnly"));
    assert!(set_cookie.contains("SameSite=Lax"));
    assert!(set_cookie.contains("Path=/"));
    (cookie_pair(&set_cookie), body)
}

#[tokio::test]
async fn portal_signup_verification_login_dashboard_and_change_flow() {
    let _guard = DB_LOCK.lock().await;
    let test = setup().await;
    let tz = "Australia/Sydney".parse::<Tz>().unwrap();
    let today = Utc::now().with_timezone(&tz).date_naive();
    let booking_date = today + ChronoDuration::days(3);
    let date = booking_date.format("%Y-%m-%d").to_string();

    let password = "StrongPass!123";
    let (status, signup_body) =
        portal_signup(&test.app, CLIENT_EMAIL, "Alice", "Example", password).await;
    assert_eq!(status, StatusCode::ACCEPTED, "signup failed: {signup_body}");
    let signup_message = signup_body["message"].as_str().unwrap().to_string();
    assert!(!signup_message.contains("already"));
    assert!(!signup_message.contains("client@example.com"));

    let account_row: (Uuid, Option<Uuid>, Option<chrono::DateTime<Utc>>) = sqlx::query_as(
        "SELECT id, client_id, email_verified_at FROM client_accounts WHERE lower(email) = $1",
    )
    .bind(CLIENT_EMAIL)
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(
        account_row.1, None,
        "client link must wait for verification"
    );
    assert_eq!(account_row.2, None, "account must be unverified initially");
    let account_id = account_row.0;

    let verify_rows: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM email_outbox WHERE template_key = 'portal_verify_email' AND to_email = $1 AND status = 'queued'",
    )
    .bind(CLIENT_EMAIL)
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(verify_rows, 1);

    // Unverified accounts cannot sign in.
    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/portal/auth/login",
        None,
        Some(json!({ "email": CLIENT_EMAIL, "password": password })),
    )
    .await;
    assert_eq!(status, StatusCode::FORBIDDEN, "unverified login: {body}");
    assert!(body["error"]["message"]
        .as_str()
        .unwrap()
        .contains("verify"));

    // Missing token is validated; a valid token activates and links the account.
    let (status, _, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/portal/auth/verify-email",
        None,
        Some(json!({ "token": "" })),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);

    let token = portal_verification_token(&test.pool, CLIENT_EMAIL).await;
    let (status, verify_body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/portal/auth/verify-email",
        None,
        Some(json!({ "token": token })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "verify failed: {verify_body}");

    let linked: (Option<Uuid>, Option<chrono::DateTime<Utc>>) =
        sqlx::query_as("SELECT client_id, email_verified_at FROM client_accounts WHERE id = $1")
            .bind(account_id)
            .fetch_one(&test.pool)
            .await
            .unwrap();
    assert_eq!(linked.0, Some(test.fixture.client_id));
    assert!(linked.1.is_some());

    let welcome_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM email_outbox WHERE template_key = 'portal_welcome' AND to_email = $1",
    )
    .bind(CLIENT_EMAIL)
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(welcome_count, 1);

    // A verification link cannot be reused.
    let (status, _, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/portal/auth/verify-email",
        None,
        Some(json!({ "token": token })),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);

    // Generic login failures.
    let (status, wrong_body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/portal/auth/login",
        None,
        Some(json!({ "email": CLIENT_EMAIL, "password": "WrongPass!123" })),
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    assert_eq!(wrong_body["error"]["message"], "Invalid email or password.");

    let (client_cookie, login_body) = portal_login_cookie(&test.app, CLIENT_EMAIL, password).await;
    assert_eq!(login_body["user"]["email"], CLIENT_EMAIL);
    assert_eq!(login_body["user"]["client_linked"], true);
    assert_eq!(login_body["user"]["email_verified"], true);
    assert_eq!(login_body["user"]["name"], "Alice Example");
    assert_eq!(
        login_body["user"]["client_id"],
        test.fixture.client_id.to_string()
    );

    // Staff and client sessions remain isolated.
    let (admin_cookie, _) = login(&test.app).await;
    let (status, _, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/dashboard",
        Some(&client_cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    let (status, _, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/portal/dashboard",
        Some(&admin_cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);

    let (status, me_body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/portal/auth/me",
        Some(&client_cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(me_body["user"]["email"], CLIENT_EMAIL);

    // A portal booking gives the dashboard an upcoming visit to display.
    let (status, booking_body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/portal/appointments",
        Some(&client_cookie),
        Some(json!({
            "service": "Personal Care Assistance",
            "date": date,
            "time": "10:15",
            "duration_minutes": 90,
            "notes": "Private clinical note that must stay hidden"
        })),
    )
    .await;
    assert_eq!(
        status,
        StatusCode::CREATED,
        "portal booking failed: {booking_body}"
    );
    let upcoming_id = booking_body["appointment"]["id"]
        .as_str()
        .unwrap()
        .to_string();

    // Dashboard: upcoming/past visits, no internal notes.
    let (status, dash_body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/portal/dashboard",
        Some(&client_cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK, "dashboard failed: {dash_body}");
    assert_eq!(dash_body["contact"]["email"], CLIENT_EMAIL);
    assert_eq!(dash_body["contact"]["phone"], "+61 400 111 222");
    assert_eq!(dash_body["contact"]["suburb"], "Randwick");
    assert_eq!(dash_body["contact"]["client_linked"], true);
    assert_eq!(
        dash_body["contact"]["service_name"],
        "Personal Care Assistance"
    );
    let upcoming = dash_body["upcoming"].as_array().unwrap();
    let upcoming_visit = upcoming
        .iter()
        .find(|entry| entry["id"] == upcoming_id)
        .expect("future booking should be upcoming");
    assert_eq!(upcoming_visit["time"], "10:15 am");
    assert_eq!(upcoming_visit["duration_minutes"], 90);
    assert_eq!(upcoming_visit["duration"], "1.5 hr");
    assert_eq!(upcoming_visit["service"], "Personal Care Assistance");
    assert_eq!(upcoming_visit["carer"], "Unassigned");
    assert_eq!(upcoming_visit["status"], "pending");
    assert_eq!(upcoming_visit["can_request_change"], true);
    assert!(upcoming_visit["weekday"].as_str().unwrap().len() > 2);
    assert!(!upcoming_visit["date_label"].as_str().unwrap().is_empty());
    assert!(upcoming_visit["pending_request"].is_null());
    assert!(
        upcoming_visit.get("notes").is_none(),
        "portal DTO must not expose internal notes"
    );
    assert!(!dash_body.to_string().contains("Private clinical note"));
    assert!(
        !dash_body["past"].as_array().unwrap().is_empty(),
        "fixture appointments in the past should appear in history"
    );

    // Contact details update writes through to the linked client record.
    let (status, contact_body, _) = send(
        &test.app,
        Method::PATCH,
        "/api/v1/portal/contact",
        Some(&client_cookie),
        Some(json!({ "phone": "+61 499 000 111", "suburb": "Coogee" })),
    )
    .await;
    assert_eq!(
        status,
        StatusCode::OK,
        "contact update failed: {contact_body}"
    );
    assert_eq!(contact_body["contact"]["phone"], "+61 499 000 111");
    assert_eq!(contact_body["contact"]["suburb"], "Coogee");
    let client_contact: (Option<String>, String) =
        sqlx::query_as("SELECT phone, suburb FROM clients WHERE id = $1")
            .bind(test.fixture.client_id)
            .fetch_one(&test.pool)
            .await
            .unwrap();
    assert_eq!(client_contact.0.as_deref(), Some("+61 499 000 111"));
    assert_eq!(client_contact.1, "Coogee");

    let (status, invalid_contact, _) = send(
        &test.app,
        Method::PATCH,
        "/api/v1/portal/contact",
        Some(&client_cookie),
        Some(json!({ "phone": "", "suburb": "" })),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(invalid_contact["error"]["fields"]["phone"].is_string());

    // Reschedule request: validation, creation, duplicate protection, approval.
    let preferred_date = (today + ChronoDuration::days(5))
        .format("%Y-%m-%d")
        .to_string();
    let (status, validation_body, _) = send(
        &test.app,
        Method::POST,
        &format!("/api/v1/portal/appointments/{upcoming_id}/change-requests"),
        Some(&client_cookie),
        Some(json!({ "kind": "reschedule" })),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(validation_body["error"]["fields"]["preferred_date"].is_string());
    assert!(validation_body["error"]["fields"]["preferred_time"].is_string());

    let (status, request_body, _) = send(
        &test.app,
        Method::POST,
        &format!("/api/v1/portal/appointments/{upcoming_id}/change-requests"),
        Some(&client_cookie),
        Some(json!({
            "kind": "reschedule",
            "preferred_date": preferred_date,
            "preferred_time": "14:30",
            "note": "Afternoon suits us better."
        })),
    )
    .await;
    assert_eq!(
        status,
        StatusCode::CREATED,
        "change request failed: {request_body}"
    );
    let request_id = request_body["request"]["id"].as_str().unwrap().to_string();
    assert_eq!(request_body["request"]["kind"], "reschedule");
    assert_eq!(request_body["request"]["status"], "pending");
    assert_eq!(request_body["request"]["status_label"], "Awaiting review");
    assert!(
        request_body["request"]["preferred_date_label"]
            .as_str()
            .unwrap()
            .contains("2027")
            || request_body["request"]["preferred_date_label"]
                .as_str()
                .unwrap()
                .len()
                > 5
    );

    let (status, duplicate_body, _) = send(
        &test.app,
        Method::POST,
        &format!("/api/v1/portal/appointments/{upcoming_id}/change-requests"),
        Some(&client_cookie),
        Some(json!({ "kind": "cancellation" })),
    )
    .await;
    assert_eq!(status, StatusCode::CONFLICT, "duplicate: {duplicate_body}");

    // Another client's appointment id is hidden behind 404.
    let other_appointment = test.fixture.completed_appointment_id;
    let (status, _, _) = send(
        &test.app,
        Method::POST,
        &format!("/api/v1/portal/appointments/{other_appointment}/change-requests"),
        Some(&client_cookie),
        Some(json!({ "kind": "cancellation" })),
    )
    .await;
    assert_eq!(
        status,
        StatusCode::CONFLICT,
        "completed visit cannot be changed"
    );
    let random_id = Uuid::now_v7();
    let (status, _, _) = send(
        &test.app,
        Method::POST,
        &format!("/api/v1/portal/appointments/{random_id}/change-requests"),
        Some(&client_cookie),
        Some(json!({ "kind": "cancellation" })),
    )
    .await;
    assert_eq!(status, StatusCode::NOT_FOUND);

    let queued_client: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM email_outbox WHERE template_key = 'portal_change_request_received' AND related_id = $1",
    )
    .bind(request_id.parse::<Uuid>().unwrap())
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(queued_client, 1);
    let queued_staff: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM email_outbox WHERE template_key = 'staff_change_request' AND related_id = $1",
    )
    .bind(request_id.parse::<Uuid>().unwrap())
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(queued_staff, 1);

    // Dashboard now flags the pending request and disables further requests.
    let (status, dash_with_request, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/portal/dashboard",
        Some(&client_cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    let visit = dash_with_request["upcoming"]
        .as_array()
        .unwrap()
        .iter()
        .find(|entry| entry["id"] == upcoming_id)
        .unwrap();
    assert_eq!(visit["can_request_change"], false);
    assert_eq!(visit["pending_request"]["id"], request_id);

    // Admin sees the request and approves the reschedule.
    let (status, list_body, _) = send(
        &test.app,
        Method::GET,
        &format!("/api/v1/admin/appointments?from={preferred_date}"),
        Some(&admin_cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK, "admin list failed: {list_body}");
    let expected_week_from =
        week_start(NaiveDate::parse_from_str(&preferred_date, "%Y-%m-%d").unwrap())
            .format("%Y-%m-%d")
            .to_string();
    let (status, list_body, _) = send(
        &test.app,
        Method::GET,
        &format!("/api/v1/admin/appointments?from={expected_week_from}"),
        Some(&admin_cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK, "admin list failed: {list_body}");

    let (status, list_body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/appointments",
        Some(&admin_cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK, "admin list failed: {list_body}");

    // Resolve by reading the pending request id from the admin appointment API
    // for the current week (the fixture and booking may span weeks).
    let booking_week_from = week_start(booking_date).format("%Y-%m-%d").to_string();
    let (status, booking_week_body, _) = send(
        &test.app,
        Method::GET,
        &format!("/api/v1/admin/appointments?from={booking_week_from}"),
        Some(&admin_cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    let admin_visit = booking_week_body["appointments"]
        .as_array()
        .unwrap()
        .iter()
        .find(|entry| entry["id"] == upcoming_id)
        .expect("future visit should appear in admin appointments");
    assert_eq!(admin_visit["pending_change_request"]["id"], request_id);
    assert_eq!(admin_visit["pending_change_request"]["kind"], "reschedule");

    let (status, resolve_body, _) = send(
        &test.app,
        Method::PATCH,
        &format!("/api/v1/admin/appointments/{upcoming_id}/change-requests/{request_id}"),
        Some(&admin_cookie),
        Some(json!({ "action": "approve" })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "resolve failed: {resolve_body}");
    assert_eq!(resolve_body["email_queued"], true);
    assert!(resolve_body["appointment"]["pending_change_request"].is_null());
    let rescheduled: chrono::DateTime<Utc> =
        sqlx::query_scalar("SELECT starts_at FROM appointments WHERE id = $1")
            .bind(upcoming_id.parse::<Uuid>().unwrap())
            .fetch_one(&test.pool)
            .await
            .unwrap();
    assert_eq!(
        rescheduled
            .with_timezone(&tz)
            .format("%Y-%m-%d %H:%M")
            .to_string(),
        format!("{preferred_date} 14:30")
    );
    let reschedule_email: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM email_outbox WHERE template_key = 'portal_reschedule_confirmed' AND related_id = $1",
    )
    .bind(request_id.parse::<Uuid>().unwrap())
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(reschedule_email, 1);

    // A second request (cancellation) can be declined with a client email.
    let (status, cancel_body, _) = send(
        &test.app,
        Method::POST,
        &format!("/api/v1/portal/appointments/{upcoming_id}/change-requests"),
        Some(&client_cookie),
        Some(json!({ "kind": "cancellation", "note": "Recovering well now." })),
    )
    .await;
    assert_eq!(
        status,
        StatusCode::CREATED,
        "cancel request failed: {cancel_body}"
    );
    let cancel_request_id = cancel_body["request"]["id"].as_str().unwrap().to_string();
    let (status, decline_body, _) = send(
        &test.app,
        Method::PATCH,
        &format!("/api/v1/admin/appointments/{upcoming_id}/change-requests/{cancel_request_id}"),
        Some(&admin_cookie),
        Some(json!({ "action": "decline" })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "decline failed: {decline_body}");
    let unchanged_status: String =
        sqlx::query_scalar("SELECT status FROM appointments WHERE id = $1")
            .bind(upcoming_id.parse::<Uuid>().unwrap())
            .fetch_one(&test.pool)
            .await
            .unwrap();
    assert_eq!(unchanged_status, "pending");
    let declined_email: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM email_outbox WHERE template_key = 'portal_change_declined' AND related_id = $1",
    )
    .bind(cancel_request_id.parse::<Uuid>().unwrap())
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(declined_email, 1);

    // A final cancellation request is approved, moving the visit to history.
    let (status, cancel_two_body, _) = send(
        &test.app,
        Method::POST,
        &format!("/api/v1/portal/appointments/{upcoming_id}/change-requests"),
        Some(&client_cookie),
        Some(json!({ "kind": "cancellation" })),
    )
    .await;
    assert_eq!(
        status,
        StatusCode::CREATED,
        "second cancel: {cancel_two_body}"
    );
    let cancel_two_id = cancel_two_body["request"]["id"]
        .as_str()
        .unwrap()
        .to_string();
    let (status, approve_cancel_body, _) = send(
        &test.app,
        Method::PATCH,
        &format!("/api/v1/admin/appointments/{upcoming_id}/change-requests/{cancel_two_id}"),
        Some(&admin_cookie),
        Some(json!({ "action": "approve" })),
    )
    .await;
    assert_eq!(
        status,
        StatusCode::OK,
        "approve cancel: {approve_cancel_body}"
    );
    assert_eq!(approve_cancel_body["appointment"]["status"], "cancelled");
    let cancelled_email: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM email_outbox WHERE template_key = 'portal_cancellation_confirmed' AND related_id = $1",
    )
    .bind(cancel_two_id.parse::<Uuid>().unwrap())
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(cancelled_email, 1);

    let (status, final_dash, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/portal/dashboard",
        Some(&client_cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert!(!final_dash["upcoming"]
        .as_array()
        .unwrap()
        .iter()
        .any(|entry| entry["id"] == upcoming_id));
    assert!(final_dash["past"]
        .as_array()
        .unwrap()
        .iter()
        .any(|entry| entry["id"] == upcoming_id && entry["status"] == "cancelled"));

    // A rejected pending booking moves to portal history without exposing the
    // cancellation reason; admins still see the reason in the admin dashboard.
    let (status, rejected_booking, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/portal/appointments",
        Some(&client_cookie),
        Some(json!({
            "service": "Personal Care Assistance",
            "date": date,
            "time": "16:00",
            "duration_minutes": 60
        })),
    )
    .await;
    assert_eq!(
        status,
        StatusCode::CREATED,
        "rejected booking failed: {rejected_booking}"
    );
    let rejected_id = rejected_booking["appointment"]["id"]
        .as_str()
        .unwrap()
        .to_string();
    let rejection_reason = "No carer is available for this time.";
    let (status, reject_body, _) = send(
        &test.app,
        Method::PATCH,
        &format!("/api/v1/admin/appointments/{rejected_id}/reject"),
        Some(&admin_cookie),
        Some(json!({ "reason": rejection_reason })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "reject failed: {reject_body}");
    assert_eq!(reject_body["appointment"]["status"], "cancelled");
    assert_eq!(
        reject_body["appointment"]["rejection_reason"],
        rejection_reason
    );

    let (status, rejected_dash, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/portal/dashboard",
        Some(&client_cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    let rejected_visit = rejected_dash["past"]
        .as_array()
        .unwrap()
        .iter()
        .find(|entry| entry["id"] == rejected_id)
        .expect("rejected booking should move to portal history");
    assert_eq!(rejected_visit["status"], "cancelled");
    assert!(rejected_visit.get("rejection_reason").is_none());
    assert!(rejected_visit.get("team_rejection_reason").is_none());
    assert!(
        !rejected_dash.to_string().contains(rejection_reason),
        "client dashboard must not expose cancellation reasons"
    );
    assert!(!rejected_dash["upcoming"]
        .as_array()
        .unwrap()
        .iter()
        .any(|entry| entry["id"] == rejected_id));
    let (status, admin_cancelled, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/appointments?status=cancelled",
        Some(&admin_cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    let admin_entry = admin_cancelled["appointments"]
        .as_array()
        .unwrap()
        .iter()
        .find(|entry| entry["id"] == rejected_id)
        .expect("admin list should keep the rejection");
    assert_eq!(admin_entry["rejection_reason"], rejection_reason);

    // Audit trail captured the account and appointment actions.
    let audit_events: Vec<String> = sqlx::query_scalar(
        "SELECT event_type FROM client_audit_events WHERE client_account_id = $1 ORDER BY created_at ASC",
    )
    .bind(account_id)
    .fetch_all(&test.pool)
    .await
    .unwrap();
    for expected in [
        "signup",
        "email_verified",
        "login",
        "contact_updated",
        "change_request_created",
        "change_request_resolved",
    ] {
        assert!(
            audit_events.iter().any(|event| event == expected),
            "missing audit event {expected}: {audit_events:?}"
        );
    }

    // Logout revokes the client session and clears the cookie.
    let (status, logout_body, logout_cookie) = send(
        &test.app,
        Method::POST,
        "/api/v1/portal/auth/logout",
        Some(&client_cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(logout_body["ok"], true);
    assert!(logout_cookie.unwrap().contains("Max-Age=0"));
    let (status, _, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/portal/dashboard",
        Some(&client_cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
}

#[tokio::test]
async fn portal_auth_is_generic_rate_limited_and_supports_password_reset() {
    let _guard = DB_LOCK.lock().await;
    let test = setup().await;

    let email = "family.member@example.com";
    let password = "PortalPass!2026";
    let (status, new_signup_body) = portal_signup(&test.app, email, "Jamie", "Lee", password).await;
    assert_eq!(status, StatusCode::ACCEPTED, "signup: {new_signup_body}");
    let generic_signup = new_signup_body["message"].as_str().unwrap().to_string();

    // Repeating signup before verification replaces the pending details and
    // invalidates the earlier link without creating a duplicate account.
    let token_one = portal_verification_token(&test.pool, email).await;
    let new_password = "NewPortalPass!2026";
    let (status, repeat_body) = portal_signup(&test.app, email, "Jamie", "Lee", new_password).await;
    assert_eq!(status, StatusCode::ACCEPTED);
    assert_eq!(repeat_body["message"], generic_signup);
    let token_two = portal_verification_token(&test.pool, email).await;
    assert_ne!(token_one, token_two);

    let account_count: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM client_accounts WHERE lower(email) = $1")
            .bind(email)
            .fetch_one(&test.pool)
            .await
            .unwrap();
    assert_eq!(account_count, 1);

    let (status, _, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/portal/auth/verify-email",
        None,
        Some(json!({ "token": token_one })),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    let (status, verify_body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/portal/auth/verify-email",
        None,
        Some(json!({ "token": token_two })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "verify: {verify_body}");

    // No matching client record yet: verification succeeds but does not link.
    let client_id: Option<Uuid> =
        sqlx::query_scalar("SELECT client_id FROM client_accounts WHERE lower(email) = $1")
            .bind(email)
            .fetch_one(&test.pool)
            .await
            .unwrap();
    assert_eq!(client_id, None);

    // Verified signup returns the same generic message and emails the account
    // owner instead of exposing that the email is already registered.
    let (status, verified_repeat_body) =
        portal_signup(&test.app, email, "Jamie", "Lee", "AnotherPass!2026").await;
    assert_eq!(status, StatusCode::ACCEPTED);
    assert_eq!(verified_repeat_body["message"], generic_signup);
    let exists_email: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM email_outbox WHERE template_key = 'portal_account_exists' AND to_email = $1",
    )
    .bind(email)
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert!(exists_email >= 1);
    // The verified account password was not overwritten by the repeat signup.
    let (client_cookie, login_body) = portal_login_cookie(&test.app, email, new_password).await;
    assert_eq!(login_body["user"]["client_linked"], false);

    // An account with no linked client still gets a usable, empty dashboard.
    let (status, dash_body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/portal/dashboard",
        Some(&client_cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(dash_body["contact"]["client_linked"], false);
    assert_eq!(dash_body["upcoming"].as_array().unwrap().len(), 0);
    assert_eq!(dash_body["past"].as_array().unwrap().len(), 0);

    // Unknown emails get the same forgot/reset response and send nothing.
    let (status, unknown_forgot, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/portal/auth/forgot-password",
        None,
        Some(json!({ "email": "nobody@example.com" })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "unknown forgot: {unknown_forgot}");
    let unknown_forgot_message = unknown_forgot["message"].as_str().unwrap().to_string();
    let unknown_outbox: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM email_outbox WHERE template_key = 'portal_password_reset' AND to_email = 'nobody@example.com'",
    )
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(unknown_outbox, 0);

    let (status, known_forgot, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/portal/auth/forgot-password",
        None,
        Some(json!({ "email": email })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "forgot: {known_forgot}");
    assert_eq!(known_forgot["message"], unknown_forgot_message);

    let reset_payload: Value = sqlx::query_scalar(
        "SELECT payload FROM email_outbox WHERE template_key = 'portal_password_reset' AND to_email = $1 ORDER BY created_at DESC, id DESC LIMIT 1",
    )
    .bind(email)
    .fetch_one(&test.pool)
    .await
    .unwrap();
    let reset_token = reset_payload["reset_url"]
        .as_str()
        .unwrap()
        .split("token=")
        .nth(1)
        .unwrap()
        .to_string();

    // Weak passwords are rejected.
    let (status, weak_body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/portal/auth/reset-password",
        None,
        Some(json!({ "token": reset_token, "password": "short" })),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(weak_body["error"]["fields"]["password"].is_string());

    let final_password = "FinalPortalPass!2026";
    let (status, reset_body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/portal/auth/reset-password",
        None,
        Some(json!({ "token": reset_token, "password": final_password })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "reset: {reset_body}");

    // Existing sessions were revoked; old password fails; new password works.
    let (status, _, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/portal/dashboard",
        Some(&client_cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    let (status, old_login_body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/portal/auth/login",
        None,
        Some(json!({ "email": email, "password": new_password })),
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    assert_eq!(
        old_login_body["error"]["message"],
        "Invalid email or password."
    );
    let (_new_cookie, _) = portal_login_cookie(&test.app, email, final_password).await;

    let (status, _, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/portal/auth/reset-password",
        None,
        Some(json!({ "token": reset_token, "password": "AnotherFinal!2026" })),
    )
    .await;
    assert_eq!(
        status,
        StatusCode::UNPROCESSABLE_ENTITY,
        "reset token reuse"
    );

    // Unknown and known emails produce the same login error.
    let (status, unknown_login, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/portal/auth/login",
        None,
        Some(json!({ "email": "missing@example.com", "password": "Whatever!123" })),
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    assert_eq!(
        unknown_login["error"]["message"],
        "Invalid email or password."
    );

    // Generic resend verification for unknown email, queued for a pending one.
    let pending_email = "pending@example.com";
    let (status, _) = portal_signup(
        &test.app,
        pending_email,
        "Pat",
        "Pending",
        "PendingPass!123",
    )
    .await;
    assert_eq!(status, StatusCode::ACCEPTED);
    let (status, resend_body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/portal/auth/resend-verification",
        None,
        Some(json!({ "email": "not-real@example.com" })),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert!(resend_body["message"]
        .as_str()
        .unwrap()
        .contains("If that email"));
    let (status, _, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/portal/auth/resend-verification",
        None,
        Some(json!({ "email": pending_email })),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    let pending_outbox: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM email_outbox WHERE template_key = 'portal_verify_email' AND to_email = $1",
    )
    .bind(pending_email)
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(pending_outbox, 2);

    // Login attempts are rate limited after the configured threshold.
    let rate_email = "ratelimit@example.com";
    for attempt in 0..10 {
        let (status, body, _) = send(
            &test.app,
            Method::POST,
            "/api/v1/portal/auth/login",
            None,
            Some(json!({ "email": rate_email, "password": "WrongPass!123" })),
        )
        .await;
        assert_eq!(
            status,
            StatusCode::UNAUTHORIZED,
            "attempt {attempt} should be unauthorized, got {body}"
        );
    }
    let (status, limited_body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/portal/auth/login",
        None,
        Some(json!({ "email": rate_email, "password": "WrongPass!123" })),
    )
    .await;
    assert_eq!(
        status,
        StatusCode::TOO_MANY_REQUESTS,
        "expected limit: {limited_body}"
    );
    assert_eq!(limited_body["error"]["code"], "rate_limited");

    // Audit log captured password reset and verification resend events.
    let events: Vec<String> =
        sqlx::query_scalar("SELECT event_type FROM client_audit_events ORDER BY created_at ASC")
            .fetch_all(&test.pool)
            .await
            .unwrap();
    for expected in [
        "signup",
        "email_verified",
        "login",
        "password_reset_requested",
        "password_reset_completed",
        "verification_resent",
    ] {
        assert!(
            events.iter().any(|event| event == expected),
            "missing audit event {expected}: {events:?}"
        );
    }
}

#[tokio::test]
async fn portal_appointment_reminders_are_optional_and_idempotent() {
    let _guard = DB_LOCK.lock().await;
    let test = setup().await;
    let tz = "Australia/Sydney".parse::<Tz>().unwrap();
    let today = Utc::now().with_timezone(&tz).date_naive();
    let visit_date = today + ChronoDuration::days(1);

    // Create a client-linked, verified account.
    let email = CLIENT_EMAIL;
    let password = "ReminderPass!123";
    let (status, _) = portal_signup(&test.app, email, "Alice", "Example", password).await;
    assert_eq!(status, StatusCode::ACCEPTED);
    let token = portal_verification_token(&test.pool, email).await;
    let (status, _, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/portal/auth/verify-email",
        None,
        Some(json!({ "token": token })),
    )
    .await;
    assert_eq!(status, StatusCode::OK);

    let starts_at = sydney_local_to_utc(visit_date, 12, 0, tz).unwrap();
    sqlx::query("UPDATE appointments SET starts_at = $2, status = 'confirmed' WHERE id = $1")
        .bind(test.fixture.confirmed_appointment_id)
        .bind(starts_at)
        .execute(&test.pool)
        .await
        .unwrap();

    let mut config = (*test.config).clone();
    config.appointment_reminders_enabled = false;
    config.appointment_reminder_hours = 72;
    let count = sydney_care_backend::application::portal::enqueue_due_appointment_reminders(
        &test.pool, &config,
    )
    .await
    .unwrap();
    assert_eq!(count, 0, "reminders are disabled by default");

    config.appointment_reminders_enabled = true;
    let count = sydney_care_backend::application::portal::enqueue_due_appointment_reminders(
        &test.pool, &config,
    )
    .await
    .unwrap();
    assert_eq!(count, 1);
    let reminder_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM email_outbox WHERE template_key = 'portal_appointment_reminder' AND related_id = $1",
    )
    .bind(test.fixture.confirmed_appointment_id)
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(reminder_count, 1);

    let count = sydney_care_backend::application::portal::enqueue_due_appointment_reminders(
        &test.pool, &config,
    )
    .await
    .unwrap();
    assert_eq!(count, 0, "reminders must be idempotent");
}

#[tokio::test]
async fn portal_booking_requires_auth_validates_and_links_accounts() {
    let _guard = DB_LOCK.lock().await;
    let test = setup().await;
    let tz = "Australia/Sydney".parse::<Tz>().unwrap();
    let today = Utc::now().with_timezone(&tz).date_naive();
    let booking_date = today + ChronoDuration::days(2);
    let date = booking_date.format("%Y-%m-%d").to_string();

    // Anonymous visitors cannot use the portal booking endpoint.
    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/portal/appointments",
        None,
        Some(json!({})),
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED, "anon booking: {body}");

    // An account with no matching client record can still book; the first
    // booking links a new client record to the account.
    let email = "new.portal.client@example.com";
    let password = "PortalBook!2026";
    let (status, signup_body) = portal_signup(&test.app, email, "Taylor", "Nguyen", password).await;
    assert_eq!(status, StatusCode::ACCEPTED, "signup: {signup_body}");
    let token = portal_verification_token(&test.pool, email).await;
    let (status, verify_body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/portal/auth/verify-email",
        None,
        Some(json!({ "token": token })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "verify: {verify_body}");
    let (cookie, _) = portal_login_cookie(&test.app, email, password).await;
    let account_id: Uuid =
        sqlx::query_scalar("SELECT id FROM client_accounts WHERE lower(email) = $1")
            .bind(email)
            .fetch_one(&test.pool)
            .await
            .unwrap();

    // Dashboard exposes active booking services.
    let (status, dash_body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/portal/dashboard",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK, "dashboard: {dash_body}");
    let services = dash_body["services"].as_array().unwrap();
    assert!(!services.is_empty());
    assert!(services.iter().any(|service| service["slug"] == "personal-care"));

    // Validation errors are field-specific.
    let (status, validation_body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/portal/appointments",
        Some(&cookie),
        Some(json!({
            "service": "not-a-service",
            "date": (today - ChronoDuration::days(1)).format("%Y-%m-%d").to_string(),
            "time": "25:99",
            "duration_minutes": 5,
            "notes": "x".repeat(1001)
        })),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    for field in ["date", "time", "duration_minutes", "notes"] {
        assert!(
            validation_body["error"]["fields"][field].is_string(),
            "missing validation error for {field}: {validation_body}"
        );
    }

    let (status, invalid_service_body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/portal/appointments",
        Some(&cookie),
        Some(json!({
            "service": "not-a-service",
            "date": date,
            "time": "09:45"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(
        invalid_service_body["error"]["fields"]["service"].is_string(),
        "missing service validation: {invalid_service_body}"
    );

    // Successful booking creates a pending portal-source appointment and an
    // account-linked client record without exposing internal notes.
    let (status, booking_body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/portal/appointments",
        Some(&cookie),
        Some(json!({
            "service": "personal-care",
            "date": date,
            "time": "09:45",
            "duration_minutes": 90,
            "notes": "Please allow extra time for morning support."
        })),
    )
    .await;
    assert_eq!(
        status,
        StatusCode::CREATED,
        "portal booking failed: {booking_body}"
    );
    let appointment_id = booking_body["appointment"]["id"]
        .as_str()
        .unwrap()
        .to_string();
    assert_eq!(booking_body["appointment"]["status"], "pending");
    assert_eq!(
        booking_body["appointment"]["service"],
        "Personal Care Assistance"
    );
    assert_eq!(booking_body["appointment"]["time"], "9:45 am");
    assert_eq!(booking_body["appointment"]["duration_minutes"], 90);
    assert!(booking_body["appointment"].get("notes").is_none());
    assert!(booking_body["message"]
        .as_str()
        .unwrap()
        .contains("appointment request"));

    let linked_client_id: Option<Uuid> =
        sqlx::query_scalar("SELECT client_id FROM client_accounts WHERE id = $1")
            .bind(account_id)
            .fetch_one(&test.pool)
            .await
            .unwrap();
    let linked_client_id = linked_client_id.expect("booking should link a client record");
    let row: (Uuid, String, String, String) = sqlx::query_as(
        "SELECT client_id, status, source, notes FROM appointments WHERE id = $1",
    )
    .bind(appointment_id.parse::<Uuid>().unwrap())
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(row.0, linked_client_id);
    assert_eq!(row.1, "pending");
    assert_eq!(row.2, "portal");
    assert_eq!(row.3, "Please allow extra time for morning support.");

    let client_name: (String, String) =
        sqlx::query_as("SELECT first_name, last_name FROM clients WHERE id = $1")
            .bind(linked_client_id)
            .fetch_one(&test.pool)
            .await
            .unwrap();
    assert_eq!(client_name, ("Taylor".to_string(), "Nguyen".to_string()));

    let client_email: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM email_outbox WHERE template_key = 'appointment_request_received' AND related_id = $1 AND to_email = $2",
    )
    .bind(appointment_id.parse::<Uuid>().unwrap())
    .bind(email)
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(client_email, 1);
    let staff_email: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM email_outbox WHERE template_key = 'staff_new_appointment' AND related_id = $1",
    )
    .bind(appointment_id.parse::<Uuid>().unwrap())
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(staff_email, 1);
    let notification_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM notifications WHERE related_type = 'appointment' AND related_id = $1",
    )
    .bind(appointment_id.parse::<Uuid>().unwrap())
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(notification_count, 1);

    // The new booking appears on the dashboard and in admin appointments.
    let (status, dash_after, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/portal/dashboard",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert!(dash_after["contact"]["client_linked"] == true);
    assert!(dash_after["upcoming"]
        .as_array()
        .unwrap()
        .iter()
        .any(|visit| visit["id"] == appointment_id && visit["status"] == "pending"));
    assert!(!dash_after.to_string().contains("Private clinical note"));
    assert!(!dash_after.to_string().contains("extra time"));

    let (admin_cookie, _) = login(&test.app).await;
    let week_from = week_start(booking_date).format("%Y-%m-%d").to_string();
    let (status, admin_body, _) = send(
        &test.app,
        Method::GET,
        &format!("/api/v1/admin/appointments?from={week_from}"),
        Some(&admin_cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK, "admin list failed: {admin_body}");
    let admin_visit = admin_body["appointments"]
        .as_array()
        .unwrap()
        .iter()
        .find(|entry| entry["id"] == appointment_id)
        .expect("portal booking should appear in admin list");
    assert_eq!(admin_visit["source"], "portal");

    let audit_events: Vec<String> = sqlx::query_scalar(
        "SELECT event_type FROM client_audit_events WHERE client_account_id = $1 ORDER BY created_at ASC",
    )
    .bind(account_id)
    .fetch_all(&test.pool)
    .await
    .unwrap();
    for expected in ["signup", "email_verified", "login", "account_linked", "appointment_requested"] {
        assert!(
            audit_events.iter().any(|event| event == expected),
            "missing audit event {expected}: {audit_events:?}"
        );
    }
}

#[tokio::test]
async fn admins_can_deactivate_and_delete_pending_and_accepted_team_members() {
    let _guard = DB_LOCK.lock().await;
    let test = setup().await;
    let (cookie, _) = login(&test.app).await;

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/admin/carers",
        Some(&cookie),
        Some(json!({
            "name": "Pending Invite",
            "role": "Support Worker",
            "email": "pending.invite@example.com"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "create pending carer failed: {body}");
    let pending_id = body["carer"]["id"].as_str().unwrap().to_string();
    let invite_token = team_invitation_token(&test.pool, "pending.invite@example.com").await;

    let (status, body, _) = send(
        &test.app,
        Method::PATCH,
        &format!("/api/v1/admin/carers/{pending_id}"),
        Some(&cookie),
        Some(json!({ "is_active": false })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "deactivate pending failed: {body}");
    assert_eq!(body["carer"]["is_active"], false);
    assert_eq!(body["carer"]["invitation_status"], "deactivated");

    let token_used: Option<chrono::DateTime<Utc>> = sqlx::query_scalar(
        "SELECT used_at FROM team_action_tokens WHERE carer_id = $1 AND purpose = 'invitation'",
    )
    .bind(pending_id.parse::<Uuid>().unwrap())
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert!(token_used.is_some(), "pending deactivation must revoke invite tokens");

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/team/auth/accept",
        None,
        Some(json!({
            "token": invite_token,
            "password": "TeamMember!2026"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(body["error"]["message"]
        .as_str()
        .unwrap()
        .contains("invalid or has expired"));

    let (status, _, _) = send(
        &test.app,
        Method::POST,
        &format!("/api/v1/admin/carers/{pending_id}/invite"),
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::CONFLICT);

    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/admin/carers",
        Some(&cookie),
        Some(json!({
            "name": "Accepted Member",
            "role": "Support Worker",
            "email": "accepted.member@example.com"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "create accepted carer failed: {body}");
    let accepted_id = body["carer"]["id"].as_str().unwrap().to_string();
    let accepted_token = team_invitation_token(&test.pool, "accepted.member@example.com").await;
    let (status, body, _) = send(
        &test.app,
        Method::POST,
        "/api/v1/team/auth/accept",
        None,
        Some(json!({
            "token": accepted_token,
            "password": "TeamMember!2026"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "accept invitation failed: {body}");
    let (status, body, set_cookie) = send(
        &test.app,
        Method::POST,
        "/api/v1/team/auth/login",
        None,
        Some(json!({
            "email": "accepted.member@example.com",
            "password": "TeamMember!2026"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "team login failed: {body}");
    let team_cookie = cookie_pair(&set_cookie.expect("team login should set cookie"));

    let (status, body, _) = send(
        &test.app,
        Method::PATCH,
        &format!("/api/v1/admin/carers/{accepted_id}"),
        Some(&cookie),
        Some(json!({ "is_active": false })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "deactivate accepted failed: {body}");
    assert_eq!(body["carer"]["is_active"], false);
    assert_eq!(body["carer"]["invitation_status"], "accepted");

    let (status, _, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/team/auth/me",
        Some(&team_cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);

    let (status, body, _) = send(
        &test.app,
        Method::PATCH,
        &format!("/api/v1/admin/carers/{accepted_id}"),
        Some(&cookie),
        Some(json!({ "is_active": true })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "reactivate accepted failed: {body}");
    assert_eq!(body["carer"]["is_active"], true);

    let (status, body, _) = send(
        &test.app,
        Method::DELETE,
        &format!("/api/v1/admin/carers/{pending_id}"),
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK, "delete pending carer failed: {body}");
    assert_eq!(body["deleted"], true);
    assert_eq!(body["unassigned_clients"], 0);
    assert_eq!(body["unassigned_appointments"], 0);

    let deleted_row: Option<Uuid> =
        sqlx::query_scalar("SELECT id FROM carers WHERE id = $1")
            .bind(pending_id.parse::<Uuid>().unwrap())
            .fetch_optional(&test.pool)
            .await
            .unwrap();
    assert!(deleted_row.is_none());

    let (status, body, _) = send(
        &test.app,
        Method::DELETE,
        &format!("/api/v1/admin/carers/{}", test.fixture.carer_id),
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK, "delete assigned carer failed: {body}");
    assert_eq!(body["deleted"], true);
    assert_eq!(body["unassigned_clients"], 1);
    assert_eq!(body["unassigned_appointments"], 3);

    let client_carer: Option<Uuid> =
        sqlx::query_scalar("SELECT carer_id FROM clients WHERE id = $1")
            .bind(test.fixture.client_id)
            .fetch_one(&test.pool)
            .await
            .unwrap();
    assert!(client_carer.is_none());

    let assigned_visits: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM appointments WHERE carer_id = $1")
            .bind(test.fixture.carer_id)
            .fetch_one(&test.pool)
            .await
            .unwrap();
    assert_eq!(assigned_visits, 0);

    let (status, body, _) = send(
        &test.app,
        Method::GET,
        "/api/v1/admin/clients",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["clients"][0]["carer"], "Unassigned");

    let delete_audit_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM team_audit_events WHERE event_type = 'team_member_deleted'",
    )
    .fetch_one(&test.pool)
    .await
    .unwrap();
    assert_eq!(delete_audit_count, 2);

    let (status, _, _) = send(
        &test.app,
        Method::DELETE,
        &format!("/api/v1/admin/carers/{pending_id}"),
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::NOT_FOUND);

    let (status, _, _) = send(
        &test.app,
        Method::DELETE,
        "/api/v1/admin/carers/not-a-uuid",
        Some(&cookie),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::NOT_FOUND);

    let (status, _, _) = send(
        &test.app,
        Method::DELETE,
        &format!("/api/v1/admin/carers/{accepted_id}"),
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
}
