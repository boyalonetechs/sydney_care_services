use crate::api::dto::*;
use crate::api::avatar_support::avatar_image_response;
use crate::api::extractors::{cookie_value, ApiJson, AuthStaff};
use crate::application::appointments;
use crate::application::auth;
use crate::application::avatars;
use crate::application::carers;
use crate::application::catalog;
use crate::application::clients;
use crate::application::content;
use crate::application::dashboard;
use crate::application::messages;
use crate::application::notifications;
use crate::application::public;
use crate::application::referrals::{self, CreateReferralInput, ReferralSource};
use crate::config::Config;
use crate::domain::{is_valid_email, week_start, AppointmentStatus, ClientStatus, ReferralStatus};
use crate::error::AppError;
use crate::state::AppState;
use axum::body::Bytes;
use axum::extract::{Path, Query, State};
use axum::http::{header, HeaderMap, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use chrono::{NaiveDate, Utc};
use serde_json::json;
use std::collections::BTreeMap;
use std::time::Duration;
use uuid::Uuid;

// ---------- Helpers ----------

fn session_cookie(config: &Config, token: &str, max_age_seconds: i64) -> String {
    let secure = if config.cookie_secure { "; Secure" } else { "" };
    format!(
        "{}={}; Path=/; HttpOnly; SameSite=Lax; Max-Age={}{}",
        config.session_cookie_name, token, max_age_seconds, secure
    )
}

fn clear_cookie(config: &Config) -> String {
    let secure = if config.cookie_secure { "; Secure" } else { "" };
    format!(
        "{}={}; Path=/; HttpOnly; SameSite=Lax; Max-Age=0{}",
        config.session_cookie_name, "", secure
    )
}

fn with_set_cookie(mut response: Response, cookie: &str) -> Result<Response, AppError> {
    let value = HeaderValue::from_str(cookie)
        .map_err(|err| AppError::Internal(anyhow::anyhow!("invalid cookie header: {err}")))?;
    response.headers_mut().insert(header::SET_COOKIE, value);
    Ok(response)
}

fn enforce_public_rate_limit(state: &AppState, headers: &HeaderMap) -> Result<(), AppError> {
    let key = headers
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

    if !state
        .rate_limiter
        .check(&format!("public:{key}"), 30, Duration::from_secs(60))
    {
        return Err(AppError::rate_limited(
            "Too many submissions. Please wait a moment and try again.",
        ));
    }
    Ok(())
}

fn parse_optional_date(value: Option<&str>, field: &str) -> Result<Option<NaiveDate>, AppError> {
    match value.map(str::trim).filter(|value| !value.is_empty()) {
        None => Ok(None),
        Some(text) => NaiveDate::parse_from_str(text, "%Y-%m-%d")
            .map(Some)
            .map_err(|_| {
                AppError::validation_fields(BTreeMap::from([(
                    field.to_string(),
                    "Use YYYY-MM-DD format.".to_string(),
                )]))
            }),
    }
}

// ---------- Health ----------

pub async fn health() -> Json<serde_json::Value> {
    Json(json!({ "status": "ok" }))
}

pub async fn ready(State(state): State<AppState>) -> Result<Json<serde_json::Value>, AppError> {
    sqlx::query_scalar::<_, i32>("SELECT 1")
        .fetch_one(&state.pool)
        .await?;
    Ok(Json(json!({ "status": "ready" })))
}

// ---------- Public reads ----------

pub async fn list_public_services(
    State(state): State<AppState>,
) -> Result<Json<ServicesResponse>, AppError> {
    let services = catalog::list_services(&state.pool).await?;
    Ok(Json(ServicesResponse {
        services: services.into_iter().map(service_dto).collect(),
    }))
}

pub async fn get_public_service(
    State(state): State<AppState>,
    Path(slug): Path<String>,
) -> Result<Json<ServiceResponse>, AppError> {
    let service = catalog::get_service_by_slug(&state.pool, &slug).await?;
    Ok(Json(ServiceResponse {
        service: service_dto(service),
    }))
}

pub async fn list_public_posts(
    State(state): State<AppState>,
) -> Result<Json<PostsResponse>, AppError> {
    let posts = catalog::list_published_posts(&state.pool).await?;
    Ok(Json(PostsResponse {
        posts: posts.into_iter().map(post_dto).collect(),
    }))
}

pub async fn get_public_post(
    State(state): State<AppState>,
    Path(slug): Path<String>,
) -> Result<Json<PostResponse>, AppError> {
    let post = catalog::get_published_post(&state.pool, &slug).await?;
    Ok(Json(PostResponse {
        post: post_dto(post),
    }))
}

// ---------- Public writes ----------

pub async fn submit_public_referral(
    State(state): State<AppState>,
    headers: HeaderMap,
    ApiJson(payload): ApiJson<PublicReferralRequest>,
) -> Result<(StatusCode, Json<PublicReferralResponse>), AppError> {
    enforce_public_rate_limit(&state, &headers)?;

    let source = match payload
        .source
        .as_deref()
        .map(str::trim)
        .map(str::to_ascii_lowercase)
        .as_deref()
    {
        Some("appointment_request") | Some("appointment") => ReferralSource::AppointmentRequest,
        _ => ReferralSource::PublicReferral,
    };

    let first_name = payload.first_name.trim();
    let last_name = payload.last_name.trim();
    let email = payload.email.trim().to_lowercase();
    let phone = payload.phone.trim();
    let overview = payload
        .overview
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(str::to_string);

    let mut errors = BTreeMap::new();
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
    if last_name.is_empty() {
        errors.insert(
            "last_name".to_string(),
            "Last name is required.".to_string(),
        );
    } else if last_name.chars().count() > 100 {
        errors.insert(
            "last_name".to_string(),
            "Last name must be 100 characters or fewer.".to_string(),
        );
    }
    if email.is_empty() {
        errors.insert("email".to_string(), "Email is required.".to_string());
    } else if !is_valid_email(&email) {
        errors.insert(
            "email".to_string(),
            "Must be a valid email address.".to_string(),
        );
    }
    if phone.is_empty() {
        errors.insert("phone".to_string(), "Phone number is required.".to_string());
    } else if phone.chars().count() > 40 {
        errors.insert(
            "phone".to_string(),
            "Phone number must be 40 characters or fewer.".to_string(),
        );
    }
    if source == ReferralSource::PublicReferral && overview.is_none() {
        errors.insert(
            "overview".to_string(),
            "Referral overview is required.".to_string(),
        );
    }
    if let Some(value) = overview.as_ref() {
        if value.chars().count() > 5000 {
            errors.insert(
                "overview".to_string(),
                "Referral overview must be 5000 characters or fewer.".to_string(),
            );
        }
    }
    if !errors.is_empty() {
        return Err(AppError::validation_fields(errors));
    }

    let client_name = format!("{first_name} {last_name}");
    let result = referrals::create_referral(
        &state.pool,
        &state.config,
        CreateReferralInput {
            client_name,
            phone: phone.to_string(),
            contact_email: Some(email),
            suburb: None,
            service: payload.service,
            referrer: payload.relationship,
            note: overview,
        },
        None,
        source,
    )
    .await?;

    let message = if source == ReferralSource::AppointmentRequest {
        "Thank you — your appointment request has been received. Our team will be in touch shortly."
    } else {
        "Thank you — your referral has been received. Our team will be in touch shortly."
    };

    Ok((
        StatusCode::CREATED,
        Json(PublicReferralResponse {
            id: result.referral.id,
            reference: result.referral.reference,
            status: result.referral.status,
            email_queued: result.email_queued,
            message: message.to_string(),
        }),
    ))
}

pub async fn submit_public_appointment() -> Result<(), AppError> {
    // Appointment booking is only available to signed-in client portal
    // accounts. Keep this endpoint explicit so older clients receive a clear
    // instruction instead of a route error.
    Err(AppError::forbidden(
        "Please create a client portal account or sign in to book an appointment.",
    ))
}

pub async fn submit_public_contact(
    State(state): State<AppState>,
    headers: HeaderMap,
    ApiJson(payload): ApiJson<PublicContactRequest>,
) -> Result<(StatusCode, Json<PublicContactResponse>), AppError> {
    enforce_public_rate_limit(&state, &headers)?;

    let (id, email_queued) = public::submit_contact(
        &state.pool,
        &state.config,
        public::ContactInput {
            first_name: payload.first_name,
            last_name: payload.last_name,
            email: payload.email,
            phone: payload.phone,
            message: payload.message,
        },
    )
    .await?;

    Ok((
        StatusCode::CREATED,
        Json(PublicContactResponse {
            id,
            email_queued,
            message: "Thank you — your message has been received. Our team will be in touch soon."
                .to_string(),
        }),
    ))
}

pub async fn submit_subscribe(
    State(state): State<AppState>,
    headers: HeaderMap,
    ApiJson(payload): ApiJson<SubscribeRequest>,
) -> Result<(StatusCode, Json<PublicContactResponse>), AppError> {
    enforce_public_rate_limit(&state, &headers)?;
    let (id, email_queued) = public::subscribe(&state.pool, &state.config, &payload.email).await?;
    Ok((
        StatusCode::CREATED,
        Json(PublicContactResponse {
            id,
            email_queued,
            message: "You're subscribed. Please check your inbox for confirmation.".to_string(),
        }),
    ))
}

// ---------- Auth ----------

pub async fn login(
    State(state): State<AppState>,
    ApiJson(payload): ApiJson<LoginRequest>,
) -> Result<Response, AppError> {
    let result = auth::login(
        &state.pool,
        &state.config,
        &payload.email,
        &payload.password,
    )
    .await?;
    let max_age = state.config.session_ttl_hours * 3600;
    let cookie = session_cookie(&state.config, &result.token, max_age);
    let response = Json(AuthResponse {
        user: auth_user_dto(result.user),
    })
    .into_response();
    with_set_cookie(response, &cookie)
}

pub async fn logout(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<Response, AppError> {
    if let Some(token) = cookie_value(&headers, &state.config.session_cookie_name) {
        if let Err(err) = auth::logout(&state.pool, &token).await {
            tracing::warn!(error = ?err, "logout session revoke failed");
        }
    }
    let cookie = clear_cookie(&state.config);
    let response = Json(OkResponse { ok: true }).into_response();
    with_set_cookie(response, &cookie)
}

pub async fn me(AuthStaff(user): AuthStaff) -> Json<AuthResponse> {
    Json(AuthResponse {
        user: auth_user_dto(user),
    })
}

pub async fn get_avatar(
    State(state): State<AppState>,
    AuthStaff(user): AuthStaff,
) -> Result<Response, AppError> {
    let bytes = avatars::staff_avatar(&state.pool, user.id).await?;
    avatar_image_response(bytes)
}

pub async fn upload_avatar(
    State(state): State<AppState>,
    AuthStaff(user): AuthStaff,
    body: Bytes,
) -> Result<Json<AuthResponse>, AppError> {
    avatars::update_staff_avatar(&state.pool, user.id, &body).await?;
    let updated = auth::StaffUser {
        has_avatar: true,
        ..user
    };
    Ok(Json(AuthResponse {
        user: auth_user_dto(updated),
    }))
}

pub async fn delete_avatar(
    State(state): State<AppState>,
    AuthStaff(user): AuthStaff,
) -> Result<Json<AuthResponse>, AppError> {
    avatars::clear_staff_avatar(&state.pool, user.id).await?;
    let updated = auth::StaffUser {
        has_avatar: false,
        ..user
    };
    Ok(Json(AuthResponse {
        user: auth_user_dto(updated),
    }))
}

// ---------- Admin: dashboard ----------

pub async fn dashboard(
    State(state): State<AppState>,
    _auth: AuthStaff,
) -> Result<Json<DashboardResponse>, AppError> {
    let data = dashboard::get_dashboard(&state.pool, &state.config).await?;
    Ok(Json(dashboard_dto(data, &state.config)))
}

// ---------- Admin: referrals ----------

pub async fn list_referrals(
    State(state): State<AppState>,
    _auth: AuthStaff,
    Query(query): Query<ReferralListQuery>,
) -> Result<Json<ReferralListResponse>, AppError> {
    let status = match query
        .status
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty() && !value.eq_ignore_ascii_case("all"))
    {
        None => None,
        Some(value) => Some(
            ReferralStatus::parse_lenient(value)
                .ok_or_else(|| AppError::validation("Invalid referral status filter."))?,
        ),
    };

    let rows = referrals::list(&state.pool, status, query.q.as_deref()).await?;
    let counts = referrals::counts(&state.pool).await?;
    let tz = state.config.app_timezone;
    let now = Utc::now();
    Ok(Json(ReferralListResponse {
        referrals: rows
            .into_iter()
            .map(|row| referral_dto(row, tz, now))
            .collect(),
        counts: counts.into(),
    }))
}

pub async fn create_referral(
    State(state): State<AppState>,
    AuthStaff(user): AuthStaff,
    ApiJson(payload): ApiJson<CreateReferralRequest>,
) -> Result<(StatusCode, Json<ReferralResponse>), AppError> {
    let result = referrals::create_referral(
        &state.pool,
        &state.config,
        CreateReferralInput {
            client_name: payload.client_name,
            phone: payload.phone,
            contact_email: payload.contact_email,
            suburb: payload.suburb,
            service: payload.service,
            referrer: payload.referrer,
            note: payload.note,
        },
        Some(user.id),
        ReferralSource::Admin,
    )
    .await?;
    let tz = state.config.app_timezone;
    let now = Utc::now();
    Ok((
        StatusCode::CREATED,
        Json(ReferralResponse {
            referral: referral_dto(result.referral, tz, now),
            email_queued: result.email_queued,
        }),
    ))
}

pub async fn get_referral(
    State(state): State<AppState>,
    _auth: AuthStaff,
    Path(identifier): Path<String>,
) -> Result<Json<ReferralDetailResponse>, AppError> {
    let id = referrals::resolve_id(&state.pool, &identifier).await?;
    let (referral, events, messages) = referrals::detail(&state.pool, id).await?;
    let tz = state.config.app_timezone;
    let now = Utc::now();
    Ok(Json(ReferralDetailResponse {
        referral: referral_dto(referral, tz, now),
        events: events
            .into_iter()
            .map(|event| event_dto(event, tz, now))
            .collect(),
        messages: messages
            .into_iter()
            .map(|message| message_dto(message, tz, now))
            .collect(),
    }))
}

pub async fn update_referral_status(
    State(state): State<AppState>,
    AuthStaff(user): AuthStaff,
    Path(identifier): Path<String>,
    ApiJson(payload): ApiJson<UpdateStatusRequest>,
) -> Result<Json<ReferralResponse>, AppError> {
    let id = referrals::resolve_id(&state.pool, &identifier).await?;
    let target = ReferralStatus::parse_lenient(&payload.status)
        .ok_or_else(|| AppError::validation("Invalid referral status."))?;
    let (referral, email_queued) =
        referrals::advance_status(&state.pool, &state.config, id, target, &user).await?;
    let tz = state.config.app_timezone;
    let now = Utc::now();
    Ok(Json(ReferralResponse {
        referral: referral_dto(referral, tz, now),
        email_queued,
    }))
}

pub async fn create_referral_message(
    State(state): State<AppState>,
    AuthStaff(user): AuthStaff,
    Path(identifier): Path<String>,
    ApiJson(payload): ApiJson<CreateMessageRequest>,
) -> Result<(StatusCode, Json<ReferralMessageResponse>), AppError> {
    let id = referrals::resolve_id(&state.pool, &identifier).await?;
    let (message, email_queued) =
        referrals::send_message(&state.pool, &state.config, id, &payload.body, &user).await?;
    let tz = state.config.app_timezone;
    let now = Utc::now();
    Ok((
        StatusCode::CREATED,
        Json(ReferralMessageResponse {
            message: message_dto(message, tz, now),
            email_queued,
        }),
    ))
}

// ---------- Admin: appointments ----------

pub async fn get_appointment_options(
    State(state): State<AppState>,
    _auth: AuthStaff,
) -> Result<Json<AppointmentOptionsDto>, AppError> {
    let options = appointments::options(&state.pool).await?;
    Ok(Json(appointment_options_dto(options)))
}

pub async fn create_appointment(
    State(state): State<AppState>,
    AuthStaff(user): AuthStaff,
    ApiJson(payload): ApiJson<CreateAppointmentRequest>,
) -> Result<(StatusCode, Json<AppointmentResponse>), AppError> {
    let (appointment, email_queued) = appointments::create(
        &state.pool,
        &state.config,
        appointments::CreateAppointmentInput {
            client_id: payload.client_id,
            carer_id: payload.carer_id,
            service_id: payload.service_id,
            date: payload.date,
            time: payload.time,
            duration_minutes: payload.duration_minutes,
            notes: payload.notes,
            status: payload.status,
        },
        &user,
    )
    .await?;
    let tz = state.config.app_timezone;
    Ok((
        StatusCode::CREATED,
        Json(AppointmentResponse {
            appointment: appointment_dto(appointment, tz),
            email_queued,
        }),
    ))
}

pub async fn list_appointments(
    State(state): State<AppState>,
    _auth: AuthStaff,
    Query(query): Query<AppointmentListQuery>,
) -> Result<Json<AppointmentListResponse>, AppError> {
    let from = parse_optional_date(query.from.as_deref(), "from")?;
    let to = parse_optional_date(query.to.as_deref(), "to")?;
    let status = match query
        .status
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty() && !value.eq_ignore_ascii_case("all"))
    {
        None => None,
        Some(value) => Some(
            AppointmentStatus::parse_lenient(value)
                .ok_or_else(|| AppError::validation("Invalid appointment status filter."))?,
        ),
    };

    let result = appointments::list(&state.pool, &state.config, from, to, status).await?;
    let tz = state.config.app_timezone;
    Ok(Json(AppointmentListResponse {
        appointments: result
            .appointments
            .into_iter()
            .map(|row| appointment_dto(row, tz))
            .collect(),
        days: result.days.into_iter().map(appointment_day_dto).collect(),
        week_label: result.week_label,
    }))
}

