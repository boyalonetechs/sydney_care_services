# Sydney Care Services — Backend

Rust backend for the Sydney Care Services website: a public API, a staff-only operations API, PostgreSQL persistence, cookie-based admin sessions and a transactional email worker.

Built with **Axum 0.8**, **Tokio**, **SQLx 0.8 / PostgreSQL**, **Argon2id**, **Resend** (HTTP email API) and **lettre SMTP** (local Mailhog fallback). The architecture follows the layered plan in [`docs/sydney-care-backend-plan.md`](../docs/sydney-care-backend-plan.md).

## What it provides

- **Public API** — services, blog posts, referral submissions, appointment requests, contact messages and newsletter subscriptions.
- **Staff auth** — email/password login with Argon2id hashes and opaque, time-limited session tokens stored in Postgres (`sydney_admin_session` HttpOnly cookie).
- **Admin API** — dashboard, referrals (list, detail, create, status updates, coordinator replies), appointments (weekly list, options, create, confirm), read-only clients, messages (contact enquiries and newsletter sign-ups with handled state), services (live caseload and weekly schedule stats), content (published posts, pipeline and word-count metrics), notifications. Every admin route requires a valid staff session and the admin UI is driven entirely by these endpoints.
- **Email outbox** — every client/referrer acknowledgement, status update, coordinator reply, appointment confirmation and contact acknowledgement is written to an `email_outbox` table inside the same transaction as the database change. A separate worker process renders and delivers queued emails through Resend (or SMTP for local Mailhog) with retries.
- **No client portal and no client CRUD** — clients are a read-only list/search view for coordinators.

## Repository layout

```
backend/
├── Cargo.toml
├── docker-compose.yml        # Postgres (host 55432) + Mailhog (SMTP 11025, UI 18025)
├── migrations/               # SQLx migrations
├── src/
│   ├── main.rs               # sydney-care-api binary
│   ├── bin/
│   │   ├── worker.rs         # sydney-care-worker binary (outbox delivery)
│   │   └── seed.rs           # sydney-care-seed binary (idempotent catalog, carers and staff)
│   ├── api/                  # Axum routes, handlers, DTOs, extractors
│   ├── application/          # Use cases (auth, referrals, appointments, public, outbox, ...)
│   ├── domain.rs             # Domain enums, timezone helpers, validation
│   ├── infrastructure/       # Postgres/email/password adapters
│   ├── config.rs             # Environment configuration
│   └── error.rs              # API error envelope / status mapping
└── tests/
    └── api_integration.rs    # End-to-end API tests against a fresh `_test` database
```

## Prerequisites

- Rust toolchain (stable) with Cargo
- Docker (for local Postgres and Mailhog)
- Node.js (only needed to run the Next.js frontend)

## Local development

### 1. Start Postgres and Mailhog

The compose project is isolated as `sydney-care-backend` so it does not touch other local stacks:

```bash
docker compose -f backend/docker-compose.yml up -d
```

| Service         | Address                                      |
| --------------- | -------------------------------------------- |
| PostgreSQL      | `127.0.0.1:55432` (`sydney` / `sydney`)      |
| Mailhog SMTP    | `127.0.0.1:11025`                            |
| Mailhog web UI  | http://127.0.0.1:18025                       |

### 2. Configure the backend

```bash
cp backend/.env.example backend/.env
```

The checked-in `.env.example` is ready for local development. Key variables (full list in `.env.example`):

| Variable                 | Default                                      | Notes |
| ------------------------ | -------------------------------------------- | ----- |
| `APP_PORT`               | `8080`                                       | API listens here |
| `APP_BASE_URL`           | `http://localhost:3000`                      | Used in email links |
| `DATABASE_URL`           | `postgres://sydney:sydney@127.0.0.1:55432/sydney_care` | Local compose Postgres |
| `RUN_MIGRATIONS`         | `true`                                       | API runs SQLx migrations on startup |
| `SESSION_TTL_HOURS`      | `12`                                         | Admin session lifetime |
| `COOKIE_SECURE`          | `false`                                      | Set `true` behind HTTPS in production |
| `CORS_ALLOWED_ORIGINS`   | `http://localhost:3000,http://127.0.0.1:3000` | Comma-separated origins |
| `EMAIL_PROVIDER`         | `resend`                                     | `resend` (HTTP API) or `smtp` (Mailhog locally) |
| `RESEND_API_KEY`         | —                                            | Required when `EMAIL_PROVIDER=resend` |
| `EMAIL_FROM_ADDRESS`     | `no-reply@sydneycare.local`                  | Must be on a verified Resend domain in production |
| `SMTP_HOST` / `SMTP_PORT`| `127.0.0.1` / `11025`                        | Mailhog locally when `EMAIL_PROVIDER=smtp`; replace with real SMTP if using SMTP in production |
| `SMTP_STARTTLS`          | `false`                                      | Set `true` for real SMTP relays |
| `SEED_ADMIN_*`           | `amara@sydneycare.local` / `AmaraDev!2026`   | Initial staff account created by the seed binary |

