-- Up Migration
-- Create issue comments, threaded replies, and mentioned-user links.

CREATE TABLE flowdesk.comments (
  comment_id        SERIAL PRIMARY KEY,
  issue_id          INTEGER NOT NULL REFERENCES flowdesk.issues(issue_id) ON DELETE CASCADE,
  parent_comment_id INTEGER REFERENCES flowdesk.comments(comment_id) ON DELETE SET NULL,
  author_id         INTEGER NOT NULL REFERENCES flowdesk.users(user_id),
  body              TEXT NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX comments_issue_id_idx ON flowdesk.comments (issue_id, created_at ASC);
CREATE INDEX comments_parent_comment_id_idx ON flowdesk.comments (parent_comment_id);

CREATE TABLE flowdesk.comment_mentions (
  comment_id         INTEGER NOT NULL REFERENCES flowdesk.comments(comment_id) ON DELETE CASCADE,
  mentioned_user_id  INTEGER NOT NULL REFERENCES flowdesk.users(user_id) ON DELETE CASCADE,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (comment_id, mentioned_user_id)
);
CREATE INDEX comment_mentions_user_id_idx ON flowdesk.comment_mentions (mentioned_user_id, comment_id);

-- Down Migration

DROP TABLE IF EXISTS flowdesk.comment_mentions CASCADE;
DROP TABLE IF EXISTS flowdesk.comments CASCADE;