-- migrate:up

-- Sign-in (ADR-0002 §3): Better Auth's tables, in a schema only mathemon_auth reaches, so no query run for a signed-in
-- family can read a password hash or a session. An API database test checks they are what Better Auth generates for
-- apps/api/src/auth/schema.ts.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'mathemon_auth') THEN
    RAISE EXCEPTION 'mathemon_auth does not exist: create it with the database first (ADR-0002)';
  END IF;
END
$$;

CREATE SCHEMA auth;
REVOKE ALL ON SCHEMA auth FROM PUBLIC;

CREATE TABLE auth.users (
  id uuid DEFAULT pg_catalog.gen_random_uuid() NOT NULL PRIMARY KEY,
  name text NOT NULL,   -- Better Auth's; always empty, since nobody is asked their name
  email text NOT NULL UNIQUE,
  email_verified boolean NOT NULL,
  image text,
  created_at timestamptz DEFAULT CURRENT_TIMESTAMP NOT NULL,
  updated_at timestamptz DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE auth.sessions (
  id uuid DEFAULT pg_catalog.gen_random_uuid() NOT NULL PRIMARY KEY,
  expires_at timestamptz NOT NULL,
  token text NOT NULL UNIQUE,
  created_at timestamptz DEFAULT CURRENT_TIMESTAMP NOT NULL,
  updated_at timestamptz NOT NULL,
  ip_address text,
  user_agent text,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE
);

CREATE TABLE auth.accounts (
  id uuid DEFAULT pg_catalog.gen_random_uuid() NOT NULL PRIMARY KEY,
  account_id text NOT NULL,
  provider_id text NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  access_token text,
  refresh_token text,
  id_token text,
  access_token_expires_at timestamptz,
  refresh_token_expires_at timestamptz,
  scope text,
  password text,
  created_at timestamptz DEFAULT CURRENT_TIMESTAMP NOT NULL,
  updated_at timestamptz NOT NULL
);

CREATE TABLE auth.verifications (
  id uuid DEFAULT pg_catalog.gen_random_uuid() NOT NULL PRIMARY KEY,
  identifier text NOT NULL,
  value text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz DEFAULT CURRENT_TIMESTAMP NOT NULL,
  updated_at timestamptz DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE auth.rate_limits (
  id uuid DEFAULT pg_catalog.gen_random_uuid() NOT NULL PRIMARY KEY,
  key text NOT NULL UNIQUE,
  count integer NOT NULL,
  last_request bigint NOT NULL
);

CREATE INDEX sessions_user_id_idx ON auth.sessions (user_id);
CREATE INDEX accounts_user_id_idx ON auth.accounts (user_id);
CREATE INDEX verifications_identifier_idx ON auth.verifications (identifier);

COMMENT ON COLUMN auth.users.email IS 'personal data';
COMMENT ON COLUMN auth.sessions.ip_address IS 'personal data';
COMMENT ON COLUMN auth.sessions.user_agent IS 'personal data';
COMMENT ON COLUMN auth.rate_limits.key IS 'personal data';

GRANT USAGE ON SCHEMA auth TO mathemon_auth;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON auth.users, auth.sessions, auth.accounts, auth.verifications, auth.rate_limits TO mathemon_auth;

-- Deleting an account leaves its family and, when nobody else is in it, deletes it with its children and their history.
ALTER TABLE app.family_members
  ADD CONSTRAINT family_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users (id) ON DELETE CASCADE;

CREATE FUNCTION private.delete_empty_family() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = ''
  AS $$
  BEGIN
    -- Two adults leaving at once wait for each other here, so the last one sees that nobody is left.
    PERFORM 1 FROM app.families f WHERE f.id = OLD.family_id FOR UPDATE;
    DELETE FROM app.families f
     WHERE f.id = OLD.family_id
       AND NOT EXISTS (SELECT 1 FROM app.family_members m WHERE m.family_id = OLD.family_id);
    RETURN NULL;
  END
  $$;

CREATE TRIGGER delete_empty_family AFTER DELETE ON app.family_members
  FOR EACH ROW EXECUTE FUNCTION private.delete_empty_family();

-- migrate:down
-- Forward-only: migrations are never rolled back. Recover by restoring a backup.
