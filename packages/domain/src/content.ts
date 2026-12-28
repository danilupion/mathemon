import { z } from 'zod';

import { formatNumber, rational, type Rational, rationalSchema } from './numbers.js';

/**
 * What a question shows, as data: the app draws it, and it is kept with the child's history, so an old question still
 * reads as it did whatever its generator does today. New kinds of content (fractions, number lines, tables) are new
 * members of this union; existing ones never change shape.
 */
export const operatorSchema = z.enum(['add', 'subtract', 'multiply', 'divide']);
export type Operator = z.infer<typeof operatorSchema>;

export const blockSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('text'), text: z.string().min(1) }),
  z.object({
    type: z.literal('operation'),
    operator: operatorSchema,
    operands: z.array(rationalSchema).min(2),
    /** `column`: set out as on paper (long division included). `inline`: on one line. */
    layout: z.enum(['column', 'inline']),
  }),
]);
export type Block = z.infer<typeof blockSchema>;

export const text = (value: string): Block => ({ type: 'text', text: value });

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

const blockText = (block: Block): string => {
  switch (block.type) {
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
