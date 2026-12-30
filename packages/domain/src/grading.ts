import { z } from 'zod';

import { blockSchema, type Part, parts, partsSchema } from './content.js';
import {
  equals,
  formatMoney,
  formatNumber,
  gcd,
  lcm,
  parseNumber,
  type Rational,
  rational,
  rationalSchema,
} from './numbers.js';

/**
 * Answers come in kinds. Each kind has four parts: the `response` (what the app needs to draw its input), the `answer`
 * (what the child sent, as typed), the `solution` (which only the server sees until the question is over) and its
 * grading. Exercises choose a kind; they don't grade. New kinds (marked words) are new members of the three unions and
 * a case in `fits`, `grade`, `answerParts` and `solutionParts`.
 */
export const responseSchema = z.discriminatedUnion('kind', [
  /** `decimals`: whether the answer may have them, so whether the keypad offers a comma. `unit`: written after it. */
  z.object({
    kind: z.literal('number'),
    decimals: z.boolean(),
    unit: z.string().min(1).optional(),
  }),
  /** `mixed`: whether it has a box for the whole part. */
  z.object({ kind: z.literal('fraction'), mixed: z.boolean() }),
  /** Several numbers, each with its name. */
  z.object({
    kind: z.literal('numbers'),
    fields: z.array(z.string().min(1)).min(2).max(4),
    decimals: z.boolean(),
  }),
  z.object({ kind: z.literal('choice'), options: z.array(partsSchema).min(2).max(6) }),
  /** Each item goes in one slot. `order`: the slots are positions. `pairs`: each slot goes with its item. */
  z.object({
    kind: z.literal('place'),
    relation: z.enum(['order', 'pairs']),
    slots: z.array(partsSchema).min(2).max(6),
    items: z.array(partsSchema).min(2).max(6),
  }),
]);
export type Response = z.infer<typeof responseSchema>;

const numberText = z
  .string()
  .max(40)
  .refine((value) => parseNumber(value) !== undefined, 'Not a number');
const wholeText = z.string().regex(/^\d{1,9}$/);
const position = z.int().min(0).max(5);

export const answerSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('number'), text: numberText }),
  z.object({
    kind: z.literal('fraction'),
    whole: wholeText.optional(),
    /** Neither, when the answer is just its whole part. */
    n: wholeText.optional(),
    d: wholeText.refine((value) => Number(value) > 0, 'Not a denominator').optional(),
  }),
  z.object({ kind: z.literal('numbers'), texts: z.array(numberText).max(4) }),
  z.object({ kind: z.literal('choice'), option: position }),
  /** The item in each slot, by its position in the response's. */
  z.object({ kind: z.literal('place'), items: z.array(position).max(6) }),
]);
export type Answer = z.infer<typeof answerSchema>;
type AnswerOf<Kind extends Answer['kind']> = Extract<Answer, { kind: Kind }>;

/** A wrong answer worth recognizing: where it comes from (`id`, for the history) and what to tell the child. */
const mistakeFields = { id: z.string().min(1), hint: z.string().min(1) };
/** How to get there, step by step. */
const explanation = z.array(blockSchema).min(1);

/** Which numbers are right when there's more than one way: two different ones, neither of them `value`. */
const pairRule = z.object({
  type: z.enum(['pair-with-lcm', 'pair-with-gcd']),
  value: z.int().positive(),
  example: z.tuple([z.int().positive(), z.int().positive()]),
});

