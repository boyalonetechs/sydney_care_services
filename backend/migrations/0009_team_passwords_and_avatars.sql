-- Team members choose a password when accepting their invitation and use it
-- to sign in to the team dashboard. Admin, client and team identities also
-- store avatar image bytes in dedicated BYTEA columns.
ALTER TABLE carers
    ADD COLUMN password_hash TEXT,
    ADD COLUMN avatar BYTEA;

ALTER TABLE staff_users
    ADD COLUMN avatar BYTEA;

ALTER TABLE client_accounts
    ADD COLUMN avatar BYTEA;
