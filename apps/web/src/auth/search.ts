export interface Search {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** What went wrong at Google, from the address it sent the visitor back to. */
export const errorIn = async (search: Search['searchParams']): Promise<string | undefined> => {
  const { error } = await search;
  return typeof error === 'string' ? error : undefined;
};
