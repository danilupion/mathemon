import type { PropsWithChildren, ReactNode } from 'react';

import Link from 'next/link';
import { css, cx } from 'styled-system/css';

import { Greeting } from './Greeting';
import { button, card, row, stack, title as titleStyle } from './styles';

/** A page's title, the way back and its content. With `greeting`, a Pokémon in the meadow says the title. */
export const Page = ({
  title,
  back,
  actions,
  greeting,
  children,
}: PropsWithChildren<{
  title: string;
  back?: { href: string; label: string };
  actions?: ReactNode;
  greeting?: { species: number; text: string };
}>) => (
  <div className={stack({ gap: 'lg' })}>
    <header className={stack({ gap: 'sm' })}>
      {back && (
        <Link
          href={back.href}
          className={cx(button({ look: 'quiet' }), css({ alignSelf: 'flex-start', ml: '-3' }))}
        >
          <span aria-hidden>←</span> {back.label}
        </Link>
      )}
      {greeting ? (
        <Greeting title={title} {...greeting} />
      ) : (
        <div className={cx(row, css({ justifyContent: 'space-between' }))}>
          <h1 className={titleStyle}>{title}</h1>
          {actions}
        </div>
      )}
    </header>
    {children}
  </div>
);

/** A page that is one form or one message. */
export const NarrowPage = ({ title, children }: PropsWithChildren<{ title: string }>) => (
  <div className={cx(stack(), css({ w: 'full', maxW: 'md', mx: 'auto' }))}>
    <h1 className={titleStyle}>{title}</h1>
    <div className={cx(card, stack())}>{children}</div>
  </div>
);
