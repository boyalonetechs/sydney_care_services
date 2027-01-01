-- Team members (carers) can be invited by email to a separate, session-based
-- team dashboard. Invitations start pending until accepted through a one-time
-- email link. Team-member sessions and tokens never share storage with staff
-- or client portal authentication.
ALTER TABLE carers
    ADD COLUMN email TEXT,
    ADD COLUMN invitation_status TEXT NOT NULL DEFAULT 'accepted'
        CHECK (invitation_status IN ('pending', 'accepted')),
    ADD COLUMN invited_at TIMESTAMPTZ,
    ADD COLUMN accepted_at TIMESTAMPTZ;

CREATE UNIQUE INDEX carers_email_lower_idx
    ON carers (lower(email))
    WHERE email IS NOT NULL;

CREATE TABLE team_sessions (
    id UUID PRIMARY KEY,
    carer_id UUID NOT NULL REFERENCES carers(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ
);

CREATE INDEX team_sessions_carer_idx ON team_sessions (carer_id);
CREATE INDEX team_sessions_token_idx ON team_sessions (token_hash);

CREATE TABLE team_action_tokens (
    id UUID PRIMARY KEY,
    carer_id UUID NOT NULL REFERENCES carers(id) ON DELETE CASCADE,
    purpose TEXT NOT NULL CHECK (purpose IN ('invitation')),
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX team_action_tokens_carer_idx
    ON team_action_tokens (carer_id, purpose);

CREATE TABLE team_audit_events (
    id UUID PRIMARY KEY,
    carer_id UUID REFERENCES carers(id) ON DELETE SET NULL,
    actor_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
    actor_carer_id UUID REFERENCES carers(id) ON DELETE SET NULL,
    event_type TEXT NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX team_audit_events_carer_idx
    ON team_audit_events (carer_id, created_at DESC);

-- A rejection made by an assigned team member is kept separate from staff
-- rejection reasons so it can be shown only in the admin dashboard.
ALTER TABLE appointments
    ADD COLUMN team_rejection_reason TEXT;

ALTER TABLE appointment_events
    ADD COLUMN actor_carer_id UUID REFERENCES carers(id) ON DELETE SET NULL;
