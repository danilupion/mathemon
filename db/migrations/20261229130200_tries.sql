-- migrate:up

-- How many tries each question has when a round is corrected as it goes (packages/domain, round.ts, MAX_TRIES). One,
-- unless the family gives a child more. A round keeps what it started with, and one corrected at the end has one: nobody
-- is told that there's something to try again. Every round until now gave two.
ALTER TABLE app.children ADD COLUMN tries smallint NOT NULL DEFAULT 1 CHECK (tries BETWEEN 1 AND 3);
ALTER TABLE app.rounds ADD COLUMN tries smallint NOT NULL DEFAULT 2 CHECK (tries BETWEEN 1 AND 3);
ALTER TABLE app.rounds ADD CONSTRAINT rounds_tries_correction_check CHECK (correction = 'each' OR tries = 1);

GRANT UPDATE (tries) ON app.children TO mathemon_app;
GRANT INSERT (tries) ON app.rounds TO mathemon_app;

-- migrate:down
-- Forward-only: migrations are never rolled back. Recover by restoring a backup.
