/**
 * The app's Content Security Policy. Each page has a nonce of its own, which Next reads from this header on the request
 * and puts on its scripts; 'strict-dynamic' lets those load the rest. Nothing loads from another host. Styles allow
 * inline, since a style attribute can't carry a nonce. Only development needs 'unsafe-eval', for React's debugging.
 */
export const contentSecurityPolicy = (nonce: string, development = false): string =>
  [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "frame-src 'none'",
    "base-uri 'none'",
    "object-src 'none'",
  ].join('; ');

export const newNonce = (): string =>
  btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
