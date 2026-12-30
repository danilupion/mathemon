import type { FamilyView, RoundView } from '@mathemon/domain/views';

import { afterAll, describe, expect, it } from 'vitest';

import { addChild, type Browser, createHarness } from './fixtures.js';

const harness = createHarness();
afterAll(async () => harness.close());

const CLOSED: FamilyView = { hasPin: true, isOpen: false };
const OPEN: FamilyView = { hasPin: true, isOpen: true };

const familyOf = async (browser: Browser): Promise<FamilyView> =>
  (await browser.send('GET', '/api/family')).json<FamilyView>();

const setPin = async (browser: Browser, pin: string | null) =>
  browser.send('PUT', '/api/family/pin', { pin });
const open = async (browser: Browser, pin: string) =>
  browser.send('POST', '/api/family/open', { pin });

/** As when the tablet has been signed in for a while. */
const signedInLongAgo = async (email: string): Promise<void> => {
  await harness.query(
    `UPDATE auth.sessions s SET created_at = now() - interval '1 day'
       FROM auth.users u WHERE u.id = s.user_id AND u.email = $1`,
    [email],
  );
};

/** A family that signed in a while ago, with a child and a PIN, and its adults' pages closed. */
const closedFamily = async () => {
  const browser = await harness.family();
  const child = await addChild(browser);
  expect((await setPin(browser, '2580')).statusCode).toBe(200);
  expect(await familyOf(browser)).toEqual(OPEN);
  await signedInLongAgo(browser.email);
  expect((await browser.send('POST', '/api/family/close', {})).statusCode).toBe(200);
  return { browser, child };
};

