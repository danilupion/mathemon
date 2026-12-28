export type Answer<T> = { ok: true; body: T } | { ok: false; error: string };

/** A call to the API from the browser, on this same origin. Not reaching it is one more refusal: `offline`. */
export const callApi = async <T = unknown>(
  method: 'POST' | 'PUT' | 'DELETE',
  path: string,
  body: unknown = {},
): Promise<Answer<T>> => {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    return { ok: false, error: 'offline' };
  }
  const answer: unknown = await response.json().catch(() => undefined);
  if (response.ok) {
    return { ok: true, body: answer as T };
  }
  if (response.status === 429) {
    return { ok: false, error: 'limit' };
  }
  const { error } = (answer ?? {}) as { error?: unknown };
  return { ok: false, error: typeof error === 'string' ? error : 'unexpected' };
};
