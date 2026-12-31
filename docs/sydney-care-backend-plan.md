# Sydney Care Services — Rust Backend Plan

> **Implementation note:** This document is the original architecture plan. The implemented backend
> keeps the same layering and workflows, but uses real data throughout: seed creates only the
> service/blog catalog, carers and staff; dashboard/service/content metrics are calculated from live
> rows at read time; and the admin also includes a Messages inbox, notification handling and
> appointment scheduling. See [`backend/README.md`](../backend/README.md) for the current routes,
> configuration and behavior.

## 1. Overview

This document describes the backend architecture for the Sydney Care Services Next.js site. The backend will be built in Rust and will replace the mock data and client-side mutations currently powering `/admin`, while also making the public referral and contact forms functional.

### Current state

- Next.js 16.5 App Router frontend with React 19, Tailwind CSS 4, and React Compiler.
- `/admin` is a client-side dashboard backed by mock data:
  - `src/data/admin.ts`
  - `src/data/services.ts`
  - `src/data/blog.ts`
- Admin views: Overview, Referrals, Appointments, Clients, Services, Content.
- Admin mutations (add referral, advance status, confirm appointment, mark notifications read) live in React state and reset on reload.
- Public `/referrals` and `/contact` forms are UI only — they clear on submit and send nothing.
- `/admin` has no authentication.
- No API routes, database, or server-side application code exist.

### Scope decisions

Included:

- Staff-facing admin backend covering all current admin views and actions.
- Authentication and sessions for staff users.
- Public referral intake and contact submissions persisted to the database.
- Transactional email for client/referrer communication (acknowledgements, status updates, coordinator replies, appointment confirmations, contact acknowledgements).
- Read-only admin Clients directory (list, search, filter, summary counts).
- Public read endpoints for services and blog content, with frontend migration planned after admin wiring.

Explicitly excluded for now:

- Client-facing portal/dashboard and client login.
- Full CRUD/admin management of clients (create, edit, archive, detail pages).
- Inbound email parsing (client replies go to a monitored mailbox via `Reply-To`).
- Billing, invoicing, payroll, rostering, or clinical record management.
- Multi-organisation tenancy.

---

## 2. Technology Stack

| Concern | Choice |
| --- | --- |
| Language | Rust 1.98 (already installed) |
| HTTP framework | Axum + Tokio |
| Middleware | Tower, tower-http (CORS, tracing, compression, limits, request IDs) |
| Database | PostgreSQL |
| Data access | SQLx (async, compile-time/runtime checked queries, migrations) |
| Auth | Argon2id password hashing + opaque server-side sessions in Postgres |
| Email delivery | Resend HTTP API via transactional outbox worker |
| Templating | Askama or MiniJinja (HTML + plain-text email templates) |
| Validation | `validator` or `garde` on request DTOs |
| Errors | `thiserror` in domain/infrastructure, consistent JSON envelope |
| Observability | `tracing`, `tracing-subscriber`, request IDs |
| Testing | `cargo test`, `sqlx::test`, Tower `oneshot` API tests |
| Local infrastructure | Docker Compose (PostgreSQL) |

Environment notes:

- `rustc` / `cargo` 1.98.0 available.
- `docker` 29.10.0 and `psql` available.
- A Neon MCP server is configured for hosted PostgreSQL if desired.

---

## 3. Repository Layout

Add the backend as a sibling directory to the existing Next.js project:

