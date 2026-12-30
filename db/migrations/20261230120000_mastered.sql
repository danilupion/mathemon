-- migrate:up

-- Whether the round was of something the child had already mastered, which gives nothing new. It's said when the round
-- ends and kept, so that no later rule or school year takes back what an earlier round gave: all of those did count.
ALTER TABLE app.encounters ADD COLUMN mastered boolean NOT NULL DEFAULT false;
GRANT INSERT (mastered) ON app.encounters TO mathemon_app;

-- migrate:down
-- Forward-only: migrations are never rolled back. Recover by restoring a backup.
