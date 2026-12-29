-- migrate:up

-- Whether a child's battles are against the clock, which their family can stop. From the next question on.
ALTER TABLE app.children ADD COLUMN battle_clock boolean NOT NULL DEFAULT true;
GRANT UPDATE (battle_clock) ON app.children TO mathemon_app;

-- migrate:down
-- Forward-only: migrations are never rolled back. Recover by restoring a backup.
