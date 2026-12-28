/** The API's settings, from the environment. Errors never echo a secret or a connection string. */
export interface ApiConfig {
  host: string;
  port: number;
  logLevel: string;
  /** The app's origin: the only one writes may come from, and where the links in emails lead. */
  appOrigin: string;
  /** mathemon_app's connection: every signed-in request, through withActor (ADR-0002 §2). */
  appDatabaseUrl: string;
  /** mathemon_auth's connection: sign-in's tables only (ADR-0002 §3). */
  authDatabaseUrl: string;
  /** Signs session cookies and the links that verify an email. */
  authSecret: string;
  mail: MailConfig;
}

/** Where email goes: a mail server or, on this machine only, a folder (or the log without one). */
export type MailConfig =
  { kind: 'smtp'; smtpUrl: string; from: string } | { kind: 'local'; folder: string | undefined };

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

/** The address alone: the mailer adds the name families see. */
const readSender = (env: NodeJS.ProcessEnv): string => {
  const from = required(env, 'MAIL_FROM');
  if (!/^[^\s<>@]+@[^\s<>@]+$/.test(from)) {
    throw new Error('MAIL_FROM must be an email address alone, with no name');
  }
  return from;
};

const readMail = (env: NodeJS.ProcessEnv, origin: URL): MailConfig => {
  if (env.SMTP_URL) {
    return { kind: 'smtp', smtpUrl: env.SMTP_URL, from: readSender(env) };
  }
  // Links that open an account never go to a log or a folder in production.
  if (!isLoopback(origin.hostname)) {
    throw new Error('SMTP_URL is not set');
  }
  return { kind: 'local', folder: env.MAIL_FOLDER };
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
    mail: readMail(env, origin),
  };
};
