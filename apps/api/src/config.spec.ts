import { describe, expect, it } from 'vitest';

import { loadConfig } from './config.js';

const ENV = {
  APP_ORIGIN: 'https://mathemon.example.test',
  APP_DATABASE_URL: 'postgres://app',
  AUTH_DATABASE_URL: 'postgres://auth',
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  SMTP_URL: 'smtp://mail.example.test',
  MAIL_FROM: 'mathemon@example.test',
};

describe('loadConfig', () => {
  it('reads the settings', () => {
    expect(loadConfig(ENV)).toMatchObject({
      port: 4000,
      appOrigin: ENV.APP_ORIGIN,
      mail: { kind: 'smtp', from: ENV.MAIL_FROM },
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

  it('keeps email on this machine only when the app is on it too', () => {
    const { SMTP_URL: _, ...withoutMail } = ENV;
    expect(() => loadConfig(withoutMail)).toThrow('SMTP_URL is not set');
    expect(loadConfig({ ...withoutMail, APP_ORIGIN: 'http://localhost:3000' }).mail).toEqual({
      kind: 'local',
      folder: undefined,
    });
  });

  it('wants the sender as an address alone', () => {
    expect(() => loadConfig({ ...ENV, MAIL_FROM: 'Mathemon <mathemon@example.test>' })).toThrow(
      'MAIL_FROM',
    );
  });

  it('never repeats a secret in an error', () => {
    expect(() => loadConfig({ ...ENV, BETTER_AUTH_SECRET: 'short-secret' })).toThrow(
      /^(?!.*short-secret).*$/,
    );
  });
});
