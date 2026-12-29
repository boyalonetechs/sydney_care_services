use anyhow::Result;
use std::time::Duration;
use sydney_care_backend::config::{load_dotenv, Config, EmailProvider};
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
    let delivery = match config.email_provider {
        EmailProvider::Resend => "resend api".to_string(),
        EmailProvider::Smtp => format!("smtp://{}:{}", config.smtp_host, config.smtp_port),
    };

    tracing::info!(
        poll_seconds = poll.as_secs(),
        provider = config.email_provider.as_str(),
        delivery = %delivery,
        "sydney-care-worker started"
    );

    loop {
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
