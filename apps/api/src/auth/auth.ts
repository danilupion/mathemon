import type { AuthPool } from '@mathemon/db/auth-pool';

import { MAX_PASSWORD, MIN_PASSWORD } from '@mathemon/domain/requests';
import { betterAuth } from 'better-auth';

import type { AccountMail } from '../mail/account-mail.js';

import { authSchema } from './schema.js';

export const AUTH_BASE_PATH = '/api/auth';

/** Host-only, https-only, and out of reach of the page's scripts. */
const COOKIE_PREFIX = '__Host-mathemon';

/** The header Better Auth reads the visitor's address from. Only the API writes it (visitor.ts). */
export const VISITOR_ADDRESS_HEADER = 'x-mathemon-visitor';

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** A family's tablet stays signed in while it's used: two months from the last day it was. */
const SESSION_SECONDS = 60 * DAY;

export interface AuthOptions {
  /** createAuthPool's connections, as mathemon_auth. */
  pool: AuthPool;
  secret: string;
  appOrigin: string;
  mail: AccountMail;
  /** An email that couldn't be sent, which nobody waits for. */
  onMailError: (error: unknown) => void;
}

const instance = ({ pool, secret, appOrigin, mail, onMailError }: AuthOptions) => {
  // Nobody waits for an email, so how long an answer takes never says whether an address has an account.
  const inBackground = (sending: Promise<void>): void => {
    sending.catch(onMailError);
  };
  return betterAuth({
    ...authSchema,
    appName: 'Mathemon',
    database: pool,
    secret,
    baseURL: appOrigin,
    basePath: AUTH_BASE_PATH,
    trustedOrigins: [appOrigin],
    user: { ...authSchema.user, deleteUser: { enabled: true } },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: MIN_PASSWORD,
      maxPasswordLength: MAX_PASSWORD,
      resetPasswordTokenExpiresIn: HOUR,
      revokeSessionsOnPasswordReset: true,
      onExistingUserSignUp: async ({ user }) => {
        inBackground(mail.alreadySignedUp(user.email));
      },
      sendResetPassword: async ({ user, token }) => {
        inBackground(mail.resetPassword(user.email, token));
      },
      onPasswordReset: async ({ user }) => {
        inBackground(mail.passwordChanged(user.email));
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      // Signing in with the right password before verifying sends the link again.
      sendOnSignIn: true,
      autoSignInAfterVerification: true,
      expiresIn: DAY,
      sendVerificationEmail: async ({ user, token }) => {
        inBackground(mail.verify(user.email, token));
      },
    },
    session: { ...authSchema.session, expiresIn: SESSION_SECONDS, updateAge: DAY },
    rateLimit: {
      ...authSchema.rateLimit,
      window: MINUTE,
      max: 60,
      // Per address: a household, or a school's whole network.
      customRules: {
        '/sign-in/email': { window: 5 * MINUTE, max: 15 },
        '/sign-up/email': { window: HOUR, max: 20 },
        '/request-password-reset': { window: HOUR, max: 10 },
        '/reset-password': { window: 5 * MINUTE, max: 10 },
        '/verify-email': { window: 5 * MINUTE, max: 20 },
        '/change-password': { window: 5 * MINUTE, max: 10 },
        '/delete-user': { window: 5 * MINUTE, max: 10 },
      },
    },
    advanced: {
      ...authSchema.advanced,
      cookiePrefix: COOKIE_PREFIX,
      // It would put `__Secure-` before `__Host-`; the attributes below make the cookies secure instead.
      useSecureCookies: false,
      defaultCookieAttributes: { secure: true, httpOnly: true, sameSite: 'lax', path: '/' },
      ipAddress: { ipAddressHeaders: [VISITOR_ADDRESS_HEADER] },
    },
    telemetry: { enabled: false },
    // Its warnings are people mistyping a password, and can name an address.
    logger: { level: 'error' },
  });
};

export interface Account {
  id: string;
  email: string;
}

/** What the API uses of Better Auth. */
export interface Auth {
  handler: (request: Request) => Promise<Response>;
  /**
   * Whose session the request carries. With `extend`, a session in use lasts longer, and `cookies` must reach the
   * browser with the answer.
   */
  accountOf: (
    headers: Headers,
    options: { extend: boolean },
  ) => Promise<{ account: Account | undefined; cookies: string[] }>;
}

export const createAuth = (options: AuthOptions): Auth => {
  const auth = instance(options);
  return {
    handler: auth.handler,
    accountOf: async (headers, { extend }) => {
      const { response: found, headers: answered } = await auth.api.getSession({
        headers,
        query: { disableRefresh: !extend },
        returnHeaders: true,
      });
      return {
        account: found ? { id: found.user.id, email: found.user.email } : undefined,
        cookies: answered.getSetCookie(),
      };
    },
  };
};
