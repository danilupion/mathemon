import type { Metadata } from 'next';

import { getTranslations } from 'next-intl/server';
import { css, cx } from 'styled-system/css';

import { Page } from '@/ui/Page';
import { card, stack, subtitle } from '@/ui/styles';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getTranslations('privacy'))('title'),
});

const PARTS = ['account', 'child', 'use', 'google', 'time', 'rights'] as const;

const PrivacyPage = async () => {
  const t = await getTranslations('privacy');
  // Who runs this site is its deployment's to say, not the code's.
  const { OPERATOR_NAME: name, OPERATOR_EMAIL: email } = process.env;
  return (
    <Page title={t('title')}>
      <div className={cx(card, stack({ gap: 'lg' }), css({ maxW: '2xl' }))}>
        <p>{t('intro')}</p>
        {PARTS.map((part) => (
          <section key={part} className={stack({ gap: 'sm' })}>
            <h2 className={subtitle}>{t(`${part}Title`)}</h2>
            <p>{t(part)}</p>
          </section>
        ))}
        {name && email && (
          <section className={stack({ gap: 'sm' })}>
            <h2 className={subtitle}>{t('contactTitle')}</h2>
            <p>{t('contact', { name, email })}</p>
          </section>
        )}
      </div>
    </Page>
  );
};

export default PrivacyPage;
