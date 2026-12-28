import pg from 'pg';

import { createPool } from './pool.js';

export interface AuthPoolOptions {
  /** Connection string for mathemon_auth. Never another role. */
  connectionString: string;
  maxConnections?: number;
  applicationName?: string;
}

/** `bigint` as a number, not pg's default string: Better Auth's rate limiter keeps epoch milliseconds in one. */
const authTypes: pg.CustomTypesConfig = {
  getTypeParser: ((oid: number, format?: 'text' | 'binary') =>
    oid === pg.types.builtins.INT8 && format !== 'binary'
      ? (value: string) => Number(value)
      : pg.types.getTypeParser(oid, format)) as pg.CustomTypesConfig['getTypeParser'],
};

/**
 * The connections sign-in runs on (ADR-0002 §3): as mathemon_auth, which reaches only the `auth` schema, with that
 * schema on the search path so Better Auth's unqualified table names find its tables.
 */
export const createAuthPool = ({
  connectionString,
  maxConnections = 5,
  applicationName,
}: AuthPoolOptions): pg.Pool =>
  createPool({
    connectionString,
    max: maxConnections,
    application_name: applicationName,
    options: '-c search_path=auth',
    types: authTypes,
  });

export type AuthPool = ReturnType<typeof createAuthPool>;
