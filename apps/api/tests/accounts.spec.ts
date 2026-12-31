import { randomInt, randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';

import { addChild, APP_ORIGIN, createHarness } from './fixtures.js';

const harness = createHarness();
afterAll(async () => harness.close());

const usersWith = async (email: string) =>
  harness.query<{ id: string; name: string; image: string | null; email_verified: boolean }>(
    'SELECT id, name, image, email_verified FROM auth.users WHERE email = $1',
    [email],
  );

describe('signing in for the first time', () => {
  it('goes to Google, asking it only who they are, and comes back signed in', async () => {
    const browser = harness.browser();
    const email = harness.newEmail();
    const google = await harness.toGoogle(browser, 'signIn');
    expect(google.origin + google.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(Object.fromEntries(google.searchParams)).toEqual({
      response_type: 'code',
      client_id: 'a-client',
      redirect_uri: `${APP_ORIGIN}/api/auth/callback/google`,
      scope: 'openid email',
      prompt: 'select_account',
      state: expect.any(String),
      code_challenge: expect.any(String),
      code_challenge_method: 'S256',
    });
    expect((await browser.send('GET', '/api/session')).statusCode).toBe(401);

    expect(await harness.back(browser, harness.google.approve(google, { email }))).toBe('/');
    expect((await browser.send('GET', '/api/session')).json()).toEqual({ email, recent: true });
  });

  it('keeps the address, and nothing else Google says', async () => {
    const { email } = await harness.family();
    const [user] = await usersWith(email);
    expect(user).toMatchObject({ name: '', image: null, email_verified: true });
    const accounts = await harness.query('SELECT * FROM auth.accounts WHERE user_id = $1', [
      user?.id,
    ]);
    expect(accounts).toHaveLength(1);
    expect(accounts[0]).toMatchObject({
      provider_id: 'google',
      access_token: null,
      refresh_token: null,
      id_token: null,
      password: null,
    });
  });

  it('gives the browser a cookie its pages cannot read', async () => {
    const browser = harness.browser();
    const google = await harness.toGoogle(browser, 'signIn');
    const address = new URL(harness.google.approve(google, { email: harness.newEmail() }));
    const response = await browser.send('GET', `${address.pathname}${address.search}`);
    const cookie = [response.headers['set-cookie']]
      .flat()
      .find((line) => line?.startsWith('__Host-mathemon.session_token='));
    for (const attribute of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/']) {
      expect(cookie).toContain(attribute);
    }
  });

  it('is refused with an address Google has not verified', async () => {
    const email = harness.newEmail();
    const browser = harness.browser();
    expect(await harness.goThrough(browser, { email, verified: false })).toContain(
      '/entrar?error=',
    );
    expect(await usersWith(email)).toEqual([]);
    expect((await browser.send('GET', '/api/session')).statusCode).toBe(401);
  });
});

describe('signing in again', () => {
  it('finds the account, on any device', async () => {
    const { email } = await harness.family();
    const phone = harness.browser();
    expect(await harness.goThrough(phone, { email })).toBe('/');
    expect((await phone.send('GET', '/api/session')).json()).toMatchObject({ email });
    expect(await usersWith(email)).toHaveLength(1);
  });

  it('goes by the number of the Google account, not by its address', async () => {
    const subject = String(randomInt(2 ** 40));
    const [before, after] = [harness.newEmail(), harness.newEmail()];
    const browser = harness.browser();
    await harness.goThrough(browser, { email: before, subject });
    const [user] = await usersWith(before);

    // Someone else has the address now: they don't get in.
    const stranger = harness.browser();
    expect(await harness.goThrough(stranger, { email: before, subject: '1' })).toBe(
      '/entrar?error=account_not_linked',
    );
    expect((await stranger.send('GET', '/api/session')).statusCode).toBe(401);

    // And whoever changed theirs is still who they were.
    expect(await harness.goThrough(browser, { email: after, subject })).toBe('/');
    expect(await usersWith(after)).toMatchObject([{ id: user?.id }]);
    expect((await browser.send('GET', '/api/session')).json()).toMatchObject({ email: after });
  });

  it('goes back to the page it left when the person says no', async () => {
    const browser = harness.browser();
    const google = await harness.toGoogle(browser, 'signIn');
    expect(await harness.back(browser, harness.google.refuse(google))).toBe(
      '/entrar?error=access_denied',
    );
  });

  it('goes on to the round they came for, and to no other place', async () => {
    const { email } = await harness.family();
    const round = randomUUID();
    const browser = harness.browser();
    const refused = harness.google.refuse(await harness.toGoogle(browser, 'signIn', round));
    expect(await harness.back(browser, refused)).toBe(`/entrar?ronda=${round}&error=access_denied`);
    const google = await harness.toGoogle(browser, 'signIn', round);
    expect(await harness.back(browser, harness.google.approve(google, { email }))).toBe(
      `/ronda/${round}`,
    );
    for (const elsewhere of ['../familia', '//elsewhere.example.test', `${round}/../..`, '']) {
      const body = { reason: 'signIn', round: elsewhere };
      expect((await browser.send('POST', '/api/auth/google', body)).statusCode).toBe(400);
    }
  });

  it('only finishes in the browser that began it, and once', async () => {
    const { email } = await harness.family();
    const [browser, other] = [harness.browser(), harness.browser()];
    const address = harness.google.approve(await harness.toGoogle(browser, 'signIn'), { email });
    expect(await harness.back(other, address)).toContain('/entrar?error=');
    expect((await other.send('GET', '/api/session')).statusCode).toBe(401);

    const again = harness.google.approve(await harness.toGoogle(browser, 'signIn'), { email });
    expect(await harness.back(browser, again)).toBe('/');
    expect(await harness.back(browser, again)).toContain('/entrar?error=');
  });

  it('goes nowhere when the address back is made up', async () => {
    const browser = harness.browser();
    for (const query of [
      '',
      '?code=x',
      '?code=x&state=y',
      '?error=<b>&state=y',
      '?code=a&code=b',
    ]) {
      const location = await harness.back(
        browser,
        `${APP_ORIGIN}/api/auth/callback/google${query}`,
      );
      expect(new URL(location ?? '', APP_ORIGIN).href).toMatch(
        /^https:\/\/mathemon\.example\.test\/entrar\?error=\w+$/,
      );
    }
  });

  it("answers nothing of Better Auth's that the app does not use", async () => {
    const browser = await harness.family();
    for (const path of [
      '/sign-in/social',
      '/sign-in/email',
      '/sign-up/email',
      '/link-social',
      '/update-user',
      '/get-access-token',
      '/constructor',
    ]) {
      const response = await browser.send('POST', `/api/auth${path}`, {});
      expect([path, response.statusCode]).toEqual([path, 404]);
    }
    const madeUp = await browser.send('POST', '/api/auth/google', { reason: 'other' });
    expect([madeUp.statusCode, madeUp.json()]).toEqual([400, { error: 'invalid' }]);
    const more = { reason: 'signIn', callbackURL: 'https://elsewhere.example.test' };
    expect((await browser.send('POST', '/api/auth/google', more)).statusCode).toBe(400);
  });

  it('runs out of attempts from one address', async () => {
    const browser = harness.browser();
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 31; attempt += 1) {
      const { statusCode } = await browser.send('POST', '/api/auth/google', { reason: 'signIn' });
      statuses.push(statusCode);
    }
    expect(statuses.slice(0, 30).every((status) => status === 200)).toBe(true);
    expect(statuses.at(-1)).toBe(429);
  });
});

describe('an account', () => {
  it('is signed out on every device at once, and nobody else is', async () => {
    const browser = await harness.family();
    const other = await harness.family();
    const tablet = harness.browser();
    await harness.goThrough(tablet, { email: browser.email });
    const statusOf = async (one: typeof tablet) =>
      (await one.send('GET', '/api/session')).statusCode;
    expect([await statusOf(browser), await statusOf(tablet)]).toEqual([200, 200]);
    expect((await browser.send('POST', '/api/auth/revoke-sessions', {})).statusCode).toBe(200);
    expect([await statusOf(browser), await statusOf(tablet)]).toEqual([401, 401]);
    expect(await statusOf(other)).toBe(200);
  });

  it('is deleted only just after signing in, and its family with it', async () => {
    const browser = await harness.family();
    const { email } = browser;
    const child = await addChild(browser);
    const children = async () => harness.query('SELECT 1 FROM app.children WHERE id = $1', [child]);
    await harness.query(
      `UPDATE auth.sessions s SET created_at = now() - interval '11 minutes'
         FROM auth.users u WHERE u.id = s.user_id AND u.email = $1`,
      [email],
    );
    expect((await browser.send('GET', '/api/session')).json()).toEqual({ email, recent: false });
    const early = await browser.send('POST', '/api/auth/delete-user', {});
    expect([early.statusCode, early.json()]).toEqual([400, { error: 'SESSION_EXPIRED' }]);
    expect(await children()).toHaveLength(1);

    // Google is told which account it's about.
    const google = await harness.toGoogle(browser, 'deleteAccount');
    expect(google.searchParams.get('login_hint')).toBe(email);
    expect(await harness.back(browser, harness.google.approve(google, { email }))).toBe(
      '/familia/borrar',
    );
    expect((await browser.send('POST', '/api/auth/delete-user', {})).statusCode).toBe(200);
    expect(await children()).toEqual([]);
    expect(await usersWith(email)).toEqual([]);
    expect((await browser.send('GET', '/api/session')).statusCode).toBe(401);
  });

  it('is never made on the way to deleting one', async () => {
    const browser = await harness.family();
    const other = harness.newEmail();
    expect(await harness.goThrough(browser, { email: other }, 'deleteAccount')).toBe(
      '/familia/borrar?error=signup_disabled',
    );
    expect(await usersWith(other)).toEqual([]);
    expect((await browser.send('GET', '/api/session')).json()).toMatchObject({
      email: browser.email,
    });
  });

  it('signs out', async () => {
    const browser = await harness.family();
    const before = new Map(browser.cookies);
    expect((await browser.send('POST', '/api/auth/sign-out', {})).statusCode).toBe(200);
    // The session itself is over, not only its cookie.
    for (const [name, value] of before) {
      browser.cookies.set(name, value);
    }
    expect((await browser.send('GET', '/api/session')).statusCode).toBe(401);
  });

  it('can only be used from the app', async () => {
    const browser = await harness.family();
    const headers = { origin: 'https://elsewhere.example.test' };
    for (const [method, url] of [
      ['POST', '/api/auth/google'],
      ['POST', '/api/auth/sign-out'],
      ['POST', '/api/auth/delete-user'],
      ['POST', '/api/children'],
    ] as const) {
      const response = await browser.send(method, url, {}, headers);
      expect([response.statusCode, response.json()]).toEqual([403, { error: 'forbidden' }]);
    }
  });
});
