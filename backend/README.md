# Sydney Care Services — Backend

Rust backend for the Sydney Care Services website: a public API, a staff operations API, a separate client/family portal API, PostgreSQL persistence, cookie-based sessions and a transactional email worker.

Built with **Axum 0.8**, **Tokio**, **SQLx 0.8 / PostgreSQL**, **Argon2id** and **Resend** (HTTP email API). The architecture follows the layered plan in [`docs/sydney-care-backend-plan.md`](../docs/sydney-care-backend-plan.md).

## What it provides

- **Public API** — services, blog posts, referral submissions, appointment bookings, contact messages and newsletter subscriptions. Public appointment bookings create a client record (when needed) and a pending appointment visible in admin Appointments, not a referral.
- **Staff auth** — email/password login with Argon2id hashes and opaque, time-limited session tokens stored in Postgres (`sydney_admin_session` HttpOnly cookie).
- **Admin API** — dashboard, referrals (list, detail, create, status updates, coordinator replies), appointments (weekly list, options, create, confirm, portal change-request review), read-only clients list/search, team roster (list, create, edit, deactivate/reactivate carers), messages (contact enquiries and newsletter sign-ups with handled state), services (live caseload and weekly schedule stats), content (published posts, pipeline and word-count metrics), notifications. Every admin route requires a valid staff session and the admin UI is driven entirely by these endpoints.
- **Client & family portal** — a completely separate account/session system (`client_accounts`, `client_sessions`, `client_audit_events`, cookie `sydney_client_session`). Sign up, email verification, login/logout, password reset, appointment dashboard, contact detail updates and reschedule/cancellation requests. Clients never call `/api/v1/admin/*`, and portal DTOs never expose internal staff notes. Verified accounts link to an existing `clients` record by email.
- **Email outbox** — every acknowledgement, status update, coordinator reply, appointment confirmation, portal verification/welcome/password reset and change-request notification is written to an `email_outbox` table inside the same transaction as the database change. A separate worker renders and delivers queued emails through **Resend** with retries.
- **No client CRUD** — clients are a read-only list/search view for coordinators; portal contact updates write through only for the signed-in linked client.

## Repository layout

```
backend/
├── Cargo.toml
├── docker-compose.yml        # Postgres (host 55432)
├── migrations/               # SQLx migrations (incl. 0004_client_portal.sql)
├── src/
│   ├── main.rs               # sydney-care-api binary
│   ├── bin/
│   │   ├── worker.rs         # sydney-care-worker binary (outbox delivery + optional reminders)
│   │   └── seed.rs           # sydney-care-seed binary (idempotent catalog, carers and staff)
│   ├── api/                  # Axum routes, handlers, portal handlers, DTOs, extractors
│   ├── application/          # Use cases (auth, portal, referrals, appointments, public, outbox, ...)
│   ├── domain.rs             # Domain enums, timezone helpers, validation
│   ├── infrastructure/       # Postgres/Resend email/password adapters
│   ├── config.rs             # Environment configuration
│   └── error.rs              # API error envelope / status mapping
└── tests/
    └── api_integration.rs    # End-to-end API tests against a fresh `_test` database
```

## Prerequisites

- Rust toolchain (stable) with Cargo
- Docker (for local Postgres)
- Node.js (only needed to run the Next.js frontend)
- A Resend API key and verified sending domain for live email delivery

## Local development

### 1. Start Postgres

The compose project is isolated as `sydney-care-backend` so it does not touch other local stacks:

```bash
docker compose -f backend/docker-compose.yml up -d
```

| Service    | Address                                 |
| ---------- | --------------------------------------- |
| PostgreSQL | `127.0.0.1:55432` (`sydney` / `sydney`) |

### 2. Configure the backend

```bash
cp backend/.env.example backend/.env
```

The checked-in `.env.example` is ready for local development — add `RESEND_API_KEY` to send real email. Key variables (full list in `.env.example`):

