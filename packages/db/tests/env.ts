import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const envFile = `${root}.env`;
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

const required = (name: string): string => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set. Copy .env.example to .env and run \`pnpm db:up\`.`);
  }
  return value;
};

/** mathemon_owner on mathemon_test: migrations run as the owner, as in production. */
export const ownerUrl = (): string => required('TEST_DATABASE_URL');

/** Superuser on mathemon_test: tests switch to the runtime roles with SET LOCAL ROLE. */
export const superuserUrl = (): string => required('TEST_SUPERUSER_DATABASE_URL');

/** The API's runtime role on mathemon_test, as production connects. */
export const appUrl = (): string => required('TEST_APP_DATABASE_URL');

export const migrationsDir = `${root}db/migrations`;
