-- migrate:up

-- On arriving in a region, a child chooses one of its three starters: a Pokémon caught without a round. `starter_of` is
-- the region's id (packages/domain, pokemon/regions), and there's one for each region.
ALTER TABLE app.encounters
  ALTER COLUMN round_id DROP NOT NULL,
  ADD COLUMN starter_of text CHECK (starter_of <> ''),
  ADD CONSTRAINT encounters_round_or_starter CHECK ((round_id IS NULL) = (starter_of IS NOT NULL)),
  ADD CONSTRAINT encounters_starter_is_caught CHECK (starter_of IS NULL OR caught),
  ADD CONSTRAINT encounters_one_starter UNIQUE (family_id, child_id, starter_of),
  -- Through the round until now, which a starter doesn't have.
  ADD CONSTRAINT encounters_child_fkey FOREIGN KEY (family_id, child_id)
    REFERENCES app.children (family_id, id) ON DELETE CASCADE;

GRANT INSERT (starter_of) ON app.encounters TO mathemon_app;

-- migrate:down
-- Forward-only: migrations are never rolled back. Recover by restoring a backup.
