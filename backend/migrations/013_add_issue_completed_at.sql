-- Up Migration

ALTER TABLE flowdesk.issues ADD COLUMN completed_at TIMESTAMPTZ;

UPDATE flowdesk.issues
SET completed_at = updated_at
WHERE status = 'done';

-- Down Migration

ALTER TABLE flowdesk.issues DROP COLUMN IF EXISTS completed_at;