import { describe, expect, it } from 'vitest';

import { loadConfig } from './config.js';

const ENV = {
  APP_ORIGIN: 'https://mathemon.example.test',
  APP_DATABASE_URL: 'postgres://app',
  AUTH_DATABASE_URL: 'postgres://auth',
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  GOOGLE_CLIENT_ID: 'client',
  GOOGLE_CLIENT_SECRET: 'client-secret',
};

describe('loadConfig', () => {
  it('reads the settings', () => {
    expect(loadConfig(ENV)).toMatchObject({
      port: 4000,
      appOrigin: ENV.APP_ORIGIN,
      google: { clientId: 'client', clientSecret: 'client-secret' },
    });
  });

  it('wants an https origin and nothing more, except on this machine', () => {
    for (const APP_ORIGIN of [
      'http://mathemon.example.test',
      'https://mathemon.example.test/app',
      'https://user:pass@mathemon.example.test',
      'mathemon',
    ]) {
      expect(() => loadConfig({ ...ENV, APP_ORIGIN }), APP_ORIGIN).toThrow('APP_ORIGIN');
    }
    expect(loadConfig({ ...ENV, APP_ORIGIN: 'http://localhost:3000' }).appOrigin).toBe(
      'http://localhost:3000',
    );
  });

  it('lets something stand in for Google only when the app is on this machine', () => {
    const GOOGLE_AUTHORIZATION_ENDPOINT = 'http://127.0.0.1:4001/';
    expect(() => loadConfig({ ...ENV, GOOGLE_AUTHORIZATION_ENDPOINT })).toThrow(
      'GOOGLE_AUTHORIZATION_ENDPOINT',
    );
    expect(
      loadConfig({ ...ENV, APP_ORIGIN: 'http://localhost:3000', GOOGLE_AUTHORIZATION_ENDPOINT })
        .google.authorizationEndpoint,
    ).toBe(GOOGLE_AUTHORIZATION_ENDPOINT);
  });

  it('never repeats a secret in an error', () => {
    expect(() => loadConfig({ ...ENV, BETTER_AUTH_SECRET: 'short-secret' })).toThrow(
      /^(?!.*short-secret).*$/,
    );
  });
});
