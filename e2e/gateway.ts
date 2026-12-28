// Stands in for production's gateway: /api goes to the API and the rest to the web app, on one origin, and the client's
// address is added to X-Forwarded-For. Every test's browser is on this machine, so each says which visitor it plays in
// CLIENT_HEADER, or they would share the limits on signing in.
import { createServer, request as forward } from 'node:http';

import { PORTS } from './env.ts';

const CLIENT_HEADER = 'x-e2e-client';

createServer((incoming, outgoing) => {
  const path = incoming.url ?? '/';
  if (path === '/gateway-healthz') {
    outgoing.end('ok');
    return;
  }
  const { [CLIENT_HEADER]: client, ...headers } = incoming.headers;
  const upstream = forward(
    {
      host: '127.0.0.1',
      port: path.startsWith('/api/') ? PORTS.api : PORTS.web,
      method: incoming.method,
      path,
      headers: {
        ...headers,
        'x-forwarded-for': typeof client === 'string' ? client : incoming.socket.remoteAddress,
      },
      // A connection for each request: one kept open may just have been closed at the other end.
      agent: false,
    },
    (answer) => {
      outgoing.writeHead(answer.statusCode ?? 502, answer.headers);
      answer.pipe(outgoing);
    },
  );
  upstream.on('error', () => {
    if (!outgoing.headersSent) {
      outgoing.writeHead(502);
    }
    outgoing.end();
  });
  incoming.pipe(upstream);
}).listen(PORTS.gateway);
