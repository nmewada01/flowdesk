-- Up Migration

ALTER TABLE flowdesk.projects ADD COLUMN issue_counter INTEGER NOT NULL DEFAULT 0;

CREATE TABLE flowdesk.issues (
  issue_id      SERIAL PRIMARY KEY,
  project_id    INTEGER NOT NULL REFERENCES flowdesk.projects(project_id) ON DELETE CASCADE,
  issue_key     VARCHAR(20) NOT NULL,
  title         VARCHAR(255) NOT NULL,
  description   TEXT,
  status        VARCHAR(20) NOT NULL DEFAULT 'todo',
  priority      VARCHAR(20) NOT NULL DEFAULT 'medium',
  assignee_id   INTEGER REFERENCES flowdesk.users(user_id) ON DELETE SET NULL,
  reporter_id   INTEGER NOT NULL REFERENCES flowdesk.users(user_id),
  due_date      TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT issues_status_check CHECK (status IN ('todo', 'in-progress', 'qa', 'done')),
  CONSTRAINT issues_priority_check CHECK (priority IN ('low', 'medium', 'high', 'urgent'))
);

CREATE UNIQUE INDEX issues_key_idx ON flowdesk.issues (issue_key);
CREATE INDEX issues_project_id_idx ON flowdesk.issues (project_id);
CREATE INDEX issues_assignee_id_idx ON flowdesk.issues (assignee_id);

-- Down Migration

DROP TABLE IF EXISTS flowdesk.issues CASCADE;
ALTER TABLE flowdesk.projects DROP COLUMN IF EXISTS issue_counter;