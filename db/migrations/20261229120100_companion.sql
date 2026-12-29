-- migrate:up

-- The Pokémon a child chose to keep them company, among those they caught: its national Pokédex number. Without one,
-- the last they caught does.
ALTER TABLE app.children ADD COLUMN companion smallint CHECK (companion > 0);

GRANT UPDATE (companion) ON app.children TO mathemon_app;

-- migrate:down
-- Forward-only: migrations are never rolled back. Recover by restoring a backup.
