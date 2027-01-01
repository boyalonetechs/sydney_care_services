use crate::config::Config;
use crate::domain::is_valid_email;
use anyhow::{anyhow, Context, Result};
use async_trait::async_trait;
use chrono::{Duration as ChronoDuration, Utc};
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

fn format_mailbox(name: Option<&str>, address: &str) -> String {
    let address = address.trim();
    match name.map(str::trim).filter(|name| !name.is_empty()) {
        Some(name) => {
            let display: String = name
                .chars()
                .filter(|character| !matches!(character, '\r' | '\n' | '<' | '>'))
                .collect();
            if display.trim().is_empty() {
                address.to_string()
            } else {
                format!("{} <{}>", display.trim(), address)
            }
        }
        None => address.to_string(),
    }
}

fn valid_address(value: &str) -> Option<String> {
    let trimmed = value.trim();
    if is_valid_email(trimmed) {
        Some(trimmed.to_string())
    } else {
        None
    }
}

impl ResendSender {
    pub fn from_config(config: &Config) -> Result<Self> {
        let api_key = config
            .resend_api_key
            .as_deref()
            .map(str::trim)
            .filter(|key| !key.is_empty())
            .ok_or_else(|| anyhow!("RESEND_API_KEY is required for email delivery"))?
            .to_string();

        let from_address = valid_address(&config.email_from_address)
            .ok_or_else(|| anyhow!("EMAIL_FROM_ADDRESS must be a valid email address"))?;
        let from = format_mailbox(Some(&config.email_from_name), &from_address);

        let reply_to = valid_address(&config.email_reply_to);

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
        let to_address = valid_address(&message.to_email)
            .ok_or_else(|| anyhow!("invalid recipient address {}", message.to_email))?;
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
    Ok(Box::new(ResendSender::from_config(config)?))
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
        "referral_received" => {
            let heading = "We've received your referral".to_string();
            let rows = vec![
                ("Reference", reference.clone()),
                ("Client", client_name.clone()),
                ("Service", service.clone()),
                ("Location", field(payload, "suburb")),
            ];
            let intro = "Thank you for contacting Sydney Care Services. We've received your referral and our care team will review it within one business day.";
            let next = "A coordinator will review the needs described and contact you using the details provided to confirm the next steps.";
            let inner = format!(
                "{}{}{}{}",
                paragraph(intro),
                detail_rows(&rows),
                paragraph(next),
                cta_button("Visit Sydney Care Services", &base)
            );
            let mut text = format!(
                "{heading}\n\n{intro}\n\nReference: {reference}\nClient: {client_name}\nService: {service}\n"
            );
            let suburb = field(payload, "suburb");
            if !suburb.is_empty() {
                text.push_str(&format!("Location: {suburb}\n"));
            }
            text.push_str(&format!(
                "\n{next}\n\n{base}\n\nWarm regards,\nThe Sydney Care Services team\n"
            ));
            Ok(RenderedEmail {
                html: html_shell(config, &heading, &inner),
                text,
            })
        }
        "appointment_request_received" => {
            let date_label = field(payload, "date_label");
            let time_label = field(payload, "time_label");
            let duration_label = field(payload, "duration_label");
            let phone = field(payload, "phone");
            let heading = "We've received your appointment request".to_string();
            let intro = if date_label.is_empty() {
                "Thank you for booking with Sydney Care Services. We've received your appointment request and our care team will review it shortly.".to_string()
            } else {
                format!(
                    "Thank you for booking with Sydney Care Services. We've received your request for {service} on {date_label} at {time_label} ({duration_label}). Your booking is pending confirmation."
                )
            };
            let next = "A coordinator will contact you using the details provided to confirm your visit and answer any questions.";
            let mut rows = vec![
                ("Client", client_name.clone()),
                ("Service", service.clone()),
            ];
            if !date_label.is_empty() {
                rows.push(("Preferred day", date_label.clone()));
            }
            if !time_label.is_empty() {
                rows.push(("Preferred time", time_label.clone()));
            }
            if !duration_label.is_empty() {
                rows.push(("Visit length", duration_label.clone()));
            }
            if !phone.is_empty() {
                rows.push(("Phone", phone.clone()));
            }
            let suburb = field(payload, "suburb");
            if !suburb.is_empty() {
                rows.push(("Location", suburb.clone()));
            }
            let note = field(payload, "note");
            let inner = format!(
                "{}{}{}{}{}",
                paragraph(&intro),
                detail_rows(&rows),
                if note.is_empty() {
                    String::new()
                } else {
                    quote_block(&note)
                },
                paragraph(next),
                cta_button("Visit Sydney Care Services", &base)
            );
            let mut text =
                format!("{heading}\n\n{intro}\n\nClient: {client_name}\nService: {service}\n");
            if !date_label.is_empty() {
                text.push_str(&format!("Preferred day: {date_label}\n"));
            }
            if !time_label.is_empty() {
                text.push_str(&format!("Preferred time: {time_label}\n"));
            }
            if !duration_label.is_empty() {
                text.push_str(&format!("Visit length: {duration_label}\n"));
            }
            if !phone.is_empty() {
                text.push_str(&format!("Phone: {phone}\n"));
            }
            if !suburb.is_empty() {
                text.push_str(&format!("Location: {suburb}\n"));
            }
            if !note.is_empty() {
                text.push_str(&format!("Notes:\n{note}\n"));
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
                ("Location", field(payload, "suburb")),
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
                "{heading}\n\n{intro}\n\nClient: {client_name}\nService: {service}\nCarer: {}\nDate: {date_label}\nTime: {time_label}\nDuration: {}\nLocation: {}\n\n{note}\n\n{base}/contact\n\nWarm regards,\nThe Sydney Care Services team\n",
                field(payload, "carer"),
                field(payload, "duration_label"),
                field(payload, "suburb"),
            );
            Ok(RenderedEmail {
                html: html_shell(config, &heading, &inner),
                text,
            })
        }
        "appointment_rejected" => {
            let heading = "Update on your appointment request".to_string();
            let date_label = field(payload, "date_label");
            let time_label = field(payload, "time_label");
            let duration_label = field(payload, "duration_label");
            let suburb = field(payload, "suburb");
            let reason = field(payload, "reason");
            let intro = format!(
                "Thank you for your patience while we reviewed your appointment request for {service} on {date_label} at {time_label}. Unfortunately, we are unable to confirm this appointment at this time."
            );
            let mut rows = vec![
                ("Client", client_name.clone()),
                ("Service", service.clone()),
                ("Requested date", date_label.clone()),
                ("Requested time", time_label.clone()),
                ("Duration", duration_label.clone()),
            ];
            if !suburb.is_empty() {
                rows.push(("Location", suburb.clone()));
            }
            let next = "If you would like to discuss other times or support options, please contact our care team and we will be happy to help.";
            let inner = format!(
                "{}{}{}{}{}{}",
                paragraph(&intro),
                detail_rows(&rows),
                paragraph("Reason"),
                quote_block(&reason),
                paragraph(next),
                cta_button("Contact Sydney Care Services", &format!("{base}/contact"))
            );
            let mut text = format!(
                "{heading}\n\n{intro}\n\nClient: {client_name}\nService: {service}\nRequested date: {date_label}\nRequested time: {time_label}\nDuration: {duration_label}\n"
            );
            if !suburb.is_empty() {
                text.push_str(&format!("Location: {suburb}\n"));
            }
            text.push_str(&format!(
                "\nReason:\n{reason}\n\n{next}\n\n{base}/contact\n\nWarm regards,\nThe Sydney Care Services team\n"
            ));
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
                ("Location", field(payload, "suburb")),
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
                "{heading}\n\nReference: {reference}\nClient: {client_name}\nPhone: {}\nEmail: {}\nService: {service}\nLocation: {}\nReferrer: {}\n\nNotes:\n{note}\n",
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
        "staff_new_appointment" => {
            let heading = "New appointment booking".to_string();
            let date_label = field(payload, "date_label");
            let time_label = field(payload, "time_label");
            let duration_label = field(payload, "duration_label");
            let phone = field(payload, "phone");
            let email = field(payload, "email");
            let rows = vec![
                ("Client", client_name.clone()),
                ("Phone", phone.clone()),
                ("Email", email.clone()),
                ("Service", service.clone()),
                ("Preferred day", date_label.clone()),
                ("Preferred time", time_label.clone()),
                ("Visit length", duration_label.clone()),
                ("Location", field(payload, "suburb")),
            ];
            let note = field(payload, "note");
            let inner = format!(
                "{}{}{}",
                paragraph("A new appointment booking has arrived through the Sydney Care website. It is pending confirmation."),
                detail_rows(&rows),
                if note.is_empty() {
                    String::new()
                } else {
                    format!(
                        "<p style=\"margin:0 0 8px 0;font-size:12px;letter-spacing:0.04em;text-transform:uppercase;color:#667085;\">Notes</p>{}",
                        quote_block(&note)
                    )
                }
            );
            let text = format!(
                "{heading}\n\nClient: {client_name}\nPhone: {phone}\nEmail: {email}\nService: {service}\nPreferred day: {date_label}\nPreferred time: {time_label}\nVisit length: {duration_label}\nLocation: {}\n\nNotes:\n{note}\n",
                field(payload, "suburb"),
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
        "portal_verify_email" => {
            let first_name = field(payload, "first_name");
            let verify_url = field(payload, "verify_url");
            let expires_hours = field(payload, "expires_hours");
            let heading = "Confirm your email address".to_string();
            let greeting = if first_name.is_empty() {
                "Hello,".to_string()
            } else {
                format!("Hi {first_name},")
            };
            let intro = "Thanks for creating a Sydney Care client portal account. Please confirm your email address so we can activate your account and link it securely to your care record.";
            let mut rows = vec![];
            if !expires_hours.is_empty() {
                rows.push(("Link expires", format!("In {expires_hours} hours")));
            }
            let note =
                "If you didn't request a client portal account, you can safely ignore this email.";
            let inner = format!(
                "{}{}{}{}{}{}",
                paragraph(&greeting),
                paragraph(intro),
                detail_rows(&rows),
                cta_button("Verify my email", &verify_url),
                paragraph(
                    "If the button doesn't work, copy and paste the link below into your browser:"
                ),
                paragraph(&verify_url)
            );
            let inner = format!("{}{}", inner, paragraph(note));
            let text = format!(
                "{heading}\n\n{greeting}\n\n{intro}\n\nVerify your email: {verify_url}\n\n{note}\n\nWarm regards,\nThe Sydney Care Services team\n"
            );
            Ok(RenderedEmail {
                html: html_shell(config, &heading, &inner),
                text,
            })
        }
        "portal_account_exists" => {
            let first_name = field(payload, "first_name");
            let login_url = field(payload, "login_url");
            let reset_url = field(payload, "reset_url");
            let heading = "You already have a client portal account".to_string();
            let greeting = if first_name.is_empty() {
                "Hello,".to_string()
            } else {
                format!("Hi {first_name},")
            };
            let intro = "An account already exists for this email address on the Sydney Care client portal. You can sign in to view your visits and contact details.";
            let note =
                format!("If you've forgotten your password, you can reset it at {reset_url}.");
            let inner = format!(
                "{}{}{}{}",
                paragraph(&greeting),
                paragraph(intro),
                cta_button("Sign in to your portal", &login_url),
                paragraph(&note)
            );
            let text = format!(
                "{heading}\n\n{greeting}\n\n{intro}\n\nSign in: {login_url}\n\n{note}\n\nWarm regards,\nThe Sydney Care Services team\n"
            );
            Ok(RenderedEmail {
                html: html_shell(config, &heading, &inner),
                text,
            })
        }
        "portal_welcome" => {
            let first_name = field(payload, "first_name");
            let portal_url = field(payload, "portal_url");
            let heading = "Welcome to your client portal".to_string();
            let greeting = if first_name.is_empty() {
                "Hello,".to_string()
            } else {
                format!("Hi {first_name},")
            };
            let intro = "Your email address is confirmed and your Sydney Care client portal is ready. From your portal you can review upcoming and past visits, request a reschedule or cancellation, and keep your contact details up to date.";
            let privacy = "Your portal is private to you. We'll never show internal care notes in the portal.";
            let inner = format!(
                "{}{}{}{}{}",
                paragraph(&greeting),
                paragraph(intro),
                cta_button("Open your portal", &portal_url),
                paragraph(privacy),
                sign_off()
            );
            let text = format!(
                "{heading}\n\n{greeting}\n\n{intro}\n\nOpen your portal: {portal_url}\n\n{privacy}\n\nWarm regards,\nThe Sydney Care Services team\n"
            );
            Ok(RenderedEmail {
                html: html_shell(config, &heading, &inner),
                text,
            })
        }
        "portal_password_reset" => {
            let first_name = field(payload, "first_name");
            let reset_url = field(payload, "reset_url");
            let expires_minutes = field(payload, "expires_minutes");
            let heading = "Reset your password".to_string();
            let greeting = if first_name.is_empty() {
                "Hello,".to_string()
            } else {
                format!("Hi {first_name},")
            };
            let intro = "We received a request to reset the password for your Sydney Care client portal account. Choose a new password using the link below.";
            let mut rows = vec![];
            if !expires_minutes.is_empty() {
                rows.push(("Link expires", format!("In {expires_minutes} minutes")));
            }
            let note = "If you didn't request a password reset, you can ignore this email and your password will stay the same.";
            let inner = format!(
                "{}{}{}{}{}",
                paragraph(&greeting),
                paragraph(intro),
                detail_rows(&rows),
                cta_button("Choose a new password", &reset_url),
                paragraph(note)
            );
            let inner = format!("{}{}", inner, paragraph(&format!("If the button doesn't work, copy and paste this link into your browser: {reset_url}")));
            let text = format!(
                "{heading}\n\n{greeting}\n\n{intro}\n\nReset your password: {reset_url}\n\n{note}\n\nWarm regards,\nThe Sydney Care Services team\n"
            );
            Ok(RenderedEmail {
                html: html_shell(config, &heading, &inner),
                text,
            })
        }
        "portal_change_request_received" => {
            let first_name = field(payload, "first_name");
            let kind = field(payload, "kind");
            let service = field(payload, "service");
            let carer = field(payload, "carer");
            let date_label = field(payload, "date_label");
            let time_label = field(payload, "time_label");
            let duration_label = field(payload, "duration_label");
            let preferred_date_label = field(payload, "preferred_date_label");
            let preferred_time_label = field(payload, "preferred_time_label");
            let note = field(payload, "note");
            let portal_url = field(payload, "portal_url");
            let is_reschedule = kind == "reschedule";
            let heading = if is_reschedule {
                "We've received your reschedule request".to_string()
            } else {
                "We've received your cancellation request".to_string()
            };
            let greeting = if first_name.is_empty() {
                "Hello,".to_string()
            } else {
                format!("Hi {first_name},")
            };
            let intro = if is_reschedule {
                format!(
                    "We've received your request to move your {service} visit currently scheduled for {date_label} at {time_label}."
                )
            } else {
                format!(
                    "We've received your request to cancel your {service} visit scheduled for {date_label} at {time_label}."
                )
            };
            let rows = vec![
                ("Service", service.clone()),
                ("Current date", date_label.clone()),
                ("Current time", time_label.clone()),
                ("Duration", duration_label.clone()),
                ("Carer", carer.clone()),
                ("Preferred date", preferred_date_label.clone()),
                ("Preferred time", preferred_time_label.clone()),
            ];
            let next = "Our care team will review your request and contact you to confirm the change. Your visit remains as scheduled in the meantime.";
            let inner = format!(
                "{}{}{}{}{}{}",
                paragraph(&greeting),
                paragraph(&intro),
                detail_rows(&rows),
                if note.is_empty() {
                    String::new()
                } else {
                    quote_block(&note)
                },
                paragraph(next),
                cta_button("View your appointments", &portal_url)
            );
            let mut text = format!(
                "{heading}\n\n{greeting}\n\n{intro}\n\nService: {service}\nCurrent date: {date_label}\nCurrent time: {time_label}\nDuration: {duration_label}\nCarer: {carer}\n"
            );
            if !preferred_date_label.is_empty() {
                text.push_str(&format!("Preferred date: {preferred_date_label}\n"));
            }
            if !preferred_time_label.is_empty() {
                text.push_str(&format!("Preferred time: {preferred_time_label}\n"));
            }
            if !note.is_empty() {
                text.push_str(&format!("\nYour note:\n{note}\n"));
            }
            text.push_str(&format!(
                "\n{next}\n\n{portal_url}\n\nWarm regards,\nThe Sydney Care Services team\n"
            ));
            Ok(RenderedEmail {
                html: html_shell(config, &heading, &inner),
                text,
            })
        }
        "portal_cancellation_confirmed" => {
            let first_name = field(payload, "first_name");
            let service = field(payload, "service");
            let carer = field(payload, "carer");
            let date_label = field(payload, "date_label");
            let time_label = field(payload, "time_label");
            let portal_url = field(payload, "portal_url");
            let heading = "Your visit has been cancelled".to_string();
            let greeting = if first_name.is_empty() {
                "Hello,".to_string()
            } else {
                format!("Hi {first_name},")
            };
            let intro = format!(
                "This confirms that your {service} visit on {date_label} at {time_label} has been cancelled."
            );
            let rows = vec![
                ("Service", service.clone()),
                ("Carer", carer.clone()),
                ("Date", date_label.clone()),
                ("Time", time_label.clone()),
            ];
            let note = "If you did not expect this cancellation, please contact our team as soon as possible so we can help.";
            let inner = format!(
                "{}{}{}{}{}",
                paragraph(&greeting),
                paragraph(&intro),
                detail_rows(&rows),
                paragraph(note),
                cta_button("View your appointments", &portal_url)
            );
            let text = format!(
                "{heading}\n\n{greeting}\n\n{intro}\n\nService: {service}\nCarer: {carer}\nDate: {date_label}\nTime: {time_label}\n\n{note}\n\n{portal_url}\n\nWarm regards,\nThe Sydney Care Services team\n"
            );
            Ok(RenderedEmail {
                html: html_shell(config, &heading, &inner),
                text,
            })
        }
        "portal_reschedule_confirmed" => {
            let first_name = field(payload, "first_name");
            let service = field(payload, "service");
            let carer = field(payload, "carer");
            let previous_date_label = field(payload, "previous_date_label");
            let previous_time_label = field(payload, "previous_time_label");
            let new_date_label = field(payload, "new_date_label");
            let new_time_label = field(payload, "new_time_label");
            let duration_label = field(payload, "duration_label");
            let suburb = field(payload, "suburb");
            let portal_url = field(payload, "portal_url");
            let heading = "Your visit has been rescheduled".to_string();
            let greeting = if first_name.is_empty() {
                "Hello,".to_string()
            } else {
                format!("Hi {first_name},")
            };
            let intro = format!(
                "This confirms your {service} visit has been moved from {previous_date_label} at {previous_time_label} to {new_date_label} at {new_time_label}."
            );
            let rows = vec![
                ("Service", service.clone()),
                ("Carer", carer.clone()),
                ("New date", new_date_label.clone()),
                ("New time", new_time_label.clone()),
                ("Duration", duration_label.clone()),
                ("Location", suburb.clone()),
            ];
            let note = "If the new time doesn't suit, you can request another change from your portal or contact our team.";
            let inner = format!(
                "{}{}{}{}{}",
                paragraph(&greeting),
                paragraph(&intro),
                detail_rows(&rows),
                paragraph(note),
                cta_button("View your appointments", &portal_url)
            );
            let text = format!(
                "{heading}\n\n{greeting}\n\n{intro}\n\nService: {service}\nCarer: {carer}\nNew date: {new_date_label}\nNew time: {new_time_label}\nDuration: {duration_label}\nLocation: {suburb}\n\n{note}\n\n{portal_url}\n\nWarm regards,\nThe Sydney Care Services team\n"
            );
            Ok(RenderedEmail {
                html: html_shell(config, &heading, &inner),
                text,
            })
        }
        "portal_change_declined" => {
            let first_name = field(payload, "first_name");
            let kind_label = field(payload, "kind_label");
            let service = field(payload, "service");
            let date_label = field(payload, "date_label");
            let time_label = field(payload, "time_label");
            let portal_url = field(payload, "portal_url");
            let heading = "Update on your change request".to_string();
            let greeting = if first_name.is_empty() {
                "Hello,".to_string()
            } else {
                format!("Hi {first_name},")
            };
            let intro = format!(
                "We've reviewed your {} request for your {service} visit on {date_label} at {time_label}. Unfortunately we're unable to apply this change, and your visit remains scheduled as planned.",
                kind_label.to_lowercase()
            );
            let rows = vec![
                ("Service", service.clone()),
                ("Date", date_label.clone()),
                ("Time", time_label.clone()),
            ];
            let note =
                "Please contact our team if you'd like to discuss other options or another time.";
            let inner = format!(
                "{}{}{}{}{}",
                paragraph(&greeting),
                paragraph(&intro),
                detail_rows(&rows),
                paragraph(note),
                cta_button("View your appointments", &portal_url)
            );
            let text = format!(
                "{heading}\n\n{greeting}\n\n{intro}\n\nService: {service}\nDate: {date_label}\nTime: {time_label}\n\n{note}\n\n{portal_url}\n\nWarm regards,\nThe Sydney Care Services team\n"
            );
            Ok(RenderedEmail {
                html: html_shell(config, &heading, &inner),
                text,
            })
        }
        "staff_change_request" => {
            let kind_label = field(payload, "kind_label");
            let preferred_date_label = field(payload, "preferred_date_label");
            let preferred_time_label = field(payload, "preferred_time_label");
            let note = field(payload, "note");
            let heading = "Appointment change request".to_string();
            let rows = vec![
                ("Client", field(payload, "client_name")),
                ("Phone", field(payload, "phone")),
                ("Email", field(payload, "email")),
                ("Service", field(payload, "service")),
                ("Request", kind_label.clone()),
                ("Current date", field(payload, "date_label")),
                ("Current time", field(payload, "time_label")),
                ("Preferred date", preferred_date_label.clone()),
                ("Preferred time", preferred_time_label.clone()),
            ];
            let inner = format!(
                "{}{}{}{}",
                paragraph("A client has requested a change to an upcoming visit through the client portal."),
                detail_rows(&rows),
                if note.is_empty() {
                    String::new()
                } else {
                    quote_block(&note)
                },
                paragraph("Review and resolve this request from the admin Appointments view.")
            );
            let text = format!(
                "{heading}\n\nClient: {}\nPhone: {}\nEmail: {}\nService: {}\nRequest: {kind_label}\nCurrent date: {}\nCurrent time: {}\nPreferred date: {preferred_date_label}\nPreferred time: {preferred_time_label}\n\nNotes:\n{note}\n",
                field(payload, "client_name"),
                field(payload, "phone"),
                field(payload, "email"),
                field(payload, "service"),
                field(payload, "date_label"),
                field(payload, "time_label"),
            );
            Ok(RenderedEmail {
                html: html_shell(config, &heading, &inner),
                text,
            })
        }
        "portal_appointment_reminder" => {
            let first_name = field(payload, "first_name");
            let service = field(payload, "service");
            let carer = field(payload, "carer");
            let date_label = field(payload, "date_label");
            let time_label = field(payload, "time_label");
            let duration_label = field(payload, "duration_label");
            let suburb = field(payload, "suburb");
            let portal_url = field(payload, "portal_url");
            let heading = "A reminder about your upcoming visit".to_string();
            let greeting = if first_name.is_empty() {
                "Hello,".to_string()
            } else {
                format!("Hi {first_name},")
            };
            let intro = format!(
                "This is a friendly reminder of your upcoming Sydney Care visit on {date_label} at {time_label}."
            );
            let rows = vec![
                ("Service", service.clone()),
                ("Carer", carer.clone()),
                ("Date", date_label.clone()),
                ("Time", time_label.clone()),
                ("Duration", duration_label.clone()),
                ("Location", suburb.clone()),
            ];
            let note = "If you need to change this visit, you can request a reschedule or cancellation from your portal.";
            let inner = format!(
                "{}{}{}{}{}{}",
                paragraph(&greeting),
                paragraph(&intro),
                detail_rows(&rows),
                paragraph(note),
                cta_button("View your appointments", &portal_url),
                sign_off()
            );
            let text = format!(
                "{heading}\n\n{greeting}\n\n{intro}\n\nService: {service}\nCarer: {carer}\nDate: {date_label}\nTime: {time_label}\nDuration: {duration_label}\nLocation: {suburb}\n\n{note}\n\n{portal_url}\n\nWarm regards,\nThe Sydney Care Services team\n"
            );
            Ok(RenderedEmail {
                html: html_shell(config, &heading, &inner),
                text,
            })
        }
        "team_invitation" => {
            let name = field(payload, "name");
            let role = field(payload, "role");
            let invite_url = field(payload, "invite_url");
            let expires_hours = field(payload, "expires_hours");
            let heading = "You're invited to join the Sydney Care team".to_string();
            let greeting = if name.is_empty() {
                "Hello,".to_string()
            } else {
                format!("Hi {name},")
            };
            let intro = if role.is_empty() {
                "You've been invited to join Sydney Care Services on our care team.".to_string()
            } else {
                format!(
                    "You've been invited to join Sydney Care Services as {role}."
                )
            };
            let next = "Accept this invitation to create your password, then sign in to your team dashboard to review appointments assigned to you and accept or decline them.";
            let mut rows = Vec::new();
            if !role.is_empty() {
                rows.push(("Role", role.clone()));
            }
            if !expires_hours.is_empty() {
                rows.push(("Invitation expires", format!("{expires_hours} hours")));
            }
            let inner = format!(
                "{}{}{}{}{}{}",
                paragraph(&greeting),
                paragraph(&intro),
                if rows.is_empty() {
                    String::new()
                } else {
                    detail_rows(&rows)
                },
                paragraph(next),
                cta_button("Accept invitation", &invite_url),
                paragraph("This invitation link can only be used once. If you weren't expecting this email, you can ignore it.")
            );
            let mut text = format!(
                "{heading}\n\n{greeting}\n\n{intro}\n\n"
            );
            if !role.is_empty() {
                text.push_str(&format!("Role: {role}\n"));
            }
            if !expires_hours.is_empty() {
                text.push_str(&format!("Invitation expires: {expires_hours} hours\n"));
            }
            text.push_str(&format!(
                "\n{next}\n\n{invite_url}\n\nThis invitation link can only be used once. If you weren't expecting this email, you can ignore it.\n\nWarm regards,\nThe Sydney Care Services team\n"
            ));
            Ok(RenderedEmail {
                html: html_shell(config, &heading, &inner),
                text,
            })
        }
        "appointment_cancelled_notice" => {
            let date_label = field(payload, "date_label");
            let time_label = field(payload, "time_label");
            let duration_label = field(payload, "duration_label");
            let suburb = field(payload, "suburb");
            let heading = "Update on your appointment".to_string();
            let intro = format!(
                "We're sorry, but your upcoming visit for {service} on {date_label} at {time_label} can no longer go ahead as scheduled."
            );
            let mut rows = vec![
                ("Client", client_name.clone()),
                ("Service", service.clone()),
                ("Date", date_label.clone()),
                ("Time", time_label.clone()),
                ("Duration", duration_label.clone()),
            ];
            if !suburb.is_empty() {
                rows.push(("Location", suburb.clone()));
            }
            let next = "Our care team will be in touch to discuss alternative arrangements. If you have any questions, please contact us.";
            let inner = format!(
                "{}{}{}{}",
                paragraph(&intro),
                detail_rows(&rows),
                paragraph(next),
                cta_button("Contact Sydney Care Services", &format!("{base}/contact"))
            );
            let mut text = format!(
                "{heading}\n\n{intro}\n\nClient: {client_name}\nService: {service}\nDate: {date_label}\nTime: {time_label}\nDuration: {duration_label}\n"
            );
            if !suburb.is_empty() {
                text.push_str(&format!("Location: {suburb}\n"));
            }
            text.push_str(&format!(
                "\n{next}\n\n{base}/contact\n\nWarm regards,\nThe Sydney Care Services team\n"
            ));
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
            client_session_cookie_name: "test_client_session".into(),
            client_session_ttl_hours: 24,
            client_verification_ttl_hours: 48,
            client_password_reset_ttl_minutes: 60,
            team_session_cookie_name: "sydney_team_session".into(),
            team_session_ttl_hours: 24,
            team_invitation_ttl_hours: 72,
            appointment_reminders_enabled: false,
            appointment_reminder_hours: 24,
            cors_allowed_origins: vec![],
            seed_admin_name: "Test".into(),
            seed_admin_email: "test@example.com".into(),
            seed_admin_password: "TestPass!123".into(),
            email_from_name: "Sydney Care Services".into(),
            email_from_address: "no-reply@sydneycare.local".into(),
            email_reply_to: "hello@sydneycare.local".into(),
            staff_notification_email: "hello@sydneycare.local".into(),
            resend_api_key: None,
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
            "verify_url": "http://localhost:3000/portal/verify?token=test",
            "login_url": "http://localhost:3000/portal/login",
            "reset_url": "http://localhost:3000/portal/reset-password?token=test",
            "portal_url": "http://localhost:3000/portal",
            "invite_url": "http://localhost:3000/team/accept?token=test",
            "role": "Support Worker",
            "expires_hours": 48,
            "expires_minutes": 60,
            "kind": "reschedule",
            "kind_label": "Reschedule",
            "preferred_date_label": "Tuesday, 6 January",
            "preferred_time_label": "2:00 pm",
            "previous_date_label": "Monday, 5 January",
            "previous_time_label": "10:00 am",
            "new_date_label": "Tuesday, 6 January",
            "new_time_label": "2:00 pm",
            "reason": "No carer is available for this time.",
        });

        for template in [
            "referral_received",
            "appointment_request_received",
            "referral_status_updated",
            "referral_reply",
            "appointment_confirmed",
            "appointment_rejected",
            "appointment_cancelled_notice",
            "team_invitation",
            "contact_received",
            "newsletter_subscribed",
            "staff_new_referral",
            "staff_new_appointment",
            "staff_contact_message",
            "portal_verify_email",
            "portal_account_exists",
            "portal_welcome",
            "portal_password_reset",
            "portal_change_request_received",
            "portal_cancellation_confirmed",
            "portal_reschedule_confirmed",
            "portal_change_declined",
            "staff_change_request",
            "portal_appointment_reminder",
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
            if template == "portal_verify_email" {
                assert!(rendered.text.contains("/portal/verify?token=test"));
            }
            if template == "portal_password_reset" {
                assert!(rendered.text.contains("/portal/reset-password?token=test"));
            }
            if template == "team_invitation" {
                assert!(rendered.text.contains("/team/accept?token=test"));
            }
            if template == "appointment_cancelled_notice" {
                assert!(!rendered.text.contains("No carer is available"));
                assert!(!rendered.html.contains("No carer is available"));
            }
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
