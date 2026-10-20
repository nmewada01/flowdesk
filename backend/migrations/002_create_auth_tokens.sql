-- Up Migration
-- Store hashed refresh and password-reset tokens with expiry lookup indexes.

CREATE TABLE flowdesk.refresh_tokens (
  refresh_token_id  SERIAL PRIMARY KEY,
  user_id           INTEGER NOT NULL REFERENCES flowdesk.users(user_id) ON DELETE CASCADE,
  token_hash        CHAR(64) NOT NULL,
  revoked           BOOLEAN NOT NULL DEFAULT false,
  expires_at        TIMESTAMPTZ NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX refresh_tokens_user_id_idx ON flowdesk.refresh_tokens (user_id);
CREATE UNIQUE INDEX refresh_tokens_token_hash_idx ON flowdesk.refresh_tokens (token_hash);
CREATE INDEX refresh_tokens_expires_at_idx ON flowdesk.refresh_tokens (expires_at);

CREATE TABLE flowdesk.password_reset_tokens (
  password_reset_token_id  SERIAL PRIMARY KEY,
  user_id                  INTEGER NOT NULL REFERENCES flowdesk.users(user_id) ON DELETE CASCADE,
  token_hash               CHAR(64) NOT NULL UNIQUE,
  expires_at               TIMESTAMPTZ NOT NULL,
  used_at                  TIMESTAMPTZ,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX password_reset_tokens_user_unused_idx
  ON flowdesk.password_reset_tokens (user_id)
  WHERE used_at IS NULL;
CREATE INDEX password_reset_tokens_expires_at_idx
  ON flowdesk.password_reset_tokens (expires_at);

-- Down Migration

DROP TABLE IF EXISTS flowdesk.password_reset_tokens CASCADE;
DROP TABLE IF EXISTS flowdesk.refresh_tokens CASCADE;