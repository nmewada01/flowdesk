-- Up Migration
-- Create the feature notification settings and their four default categories.

CREATE TABLE flowdesk.feature_settings (
  feature_setting_id  SERIAL PRIMARY KEY,
  category             VARCHAR(30) NOT NULL,
  email_enabled        BOOLEAN NOT NULL DEFAULT true,
  activity_enabled     BOOLEAN NOT NULL DEFAULT true,
  updated_by           INTEGER REFERENCES flowdesk.users(user_id),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT feature_settings_category_check
    CHECK (category IN ('project', 'issue', 'assignment', 'comment')),
  CONSTRAINT feature_settings_category_unique UNIQUE (category)
);

INSERT INTO flowdesk.feature_settings (category)
VALUES ('project'), ('issue'), ('assignment'), ('comment');

-- Down Migration

DELETE FROM flowdesk.feature_settings
WHERE category IN ('project', 'issue', 'assignment', 'comment');
DROP TABLE IF EXISTS flowdesk.feature_settings CASCADE;