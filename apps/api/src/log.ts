const ID = /[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}/gi;

/** A request as the log keeps it: neither whose it is nor what Google sent back with it. */
export const requestForLog = ({ method, url }: { method: string; url: string }) => ({
  method,
  url: url.replace(/\?.*$/s, '').replaceAll(ID, ':id'),
});

const codeOf = (detail: unknown): string[] => {
  const { code } = (detail ?? {}) as { code?: unknown };
  return typeof code === 'string' ? [code] : [];
};

/** What Better Auth logs, without the errors it adds: Postgres's quote the address that was refused. */
export const logSignIn = (level: string, message: string, ...details: unknown[]): void => {
  console.error(['Signing in', level, message, ...details.flatMap(codeOf)].join(' · '));
};
