use crate::config::{Config, EmailProvider};
use anyhow::{anyhow, Context, Result};
use async_trait::async_trait;
use chrono::{Duration as ChronoDuration, Utc};
use lettre::message::{Mailbox, MultiPart};
use lettre::transport::smtp::authentication::Credentials;
use lettre::{Address, AsyncSmtpTransport, AsyncTransport, Message, Tokio1Executor};
use serde::Serialize;
use serde_json::Value;
use sqlx::PgPool;
use std::sync::Mutex;
use std::time::Duration;
use uuid::Uuid;

#[derive(Debug, Clone)]
pub struct OutgoingEmail {
    pub to_email: String,
    pub to_name: Option<String>,
    pub subject: String,
    pub html_body: String,
    pub text_body: String,
}

#[async_trait]
pub trait EmailSender: Send + Sync {
    async fn send(&self, message: OutgoingEmail) -> Result<()>;
}

pub struct SmtpSender {
    transport: AsyncSmtpTransport<Tokio1Executor>,
    from: Mailbox,
    reply_to: Option<Mailbox>,
}

impl SmtpSender {
    pub fn from_config(config: &Config) -> Result<Self> {
        let builder = if config.smtp_starttls {
            AsyncSmtpTransport::<Tokio1Executor>::relay(&config.smtp_host)
                .context("invalid SMTP host")?
        } else {
            AsyncSmtpTransport::<Tokio1Executor>::builder_dangerous(&config.smtp_host)
        };

        let mut builder = builder
            .port(config.smtp_port)
            .timeout(Some(Duration::from_secs(15)));

        if let Some(username) = config.smtp_username.as_ref() {
            let password = config.smtp_password.clone().unwrap_or_default();
            builder = builder.credentials(Credentials::new(username.clone(), password));
        }

        let transport = builder.build();

        let from_address: Address = config
            .email_from_address
            .parse()
            .context("EMAIL_FROM_ADDRESS must be a valid email address")?;
        let from = Mailbox::new(Some(config.email_from_name.clone()), from_address);

        let reply_to = config
            .email_reply_to
            .parse::<Address>()
            .ok()
            .map(|address| Mailbox::new(None, address));

        Ok(Self {
            transport,
            from,
            reply_to,
        })
    }
}

#[async_trait]
impl EmailSender for SmtpSender {
    async fn send(&self, message: OutgoingEmail) -> Result<()> {
        let to_address: Address = message
            .to_email
            .parse()
            .with_context(|| format!("invalid recipient address {}", message.to_email))?;
        let to_name = message
            .to_name
            .clone()
            .filter(|name| !name.trim().is_empty());
        let to = Mailbox::new(to_name, to_address);

        let mut builder = Message::builder()
            .from(self.from.clone())
            .to(to)
            .subject(message.subject.clone());

        if let Some(reply_to) = &self.reply_to {
            builder = builder.reply_to(reply_to.clone());
        }

        let email = builder
            .multipart(MultiPart::alternative_plain_html(
                message.text_body,
                message.html_body,
            ))
            .context("failed to build email message")?;

        self.transport
            .send(email)
            .await
            .map_err(|err| anyhow!("SMTP send failed: {err}"))?;
        Ok(())
    }
}

const DEFAULT_RESEND_ENDPOINT: &str = "https://api.resend.com/emails";

pub struct ResendSender {
    client: reqwest::Client,
    api_key: String,
    endpoint: String,
    from: String,
    reply_to: Option<String>,
}

#[derive(Serialize)]
struct ResendEmailRequest<'a> {
    from: &'a str,
    to: String,
    subject: &'a str,
    html: &'a str,
    text: &'a str,
    #[serde(skip_serializing_if = "Option::is_none")]
    reply_to: Option<&'a str>,
}

fn format_mailbox(name: Option<&str>, address: &Address) -> String {
    Mailbox::new(
        name.map(str::trim)
            .filter(|name| !name.is_empty())
            .map(ToOwned::to_owned),
        address.clone(),
    )
    .to_string()
}

