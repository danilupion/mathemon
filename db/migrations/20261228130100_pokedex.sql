-- migrate:up

-- The Pokédex: every Pokémon a child met, one per round at most, and whether they caught it. What the Pokédex shows
-- (unknown, seen, caught) is worked out from these; like the rest of the history, they are never rewritten.
CREATE TABLE app.encounters (
  id          uuid PRIMARY KEY DEFAULT uuidv7(),
  family_id   uuid NOT NULL,
  child_id    uuid NOT NULL,
  round_id    uuid NOT NULL UNIQUE,
  species     smallint NOT NULL CHECK (species > 0),   -- its national Pokédex number (packages/domain, pokemon)
  caught      boolean NOT NULL,
  met_at      timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (family_id, child_id, round_id) REFERENCES app.rounds (family_id, child_id, id) ON DELETE CASCADE
);
CREATE INDEX encounters_by_child ON app.encounters (family_id, child_id, species);

CREATE TRIGGER forbid_update BEFORE UPDATE ON app.encounters FOR EACH ROW EXECUTE FUNCTION private.forbid_update();

ALTER TABLE app.encounters ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT (family_id, child_id, round_id, species, caught) ON app.encounters TO mathemon_app;
CREATE POLICY own_family ON app.encounters TO mathemon_app
  USING (family_id = (SELECT private.my_family()))
  WITH CHECK (family_id = (SELECT private.my_family()));

-- migrate:down
-- Forward-only: migrations are never rolled back. Recover by restoring a backup.
