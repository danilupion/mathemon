import { messages } from '@mathemon/i18n/catalog';
import { getRequestConfig } from 'next-intl/server';

/** Spanish only, for now. Times are Spain's, wherever the server is. */
export default getRequestConfig(async () =>
  Promise.resolve({ locale: 'es', messages: messages.es, timeZone: 'Europe/Madrid' }),
);
