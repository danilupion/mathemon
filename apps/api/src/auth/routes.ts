import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';

import { type SignInReason, signInSchema } from '@mathemon/domain/requests';

import { parse } from '../refusal.js';
import { type Auth, AUTH_BASE_PATH, SIGN_IN_PAGE, VISITOR_ADDRESS_HEADER } from './auth.js';
import { visitorAddress } from './visitor.js';

/** Where Google's visitors go once they're in, and where when they aren't, with `?error=`. */
const FLOWS: Readonly<Record<SignInReason, Readonly<Record<string, unknown>>>> = {
  signIn: { callbackURL: '/', errorCallbackURL: SIGN_IN_PAGE, requestSignUp: true },
  deleteAccount: { callbackURL: '/familia/borrar', errorCallbackURL: '/familia/borrar' },
  forgotPin: { callbackURL: '/familia/pin', errorCallbackURL: '/familia/pin' },
};

/** Someone who wanted to see a round goes back to it. */
const toRound = (round: string) => ({
  callbackURL: `/ronda/${round}`,
  errorCallbackURL: `${SIGN_IN_PAGE}?ronda=${round}`,
});

/** What Google sends back that Better Auth reads. */
const CALLBACK_FIELDS = ['code', 'state', 'error', 'iss'];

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

/**
 * Sign-in, under /api: the few Better Auth endpoints the app uses, each called with what the API decides. Every other
 * one answers 404, whatever an upgrade adds.
 */
export const authRoutes =
  ({ auth, appOrigin }: { auth: Auth; appOrigin: string }) =>
  async (scope: FastifyInstance): Promise<void> => {
    /** Asks Better Auth, and gives the browser the cookies it answers with. */
    const ask = async (
      request: FastifyRequest,
      reply: FastifyReply,
      path: string,
      body?: Readonly<Record<string, unknown>>,
    ): Promise<Response> => {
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
      if (body) {
        headers.set('content-type', 'application/json');
      }
      const response = await auth.handler(
        new Request(new URL(`${AUTH_BASE_PATH}${path}`, appOrigin), {
          headers,
          ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
        }),
      );
      const cookies = response.headers.getSetCookie();
      if (cookies.length > 0) {
        void reply.header('set-cookie', cookies);
      }
      return response;
    };

    const refuse = async (reply: FastifyReply, response: Response): Promise<FastifyReply> => {
      const { code } = (await response.json().catch(() => ({}))) as { code?: unknown };
      return reply
        .code(response.status < 400 ? 500 : response.status)
        .send({ error: typeof code === 'string' ? code : 'unexpected' });
    };

    // Anything but a GET must come from one of the app's own pages, which every browser says in `Origin`.
    scope.addHook('onRequest', async (request, reply) => {
      if (request.method !== 'GET' && request.headers.origin !== appOrigin) {
        return reply.code(403).send({ error: 'forbidden' });
      }
    });

    /** Where to send the browser to sign in at Google. */
    scope.post('/auth/google', async (request, reply) => {
      const { reason, round } = parse(signInSchema, request.body);
      const { account } =
        reason === 'signIn' ? {} : await auth.accountOf(cookieHeaders(request), { extend: false });
      const response = await ask(request, reply, '/sign-in/social', {
        provider: 'google',
        ...FLOWS[reason],
        ...(reason === 'signIn' && round !== undefined ? toRound(round) : {}),
        disableRedirect: true,
        ...(account ? { loginHint: account.email } : {}),
      });
      if (!response.ok) {
        return refuse(reply, response);
      }
      const { url } = (await response.json()) as { url: string };
      return { url };
    });

    /** Where Google sends the browser back: in, or to where they came from with what happened. */
    scope.get<{ Querystring: Record<string, unknown> }>(
      '/auth/callback/google',
      async (request, reply) => {
        const sent = CALLBACK_FIELDS.flatMap((name) => {
          const value = request.query[name];
          return typeof value === 'string' ? [[name, value]] : [];
        });
        const response = await ask(
          request,
          reply,
          `/callback/google?${new URLSearchParams(sent).toString()}`,
        );
        const location = response.headers.get('location');
        return reply.redirect(
          location !== null && response.status >= 300 && response.status < 400
            ? location
            : `${SIGN_IN_PAGE}?error=${response.status === 429 ? 'limit' : 'failed'}`,
        );
      },
    );

    // `revoke-sessions` closes the account's on every device, this one's too.
    for (const path of ['/sign-out', '/revoke-sessions', '/delete-user']) {
      scope.post(`/auth${path}`, async (request, reply) => {
        const response = await ask(request, reply, path, {});
        return response.ok ? { ok: true } : refuse(reply, response);
      });
    }

    scope.get('/session', async (request, reply) => {
      const { account } = await auth.accountOf(cookieHeaders(request), { extend: false });
      return account
        ? { email: account.email, recent: account.recent }
        : reply.code(401).send({ error: 'signIn' });
    });
  };