pub async fn resolve_appointment_change_request(
    State(state): State<AppState>,
    AuthStaff(user): AuthStaff,
    Path((identifier, request_id)): Path<(String, String)>,
    ApiJson(payload): ApiJson<ResolveChangeRequestRequest>,
) -> Result<Json<AppointmentResponse>, AppError> {
    let appointment_id =
        Uuid::parse_str(&identifier).map_err(|_| AppError::not_found("Appointment not found."))?;
    let request_id = Uuid::parse_str(&request_id)
        .map_err(|_| AppError::not_found("Change request not found."))?;
    let (appointment, email_queued) = appointments::resolve_change_request(
        &state.pool,
        &state.config,
        appointment_id,
        request_id,
        &payload.action,
        &user,
    )
    .await?;
    let tz = state.config.app_timezone;
    Ok(Json(AppointmentResponse {
        appointment: appointment_dto(appointment, tz),
        email_queued,
    }))
}

pub async fn update_appointment_status(
    State(state): State<AppState>,
    AuthStaff(user): AuthStaff,
    Path(identifier): Path<String>,
    ApiJson(payload): ApiJson<UpdateStatusRequest>,
) -> Result<Json<AppointmentResponse>, AppError> {
    let target = AppointmentStatus::parse_lenient(&payload.status)
        .ok_or_else(|| AppError::validation("Invalid appointment status."))?;
    if target != AppointmentStatus::Confirmed {
        return Err(AppError::conflict(
            "Only pending visits can be assigned through this action.",
        ));
    }
    let id =
        Uuid::parse_str(&identifier).map_err(|_| AppError::not_found("Appointment not found."))?;
    let (appointment, email_queued) = appointments::confirm(
        &state.pool,
        &state.config,
        id,
        payload.carer_id,
        &user,
    )
    .await?;
    let tz = state.config.app_timezone;
    Ok(Json(AppointmentResponse {
        appointment: appointment_dto(appointment, tz),
        email_queued,
    }))
}

