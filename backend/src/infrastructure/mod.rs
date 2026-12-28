pub mod email;
pub mod password;

use anyhow::{anyhow, Context, Result};
use sqlx::postgres::PgPoolOptions;
use sqlx::PgPool;
use std::time::Duration;

/// Connects to PostgreSQL with a small retry window so local Docker startup
/// races don't fail the API/worker immediately.
pub async fn connect_with_retry(database_url: &str) -> Result<PgPool> {
    let mut last_error = None;
    for attempt in 1..=15 {
        match PgPoolOptions::new()
            .max_connections(10)
            .acquire_timeout(Duration::from_secs(5))
            .connect(database_url)
            .await
        {
            Ok(pool) => return Ok(pool),
            Err(err) => {
                last_error = Some(err);
                if attempt < 15 {
                    tokio::time::sleep(Duration::from_secs(1)).await;
                }
            }
        }
    }
    Err(anyhow!(
        "failed to connect to PostgreSQL after 15 attempts: {}",
        last_error
            .map(|err| err.to_string())
            .unwrap_or_else(|| "unknown error".to_string())
    ))
    .context("database connection failed")
}
