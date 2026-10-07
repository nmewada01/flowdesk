-- Up Migration

CREATE TABLE flowdesk.feature_settings (
  feature_setting_id  SERIAL PRIMARY KEY,
  category             VARCHAR(30) NOT NULL,
  email_enabled        BOOLEAN NOT NULL DEFAULT true,
  activity_enabled     BOOLEAN NOT NULL DEFAULT true,
  updated_by           INTEGER REFERENCES flowdesk.users(user_id),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT feature_settings_category_check CHECK (category IN ('project', 'issue', 'assignment', 'comment')),
  CONSTRAINT feature_settings_category_unique UNIQUE (category)
);

INSERT INTO flowdesk.feature_settings (category) VALUES ('project'), ('issue'), ('assignment'), ('comment');

INSERT INTO flowdesk.permissions (name, description) VALUES
  ('settings:manage', 'View and change system feature toggles (email/activity per category)');

INSERT INTO flowdesk.role_permissions (role_id, permission_id)
SELECT r.role_id, p.permission_id FROM flowdesk.roles r, flowdesk.permissions p
WHERE r.name = 'admin' AND p.name = 'settings:manage';

-- Down Migration

DELETE FROM flowdesk.role_permissions WHERE permission_id IN (SELECT permission_id FROM flowdesk.permissions WHERE name = 'settings:manage');
DELETE FROM flowdesk.permissions WHERE name = 'settings:manage';
DROP TABLE IF EXISTS flowdesk.feature_settings CASCADE;