pub async fn reject_appointment(
    State(state): State<AppState>,
    AuthStaff(user): AuthStaff,
    Path(identifier): Path<String>,
    ApiJson(payload): ApiJson<RejectAppointmentRequest>,
) -> Result<Json<AppointmentResponse>, AppError> {
    let id =
        Uuid::parse_str(&identifier).map_err(|_| AppError::not_found("Appointment not found."))?;
    let (appointment, email_queued) = appointments::reject(
        &state.pool,
        &state.config,
        id,
        &payload.reason,
        &user,
    )
    .await?;
    let tz = state.config.app_timezone;
    Ok(Json(AppointmentResponse {
        appointment: appointment_dto(appointment, tz),
        email_queued,
    }))
}

// ---------- Admin: clients ----------

pub async fn list_clients(
    State(state): State<AppState>,
    _auth: AuthStaff,
    Query(query): Query<ClientListQuery>,
) -> Result<Json<ClientListResponse>, AppError> {
    let status = match query
        .status
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty() && !value.eq_ignore_ascii_case("all"))
    {
        None => None,
        Some(value) => Some(
            ClientStatus::parse_lenient(value)
                .ok_or_else(|| AppError::validation("Invalid client status filter."))?,
        ),
    };
    let result = clients::list(&state.pool, status, query.q.as_deref()).await?;
    let tz = state.config.app_timezone;
    let now = Utc::now();
    Ok(Json(ClientListResponse {
        clients: result
            .clients
            .into_iter()
            .map(|client| client_dto(client, tz, now))
            .collect(),
        counts: result.counts.into(),
    }))
}

