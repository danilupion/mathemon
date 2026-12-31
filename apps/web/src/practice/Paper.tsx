'use client';

import type { Block } from '@mathemon/domain/content';
import type { Response } from '@mathemon/domain/grading';
import type { QuestionView } from '@mathemon/domain/views';
import type { ReactNode } from 'react';

import { partsText, plainText } from '@mathemon/domain/content';
import { useTranslations } from 'next-intl';
import { Fragment, useEffect, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { css, cx } from 'styled-system/css';

import { Ball } from '@/ui/Ball';
import { button } from '@/ui/styles';

import type { RoundNames } from './Round';

import { Column } from './Blocks';
import { Code } from './Code';
import { NumberLine, Shaded, Table } from './Figures';
import { Parts, Stacked } from './Parts';
import { columnOf, takesAnswer } from './prompt';
import { linesToWork } from './working';

/** Black on white, whatever the screen is like, and grey for what's shaded. */
const sheet = css({
  display: 'none',
  _print: { display: 'block' },
  '--colors-ink': 'black',
  '--colors-muted': '#333',
  '--colors-edge': '#555',
  '--colors-line': '#555',
  '--colors-action': '#777',
  '--colors-surface': 'white',
  color: 'black',
  fontSize: '12pt',
  lineHeight: '1.4',
});

/** The sum itself, with its digits as far apart as they're written by hand. */
const sum = css({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  rowGap: '2mm',
  fontSize: '18pt',
  fontWeight: 'semibold',
  fontVariantNumeric: 'tabular-nums',
  whiteSpace: 'pre-wrap',
});
const digits = css({ fontSize: '22pt', letterSpacing: '0.18em', lineHeight: '1.15' });

const inline = css({ display: 'inline-flex', alignItems: 'center', gap: '2mm' });
/** A table has half the page. */
const drawing = css({
  '& table': { fontSize: '10pt', lineHeight: '1.25' },
  '& :is(th, td)': { px: '1.5mm', py: '1mm' },
});
const wrapped = css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '3mm 6mm' });

/** Where a number is written. */
const Box = ({ isSmall = false }: { isSmall?: boolean }) => (
  <span
    className={css({
      display: 'inline-block',
      w: isSmall ? '11mm' : '24mm',
      h: isSmall ? '8mm' : '10mm',
      my: '0.5mm',
      borderWidth: '1.5px',
      borderColor: 'edge',
      borderRadius: 'sm',
      verticalAlign: 'middle',
    })}
  />
);

/** The box of a number, or those of a fraction, set out as it's written. */
const Written = ({ response }: { response: Extract<Response, { kind: 'number' | 'fraction' }> }) =>
  response.kind === 'number' ? (
    <span className={inline}>
      <Box />
      {response.unit !== undefined && <span>{response.unit}</span>}
    </span>
  ) : (
    <Stacked
      whole={response.mixed && <Box isSmall />}
      top={<Box isSmall />}
      bottom={<Box isSmall />}
    />
  );

const Drawn = ({ block, gap }: { block: Block; gap: ReactNode }) => {
  switch (block.type) {
    case 'text':
      return <p>{block.text}</p>;
    case 'line':
      return block.large ? (
        <div className={sum}>
          <Parts parts={block.parts} gap={gap} />
        </div>
      ) : (
        <p>
          <Parts parts={block.parts} />
        </p>
      );
    case 'operation':
      return (
        <div className={sum}>
          <span>{plainText([block])} = </span>
          {gap}
        </div>
      );
    case 'shaded':
      // A hundred squares are easy to count in half the width, and take less ink.
      return (
        <div className={css({ maxW: block.figure === 'square' ? '45mm' : undefined })}>
          <Shaded block={block} />
        </div>
      );
    case 'number-line':
      return <NumberLine block={block} />;
    case 'table':
      return (
        <div className={drawing}>
          <Table block={block} />
        </div>
      );
  }
};

/** Where an option is marked, or a line starts or ends. */
const Dot = ({ isBig = false }: { isBig?: boolean }) => (
  <span
    className={css({
      boxSize: isBig ? '5mm' : '2mm',
      flexShrink: '0',
      borderWidth: '1.5px',
      borderColor: 'edge',
      borderRadius: 'full',
    })}
  />
);

/** Two columns, to draw a line from each slot to what goes with it. There are as many of one as of the other. */
const Pairs = ({ slots, items }: Pick<Extract<Response, { kind: 'place' }>, 'slots' | 'items'>) => (
  <div
    className={css({
      display: 'grid',
      gridTemplateColumns: 'auto 1fr',
      columnGap: '20mm',
      rowGap: '1mm',
      gridAutoRows: 'minmax(8mm, auto)',
      fontWeight: 'semibold',
    })}
  >
    {slots.map((slot, index) => (
      <Fragment key={partsText(slot)}>
        <span className={cx(inline, css({ justifyContent: 'flex-end' }))}>
          <span>
            <Parts parts={slot} />
          </span>
          <Dot />
        </span>
        <span className={inline}>
          <Dot />
          <span>
            <Parts parts={items[index] ?? []} />
          </span>
        </span>
      </Fragment>
    ))}
  </div>
);