```text
/ (Next.js app root)
├── src/                      # Existing frontend
├── backend/
│   ├── Cargo.toml
│   ├── Cargo.lock
│   ├── Dockerfile
│   ├── docker-compose.yml
│   ├── .env.example
│   ├── migrations/
│   │   ├── 0001_init.sql
│   │   ├── 0002_outbox_and_emails.sql
│   │   └── 0003_...sql
│   ├── src/
│   │   ├── main.rs           # API binary: bootstrap, config, graceful shutdown
│   │   ├── lib.rs            # Exposes app builder for tests/workers
│   │   ├── config.rs         # Env parsing + validation
│   │   ├── state.rs          # AppState (PgPool, config, clock)
│   │   ├── error.rs          # AppError + IntoResponse
│   │   ├── router.rs         # Route tree + middleware stack
│   │   ├── domain/
│   │   │   ├── mod.rs
│   │   │   ├── auth.rs
│   │   │   ├── clients.rs
│   │   │   ├── referrals.rs
│   │   │   ├── appointments.rs
│   │   │   ├── services.rs
│   │   │   ├── content.rs
│   │   │   ├── notifications.rs
│   │   │   └── email.rs
│   │   ├── application/
│   │   │   ├── mod.rs
│   │   │   ├── ports.rs      # Repository + EmailSender traits
│   │   │   ├── auth_service.rs
│   │   │   ├── dashboard_service.rs
│   │   │   ├── referral_service.rs
│   │   │   ├── appointment_service.rs
│   │   │   ├── client_service.rs
│   │   │   ├── catalog_service.rs
│   │   │   ├── content_service.rs
│   │   │   ├── notification_service.rs
│   │   │   └── outbox_service.rs
│   │   ├── infrastructure/
│   │   │   ├── mod.rs
│   │   │   ├── db/
│   │   │   │   ├── mod.rs
│   │   │   │   ├── staff_repo.rs
│   │   │   │   ├── session_repo.rs
│   │   │   │   ├── referral_repo.rs
│   │   │   │   ├── appointment_repo.rs
│   │   │   │   ├── client_repo.rs
│   │   │   │   ├── service_repo.rs
│   │   │   │   ├── post_repo.rs
│   │   │   │   ├── notification_repo.rs
│   │   │   │   └── outbox_repo.rs
│   │   │   ├── email/
│   │   │   │   ├── mod.rs
│   │   │   │   ├── sender.rs       # EmailSender trait + Resend adapter
│   │   │   │   ├── capturing.rs    # In-memory sender for tests
│   │   │   │   └── templates/      # HTML + text templates
│   │   │   ├── password.rs
│   │   │   ├── clock.rs
│   │   │   └── dispatch.rs         # Outbox dispatcher loop
│   │   └── api/
│   │       ├── mod.rs
│   │       ├── dto/
│   │       ├── extractors.rs
│   │       ├── handlers/
│   │       └── routes.rs
│   │   ├── bin/
│   │   │   ├── seed.rs       # Idempotent seed from TS mock data
│   │   │   └── worker.rs     # Outbox email worker binary
│   └── tests/
│       ├── auth.rs
│       ├── referrals.rs
│       ├── appointments.rs
│       ├── email_outbox.rs
│       └── common/mod.rs
└── ...
```

---

## 4. Layered Architecture

Dependency direction:

```text
api ──► application ──► domain
 │            │
 └──────► infrastructure ──► domain
```

- `domain` is pure Rust: entities, enums, business rules. No SQLx, no Axum.
- `application` orchestrates use cases and declares repository/email traits (`ports`). It owns transaction boundaries.
- `infrastructure` implements traits with PostgreSQL, Resend email, password hashing, and clock.
- `api` is thin: extract/validate DTOs, call services, map errors to HTTP. No SQL in handlers.

### 4.1 Domain layer

Entities:

- `StaffUser`, `StaffSession`
- `Carer`
- `Service`, `ServiceHelpItem`
- `Client`
- `Referral`, `ReferralEvent`, `ReferralMessage`
- `Appointment`, `AppointmentEvent`
- `BlogPost`
- `Notification`
- `ContactMessage`
- `EmailOutboxEntry`

Enums:

- `StaffRole`: `admin`, `coordinator`
- `ReferralStatus`: `new`, `in_review`, `scheduled`, `active`
- `AppointmentStatus`: `confirmed`, `pending`, `completed`, `cancelled`
- `ClientStatus`: `active`, `new`, `on_hold`
- `PostStatus`: `draft`, `in_review`, `scheduled`, `published`
- `OutboxStatus`: `queued`, `sending`, `sent`, `failed`, `cancelled`

Business rules:

- Referral transitions: `new → in_review → scheduled → active`; invalid jumps return `409 Conflict`.
- Every referral transition writes a `referral_events` audit row.
- Appointment confirmation: `pending → confirmed`; confirming an already-confirmed appointment is a no-op or rejected consistently; completed/cancelled cannot be confirmed.
- Referral reference generation uses a DB sequence (`REF-2041`, `REF-2042`, …) and is collision-safe under concurrency.
- Public referral submission starts in `new`, emits a staff notification, and queues an acknowledgement email if an email was provided.
- Status changes and confirmations enqueue emails transactionally with the state change.
- Emails are skipped (but the action still succeeds) when the recipient has no email on file; reason is logged.

### 4.2 Application layer

Use-case services:

