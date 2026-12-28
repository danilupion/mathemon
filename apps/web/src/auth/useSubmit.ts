import { type FormEvent, useState } from 'react';

import { type Answer, callApi } from '@/api-client';

/** Sends a form's fields to the API: whether it's on its way, what went wrong, and what to do once it's done. */
export const useSubmit = <T>(
  send: (fields: Record<string, string>) => Promise<Answer<T>>,
  onDone: (fields: Record<string, string>, body: T) => void,
) => {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const onSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (pending) {
      return;
    }
    const fields = Object.fromEntries(
      [...new FormData(event.currentTarget)].map(([name, value]) => [
        name,
        typeof value === 'string' ? value : '',
      ]),
    );
    setPending(true);
    setError(undefined);
    const answer = await send(fields);
    setPending(false);
    if (answer.ok) {
      onDone(fields, answer.body);
    } else {
      setError(answer.error);
    }
  };
  return { pending, error, onSubmit };
};

export const postAuth = async <T>(path: string, body: Record<string, string> = {}) =>
  callApi<T>('POST', `/auth${path}`, body);
