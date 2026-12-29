-- migrate:up

-- A battle is a round of kind 'quest', whose questions are asked one at a time: what each is for, and how long there was
-- to answer it, are part of how it was asked. Hearts, turns and who won are worked out from them (packages/domain,
-- battle.ts), and stored nowhere.
CREATE TYPE app.move AS ENUM ('attack', 'strong', 'defend');   -- packages/domain, battle.ts (MOVES)
GRANT USAGE ON TYPE app.move TO mathemon_app;

ALTER TABLE app.questions
  ADD COLUMN move app.move,
  ADD COLUMN seconds smallint CHECK (seconds > 0),   -- null without a clock
  ADD CONSTRAINT questions_only_battles_have_a_clock CHECK (seconds IS NULL OR move IS NOT NULL);
GRANT INSERT (move, seconds) ON app.questions TO mathemon_app;

-- What it's about and who's in it: decided when it starts, and never changed.
CREATE TABLE app.battles (
  round_id   uuid PRIMARY KEY,
  family_id  uuid NOT NULL,
  child_id   uuid NOT NULL,
  skill      text NOT NULL CHECK (skill <> ''),
  level      smallint NOT NULL CHECK (level > 0),     -- the child's own when it started
  fighter    smallint NOT NULL CHECK (fighter > 0),   -- the child's Pokémon
  rival      smallint NOT NULL CHECK (rival > 0),     -- the wild one
  FOREIGN KEY (family_id, child_id, round_id) REFERENCES app.rounds (family_id, child_id, id) ON DELETE CASCADE
);
CREATE TRIGGER forbid_update BEFORE UPDATE ON app.battles FOR EACH ROW EXECUTE FUNCTION private.forbid_update();

ALTER TABLE app.battles ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON app.battles TO mathemon_app;
CREATE POLICY own_family ON app.battles TO mathemon_app
  USING (family_id = (SELECT private.my_family()))
  WITH CHECK (family_id = (SELECT private.my_family()));

-- One at a time.
CREATE UNIQUE INDEX rounds_one_open_battle ON app.rounds (family_id, child_id)
  WHERE kind = 'quest' AND finished_at IS NULL;

-- migrate:down
-- Forward-only: migrations are never rolled back. Recover by restoring a backup.