export const solutionSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('number'),
    value: rationalSchema,
    mistakes: z.array(z.object({ ...mistakeFields, value: rationalSchema })),
    explanation,
  }),
  z.object({
    kind: z.literal('fraction'),
    value: rationalSchema,
    /** `any`: however it's written. `simplest`: in lowest terms. `mixed`: a whole number and less than one. */
    form: z.enum(['any', 'simplest', 'mixed']),
    mistakes: z.array(z.object({ ...mistakeFields, value: rationalSchema })),
    explanation,
  }),
  z.object({
    kind: z.literal('numbers'),
    rule: z.discriminatedUnion('type', [
      z.object({ type: z.literal('exactly'), values: z.array(rationalSchema).min(2) }),
      pairRule,
    ]),
    mistakes: z.array(z.object({ ...mistakeFields, values: z.array(rationalSchema) })),
    explanation,
  }),
  z.object({
    kind: z.literal('choice'),
    option: position,
    mistakes: z.array(z.object({ ...mistakeFields, option: position })),
    explanation,
  }),
  z.object({
    kind: z.literal('place'),
    items: z.array(position).min(2),
    mistakes: z.array(z.object({ ...mistakeFields, items: z.array(position) })),
    explanation,
  }),
]);
export type NumberMistake = SolutionOf<'number'>['mistakes'][number];
export type Solution = z.infer<typeof solutionSchema>;
type SolutionOf<Kind extends Solution['kind']> = Extract<Solution, { kind: Kind }>;

/** `almost`: the right value, not yet in the form asked for (a fraction left unsimplified). */
export const VERDICTS = ['correct', 'almost', 'incorrect'] as const;
export type Verdict = (typeof VERDICTS)[number];

interface Mistake {
  readonly id: string;
  readonly hint: string;
}

export interface Grade {
  readonly verdict: Verdict;
  /** The recognized mistake, when the answer isn't correct and is one of those expected. */
  readonly mistake?: Mistake;
}

/** Mistakes that come with a kind of answer, whatever the exercise. Kept in the history like the exercises' own. */
const COMMON_MISTAKES = {
  'not-simplified': 'Vale lo mismo, pero todavía se puede simplificar.',
  'not-mixed': 'Vale lo mismo, pero escríbelo como un número entero y una fracción menor que 1.',
  'partly-right': 'Una parte está bien, pero no todo.',
  'not-a-pair': 'Tienen que ser dos números distintos, y ninguno puede ser el del enunciado.',
} as const;

const common = (id: keyof typeof COMMON_MISTAKES): { mistake: Mistake } => ({
  mistake: { id, hint: COMMON_MISTAKES[id] },
});

/** What to tell the child about a mistake kept in the history. */
export const hintFor = (solution: Solution, mistake: string): string | undefined =>
  solution.mistakes.find(({ id }) => id === mistake)?.hint ??
  (COMMON_MISTAKES as Readonly<Record<string, string>>)[mistake];

const CORRECT: Grade = { verdict: 'correct' };

/** Wrong, and why if it's one of the mistakes expected. */
const incorrect = <T extends Mistake>(
  mistakes: readonly T[],
  isIt: (mistake: T) => boolean,
): Grade => {
  const mistake = mistakes.find(isIt);
  return mistake
    ? { verdict: 'incorrect', mistake: { id: mistake.id, hint: mistake.hint } }
    : { verdict: 'incorrect' };
};

const numberOf = (text: string): Rational => {
  const value = parseNumber(text);
  if (value === undefined) {
    throw new TypeError('Not a number: check answers with answerSchema before grading them');
  }
  return value;
};

/** What a fraction is worth, as written, or undefined when it's too long to be exact: no solution is. */
const fractionValue = ({
  whole = '0',
  n = '0',
  d = '1',
}: AnswerOf<'fraction'>): Rational | undefined => {
  const parts = Number(whole) * Number(d) + Number(n);
  return Number.isSafeInteger(parts) ? rational(parts, Number(d)) : undefined;
};

const gradeFraction = (solution: SolutionOf<'fraction'>, answer: AnswerOf<'fraction'>): Grade => {
  const value = fractionValue(answer);
  if (value === undefined) {
    return { verdict: 'incorrect' };
  }
  if (!equals(value, solution.value)) {
    return incorrect(solution.mistakes, (mistake) => equals(mistake.value, value));
  }
  const n = Number(answer.n ?? '0');
  const d = Number(answer.d ?? '1');
  if (solution.form === 'simplest' && gcd(n, d) !== 1) {
    return { verdict: 'almost', ...common('not-simplified') };
  }
  if (solution.form === 'mixed' && n >= d) {
    return { verdict: 'almost', ...common('not-mixed') };
  }
  return CORRECT;
};

const same = (a: readonly Rational[], b: readonly Rational[]): boolean =>
  a.length === b.length && a.every((value, index) => equals(value, b[index] as Rational));

