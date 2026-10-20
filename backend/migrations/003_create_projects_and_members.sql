-- Up Migration
-- Create projects and their user membership relation.

CREATE TABLE flowdesk.projects (
  project_id     SERIAL PRIMARY KEY,
  name           VARCHAR(150) NOT NULL,
  key            VARCHAR(10) NOT NULL,
  description    VARCHAR(500),
  status         VARCHAR(20) NOT NULL DEFAULT 'active',
  issue_counter  INTEGER NOT NULL DEFAULT 0,
  created_by     INTEGER NOT NULL REFERENCES flowdesk.users(user_id),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT projects_status_check CHECK (status IN ('active', 'on-hold', 'completed'))
);
CREATE UNIQUE INDEX projects_key_upper_idx ON flowdesk.projects (UPPER(key));

CREATE TABLE flowdesk.project_members (
  project_id  INTEGER NOT NULL REFERENCES flowdesk.projects(project_id) ON DELETE CASCADE,
  user_id     INTEGER NOT NULL REFERENCES flowdesk.users(user_id) ON DELETE CASCADE,
  added_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (project_id, user_id)
);
CREATE INDEX project_members_user_id_idx ON flowdesk.project_members (user_id);

-- Down Migration

DROP TABLE IF EXISTS flowdesk.project_members CASCADE;
DROP TABLE IF EXISTS flowdesk.projects CASCADE;