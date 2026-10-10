
    -- Up Migration
    
    CREATE EXTENSION IF NOT EXISTS pgcrypto;

    -- ========== USERS ==========
    CREATE TABLE flowdesk.users (
      user_id        SERIAL PRIMARY KEY,
      email          VARCHAR(255) NOT NULL,
      password_hash  VARCHAR(255),
      name           VARCHAR(150) NOT NULL,
      provider       VARCHAR(20) NOT NULL DEFAULT 'local',
      google_id      VARCHAR(255),
      is_active      BOOLEAN NOT NULL DEFAULT true,
      created_by     INTEGER,
      updated_by     INTEGER,
      created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),

      CONSTRAINT users_provider_check
        CHECK (provider IN ('local', 'google')),
      CONSTRAINT users_has_credential_check
        CHECK (password_hash IS NOT NULL OR google_id IS NOT NULL)
    );

    CREATE UNIQUE INDEX users_email_lower_idx ON flowdesk.users (LOWER(email));
    CREATE UNIQUE INDEX users_google_id_idx ON flowdesk.users (google_id) WHERE google_id IS NOT NULL;

    -- ========== ROLES ==========
    CREATE TABLE flowdesk.roles (
      role_id      SERIAL PRIMARY KEY,
      name         VARCHAR(50) NOT NULL,
      description  VARCHAR(255),
      created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE UNIQUE INDEX roles_name_lower_idx ON flowdesk.roles (LOWER(name));

    -- ========== PERMISSIONS ==========
    -- name convention: "<resource>:<action>", e.g. "projects:create"
    CREATE TABLE flowdesk.permissions (
      permission_id  SERIAL PRIMARY KEY,
      name           VARCHAR(100) NOT NULL,
      description    VARCHAR(255),
      created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE UNIQUE INDEX permissions_name_lower_idx ON flowdesk.permissions (LOWER(name));

    -- ========== ROLE <-> PERMISSION (many-to-many) ==========
    CREATE TABLE flowdesk.role_permissions (
      role_id        INTEGER NOT NULL REFERENCES flowdesk.roles(role_id) ON DELETE CASCADE,
      permission_id  INTEGER NOT NULL REFERENCES flowdesk.permissions(permission_id) ON DELETE CASCADE,
      PRIMARY KEY (role_id, permission_id)
    );

    -- ========== USER <-> ROLE (many-to-many) ==========
    CREATE TABLE flowdesk.user_roles (
      user_id  INTEGER NOT NULL REFERENCES flowdesk.users(user_id) ON DELETE CASCADE,
      role_id  INTEGER NOT NULL REFERENCES flowdesk.roles(role_id) ON DELETE CASCADE,
      PRIMARY KEY (user_id, role_id)
    );

    -- ========== REFRESH TOKENS ==========
    -- We never store the raw token — only a SHA-256 hash of it. If this table
    -- leaks, the tokens inside it are useless to an attacker.
    CREATE TABLE flowdesk.refresh_tokens (
      refresh_token_id  SERIAL PRIMARY KEY,
      user_id           INTEGER NOT NULL REFERENCES flowdesk.users(user_id) ON DELETE CASCADE,
      token_hash        VARCHAR(255) NOT NULL,
      revoked           BOOLEAN NOT NULL DEFAULT false,
      expires_at        TIMESTAMPTZ NOT NULL,
      created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX refresh_tokens_user_id_idx ON flowdesk.refresh_tokens (user_id);
    CREATE UNIQUE INDEX refresh_tokens_token_hash_idx ON flowdesk.refresh_tokens (token_hash);

    -- ========== SEED DATA ==========
    INSERT INTO flowdesk.roles (name, description) VALUES
      ('admin',  'Full access to everything'),
      ('member', 'Standard workspace member'),
      ('viewer', 'Read-only access');

    INSERT INTO flowdesk.permissions (name, description) VALUES
      ('USERS_VIEW',       'View users'),
      ('USERS_MANAGE',     'Create, update, deactivate users'),
      ('PROJECTS_VIEW',    'View projects'),
      ('PROJECTS_MANAGE',  'Create, update, delete projects');

    -- admin: every permission
    INSERT INTO flowdesk.role_permissions (role_id, permission_id)
    SELECT r.role_id, p.permission_id
    FROM flowdesk.roles r CROSS JOIN flowdesk.permissions p
    WHERE r.name = 'admin';

    -- member: manage projects, read users
    INSERT INTO flowdesk.role_permissions (role_id, permission_id)
    SELECT r.role_id, p.permission_id
    FROM flowdesk.roles r, flowdesk.permissions p
    WHERE r.name = 'member' AND p.name IN ('PROJECTS_VIEW', 'PROJECTS_MANAGE', 'USERS_VIEW');

    -- viewer: read-only
    INSERT INTO flowdesk.role_permissions (role_id, permission_id)
    SELECT r.role_id, p.permission_id
    FROM flowdesk.roles r, flowdesk.permissions p
    WHERE r.name = 'viewer' AND p.name IN ('PROJECTS_VIEW', 'USERS_VIEW');
  

    -- Down Migration

    DROP TABLE IF EXISTS flowdesk.refresh_tokens CASCADE;
    DROP TABLE IF EXISTS flowdesk.user_roles CASCADE;
    DROP TABLE IF EXISTS flowdesk.role_permissions CASCADE;
    DROP TABLE IF EXISTS flowdesk.permissions CASCADE;
    DROP TABLE IF EXISTS flowdesk.roles CASCADE;
    DROP TABLE IF EXISTS flowdesk.users CASCADE;