// ---------- Admin: messages ----------

pub async fn list_messages(
    State(state): State<AppState>,
    _auth: AuthStaff,
    Query(query): Query<MessageListQuery>,
) -> Result<Json<ContactMessageListResponse>, AppError> {
    let handled = match query
        .handled
        .as_deref()
        .map(str::trim)
        .map(str::to_ascii_lowercase)
        .filter(|value| !value.is_empty() && value != "all")
    {
        None => None,
        Some(value) if value == "handled" || value == "true" => Some(true),
        Some(value) if value == "unhandled" || value == "false" => Some(false),
        Some(_) => return Err(AppError::validation("Invalid handled filter.")),
    };

    let result = messages::list(&state.pool, handled, query.q.as_deref()).await?;
    let tz = state.config.app_timezone;
    let now = Utc::now();
    Ok(Json(ContactMessageListResponse {
        messages: result
            .messages
            .into_iter()
            .map(|message| contact_message_dto(message, tz, now))
            .collect(),
        counts: result.counts.into(),
    }))
}

pub async fn update_message(
    State(state): State<AppState>,
    AuthStaff(user): AuthStaff,
    Path(identifier): Path<String>,
    ApiJson(payload): ApiJson<UpdateMessageRequest>,
) -> Result<Json<ContactMessageResponse>, AppError> {
    let id = Uuid::parse_str(&identifier).map_err(|_| AppError::not_found("Message not found."))?;
    let (message, counts) = messages::set_handled(&state.pool, id, payload.handled, &user).await?;
    let tz = state.config.app_timezone;
    let now = Utc::now();
    Ok(Json(ContactMessageResponse {
        message: contact_message_dto(message, tz, now),
        counts: counts.into(),
    }))
}

