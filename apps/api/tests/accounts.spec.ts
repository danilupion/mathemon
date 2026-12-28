import { afterAll, describe, expect, it } from 'vitest';

import { addChild, createHarness, PASSWORD } from './fixtures.js';

const harness = createHarness();
afterAll(async () => harness.close());

const signIn = { path: '/api/auth/sign-in/email' };

describe('signing up', () => {
  it('needs the email verified, which signs in', async () => {
    const browser = harness.browser();
    const email = harness.newEmail();
    const signedUp = await browser.send('POST', '/api/auth/sign-up/email', {
      email,
      password: PASSWORD,
    });
    expect([signedUp.statusCode, signedUp.json()]).toEqual([200, { ok: true }]);
    expect(browser.cookies.size).toBe(0);
    expect((await browser.send('GET', '/api/session')).statusCode).toBe(401);
    expect(harness.mailTo(email)).toHaveLength(1);

    // Not yet; and the link is sent again.
    const early = await browser.send('POST', signIn.path, { email, password: PASSWORD });
    expect([early.statusCode, early.json()]).toEqual([403, { error: 'EMAIL_NOT_VERIFIED' }]);
    expect(harness.mailTo(email)).toHaveLength(2);

    const verified = await browser.send('POST', '/api/auth/verify-email', {
      token: harness.tokenFor(email),
    });
    expect([verified.statusCode, verified.json()]).toEqual([200, { ok: true }]);
    expect((await browser.send('GET', '/api/session')).json()).toEqual({ email });
    const [cookie] = [verified.headers['set-cookie']].flat();
    expect(cookie).toMatch(/^__Host-mathemon\.session_token=/);
    for (const attribute of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/']) {
      expect(cookie).toContain(attribute);
    }
  });

  it('answers the same for an address that has an account, and tells only its owner', async () => {
    const { email } = await harness.family();
    const stranger = harness.browser();
    const again = await stranger.send('POST', '/api/auth/sign-up/email', {
      email,
      password: 'otra frase distinta',
    });
    expect([again.statusCode, again.json()]).toEqual([200, { ok: true }]);
    expect(harness.mailTo(email).at(-1)?.subject).toBe('Ya tienes una cuenta en Mathemon');
    expect(
      (await stranger.send('POST', signIn.path, { email, password: 'otra frase distinta' }))
        .statusCode,
    ).toBe(401);
  });

  it('refuses a short password, a link that is not ours, and anything not on the list', async () => {
    const browser = harness.browser();
    const send = async (path: string, body: unknown) => {
      const response = await browser.send('POST', `/api/auth${path}`, body);
      return [response.statusCode, response.json<{ error: string }>().error];
    };
    const email = harness.newEmail();
    expect(await send('/sign-up/email', { email, password: 'corta' })).toEqual([
      400,
      'PASSWORD_TOO_SHORT',
    ]);
    expect(await send('/sign-up/email', { email })).toEqual([400, 'invalid']);
    expect(await send('/verify-email', { token: 'made-up' })).toEqual([401, 'INVALID_TOKEN']);
    expect(await send('/update-user', { name: 'x' })).toEqual([404, 'notFound']);
    expect(await send('/constructor', {})).toEqual([404, 'notFound']);
  });
});

describe('a forgotten password', () => {
  it('is changed with a link that works once, and signs every device out', async () => {
    const tablet = await harness.family();
    const phone = harness.browser();
    const { email } = tablet;
    const unknown = await phone.send('POST', '/api/auth/request-password-reset', {
      email: 'nadie@example.test',
    });
    const known = await phone.send('POST', '/api/auth/request-password-reset', { email });
    expect([unknown.statusCode, unknown.body]).toEqual([known.statusCode, known.body]);
    expect(harness.mailTo('nadie@example.test')).toEqual([]);

    const body = { token: harness.tokenFor(email), newPassword: 'una frase nueva' };
    expect((await phone.send('POST', '/api/auth/reset-password', body)).statusCode).toBe(200);
    expect(harness.mailTo(email).at(-1)?.subject).toBe('Has cambiado tu contraseña de Mathemon');
    expect((await phone.send('POST', '/api/auth/reset-password', body)).statusCode).toBe(400);
    expect((await tablet.send('GET', '/api/session')).statusCode).toBe(401);
    expect((await phone.send('POST', signIn.path, { email, password: PASSWORD })).statusCode).toBe(
      401,
    );
    expect(
      (await phone.send('POST', signIn.path, { email, password: 'una frase nueva' })).statusCode,
    ).toBe(200);
  });
});

describe('an account', () => {
  it('is deleted with its password, and its family with it', async () => {
    const browser = await harness.family();
    const child = await addChild(browser);
    expect((await browser.send('POST', '/api/auth/delete-user', {})).statusCode).toBe(400);
    expect(
      (await browser.send('POST', '/api/auth/delete-user', { password: 'no es esta' })).statusCode,
    ).toBe(400);
    expect(await harness.query('SELECT 1 FROM app.children WHERE id = $1', [child])).toHaveLength(
      1,
    );

    expect(
      (await browser.send('POST', '/api/auth/delete-user', { password: PASSWORD })).statusCode,
    ).toBe(200);
    expect(await harness.query('SELECT 1 FROM app.children WHERE id = $1', [child])).toEqual([]);
    expect(
      await harness.query('SELECT 1 FROM auth.users WHERE email = $1', [browser.email]),
    ).toEqual([]);
    expect((await browser.send('GET', '/api/session')).statusCode).toBe(401);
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
      ['POST', '/api/auth/sign-out'],
      ['POST', '/api/children'],
    ] as const) {
      const response = await browser.send(method, url, {}, headers);
      expect([response.statusCode, response.json()]).toEqual([403, { error: 'forbidden' }]);
    }
  });

  it('is not guessed at: attempts from one address run out', async () => {
    const { email } = await harness.family();
    const stranger = harness.browser();
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 16; attempt += 1) {
      const { statusCode } = await stranger.send('POST', signIn.path, { email, password: 'no' });
      statuses.push(statusCode);
    }
    expect(statuses.slice(0, 15).every((status) => status === 401)).toBe(true);
    expect(statuses.at(-1)).toBe(429);
  });
});
