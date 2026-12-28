import type { FastifyInstance, FastifyRequest } from 'fastify';

import { type Auth, AUTH_BASE_PATH, VISITOR_ADDRESS_HEADER } from './auth.js';
import { visitorAddress } from './visitor.js';

interface Endpoint {
  /** The body's fields passed on, all of them required: any other is dropped. */
  fields: readonly string[];
  /** What the API adds itself. */
  extra?: Readonly<Record<string, unknown>>;
  /** Better Auth reads it from the address with GET; the app always posts. */
  get?: true;
}

/** The Better Auth endpoints the app uses. Every other one answers 404, whatever an upgrade adds. */
const ENDPOINTS: Readonly<Record<string, Endpoint>> = {
  // Nobody is asked their name.
  '/sign-up/email': { fields: ['email', 'password'], extra: { name: '' } },
  '/verify-email': { fields: ['token'], get: true },
  '/sign-in/email': { fields: ['email', 'password'] },
  '/sign-out': { fields: [] },
  '/request-password-reset': { fields: ['email'] },
  '/reset-password': { fields: ['token', 'newPassword'] },
  '/change-password': {
    fields: ['currentPassword', 'newPassword'],
    extra: { revokeOtherSessions: true },
  },
  // Always with the password: a child has the tablet, not that.
  '/delete-user': { fields: ['password'] },
};

/** What Better Auth reads: the session, its cross-site checks and the session's record. */
const PASSED_HEADERS = [
  'cookie',
  'origin',
  'referer',
  'user-agent',
  'sec-fetch-site',
  'sec-fetch-mode',
  'sec-fetch-dest',
];

export const cookieHeaders = (request: FastifyRequest): Headers =>
  new Headers(request.headers.cookie ? { cookie: request.headers.cookie } : {});

const readFields = (
  body: unknown,
  fields: readonly string[],
): Record<string, string> | undefined => {
  const source = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>;
  const entries = fields.map((field) => [field, source[field]] as const);
  return entries.every((entry): entry is readonly [string, string] => {
    const [, value] = entry;
    return typeof value === 'string' && value !== '';
  })
    ? Object.fromEntries(entries)
    : undefined;
};

/** Sign-in, under /api: Better Auth's endpoints the app uses, and who is signed in. */
export const authRoutes =
  ({ auth, appOrigin }: { auth: Auth; appOrigin: string }) =>
  async (scope: FastifyInstance): Promise<void> => {
    scope.post<{ Params: { '*': string } }>('/auth/*', async (request, reply) => {
      const path = `/${request.params['*']}`;
      const endpoint = Object.hasOwn(ENDPOINTS, path) ? ENDPOINTS[path] : undefined;
      if (!endpoint) {
        return reply.code(404).send({ error: 'notFound' });
      }
      if (request.headers.origin !== appOrigin) {
        return reply.code(403).send({ error: 'forbidden' });
      }
      const fields = readFields(request.body, endpoint.fields);
      if (!fields) {
        return reply.code(400).send({ error: 'invalid' });
      }

      const headers = new Headers();
      for (const name of PASSED_HEADERS) {
        const value = request.headers[name];
        if (typeof value === 'string') {
          headers.set(name, value);
        }
      }
      const address = visitorAddress(
        request.headers['x-forwarded-for'],
        request.socket.remoteAddress,
      );
      if (address !== undefined) {
        headers.set(VISITOR_ADDRESS_HEADER, address);
      }
      const url = new URL(`${AUTH_BASE_PATH}${path}`, appOrigin);
      if (endpoint.get) {
        url.search = new URLSearchParams(fields).toString();
      } else {
        headers.set('content-type', 'application/json');
      }
      const response = await auth.handler(
        new Request(url, {
          method: endpoint.get ? 'GET' : 'POST',
          headers,
          ...(endpoint.get ? {} : { body: JSON.stringify({ ...fields, ...endpoint.extra }) }),
        }),
      );

      const cookies = response.headers.getSetCookie();
      if (cookies.length > 0) {
        void reply.header('set-cookie', cookies);
      }
      if (response.ok) {
        // Nothing else of the answer: it has the session's token, and for a sign-up, what it was sent.
        return reply.send({ ok: true });
      }
      // A redirect is a link that didn't work, which Better Auth would explain on a page of its own.
      const { code } = (await response.json().catch(() => ({}))) as { code?: unknown };
      return reply
        .code(response.status < 400 ? 400 : response.status)
        .send({ error: typeof code === 'string' ? code : 'unexpected' });
    });

    scope.get('/session', async (request, reply) => {
      const { account } = await auth.accountOf(cookieHeaders(request), { extend: false });
      return account ? { email: account.email } : reply.code(401).send({ error: 'signIn' });
    });
  };