The checked-in example sets `EMAIL_PROVIDER=smtp` so local development delivers to Mailhog without external credentials. For Resend, set `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, and a verified `EMAIL_FROM_ADDRESS` (the worker will fail fast with a clear error if the key is missing).

### 3. Seed baseline catalog and staff (idempotent)

```bash
cd backend
cargo run --bin sydney-care-seed
```

This inserts (or updates) the 6 services with 42 help items, 4 carers, 3 published blog posts and the admin staff account:

- **Email:** `amara@sydneycare.local`
- **Password:** `AmaraDev!2026`

It deliberately does not seed demo referrals, clients, appointments, messages, notifications or draft posts. Those admin views are populated by real public submissions, staff actions (creating referrals, moving referrals to Active, scheduling visits, handling messages) and the live outbox.

### 4. Run the API and worker

In two terminals from `backend/`:

```bash
cargo run --bin sydney-care-api
cargo run --bin sydney-care-worker
```

- API: http://127.0.0.1:8080 (`GET /health`, `GET /ready`)
- Worker polls the outbox every `EMAIL_WORKER_POLL_SECONDS` (default `3`) and delivers through the configured provider: Resend's HTTP API or SMTP. With the example's local `EMAIL_PROVIDER=smtp`, delivered emails appear in Mailhog at http://127.0.0.1:18025.

Both binaries load `backend/.env` (or the process environment) from the current directory.

## API overview

All application routes are under `/api/v1`. Errors use a consistent envelope:

```json
{
  "error": {
    "code": "validation_error",
    "message": "Please correct the highlighted fields.",
    "fields": { "email": "Must be a valid email address." }
  }
}
```

### Public

| Method | Path                              | Purpose |
| ------ | --------------------------------- | ------- |
| GET    | `/api/v1/public/services`         | List services |
| GET    | `/api/v1/public/services/{slug}`  | Service detail |
| GET    | `/api/v1/public/posts`            | List published posts |
| GET    | `/api/v1/public/posts/{slug}`     | Post detail |
| POST   | `/api/v1/public/referrals`        | Public referral or appointment request (`source: "appointment_request"`) |
| POST   | `/api/v1/public/contact`          | Contact message |
| POST   | `/api/v1/public/subscribe`        | Newsletter subscription |

Public writes are rate-limited per IP and enqueue acknowledgement + staff notification emails.

### Auth

| Method | Path                    | Purpose |
| ------ | ----------------------- | ------- |
| POST   | `/api/v1/auth/login`    | Sign in; sets `sydney_admin_session` cookie |
| POST   | `/api/v1/auth/logout`   | Revoke current session and clear cookie |
| GET    | `/api/v1/auth/me`       | Current staff user |

### Admin (session required)

| Method | Path                                             | Purpose |
| ------ | ------------------------------------------------ | ------- |
| GET    | `/api/v1/admin/dashboard`                        | Dashboard metrics, visit list, referrals |
| GET    | `/api/v1/admin/referrals`                        | List referrals |
| POST   | `/api/v1/admin/referrals`                        | Create referral (queues acknowledgement if email supplied) |
| GET    | `/api/v1/admin/referrals/{id-or-ref}`            | Detail with messages and activity |
| PATCH  | `/api/v1/admin/referrals/{id-or-ref}/status`     | Advance status (`new`, `in_review`, `scheduled`, `active`) |
| POST   | `/api/v1/admin/referrals/{id-or-ref}/messages`   | Coordinator reply (queues email when contact email exists) |
| GET    | `/api/v1/admin/appointments`                     | Weekly appointments (`from`, `to`, `status` filters) |
| GET    | `/api/v1/admin/appointments/options`             | Client, carer and service choices for scheduling |
| POST   | `/api/v1/admin/appointments`                     | Schedule a visit (queues confirmation email when confirmed) |
| PATCH  | `/api/v1/admin/appointments/{id}/status`         | Confirm a pending appointment (queues confirmation email) |
| GET    | `/api/v1/admin/clients`                          | Read-only client list, search/filter counts |
| GET    | `/api/v1/admin/messages`                         | Contact enquiries and newsletter sign-ups (`handled`, `q` filters, counts) |
| PATCH  | `/api/v1/admin/messages/{id}/handled`            | Mark a message handled or unhandled |
| GET    | `/api/v1/admin/services`                         | Services with active-client and weekly schedule stats |
| GET    | `/api/v1/admin/content`                          | Published posts, pipeline and published word-count metrics |
| GET    | `/api/v1/admin/notifications`                    | Staff notifications |
| POST   | `/api/v1/admin/notifications/{id}/read`          | Mark one read |
| POST   | `/api/v1/admin/notifications/read-all`           | Mark all read |

## Email delivery

Email is transactional and outbox-backed:

1. The API writes the business row, notification and `email_outbox` row in a single Postgres transaction.
2. `sydney-care-worker` claims pending rows with `FOR UPDATE SKIP LOCKED`, renders the template and sends through Resend (`POST https://api.resend.com/emails`) or SMTP when `EMAIL_PROVIDER=smtp`.
3. Successful sends are marked `sent`; failures are retried up to `EMAIL_MAX_ATTEMPTS` with backoff before being marked `failed`. For Resend, non-2xx API responses include the API error message (and request ID when available) in `email_outbox.last_error`.
4. `idempotency_key` prevents duplicate queued emails for the same event.

