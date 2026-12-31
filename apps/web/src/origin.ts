/**
 * This site's address, from the host a request came to: nothing else tells the web app. It's always HTTPS, except on a
 * computer of one's own.
 */
export const originOf = (host: string | null): URL | null => {
  const { hostname } = URL.parse(`https://${host}`) ?? {};
  const isHere = hostname === 'localhost' || hostname === '127.0.0.1';
  return host === null ? null : URL.parse(`${isHere ? 'http' : 'https'}://${host}`);
};