- `AuthService` — login, logout, validate session, current user.
- `DashboardService` — aggregates KPIs, weekly hours, today schedule, recent referrals, service demand, team on shift.
- `ReferralService` — list/search/filter, detail, create (admin + public), advance status, send coordinator reply.
- `AppointmentService` — list by date range/day/status, confirm/update status.
- `ClientService` — read-only list/search/filter + summary counts.
- `CatalogService` — services list/detail with computed stats.
- `ContentService` — published posts, drafts, editorial metrics.
- `NotificationService` — list notifications, mark all/single read.
- `ContactService` — store public contact messages, queue acknowledgement + internal notification.
- `OutboxService` — enqueue email entries within a transaction.

Transaction boundaries live here, for example:

```text
create_referral:
  BEGIN
    allocate ref
    insert referral (status = new)
    insert referral_event
    insert staff notification
    insert email_outbox row (referral_received) if email present
  COMMIT
```

### 4.3 Infrastructure layer

- SQLx repositories implementing application ports.
- SQL migrations embedded with `sqlx::migrate!()` (run on startup via config toggle).
- Password hashing: Argon2id.
- Sessions: 256-bit random token in `HttpOnly`, `Secure` (prod), `SameSite=Lax` cookie; SHA-256 hash stored in `staff_sessions` with expiry and revoked timestamp on logout.
- Clock abstraction for deterministic tests.
- Outbox dispatcher (separate binary) using `FOR UPDATE SKIP LOCKED`.
- Resend sender via HTTP API with timeout, error reporting and local address validation.

### 4.4 API layer

- Versioned prefix: `/api/v1`.
- Consistent JSON error envelope:

```json
{
  "error": {
    "code": "validation_error",
    "message": "One or more fields are invalid.",
    "fields": { "email": "must be a valid email address" }
  }
}
```

Status code mapping:

| Error | HTTP |
| --- | --- |
| Validation | 422 |
| Unauthenticated | 401 |
| Forbidden role | 403 |
| Not found | 404 |
| Invalid state transition / conflict | 409 |
| Rate limited | 429 |
| Internal | 500 |

- Extractors: `AuthStaff`, `RequireAdmin`, validated JSON extractor, pagination/filter extractors.
- Admin routes all require a valid session; `/api/v1/public/*` is unauthenticated and rate-limited.

### 4.5 Cross-cutting concerns

- Config validation at startup (fail fast on missing secrets).
- `tracing` JSON logs in production, pretty logs in development; request IDs propagated.
- Security headers, body size limits, CORS allowlist (or same-origin via Next rewrite).
- Health endpoints: `/health` (liveness), `/ready` (DB connectivity).
- Graceful shutdown on SIGTERM.
- Secrets from env only; `.env` gitignored; `.env.example` committed.

---

## 5. Database Schema

PostgreSQL conventions:

- UUID primary keys (`gen_random_uuid()` or app-generated UUIDv7).
- `timestamptz` for instants; business data stored in UTC.
- Presentation timezone: `Australia/Sydney` (via `chrono-tz`).
- Natural unique keys: `services.slug`, `blog_posts.slug`, `referrals.ref`, `staff_users.email`.
- Indexes on statuses, appointment start time, referral received time, client name/search fields.
- Enums implemented as `TEXT` + `CHECK` constraints (or Postgres enums) for simpler migration/evolution.

### Tables

**staff_users**

- `id uuid pk`
- `name text not null`
- `email citext unique not null`
- `role text not null check (role in ('admin','coordinator'))`
- `password_hash text not null`
- `is_active boolean not null default true`
- `created_at`, `updated_at`

**staff_sessions**

- `id uuid pk`
- `staff_user_id uuid references staff_users`
- `token_hash text unique not null`
- `created_at`, `expires_at`, `revoked_at`

**carers**

- `id uuid pk`
- `name text not null`
- `role text not null` (e.g. Registered Carer, Support Worker)
- `is_active boolean default true`
- `created_at`, `updated_at`

**services**

- `id uuid pk`
- `slug text unique not null`
- `number text not null`
- `category text not null`
- `title text not null`
- `description text not null`
- `about text not null`
- `icon text not null`
- `image text not null`
- `image_alt text not null`
- `help_max_width int`
- `capacity_pct int` (configured operational capacity)
- `weekly_hours int` (configured until derived from full scheduling data)
- `is_active boolean default true`
- `created_at`, `updated_at`

**service_help_items**

- `id uuid pk`, `service_id uuid`, `position int`, `text text not null`

