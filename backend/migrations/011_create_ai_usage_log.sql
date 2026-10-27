-- Up Migration
-- Track AI usage without storing the caller's text or the model response.

CREATE TABLE flowdesk.ai_usage_log (
  ai_usage_log_id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES flowdesk.users(user_id) ON DELETE CASCADE,
  feature VARCHAR(40) NOT NULL,
  status VARCHAR(20) NOT NULL CHECK (status IN ('success', 'provider_error', 'invalid_output', 'timeout')),
  input_tokens INTEGER,
  output_tokens INTEGER,
  latency_ms INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ai_usage_log_user_created_at
  ON flowdesk.ai_usage_log (user_id, created_at DESC);

-- Down Migration

DROP INDEX IF EXISTS flowdesk.idx_ai_usage_log_user_created_at;
DROP TABLE IF EXISTS flowdesk.ai_usage_log CASCADE;
