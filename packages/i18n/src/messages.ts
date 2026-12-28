import { createTranslator } from 'use-intl/core';

import { type Locale, messages } from './catalog.js';

/** A translator usable outside React: the API's emails. The app uses next-intl with the same messages. */
export const getTranslator = (locale: Locale) =>
  createTranslator({ locale, messages: messages[locale], timeZone: 'Europe/Madrid' });
