-- Up Migration
-- Seed the built-in roles, permissions, and their established grants.

INSERT INTO flowdesk.roles (name, description) VALUES
  ('admin', 'Full access to everything'),
  ('member', 'Standard workspace member'),
  ('viewer', 'Read-only access');

INSERT INTO flowdesk.permissions (name, description) VALUES
  ('USERS_VIEW', 'View users'),
  ('USERS_MANAGE', 'Create, update, deactivate users'),
  ('PROJECTS_VIEW', 'View projects'),
  ('PROJECTS_MANAGE', 'Create, update, delete projects'),
  ('ISSUES_VIEW', 'View issues'),
  ('ISSUES_MANAGE', 'Create, update, assign, delete issues'),
  ('ADMIN_VIEW', 'view admin page'),
  ('ROLES_MANAGE','mange roles and permissions'),
  ('ADMIN_MANAGE', 'View and change system feature toggles (email/activity per category)');

INSERT INTO flowdesk.role_permissions (role_id, permission_id)
SELECT roles.role_id, permissions.permission_id
FROM flowdesk.roles AS roles
CROSS JOIN flowdesk.permissions AS permissions
WHERE roles.name = 'admin';

INSERT INTO flowdesk.role_permissions (role_id, permission_id)
SELECT roles.role_id, permissions.permission_id
FROM flowdesk.roles AS roles
CROSS JOIN flowdesk.permissions AS permissions
WHERE roles.name = 'member'
  AND permissions.name IN (
    'USERS_VIEW', 'PROJECTS_VIEW', 'PROJECTS_MANAGE', 'ISSUES_VIEW', 'ISSUES_MANAGE'
  );

INSERT INTO flowdesk.role_permissions (role_id, permission_id)
SELECT roles.role_id, permissions.permission_id
FROM flowdesk.roles AS roles
CROSS JOIN flowdesk.permissions AS permissions
WHERE roles.name = 'viewer'
  AND permissions.name IN ('USERS_VIEW', 'PROJECTS_VIEW', 'ISSUES_VIEW');

-- Down Migration

DELETE FROM flowdesk.role_permissions
WHERE role_id IN (
  SELECT role_id FROM flowdesk.roles WHERE name IN ('admin', 'member', 'viewer')
);
DELETE FROM flowdesk.roles WHERE name IN ('admin', 'member', 'viewer');
DELETE FROM flowdesk.permissions
WHERE name IN (
  'USERS_VIEW', 'USERS_MANAGE', 'PROJECTS_VIEW', 'PROJECTS_MANAGE',
  'ISSUES_VIEW', 'ISSUES_MANAGE', 'ADMIN_MANAGE','ROLES_MANAGE','ADMIN_VIEW'
);