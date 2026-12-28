import { getTranslator } from '@mathemon/i18n/messages';

import type { Mailer } from './mailer.js';

/** The emails an account gets. Links carry their token after `#`, which browsers send to no server or log. */
export interface AccountMail {
  verify: (email: string, token: string) => Promise<void>;
  /** Someone signed up with an address that already has an account: only its owner is told. */
  alreadySignedUp: (email: string) => Promise<void>;
  resetPassword: (email: string, token: string) => Promise<void>;
  passwordChanged: (email: string) => Promise<void>;
}

export const createAccountMail = (mailer: Mailer, appOrigin: string): AccountMail => {
  const t = getTranslator('es');
  const link = (path: string, token: string): string =>
    `${appOrigin}${path}#token=${encodeURIComponent(token)}`;
  return {
    verify: async (to, token) =>
      mailer.send({
        to,
        subject: t('email.verify.subject'),
        text: t('email.verify.text', { link: link('/verificar', token) }),
      }),
    alreadySignedUp: async (to) =>
      mailer.send({
        to,
        subject: t('email.alreadySignedUp.subject'),
        text: t('email.alreadySignedUp.text', {
          signIn: `${appOrigin}/entrar`,
          forgot: `${appOrigin}/recuperar`,
        }),
      }),
    resetPassword: async (to, token) =>
      mailer.send({
        to,
        subject: t('email.resetPassword.subject'),
        text: t('email.resetPassword.text', { link: link('/nueva-contrasena', token) }),
      }),
    passwordChanged: async (to) =>
      mailer.send({
        to,
        subject: t('email.passwordChanged.subject'),
        text: t('email.passwordChanged.text', { forgot: `${appOrigin}/recuperar` }),
      }),
  };
};
