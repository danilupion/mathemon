-- migrate:up

-- What a family has said of a skill for a child: to the front, because there's an exam, or out of sight, because it
-- hasn't been taught yet. Nothing about the rest.
CREATE TYPE app.skill_choice AS ENUM ('pinned', 'hidden');
GRANT USAGE ON TYPE app.skill_choice TO mathemon_app;

CREATE TABLE app.skill_choices (
  family_id  uuid NOT NULL,
  child_id   uuid NOT NULL,
  skill      text NOT NULL CHECK (skill <> ''),   -- its id (packages/domain, catalogue)
  choice     app.skill_choice NOT NULL,
  PRIMARY KEY (family_id, child_id, skill),
  FOREIGN KEY (family_id, child_id) REFERENCES app.children (family_id, id) ON DELETE CASCADE
);

ALTER TABLE app.skill_choices ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE (choice), DELETE ON app.skill_choices TO mathemon_app;
CREATE POLICY own_family ON app.skill_choices TO mathemon_app
  USING (family_id = (SELECT private.my_family()))
  WITH CHECK (family_id = (SELECT private.my_family()));

-- migrate:down
-- Forward-only: migrations are never rolled back. Recover by restoring a backup.
