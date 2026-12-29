'use client';

import type { ChildView } from '@mathemon/domain/views';

import { yearName } from '@mathemon/domain/skills';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { css, cx } from 'styled-system/css';

import { callApi } from '@/api-client';
import { Form } from '@/auth/forms';
import { postAuth, useSubmit } from '@/auth/useSubmit';
import { Dialog } from '@/ui/Dialog';
import { ErrorNotice } from '@/ui/ErrorNotice';
import { button, card, muted, row, stack, subtitle } from '@/ui/styles';
import { SubmitButton } from '@/ui/SubmitButton';

import { ChildForm } from './ChildForm';

const RemoveChild = ({ child }: { child: ChildView }) => {
  const t = useTranslations('family');
  const router = useRouter();
  const form = useSubmit(
    async () => callApi('DELETE', `/children/${child.id}`),
    () => router.refresh(),
  );
  return (
    <Form submit={t('removeConfirm')} look="danger" {...form}>
      <p>{t('removeText')}</p>
    </Form>
  );
};

const Child = ({ child }: { child: ChildView }) => {
  const t = useTranslations('family');
  const progress = useTranslations('progress');
  return (
    <li className={cx(card, row, css({ justifyContent: 'space-between' }))}>
      <div>
        <h3 className={css({ fontSize: 'xl', fontWeight: 'bold' })}>{child.nickname}</h3>
        <p className={muted}>{yearName(child.schoolYear)}</p>
      </div>
      <div className={row}>
        <Link
          href={`/familia/${child.id}`}
          aria-label={progress('title', { nickname: child.nickname })}
          className={button()}
        >
          {progress('link')}
        </Link>
        <Dialog
          open={t('edit')}
          title={t('editTitle', { nickname: child.nickname })}
          cancel={t('cancel')}
        >
          <ChildForm child={child} />
        </Dialog>
        <Dialog
          open={t('remove')}
          look="quiet"
          title={t('removeTitle', { nickname: child.nickname })}
          cancel={t('cancel')}
        >
          <RemoveChild child={child} />
        </Dialog>
      </div>
    </li>
  );
};

const leave = (): void => window.location.assign('/');

const Account = ({ email }: { email: string }) => {
  const t = useTranslations('family');
  const signOut = useSubmit(async () => postAuth('/sign-out'), leave);
  return (
    <section className={stack()} aria-labelledby="account">
      <h2 id="account" className={subtitle}>
        {t('account')}
      </h2>
      <div className={cx(card, stack())}>
        <p>{t('signedInAs', { email })}</p>
        <div className={row}>
          <form onSubmit={signOut.onSubmit}>
            <SubmitButton className={button({ look: 'outline' })}>{t('signOut')}</SubmitButton>
          </form>
          <Link href="/familia/borrar" className={button({ look: 'quiet' })}>
            {t('deleteAccount')}
          </Link>
        </div>
        <ErrorNotice error={signOut.error} />
      </div>
    </section>
  );
};

/** The adult's page: who plays, and the account. */
export const Family = ({ family, email }: { family: readonly ChildView[]; email: string }) => {
  const t = useTranslations('family');
  return (
    <>
      <section className={stack()} aria-labelledby="children">
        <h2 id="children" className={subtitle}>
          {t('children')}
        </h2>
        <ul className={stack({ gap: 'sm' })}>
          {/* What was saved is in the key: the dialog closes, and opens again with it. */}
          {family.map((child) => (
            <Child key={`${child.id} ${child.nickname} ${child.schoolYear}`} child={child} />
          ))}
        </ul>
        <div>
          <Dialog
            key={family.length}
            open={t('addTitle')}
            title={t('addTitle')}
            cancel={t('cancel')}
          >
            <ChildForm />
          </Dialog>
        </div>
      </section>
      <Account email={email} />
    </>
  );
};
