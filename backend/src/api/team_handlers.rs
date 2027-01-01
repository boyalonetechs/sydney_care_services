use crate::api::avatar_support::avatar_image_response;
use crate::api::dto::*;
use crate::api::extractors::{cookie_value, ApiJson, AuthTeam};
use crate::application::avatars;
use crate::application::team;
use crate::config::Config;
use crate::error::AppError;
use crate::state::AppState;
use axum::body::Bytes;
use axum::extract::{Path, State};
use axum::http::{header, HeaderMap, HeaderValue};
use axum::response::{IntoResponse, Response};
use axum::Json;
use chrono::Utc;
use std::time::Duration;
use uuid::Uuid;

fn team_cookie(config: &Config, token: &str, max_age_seconds: i64) -> String {
    let secure = if config.cookie_secure { "; Secure" } else { "" };
    format!(
        "{}={}; Path=/; HttpOnly; SameSite=Lax; Max-Age={}{}",
        config.team_session_cookie_name, token, max_age_seconds, secure
    )
}

fn clear_team_cookie(config: &Config) -> String {
    let secure = if config.cookie_secure { "; Secure" } else { "" };
    format!(
        "{}={}; Path=/; HttpOnly; SameSite=Lax; Max-Age=0{}",
        config.team_session_cookie_name, "", secure
    )
}

fn with_set_cookie(mut response: Response, cookie: &str) -> Result<Response, AppError> {
    let value = HeaderValue::from_str(cookie)
        .map_err(|err| AppError::Internal(anyhow::anyhow!("invalid cookie header: {err}")))?;
    response.headers_mut().insert(header::SET_COOKIE, value);
    Ok(response)
}

fn enforce_team_rate_limit(
    state: &AppState,
    headers: &HeaderMap,
    action: &str,
    discriminator: &str,
    limit: usize,
    window: Duration,
) -> Result<(), AppError> {
    let ip = headers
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
        .unwrap_or_else(|| "local".to_string());
    let key = format!("team:{action}:{ip}:{discriminator}");
    if !state.rate_limiter.check(&key, limit, window) {
        return Err(AppError::rate_limited(
            "Too many attempts. Please wait a moment and try again.",
        ));
    }
    Ok(())
}

pub async fn accept_invitation(
    State(state): State<AppState>,
    headers: HeaderMap,
    ApiJson(payload): ApiJson<TeamAcceptInvitationRequest>,
) -> Result<Json<TeamAcceptResponse>, AppError> {
    enforce_team_rate_limit(
        &state,
        &headers,
        "accept",
        "",
        20,
        Duration::from_secs(900),
    )?;
    let member = team::accept_invitation(&state.pool, &payload.token, &payload.password).await?;
    Ok(Json(TeamAcceptResponse {
        user: member.into(),
        message: "Your invitation has been accepted. Sign in with your email and password to open your team dashboard.".to_string(),
    }))
}

pub async fn login(
    State(state): State<AppState>,
    headers: HeaderMap,
    ApiJson(payload): ApiJson<TeamLoginRequest>,
) -> Result<Response, AppError> {
    let normalized_email = payload.email.trim().to_lowercase();
    enforce_team_rate_limit(
        &state,
        &headers,
        "login",
        &normalized_email,
        10,
        Duration::from_secs(900),
    )?;
    let result = team::login(
        &state.pool,
        &state.config,
        &payload.email,
        &payload.password,
    )
    .await?;
    let max_age = state.config.team_session_ttl_hours * 3600;
    let cookie = team_cookie(&state.config, &result.token, max_age);
    let response = Json(TeamAuthResponse {
        user: result.member.into(),
    })
    .into_response();
    with_set_cookie(response, &cookie)
}

pub async fn me(AuthTeam(member): AuthTeam) -> Json<TeamAuthResponse> {
    Json(TeamAuthResponse {
        user: member.into(),
    })
}

pub async fn get_avatar(
    State(state): State<AppState>,
    AuthTeam(member): AuthTeam,
) -> Result<Response, AppError> {
    let bytes = avatars::team_avatar(&state.pool, member.id).await?;
    avatar_image_response(bytes)
}

pub async fn upload_avatar(
    State(state): State<AppState>,
    AuthTeam(member): AuthTeam,
    body: Bytes,
) -> Result<Json<TeamAuthResponse>, AppError> {
    avatars::update_team_avatar(&state.pool, &member, &body).await?;
    let updated = team::TeamMember {
        has_avatar: true,
        ..member
    };
    Ok(Json(TeamAuthResponse {
        user: updated.into(),
    }))
}

pub async fn delete_avatar(
    State(state): State<AppState>,
    AuthTeam(member): AuthTeam,
) -> Result<Json<TeamAuthResponse>, AppError> {
    avatars::clear_team_avatar(&state.pool, &member).await?;
    let updated = team::TeamMember {
        has_avatar: false,
        ..member
    };
    Ok(Json(TeamAuthResponse {
        user: updated.into(),
    }))
}

pub async fn logout(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<Response, AppError> {
    if let Some(token) = cookie_value(&headers, &state.config.team_session_cookie_name) {
        if let Err(err) = team::logout(&state.pool, &token).await {
            tracing::warn!(error = ?err, "team logout session revoke failed");
        }
    }
    let cookie = clear_team_cookie(&state.config);
    let response = Json(OkResponse { ok: true }).into_response();
    with_set_cookie(response, &cookie)
}

pub async fn dashboard(
    State(state): State<AppState>,
    AuthTeam(member): AuthTeam,
) -> Result<Json<TeamDashboardResponse>, AppError> {
    let data = team::get_dashboard(&state.pool, member.id).await?;
    let tz = state.config.app_timezone;
    let now = Utc::now();
    Ok(Json(TeamDashboardResponse {
        pending: data
            .pending
            .into_iter()
            .map(|record| team_appointment_dto(record, tz, now))
            .collect(),
        upcoming: data
            .upcoming
            .into_iter()
            .map(|record| team_appointment_dto(record, tz, now))
            .collect(),
        past: data
            .past
            .into_iter()
            .map(|record| team_appointment_dto(record, tz, now))
            .collect(),
    }))
}

pub async fn accept_appointment(
    State(state): State<AppState>,
    AuthTeam(member): AuthTeam,
    Path(identifier): Path<String>,
) -> Result<Json<TeamAppointmentResponse>, AppError> {
    let appointment_id =
        Uuid::parse_str(identifier.trim()).map_err(|_| AppError::not_found("Appointment not found."))?;
    let (appointment, email_queued) =
        team::accept_appointment(&state.pool, &state.config, &member, appointment_id).await?;
    let tz = state.config.app_timezone;
    let now = Utc::now();
    Ok(Json(TeamAppointmentResponse {
        appointment: team_appointment_dto(appointment, tz, now),
        email_queued,
    }))
}

pub async fn reject_appointment(
    State(state): State<AppState>,
    AuthTeam(member): AuthTeam,
    Path(identifier): Path<String>,
    ApiJson(payload): ApiJson<TeamRejectAppointmentRequest>,
) -> Result<Json<TeamAppointmentResponse>, AppError> {
    let appointment_id =
        Uuid::parse_str(identifier.trim()).map_err(|_| AppError::not_found("Appointment not found."))?;
    let (appointment, email_queued) = team::reject_appointment(
        &state.pool,
        &state.config,
        &member,
        appointment_id,
        &payload.reason,
    )
    .await?;
    let tz = state.config.app_timezone;
    let now = Utc::now();
    Ok(Json(TeamAppointmentResponse {
        appointment: team_appointment_dto(appointment, tz, now),
        email_queued,
    }))
}
