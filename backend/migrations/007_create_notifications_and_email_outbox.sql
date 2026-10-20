-- Up Migration
-- Create in-app notifications and their durable email delivery outbox.

CREATE TABLE flowdesk.notifications (
  notification_id  SERIAL PRIMARY KEY,
  recipient_id     INTEGER NOT NULL REFERENCES flowdesk.users(user_id) ON DELETE CASCADE,
  actor_id         INTEGER REFERENCES flowdesk.users(user_id),
  type             VARCHAR(30) NOT NULL DEFAULT 'activity',
  message          VARCHAR(255) NOT NULL,
  project_id       INTEGER REFERENCES flowdesk.projects(project_id) ON DELETE CASCADE,
  issue_id         INTEGER REFERENCES flowdesk.issues(issue_id) ON DELETE CASCADE,
  comment_id       INTEGER REFERENCES flowdesk.comments(comment_id) ON DELETE SET NULL,
  is_read          BOOLEAN NOT NULL DEFAULT false,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX notifications_recipient_recency_idx
  ON flowdesk.notifications (recipient_id, created_at DESC);
CREATE INDEX notifications_recipient_unread_idx
  ON flowdesk.notifications (recipient_id)
  WHERE is_read = false;
CREATE UNIQUE INDEX notifications_recipient_comment_idx
  ON flowdesk.notifications (recipient_id, comment_id)
  WHERE comment_id IS NOT NULL;

CREATE TABLE flowdesk.email_outbox (
  email_outbox_id  BIGSERIAL PRIMARY KEY,
  notification_id  INTEGER NOT NULL UNIQUE REFERENCES flowdesk.notifications(notification_id) ON DELETE CASCADE,
  recipient_email  VARCHAR(255) NOT NULL,
  payload          JSONB NOT NULL,
  attempts         INTEGER NOT NULL DEFAULT 0,
  available_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  locked_at        TIMESTAMPTZ,
  sent_at          TIMESTAMPTZ,
  last_error       TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX email_outbox_pending_idx
  ON flowdesk.email_outbox (available_at, email_outbox_id)
  WHERE sent_at IS NULL;
CREATE INDEX email_outbox_sent_at_idx
  ON flowdesk.email_outbox (sent_at)
  WHERE sent_at IS NOT NULL;

-- Down Migration

DROP TABLE IF EXISTS flowdesk.email_outbox CASCADE;
DROP TABLE IF EXISTS flowdesk.notifications CASCADE;