// Shared by the setup, the servers' settings and the tests. Node runs it as it is, so it imports nothing of the project.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const envFile = fileURLToPath(new URL('../.env', import.meta.url));
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

/** The run's own database, rebuilt before every run. */
export const DATABASE = 'mathemon_e2e';

/** A role's connection to it: the test database's, renamed. */
const url = (name: string, database = DATABASE): string => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set. Copy .env.example to .env and run \`pnpm db:up\`.`);
  }
  const parsed = new URL(value);
  parsed.pathname = `/${database}`;
  return parsed.toString();
};

export const urls = () => ({
  /** The superuser, on a database that already exists, to create this one. */
  superuser: url('TEST_SUPERUSER_DATABASE_URL', 'mathemon_test'),
  /** And on this one, for what a test can't do through the app. */
  superuserHere: url('TEST_SUPERUSER_DATABASE_URL'),
  owner: url('TEST_DATABASE_URL'),
  app: url('TEST_APP_DATABASE_URL'),
  auth: url('TEST_AUTH_DATABASE_URL'),
});

export const PORTS = {
  gateway: 3395,
  web: 3396,
  api: 4395,
  google: 4397,
  plausible: 4398,
} as const;

/** The one origin the browser sees. */
export const ORIGIN = `http://localhost:${PORTS.gateway}`;

export const SECRET = 'an-e2e-secret-of-at-least-thirty-two-characters';