// ---------- Admin: services ----------

pub async fn list_admin_services(
    State(state): State<AppState>,
    _auth: AuthStaff,
) -> Result<Json<AdminServicesResponse>, AppError> {
    let tz = state.config.app_timezone;
    let services = catalog::list_services(&state.pool).await?;
    let mut stats = catalog::service_stats(&state.pool, tz).await?;
    let total_services = services.len();
    let monday = week_start(Utc::now().with_timezone(&tz).date_naive());
    let week_label = format!("Week of {}", monday.format("%-d %b"));

    let mut active_clients_total = 0_i64;
    let mut scheduled_visits_total = 0_i64;
    let mut scheduled_minutes_total = 0_i64;

    let services = services
        .into_iter()
        .map(|service| {
            let service_stats = stats.remove(&service.id).unwrap_or_default();
            active_clients_total += service_stats.active_clients;
            scheduled_visits_total += service_stats.scheduled_visits;
            scheduled_minutes_total += service_stats.scheduled_minutes;
            AdminServiceDto {
                service: service_dto(service),
                stats: service_stats.into(),
            }
        })
        .collect();

    Ok(Json(AdminServicesResponse {
        services,
        active_clients_total,
        scheduled_visits_total,
        scheduled_minutes_total,
        total_services,
        week_label,
    }))
}

