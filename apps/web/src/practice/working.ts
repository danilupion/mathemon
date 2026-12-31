import { formatNumber } from '@mathemon/domain/numbers';

import type { Operation } from './prompt';

const digitsOf = (text = ''): number => text.replaceAll(/\D/g, '').length;

/** How many lines it takes to work out an operation in columns by hand, under what's printed. */
export const linesToWork = ({
  operator,
  operands,
}: Pick<Operation, 'operator' | 'operands'>): number => {
  const [first, second] = operands.map((operand) => digitsOf(formatNumber(operand)));
  switch (operator) {
    case 'add':
    case 'subtract':
      return 1;
    case 'multiply':
      // One for each digit it's multiplied by, and their sum.
      return second === undefined || second === 1 ? 1 : second + 1;
    case 'divide':
      // One for what's left after each digit of the answer.
      return Math.max(2, (first ?? 1) - (second ?? 1) + 1);
  }
};