**clients**

- `id uuid pk`
- `first_name`, `last_name text not null`
- `date_of_birth date` (age derived; UI currently shows age)
- `email citext` (nullable for legacy; required for email confirmations when present)
- `phone text`
- `suburb text not null`
- `service_id uuid references services`
- `carer_id uuid references carers`
- `status text check (in ('active','new','on_hold'))`
- `joined_at timestamptz`
- `created_at`, `updated_at`

**referrals**

- `id uuid pk`
- `ref text unique not null`
- `client_name text not null`
- `phone text not null`
- `contact_email citext` (referrer/submitter email; replies & status updates go here)
- `suburb text`
- `service_id uuid references services`
- `referrer text not null`
- `received_at timestamptz not null`
- `status text check (...)`
- `note text not null default ''`
- `created_at`, `updated_at`

**referral_events**

- `id uuid pk`, `referral_id uuid`, `event_type text` (`created`, `status_changed`, `reply_sent`), `from_status`, `to_status`, `actor_staff_id uuid null`, `metadata jsonb`, `created_at`

**referral_messages**

- `id uuid pk`, `referral_id uuid`, `sender_staff_id uuid`, `body text not null`, `emailed_to citext`, `created_at`

**appointments**

- `id uuid pk`
- `client_id uuid references clients`
- `carer_id uuid references carers`
- `service_id uuid references services`
- `starts_at timestamptz not null`
- `duration_minutes int not null`
- `suburb text not null`
- `status text check (in ('confirmed','pending','completed','cancelled'))`
- `notes text`
- `created_at`, `updated_at`
- Index on `(starts_at, status)` and `(client_id, starts_at)`

**appointment_events** (optional but useful)

- `id uuid pk`, `appointment_id uuid`, `event_type text`, `from_status`, `to_status`, `actor_staff_id uuid`, `created_at`

**blog_posts**

- `id uuid pk`
- `slug text unique not null`
- `title text not null`
- `subtitle text not null`
- `category text not null`
- `image text not null`
- `alt text not null`
- `author_name text not null`
- `author_avatar text`
- `published_at date` / `article_date date`
- `content jsonb not null` (array of heading/paragraph/image blocks)
- `status text check (in ('draft','in_review','scheduled','published'))`
- `owner_name text`
- `due_date date`
- `created_at`, `updated_at`

**notifications**

- `id uuid pk`
- `type text not null`
- `title text not null`
- `body text not null`
- `related_type text`, `related_id uuid`
- `created_at`

**staff_notification_reads**

- `staff_user_id uuid`, `notification_id uuid`, `read_at timestamptz`, primary key `(staff_user_id, notification_id)`

**contact_messages**

- `id uuid pk`
- `first_name`, `last_name`, `email`, `phone`, `message`
- `created_at`, `handled_at`, `handled_by uuid`

**email_outbox**

- `id uuid pk`
- `to_email citext not null`
- `to_name text`
- `template_key text not null`
- `subject text not null`
- `payload jsonb not null`
- `status text check (in ('queued','sending','sent','failed','cancelled'))`
- `attempts int not null default 0`
- `max_attempts int not null default 5`
- `next_attempt_at timestamptz not null default now()`
- `locked_at timestamptz`
- `sent_at timestamptz`
- `last_error text`
- `idempotency_key text unique not null`
- `related_type text`, `related_id uuid`
- `created_at`, `updated_at`

---

## 6. API Surface

Base: `/api/v1`

### 6.1 Public

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/public/services` | List active services |
| GET | `/public/services/:slug` | Service detail |
| GET | `/public/posts` | Published blog posts |
| GET | `/public/posts/:slug` | Post detail |
| POST | `/public/referrals` | Submit referral intake form |
| POST | `/public/contact` | Submit contact form |

Public referral payload maps current form fields:

```json
{
  "first_name": "...",
  "last_name": "...",
  "email": "...",
  "relationship": "...",
  "phone": "...",
  "overview": "..."
}
```

Creates a referral with `ref` assigned, status `new`, referrer set from relationship, note from overview, contact email stored. Returns `201` with reference number. Queues acknowledgement email + staff notification.

Public contact payload:

```json
{ "first_name": "...", "last_name": "...", "email": "...", "phone": "...", "message": "..." }
```

Stores message, queues acknowledgement to sender and notification to internal inbox. Rate-limited by IP.

### 6.2 Auth

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/auth/login` | Email + password → session cookie |
| POST | `/auth/logout` | Revoke session |
| GET | `/auth/me` | Current staff user |

