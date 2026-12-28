pub mod api;
pub mod application;
pub mod config;
pub mod domain;
pub mod error;
pub mod infrastructure;
pub mod state;

use crate::api::routes::build_app;
use crate::state::AppState;
use axum::Router;
use std::sync::Arc;
use tracing_subscriber::EnvFilter;

pub use crate::config::Config;

/// Initialises structured logging from `RUST_LOG`.
pub fn init_tracing() {
    let filter = EnvFilter::try_from_default_env()
        .unwrap_or_else(|_| EnvFilter::new("sydney_care_backend=info,tower_http=info"));
    let _ = tracing_subscriber::fmt().with_env_filter(filter).try_init();
}

/// Builds the full HTTP application from a `PgPool` and `Config`.
pub fn create_app(pool: sqlx::PgPool, config: Arc<Config>) -> Router {
    let state = AppState::new(pool, config);
    build_app(state)
}

/// Runs embedded SQL migrations. Migrations are idempotent and tracked by sqlx.
pub async fn run_migrations(pool: &sqlx::PgPool) -> anyhow::Result<()> {
    sqlx::migrate!("./migrations").run(pool).await?;
    Ok(())
}
