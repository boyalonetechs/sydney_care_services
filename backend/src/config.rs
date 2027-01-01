use anyhow::{anyhow, Context, Result};
use chrono_tz::Tz;
use std::env;
use std::str::FromStr;
use std::sync::Arc;

#[derive(Debug, Clone)]
pub struct Config {
    pub app_env: String,
    pub app_port: u16,
    pub app_timezone: Tz,
    pub app_base_url: String,
    pub database_url: String,
    pub run_migrations: bool,

    pub session_cookie_name: String,
    pub session_ttl_hours: i64,
    pub cookie_secure: bool,

    pub client_session_cookie_name: String,
    pub client_session_ttl_hours: i64,
    pub client_verification_ttl_hours: i64,
    pub client_password_reset_ttl_minutes: i64,

    pub team_session_cookie_name: String,
    pub team_session_ttl_hours: i64,
    pub team_invitation_ttl_hours: i64,
    pub appointment_reminders_enabled: bool,
    pub appointment_reminder_hours: i64,

    pub cors_allowed_origins: Vec<String>,

    pub seed_admin_name: String,
    pub seed_admin_email: String,
    pub seed_admin_password: String,

    pub email_from_name: String,
    pub email_from_address: String,
    pub email_reply_to: String,
    pub staff_notification_email: String,

    pub resend_api_key: Option<String>,

    pub email_worker_poll_seconds: u64,
    pub email_max_attempts: i32,
}

fn env_or(key: &str, default: &str) -> String {
    env::var(key).unwrap_or_else(|_| default.to_string())
}

fn env_required(key: &str) -> Result<String> {
    env::var(key).with_context(|| format!("missing required environment variable {key}"))
}

fn env_optional(key: &str) -> Option<String> {
    env::var(key).ok().filter(|value| !value.trim().is_empty())
}

fn env_bool(key: &str, default: bool) -> bool {
    match env::var(key) {
        Ok(value) => matches!(
            value.trim().to_ascii_lowercase().as_str(),
            "1" | "true" | "yes" | "on"
        ),
        Err(_) => default,
    }
}

pub fn load_dotenv() {
    match dotenvy::dotenv() {
        Ok(_) => {}
        Err(dotenvy::Error::Io(err)) if err.kind() == std::io::ErrorKind::NotFound => {
            let _ = dotenvy::from_filename("backend/.env");
        }
        Err(err) => {
            eprintln!("warning: failed to load .env: {err}");
        }
    }
}

