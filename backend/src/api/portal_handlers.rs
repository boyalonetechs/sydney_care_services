use crate::api::avatar_support::avatar_image_response;
use crate::api::dto::*;
use crate::api::extractors::{cookie_value, ApiJson, AuthClient};
use crate::application::avatars;
use crate::application::portal;
use crate::config::Config;
use crate::error::AppError;
use crate::state::AppState;
use axum::body::Bytes;
use axum::extract::{Path, State};
use axum::http::{header, HeaderMap, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use chrono::Utc;
use std::time::Duration;
use uuid::Uuid;

fn portal_cookie(config: &Config, token: &str, max_age_seconds: i64) -> String {
    let secure = if config.cookie_secure { "; Secure" } else { "" };
    format!(
        "{}={}; Path=/; HttpOnly; SameSite=Lax; Max-Age={}{}",
        config.client_session_cookie_name, token, max_age_seconds, secure
    )
}

fn clear_portal_cookie(config: &Config) -> String {
    let secure = if config.cookie_secure { "; Secure" } else { "" };
    format!(
        "{}={}; Path=/; HttpOnly; SameSite=Lax; Max-Age=0{}",
        config.client_session_cookie_name, "", secure
    )
}

fn with_set_cookie(mut response: Response, cookie: &str) -> Result<Response, AppError> {
    let value = HeaderValue::from_str(cookie)
        .map_err(|err| AppError::Internal(anyhow::anyhow!("invalid cookie header: {err}")))?;
    response.headers_mut().insert(header::SET_COOKIE, value);
    Ok(response)
}

fn client_ip(headers: &HeaderMap) -> String {
    headers
        .get("x-forwarded-for")
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.split(',').next())
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty())
        .or_else(|| {
            headers
                .get("x-real-ip")
                .and_then(|value| value.to_str().ok())
                .map(|value| value.trim().to_string())
        })
        .unwrap_or_else(|| "local".to_string())
}

fn enforce_portal_rate_limit(
    state: &AppState,
    headers: &HeaderMap,
    action: &str,
    discriminator: &str,
    limit: usize,
    window: Duration,
) -> Result<(), AppError> {
    let ip = client_ip(headers);
    let key = format!("portal:{action}:{ip}:{discriminator}");
    if !state.rate_limiter.check(&key, limit, window) {
        return Err(AppError::rate_limited(
            "Too many attempts. Please wait a moment and try again.",
        ));
    }
    Ok(())
}

pub async fn signup(
    State(state): State<AppState>,
    headers: HeaderMap,
    ApiJson(payload): ApiJson<PortalSignupRequest>,
) -> Result<(StatusCode, Json<PortalMessageResponse>), AppError> {
    enforce_portal_rate_limit(
        &state,
        &headers,
        "signup",
        "",
        10,
        Duration::from_secs(3600),
    )?;
    portal::signup(
        &state.pool,
        &state.config,
        portal::SignupInput {
            first_name: payload.first_name,
            last_name: payload.last_name,
            email: payload.email,
            phone: payload.phone,
            password: payload.password,
        },
    )
    .await?;
    Ok((
        StatusCode::ACCEPTED,
        Json(PortalMessageResponse {
            message: "Please check your inbox. If a client portal account can be created for that email, we've sent a verification link.".to_string(),
        }),
    ))
}

pub async fn login(
    State(state): State<AppState>,
    headers: HeaderMap,
    ApiJson(payload): ApiJson<PortalLoginRequest>,
) -> Result<Response, AppError> {
    let normalized_email = payload.email.trim().to_lowercase();
    enforce_portal_rate_limit(
        &state,
        &headers,
        "login",
        &normalized_email,
        10,
        Duration::from_secs(900),
    )?;
    let result = match portal::login(
        &state.pool,
        &state.config,
        &payload.email,
        &payload.password,
    )
    .await
    {
        Ok(result) => result,
        Err(err) => {
            if matches!(err, AppError::Unauthorized(_)) {
                portal::record_failed_login(&state.pool, &payload.email).await;
            }
            return Err(err);
        }
    };
    let max_age = state.config.client_session_ttl_hours * 3600;
    let cookie = portal_cookie(&state.config, &result.token, max_age);
    let response = Json(PortalAuthResponse {
        user: portal_user_dto(&result.account),
    })
    .into_response();
    with_set_cookie(response, &cookie)
}

