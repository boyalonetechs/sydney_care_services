CREATE TABLE staff_users (
    id UUID PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    role TEXT NOT NULL CHECK (role IN ('admin', 'coordinator')),
    password_hash TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE staff_sessions (
    id UUID PRIMARY KEY,
    staff_user_id UUID NOT NULL REFERENCES staff_users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ
);

CREATE INDEX staff_sessions_user_idx ON staff_sessions (staff_user_id);
CREATE INDEX staff_sessions_token_idx ON staff_sessions (token_hash);

CREATE TABLE carers (
    id UUID PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    role TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE services (
    id UUID PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    number TEXT NOT NULL,
    category TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    about TEXT NOT NULL,
    icon TEXT NOT NULL,
    image TEXT NOT NULL,
    image_alt TEXT NOT NULL,
    help_max_width INT NOT NULL DEFAULT 0,
    active_clients INT NOT NULL DEFAULT 0,
    weekly_hours INT NOT NULL DEFAULT 0,
    capacity INT NOT NULL DEFAULT 0 CHECK (capacity >= 0 AND capacity <= 100),
    trend TEXT NOT NULL DEFAULT '+0%',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE service_help_items (
    id UUID PRIMARY KEY,
    service_id UUID NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    position INT NOT NULL,
    text TEXT NOT NULL,
    UNIQUE (service_id, position)
);

CREATE TABLE clients (
    id UUID PRIMARY KEY,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    date_of_birth DATE,
    email TEXT,
    phone TEXT,
    suburb TEXT NOT NULL,
    service_id UUID REFERENCES services(id),
    carer_id UUID REFERENCES carers(id),
    status TEXT NOT NULL CHECK (status IN ('active', 'new', 'on_hold')),
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    review_date DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX clients_status_idx ON clients (status);
CREATE INDEX clients_name_idx ON clients (last_name, first_name);

CREATE TABLE referrals (
    id UUID PRIMARY KEY,
    ref TEXT NOT NULL UNIQUE,
    client_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    contact_email TEXT,
    suburb TEXT NOT NULL DEFAULT '',
    service_id UUID REFERENCES services(id),
    referrer TEXT NOT NULL DEFAULT 'Direct enquiry',
    received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    status TEXT NOT NULL CHECK (status IN ('new', 'in_review', 'scheduled', 'active')),
    note TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX referrals_status_idx ON referrals (status);
CREATE INDEX referrals_received_idx ON referrals (received_at DESC);

CREATE SEQUENCE referrals_ref_seq START WITH 2042;

CREATE TABLE referral_events (
    id UUID PRIMARY KEY,
    referral_id UUID NOT NULL REFERENCES referrals(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL,
    from_status TEXT,
    to_status TEXT,
    actor_staff_id UUID REFERENCES staff_users(id),
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX referral_events_referral_idx ON referral_events (referral_id, created_at);

CREATE TABLE referral_messages (
    id UUID PRIMARY KEY,
    referral_id UUID NOT NULL REFERENCES referrals(id) ON DELETE CASCADE,
    sender_staff_id UUID REFERENCES staff_users(id),
    body TEXT NOT NULL,
    emailed_to TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX referral_messages_referral_idx ON referral_messages (referral_id, created_at);

CREATE TABLE appointments (
    id UUID PRIMARY KEY,
    client_id UUID REFERENCES clients(id),
    carer_id UUID REFERENCES carers(id),
    service_id UUID REFERENCES services(id),
    starts_at TIMESTAMPTZ NOT NULL,
    duration_minutes INT NOT NULL CHECK (duration_minutes > 0),
    suburb TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL CHECK (status IN ('confirmed', 'pending', 'completed', 'cancelled')),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX appointments_start_idx ON appointments (starts_at, status);
CREATE INDEX appointments_client_idx ON appointments (client_id, starts_at);

CREATE TABLE appointment_events (
    id UUID PRIMARY KEY,
    appointment_id UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL,
    from_status TEXT,
    to_status TEXT,
    actor_staff_id UUID REFERENCES staff_users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE blog_posts (
    id UUID PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    subtitle TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT '',
    image TEXT NOT NULL DEFAULT '',
    alt TEXT NOT NULL DEFAULT '',
    author_name TEXT NOT NULL DEFAULT 'Sydney Care Services',
    author_avatar TEXT NOT NULL DEFAULT '',
    published_date DATE,
    article_date DATE,
    content JSONB NOT NULL DEFAULT '[]'::jsonb,
    status TEXT NOT NULL CHECK (status IN ('draft', 'in_review', 'scheduled', 'published')),
    owner_name TEXT,
    due_date DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX blog_posts_status_idx ON blog_posts (status);

CREATE TABLE notifications (
    id UUID PRIMARY KEY,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    related_type TEXT,
    related_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE staff_notification_reads (
    staff_user_id UUID NOT NULL REFERENCES staff_users(id) ON DELETE CASCADE,
    notification_id UUID NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
    read_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (staff_user_id, notification_id)
);

CREATE TABLE contact_messages (
    id UUID PRIMARY KEY,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL,
    phone TEXT,
    message TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    handled_at TIMESTAMPTZ,
    handled_by UUID REFERENCES staff_users(id)
);

CREATE TABLE email_outbox (
    id UUID PRIMARY KEY,
    to_email TEXT NOT NULL,
    to_name TEXT,
    template_key TEXT NOT NULL,
    subject TEXT NOT NULL,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sending', 'sent', 'failed', 'cancelled')),
    attempts INT NOT NULL DEFAULT 0,
    max_attempts INT NOT NULL DEFAULT 5,
    next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    locked_at TIMESTAMPTZ,
    sent_at TIMESTAMPTZ,
    last_error TEXT,
    idempotency_key TEXT NOT NULL UNIQUE,
    related_type TEXT,
    related_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX email_outbox_due_idx ON email_outbox (status, next_attempt_at);

CREATE TABLE daily_care_hours (
    day TEXT PRIMARY KEY CHECK (day IN ('Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun')),
    position INT NOT NULL UNIQUE,
    planned INT NOT NULL,
    delivered INT NOT NULL
);
