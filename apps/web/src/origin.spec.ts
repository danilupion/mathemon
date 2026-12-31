import { describe, expect, it } from 'vitest';

import { originOf } from './origin';

describe("the site's address", () => {
  it('is the host asked for, over HTTPS', () => {
    expect(originOf('mathemon.example.test')?.href).toBe('https://mathemon.example.test/');
  });

  it("is plain HTTP on one's own computer", () => {
    expect(originOf('localhost:3000')?.href).toBe('http://localhost:3000/');
    expect(originOf('127.0.0.1:3000')?.href).toBe('http://127.0.0.1:3000/');
    expect(originOf('localhost.example.test')?.protocol).toBe('https:');
  });

  it('is none without a host that makes sense', () => {
    expect(originOf(null)).toBeNull();
    expect(originOf('not a host')).toBeNull();
  });
});
