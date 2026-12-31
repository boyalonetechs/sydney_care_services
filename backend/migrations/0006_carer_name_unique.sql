-- Team member names are displayed throughout rostering and client records,
-- so prevent duplicates that differ only by capitalization.
CREATE UNIQUE INDEX IF NOT EXISTS carers_name_lower_unique_idx
    ON carers (lower(name));