impl ResendSender {
    pub fn from_config(config: &Config) -> Result<Self> {
        let api_key = config
            .resend_api_key
            .as_deref()
            .map(str::trim)
            .filter(|key| !key.is_empty())
            .ok_or_else(|| anyhow!("RESEND_API_KEY is required when EMAIL_PROVIDER=resend"))?
            .to_string();

        let from_address: Address = config
            .email_from_address
            .trim()
            .parse()
            .context("EMAIL_FROM_ADDRESS must be a valid email address")?;
        let from = format_mailbox(Some(&config.email_from_name), &from_address);

        let reply_to = config
            .email_reply_to
            .trim()
            .parse::<Address>()
            .ok()
            .map(|address| address.to_string());

        let client = reqwest::Client::builder()
            .timeout(Duration::from_secs(15))
            .user_agent(concat!("sydney-care-worker/", env!("CARGO_PKG_VERSION")))
            .build()
            .context("failed to build HTTP client for Resend")?;

        Ok(Self::new(
            api_key,
            DEFAULT_RESEND_ENDPOINT.to_string(),
            from,
            reply_to,
            client,
        ))
    }

    fn new(
        api_key: String,
        endpoint: String,
        from: String,
        reply_to: Option<String>,
        client: reqwest::Client,
    ) -> Self {
        Self {
            client,
            api_key,
            endpoint,
            from,
            reply_to,
        }
    }
}

#[async_trait]
impl EmailSender for ResendSender {
    async fn send(&self, message: OutgoingEmail) -> Result<()> {
        let to_address: Address = message
            .to_email
            .trim()
            .parse()
            .with_context(|| format!("invalid recipient address {}", message.to_email))?;
        let to = format_mailbox(message.to_name.as_deref(), &to_address);

        let payload = ResendEmailRequest {
            from: &self.from,
            to,
            subject: &message.subject,
            html: &message.html_body,
            text: &message.text_body,
            reply_to: self.reply_to.as_deref(),
        };

        let response = self
            .client
            .post(&self.endpoint)
            .bearer_auth(&self.api_key)
            .json(&payload)
            .send()
            .await
            .context("Resend API request failed")?;

        let status = response.status();
        let request_id = response
            .headers()
            .get("x-request-id")
            .and_then(|value| value.to_str().ok())
            .map(ToOwned::to_owned);
        let body = response.text().await.unwrap_or_default();

        if !status.is_success() {
            let error_message = serde_json::from_str::<Value>(&body)
                .ok()
                .and_then(|value| {
                    value
                        .get("message")
                        .and_then(Value::as_str)
                        .map(str::to_string)
                })
                .unwrap_or_else(|| body.trim().chars().take(300).collect());
            let request_suffix = request_id
                .as_deref()
                .map(|id| format!(" [request_id={id}]"))
                .unwrap_or_default();
            return Err(anyhow!(
                "Resend API error ({}): {}{}",
                status.as_u16(),
                error_message,
                request_suffix
            ));
        }

        if let Ok(value) = serde_json::from_str::<Value>(&body) {
            if let Some(id) = value.get("id").and_then(Value::as_str) {
                tracing::debug!(resend_id = id, "Resend accepted email");
            }
        }
        Ok(())
    }
}

pub fn sender_from_config(config: &Config) -> Result<Box<dyn EmailSender>> {
    match config.email_provider {
        EmailProvider::Resend => Ok(Box::new(ResendSender::from_config(config)?)),
        EmailProvider::Smtp => Ok(Box::new(SmtpSender::from_config(config)?)),
    }
}

#[derive(Default)]
pub struct CapturingSender {
    messages: Mutex<Vec<OutgoingEmail>>,
}

impl CapturingSender {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn messages(&self) -> Vec<OutgoingEmail> {
        self.messages.lock().unwrap().clone()
    }
}

#[async_trait]
impl EmailSender for CapturingSender {
    async fn send(&self, message: OutgoingEmail) -> Result<()> {
        self.messages.lock().unwrap().push(message);
        Ok(())
    }
}

pub struct RenderedEmail {
    pub html: String,
    pub text: String,
}

fn field(payload: &Value, key: &str) -> String {
    match payload.get(key) {
        Some(Value::String(value)) => value.clone(),
        Some(Value::Null) | None => String::new(),
        Some(other) => other.to_string(),
    }
}

pub fn escape_html(value: &str) -> String {
    value
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&#39;")
}

