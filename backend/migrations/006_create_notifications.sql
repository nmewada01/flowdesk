-- Up Migration

CREATE TABLE flowdesk.notifications (
  notification_id  SERIAL PRIMARY KEY,
  recipient_id     INTEGER NOT NULL REFERENCES flowdesk.users(user_id) ON DELETE CASCADE,
  activity_id         INTEGER REFERENCES flowdesk.users(user_id),
  message          VARCHAR(255) NOT NULL,
  project_id       INTEGER REFERENCES flowdesk.projects(project_id) ON DELETE CASCADE,
  issue_id         INTEGER REFERENCES flowdesk.issues(issue_id) ON DELETE CASCADE,
  is_read          BOOLEAN NOT NULL DEFAULT false,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX notifications_recipient_recency_idx ON flowdesk.notifications (recipient_id, created_at DESC);
-- Partial index: the one query pattern that matters most (unread badge
-- count) never touches already-read rows, so there's no point indexing them.
CREATE INDEX notifications_recipient_unread_idx ON flowdesk.notifications (recipient_id) WHERE is_read = false;

-- Down Migration

DROP TABLE IF EXISTS flowdesk.notifications CASCADE;