const gradeNumbers = (solution: SolutionOf<'numbers'>, answer: AnswerOf<'numbers'>): Grade => {
  const values = answer.texts.map(numberOf);
  const { rule } = solution;
  if (rule.type === 'exactly') {
    if (same(values, rule.values)) {
      return CORRECT;
    }
    const known = incorrect(solution.mistakes, (mistake) => same(mistake.values, values));
    const some = values.some((value, index) => equals(value, rule.values[index] as Rational));
    return known.mistake || !some ? known : { ...known, ...common('partly-right') };
  }
  const [a, b] = values;
  const isWhole = ({ n, d }: Rational): boolean => d === 1 && n > 0;
  if (!a || !b || !isWhole(a) || !isWhole(b)) {
    return { verdict: 'incorrect' };
  }
  const found = rule.type === 'pair-with-lcm' ? lcm(a.n, b.n) : gcd(a.n, b.n);
  if (found !== rule.value) {
    return incorrect(solution.mistakes, (mistake) => same(mistake.values, values));
  }
  return a.n === b.n || a.n === rule.value || b.n === rule.value
    ? { verdict: 'incorrect', ...common('not-a-pair') }
    : CORRECT;
};

const gradePlace = (solution: SolutionOf<'place'>, answer: AnswerOf<'place'>): Grade => {
  const isSame = (items: readonly number[]): boolean =>
    items.every((item, slot) => answer.items[slot] === item);
  return isSame(solution.items)
    ? CORRECT
    : incorrect(solution.mistakes, (mistake) => isSame(mistake.items));
};

/** Whether an answer already checked with `answerSchema` is one this response can take. */
export const fits = (response: Response, answer: Answer): boolean => {
  if (response.kind === 'fraction' && answer.kind === 'fraction') {
    const { whole, n, d } = answer;
    return (
      (whole ?? n) !== undefined &&
      (whole === undefined || response.mixed) &&
      // A whole number goes by itself, in either box.
      (d === undefined ? whole === undefined || n === undefined : n !== undefined)
    );
  }
  if (response.kind === 'numbers' && answer.kind === 'numbers') {
    return answer.texts.length === response.fields.length;
  }
  if (response.kind === 'choice' && answer.kind === 'choice') {
    return answer.option < response.options.length;
  }
  if (response.kind === 'place' && answer.kind === 'place') {
    return (
      answer.items.length === response.slots.length &&
      new Set(answer.items).size === answer.items.length &&
      answer.items.every((item) => item < response.items.length)
    );
  }
  return response.kind === 'number' && answer.kind === 'number';
};

/** Grades an answer that `fits` its question. Throws if it isn't of the solution's kind. */
export const grade = (solution: Solution, answer: Answer): Grade => {
  if (solution.kind === 'number' && answer.kind === 'number') {
    const value = numberOf(answer.text);
    return equals(value, solution.value)
      ? CORRECT
      : incorrect(solution.mistakes, (mistake) => equals(mistake.value, value));
  }
  if (solution.kind === 'fraction' && answer.kind === 'fraction') {
    return gradeFraction(solution, answer);
  }
  if (solution.kind === 'numbers' && answer.kind === 'numbers') {
    return gradeNumbers(solution, answer);
  }
  if (solution.kind === 'choice' && answer.kind === 'choice') {
    return answer.option === solution.option
      ? CORRECT
      : incorrect(solution.mistakes, ({ option }) => option === answer.option);
  }
  if (solution.kind === 'place' && answer.kind === 'place') {
    return gradePlace(solution, answer);
  }
  throw new TypeError(`A ${answer.kind} can't answer a question that asks for a ${solution.kind}`);
};

const written = (value: string): Part => ({ type: 'text', text: value });

const joined = (pieces: readonly (readonly Part[])[], separator: string): Part[] =>
  pieces.flatMap((piece, index) => (index === 0 ? piece : [written(separator), ...piece]));

const withUnit = (value: string, unit?: string): Part[] => [
  written(unit === undefined ? value : `${value} ${unit}`),
];