describe("the adults' PIN", () => {
  it('keeps the children out of what only an adult changes, and of nothing else', async () => {
    const { browser, child } = await closedFamily();
    expect(await familyOf(browser)).toEqual(CLOSED);
    const attempts = [
      ['PUT', `/children/${child}`, { nickname: 'Peque', schoolYear: 1 }],
      ['PUT', `/children/${child}/correction`, { correction: 'each' }],
      ['PUT', `/children/${child}/tries`, { tries: 3 }],
      ['PUT', `/children/${child}/battle-clock`, { battleClock: false }],
      ['PUT', `/children/${child}/skills/addition`, { choice: 'hidden' }],
      ['DELETE', `/children/${child}`, undefined],
      ['POST', '/children', { nickname: 'Otro', schoolYear: 1 }],
      ['PUT', '/family/pin', { pin: '1111' }],
      ['PUT', '/family/pin', { pin: null }],
    ] as const;
    for (const [method, path, body] of attempts) {
      const response = await browser.send(method, `/api${path}`, body);
      expect([method, path, response.statusCode, response.json()]).toEqual([
        method,
        path,
        403,
        { error: 'locked' },
      ]);
    }
    const round = await browser.send('POST', `/api/children/${child}/rounds`, {
      skill: 'addition',
      level: 1,
    });
    expect(round.statusCode).toBe(201);
    expect(round.json<RoundView>().questions).toHaveLength(10);
    expect((await browser.send('GET', `/api/children/${child}`)).json()).toMatchObject({
      schoolYear: 3,
    });
  });

  it('opens them in the browser that gives it, and only there', async () => {
    const { browser, child } = await closedFamily();
    const tablet = harness.browser();
    await harness.goThrough(tablet, { email: browser.email });
    await signedInLongAgo(browser.email);
    const wrong = await open(browser, '0000');
    expect([wrong.statusCode, wrong.json()]).toEqual([403, { error: 'wrongPin' }]);
    expect(await familyOf(browser)).toEqual(CLOSED);
    const right = await open(browser, '2580');
    expect(right.statusCode).toBe(200);
    expect([right.headers['set-cookie']].flat().join()).toMatch(
      /^__Host-mathemon\.adult=\d+\.[\w-]+; Max-Age=600; Path=\/; Secure; HttpOnly; SameSite=Lax$/,
    );
    expect(await familyOf(browser)).toEqual(OPEN);
    expect(await familyOf(tablet)).toEqual(CLOSED);
    const changed = await browser.send('PUT', `/api/children/${child}/tries`, { tries: 2 });
    expect(changed.statusCode).toBe(200);
  });

  it('is of no use in another family, nor once it has changed', async () => {
    const { browser } = await closedFamily();
    const other = await closedFamily();
    const pass = '__Host-mathemon.adult';
    await open(browser, '2580');
    other.browser.cookies.set(pass, browser.cookies.get(pass) ?? '');
    expect(await familyOf(other.browser)).toEqual(CLOSED);

    const old = browser.cookies.get(pass) ?? '';
    // Even to the same digits.
    expect((await setPin(browser, '2580')).statusCode).toBe(200);
    expect(await familyOf(browser)).toEqual(OPEN);
    browser.cookies.set(pass, old);
    expect(await familyOf(browser)).toEqual(CLOSED);
  });

  it('is not found by trying them all', async () => {
    const { browser } = await closedFamily();
    const statuses: number[] = [];
    for (let pin = 1000; pin < 1012; pin += 1) {
      statuses.push((await open(browser, String(pin))).statusCode);
    }
    expect(statuses).toEqual([...Array.from({ length: 10 }, () => 403), 429, 429]);
    // Not even with the right one, for a while.
    expect((await open(browser, '2580')).statusCode).toBe(429);
  });

  it('can be changed by whoever forgot it, signing in again', async () => {
    const { browser } = await closedFamily();
    const google = await harness.toGoogle(browser, 'forgotPin');
    expect(google.searchParams.get('login_hint')).toBe(browser.email);
    const location = await harness.back(
      browser,
      harness.google.approve(google, { email: browser.email }),
    );
    expect(location).toBe('/familia/pin');
    expect(await familyOf(browser)).toEqual(CLOSED);
    expect((await setPin(browser, '1357')).statusCode).toBe(200);
    expect(await familyOf(browser)).toEqual(OPEN);
    expect((await setPin(browser, null)).statusCode).toBe(200);
    expect(await familyOf(browser)).toEqual({ hasPin: false, isOpen: true });
  });

  it('is four to eight digits, and never kept as it is', async () => {
    const browser = await harness.family();
    const child = await addChild(browser);
    for (const pin of ['', '123', '123456789', '12a4', ' 1234', 1234, undefined]) {
      const response = await browser.send('PUT', '/api/family/pin', { pin });
      expect([pin, response.statusCode]).toEqual([pin, 400]);
    }
    await setPin(browser, '80808080');
    const [family] = await harness.query<{ pin: string }>(
      'SELECT f.pin FROM app.families f JOIN app.children c ON c.family_id = f.id WHERE c.id = $1',
      [child],
    );
    expect(family?.pin).toMatch(/^[\w-]{22}\.[\w-]{43}$/);
  });
});

describe('a family', () => {
  it('has twelve children at most, however many are added at once', async () => {
    const browser = await harness.family();
    await addChild(browser, 'Peque 0');
    const added = await Promise.all(
      Array.from({ length: 14 }, async (_, index) =>
        browser.send('POST', '/api/children', { nickname: `Peque ${index + 1}`, schoolYear: 1 }),
      ),
    );
    const statuses = added.map(({ statusCode }) => statusCode);
    expect(statuses.filter((status) => status === 201)).toHaveLength(11);
    expect(statuses.filter((status) => status === 429)).toHaveLength(3);
  });

  it('can ask for a lot in a minute, but not without end', async () => {
    const browser = await harness.family();
    const other = await harness.family();
    const statuses: number[] = [];
    for (let batch = 0; batch < 13; batch += 1) {
      const answered = await Promise.all(
        Array.from({ length: 50 }, async () => browser.send('GET', '/api/family')),
      );
      statuses.push(...answered.map(({ statusCode }) => statusCode));
    }
    expect(statuses.filter((status) => status === 200)).toHaveLength(600);
    expect(statuses.at(-1)).toBe(429);
    expect((await other.send('GET', '/api/family')).statusCode).toBe(200);
  });
});
