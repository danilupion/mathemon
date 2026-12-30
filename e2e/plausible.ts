// Stands in for Plausible: a site's script and where its events go. Like the real one, the script sends the page's whole
// address when it opens and as the app moves on, and each form unless it's told not to. What arrives can be read at
// /received, with the headers Plausible looks at.
import { createServer } from 'node:http';
import { text } from 'node:stream/consumers';

import { PORTS } from './env.ts';

export interface Received {
  address: string | undefined;
  cookie: string | undefined;
  event: Record<string, unknown>;
}

const received: Received[] = [];

const SCRIPT = `(() => {
  const options = window.plausible.o;
  const send = (n) =>
    fetch(options.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      keepalive: true,
      body: JSON.stringify({ n, v: 33, u: location.href, d: location.hostname, r: document.referrer || null }),
    });
  const push = history.pushState;
  let path = location.pathname;
  history.pushState = function (...to) {
    push.apply(this, to);
    if (path !== location.pathname) {
      path = location.pathname;
      send('pageview');
    }
  };
  if (options.formSubmissions !== false) {
    document.addEventListener('submit', () => send('Form: Submission'), true);
  }
  send('pageview');
})();`;

createServer(async (request, response) => {
  if (request.url === '/js/pa-e2e.js') {
    response.end(SCRIPT);
  } else if (request.url === '/api/event') {
    received.push({
      address: request.headers['x-forwarded-for']?.toString(),
      cookie: request.headers.cookie,
      event: JSON.parse(await text(request)) as Record<string, unknown>,
    });
    response.writeHead(202).end();
  } else {
    response.setHeader('content-type', 'application/json');
    response.end(JSON.stringify(received));
  }
}).listen(PORTS.plausible, '127.0.0.1');