No public staff registration. Initial admin created via seed command from env.

### 6.3 Admin (authenticated)

**Dashboard**

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/admin/dashboard` | KPIs, weekly hours series, today's schedule, recent referrals, service demand, team on shift |

**Referrals**

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/admin/referrals?status=&q=` | List/filter/search referrals with status counts |
| GET | `/admin/referrals/:id` | Detail with timeline/messages |
| POST | `/admin/referrals` | Create referral from admin dialog (includes contact email) |
| PATCH | `/admin/referrals/:id/status` | Advance status; validates transitions; emails contact |
| POST | `/admin/referrals/:id/messages` | Send coordinator reply email; logs message + event |

**Appointments**

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/admin/appointments?from=&to=&status=` | List by range/status (UI groups by day) |
| PATCH | `/admin/appointments/:id/status` | Confirm appointment; emails client |

**Clients (read-only)**

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/admin/clients?status=&q=` | Directory list, counts, search |

**Services**

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/admin/services` | Services with computed active clients, weekly hours, capacity, trend |

**Content**

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/admin/content` | Published posts, drafts/pipeline, metrics |

Write endpoints for blog editing are deferred until an editor UI exists.

**Notifications**

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/admin/notifications` | List notifications + read state |
| POST | `/admin/notifications/read-all` | Mark all read for current staff |
| POST | `/admin/notifications/:id/read` | Mark one read |

**Health**

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Liveness |
| GET | `/ready` | DB readiness |

Enum codes in JSON are snake_case (`in_review`, `on_hold`, `confirmed`); the Next.js UI maps codes to display labels and badge tones.

---

## 7. Email Architecture

All external client/referrer communication goes through email. There is no client portal.

### 7.1 Email flows

| Trigger | Recipient | Template |
| --- | --- | --- |
| Public referral submitted | Submitter/referrer email | `referral_received` (reference number + next steps) |
| Admin creates referral with email | Referral contact email | `referral_received` |
| Referral status changed | Referral contact email | `referral_status_updated` |
| Coordinator sends reply | Referral contact email | `referral_reply` |
| Appointment confirmed | Client email | `appointment_confirmed` |
| Public contact form submitted | Submitter email | `contact_received` |
| Internal events | `STAFF_NOTIFICATION_EMAIL` | `staff_new_referral` / `staff_contact_message` (optional) |

Inbound replies go to `EMAIL_REPLY_TO`; inbound parsing is out of scope.

### 7.2 Transactional outbox

- Business transaction inserts an `email_outbox` row before committing. Emails are never sent inline during HTTP requests.
- `idempotency_key` prevents duplicate queueing per business event (e.g. `referral:<id>:status:<status>`).
- Separate worker binary polls queued rows with `FOR UPDATE SKIP LOCKED`.
- On success: mark `sent` with timestamp.
- On failure: increment `attempts`, store error, schedule `next_attempt_at` with exponential backoff (e.g. 30s, 2m, 10m, 30m, 2h); mark `failed` after `max_attempts`.
- At-least-once semantics; crash between provider send and DB update can duplicate an email. Documented trade-off.

### 7.3 Rendering and content

- Templates in `infrastructure/email/templates/`; HTML + plain-text alternatives.
- Styling matches Sydney Care brand (deep teal `#164e4a`, sage, cream).
- No clinical notes, care-plan details, or sensitive health info in emails. Status emails contain the reference, client name, new status, and contact number.
- All dynamic values escaped by template engine.
- Coordinator replies are plain text authored by staff, clearly associated with referral reference.

### 7.4 Development and operations

- Resend delivers all email through the outbox worker; integration tests use `CapturingSender` so no live email is sent.
- Integration tests use `CapturingSender` and assert queued/sent messages.
- Production requires SPF, DKIM, and DMARC on the sending domain.
- Logs record recipient hash/ID and template key, not full message bodies.

---

## 8. Configuration

`.env.example` (backend):

