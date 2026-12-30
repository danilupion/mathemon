'use client';

import { useEffect } from 'react';

import { EVENTS_PATH, SCRIPT_PATH } from './paths';

interface Plausible {
  (...event: unknown[]): void;
  /** What's counted before the script is here. */
  q?: unknown[][];
  /** The options it starts with. */
  o?: object;
  init?: (options: object) => void;
}

declare global {
  interface Window {
    plausible?: Plausible;
  }
}

/**
 * Counts visits: Plausible's installation snippet, with its script and what it sends on this origin. It follows the
 * app from page to page by itself. Everything else it can count is off, starting with forms: each answer is one.
 */
export const Visits = () => {
  useEffect(() => {
    if (window.plausible) {
      return;
    }
    const plausible: Plausible = (...event) => {
      (plausible.q ??= []).push(event);
    };
    plausible.init = (options) => {
      plausible.o = options;
    };
    window.plausible = plausible;
    plausible.init({
      endpoint: EVENTS_PATH,
      formSubmissions: false,
      outboundLinks: false,
      fileDownloads: false,
    });
    const script = document.createElement('script');
    script.async = true;
    script.src = SCRIPT_PATH;
    document.head.append(script);
  }, []);
  return null;
};
