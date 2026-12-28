// Before every run: the e2e database is made again from the migrations, as the owner; there's no old mail; and the web
// app's standalone server has its files beside it, as in its image.
import { resolveBinary } from 'dbmate';
import { execFile } from 'node:child_process';
import { cp, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import pg from 'pg';

import { DATABASE, MAIL_FOLDER, urls } from './env.ts';

const { superuser, owner } = urls();

const admin = new pg.Client({ connectionString: superuser });
await admin.connect();
await admin.query(`DROP DATABASE IF EXISTS ${DATABASE} WITH (FORCE)`);
await admin.query(`CREATE DATABASE ${DATABASE} OWNER mathemon_owner`);
await admin.query(`GRANT CONNECT ON DATABASE ${DATABASE} TO mathemon_app, mathemon_auth`);
await admin.end();

await promisify(execFile)(resolveBinary(), [
  '--url',
  owner,
  '--migrations-dir',
  fileURLToPath(new URL('../db/migrations', import.meta.url)),
  '--no-dump-schema',
  'up',
]);
await rm(MAIL_FOLDER, { recursive: true, force: true });

const web = new URL('../apps/web/', import.meta.url);
const standalone = new URL('.next/standalone/apps/web/', web);
for (const folder of ['.next/static', 'public']) {
  await cp(new URL(folder, web), new URL(folder, standalone), { recursive: true });
}