Templates cover public referral acknowledgement, staff new-referral notification, referral status updates, coordinator replies, appointment confirmations, contact acknowledgements, staff contact notifications and newsletter subscriptions. Emails are sent with plain text and HTML parts, plus `EMAIL_REPLY_TO` as the reply-to address, with `APP_BASE_URL` used for links.

### Resend setup

1. Verify your sending domain in the Resend dashboard.
2. Set `EMAIL_PROVIDER=resend`, `RESEND_API_KEY=re_...`, and an `EMAIL_FROM_ADDRESS` on the verified domain (e.g. `no-reply@yourdomain.com.au`). Keep `EMAIL_FROM_NAME`, `EMAIL_REPLY_TO` and `STAFF_NOTIFICATION_EMAIL` up to date.
3. Restart `sydney-care-worker`. Worker startup logs the active provider (`resend`) without printing the API key.
4. Failed Resend calls are retried by the outbox worker with backoff; inspect `last_error` in `email_outbox` if a message ends up `failed`.

## Frontend integration

The Next.js app proxies `/api/:path*` to the backend via `next.config.ts` using `API_INTERNAL_URL` (default `http://127.0.0.1:8080`), keeping session cookies same-origin:

```bash
# .env.local
API_INTERNAL_URL=http://127.0.0.1:8080
```

- `/admin` is gated server-side: the page calls `/api/v1/auth/me` with the forwarded session cookie and redirects to `/admin/login` when unauthenticated.
- Every admin API endpoint independently enforces the session cookie.
- Public referral, appointment, contact and newsletter forms call the public endpoints through the same rewrite.
- Mock admin data arrays were removed; every admin view, metric, filter and action is backed by the API (`src/lib/api.ts` maps snake_case DTOs to UI types). This includes scheduling new visits, confirming pending visits, converting active referrals into client records, viewing contact/newsletter messages in the Messages inbox, marking messages handled, and marking notifications read.

## Tests and quality checks

Integration tests connect to Postgres using `TEST_DATABASE_URL` (default `postgres://sydney:sydney@127.0.0.1:55432/sydney_care_test`). They automatically drop and recreate the target database for each run and refuse any database name that does not end in `_test`.

```bash
cd backend
cargo test                    # unit + integration tests
cargo clippy --all-targets -- -D warnings
cargo fmt --check
```

The integration suite covers public submissions, validation errors, auth/login/logout/session checks, admin read/write flows, real dashboard/service/content metrics, referral activation into clients, appointment options/creation/confirmation, message handling, outbox email delivery (capturing sender) and notification state.

## Production notes

- Set `APP_ENV=production`, strong `SEED_ADMIN_PASSWORD`, `COOKIE_SECURE=true`, real `APP_BASE_URL` and strict `CORS_ALLOWED_ORIGINS`.
- Configure email delivery with Resend: `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, a verified sender domain in `EMAIL_FROM_ADDRESS`, plus `EMAIL_REPLY_TO` and `STAFF_NOTIFICATION_EMAIL`. `sydney-care-worker` uses Resend by default when `EMAIL_PROVIDER` is unset. SMTP remains available only when `EMAIL_PROVIDER=smtp` is explicitly set.
- Run migrations with `RUN_MIGRATIONS=true` on the API (or apply `migrations/` with your migration runner) and run the worker as a separate long-lived process.
- The API is stateless apart from Postgres sessions; run the worker as a single instance or rely on `SKIP LOCKED` for multiple workers.
- Keep the backend port (`8080` by default) private behind the Next.js rewrite/reverse proxy in production.
