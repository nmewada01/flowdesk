-- Up Migration

ALTER TABLE flowdesk.users ADD COLUMN username VARCHAR(30);

WITH raw_handles AS (
  SELECT
    user_id,
    COALESCE(NULLIF(trim(BOTH '_' FROM regexp_replace(
      lower(split_part(email, '@', 1)), '[^a-z0-9_]', '_', 'g'
    )), ''), 'user') AS raw_handle
  FROM flowdesk.users
)
UPDATE flowdesk.users AS users
SET username = LEFT(
  CASE WHEN length(raw_handles.raw_handle) < 3 THEN raw_handles.raw_handle || '_user'
       ELSE raw_handles.raw_handle
  END,
  29 - length(users.user_id::text)
) || '_' || users.user_id
FROM raw_handles
WHERE raw_handles.user_id = users.user_id;

ALTER TABLE flowdesk.users ALTER COLUMN username SET NOT NULL;
CREATE UNIQUE INDEX users_username_lower_idx ON flowdesk.users (LOWER(username));

ALTER TABLE flowdesk.comments
  ADD COLUMN parent_comment_id INTEGER REFERENCES flowdesk.comments(comment_id) ON DELETE SET NULL;
CREATE INDEX comments_parent_comment_id_idx ON flowdesk.comments (parent_comment_id);

CREATE TABLE flowdesk.comment_mentions (
  comment_id INTEGER NOT NULL REFERENCES flowdesk.comments(comment_id) ON DELETE CASCADE,
  mentioned_user_id INTEGER NOT NULL REFERENCES flowdesk.users(user_id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (comment_id, mentioned_user_id)
);
CREATE INDEX comment_mentions_user_id_idx ON flowdesk.comment_mentions (mentioned_user_id, comment_id);

ALTER TABLE flowdesk.notifications
  ADD COLUMN type VARCHAR(30) NOT NULL DEFAULT 'activity',
  ADD COLUMN comment_id INTEGER REFERENCES flowdesk.comments(comment_id) ON DELETE SET NULL;
CREATE UNIQUE INDEX notifications_recipient_comment_idx
  ON flowdesk.notifications (recipient_id, comment_id)
  WHERE comment_id IS NOT NULL;

CREATE TABLE flowdesk.email_outbox (
  email_outbox_id BIGSERIAL PRIMARY KEY,
  notification_id INTEGER NOT NULL UNIQUE REFERENCES flowdesk.notifications(notification_id) ON DELETE CASCADE,
  recipient_email VARCHAR(255) NOT NULL,
  payload JSONB NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  available_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  locked_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX email_outbox_pending_idx ON flowdesk.email_outbox (available_at, email_outbox_id)
  WHERE sent_at IS NULL;

-- Down Migration

DROP TABLE IF EXISTS flowdesk.email_outbox;
DROP INDEX IF EXISTS flowdesk.notifications_recipient_comment_idx;
ALTER TABLE flowdesk.notifications DROP COLUMN IF EXISTS comment_id;
ALTER TABLE flowdesk.notifications DROP COLUMN IF EXISTS type;
DROP INDEX IF EXISTS flowdesk.comment_mentions_user_id_idx;
DROP TABLE IF EXISTS flowdesk.comment_mentions;
DROP INDEX IF EXISTS flowdesk.comments_parent_comment_id_idx;
ALTER TABLE flowdesk.comments DROP COLUMN IF EXISTS parent_comment_id;
DROP INDEX IF EXISTS flowdesk.users_username_lower_idx;
ALTER TABLE flowdesk.users DROP COLUMN IF EXISTS username;