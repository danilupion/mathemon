/** Liveness only: whether the API answers is its own probe's business. */
export const GET = (): Response => Response.json({ status: 'ok' });
