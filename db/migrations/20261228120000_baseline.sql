-- migrate:up

-- Migrations run as the database's owner (mathemon_owner). The runtime roles mathemon_app and mathemon_auth are created
-- with the database, own nothing and cannot bypass row-level security (ADR-0002).

-- Only roles granted CONNECT explicitly may reach this database.
DO $$
BEGIN
  EXECUTE format('REVOKE ALL ON DATABASE %I FROM PUBLIC', current_database());
END
$$;

-- Nothing is reachable through the public schema; it only holds dbmate's bookkeeping.
REVOKE ALL ON SCHEMA public FROM PUBLIC;

-- Closed by default: functions and types the owner creates are not usable by PUBLIC. Every grant is explicit.
ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES REVOKE USAGE ON TYPES FROM PUBLIC;

-- `app` holds the tables; `private` holds functions, never tables.
CREATE SCHEMA app;
CREATE SCHEMA private;
REVOKE ALL ON SCHEMA app FROM PUBLIC;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA app, private TO mathemon_app;

-- Who is asking (ADR-0002 §2). The API sets it at the start of every transaction with set_config(..., true), so it never
-- outlives it. Unset means nobody, and every policy denies.
CREATE FUNCTION private.current_user_id() RETURNS uuid
  LANGUAGE sql STABLE PARALLEL SAFE
  SET search_path = ''
  AS $$ SELECT nullif(current_setting('app.user_id', true), '')::uuid $$;

GRANT EXECUTE ON FUNCTION private.current_user_id() TO mathemon_app;

-- What a child was asked and answered is never rewritten. Attached BEFORE UPDATE. Deleting is a matter of grants: the
-- API can delete a child or a family, and their history goes with them, but never a row of history on its own.
CREATE FUNCTION private.forbid_update() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = ''
  AS $$
  BEGIN
    RAISE EXCEPTION '%.% is never rewritten', TG_TABLE_SCHEMA, TG_TABLE_NAME
      USING ERRCODE = 'restrict_violation';
  END
  $$;

-- migrate:down
-- Forward-only: migrations are never rolled back. Recover by restoring a backup.