impl Config {
    pub fn from_env() -> Result<Arc<Self>> {
        let app_env = env_or("APP_ENV", "development");
        let app_timezone_name = env_or("APP_TIMEZONE", "Australia/Sydney");
        let app_timezone = Tz::from_str(&app_timezone_name)
            .map_err(|_| anyhow!("invalid APP_TIMEZONE: {app_timezone_name}"))?;

        let app_port = env_or("APP_PORT", "8080")
            .parse::<u16>()
            .context("APP_PORT must be a valid port")?;

        let session_ttl_hours = env_or("SESSION_TTL_HOURS", "12")
            .parse::<i64>()
            .context("SESSION_TTL_HOURS must be an integer")?;

        let client_session_ttl_hours = env_or("CLIENT_SESSION_TTL_HOURS", "24")
            .parse::<i64>()
            .context("CLIENT_SESSION_TTL_HOURS must be an integer")?;
        let client_verification_ttl_hours = env_or("CLIENT_VERIFICATION_TTL_HOURS", "48")
            .parse::<i64>()
            .context("CLIENT_VERIFICATION_TTL_HOURS must be an integer")?;
        let client_password_reset_ttl_minutes = env_or("CLIENT_PASSWORD_RESET_TTL_MINUTES", "60")
            .parse::<i64>()
            .context("CLIENT_PASSWORD_RESET_TTL_MINUTES must be an integer")?;
        let team_session_ttl_hours = env_or("TEAM_SESSION_TTL_HOURS", "24")
            .parse::<i64>()
            .context("TEAM_SESSION_TTL_HOURS must be an integer")?;
        let team_invitation_ttl_hours = env_or("TEAM_INVITATION_TTL_HOURS", "72")
            .parse::<i64>()
            .context("TEAM_INVITATION_TTL_HOURS must be an integer")?;
        let appointment_reminder_hours = env_or("APPOINTMENT_REMINDER_HOURS", "24")
            .parse::<i64>()
            .context("APPOINTMENT_REMINDER_HOURS must be an integer")?;

        let email_worker_poll_seconds = env_or("EMAIL_WORKER_POLL_SECONDS", "5")
            .parse::<u64>()
            .context("EMAIL_WORKER_POLL_SECONDS must be an integer")?;

        let email_max_attempts = env_or("EMAIL_MAX_ATTEMPTS", "5")
            .parse::<i32>()
            .context("EMAIL_MAX_ATTEMPTS must be an integer")?;

        let cors_allowed_origins = env_or(
            "CORS_ALLOWED_ORIGINS",
            "http://localhost:3000,http://127.0.0.1:3000",
        )
        .split(',')
        .map(|origin| origin.trim().to_string())
        .filter(|origin| !origin.is_empty())
        .collect::<Vec<_>>();

        if session_ttl_hours <= 0 {
            return Err(anyhow!("SESSION_TTL_HOURS must be positive"));
        }
        if client_session_ttl_hours <= 0 {
            return Err(anyhow!("CLIENT_SESSION_TTL_HOURS must be positive"));
        }
        if client_verification_ttl_hours <= 0 {
            return Err(anyhow!("CLIENT_VERIFICATION_TTL_HOURS must be positive"));
        }
        if client_password_reset_ttl_minutes <= 0 {
            return Err(anyhow!(
                "CLIENT_PASSWORD_RESET_TTL_MINUTES must be positive"
            ));
        }
        if team_session_ttl_hours <= 0 {
            return Err(anyhow!("TEAM_SESSION_TTL_HOURS must be positive"));
        }
        if team_invitation_ttl_hours <= 0 {
            return Err(anyhow!("TEAM_INVITATION_TTL_HOURS must be positive"));
        }
        if appointment_reminder_hours <= 0 {
            return Err(anyhow!("APPOINTMENT_REMINDER_HOURS must be positive"));
        }
        if email_max_attempts <= 0 {
            return Err(anyhow!("EMAIL_MAX_ATTEMPTS must be positive"));
        }

        Ok(Arc::new(Self {
            app_env,
            app_port,
            app_timezone,
            app_base_url: env_required("APP_BASE_URL")?,
            database_url: env_required("DATABASE_URL")?,
            run_migrations: env_bool("RUN_MIGRATIONS", true),

            session_cookie_name: env_or("SESSION_COOKIE_NAME", "sydney_admin_session"),
            session_ttl_hours,
            cookie_secure: env_bool("COOKIE_SECURE", false),

            client_session_cookie_name: env_or(
                "CLIENT_SESSION_COOKIE_NAME",
                "sydney_client_session",
            ),
            client_session_ttl_hours,
            client_verification_ttl_hours,
            client_password_reset_ttl_minutes,
            team_session_cookie_name: env_or(
                "TEAM_SESSION_COOKIE_NAME",
                "sydney_team_session",
            ),
            team_session_ttl_hours,
            team_invitation_ttl_hours,
            appointment_reminders_enabled: env_bool("APPOINTMENT_REMINDERS_ENABLED", false),
            appointment_reminder_hours,

            cors_allowed_origins,

            seed_admin_name: env_or("SEED_ADMIN_NAME", "Amara Okafor"),
            seed_admin_email: env_or("SEED_ADMIN_EMAIL", "amara@sydneycare.local"),
            seed_admin_password: env_or("SEED_ADMIN_PASSWORD", "AmaraDev!2026"),

            email_from_name: env_or("EMAIL_FROM_NAME", "Sydney Care Services"),
            email_from_address: env_or("EMAIL_FROM_ADDRESS", "no-reply@sydneycare.local"),
            email_reply_to: env_or("EMAIL_REPLY_TO", "hello@sydneycare.local"),
            staff_notification_email: env_optional("STAFF_NOTIFICATION_EMAIL")
                .unwrap_or_else(|| "hello@sydneycare.local".to_string()),

            resend_api_key: env_optional("RESEND_API_KEY"),

            email_worker_poll_seconds,
            email_max_attempts,
        }))
    }

    pub fn is_production(&self) -> bool {
        self.app_env.eq_ignore_ascii_case("production")
    }
}
