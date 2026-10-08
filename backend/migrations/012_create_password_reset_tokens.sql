-- Up Migration

CREATE TABLE flowdesk.password_reset_tokens (
  password_reset_token_id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES flowdesk.users(user_id) ON DELETE CASCADE,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX password_reset_tokens_user_unused_idx
  ON flowdesk.password_reset_tokens (user_id)
  WHERE used_at IS NULL;

-- Down Migration

DROP TABLE IF EXISTS flowdesk.password_reset_tokens CASCADE;