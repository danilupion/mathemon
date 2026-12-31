/**
 * What to do about a refusal in a round or a battle. A conflict is that it has gone on without this page: an answer that
 * arrived though its reply didn't, or the same one somewhere else, as from its printed sheet. Reading it again shows
 * where it is.
 */
export const catchUp = (error: string): void => {
  if (error === 'conflict') {
    globalThis.location.reload();
  }
};
