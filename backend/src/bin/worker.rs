use anyhow::Result;
use sydney_care_backend::config::{load_dotenv, Config};
use sydney_care_backend::infrastructure::connect_with_retry;
use sydney_care_backend::infrastructure::email::{dispatch_pending, SmtpSender};
use sydney_care_backend::{init_tracing, run_migrations};
use std::time::Duration;

#[tokio::main]
async fn main() -> Result<()> {
    load_dotenv();
    init_tracing();
    let config = Config::from_env()?;

    let pool = connect_with_retry(&config.database_url).await?;
    if config.run_migrations {
        run_migrations(&pool).await?;
    }

    let sender = SmtpSender::from_config(&config)?;
    let poll = Duration::from_secs(config.email_worker_poll_seconds.max(1));

    tracing::info!(
        poll_seconds = poll.as_secs(),
        smtp = %format!("{}:{}", config.smtp_host, config.smtp_port),
        "sydney-care-worker started"
    );

    loop {
        match dispatch_pending(&pool, &sender, &config, 25).await {
            Ok(report) if report.processed > 0 => {
                tracing::info!(
                    processed = report.processed,
                    sent = report.sent,
                    retried = report.retried,
                    failed = report.failed,
                    "outbox batch processed"
                );
            }
            Ok(_) => {}
            Err(err) => {
                tracing::error!(error = ?err, "outbox dispatch loop error");
            }
        }

        tokio::select! {
            _ = tokio::time::sleep(poll) => {},
            _ = shutdown_signal() => {
                tracing::info!("sydney-care-worker stopping");
                break;
            }
        }
    }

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
