import { isIP } from 'node:net';

/**
 * The address attempts are counted against: the last `X-Forwarded-For` entry, the one the gateway adds, never an
 * earlier one, which a client can write. Without a valid one, the connection's own.
 */
export const visitorAddress = (
  forwardedFor: string | string[] | undefined,
  socketAddress: string | undefined,
): string | undefined => {
  const header = Array.isArray(forwardedFor) ? forwardedFor.join(',') : forwardedFor;
  const last = header?.split(',').at(-1)?.trim();
  return [last, socketAddress].find((address) => address !== undefined && isIP(address) !== 0);
};
