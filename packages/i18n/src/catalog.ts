import es from './messages/es.json' with { type: 'json' };

/**
 * The app's texts and its emails'. Spanish is the source; another language is another file typed against it. What the
 * exercises say isn't here: it's part of each exercise (ADR-0003).
 */
export type Messages = typeof es;

export const LOCALES = ['es'] as const;
export type Locale = (typeof LOCALES)[number];

export const messages: Readonly<Record<Locale, Messages>> = { es };