const placed = (response: Extract<Response, { kind: 'place' }>, items: readonly number[]): Part[] =>
  joined(
    items.map((item, slot) => {
      const own = response.items[item] ?? [];
      return response.relation === 'order'
        ? own
        : [...(response.slots[slot] ?? []), written(' → '), ...own];
    }),
    ' · ',
  );

const named = (fields: readonly string[], values: readonly string[]): Part[] => [
  written(values.map((value, index) => `${fields[index] ?? ''}: ${value}`).join(' · ')),
];

/** What a child answered, to show it. */
export const answerParts = (response: Response, answer: Answer): Part[] => {
  switch (answer.kind) {
    case 'number':
      return withUnit(answer.text, response.kind === 'number' ? response.unit : undefined);
    case 'fraction': {
      const { whole, n, d } = answer;
      if (n === undefined || d === undefined) {
        return [written(whole ?? n ?? '')];
      }
      return parts(
        `${Number(whole ?? '0') > 0 ? `${Number(whole)}_` : ''}${Number(n)}/${Number(d)}`,
      );
    }
    case 'numbers':
      return named(response.kind === 'numbers' ? response.fields : [], answer.texts);
    case 'choice':
      return response.kind === 'choice' ? [...(response.options[answer.option] ?? [])] : [];
    case 'place':
      return response.kind === 'place' ? placed(response, answer.items) : [];
  }
};

/** A solution as the app gets it: without the mistakes it knows. */
export type SolutionShown = {
  [Kind in Solution['kind']]: Omit<SolutionOf<Kind>, 'mistakes'>;
}[Solution['kind']];

/** An answer that's right, as a child would type it. */
export const rightAnswer = (solution: SolutionShown): Answer => {
  switch (solution.kind) {
    case 'number':
      return { kind: 'number', text: formatNumber(solution.value) };
    case 'fraction': {
      const { n, d } = solution.value;
      if (d === 1) {
        return { kind: 'fraction', n: String(n) };
      }
      return solution.form === 'mixed'
        ? { kind: 'fraction', whole: String(Math.floor(n / d)), n: String(n % d), d: String(d) }
        : { kind: 'fraction', n: String(n), d: String(d) };
    }
    case 'numbers': {
      const { rule } = solution;
      const values = rule.type === 'exactly' ? rule.values : rule.example.map((n) => rational(n));
      return { kind: 'numbers', texts: values.map(formatNumber) };
    }
    case 'choice':
      return { kind: 'choice', option: solution.option };
    case 'place':
      return { kind: 'place', items: [...solution.items] };
  }
};

/** The right answer, to show it. */
export const solutionParts = (response: Response, solution: SolutionShown): Part[] => {
  if (solution.kind === 'number' && response.kind === 'number' && response.unit === '€') {
    return withUnit(formatMoney(solution.value), response.unit);
  }
  if (solution.kind === 'numbers' && solution.rule.type !== 'exactly') {
    return [written(`por ejemplo, ${solution.rule.example.join(' y ')}`)];
  }
  return answerParts(response, rightAnswer(solution));
};

/** Whether it can be written with decimals that end. */
const isDecimal = (value: Rational): boolean => !formatNumber(value).includes('/');

/**
 * Keeps the mistakes that someone could write in the box there is, and that can be told apart: none equal to the right
 * answer, and one per value.
 */
export const distinctMistakes = (
  correct: Rational,
  candidates: readonly NumberMistake[],
  box: 'number' | 'fraction' = 'number',
): NumberMistake[] =>
  candidates.filter(
    (candidate, index) =>
      candidate.value.n >= 0 &&
      (box === 'fraction' || isDecimal(candidate.value)) &&
      !equals(candidate.value, correct) &&
      candidates.findIndex((other) => equals(other.value, candidate.value)) === index,
  );

type NumbersMistake = SolutionOf<'numbers'>['mistakes'][number];

/** The same, for answers of several numbers. */
export const distinctSets = (
  correct: readonly Rational[],
  candidates: readonly NumbersMistake[],
): NumbersMistake[] =>
  candidates.filter(
    (candidate, index) =>
      !same(candidate.values, correct) &&
      candidates.findIndex((other) => same(other.values, candidate.values)) === index,
  );
