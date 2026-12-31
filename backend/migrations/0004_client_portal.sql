-- Separate client/family portal identity. Portal sessions never share storage
-- or cookies with staff authentication.
CREATE TABLE client_accounts (
    id UUID PRIMARY KEY,
    client_id UUID REFERENCES clients(id) ON DELETE SET NULL,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    suburb TEXT NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL,
    email_verified_at TIMESTAMPTZ,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX client_accounts_email_lower_idx
    ON client_accounts (lower(email));
CREATE INDEX client_accounts_client_idx ON client_accounts (client_id);

CREATE TABLE client_sessions (
    id UUID PRIMARY KEY,
    client_account_id UUID NOT NULL REFERENCES client_accounts(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ
);

CREATE INDEX client_sessions_account_idx ON client_sessions (client_account_id);
CREATE INDEX client_sessions_token_idx ON client_sessions (token_hash);

CREATE TABLE client_action_tokens (
    id UUID PRIMARY KEY,
    client_account_id UUID NOT NULL REFERENCES client_accounts(id) ON DELETE CASCADE,
    purpose TEXT NOT NULL CHECK (purpose IN ('email_verification', 'password_reset')),
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX client_action_tokens_account_idx
    ON client_action_tokens (client_account_id, purpose);

CREATE TABLE client_audit_events (
    id UUID PRIMARY KEY,
    client_account_id UUID REFERENCES client_accounts(id) ON DELETE SET NULL,
    client_id UUID REFERENCES clients(id) ON DELETE SET NULL,
    event_type TEXT NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX client_audit_events_account_idx
    ON client_audit_events (client_account_id, created_at DESC);

CREATE TABLE appointment_change_requests (
    id UUID PRIMARY KEY,
    appointment_id UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
    client_account_id UUID REFERENCES client_accounts(id) ON DELETE SET NULL,
    kind TEXT NOT NULL CHECK (kind IN ('reschedule', 'cancellation')),
    preferred_starts_at TIMESTAMPTZ,
    note TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'approved', 'declined', 'withdrawn')),
    reviewed_by_staff_id UUID REFERENCES staff_users(id),
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX appointment_change_requests_appointment_idx
    ON appointment_change_requests (appointment_id, status, created_at DESC);
CREATE INDEX appointment_change_requests_account_idx
    ON appointment_change_requests (client_account_id, created_at DESC);
CREATE UNIQUE INDEX appointment_change_requests_one_pending_idx
    ON appointment_change_requests (appointment_id)
    WHERE status = 'pending';
