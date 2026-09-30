DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'flowdesk'
          AND table_name = 'notifications'
          AND column_name = 'activity_id'
    ) THEN
        ALTER TABLE flowdesk.notifications
        RENAME COLUMN activity_id TO actor_id;
    END IF;
END $$;
