import type { AuthPool } from '@mathemon/db/auth-pool';

import { betterAuth } from 'better-auth';

import type { GoogleConfig } from '../config.js';

import { logSignIn } from '../log.js';
import { authSchema } from './schema.js';

export const AUTH_BASE_PATH = '/api/auth';

/** Where the browser goes when signing in didn't work and nothing says where it came from, with `?error=`. */
export const SIGN_IN_PAGE = '/entrar';

/** Host-only, https-only, and out of reach of the page's scripts. */
export const COOKIE_PREFIX = '__Host-mathemon';

/** The header Better Auth reads the visitor's address from. Only the API writes it (visitor.ts). */
export const VISITOR_ADDRESS_HEADER = 'x-mathemon-visitor';

const MINUTE = 60;
const DAY = 24 * 60 * MINUTE;

/** A family's tablet stays signed in while it's used: two months from the last day it was. */
const SESSION_SECONDS = 60 * DAY;

/** How long after signing in the account can be deleted, or its PIN changed: a child has the tablet, not the way in. */
const RECENT_SECONDS = 10 * MINUTE;

export interface AuthOptions {
  /** createAuthPool's connections, as mathemon_auth. */
  pool: AuthPool;
  secret: string;
  appOrigin: string;
  google: GoogleConfig;
}

const instance = ({ pool, secret, appOrigin, google }: AuthOptions) =>
  betterAuth({
    ...authSchema,
    appName: 'Mathemon',
    database: pool,
    secret,
    baseURL: appOrigin,
    basePath: AUTH_BASE_PATH,
    trustedOrigins: [appOrigin],
    // The only way in (ADR-0004).
    socialProviders: {
      google: {
        ...google,
        // Who they are, and nothing else Google has.
        disableDefaultScope: true,
        scope: ['openid', 'email'],
        includeGrantedScopes: false,
        // An account is made the first time someone signs in, and never on the way to deleting one.
        disableImplicitSignUp: true,
        // A family's tablet may have several accounts: it always asks which.
        prompt: 'select_account',
        mapProfileToUser: () => ({ name: '', image: undefined }),
        // An account that changed its address at Google shows the new one.
        overrideUserInfoOnSignIn: true,
      },
    },
    user: { ...authSchema.user, deleteUser: { enabled: true } },
    account: {
      ...authSchema.account,
      // An account is its number at Google, never its address, which can become someone else's.
      accountLinking: { enabled: false },
      updateAccountOnSignIn: false,
    },
    databaseHooks: {
      user: { create: { before: async ({ emailVerified }) => emailVerified } },
      account: {
        create: {
          // Google's tokens have done their part once someone is in: the app asks Google for nothing else.
          before: async () => ({
            data: {
              accessToken: null,
              refreshToken: null,
              idToken: null,
              accessTokenExpiresAt: null,
              refreshTokenExpiresAt: null,
            },
          }),
        },
      },
    },
    session: {
      ...authSchema.session,
      expiresIn: SESSION_SECONDS,
      updateAge: DAY,
      freshAge: RECENT_SECONDS,
    },
    rateLimit: {
      ...authSchema.rateLimit,
      window: MINUTE,
      max: 60,
      // Per address: a household, or a school's whole network.
      customRules: {
        '/sign-in/social': { window: 5 * MINUTE, max: 30 },
        '/callback/google': { window: 5 * MINUTE, max: 30 },
        '/delete-user': { window: 5 * MINUTE, max: 10 },
      },
    },
    advanced: {
      ...authSchema.advanced,
      cookiePrefix: COOKIE_PREFIX,
      // It would put `__Secure-` before `__Host-`; the attributes below make the cookies secure instead.
      useSecureCookies: false,
      // `lax`, so they come along when Google sends the browser back.
      defaultCookieAttributes: { secure: true, httpOnly: true, sameSite: 'lax', path: '/' },
      ipAddress: { ipAddressHeaders: [VISITOR_ADDRESS_HEADER] },
    },
    onAPIError: { errorURL: `${appOrigin}${SIGN_IN_PAGE}` },
    telemetry: { enabled: false },
    logger: { level: 'error', log: logSignIn },
  });

export interface Account {
  id: string;
  email: string;
  /** Signed in moments ago, as deleting the account asks, and changing a PIN that was forgotten. */
  recent: boolean;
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
        account: found
          ? {
              id: found.user.id,
              email: found.user.email,
              recent: Date.now() - found.session.createdAt.getTime() < RECENT_SECONDS * 1000,
            }
          : undefined,
        cookies: answered.getSetCookie(),
      };
    },
  };
};