| Variable                            | Default                                      | Notes |
| ----------------------------------- | -------------------------------------------- | ----- |
| `APP_PORT`                          | `8080`                                       | API listens here |
| `APP_BASE_URL`                      | `http://localhost:3000`                      | Used in email links |
| `DATABASE_URL`                      | `postgres://sydney:sydney@127.0.0.1:55432/sydney_care` | Local compose Postgres |
| `RUN_MIGRATIONS`                    | `true`                                       | API runs SQLx migrations on startup |
| `SESSION_COOKIE_NAME`               | `sydney_admin_session`                       | Staff session cookie |
| `SESSION_TTL_HOURS`                 | `12`                                         | Admin session lifetime |
| `CLIENT_SESSION_COOKIE_NAME`        | `sydney_client_session`                      | Portal session cookie (separate from staff) |
| `CLIENT_SESSION_TTL_HOURS`          | `24`                                         | Portal session lifetime |
| `CLIENT_VERIFICATION_TTL_HOURS`     | `48`                                         | Email verification link lifetime |
| `CLIENT_PASSWORD_RESET_TTL_MINUTES` | `60`                                         | Password reset link lifetime |
| `APPOINTMENT_REMINDERS_ENABLED`     | `false`                                      | Worker enqueues idempotent reminder emails |
| `APPOINTMENT_REMINDER_HOURS`        | `24`                                         | How far ahead reminders are sent |
| `COOKIE_SECURE`                     | `false`                                      | Set `true` behind HTTPS in production |
| `CORS_ALLOWED_ORIGINS`              | `http://localhost:3000,http://127.0.0.1:3000` | Comma-separated origins |
| `RESEND_API_KEY`                    | —                                            | Required by worker for live email delivery |
| `EMAIL_FROM_ADDRESS`                | `no-reply@sydneycare.local`                  | Must be on a verified Resend domain in production |
| `EMAIL_REPLY_TO`                    | `hello@sydneycare.local`                     | Reply-to address on outbound email |
| `STAFF_NOTIFICATION_EMAIL`          | `hello@sydneycare.local`                     | Staff notification recipient |
| `EMAIL_WORKER_POLL_SECONDS`         | `5` in code / `3` in example                 | Outbox polling interval |
| `EMAIL_MAX_ATTEMPTS`                | `5`                                          | Delivery attempts before marking failed |
| `SEED_ADMIN_*`                      | `amara@sydneycare.local` / `AmaraDev!2026`   | Initial staff account created by the seed binary |

Email delivery uses **Resend only**: set `RESEND_API_KEY` and a verified `EMAIL_FROM_ADDRESS` (e.g. `no-reply@yourdomain.com.au`). The worker fails clearly if the API key is missing.

### 3. Seed baseline catalog and staff (idempotent)

```bash
cd backend
cargo run --bin sydney-care-seed
```

This inserts (or updates) the 6 services with 42 help items, 4 carers, 3 published blog posts and the admin staff account:

- **Email:** `amara@sydneycare.local`
- **Password:** `AmaraDev!2026`

It deliberately does not seed demo referrals, clients, appointments, messages, notifications or draft posts. Those admin views are populated by real public submissions (including Book An Appointment, which creates a pending visit and client record), staff actions (creating referrals, moving referrals to Active, scheduling visits, handling messages) and the live outbox.

### 4. Run the API and worker

From the project root, start PostgreSQL, the API and the email worker with one command:

```bash
./backend/start.sh
```

Pass `--seed` to run the idempotent baseline seed before starting (`./backend/start.sh --seed`), or run `npm run backend` from the project root without the flag.

To run them manually in two terminals from `backend/`:

```bash
cargo run --bin sydney-care-api
cargo run --bin sydney-care-worker
```

- API: http://127.0.0.1:8080 (`GET /health`, `GET /ready`)
- Worker polls the outbox every `EMAIL_WORKER_POLL_SECONDS` (default `3`) and delivers through Resend's HTTP API. Worker startup logs the active provider (`resend`) without printing the API key.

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
| POST   | `/api/v1/public/referrals`        | Public referral submission |
| POST   | `/api/v1/public/appointments`     | Book an appointment (day, time, phone, service; creates pending visit + client, never a referral) |
| POST   | `/api/v1/public/contact`          | Contact message |
| POST   | `/api/v1/public/subscribe`        | Newsletter subscription |

Public writes are rate-limited per IP and enqueue acknowledgement + staff notification emails.

### Staff auth

| Method | Path                    | Purpose |
| ------ | ----------------------- | ------- |
| POST   | `/api/v1/auth/login`    | Sign in; sets `sydney_admin_session` cookie |
| POST   | `/api/v1/auth/logout`   | Revoke current session and clear cookie |
| GET    | `/api/v1/auth/me`       | Current staff user |

### Client portal (separate `sydney_client_session` cookie)

