use anyhow::Result;
use std::time::Duration;
use sydney_care_backend::application::portal;
use sydney_care_backend::config::{load_dotenv, Config};
use sydney_care_backend::infrastructure::connect_with_retry;
use sydney_care_backend::infrastructure::email::{dispatch_pending, sender_from_config};
use sydney_care_backend::{init_tracing, run_migrations};

#[tokio::main]
async fn main() -> Result<()> {
    load_dotenv();
    init_tracing();
    let config = Config::from_env()?;
    let sender = sender_from_config(&config)?;
    let poll = Duration::from_secs(config.email_worker_poll_seconds.max(1));

    let pool = connect_with_retry(&config.database_url).await?;
    if config.run_migrations {
        run_migrations(&pool).await?;
    }
    tracing::info!(
        poll_seconds = poll.as_secs(),
        provider = "resend",
        delivery = "resend api",
        "sydney-care-worker started"
    );

    loop {
        match portal::enqueue_due_appointment_reminders(&pool, &config).await {
            Ok(count) if count > 0 => {
                tracing::info!(count, "appointment reminders queued");
            }
            Ok(_) => {}
            Err(err) => {
                tracing::error!(error = ?err, "appointment reminder queue error");
            }
        }
        match dispatch_pending(&pool, sender.as_ref(), &config, 25).await {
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
