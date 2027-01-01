use crate::application::avatars::detect_avatar_content_type;
use crate::error::AppError;
use axum::body::Body;
use axum::http::{header, HeaderValue, StatusCode};
use axum::response::Response;

pub fn avatar_image_response(bytes: Vec<u8>) -> Result<Response, AppError> {
    let content_type = detect_avatar_content_type(&bytes).ok_or_else(|| {
        AppError::Internal(anyhow::anyhow!(
            "stored profile photo is not a supported image format"
        ))
    })?;
    let mut response = Response::new(Body::from(bytes));
    *response.status_mut() = StatusCode::OK;
    let headers = response.headers_mut();
    headers.insert(
        header::CONTENT_TYPE,
        HeaderValue::from_static(content_type),
    );
    headers.insert(
        header::CACHE_CONTROL,
        HeaderValue::from_static("private, no-store, max-age=0"),
    );
    headers.insert(
        header::X_CONTENT_TYPE_OPTIONS,
        HeaderValue::from_static("nosniff"),
    );
    Ok(response)
}
