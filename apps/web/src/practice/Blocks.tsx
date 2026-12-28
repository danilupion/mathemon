import type { ReactNode } from 'react';

import { type Block, plainText, SIGNS } from '@mathemon/domain/content';
import { formatNumber } from '@mathemon/domain/numbers';
import { css } from 'styled-system/css';

import { inset } from './inset';

type Operation = Extract<Block, { type: 'operation' }>;

const digits = css({
  fontSize: { base: '5xl', md: '6xl' },
  fontWeight: 'semibold',
  lineHeight: '1.15',
  fontVariantNumeric: 'tabular-nums',
  letterSpacing: '0.06em',
});

/** Set out as on paper, with the answer where it's written. Dividing puts it under the divisor. */
const Column = ({ block, answer }: { block: Operation; answer: ReactNode }) => {
  // One digit under another: without the space that groups thousands, which the answer doesn't have.
  const operands = block.operands.map((operand) => formatNumber(operand).replaceAll(/\s/g, ''));
  if (block.operator === 'divide') {
    const [dividend, divisor] = operands;
    return (
      <div
        className={css({ display: 'inline-grid', gridTemplateColumns: 'auto minmax(5ch, auto)' })}
      >
        <span aria-hidden className={css({ pr: '4' })}>
          {dividend}
        </span>
        <span
          aria-hidden
          className={css({
            pl: '4',
            borderLeftWidth: '4px',
            borderBottomWidth: '4px',
            borderColor: 'ink',
          })}
        >
          {divisor}
        </span>
        <span />
        <div className={css({ pt: '3', pl: '4' })}>{answer}</div>
      </div>
    );
  }
  return (
    <div
      className={css({
        display: 'inline-grid',
        gridTemplateColumns: 'auto auto',
        textAlign: 'right',
      })}
    >
      {operands.map((operand, index) => (
        // Operands never move, and two can be the same.
        // eslint-disable-next-line react/no-array-index-key
        <span key={index} aria-hidden className={css({ display: 'contents' })}>
          <span className={css({ pr: '4', color: 'action' })}>
            {index === operands.length - 1 ? SIGNS[block.operator] : ''}
          </span>
          <span className={inset}>{operand}</span>
        </span>
      ))}
      <div
        className={css({
          gridColumn: '1 / -1',
          borderTopWidth: '4px',
          borderColor: 'ink',
          pt: '3',
          mt: '2',
        })}
      >
        {answer}
      </div>
    </div>
  );
};

/** A question with its answer in place. What's drawn is read out as one line, by whatever `answer` is labelled with. */
export const Prompt = ({ blocks, answer }: { blocks: readonly Block[]; answer: ReactNode }) => {
  const [only] = blocks;
  if (blocks.length === 1 && only?.type === 'operation' && only.layout === 'column') {
    return (
      <div className={digits}>
        <Column block={only} answer={answer} />
      </div>
    );
  }
  return (
    <div className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4' })}>
      {blocks.map((block) =>
        block.type === 'text' ? (
          <p key={plainText([block])} className={css({ fontSize: '2xl', w: 'full' })}>
            {block.text}
          </p>
        ) : (
          <span key={plainText([block])} aria-hidden className={digits}>
            {plainText([block])} =
          </span>
        ),
      )}
      <div className={digits}>{answer}</div>
    </div>
  );
};

/** How it's done, one step to a line. */
export const Explanation = ({ blocks }: { blocks: readonly Block[] }) => (
  <ol
    className={css({
      display: 'flex',
      flexDirection: 'column',
      gap: '2',
      fontVariantNumeric: 'tabular-nums',
    })}
  >
    {blocks.map((block, index) => (
      // Steps never move, and two can read the same.
      // eslint-disable-next-line react/no-array-index-key
      <li key={index}>{plainText([block])}</li>
    ))}
  </ol>
);
