-- Up Migration

ALTER TABLE flowdesk.notifications RENAME COLUMN activity_id TO actor_id;

-- Down Migration

ALTER TABLE flowdesk.notifications RENAME COLUMN actor_id TO activity_id;