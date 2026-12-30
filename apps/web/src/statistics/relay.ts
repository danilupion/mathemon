/** Where Plausible is, and which of its scripts is this site's (`pa-….js`). */
export interface Statistics {
  url: string;
  script: string;
}

/** What the deployment says of Plausible. Without both settings, or with one that makes no sense, nothing is counted. */
export const statisticsFrom = ({
  PLAUSIBLE_URL: url,
  PLAUSIBLE_SCRIPT: script,
}: Readonly<Record<string, string | undefined>>): Statistics | undefined =>
  url && URL.canParse(url) && script && /^pa-[\w-]+\.js$/.test(script)
    ? { url: new URL(url).origin, script }
    : undefined;

const ID = /[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/gi;

/** Which page an address is of, but not whose: a child, a round and a battle are in the address by their id. */
const withoutIds = ({ origin, pathname }: URL): string => origin + pathname.replaceAll(ID, ':id');

const webAddress = (value: unknown): URL | undefined => {
  const url = typeof value === 'string' ? URL.parse(value) : null;
  return url && /^https?:$/.test(url.protocol) ? url : undefined;
};

/** A page being opened, and how long and how far down it was read. Plausible's script can send more. */
const NAMES: ReadonlySet<unknown> = new Set(['pageview', 'engagement']);

/**
 * What Plausible gets of an event: which page of this site, for how long, and which other site led to it. The rest is
 * left out here, whatever the page sends, so that no child can be told from the statistics.
 */
export const forPlausible = (event: unknown, host: string): object | undefined => {
  if (typeof event !== 'object' || event === null) {
    return undefined;
  }
  const { n, d, u, r, e, sd, v } = event as Readonly<Record<string, unknown>>;
  const page = webAddress(u);
  if (!NAMES.has(n) || page?.host !== host || d !== page.hostname) {
    return undefined;
  }
  const from = webAddress(r);
  const counts = Object.entries({ e, sd, v }).filter(([, count]) => Number.isFinite(count));
  return {
    n,
    d,
    u: withoutIds(page),
    r: from && from.host !== host ? from.origin : null,
    ...Object.fromEntries(counts),
  };
};

const MAX_BYTES = 8 * 1024;
const TIMEOUT_MS = 3000;

const reply = (status: number): Response =>
  new Response(null, { status, headers: { 'cache-control': 'no-store' } });

/**
 * Passes on to Plausible what its script counts in a page of this site. With it go the browser's name and the visitor's
 * address, which Plausible needs to tell visits apart and to guess where they're from; it keeps neither. Never the
 * cookies. Counting is best effort: the page is told the same whatever Plausible does.
 */
export const relayEvent = async (
  request: Request,
  statistics: Statistics | undefined,
  send: typeof fetch = fetch,
): Promise<Response> => {
  if (!statistics) {
    return reply(404);
  }
  const { headers } = request;
  const host = headers.get('host') ?? '';
  if (webAddress(headers.get('origin'))?.host !== host) {
    return reply(403);
  }
  // A browser always says how long it is.
  const length = Number(headers.get('content-length') ?? Number.NaN);
  if (!(length <= MAX_BYTES)) {
    return reply(413);
  }
  const event = forPlausible(await request.json().catch(() => undefined), host);
  if (!event) {
    return reply(400);
  }
  // The gateway adds the visitor's at the end; what comes before is anyone's word.
  const address = headers.get('x-forwarded-for')?.split(',').at(-1)?.trim();
  const browser = headers.get('user-agent');
  if (address && browser) {
    try {
      const { ok, status } = await send(`${statistics.url}/api/event`, {
        method: 'POST',
        headers: {
          'content-type': 'text/plain',
          'user-agent': browser,
          'x-forwarded-for': address,
        },
        body: JSON.stringify(event),
        cache: 'no-store',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!ok) {
        console.warn(`Plausible answered ${status} to a visit`);
      }
    } catch {
      console.warn('Plausible did not answer to a visit');
    }
  }
  return reply(202);
};

/** How long the script is kept before asking for it again. When Plausible doesn't answer, the last one does. */
const SCRIPT_SECONDS = 5 * 60;

/** Plausible's script for this site, from this origin: the page talks to nobody else. */
export const serveScript = async (statistics: Statistics | undefined): Promise<Response> => {
  if (!statistics) {
    return reply(404);
  }
  try {
    const response = await fetch(`${statistics.url}/js/${statistics.script}`, {
      next: { revalidate: SCRIPT_SECONDS },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new Error(`It answered ${response.status}`);
    }
    return new Response(await response.text(), {
      headers: {
        'content-type': 'text/javascript; charset=utf-8',
        'cache-control': `public, max-age=${SCRIPT_SECONDS}`,
      },
    });
  } catch (error) {
    console.warn(`Could not get Plausible's script: ${String(error)}`);
    return reply(503);
  }
};
