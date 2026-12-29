import { z } from 'zod';

import { formatNumber, rational, type Rational, rationalSchema } from './numbers.js';

/**
 * What a question shows, as data: the app draws it, and it is kept with the child's history, so an old question still
 * reads as it did whatever its generator does today. New kinds of content (fractions, number lines, tables) are new
 * members of this union; existing ones never change shape.
 */
export const operatorSchema = z.enum(['add', 'subtract', 'multiply', 'divide']);
export type Operator = z.infer<typeof operatorSchema>;

/** A gap, `null` here, is where something is missing: what the question asks for. */
const fractionPart = z.object({
  type: z.literal('fraction'),
  /** The whole part of a mixed number. */
  whole: z.int().positive().optional(),
  /** As it's written, in lowest terms or not. */
  n: z.int().nonnegative().nullable(),
  d: z.int().positive().nullable(),
});

/** A piece of a line that mixes text and fractions. Whole numbers, decimals and signs are text. */
export const partSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('text'), text: z.string().min(1) }),
  fractionPart,
  /** `label`: what it's called, when there are several. */
  z.object({ type: z.literal('gap'), label: z.string().min(1).optional() }),
]);
export type Part = z.infer<typeof partSchema>;
export const partsSchema = z.array(partSchema).min(1);

export const blockSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('text'), text: z.string().min(1) }),
  z.object({
    type: z.literal('operation'),
    operator: operatorSchema,
    operands: z.array(rationalSchema).min(2),
    /** `column`: set out as on paper (long division included). `inline`: on one line. */
    layout: z.enum(['column', 'inline']),
  }),
  /** Text and fractions on a line. `large`: the sum itself, not something to read. */
  z.object({ type: z.literal('line'), parts: partsSchema, large: z.boolean() }),
  /** A figure in equal parts, some of them shaded: a bar, or a square of ten rows of ten. */
  z.object({
    type: z.literal('shaded'),
    figure: z.enum(['bar', 'square']),
    parts: z.int().min(2).max(100),
    shaded: z.int().min(0).max(100),
  }),
  /** A stretch of the number line, in equal steps, with some points named. */
  z.object({
    type: z.literal('number-line'),
    from: z.int(),
    to: z.int(),
    /** How many each unit is divided into. */
    divisions: z.int().min(1).max(20),
    /** `step`: how many divisions after `from`. */
    points: z.array(z.object({ label: z.string().min(1), step: z.int().min(0) })).min(1),
  }),
  z.object({
    type: z.literal('table'),
    head: z.array(z.string().min(1)).min(2),
    rows: z.array(z.array(partsSchema)).min(1),
  }),
]);
export type Block = z.infer<typeof blockSchema>;

export const text = (value: string): Block => ({ type: 'text', text: value });

const PIECES = /(?:(\d+)_)?(\d+|□)\/(\d+|□)|□/g;

/**
 * Reads a line as exercises write it: `3/4` is a fraction, `2_3/4` a mixed number and `□` a gap, also inside a fraction
 * (`□/20`). The rest is text.
 */
export const parts = (line: string): Part[] => {
  const found: Part[] = [];
  let end = 0;
  const upTo = (index: number): void => {
    if (index > end) {
      found.push({ type: 'text', text: line.slice(end, index) });
    }
  };
  for (const match of line.matchAll(PIECES)) {
    const [piece, whole, n, d] = match;
    upTo(match.index);
    end = match.index + piece.length;
    const term = (digits = ''): number | null => (digits === '□' ? null : Number(digits));
    found.push(
      piece === '□'
        ? { type: 'gap' }
        : {
            type: 'fraction',
            ...(whole === undefined ? {} : { whole: Number(whole) }),
            n: term(n),
            d: term(d),
          },
    );
  }
  upTo(line.length);
  return found;
};

/** A line to read: what a problem says, or a step of an explanation. */
export const line = (value: string): Block => ({ type: 'line', parts: parts(value), large: false });

/** The sum itself. */
export const sum = (value: string): Block => ({ type: 'line', parts: parts(value), large: true });

export const operation = (
  operator: Operator,
  operands: readonly number[],
  layout: 'column' | 'inline',
): Block => ({
  type: 'operation',
  operator,
  operands: operands.map((operand) => rational(operand)),
  layout,
});

/** The signs Spanish primary schools use: × for multiplying, a colon for dividing. */
export const SIGNS: Readonly<Record<Operator, string>> = {
  add: '+',
  subtract: '−',
  multiply: '×',
  divide: ':',
};

const GAP = '…';

/** A line as plain text: `2 3/4`, with `…` for a gap. */
export const partsText = (content: readonly Part[]): string =>
  content
    .map((part) => {
      switch (part.type) {
        case 'text':
          return part.text;
        case 'gap':
          return part.label === undefined ? GAP : `${GAP} (${part.label})`;
        case 'fraction':
          return `${part.whole === undefined ? '' : `${part.whole} `}${part.n ?? GAP}/${part.d ?? GAP}`;
      }
    })
    .join('');

/** What a figure shows, for who can't see it: what there is to count, not what it comes to. */
const blockText = (block: Block): string => {
  switch (block.type) {
    case 'line':
      return partsText(block.parts);
    case 'shaded':
      return `[${block.figure === 'bar' ? 'Una barra' : 'Un cuadrado'} en ${block.parts} partes iguales, ${block.shaded === 1 ? 'una de ellas coloreada' : `${block.shaded} de ellas coloreadas`}]`;
    case 'number-line':
      return `[Una recta del ${block.from} al ${block.to}, con cada unidad en ${block.divisions} partes iguales. ${block.points
        .map(
          ({ label, step }) =>
            `${label} está ${step === 1 ? 'una parte' : `${step} partes`} después del ${block.from}`,
        )
        .join('; ')}]`;
    case 'table':
      return block.rows
        .map((cells) =>
          cells.map((cell, index) => `${block.head[index] ?? ''}: ${partsText(cell)}`).join(', '),
        )
        .join('; ');
    case 'text':
      return block.text;
    case 'operation':
      return block.operands
        .map((operand: Rational) => formatNumber(operand))
        .join(` ${SIGNS[block.operator]} `);
  }
};

/** Content on one line, for lists and screen readers. */
export const plainText = (blocks: readonly Block[]): string => blocks.map(blockText).join(' ');
