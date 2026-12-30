import { afterEach, describe, expect, it, vi } from 'vitest';

import { forPlausible, relayEvent, statisticsFrom } from './relay';

const HOST = 'mathemon.example.test';
const SITE = `https://${HOST}`;
const CHILD = '01a2bc8f-eb28-79fa-b558-aba05f1bf2b8';
const STATISTICS = { url: 'http://plausible.test', script: 'pa-Example_1.js' };

const visit = (fields: object = {}) => ({
  n: 'pageview',
  v: 33,
  u: `${SITE}/`,
  d: HOST,
  r: null,
  ...fields,
});

const post = (body: string, headers: Record<string, string> = {}): Request =>
  new Request(`http://internal:3000/_relay/views`, {
    method: 'POST',
    body,
    headers: {
      host: HOST,
      origin: SITE,
      cookie: 'session=1',
      'content-length': String(new TextEncoder().encode(body).length),
      'user-agent': 'A browser',
      'x-forwarded-for': '198.51.100.1, 203.0.113.7',
      ...headers,
    },
  });

const plausible = (status = 202) => vi.fn<typeof fetch>(async () => new Response(null, { status }));

afterEach(() => vi.restoreAllMocks());

describe('statisticsFrom', () => {
  it('counts only with both settings, and ones that make sense', () => {
    const env = { PLAUSIBLE_URL: 'http://plausible.test/', PLAUSIBLE_SCRIPT: 'pa-Example_1.js' };
    expect(statisticsFrom(env)).toEqual(STATISTICS);
    expect(statisticsFrom({})).toBeUndefined();
    expect(statisticsFrom({ ...env, PLAUSIBLE_URL: 'plausible' })).toBeUndefined();
    expect(statisticsFrom({ ...env, PLAUSIBLE_SCRIPT: '' })).toBeUndefined();
    expect(statisticsFrom({ ...env, PLAUSIBLE_SCRIPT: '../admin.js' })).toBeUndefined();
  });
});

describe('forPlausible', () => {
  it('says which page it is, but not whose', () => {
    const pageOf = (path: string) => forPlausible(visit({ u: SITE + path }), HOST);
    expect(pageOf('/')).toEqual(visit());
    expect(pageOf(`/jugar/${CHILD}/tema/fractions`)).toMatchObject({
      u: `${SITE}/jugar/:id/tema/fractions`,
    });
    expect(
      pageOf(`/jugar/${CHILD.toUpperCase()}/historial?before=${CHILD}#${CHILD}`),
    ).toMatchObject({
      u: `${SITE}/jugar/:id/historial`,
    });
  });

  it('says which site led here, but not which page of it, nor pages of this one', () => {
    const from = (r: unknown) => forPlausible(visit({ r }), HOST);
    expect(from('https://example.test/groups/our-class?user=peque')).toMatchObject({
      r: 'https://example.test',
    });
    for (const r of [`${SITE}/jugar/${CHILD}`, 'not an address', 'data:text/plain,peque', 7]) {
      expect(from(r)).toMatchObject({ r: null });
    }
  });

  it('keeps how long a page was read, and nothing it has no use for', () => {
    const event = visit({ n: 'engagement', e: 5321, sd: 80, p: { nickname: 'Peque' }, x: CHILD });
    expect(forPlausible(event, HOST)).toEqual(visit({ n: 'engagement', e: 5321, sd: 80 }));
    expect(forPlausible(visit({ e: 'Peque' }), HOST)).toEqual(visit());
  });

  it('refuses what is not a visit to this site', () => {
    for (const event of [
      undefined,
      null,
      'pageview',
      [],
      visit({ n: 'Form: Submission' }),
      visit({ u: 'https://another.test/' }),
      visit({ u: undefined }),
      visit({ d: 'another.test' }),
    ]) {
      expect(forPlausible(event, HOST)).toBeUndefined();
    }
  });
});

describe('relayEvent', () => {
  it("passes a visit on with the browser and the gateway's word for the address, and no cookie", async () => {
    const send = plausible();
    const body = JSON.stringify(visit({ u: `${SITE}/jugar/${CHILD}` }));
    expect((await relayEvent(post(body), STATISTICS, send)).status).toBe(202);
    const [url, sent] = send.mock.calls[0] ?? [];
    expect(url).toBe('http://plausible.test/api/event');
    expect(sent?.headers).toEqual({
      'content-type': 'text/plain',
      'user-agent': 'A browser',
      'x-forwarded-for': '203.0.113.7',
    });
    expect(sent?.body).toBe(
      JSON.stringify({ n: 'pageview', d: HOST, u: `${SITE}/jugar/:id`, r: null, v: 33 }),
    );
  });

  it('says the same to the page when Plausible fails, and nothing of the visitor to the log', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const broken = vi.fn<typeof fetch>(async () => Promise.reject(new Error('203.0.113.7')));
    for (const send of [plausible(500), broken]) {
      const answer = await relayEvent(post(JSON.stringify(visit())), STATISTICS, send);
      expect(answer.status).toBe(202);
    }
    expect(warn.mock.calls.flat()).toEqual([
      'Plausible answered 500 to a visit',
      'Plausible did not answer to a visit',
    ]);
  });

  it('refuses other sites, what is too long and what is not a visit', async () => {
    const send = plausible();
    const body = JSON.stringify(visit());
    const statusOf = async (request: Request, statistics?: typeof STATISTICS) =>
      (await relayEvent(request, statistics, send)).status;
    expect(await statusOf(post(body))).toBe(404);
    expect(await statusOf(post(body, { origin: 'https://another.test' }), STATISTICS)).toBe(403);
    expect(await statusOf(post(body, { 'content-length': '9000' }), STATISTICS)).toBe(413);
    expect(await statusOf(post('{'), STATISTICS)).toBe(400);
    expect(send).not.toHaveBeenCalled();
  });
});
