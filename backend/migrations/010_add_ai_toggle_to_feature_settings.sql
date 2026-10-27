-- Up Migration
-- Add the AI toggle to the existing per-category feature settings rows.

ALTER TABLE flowdesk.feature_settings
  ADD COLUMN ai_enabled BOOLEAN NOT NULL DEFAULT true;

-- Down Migration

ALTER TABLE flowdesk.feature_settings
  DROP COLUMN IF EXISTS ai_enabled;
