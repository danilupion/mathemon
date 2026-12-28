/** The API's settings, from the environment. Errors never echo a secret or a connection string. */
export interface ApiConfig {
  host: string;
  port: number;
  logLevel: string;
  /** The app's origin: the only one writes may come from, and where Google sends people back. */
  appOrigin: string;
  /** mathemon_app's connection: every signed-in request, through withActor (ADR-0002 §2). */
  appDatabaseUrl: string;
  /** mathemon_auth's connection: sign-in's tables only (ADR-0002 §3). */
  authDatabaseUrl: string;
  /** Signs session cookies. */
  authSecret: string;
  google: GoogleConfig;
}

/** The OAuth client people sign in with. */
export interface GoogleConfig {
  clientId: string;
  clientSecret: string;
  /** On this machine only: a page that stands in for Google's (apps/api/dev). */
  authorizationEndpoint?: string;
}

const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'];

/** Shorter than this, a secret is guessable. */
const MIN_SECRET_LENGTH = 32;

/** Hosts a browser treats as secure over plain http, so `Secure` cookies work there: development and tests only. */
const isLoopback = (hostname: string): boolean =>
  hostname === 'localhost' || hostname.endsWith('.localhost') || hostname === '127.0.0.1';

const required = (env: NodeJS.ProcessEnv, name: string): string => {
  const value = env[name];
  if (!value) {
    throw new Error(`${name} is not set`);
  }
  return value;
};

/** An origin and nothing else: https (or http on a loopback host), with no path, query or credentials. */
const readOrigin = (value: string): URL => {
  const url = URL.parse(value);
  if (
    url === null ||
    url.origin !== value ||
    !(url.protocol === 'https:' || (url.protocol === 'http:' && isLoopback(url.hostname)))
  ) {
    throw new Error(
      'APP_ORIGIN must be an https origin (http only on a loopback host), with no path',
    );
  }
  return url;
};

const readGoogle = (env: NodeJS.ProcessEnv, origin: URL): GoogleConfig => {
  const client = {
    clientId: required(env, 'GOOGLE_CLIENT_ID'),
    clientSecret: required(env, 'GOOGLE_CLIENT_SECRET'),
  };
  const authorizationEndpoint = env.GOOGLE_AUTHORIZATION_ENDPOINT;
  if (!authorizationEndpoint) {
    return client;
  }
  if (!isLoopback(origin.hostname)) {
    throw new Error('GOOGLE_AUTHORIZATION_ENDPOINT is only for an app on this machine');
  }
  return { ...client, authorizationEndpoint };
};

export const loadConfig = (env: NodeJS.ProcessEnv): ApiConfig => {
  const port = Number(env.PORT ?? 4000);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error('PORT must be a port number');
  }
  const logLevel = env.LOG_LEVEL ?? 'info';
  if (!LOG_LEVELS.includes(logLevel)) {
    throw new Error(`LOG_LEVEL must be one of ${LOG_LEVELS.join(', ')}`);
  }
  const authSecret = required(env, 'BETTER_AUTH_SECRET');
  if (authSecret.length < MIN_SECRET_LENGTH) {
    throw new Error(`BETTER_AUTH_SECRET must have at least ${MIN_SECRET_LENGTH} characters`);
  }
  const origin = readOrigin(required(env, 'APP_ORIGIN'));
  return {
    host: env.HOST ?? '127.0.0.1',
    port,
    logLevel,
    appOrigin: origin.origin,
    appDatabaseUrl: required(env, 'APP_DATABASE_URL'),
    authDatabaseUrl: required(env, 'AUTH_DATABASE_URL'),
    authSecret,
    google: readGoogle(env, origin),
  };
};
