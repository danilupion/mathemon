import type { ReactNode } from 'react';

import Link from 'next/link';

import { link } from './styles';

/** A link inside a text of the messages: `t.rich('text', { link: linkTo('/somewhere') })`. */
export const linkTo = (href: string) => (text: ReactNode) => (
  <Link href={href} className={link}>
    {text}
  </Link>
);
