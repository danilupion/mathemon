import type { ReactNode } from 'react';

import { type Block, plainText, SIGNS } from '@mathemon/domain/content';
import { formatNumber } from '@mathemon/domain/numbers';
import { css } from 'styled-system/css';

import { NumberLine, Shaded, Table } from './Figures';
import { inset } from './inset';
import { Parts } from './Parts';
import { columnOf, type Operation, takesAnswer } from './prompt';

const digits = css({
  fontSize: { base: '5xl', md: '6xl' },
  fontWeight: 'semibold',
  lineHeight: '1.15',
  fontVariantNumeric: 'tabular-nums',
  letterSpacing: '0.06em',
});

const reading = css({ fontSize: { base: 'xl', md: '2xl' }, lineHeight: '1.7', w: 'full' });

/** The sum itself. It wraps rather than leaving the screen. */
const sumLine = css({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  justifyContent: 'center',
  rowGap: '3',
  fontSize: { base: '3xl', md: '5xl' },
  fontWeight: 'semibold',
  lineHeight: '1.2',
  fontVariantNumeric: 'tabular-nums',
  whiteSpace: 'pre-wrap',
});

/** Set out as on paper, with the answer where it's written. Dividing puts it under the divisor. */
export const Column = ({ block, answer }: { block: Operation; answer?: ReactNode }) => {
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
        {answer !== undefined && (
          <>
            <span />
            <div className={css({ pt: '3', pl: '4' })}>{answer}</div>
          </>
        )}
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

const Drawn = ({ block, gap }: { block: Block; gap?: ReactNode }) => {
  switch (block.type) {
    case 'text':
      return <p className={reading}>{block.text}</p>;
    case 'line':
      return block.large ? (
        <div className={sumLine}>
          <Parts parts={block.parts} gap={gap} />
        </div>
      ) : (
        <p className={reading}>
          <Parts parts={block.parts} />
        </p>
      );
    case 'operation':
      return (
        <div className={sumLine}>
          <span aria-hidden>{plainText([block])} = </span>
          {gap}
        </div>
      );
    case 'shaded':
      return <Shaded block={block} />;
    case 'number-line':
      return <NumberLine block={block} />;
    case 'table':
      return <Table block={block} />;
  }
};

/**
 * A question with its answer in place: in its gap, after its sum or, when it's told in words, below. Without `answer`
 * it's written somewhere else, and the gaps are drawn empty.
 */
export const Prompt = ({ blocks, answer }: { blocks: readonly Block[]; answer?: ReactNode }) => {
  const column = columnOf(blocks);
  if (column) {
    return (
      <div className={digits}>
        <Column block={column} answer={answer} />
      </div>
    );
  }
  const place = blocks.findLastIndex(takesAnswer);
  return (
    <div
      className={css({
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '5',
        w: 'full',
      })}
    >
      {blocks.map((block, index) => (
        // Blocks never move.
        // eslint-disable-next-line react/no-array-index-key
        <Drawn key={index} block={block} gap={index === place ? answer : undefined} />
      ))}
      {place === -1 && answer !== undefined && <div className={sumLine}>{answer}</div>}
    </div>
  );
};

/** A question of the history with its answer: small, and with nothing to write. */
export const Answered = ({
  blocks,
  answer,
}: {
  blocks: readonly Block[];
  answer: ReactNode | undefined;
}) => {
  const place = answer === undefined ? -1 : blocks.findLastIndex(takesAnswer);
  return (
    <div
      className={css({
        display: 'flex',
        flexDirection: 'column',
        gap: '2',
        fontSize: 'xl',
        fontWeight: 'semibold',
        fontVariantNumeric: 'tabular-nums',
        '& svg': { maxW: '16rem' },
      })}
    >
      {blocks.map((block, index) => {
        const isHere = index === place;
        if (block.type === 'operation') {
          return (
            // eslint-disable-next-line react/no-array-index-key
            <p key={index}>
              {plainText([block])}
              {isHere && <> = {answer}</>}
            </p>
          );
        }
        if (block.type === 'line') {
          return (
            // eslint-disable-next-line react/no-array-index-key
            <p key={index}>
              <Parts parts={block.parts} gap={isHere ? answer : undefined} />
            </p>
          );
        }
        // eslint-disable-next-line react/no-array-index-key
        return <Drawn key={index} block={block} />;
      })}
      {place === -1 && answer !== undefined && <p>{answer}</p>}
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
      <li key={index}>
        {block.type === 'line' ? <Parts parts={block.parts} /> : plainText([block])}
      </li>
    ))}
  </ol>
);
