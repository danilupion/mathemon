import { expect, it } from 'vitest';

import { visitorAddress } from './visitor.js';

it("is the gateway's entry, never one the client wrote", () => {
  expect(visitorAddress('198.51.100.1, 203.0.113.7', '10.0.0.1')).toBe('203.0.113.7');
  expect(visitorAddress(['198.51.100.1', '2001:db8::7'], '10.0.0.1')).toBe('2001:db8::7');
});

it("is the connection's own without a valid one", () => {
  expect(visitorAddress(undefined, '10.0.0.1')).toBe('10.0.0.1');
  expect(visitorAddress('203.0.113.7, nonsense', '10.0.0.1')).toBe('10.0.0.1');
  expect(visitorAddress(undefined, undefined)).toBeUndefined();
});
