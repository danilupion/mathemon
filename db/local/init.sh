#!/bin/sh
# Mirrors the roles production's database has (ADR-0002): an owner that owns the database, and runtime roles that own
# nothing and can never bypass row-level security. Local development and CI only: the passwords come from the
# environment and are not secrets.
set -eu

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v owner_pw="$MATHEMON_OWNER_PASSWORD" -v app_pw="$MATHEMON_APP_PASSWORD" \
  -v auth_pw="$MATHEMON_AUTH_PASSWORD" <<'SQL'
CREATE ROLE mathemon_owner WITH LOGIN PASSWORD :'owner_pw';
-- The API: every signed-in request, through withActor.
CREATE ROLE mathemon_app WITH LOGIN PASSWORD :'app_pw'
  NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
-- Sign-in, inside the API: its own tables in the auth schema (milestone 2), nothing in app.
CREATE ROLE mathemon_auth WITH LOGIN PASSWORD :'auth_pw'
  NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;

-- `mathemon` for development, `mathemon_test` for the test suites (rebuilt from the migrations on every run).
CREATE DATABASE mathemon OWNER mathemon_owner;
CREATE DATABASE mathemon_test OWNER mathemon_owner;
GRANT CONNECT ON DATABASE mathemon, mathemon_test TO mathemon_app, mathemon_auth;
SQL
