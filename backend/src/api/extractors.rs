use crate::application::auth::{self, StaffUser};
use crate::application::portal::{self, ClientAccount};
use crate::application::team::{self, TeamMember};
use crate::error::AppError;
use crate::state::AppState;
use axum::extract::{FromRequest, FromRequestParts, Request};
use axum::http::request::Parts;
use axum::http::{header, HeaderMap};
use serde::de::DeserializeOwned;

pub struct ApiJson<T>(pub T);

impl<S, T> FromRequest<S> for ApiJson<T>
where
    S: Send + Sync,
    T: DeserializeOwned,
{
    type Rejection = AppError;

    async fn from_request(req: Request, state: &S) -> Result<Self, Self::Rejection> {
        match axum::Json::<T>::from_request(req, state).await {
            Ok(axum::Json(value)) => Ok(ApiJson(value)),
            Err(rejection) => Err(AppError::validation(rejection.body_text())),
        }
    }
}

pub fn cookie_value(headers: &HeaderMap, name: &str) -> Option<String> {
    headers
        .get_all(header::COOKIE)
        .iter()
        .filter_map(|value| value.to_str().ok())
        .flat_map(|value| value.split(';'))
        .find_map(|pair| {
            let mut parts = pair.trim().splitn(2, '=');
            let key = parts.next()?.trim();
            let value = parts.next()?.trim();
            if key == name {
                Some(value.to_string())
            } else {
                None
            }
        })
}

pub struct AuthStaff(pub StaffUser);

impl FromRequestParts<AppState> for AuthStaff {
    type Rejection = AppError;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        let token = cookie_value(&parts.headers, &state.config.session_cookie_name)
            .ok_or_else(|| AppError::unauthorized("Please sign in to continue."))?;
        let user = auth::get_session(&state.pool, &token).await?;
        Ok(AuthStaff(user))
    }
}

/// Authenticated client portal account. This extractor reads only the client
/// session cookie; staff sessions never satisfy portal endpoints.
pub struct AuthClient(pub ClientAccount);

impl FromRequestParts<AppState> for AuthClient {
    type Rejection = AppError;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        let token = cookie_value(&parts.headers, &state.config.client_session_cookie_name)
            .ok_or_else(|| AppError::unauthorized("Please sign in to continue."))?;
        let account = portal::get_session(&state.pool, &token).await?;
        Ok(AuthClient(account))
    }
}

/// Authenticated team member. This extractor reads only the separate team
/// session cookie; staff and client portal sessions never satisfy team routes.
pub struct AuthTeam(pub TeamMember);

impl FromRequestParts<AppState> for AuthTeam {
    type Rejection = AppError;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        let token = cookie_value(&parts.headers, &state.config.team_session_cookie_name)
            .ok_or_else(|| {
                AppError::unauthorized("Please sign in to continue.")
            })?;
        let member = team::get_session(&state.pool, &token).await?;
        Ok(AuthTeam(member))
    }
}

#[allow(dead_code)]
pub struct RequireAdmin(pub StaffUser);

impl FromRequestParts<AppState> for RequireAdmin {
    type Rejection = AppError;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        let AuthStaff(user) = AuthStaff::from_request_parts(parts, state).await?;
        if user.role_enum() != Some(crate::domain::StaffRole::Admin) {
            return Err(AppError::forbidden("Administrator access is required."));
        }
        Ok(RequireAdmin(user))
    }
}
