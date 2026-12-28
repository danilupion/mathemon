import type {
  ChildView,
  HistoryPage,
  PokedexEntry,
  RoundView,
  SessionView,
} from '@mathemon/domain/views';

import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';

/** Where the API is, from the app's server. */
const apiUrl = (): string => {
  const url =
    process.env.API_URL ??
    (process.env.NODE_ENV === 'development' ? 'http://127.0.0.1:4000' : undefined);
  if (!url) {
    throw new Error('API_URL is not set');
  }
  return url;
};

/** Asks the API with the browser's cookie and nothing else of its request. */
const get = async (path: string): Promise<{ status: number; body: unknown }> => {
  const cookie = (await headers()).get('cookie');
  const response = await fetch(new URL(path, apiUrl()), {
    headers: cookie ? { cookie } : {},
    cache: 'no-store',
    signal: AbortSignal.timeout(5000),
  });
  return { status: response.status, body: await response.json().catch(() => undefined) };
};

/** What the pages read, as the signed-in account: someone else's looks the same as what isn't there. */
const read = async <T>(path: string): Promise<T> => {
  const { status, body } = await get(path);
  if (status === 401) {
    redirect('/entrar');
  }
  if (status === 404 || status === 400) {
    notFound();
  }
  if (status !== 200) {
    throw new Error(`The API answered ${status} for ${path}`);
  }
  return body as T;
};

/** The signed-in account, or undefined when nobody is. */
export const getSession = cache(async (): Promise<SessionView | undefined> => {
  const { status, body } = await get('/api/session');
  if (status !== 200 && status !== 401) {
    throw new Error(`The API answered ${status} for the session`);
  }
  return status === 200 ? (body as SessionView) : undefined;
});

export const getChildren = cache(
  async (): Promise<ChildView[]> =>
    (await read<{ children: ChildView[] }>('/api/children')).children,
);

const segment = encodeURIComponent;

export const getChild = cache(async (id: string) =>
  read<ChildView>(`/api/children/${segment(id)}`),
);

export const getRound = cache(async (id: string) => read<RoundView>(`/api/rounds/${segment(id)}`));

export const getHistory = async (child: string, before?: string): Promise<HistoryPage> =>
  read(
    `/api/children/${segment(child)}/history${before === undefined ? '' : `?before=${segment(before)}`}`,
  );

export const getPokedex = async (child: string): Promise<PokedexEntry[]> =>
  (await read<{ pokemon: PokedexEntry[] }>(`/api/children/${segment(child)}/pokedex`)).pokemon;
