/**
 * A fixed-window counter per key, in this process's memory (each replica counts on its own). Keys are forgotten once
 * their window is over, and the oldest go first when there are too many.
 */
export const createRateLimiter = ({
  limit,
  windowMs,
  maxKeys = 10_000,
  now = Date.now,
}: {
  limit: number;
  windowMs: number;
  maxKeys?: number;
  now?: () => number;
}): ((key: string) => boolean) => {
  const windows = new Map<string, { count: number; endsAt: number }>();
  return (key) => {
    const time = now();
    const current = windows.get(key);
    if (current && current.endsAt > time) {
      current.count += 1;
      return current.count <= limit;
    }
    // A Map keeps the order keys went in, and every window lasts the same: the first ones end first.
    windows.delete(key);
    for (const [other, { endsAt }] of windows) {
      if (endsAt > time && windows.size < maxKeys) {
        break;
      }
      windows.delete(other);
    }
    windows.set(key, { count: 1, endsAt: time + windowMs });
    return limit >= 1;
  };
};
