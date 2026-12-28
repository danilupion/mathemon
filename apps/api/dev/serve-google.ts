// Loaded before the API in development and in the end-to-end tests (node --import): with GOOGLE_AUTHORIZATION_ENDPOINT
// set, a page there asks who to be and sends them back as Google would. Without it, the API talks to Google.
import { createServer } from 'node:http';

import { createStandInGoogle } from './stand-in-google.ts';

const endpoint = process.env.GOOGLE_AUTHORIZATION_ENDPOINT;

const escape = (text: string): string =>
  text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

const page = (asked: URLSearchParams): string => `<!doctype html>
<html lang="es">
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width">
  <title>Google de mentira</title>
  <h1>Google de mentira</h1>
  <p>Solo existe en desarrollo y en las pruebas: entra como quien quieras.</p>
  <form>
    ${[...asked].map(([name, value]) => `<input type="hidden" name="${escape(name)}" value="${escape(value)}">`).join('')}
    <label>Correo <input name="as" type="email" required value="${escape(asked.get('login_hint') ?? '')}"></label>
    <button>Continuar</button>
    <button name="refuse" value="yes" formnovalidate>Cancelar</button>
  </form>
</html>`;

if (endpoint) {
  const google = createStandInGoogle();
  globalThis.fetch = google.answering(globalThis.fetch);
  const { origin, hostname, port } = new URL(endpoint);
  createServer((request, response) => {
    const url = new URL(request.url ?? '/', origin);
    const email = url.searchParams.get('as');
    if (url.searchParams.has('refuse')) {
      response.writeHead(302, { location: google.refuse(url) }).end();
    } else if (email) {
      response.writeHead(302, { location: google.approve(url, { email }) }).end();
    } else {
      response
        .writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
        .end(page(url.searchParams));
    }
  })
    .listen(Number(port), hostname)
    .unref();
}
