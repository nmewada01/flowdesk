-- Up Migration
-- Create identity, role, and permission tables without inserting seed data.

CREATE TABLE flowdesk.users (
  user_id        SERIAL PRIMARY KEY,
  email          VARCHAR(255) NOT NULL,
  username       VARCHAR(30) NOT NULL,
  password_hash  VARCHAR(255),
  name           VARCHAR(150) NOT NULL,
  provider       VARCHAR(20) NOT NULL DEFAULT 'local',
  google_id      VARCHAR(255),
  is_active      BOOLEAN NOT NULL DEFAULT true,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT users_provider_check
    CHECK (provider IN ('local', 'google')),
  CONSTRAINT users_has_credential_check
    CHECK (password_hash IS NOT NULL OR google_id IS NOT NULL)
);

CREATE UNIQUE INDEX users_email_lower_idx ON flowdesk.users (LOWER(email));
CREATE UNIQUE INDEX users_username_lower_idx ON flowdesk.users (LOWER(username));
CREATE UNIQUE INDEX users_google_id_idx ON flowdesk.users (google_id) WHERE google_id IS NOT NULL;

CREATE TABLE flowdesk.roles (
  role_id      SERIAL PRIMARY KEY,
  name         VARCHAR(50) NOT NULL,
  description  VARCHAR(255),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX roles_name_lower_idx ON flowdesk.roles (LOWER(name));

CREATE TABLE flowdesk.permissions (
  permission_id  SERIAL PRIMARY KEY,
  name           VARCHAR(100) NOT NULL,
  description    VARCHAR(255),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX permissions_name_lower_idx ON flowdesk.permissions (LOWER(name));

CREATE TABLE flowdesk.role_permissions (
  role_id        INTEGER NOT NULL REFERENCES flowdesk.roles(role_id) ON DELETE CASCADE,
  permission_id  INTEGER NOT NULL REFERENCES flowdesk.permissions(permission_id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE flowdesk.user_roles (
  user_id  INTEGER NOT NULL REFERENCES flowdesk.users(user_id) ON DELETE CASCADE,
  role_id   INTEGER NOT NULL REFERENCES flowdesk.roles(role_id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, role_id)
);

-- Down Migration

DROP TABLE IF EXISTS flowdesk.user_roles CASCADE;
DROP TABLE IF EXISTS flowdesk.role_permissions CASCADE;
DROP TABLE IF EXISTS flowdesk.permissions CASCADE;
DROP TABLE IF EXISTS flowdesk.roles CASCADE;
DROP TABLE IF EXISTS flowdesk.users CASCADE;