fn paragraph(text: &str) -> String {
    let escaped = escape_html(text).replace('\n', "<br />");
    format!(
        r#"<p style="margin:0 0 16px 0;font-size:15px;line-height:1.65;color:#344054;">{escaped}</p>"#
    )
}

fn detail_rows(rows: &[(&str, String)]) -> String {
    let mut html = String::from(
        r#"<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px 0;border:1px solid #e4e7ec;border-radius:8px;border-collapse:separate;overflow:hidden;background:#faf9f5;">"#,
    );
    for (label, value) in rows {
        if value.trim().is_empty() {
            continue;
        }
        html.push_str(&format!(
            r#"<tr><td style="padding:10px 14px;font-size:12px;letter-spacing:0.04em;text-transform:uppercase;color:#667085;width:130px;vertical-align:top;">{}</td><td style="padding:10px 14px 10px 0;font-size:14px;line-height:1.5;color:#101828;font-weight:600;">{}</td></tr>"#,
            escape_html(label),
            escape_html(value).replace('\n', "<br />")
        ));
    }
    html.push_str("</table>");
    html
}

fn quote_block(text: &str) -> String {
    let escaped = escape_html(text).replace('\n', "<br />");
    format!(
        r#"<div style="margin:0 0 20px 0;padding:14px 16px;border-left:3px solid #b89f5d;background:#faf9f5;border-radius:0 8px 8px 0;"><p style="margin:0;font-size:14.5px;line-height:1.65;color:#1d2939;white-space:pre-wrap;">{escaped}</p></div>"#
    )
}

fn cta_button(label: &str, url: &str) -> String {
    format!(
        r#"<p style="margin:24px 0 8px 0;"><a href="{}" style="display:inline-block;padding:11px 18px;border-radius:7px;background:#164e4a;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;">{}</a></p>"#,
        escape_html(url),
        escape_html(label)
    )
}

fn html_shell(config: &Config, heading: &str, inner: &str) -> String {
    let base = config.app_base_url.trim_end_matches('/');
    format!(
        r#"<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>{title}</title>
  </head>
  <body style="margin:0;padding:0;background:#f4f1ea;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f1ea;padding:28px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e4e7ec;">
            <tr>
              <td style="background:#164e4a;padding:22px 28px;">
                <p style="margin:0;font-size:17px;font-weight:700;letter-spacing:-0.01em;color:#ffffff;">Sydney Care Services</p>
                <p style="margin:4px 0 0 0;font-size:12px;color:#c9e2dc;letter-spacing:0.04em;text-transform:uppercase;">Compassionate care at home</p>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;">
                <h1 style="margin:0 0 18px 0;font-size:22px;line-height:1.3;font-weight:700;color:#101828;">{heading}</h1>
                {inner}
              </td>
            </tr>
            <tr>
              <td style="padding:18px 28px;border-top:1px solid #eaecf0;background:#faf9f5;">
                <p style="margin:0;font-size:12px;line-height:1.6;color:#667085;">
                  Sydney Care Services · <a href="mailto:{reply}" style="color:#164e4a;text-decoration:none;">{reply}</a> · <a href="{base}" style="color:#164e4a;text-decoration:none;">{base}</a>
                </p>
                <p style="margin:6px 0 0 0;font-size:11px;line-height:1.6;color:#98a2b3;">
                  This message may contain information intended for the named recipient. Please reply to this email if you need to update your contact details.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>"#,
        title = escape_html(heading),
        heading = escape_html(heading),
        inner = inner,
        reply = escape_html(&config.email_reply_to),
        base = escape_html(base),
    )
}

fn sign_off() -> String {
    paragraph("Warm regards,\nThe Sydney Care Services team")
}

