-- Appointments requested by signed-in client portal accounts are recorded with
-- their own source so staff can distinguish them from staff-created visits.
ALTER TABLE appointments
    DROP CONSTRAINT IF EXISTS appointments_source_check;

ALTER TABLE appointments
    ADD CONSTRAINT appointments_source_check
    CHECK (source IN ('admin', 'public', 'portal'));
