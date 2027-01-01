-- Persist why staff rejected an appointment request so the reason remains
-- visible to staff and the client after the visit is cancelled.
ALTER TABLE appointments
    ADD COLUMN rejection_reason TEXT;
