-- Up Migration

CREATE INDEX activity_log_global_recency_idx
  ON flowdesk.activity_log (created_at DESC, activity_id DESC);

-- Down Migration

DROP INDEX IF EXISTS flowdesk.activity_log_global_recency_idx;