pub async fn logout(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<Response, AppError> {
    if let Some(token) = cookie_value(&headers, &state.config.client_session_cookie_name) {
        if let Err(err) = portal::logout(&state.pool, &token).await {
            tracing::warn!(error = ?err, "portal logout session revoke failed");
        }
    }
    let cookie = clear_portal_cookie(&state.config);
    let response = Json(OkResponse { ok: true }).into_response();
    with_set_cookie(response, &cookie)
}

pub async fn me(AuthClient(account): AuthClient) -> Json<PortalAuthResponse> {
    Json(PortalAuthResponse {
        user: portal_user_dto(&account),
    })
}

pub async fn get_avatar(
    State(state): State<AppState>,
    AuthClient(account): AuthClient,
) -> Result<Response, AppError> {
    let bytes = avatars::client_avatar(&state.pool, account.id).await?;
    avatar_image_response(bytes)
}

pub async fn upload_avatar(
    State(state): State<AppState>,
    AuthClient(account): AuthClient,
    body: Bytes,
) -> Result<Json<PortalAuthResponse>, AppError> {
    avatars::update_client_avatar(&state.pool, &account, &body).await?;
    let updated = portal::ClientAccount {
        has_avatar: true,
        ..account
    };
    Ok(Json(PortalAuthResponse {
        user: portal_user_dto(&updated),
    }))
}

pub async fn delete_avatar(
    State(state): State<AppState>,
    AuthClient(account): AuthClient,
) -> Result<Json<PortalAuthResponse>, AppError> {
    avatars::clear_client_avatar(&state.pool, &account).await?;
    let updated = portal::ClientAccount {
        has_avatar: false,
        ..account
    };
    Ok(Json(PortalAuthResponse {
        user: portal_user_dto(&updated),
    }))
}

pub async fn verify_email(
    State(state): State<AppState>,
    headers: HeaderMap,
    ApiJson(payload): ApiJson<PortalTokenRequest>,
) -> Result<Json<PortalMessageResponse>, AppError> {
    enforce_portal_rate_limit(&state, &headers, "verify", "", 20, Duration::from_secs(900))?;
    portal::verify_email(&state.pool, &state.config, &payload.token).await?;
    Ok(Json(PortalMessageResponse {
        message: "Your email address is verified. You can sign in to your client portal now."
            .to_string(),
    }))
}

pub async fn resend_verification(
    State(state): State<AppState>,
    headers: HeaderMap,
    ApiJson(payload): ApiJson<PortalEmailRequest>,
) -> Result<Json<PortalMessageResponse>, AppError> {
    let normalized_email = payload.email.trim().to_lowercase();
    enforce_portal_rate_limit(
        &state,
        &headers,
        "resend",
        &normalized_email,
        5,
        Duration::from_secs(3600),
    )?;
    portal::resend_verification(&state.pool, &state.config, &payload.email).await?;
    Ok(Json(PortalMessageResponse {
        message:
            "If that email is registered and not yet verified, we've sent a new verification link."
                .to_string(),
    }))
}

pub async fn forgot_password(
    State(state): State<AppState>,
    headers: HeaderMap,
    ApiJson(payload): ApiJson<PortalEmailRequest>,
) -> Result<Json<PortalMessageResponse>, AppError> {
    let normalized_email = payload.email.trim().to_lowercase();
    enforce_portal_rate_limit(
        &state,
        &headers,
        "forgot",
        &normalized_email,
        5,
        Duration::from_secs(900),
    )?;
    portal::request_password_reset(&state.pool, &state.config, &payload.email).await?;
    Ok(Json(PortalMessageResponse {
        message: "If an account exists for that email, we've sent password reset instructions."
            .to_string(),
    }))
}

pub async fn reset_password(
    State(state): State<AppState>,
    headers: HeaderMap,
    ApiJson(payload): ApiJson<PortalResetPasswordRequest>,
) -> Result<Json<PortalMessageResponse>, AppError> {
    enforce_portal_rate_limit(&state, &headers, "reset", "", 10, Duration::from_secs(900))?;
    portal::reset_password(&state.pool, &payload.token, &payload.password).await?;
    Ok(Json(PortalMessageResponse {
        message: "Your password has been reset. You can now sign in.".to_string(),
    }))
}

pub async fn dashboard(
    State(state): State<AppState>,
    AuthClient(account): AuthClient,
) -> Result<Json<PortalDashboardResponse>, AppError> {
    let data = portal::get_dashboard(&state.pool, &account).await?;
    let tz = state.config.app_timezone;
    let now = Utc::now();
    Ok(Json(PortalDashboardResponse {
        contact: portal_contact_dto(data.contact, tz),
        upcoming: data
            .upcoming
            .into_iter()
            .map(|record| portal_appointment_dto(record, tz, now))
            .collect(),
        past: data
            .past
            .into_iter()
            .map(|record| portal_appointment_dto(record, tz, now))
            .collect(),
        services: data
            .services
            .into_iter()
            .map(|service| PortalServiceDto {
                slug: service.slug,
                title: service.title,
            })
            .collect(),
    }))
}

pub async fn create_appointment(
    State(state): State<AppState>,
    headers: HeaderMap,
    AuthClient(account): AuthClient,
    ApiJson(payload): ApiJson<PortalBookingRequest>,
) -> Result<(StatusCode, Json<PortalBookingResponse>), AppError> {
    enforce_portal_rate_limit(
        &state,
        &headers,
        "book",
        &account.id.to_string(),
        12,
        Duration::from_secs(3600),
    )?;
    let created = portal::create_appointment(
        &state.pool,
        &state.config,
        &account,
        portal::NewBookingInput {
            service: payload.service,
            date: payload.date,
            time: payload.time,
            duration_minutes: payload.duration_minutes,
            notes: payload.notes,
        },
    )
    .await?;
    let tz = state.config.app_timezone;
    let now = Utc::now();
    Ok((
        StatusCode::CREATED,
        Json(PortalBookingResponse {
            appointment: portal_appointment_dto(created.appointment, tz, now),
            message: "Your appointment request has been sent. Our care team will confirm your visit shortly.".to_string(),
        }),
    ))
}

pub async fn update_contact(
    State(state): State<AppState>,
    AuthClient(account): AuthClient,
    ApiJson(payload): ApiJson<PortalUpdateContactRequest>,
) -> Result<Json<PortalContactResponse>, AppError> {
    let contact =
        portal::update_contact(&state.pool, &account, &payload.phone, &payload.suburb).await?;
    Ok(Json(PortalContactResponse {
        contact: portal_contact_dto(contact, state.config.app_timezone),
        message: "Your contact details have been updated.".to_string(),
    }))
}

pub async fn create_change_request(
    State(state): State<AppState>,
    headers: HeaderMap,
    AuthClient(account): AuthClient,
    Path(identifier): Path<String>,
    ApiJson(payload): ApiJson<PortalChangeRequestCreate>,
) -> Result<(StatusCode, Json<PortalChangeRequestResponse>), AppError> {
    enforce_portal_rate_limit(
        &state,
        &headers,
        "change-request",
        &account.id.to_string(),
        20,
        Duration::from_secs(3600),
    )?;
    let appointment_id =
        Uuid::parse_str(&identifier).map_err(|_| AppError::not_found("Appointment not found."))?;
    let created = portal::create_change_request(
        &state.pool,
        &state.config,
        &account,
        portal::NewChangeRequestInput {
            appointment_id,
            kind: payload.kind,
            preferred_date: payload.preferred_date,
            preferred_time: payload.preferred_time,
            note: payload.note,
        },
    )
    .await?;
    let tz = state.config.app_timezone;
    let now = Utc::now();
    let message = if created.request.kind == "reschedule" {
        "Your reschedule request has been sent to our care team. We'll be in touch to confirm."
    } else {
        "Your cancellation request has been sent to our care team. We'll be in touch to confirm."
    };
    Ok((
        StatusCode::CREATED,
        Json(PortalChangeRequestResponse {
            request: portal_change_request_dto(&created.request, tz, now),
            message: message.to_string(),
        }),
    ))
}