| Method | Path                                                      | Purpose |
| ------ | --------------------------------------------------------- | ------- |
| POST   | `/api/v1/portal/auth/signup`                              | Create unverified account; queues verification email (generic response) |
| POST   | `/api/v1/portal/auth/login`                               | Sign in after verification; sets portal cookie |
| POST   | `/api/v1/portal/auth/logout`                              | Revoke current portal session |
| GET    | `/api/v1/portal/auth/me`                                  | Current portal account |
| POST   | `/api/v1/portal/auth/verify-email`                        | Verify single-use token, activate account, link client, send welcome |
| POST   | `/api/v1/portal/auth/resend-verification`                 | Resend verification email (generic response) |
| POST   | `/api/v1/portal/auth/forgot-password`                     | Queue password-reset email (generic response) |
| POST   | `/api/v1/portal/auth/reset-password`                      | Set new password with single-use token; revoke old sessions |
| GET    | `/api/v1/portal/dashboard`                                | Linked contact, upcoming and past appointments (no staff notes) |
| PATCH  | `/api/v1/portal/contact`                                  | Update phone and suburb for linked client |
| POST   | `/api/v1/portal/appointments/{id}/change-requests`        | Request reschedule or cancellation (one pending per appointment) |

Portal auth endpoints are rate-limited per IP with generic responses to avoid account enumeration; account actions are recorded in `client_audit_events`. Verification tokens are stored hashed and expire; only verified accounts can access portal data.

### Admin (staff session required)

| Method | Path                                             | Purpose |
| ------ | ------------------------------------------------ | ------- |
| GET    | `/api/v1/admin/dashboard`                        | Dashboard metrics, visit list, referrals |
| GET    | `/api/v1/admin/referrals`                        | List referrals |
| POST   | `/api/v1/admin/referrals`                        | Create referral (queues acknowledgement if email supplied) |
| GET    | `/api/v1/admin/referrals/{id-or-ref}`            | Detail with messages and activity |
| PATCH  | `/api/v1/admin/referrals/{id-or-ref}/status`     | Advance status (`new`, `in_review`, `scheduled`, `active`) |
| POST   | `/api/v1/admin/referrals/{id-or-ref}/messages`   | Coordinator reply (queues email when contact email exists) |
| GET    | `/api/v1/admin/appointments`                     | Weekly appointments (`from`, `to`, `status` filters) including pending portal change requests |
| GET    | `/api/v1/admin/appointments/options`             | Client, carer and service choices for scheduling |
| POST   | `/api/v1/admin/appointments`                     | Schedule a visit (queues confirmation email when confirmed) |
| PATCH  | `/api/v1/admin/appointments/{id}/status`         | Confirm a pending appointment (queues confirmation email) |
| PATCH  | `/api/v1/admin/appointments/{id}/change-requests/{request_id}` | Approve or decline a portal reschedule/cancellation request |
| GET    | `/api/v1/admin/clients`                          | Read-only client list, search/filter counts |
| GET    | `/api/v1/admin/carers`                           | Team roster with active-client and upcoming-visit counts |
| POST   | `/api/v1/admin/carers`                           | Add a carer or support worker |
| PATCH  | `/api/v1/admin/carers/{id}`                      | Edit name/role, or deactivate/reactivate for rostering |
| GET    | `/api/v1/admin/messages`                         | Contact enquiries and newsletter sign-ups (`handled`, `q` filters, counts) |
| PATCH  | `/api/v1/admin/messages/{id}/handled`            | Mark a message handled or unhandled |
| GET    | `/api/v1/admin/services`                         | Services with active-client and weekly schedule stats |
| GET    | `/api/v1/admin/content`                          | Published posts, pipeline and published word-count metrics |
| GET    | `/api/v1/admin/notifications`                    | Staff notifications |
| POST   | `/api/v1/admin/notifications/{id}/read`          | Mark one read |
| POST   | `/api/v1/admin/notifications/read-all`           | Mark all read |

## Email delivery

Email is transactional and outbox-backed, delivered exclusively through Resend:

1. The API writes the business row, notification (when relevant) and `email_outbox` row in a single Postgres transaction.
2. `sydney-care-worker` claims pending rows with `FOR UPDATE SKIP LOCKED`, renders the template and sends through Resend (`POST https://api.resend.com/emails`).
3. Successful sends are marked `sent`; failures are retried up to `EMAIL_MAX_ATTEMPTS` with backoff before being marked `failed`. Resend non-2xx responses include the API error message (and request ID when available) in `email_outbox.last_error`.
4. `idempotency_key` prevents duplicate queued emails for the same event.

