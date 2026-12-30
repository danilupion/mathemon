-- migrate:up

-- What opens the adults' pages, if the family has set one: a salted hash, never the PIN. A family has one row, so this
-- is also what a request locks to change something of the whole family one at a time.
ALTER TABLE app.families ADD COLUMN pin text CHECK (pin <> '');
GRANT UPDATE (pin) ON app.families TO mathemon_app;

-- migrate:down
-- Forward-only: migrations are never rolled back. Recover by restoring a backup.
