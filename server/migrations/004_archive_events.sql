-- Adds the marker used to hide deleted events without losing their receipts.
-- Existing rows remain active when the migration runner adds this nullable column.
ALTER TABLE events ADD COLUMN archived_at timestamptz;