```dotenv
APP_ENV=development
APP_PORT=8080
APP_TIMEZONE=Australia/Sydney
APP_BASE_URL=http://localhost:3000
DATABASE_URL=postgres://sydney:sydney@localhost:5432/sydney_care
RUN_MIGRATIONS=true

SESSION_COOKIE_NAME=sydney_admin_session
SESSION_TTL_HOURS=12
COOKIE_SECURE=false

CORS_ALLOWED_ORIGINS=http://localhost:3000

SEED_ADMIN_NAME=Amara Okafor
SEED_ADMIN_EMAIL=amara@sydneycare.local
SEED_ADMIN_PASSWORD=change-me-in-dev

EMAIL_FROM_NAME=Sydney Care Services
EMAIL_FROM_ADDRESS=no-reply@sydneycare.local
EMAIL_REPLY_TO=hello@sydneycare.local
STAFF_NOTIFICATION_EMAIL=hello@sydneycare.local
RESEND_API_KEY=re_xxxxxxxxx
EMAIL_WORKER_POLL_SECONDS=5
EMAIL_MAX_ATTEMPTS=5
```

Frontend additions:

```dotenv
# Server-side proxy target
API_INTERNAL_URL=http://localhost:8080
```

---

## 9. Frontend Integration

- Add Next.js rewrite: `/api/:path*` → `${API_INTERNAL_URL}/api/:path*` so cookies remain same-origin.
- Add typed API client `src/lib/api.ts` with shared response types.
- Replace mock imports in `AdminShell` and views with API calls; implement loading, error, and empty states.
- Add `/admin/login`; protect `/admin` via server-side session check; backend still enforces authentication on every admin endpoint.
- Wire public `/referrals` and `/contact` forms to public endpoints with validation and success/error feedback.
- Add email field to the New Referral dialog; add reply composer in the referral drawer.
- Keep `src/data/*` as read-only fallback/reference during migration, then remove once API-backed data is verified.

---

## 10. Implementation Phases

### Phase 1 — Foundation

- Create `backend/` crate, config, tracing, error envelope, health routes.
- Docker Compose with PostgreSQL.
- SQLx migrations runner and initial schema.
- Seed binary porting current mock data (services, carers, clients, referrals, appointments, blog posts, notifications) with email fields added.

### Phase 2 — Authentication

- Staff user + session tables, Argon2id, login/logout/me.
- Auth extractors and route protection.
- Seed admin account from env.

### Phase 3 — Admin read APIs

- Dashboard aggregates, referrals list/detail, appointments by range, clients directory, services with stats, content, notifications.

### Phase 4 — Admin write APIs

- Create referral, referral status transitions, coordinator replies, confirm appointment, mark notifications read.
- Public referral + contact endpoints.
- Transactional email outbox enqueueing on each flow.

### Phase 5 — Email worker

- Worker binary, templates, Resend sender, capturing-sender tests.
- Retry/backoff tests, capturing-sender integration tests.

### Phase 6 — Frontend wiring

- API client, proxy rewrite, admin login, admin views replacing mock state.
- Public form submissions.
- Optional reply composer and email field in New Referral dialog.

### Phase 7 — Public content APIs (if desired)

- Migrate public services/blog pages to API-backed content with caching/revalidation.

---

## 11. Testing and Quality

- `cargo fmt --check`, `cargo clippy -- -D warnings`, `cargo test`.
- Unit tests:
  - Referral transition validation.
  - Appointment confirmation rules.
  - Referral reference generation.
  - Email idempotency keys and retry backoff.
- Integration tests with ephemeral PostgreSQL:
  - Auth login/session/logout.
  - Admin endpoints require auth; invalid transitions return 409.
  - Creating referral writes referral + event + notification + outbox atomically.
  - Confirm appointment queues confirmation email.
  - Outbox worker marks sent/failed and retries.
- API tests using Tower `oneshot`.

## 12. Security and Privacy

- All admin endpoints require valid staff session; role checks for admin-only actions.
- Argon2id password hashes; no plaintext password storage.
- Session cookies `HttpOnly`, `SameSite=Lax`, `Secure` in production; rotation/revocation on logout.
- Public endpoints rate-limited; inputs validated and length-capped.
- CORS allowlist; same-origin proxy recommended.
- Avoid sensitive care details in email; minimize PII in logs.
- Database credentials and Resend/mail secrets only from environment.
- Backups and retention policy defined before production launch.
- Australian privacy obligations apply to client/referral data; collect only necessary fields.

## 13. Open Decisions

- Hosted PostgreSQL: local Docker vs Neon for staging/production.
- Production Resend verified domain (SPF/DKIM/DMARC setup).
- Whether reply composer is included in the first frontend wiring pass or after admin parity.
- Whether public services/blog pages move to API data immediately or stay static until content editing is built.
