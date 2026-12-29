import type { Block } from '@mathemon/domain/content';

import { plainText } from '@mathemon/domain/content';
import { css } from 'styled-system/css';

import { Parts } from './Parts';

type Figure<Type extends Block['type']> = Extract<Block, { type: Type }>;

const outline = css({ stroke: 'ink', strokeWidth: '1.5' });
const shade = css({ fill: 'action' });
const blank = css({ fill: 'surface' });

/** What a figure says is its text alternative: how many parts there are, never what they come to. */
const describe = (block: Block): string => plainText([block]).replaceAll(/^\[|\]$/g, '');

/** A bar in equal parts, or a square of a hundred, filled row by row. */
export const Shaded = ({ block }: { block: Figure<'shaded'> }) => {
  const isBar = block.figure === 'bar';
  const [columns, width, height] = isBar ? [block.parts, 480 / block.parts, 72] : [10, 26, 26];
  const rows = Math.ceil(block.parts / columns);
  const size = { width: columns * width, height: rows * height };
  return (
    <svg
      role="img"
      aria-label={describe(block)}
      viewBox={`-1 -1 ${size.width + 2} ${size.height + 2}`}
      className={css({ w: 'full', maxW: isBar ? '30rem' : '18rem', h: 'auto' })}
    >
      {Array.from({ length: block.parts }, (_, index) => (
        <rect
          key={`${index}`}
          x={(index % columns) * width}
          y={Math.floor(index / columns) * height}
          width={width}
          height={height}
          className={`${outline} ${index < block.shaded ? shade : blank}`}
        />
      ))}
    </svg>
  );
};

const LINE = { width: 600, margin: 24, y: 58 };

/** A stretch of the number line. Its points are named above it, and only whole numbers are written below. */
export const NumberLine = ({ block }: { block: Figure<'number-line'> }) => {
  const steps = (block.to - block.from) * block.divisions;
  const at = (step: number): number =>
    LINE.margin + (step * (LINE.width - 2 * LINE.margin)) / steps;
  return (
    <svg
      role="img"
      aria-label={describe(block)}
      viewBox={`0 0 ${LINE.width} 104`}
      className={css({
        w: 'full',
        maxW: '40rem',
        h: 'auto',
        fontSize: '24px',
        fontWeight: 'bold',
        '& text': { textAnchor: 'middle', fill: 'ink' },
      })}
    >
      <line x1={at(0)} x2={at(steps)} y1={LINE.y} y2={LINE.y} className={outline} />
      {Array.from({ length: steps + 1 }, (_, step) => {
        const isWhole = step % block.divisions === 0;
        const reach = isWhole ? 14 : 8;
        return (
          <g key={`${step}`}>
            <line
              x1={at(step)}
              x2={at(step)}
              y1={LINE.y - reach}
              y2={LINE.y + reach}
              className={outline}
            />
            {isWhole && (
              <text x={at(step)} y={LINE.y + 40}>
                {block.from + step / block.divisions}
              </text>
            )}
          </g>
        );
      })}
      {block.points.map(({ label, step }) => (
        <g key={label}>
          <circle cx={at(step)} cy={LINE.y} r={8} className={shade} />
          <text x={at(step)} y={LINE.y - 24}>
            {label}
          </text>
        </g>
      ))}
    </svg>
  );
};

const cell = css({
  px: '3',
  py: '2',
  borderWidth: '2px',
  borderColor: 'line',
  textAlign: 'center',
});

export const Table = ({ block }: { block: Figure<'table'> }) => (
  <table className={css({ borderCollapse: 'collapse', fontSize: { base: 'lg', md: 'xl' } })}>
    <thead>
      <tr>
        {block.head.map((name) => (
          <th key={name} scope="col" className={cell}>
            {name}
          </th>
        ))}
      </tr>
    </thead>
    <tbody>
      {block.rows.map((row, index) => (
        // Rows and cells never move.
        // eslint-disable-next-line react/no-array-index-key
        <tr key={index}>
          {row.map((parts, column) => (
            <td key={block.head[column]} className={cell}>
              <Parts parts={parts} />
            </td>
          ))}
        </tr>
      ))}
    </tbody>
  </table>
);