/** Where to answer below the question. `isInPlace`: a choice whose question has a gap to write it in. */
const Below = ({ response, isInPlace }: { response: Response; isInPlace: boolean }) => {
  const t = useTranslations('paper');
  switch (response.kind) {
    case 'number':
    case 'fraction':
      return (
        <p className={inline}>
          {t('answer')} <Written response={response} />
        </p>
      );
    case 'numbers':
      return (
        <div className={wrapped}>
          {response.fields.map((name) => (
            <span key={name} className={inline}>
              {name} <Box />
            </span>
          ))}
        </div>
      );
    case 'choice':
      return (
        <div className={cx(wrapped, css({ fontSize: '14pt', fontWeight: 'semibold' }))}>
          {response.options.map((option) => (
            <span key={partsText(option)} className={inline}>
              {!isInPlace && <Dot isBig />}
              <span>
                <Parts parts={option} />
              </span>
            </span>
          ))}
        </div>
      );
    case 'place':
      return response.relation === 'pairs' ? (
        <Pairs {...response} />
      ) : (
        <>
          <div className={cx(wrapped, css({ fontSize: '14pt', fontWeight: 'semibold' }))}>
            {response.items.map((item) => (
              <span key={partsText(item)}>
                <Parts parts={item} />
              </span>
            ))}
          </div>
          <div className={wrapped}>
            {response.slots.map((slot) => (
              <span key={partsText(slot)} className={inline}>
                <span>
                  <Parts parts={slot} />
                </span>
                <Box />
              </span>
            ))}
          </div>
        </>
      );
  }
};

/** A question with where to write its answer, and room to work it out. */
const OnPaper = ({
  question: { prompt, response },
  number,
}: {
  question: QuestionView;
  number: number;
}) => {
  const column = columnOf(prompt);
  const place = prompt.findLastIndex(takesAnswer);
  const isWritten = response.kind === 'number' || response.kind === 'fraction';
  const isInPlace = place !== -1 && (isWritten || response.kind === 'choice');
  const box = isWritten ? <Written response={response} /> : <Box isSmall />;
  // Room to work it out goes before a number; what's chosen, joined or put in order starts right away.
  const hasRoom = response.kind !== 'place' && response.kind !== 'choice';
  return (
    <div className={css({ flex: '1', minW: '0', display: 'flex', gap: '3mm' })}>
      <b className={css({ minW: '6mm', textAlign: 'right' })}>{number}.</b>
      <div
        className={css({
          flex: '1',
          minW: '0',
          display: 'flex',
          flexDirection: 'column',
          gap: '2mm',
        })}
      >
        {column ? (
          <div className={digits}>
            <Column
              block={column}
              answer={<div style={{ height: `${linesToWork(column) * 9}mm` }} />}
            />
          </div>
        ) : (
          prompt.map((block, index) => (
            // Blocks never move.
            // eslint-disable-next-line react/no-array-index-key
            <Drawn key={index} block={block} gap={isInPlace && index === place ? box : undefined} />
          ))
        )}
        {!column && !(isInPlace && isWritten) && (
          <div
            className={css({
              mt: hasRoom ? 'auto' : undefined,
              display: 'flex',
              flexDirection: 'column',
              gap: '3mm',
            })}
          >
            <Below response={response} isInPlace={isInPlace} />
          </div>
        )}
      </div>
    </div>
  );
};

/** What's left of a round, two questions to a row, and the code that leads back to it. */
const Sheet = ({ questions, names }: { questions: readonly QuestionView[]; names: RoundNames }) => {
  const t = useTranslations('paper');
  const left = questions.flatMap((question, index) =>
    question.closed ? [] : [{ question, number: index + 1 }],
  );
  const rows = left.flatMap((_, index) => (index % 2 === 0 ? [left.slice(index, index + 2)] : []));
  const { origin, pathname } = window.location;
  return (
    <div data-paper className={sheet}>
      <div
        className={css({
          display: 'flex',
          justifyContent: 'space-between',
          gap: '8mm',
          pb: '4mm',
          mb: '5mm',
          borderBottomWidth: '1.5px',
          borderColor: 'edge',
        })}
      >
        <div className={css({ display: 'flex', flexDirection: 'column', gap: '2mm' })}>
          <p className={cx(inline, css({ fontFamily: 'display', fontWeight: 'extrabold' }))}>
            <Ball size={22} /> Mathemon
          </p>
          <p
            className={css({
              fontFamily: 'display',
              fontSize: '22pt',
              fontWeight: 'extrabold',
              lineHeight: '1.1',
            })}
          >
            {names.skill}
          </p>
          <p>{names.level}</p>
          <p className={css({ fontSize: '10pt', maxW: '105mm' })}>{t('back')}</p>
        </div>
        <div className={css({ w: '32mm', flexShrink: '0' })}>
          <Code address={origin + pathname} label={t('code')} />
        </div>
      </div>
      {rows.map((row) => (
        <div
          key={row[0]?.question.id}
          className={css({
            display: 'flex',
            gap: '8mm',
            minH: '43mm',
            pb: '4mm',
            breakInside: 'avoid',
          })}
        >
          {row.map(({ question, number }) => (
            <OnPaper key={question.id} question={question} number={number} />
          ))}
          {row.length === 1 && <div className={css({ flex: '1' })} />}
        </div>
      ))}
    </div>
  );
};

/** Prints what's left of a round. On paper nothing is corrected: the code leads back here, to write the answers. */
export const PrintRound = (round: { questions: readonly QuestionView[]; names: RoundNames }) => {
  const t = useTranslations('paper');
  const [isDrawn, setIsDrawn] = useState(false);
  const draw = (): void => flushSync(() => setIsDrawn(true));
  useEffect(() => {
    // The browser's own menu prints it too.
    window.addEventListener('beforeprint', draw);
    return () => window.removeEventListener('beforeprint', draw);
  }, []);
  return (
    <>
      <button
        type="button"
        className={cx(button({ look: 'quiet' }), css({ alignSelf: 'center' }))}
        onClick={() => {
          draw();
          window.print();
        }}
      >
        {t('print')}
      </button>
      {isDrawn && createPortal(<Sheet {...round} />, document.body)}
    </>
  );
};