// ---------- Admin: team (carers & support workers) ----------

pub async fn list_carers(
    State(state): State<AppState>,
    _auth: AuthStaff,
) -> Result<Json<AdminCarersResponse>, AppError> {
    let carers = carers::list(&state.pool).await?;
    Ok(Json(AdminCarersResponse {
        carers: carers.into_iter().map(AdminCarerDto::from).collect(),
    }))
}

pub async fn create_carer(
    State(state): State<AppState>,
    AuthStaff(user): AuthStaff,
    ApiJson(payload): ApiJson<CreateCarerRequest>,
) -> Result<(StatusCode, Json<AdminCarerResponse>), AppError> {
    let (carer, email_queued) = carers::create(
        &state.pool,
        &state.config,
        carers::CarerInput {
            name: payload.name,
            role: payload.role,
            email: payload.email,
        },
        &user,
    )
    .await?;
    Ok((
        StatusCode::CREATED,
        Json(AdminCarerResponse {
            carer: carer.into(),
            email_queued,
        }),
    ))
}

pub async fn resend_carer_invite(
    State(state): State<AppState>,
    AuthStaff(user): AuthStaff,
    Path(identifier): Path<String>,
) -> Result<Json<AdminCarerResponse>, AppError> {
    let id = Uuid::parse_str(identifier.trim())
        .map_err(|_| AppError::not_found("Team member not found."))?;
    let (carer, email_queued) =
        carers::resend_invitation(&state.pool, &state.config, id, &user).await?;
    Ok(Json(AdminCarerResponse {
        carer: carer.into(),
        email_queued,
    }))
}

