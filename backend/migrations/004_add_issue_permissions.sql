-- Up Migration

INSERT INTO flowdesk.permissions (name, description) VALUES
  ('ISSUES_VIEW',   'View issues'),
  ('ISSUES_MANAGE', 'Create, update, assign, delete issues');

INSERT INTO flowdesk.role_permissions (role_id, permission_id)
SELECT r.role_id, p.permission_id FROM flowdesk.roles r, flowdesk.permissions p
WHERE r.name = 'admin' AND p.name IN ('ISSUES_VIEW', 'ISSUES_MANAGE');

INSERT INTO flowdesk.role_permissions (role_id, permission_id)
SELECT r.role_id, p.permission_id FROM flowdesk.roles r, flowdesk.permissions p
WHERE r.name = 'member' AND p.name IN ('ISSUES_VIEW', 'ISSUES_MANAGE');

INSERT INTO flowdesk.role_permissions (role_id, permission_id)
SELECT r.role_id, p.permission_id FROM flowdesk.roles r, flowdesk.permissions p
WHERE r.name = 'viewer' AND p.name = 'ISSUES_VIEW';

-- Down Migration

DELETE FROM flowdesk.role_permissions WHERE permission_id IN (
  SELECT permission_id FROM flowdesk.permissions WHERE name IN ('ISSUES_VIEW', 'ISSUES_MANAGE')
);
DELETE FROM flowdesk.permissions WHERE name IN ('ISSUES_VIEW', 'ISSUES_MANAGE');