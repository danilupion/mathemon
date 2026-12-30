import { describe, expect, it, vi } from 'vitest';

import { logSignIn, requestForLog } from './log.js';

const ID = '0190f8c4-0000-7000-8000-00000000000a';

describe('the log', () => {
  it('says what was asked for, and not whose it is', () => {
    expect(
      requestForLog({ method: 'GET', url: `/api/children/${ID}/history?before=${ID}` }),
    ).toEqual({ method: 'GET', url: '/api/children/:id/history' });
    const callback = { method: 'GET', url: '/api/auth/callback/google?code=4%2Fsecret&state=x' };
    expect(requestForLog(callback).url).toBe('/api/auth/callback/google');
  });

  it('keeps an error of sign-in by its code, never what it quotes', () => {
    const write = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const error = Object.assign(new Error('duplicate key'), {
      code: '23505',
      detail: 'Key (email)=(ana@example.test) already exists.',
    });
    logSignIn('error', 'Failed to create user', error, undefined, 'text');
    expect(write.mock.calls).toEqual([['Signing in · error · Failed to create user · 23505']]);
    write.mockRestore();
  });
});