pub async fn update_carer(
    State(state): State<AppState>,
    AuthStaff(user): AuthStaff,
    Path(identifier): Path<String>,
    ApiJson(payload): ApiJson<UpdateCarerRequest>,
) -> Result<Json<AdminCarerResponse>, AppError> {
    let id = Uuid::parse_str(identifier.trim())
        .map_err(|_| AppError::not_found("Team member not found."))?;
    let carer = carers::update(
        &state.pool,
        id,
        carers::UpdateCarerInput {
            name: payload.name,
            role: payload.role,
            is_active: payload.is_active,
        },
        &user,
    )
    .await?;
    Ok(Json(AdminCarerResponse {
        carer: carer.into(),
        email_queued: false,
    }))
}

pub async fn delete_carer(
    State(state): State<AppState>,
    AuthStaff(user): AuthStaff,
    Path(identifier): Path<String>,
) -> Result<Json<DeleteCarerResponse>, AppError> {
    let id = Uuid::parse_str(identifier.trim())
        .map_err(|_| AppError::not_found("Team member not found."))?;
    let result = carers::delete(&state.pool, id, &user).await?;
    Ok(Json(DeleteCarerResponse {
        deleted: true,
        id: result.id,
        unassigned_clients: result.unassigned_clients,
        unassigned_appointments: result.unassigned_appointments,
    }))
}

// ---------- Admin: content ----------

pub async fn get_content(
    State(state): State<AppState>,
    _auth: AuthStaff,
) -> Result<Json<ContentResponse>, AppError> {
    let published = catalog::list_published_posts(&state.pool).await?;
    let drafts = catalog::list_pipeline_posts(&state.pool).await?;
    let metrics = content::metrics(&published, drafts.len());
    Ok(Json(ContentResponse {
        published: published.into_iter().map(post_dto).collect(),
        drafts: drafts.into_iter().map(draft_dto).collect(),
        metrics: metrics.into(),
    }))
}

// ---------- Admin: notifications ----------

pub async fn list_notifications(
    State(state): State<AppState>,
    AuthStaff(user): AuthStaff,
) -> Result<Json<NotificationsResponse>, AppError> {
    let result = notifications::list(&state.pool, user.id).await?;
    let now = Utc::now();
    Ok(Json(NotificationsResponse {
        notifications: result
            .notifications
            .into_iter()
            .map(|record| notification_dto(record, now))
            .collect(),
        unread_count: result.unread_count,
    }))
}

pub async fn mark_all_notifications_read(
    State(state): State<AppState>,
    AuthStaff(user): AuthStaff,
) -> Result<Json<OkResponse>, AppError> {
    notifications::mark_all_read(&state.pool, user.id).await?;
    Ok(Json(OkResponse { ok: true }))
}

pub async fn mark_notification_read(
    State(state): State<AppState>,
    AuthStaff(user): AuthStaff,
    Path(identifier): Path<String>,
) -> Result<Json<OkResponse>, AppError> {
    let id =
        Uuid::parse_str(&identifier).map_err(|_| AppError::not_found("Notification not found."))?;
    notifications::mark_read(&state.pool, user.id, id).await?;
    Ok(Json(OkResponse { ok: true }))
}