Templates cover public referral acknowledgement, staff new-referral notification, appointment request acknowledgement, staff new appointment booking, referral status updates, coordinator replies, appointment confirmations, contact acknowledgements, staff contact notifications, newsletter subscriptions, portal email verification, portal account-exists notice, portal welcome, portal password reset, portal change-request received, reschedule/cancellation confirmations, decline notice, staff portal-change notification and optional appointment reminders. Emails are sent with plain text and HTML parts, plus `EMAIL_REPLY_TO` as the reply-to address, with `APP_BASE_URL` used for links.

### Resend setup

1. Verify your sending domain in the Resend dashboard.
2. Set `RESEND_API_KEY=re_...` and an `EMAIL_FROM_ADDRESS` on the verified domain (e.g. `no-reply@yourdomain.com.au`). Keep `EMAIL_FROM_NAME`, `EMAIL_REPLY_TO` and `STAFF_NOTIFICATION_EMAIL` up to date.
3. Restart `sydney-care-worker`. Worker startup logs the active provider (`resend`) without printing the API key.
4. Failed Resend calls are retried by the outbox worker with backoff; inspect `last_error` in `email_outbox` if a message ends up `failed`.

## Frontend integration

The Next.js app proxies `/api/:path*` to the backend via `next.config.ts` using `API_INTERNAL_URL` (default `http://127.0.0.1:8080`), keeping session cookies same-origin:

```bash
# .env.local
API_INTERNAL_URL=http://127.0.0.1:8080
```

- `/admin` is gated server-side: the page calls `/api/v1/auth/me` with the forwarded session cookie and redirects to `/admin/login` when unauthenticated.
- `/portal` is independently gated server-side: the page calls `/api/v1/portal/auth/me` and redirects to `/portal/login` when unauthenticated. Portal auth pages are `/portal/signup`, `/portal/login`, `/portal/verify`, `/portal/forgot-password` and `/portal/reset-password`.
- Every admin and portal API endpoint independently enforces its own session cookie; the two systems never share cookies or endpoints.
- Public referral, appointment, contact and newsletter forms call the public endpoints through the same rewrite. The public Book An Appointment form captures preferred day, time, visit length, contact number and notes, and books directly into admin Appointments as a pending visit (with a client record) instead of creating a referral.
- Mock admin data arrays were removed; every admin view, metric, filter and action is backed by the API (`src/lib/api.ts` maps snake_case DTOs to UI types). This includes scheduling new visits, confirming pending visits, browsing weeks in the appointments calendar, reviewing and resolving portal change requests, viewing client contact details and notes on appointment cards, converting active referrals into client records, viewing contact/newsletter messages in the Messages inbox, marking messages handled, and marking notifications read.
- The portal UI (`src/app/portal/*`, `src/components/portal/*`, `src/lib/portal.ts`) has its own calm, responsive layout and maps portal DTOs. Internal staff notes are never part of portal responses or UI.

## Tests and quality checks

Integration tests connect to Postgres using `TEST_DATABASE_URL` (default `postgres://sydney:sydney@127.0.0.1:55432/sydney_care_test`). They automatically drop and recreate the target database for each run and refuse any database name that does not end in `_test`.

```bash
cd backend
cargo test                    # unit + integration tests
cargo clippy --all-targets -- -D warnings
cargo fmt --check
```

The integration suite covers public submissions, validation errors, public appointment booking into admin Appointments without creating referrals, auth/login/logout/session checks, admin read/write flows, real dashboard/service/content metrics, referral activation into clients, appointment options/creation/confirmation, portal signup/verification/login/dashboard/change requests/password reset/reminders, message handling, outbox email delivery (capturing sender) and notification state.

## Production notes

- Set `APP_ENV=production`, strong `SEED_ADMIN_PASSWORD`, `COOKIE_SECURE=true`, real `APP_BASE_URL` and strict `CORS_ALLOWED_ORIGINS`.
- Configure email delivery with Resend: `RESEND_API_KEY`, a verified sender domain in `EMAIL_FROM_ADDRESS`, plus `EMAIL_REPLY_TO` and `STAFF_NOTIFICATION_EMAIL`.
- Run migrations with `RUN_MIGRATIONS=true` on the API (or apply `migrations/` with your migration runner) and run the worker as a separate long-lived process.
- The API is stateless apart from Postgres sessions; run the worker as a single instance or rely on `SKIP LOCKED` for multiple workers.
- Keep the backend port (`8080` by default) private behind the Next.js rewrite/reverse proxy in production.
