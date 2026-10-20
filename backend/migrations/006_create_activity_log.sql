-- Up Migration
-- Record project activity with the complete shared activity type set.

CREATE TABLE flowdesk.activity_log (
  activity_id    SERIAL PRIMARY KEY,
  project_id     INTEGER NOT NULL REFERENCES flowdesk.projects(project_id) ON DELETE CASCADE,
  actor_id       INTEGER NOT NULL REFERENCES flowdesk.users(user_id),
  activity_type  VARCHAR(30) NOT NULL,
  message        VARCHAR(255) NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT activity_log_type_check CHECK (activity_type IN (
    'issue_created', 'issue_assigned', 'issue_status_changed',
    'comment_added', 'member_added', 'member_removed',
    'issue_moved_qa', 'issue_completed', 'project_created'
  ))
);
CREATE INDEX activity_log_project_recency_idx
  ON flowdesk.activity_log (project_id, created_at DESC, activity_id DESC);
CREATE INDEX activity_log_global_recency_idx
  ON flowdesk.activity_log (created_at DESC, activity_id DESC);

-- Down Migration

DROP TABLE IF EXISTS flowdesk.activity_log CASCADE;