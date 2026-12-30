import type { Database } from '@mathemon/db/client';

import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';

import type { Auth } from './auth/auth.js';

import { authRoutes } from './auth/routes.js';
import { battleRoutes } from './battles/routes.js';
import { pokemonRoutes } from './children/pokemon.js';
import { childRoutes } from './children/routes.js';
import { createAdults } from './family/adult.js';
import { familyRoutes } from './family/routes.js';
import { progressRoutes } from './progress/routes.js';
import { refusalOf } from './refusal.js';
import { roundRoutes } from './rounds/routes.js';
import { createSignedIn } from './signed-in.js';

export interface AppOptions {
  logger?: FastifyServerOptions['logger'];
  appOrigin: string;
  /** mathemon_app's pool, for every signed-in request. */
  db: Database;
  /** Better Auth, on mathemon_auth's pool. */
  auth: Auth;
  /** Signs what says that the PIN was given. */
  secret: string;
}

/** The API (ADR-0001): everything under `/api`, on the app's own origin, plus a liveness probe. */
export const buildApp = ({
  logger = false,
  appOrigin,
  db,
  auth,
  secret,
}: AppOptions): FastifyInstance => {
  const app = Fastify({
    logger,
    // Longer than a gateway's usual idle timeout (60 s), so the gateway closes idle connections first.
    keepAliveTimeout: 75_000,
    bodyLimit: 32 * 1024,
  });

  // A refusal is answered with its key, and a request that couldn't be read as invalid. Anything else is a fault: logged
  // by its SQLSTATE and where it came from when it has one, since the message can quote what was written.
  app.setErrorHandler(async (error, request, reply) => {
    const refusal = refusalOf(error);
    if (refusal) {
      return reply.code(refusal.status).send({ error: refusal.key });
    }
    const { statusCode, code, routine } = (error ?? {}) as Record<string, unknown>;
    if (typeof statusCode === 'number' && statusCode >= 400 && statusCode < 500) {
      return reply.code(statusCode).send({ error: 'invalid' });
    }
    request.log.error(typeof code === 'string' ? { code, routine } : { err: error }, 'Failed');
    return reply.code(500).send({ error: 'unexpected' });
  });

  // Liveness only: no database check, so a slow database never restarts it.
  app.get('/healthz', { logLevel: 'silent' }, async () => ({ status: 'ok' }));

  void app.register(
    async (api) => {
      // JSON only: Fastify also reads text/plain, which another site's form can send without asking first.
      api.removeContentTypeParser('text/plain');
      // Every answer is someone's data, never a page: not to be cached, framed, sniffed or read by another site.
      api.addHook('onRequest', async (_request, reply) => {
        void reply.headers({
          'cache-control': 'no-store',
          'x-content-type-options': 'nosniff',
          'cross-origin-resource-policy': 'same-origin',
          'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
        });
      });
      api.setNotFoundHandler(async (_request, reply) =>
        reply.code(404).send({ error: 'notFound' }),
      );
      const signedIn = createSignedIn({ db, auth, appOrigin });
      await api.register(authRoutes({ auth, appOrigin }));
      const adults = createAdults(secret);
      const asAdult = adults.only(signedIn);
      await api.register(familyRoutes(signedIn, adults));
      await api.register(childRoutes(signedIn, asAdult));
      await api.register(pokemonRoutes(signedIn));
      await api.register(roundRoutes(signedIn));
      await api.register(battleRoutes(signedIn));
      await api.register(progressRoutes(signedIn, asAdult));
    },
    { prefix: '/api' },
  );

  return app;
};