pub fn render_template(
    template_key: &str,
    payload: &Value,
    config: &Config,
) -> Result<RenderedEmail> {
    let base = config.app_base_url.trim_end_matches('/').to_string();
    let reference = field(payload, "reference");
    let client_name = field(payload, "client_name");
    let service = field(payload, "service");
    let status_label = field(payload, "status_label");
    let coordinator_name = field(payload, "coordinator_name");
    let message = field(payload, "message");

    match template_key {
        "referral_received" | "appointment_request_received" => {
            let is_appointment = template_key == "appointment_request_received";
            let request_label = if is_appointment {
                "appointment request"
            } else {
                "referral"
            };
            let heading = if is_appointment {
                "We've received your appointment request".to_string()
            } else {
                "We've received your referral".to_string()
            };
            let rows = vec![
                ("Reference", reference.clone()),
                ("Client", client_name.clone()),
                ("Service", service.clone()),
                ("Suburb", field(payload, "suburb")),
            ];
            let intro = format!(
                "Thank you for contacting Sydney Care Services. We've received your {request_label} and our care team will review it within one business day."
            );
            let next = if is_appointment {
                "A coordinator will contact you using the details provided to confirm a suitable visit time and answer any questions."
            } else {
                "A coordinator will review the needs described and contact you using the details provided to confirm the next steps."
            };
            let inner = format!(
                "{}{}{}{}",
                paragraph(&intro),
                detail_rows(&rows),
                paragraph(next),
                cta_button("Visit Sydney Care Services", &base)
            );
            let mut text = format!(
                "{heading}\n\n{intro}\n\nReference: {reference}\nClient: {client_name}\nService: {service}\n"
            );
            let suburb = field(payload, "suburb");
            if !suburb.is_empty() {
                text.push_str(&format!("Suburb: {suburb}\n"));
            }
            text.push_str(&format!(
                "\n{next}\n\n{base}\n\nWarm regards,\nThe Sydney Care Services team\n"
            ));
            Ok(RenderedEmail {
                html: html_shell(config, &heading, &inner),
                text,
            })
        }
        "referral_status_updated" => {
            let heading = format!("Referral {reference} status update");
            let intro = format!(
                "The status of the referral for {client_name} has been updated to {status_label}."
            );
            let rows = vec![
                ("Reference", reference.clone()),
                ("Client", client_name.clone()),
                ("Service", service.clone()),
                ("New status", status_label.clone()),
            ];
            let follow_up = "If you have any questions about this update, simply reply to this email and our team will get back to you.";
            let inner = format!(
                "{}{}{}{}",
                paragraph(&intro),
                detail_rows(&rows),
                paragraph(follow_up),
                sign_off()
            );
            let text = format!(
                "{heading}\n\n{intro}\n\nReference: {reference}\nClient: {client_name}\nService: {service}\nNew status: {status_label}\n\n{follow_up}\n\nWarm regards,\nThe Sydney Care Services team\n"
            );
            Ok(RenderedEmail {
                html: html_shell(config, &heading, &inner),
                text,
            })
        }
        "referral_reply" => {
            let heading = format!("Message about referral {reference}");
            let intro = format!(
                "You have a new message from {coordinator_name} regarding the referral for {client_name}."
            );
            let rows = vec![
                ("Reference", reference.clone()),
                ("Client", client_name.clone()),
                ("Service", service.clone()),
                ("Coordinator", coordinator_name.clone()),
            ];
            let inner = format!(
                "{}{}{}{}",
                paragraph(&intro),
                detail_rows(&rows),
                quote_block(&message),
                paragraph(
                    "Reply to this email if you would like to respond or share more information."
                ),
            );
            let text = format!(
                "{heading}\n\n{intro}\n\nReference: {reference}\nClient: {client_name}\nService: {service}\nCoordinator: {coordinator_name}\n\nMessage:\n{message}\n\nReply to this email if you would like to respond.\n\nWarm regards,\nThe Sydney Care Services team\n"
            );
            Ok(RenderedEmail {
                html: html_shell(config, &heading, &inner),
                text,
            })
        }
        "appointment_confirmed" => {
            let heading = "Your visit is confirmed".to_string();
            let date_label = field(payload, "date_label");
            let time_label = field(payload, "time_label");
            let intro = format!(
                "This is a confirmation of the upcoming visit for {client_name} with Sydney Care Services."
            );
            let rows = vec![
                ("Client", client_name.clone()),
                ("Service", service.clone()),
                ("Carer", field(payload, "carer")),
                ("Date", date_label.clone()),
                ("Time", time_label.clone()),
                ("Duration", field(payload, "duration_label")),
                ("Suburb", field(payload, "suburb")),
            ];
            let note = "If you need to change or cancel this visit, please contact our team as soon as possible so we can update the schedule.";
            let inner = format!(
                "{}{}{}{}",
                paragraph(&intro),
                detail_rows(&rows),
                paragraph(note),
                cta_button("Contact Sydney Care Services", &format!("{base}/contact"))
            );
            let text = format!(
                "{heading}\n\n{intro}\n\nClient: {client_name}\nService: {service}\nCarer: {}\nDate: {date_label}\nTime: {time_label}\nDuration: {}\nSuburb: {}\n\n{note}\n\n{base}/contact\n\nWarm regards,\nThe Sydney Care Services team\n",
                field(payload, "carer"),
                field(payload, "duration_label"),
                field(payload, "suburb"),
            );
            Ok(RenderedEmail {
                html: html_shell(config, &heading, &inner),
                text,
            })
        }
        "contact_received" => {
            let first_name = field(payload, "first_name");
            let heading = "We've received your message".to_string();
            let greeting = if first_name.is_empty() {
                "Hello,".to_string()
            } else {
                format!("Hi {first_name},")
            };
            let intro = "Thank you for contacting Sydney Care Services. A member of our team will get back to you as soon as possible.";
            let inner = format!(
                "{}{}{}{}",
                paragraph(&greeting),
                paragraph(intro),
                quote_block(&message),
                sign_off()
            );
            let text = format!(
                "{heading}\n\n{greeting}\n\n{intro}\n\nYour message:\n{message}\n\nWarm regards,\nThe Sydney Care Services team\n"
            );
            Ok(RenderedEmail {
                html: html_shell(config, &heading, &inner),
                text,
            })
        }
        "newsletter_subscribed" => {
            let heading = "You're subscribed".to_string();
            let intro = "Thank you for subscribing to Sydney Care Services updates. We'll share practical care guidance, service news and community resources from time to time.";
            let inner = format!(
                "{}{}",
                paragraph(intro),
                cta_button("Visit Sydney Care Services", &base)
            );
            let text = format!(
                "{heading}\n\n{intro}\n\n{base}\n\nWarm regards,\nThe Sydney Care Services team\n"
            );
            Ok(RenderedEmail {
                html: html_shell(config, &heading, &inner),
                text,
            })
        }
        "staff_new_referral" => {
            let is_appointment = payload
                .get("is_appointment_request")
                .and_then(Value::as_bool)
                .unwrap_or(false);
            let heading = if is_appointment {
                format!("New appointment request {reference}")
            } else {
                format!("New referral {reference}")
            };
            let rows = vec![
                ("Reference", reference.clone()),
                ("Client", client_name.clone()),
                ("Phone", field(payload, "phone")),
                ("Email", field(payload, "email")),
                ("Service", service.clone()),
                ("Suburb", field(payload, "suburb")),
                ("Referrer", field(payload, "referrer")),
            ];
            let note = field(payload, "note");
            let inner = format!(
                "{}{}{}",
                paragraph("A new submission has arrived through the Sydney Care website."),
                detail_rows(&rows),
                if note.is_empty() {
                    String::new()
                } else {
                    format!("<p style=\"margin:0 0 8px 0;font-size:12px;letter-spacing:0.04em;text-transform:uppercase;color:#667085;\">Notes</p>{}", quote_block(&note))
                }
            );
            let text = format!(
                "{heading}\n\nReference: {reference}\nClient: {client_name}\nPhone: {}\nEmail: {}\nService: {service}\nSuburb: {}\nReferrer: {}\n\nNotes:\n{note}\n",
                field(payload, "phone"),
                field(payload, "email"),
                field(payload, "suburb"),
                field(payload, "referrer"),
            );
            Ok(RenderedEmail {
                html: html_shell(config, &heading, &inner),
                text,
            })
        }
        "staff_contact_message" => {
            let heading = "New contact message".to_string();
            let rows = vec![
                ("Name", field(payload, "name")),
                ("Email", field(payload, "email")),
                ("Phone", field(payload, "phone")),
            ];
            let inner = format!(
                "{}{}{}",
                paragraph("A new message has been submitted through the Sydney Care website."),
                detail_rows(&rows),
                quote_block(&message)
            );
            let text = format!(
                "{heading}\n\nName: {}\nEmail: {}\nPhone: {}\n\nMessage:\n{message}\n",
                field(payload, "name"),
                field(payload, "email"),
                field(payload, "phone"),
            );
            Ok(RenderedEmail {
                html: html_shell(config, &heading, &inner),
                text,
            })
        }
        other => Err(anyhow!("unknown email template key: {other}")),
    }
}

