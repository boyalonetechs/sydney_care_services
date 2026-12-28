use anyhow::Result;
use sydney_care_backend::config::{load_dotenv, Config};
use sydney_care_backend::infrastructure::connect_with_retry;
use sydney_care_backend::{create_app, init_tracing, run_migrations};

#[tokio::main]
async fn main() -> Result<()> {
    load_dotenv();
    init_tracing();
    let config = Config::from_env()?;

    tracing::info!("connecting to database");
    let pool = connect_with_retry(&config.database_url).await?;

    if config.run_migrations {
        tracing::info!("running database migrations");
        run_migrations(&pool).await?;
    }

    let listener = tokio::net::TcpListener::bind(("0.0.0.0", config.app_port)).await?;
    tracing::info!(
        port = config.app_port,
        env = %config.app_env,
        "sydney-care-api listening"
    );

    let app = create_app(pool, config);
    axum::serve(listener, app)
        .with_graceful_shutdown(shutdown_signal())
        .await?;
    tracing::info!("sydney-care-api stopped");
    Ok(())
}

async fn shutdown_signal() {
    let ctrl_c = async {
        let _ = tokio::signal::ctrl_c().await;
    };

    #[cfg(unix)]
    let terminate = async {
        if let Ok(mut signal) =
            tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
        {
            signal.recv().await;
        }
    };
    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();

    tokio::select! {
        _ = ctrl_c => {},
        _ = terminate => {},
    }
}
