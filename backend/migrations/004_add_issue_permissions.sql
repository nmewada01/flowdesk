-- Up Migration

INSERT INTO flowdesk.permissions (name, description) VALUES
  ('issues:read',   'View issues'),
  ('issues:manage', 'Create, update, assign, delete issues');

INSERT INTO flowdesk.role_permissions (role_id, permission_id)
SELECT r.role_id, p.permission_id FROM flowdesk.roles r, flowdesk.permissions p
WHERE r.name = 'admin' AND p.name IN ('issues:read', 'issues:manage');

INSERT INTO flowdesk.role_permissions (role_id, permission_id)
SELECT r.role_id, p.permission_id FROM flowdesk.roles r, flowdesk.permissions p
WHERE r.name = 'member' AND p.name IN ('issues:read', 'issues:manage');

INSERT INTO flowdesk.role_permissions (role_id, permission_id)
SELECT r.role_id, p.permission_id FROM flowdesk.roles r, flowdesk.permissions p
WHERE r.name = 'viewer' AND p.name = 'issues:read';

-- Down Migration

DELETE FROM flowdesk.role_permissions WHERE permission_id IN (
  SELECT permission_id FROM flowdesk.permissions WHERE name IN ('issues:read', 'issues:manage')
);
DELETE FROM flowdesk.permissions WHERE name IN ('issues:read', 'issues:manage');