pub fn backoff_seconds(attempt: i32) -> i64 {
    match attempt {
        1 => 30,
        2 => 2 * 60,
        3 => 10 * 60,
        4 => 30 * 60,
        _ => 2 * 60 * 60,
    }
}

pub fn next_attempt_at(attempt: i32) -> chrono::DateTime<Utc> {
    Utc::now() + ChronoDuration::seconds(backoff_seconds(attempt))
}

#[derive(Debug, Default, Clone)]
pub struct DispatchReport {
    pub processed: usize,
    pub sent: usize,
    pub retried: usize,
    pub failed: usize,
}

#[derive(sqlx::FromRow)]
struct OutboxRow {
    id: Uuid,
    to_email: String,
    to_name: Option<String>,
    template_key: String,
    subject: String,
    payload: Value,
    attempts: i32,
    max_attempts: i32,
}

pub async fn dispatch_pending(
    pool: &PgPool,
    sender: &dyn EmailSender,
    config: &Config,
    batch_size: i64,
) -> Result<DispatchReport> {
    let mut tx = pool.begin().await?;
    let rows = sqlx::query_as::<_, OutboxRow>(
        r#"
        SELECT id, to_email, to_name, template_key, subject, payload, attempts, max_attempts
        FROM email_outbox
        WHERE (status = 'queued' AND next_attempt_at <= NOW())
           OR (status = 'sending' AND locked_at < NOW() - INTERVAL '10 minutes')
        ORDER BY next_attempt_at ASC, created_at ASC
        LIMIT $1
        FOR UPDATE SKIP LOCKED
        "#,
    )
    .bind(batch_size)
    .fetch_all(&mut *tx)
    .await?;

    for row in &rows {
        sqlx::query(
            r#"
            UPDATE email_outbox
            SET status = 'sending', locked_at = NOW(), attempts = attempts + 1, updated_at = NOW()
            WHERE id = $1
            "#,
        )
        .bind(row.id)
        .execute(&mut *tx)
        .await?;
    }
    tx.commit().await?;

    let mut report = DispatchReport {
        processed: rows.len(),
        ..Default::default()
    };

    for row in rows {
        let attempt = row.attempts + 1;
        let result = match render_template(&row.template_key, &row.payload, config) {
            Ok(rendered) => {
                let message = OutgoingEmail {
                    to_email: row.to_email.clone(),
                    to_name: row.to_name.clone(),
                    subject: row.subject.clone(),
                    html_body: rendered.html,
                    text_body: rendered.text,
                };
                sender.send(message).await
            }
            Err(err) => Err(err),
        };

        match result {
            Ok(()) => {
                sqlx::query(
                    r#"
                    UPDATE email_outbox
                    SET status = 'sent', sent_at = NOW(), locked_at = NULL, last_error = NULL, updated_at = NOW()
                    WHERE id = $1
                    "#,
                )
                .bind(row.id)
                .execute(pool)
                .await?;
                report.sent += 1;
                tracing::info!(
                    outbox_id = %row.id,
                    template = %row.template_key,
                    "email sent"
                );
            }
            Err(err) => {
                let error_text: String = err.to_string().chars().take(1000).collect();
                if attempt >= row.max_attempts {
                    sqlx::query(
                        r#"
                        UPDATE email_outbox
                        SET status = 'failed', locked_at = NULL, last_error = $2, updated_at = NOW()
                        WHERE id = $1
                        "#,
                    )
                    .bind(row.id)
                    .bind(&error_text)
                    .execute(pool)
                    .await?;
                    report.failed += 1;
                    tracing::error!(
                        outbox_id = %row.id,
                        template = %row.template_key,
                        attempt,
                        error = %error_text,
                        "email permanently failed"
                    );
                } else {
                    let retry_at = next_attempt_at(attempt);
                    sqlx::query(
                        r#"
                        UPDATE email_outbox
                        SET status = 'queued', locked_at = NULL, last_error = $2,
                            next_attempt_at = $3, updated_at = NOW()
                        WHERE id = $1
                        "#,
                    )
                    .bind(row.id)
                    .bind(&error_text)
                    .bind(retry_at)
                    .execute(pool)
                    .await?;
                    report.retried += 1;
                    tracing::warn!(
                        outbox_id = %row.id,
                        template = %row.template_key,
                        attempt,
                        error = %error_text,
                        "email send failed; scheduled retry"
                    );
                }
            }
        }
    }

    Ok(report)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn test_config() -> Config {
        Config {
            app_env: "test".into(),
            app_port: 0,
            app_timezone: "Australia/Sydney".parse().unwrap(),
            app_base_url: "http://localhost:3000".into(),
            database_url: String::new(),
            run_migrations: false,
            session_cookie_name: "test_session".into(),
            session_ttl_hours: 1,
            cookie_secure: false,
            cors_allowed_origins: vec![],
            seed_admin_name: "Test".into(),
            seed_admin_email: "test@example.com".into(),
            seed_admin_password: "TestPass!123".into(),
            email_provider: EmailProvider::Resend,
            email_from_name: "Sydney Care Services".into(),
            email_from_address: "no-reply@sydneycare.local".into(),
            email_reply_to: "hello@sydneycare.local".into(),
            staff_notification_email: "hello@sydneycare.local".into(),
            resend_api_key: None,
            smtp_host: "127.0.0.1".into(),
            smtp_port: 1025,
            smtp_username: None,
            smtp_password: None,
            smtp_starttls: false,
            email_worker_poll_seconds: 1,
            email_max_attempts: 5,
        }
    }

    #[test]
    fn backoff_grows_with_attempts() {
        assert_eq!(backoff_seconds(1), 30);
        assert_eq!(backoff_seconds(2), 120);
        assert_eq!(backoff_seconds(3), 600);
        assert_eq!(backoff_seconds(4), 1800);
        assert_eq!(backoff_seconds(5), 7200);
        assert_eq!(backoff_seconds(9), 7200);
    }

    #[test]
    fn all_templates_render_and_escape_user_content() {
        let config = test_config();
        let payload = serde_json::json!({
            "reference": "REF-2042",
            "client_name": "<b>Margaret</b>",
            "service": "Personal Care Assistance",
            "suburb": "Randwick",
            "status": "in_review",
            "status_label": "In review",
            "coordinator_name": "Amara Okafor",
            "message": "Hello <script>alert(1)</script>",
            "first_name": "Jane",
            "carer": "Ngozi Eze",
            "date_label": "Monday, 28 December",
            "time_label": "12:30 pm",
            "duration_label": "2 hr",
            "phone": "+61 400 000 000",
            "email": "jane@example.com",
            "referrer": "Self-referral",
            "note": "Some notes",
            "name": "Jane Doe",
            "is_appointment_request": false,
        });

        for template in [
            "referral_received",
            "appointment_request_received",
            "referral_status_updated",
            "referral_reply",
            "appointment_confirmed",
            "contact_received",
            "newsletter_subscribed",
            "staff_new_referral",
            "staff_contact_message",
        ] {
            let rendered = render_template(template, &payload, &config)
                .unwrap_or_else(|err| panic!("template {template} failed: {err}"));
            assert!(rendered.html.contains("Sydney Care Services"));
            assert!(rendered.html.contains("hello@sydneycare.local"));
            if !template.starts_with("staff_") {
                assert!(rendered.text.contains("Sydney Care Services"));
            }
            assert!(!rendered.html.contains("<script>alert(1)</script>"));
            assert!(!rendered.html.contains("<b>Margaret</b>"));
            if matches!(
                template,
                "referral_reply" | "contact_received" | "staff_contact_message"
            ) {
                assert!(rendered
                    .html
                    .contains("&lt;script&gt;alert(1)&lt;/script&gt;"));
            }
        }
    }

    #[test]
    fn unknown_template_returns_error() {
        let config = test_config();
        assert!(render_template("not_a_template", &serde_json::json!({}), &config).is_err());
    }

    #[test]
    fn capturing_sender_records_messages() {
        let sender = CapturingSender::new();
        let runtime = tokio::runtime::Runtime::new().unwrap();
        runtime.block_on(async {
            sender
                .send(OutgoingEmail {
                    to_email: "a@example.com".into(),
                    to_name: None,
                    subject: "Subject".into(),
                    html_body: "<p>Hi</p>".into(),
                    text_body: "Hi".into(),
                })
                .await
                .unwrap();
        });
        assert_eq!(sender.messages().len(), 1);
    }

    #[test]
    fn resend_sender_requires_api_key() {
        let config = test_config();
        let error = ResendSender::from_config(&config)
            .err()
            .expect("missing RESEND_API_KEY should fail");
        assert!(error.to_string().contains("RESEND_API_KEY"));
    }

    #[tokio::test]
    async fn resend_sender_posts_email_to_api() {
        use axum::extract::State;
        use axum::http::{HeaderMap, StatusCode};
        use axum::routing::post;
        use axum::{Json, Router};
        use std::sync::Arc;

        type Captured = Arc<Mutex<Option<(Option<String>, Value)>>>;

        async fn capture(
            State(captured): State<Captured>,
            headers: HeaderMap,
            Json(body): Json<Value>,
        ) -> (StatusCode, Json<Value>) {
            let authorization = headers
                .get("authorization")
                .and_then(|value| value.to_str().ok())
                .map(str::to_string);
            *captured.lock().unwrap() = Some((authorization, body));
            (
                StatusCode::OK,
                Json(serde_json::json!({ "id": "email_test_123" })),
            )
        }

        let captured: Captured = Arc::new(Mutex::new(None));
        let app = Router::new()
            .route("/emails", post(capture))
            .with_state(captured.clone());
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let address = listener.local_addr().unwrap();
        let server = tokio::spawn(async move {
            axum::serve(listener, app).await.unwrap();
        });

        let client = reqwest::Client::builder().no_proxy().build().unwrap();
        let sender = ResendSender::new(
            "re_test_key".into(),
            format!("http://{address}/emails"),
            "Sydney Care Services <no-reply@example.com>".into(),
            Some("hello@example.com".into()),
            client,
        );

        sender
            .send(OutgoingEmail {
                to_email: "jane@example.com".into(),
                to_name: Some("Jane Doe".into()),
                subject: "We received your referral".into(),
                html_body: "<p>Hello</p>".into(),
                text_body: "Hello".into(),
            })
            .await
            .unwrap();

        server.abort();
        let (authorization, payload) = captured.lock().unwrap().clone().unwrap();
        assert_eq!(authorization.as_deref(), Some("Bearer re_test_key"));
        assert_eq!(
            payload["from"],
            "Sydney Care Services <no-reply@example.com>"
        );
        assert_eq!(payload["to"], "Jane Doe <jane@example.com>");
        assert_eq!(payload["subject"], "We received your referral");
        assert_eq!(payload["html"], "<p>Hello</p>");
        assert_eq!(payload["text"], "Hello");
        assert_eq!(payload["reply_to"], "hello@example.com");
    }

    #[tokio::test]
    async fn resend_sender_surfaces_api_error() {
        use axum::http::StatusCode;
        use axum::routing::post;
        use axum::{Json, Router};

        async fn reject() -> (StatusCode, Json<Value>) {
            (
                StatusCode::UNPROCESSABLE_ENTITY,
                Json(serde_json::json!({
                    "statusCode": 422,
                    "name": "validation_error",
                    "message": "The from address is not verified"
                })),
            )
        }

        let app = Router::new().route("/emails", post(reject));
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let address = listener.local_addr().unwrap();
        let server = tokio::spawn(async move {
            axum::serve(listener, app).await.unwrap();
        });

        let client = reqwest::Client::builder().no_proxy().build().unwrap();
        let sender = ResendSender::new(
            "re_test_key".into(),
            format!("http://{address}/emails"),
            "Sydney Care Services <no-reply@example.com>".into(),
            None,
            client,
        );

        let error = sender
            .send(OutgoingEmail {
                to_email: "jane@example.com".into(),
                to_name: None,
                subject: "Subject".into(),
                html_body: "<p>Hello</p>".into(),
                text_body: "Hello".into(),
            })
            .await
            .expect_err("422 response should fail");

        server.abort();
        let message = error.to_string();
        assert!(message.contains("Resend API error (422)"));
        assert!(message.contains("The from address is not verified"));
    }
}
