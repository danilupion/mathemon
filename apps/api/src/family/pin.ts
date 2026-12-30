import { createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const KEY_BYTES = 32;

const derive = async (pin: string, salt: Buffer): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    scrypt(pin, salt, KEY_BYTES, (error, key) => (error ? reject(error) : resolve(key)));
  });

/** How a PIN is kept: `<salt>.<hash>`. The salt makes it another one each time it's set, even to the same digits. */
export const hashPin = async (pin: string): Promise<string> => {
  const salt = randomBytes(16);
  return `${salt.toString('base64url')}.${(await derive(pin, salt)).toString('base64url')}`;
};

export const isPin = async (pin: string, kept: string): Promise<boolean> => {
  const [salt = '', hash = ''] = kept.split('.');
  const expected = Buffer.from(hash, 'base64url');
  const given = await derive(pin, Buffer.from(salt, 'base64url'));
  return expected.length === given.length && timingSafeEqual(expected, given);
};

/** How long the adults' pages stay open once the PIN is given. */
export const OPEN_SECONDS = 10 * 60;

/** Whom a pass is for: an account, with the PIN it had then, so that changing it closes them everywhere. */
export interface PassFor {
  account: string;
  /** As it's kept. */
  pin: string;
}

const sign = (secret: string, { account, pin }: PassFor, until: number): Buffer =>
  createHmac('sha256', secret).update(`adult\n${account}\n${pin}\n${until}`).digest();

/** What a browser carries to show that the PIN was given there: `<until>.<signature>`. */
export const createPass = (secret: string, whom: PassFor, now = Date.now()): string => {
  const until = now + OPEN_SECONDS * 1000;
  return `${until}.${sign(secret, whom, until).toString('base64url')}`;
};

export const isPass = (secret: string, whom: PassFor, pass: string, now = Date.now()): boolean => {
  const [until = '', signature = ''] = pass.split('.');
  if (!/^\d{1,15}$/.test(until) || Number(until) <= now) {
    return false;
  }
  const expected = sign(secret, whom, Number(until));
  const given = Buffer.from(signature, 'base64url');
  return expected.length === given.length && timingSafeEqual(expected, given);
};
