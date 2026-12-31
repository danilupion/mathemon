export interface Search {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** What went wrong at Google, from the address it sent the visitor back to. */
export const errorIn = async (search: Search['searchParams']): Promise<string | undefined> => {
  const { error } = await search;
  return typeof error === 'string' ? error : undefined;
};

const ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** The round they were going to when they were asked to sign in. */
export const roundIn = async (search: Search['searchParams']): Promise<string | undefined> => {
  const { ronda } = await search;
  return typeof ronda === 'string' && ID.test(ronda) ? ronda : undefined;
};
