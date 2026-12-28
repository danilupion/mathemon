import type { Locale, Messages } from '@mathemon/i18n/catalog';

declare module 'next-intl' {
  interface AppConfig {
    Locale: Locale;
    Messages: Messages;
  }
}
