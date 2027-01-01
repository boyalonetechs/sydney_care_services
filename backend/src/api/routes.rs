use crate::api::{handlers, portal_handlers, team_handlers};
use crate::application::avatars;
use crate::error::AppError;
use crate::state::AppState;
use axum::extract::DefaultBodyLimit;
use axum::http::{header, HeaderValue, Method};
use axum::routing::{get, patch, post};
use axum::Router;
use tower_http::cors::{AllowOrigin, CorsLayer};
use tower_http::trace::TraceLayer;

async fn not_found() -> AppError {
    AppError::not_found("Route not found.")
}

pub fn build_app(state: AppState) -> Router {
    let api = Router::new()
        // Public catalog
        .route("/public/services", get(handlers::list_public_services))
        .route("/public/services/{slug}", get(handlers::get_public_service))
        .route("/public/posts", get(handlers::list_public_posts))
        .route("/public/posts/{slug}", get(handlers::get_public_post))
        // Public forms
        .route("/public/referrals", post(handlers::submit_public_referral))
        .route(
            "/public/appointments",
            post(handlers::submit_public_appointment),
        )
        .route("/public/contact", post(handlers::submit_public_contact))
        .route("/public/subscribe", post(handlers::submit_subscribe))
        // Client portal (separate account and session cookie from staff auth)
        .route("/portal/auth/signup", post(portal_handlers::signup))
        .route("/portal/auth/login", post(portal_handlers::login))
        .route("/portal/auth/logout", post(portal_handlers::logout))
        .route("/portal/auth/me", get(portal_handlers::me))
        .route(
            "/portal/auth/avatar",
            get(portal_handlers::get_avatar)
                .post(portal_handlers::upload_avatar)
                .delete(portal_handlers::delete_avatar)
                .layer(DefaultBodyLimit::max(
                    avatars::MAX_AVATAR_BYTES + 64 * 1024,
                )),
        )
        .route(
            "/portal/auth/verify-email",
            post(portal_handlers::verify_email),
        )
        .route(
            "/portal/auth/resend-verification",
            post(portal_handlers::resend_verification),
        )
        .route(
            "/portal/auth/forgot-password",
            post(portal_handlers::forgot_password),
        )
        .route(
            "/portal/auth/reset-password",
            post(portal_handlers::reset_password),
        )
        .route("/portal/dashboard", get(portal_handlers::dashboard))
        .route("/portal/contact", patch(portal_handlers::update_contact))
        .route(
            "/portal/appointments",
            post(portal_handlers::create_appointment),
        )
        .route(
            "/portal/appointments/{identifier}/change-requests",
            post(portal_handlers::create_change_request),
        )
        // Team member portal (separate session cookie from staff and clients)
        .route("/team/auth/accept", post(team_handlers::accept_invitation))
        .route("/team/auth/login", post(team_handlers::login))
        .route("/team/auth/me", get(team_handlers::me))
        .route(
            "/team/auth/avatar",
            get(team_handlers::get_avatar)
                .post(team_handlers::upload_avatar)
                .delete(team_handlers::delete_avatar)
                .layer(DefaultBodyLimit::max(
                    avatars::MAX_AVATAR_BYTES + 64 * 1024,
                )),
        )
        .route("/team/auth/logout", post(team_handlers::logout))
        .route("/team/dashboard", get(team_handlers::dashboard))
        .route(
            "/team/appointments/{identifier}/accept",
            post(team_handlers::accept_appointment),
        )
        .route(
            "/team/appointments/{identifier}/reject",
            post(team_handlers::reject_appointment),
        )
        // Staff auth
        .route("/auth/login", post(handlers::login))
        .route("/auth/logout", post(handlers::logout))
        .route("/auth/me", get(handlers::me))
        .route(
            "/auth/avatar",
            get(handlers::get_avatar)
                .post(handlers::upload_avatar)
                .delete(handlers::delete_avatar)
                .layer(DefaultBodyLimit::max(
                    avatars::MAX_AVATAR_BYTES + 64 * 1024,
                )),
        )
        // Admin dashboard
        .route("/admin/dashboard", get(handlers::dashboard))
        // Admin referrals
        .route(
            "/admin/referrals",
            get(handlers::list_referrals).post(handlers::create_referral),
        )
        .route("/admin/referrals/{identifier}", get(handlers::get_referral))
        .route(
            "/admin/referrals/{identifier}/status",
            patch(handlers::update_referral_status),
        )
        .route(
            "/admin/referrals/{identifier}/messages",
            post(handlers::create_referral_message),
        )
        // Admin appointments
        .route(
            "/admin/appointments",
            get(handlers::list_appointments).post(handlers::create_appointment),
        )
        .route(
            "/admin/appointments/options",
            get(handlers::get_appointment_options),
        )
        .route(
            "/admin/appointments/{identifier}/status",
            patch(handlers::update_appointment_status),
        )
        .route(
            "/admin/appointments/{identifier}/reject",
            patch(handlers::reject_appointment),
        )
        .route(
            "/admin/appointments/{identifier}/change-requests/{request_id}",
            patch(handlers::resolve_appointment_change_request),
        )
        // Admin clients (read-only)
        .route("/admin/clients", get(handlers::list_clients))
        // Admin messages (contact + newsletter)
        .route("/admin/messages", get(handlers::list_messages))
        .route(
            "/admin/messages/{identifier}/handled",
            patch(handlers::update_message),
        )
        // Admin services & content
        .route("/admin/services", get(handlers::list_admin_services))
        .route("/admin/content", get(handlers::get_content))
        // Admin team (carers & support workers)
        .route(
            "/admin/carers",
            get(handlers::list_carers).post(handlers::create_carer),
        )
        .route(
            "/admin/carers/{identifier}",
            patch(handlers::update_carer).delete(handlers::delete_carer),
        )
        .route(
            "/admin/carers/{identifier}/invite",
            post(handlers::resend_carer_invite),
        )
        // Admin notifications
        .route("/admin/notifications", get(handlers::list_notifications))
        .route(
            "/admin/notifications/read-all",
            post(handlers::mark_all_notifications_read),
        )
        .route(
            "/admin/notifications/{identifier}/read",
            post(handlers::mark_notification_read),
        );

    let origins: Vec<HeaderValue> = state
        .config
        .cors_allowed_origins
        .iter()
        .filter_map(|origin| HeaderValue::from_str(origin).ok())
        .collect();

    let cors = CorsLayer::new()
        .allow_origin(AllowOrigin::list(origins))
        .allow_credentials(true)
        .allow_methods([
            Method::GET,
            Method::POST,
            Method::PATCH,
            Method::DELETE,
            Method::OPTIONS,
        ])
        .allow_headers([header::CONTENT_TYPE, header::ACCEPT, header::AUTHORIZATION]);

    Router::new()
        .route("/health", get(handlers::health))
        .route("/ready", get(handlers::ready))
        .nest("/api/v1", api)
        .fallback(not_found)
        .layer(DefaultBodyLimit::max(64 * 1024))
        .layer(cors)
        .layer(TraceLayer::new_for_http())
        .with_state(state)
}
