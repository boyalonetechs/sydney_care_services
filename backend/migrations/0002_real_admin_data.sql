-- Replace seeded, non-derived service metrics with values calculated from
-- clients, appointments and content rows at read time.
ALTER TABLE services
    DROP COLUMN active_clients,
    DROP COLUMN weekly_hours,
    DROP COLUMN capacity,
    DROP COLUMN trend;

DROP TABLE daily_care_hours;

-- Link a client back to the referral that activated them so conversion is
-- idempotent and traceable.
ALTER TABLE clients
    ADD COLUMN referral_id UUID UNIQUE REFERENCES referrals(id) ON DELETE SET NULL;
