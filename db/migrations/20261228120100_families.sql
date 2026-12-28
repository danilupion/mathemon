-- migrate:up

-- Families (ADR-0002): what isolates everyone's data. An account belongs to one family; children are profiles inside it,
-- never accounts.

CREATE TABLE app.families (
  id          uuid PRIMARY KEY DEFAULT uuidv7(),
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE app.family_members (
  family_id   uuid NOT NULL REFERENCES app.families ON DELETE CASCADE,
  user_id     uuid NOT NULL UNIQUE,   -- the account; a foreign key comes with sign-in's tables (milestone 2)
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (family_id, user_id)
);

-- Only what the app needs to know of a child: something to call them, and where to start. No full name, birth date,
-- school or email, here or anywhere else.
CREATE TABLE app.children (
  id          uuid PRIMARY KEY DEFAULT uuidv7(),
  family_id   uuid NOT NULL REFERENCES app.families ON DELETE CASCADE,
  nickname    text NOT NULL CHECK (nickname = btrim(nickname) AND length(nickname) BETWEEN 1 AND 30),
  -- 1 to 6 are primary, 7 to 10 are secondary (packages/domain, skills.ts).
  school_year smallint NOT NULL CHECK (school_year BETWEEN 1 AND 10),
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (family_id, id),             -- what everything of a child references, so none can cross families
  UNIQUE (family_id, nickname)
);

-- SECURITY DEFINER so that family_members' own policy can use it without recursing. Policies call it as
-- `family_id = (SELECT private.my_family())`, which Postgres evaluates once per statement.
CREATE FUNCTION private.my_family() RETURNS uuid
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path = ''
  AS $$ SELECT m.family_id FROM app.family_members m WHERE m.user_id = private.current_user_id() $$;

-- A family starts with the account that creates it, in one step: there is no INSERT grant on either table.
CREATE FUNCTION private.create_family() RETURNS uuid
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = ''
  AS $$
  DECLARE
    actor uuid := private.current_user_id();
    family uuid;
  BEGIN
    IF actor IS NULL THEN
      RAISE EXCEPTION 'creating a family needs a signed-in account' USING ERRCODE = 'insufficient_privilege';
    END IF;
    INSERT INTO app.families DEFAULT VALUES RETURNING id INTO family;
    INSERT INTO app.family_members (family_id, user_id) VALUES (family, actor);
    RETURN family;
  END
  $$;

GRANT EXECUTE ON FUNCTION private.my_family(), private.create_family() TO mathemon_app;

ALTER TABLE app.families ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.family_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.children ENABLE ROW LEVEL SECURITY;

-- Deleting a family deletes everything of it.
GRANT SELECT, DELETE ON app.families TO mathemon_app;
CREATE POLICY own_family ON app.families TO mathemon_app USING (id = (SELECT private.my_family()));

GRANT SELECT ON app.family_members TO mathemon_app;
CREATE POLICY own_family ON app.family_members TO mathemon_app USING (family_id = (SELECT private.my_family()));

GRANT SELECT, INSERT (family_id, nickname, school_year), UPDATE (nickname, school_year), DELETE
  ON app.children TO mathemon_app;
CREATE POLICY own_family ON app.children TO mathemon_app
  USING (family_id = (SELECT private.my_family()))
  WITH CHECK (family_id = (SELECT private.my_family()));

-- migrate:down
-- Forward-only: migrations are never rolled back. Recover by restoring a backup.
