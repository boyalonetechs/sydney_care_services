-- Distinguish visits booked through the public website from visits scheduled
-- by staff in the admin.
ALTER TABLE appointments
    ADD COLUMN source TEXT NOT NULL DEFAULT 'admin'
    CHECK (source IN ('admin', 'public'));
