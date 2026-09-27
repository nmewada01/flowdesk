-- Up Migration

CREATE TABLE flowdesk.comments (
  comment_id  SERIAL PRIMARY KEY,
  issue_id    INTEGER NOT NULL REFERENCES flowdesk.issues(issue_id) ON DELETE CASCADE,
  author_id   INTEGER NOT NULL REFERENCES flowdesk.users(user_id),
  body        TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX comments_issue_id_idx ON flowdesk.comments (issue_id, created_at ASC);

-- Down Migration

DROP TABLE IF EXISTS flowdesk.comments CASCADE;