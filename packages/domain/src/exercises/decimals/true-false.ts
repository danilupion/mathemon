import { z } from 'zod';

import type { Rng } from '../../random.js';

import { line, type Part, sum } from '../../content.js';
import { defineExercise } from '../../exercise.js';
import { formatNumber, rational } from '../../numbers.js';

interface Statement {
  readonly text: string;
  readonly isTrue: boolean;
  /** Why it is, or why it isn't. */
  readonly why: string;
  /** The mistake of who believes it, when it's false. */
  readonly mistake: string;
}

const decimal = (n: number, d: number): string => formatNumber(rational(n, d));

const NICE = [
  [1, 2],
  [1, 4],
  [3, 4],
  [1, 5],
  [2, 5],
  [3, 5],
  [4, 5],
  [1, 8],
] as const;

/** The mistakes children make most with these numbers, each told sometimes right and sometimes wrong. */
const STATEMENTS: readonly ((rng: Rng, isTrue: boolean) => Statement)[] = [
  // 1/4 = 1,4
  (rng, isTrue) => {
    const [n, d] = rng.pick(NICE);
    const right = decimal(n, d);
    return {
      text: `${n}/${d} = ${isTrue ? right : `${n},${d}`}`,
      isTrue,
      why: `La raya de la fracción es una división: ${n} : ${d} = ${right}.`,
      mistake: 'joined-with-a-comma',
    };
  },
  // 0,15 > 0,2
  (rng, isTrue) => {
    const tenths = rng.int(2, 9);
    const hundredths = rng.int(11, tenths * 10 - 1);
    const [large, small] = [decimal(tenths, 10), `0,${hundredths}`];
    return {
      text: isTrue ? `${large} > ${small}` : `${small} > ${large}`,
      isTrue,
      why: `${large} es lo mismo que ${large}0, y ${tenths * 10} centésimas son más que ${hundredths}.`,
      mistake: 'longer-decimal-is-larger',
    };
  },
  // 0,50 = 0,5
  (rng, isTrue) => {
    const n = rng.int(1, 9);
    return {
      text: isTrue ? `0,${n}0 = 0,${n}` : `0,0${n} = 0,${n}`,
      isTrue,
      why: isTrue
        ? `Un cero al final de los decimales no cambia nada: ${n}0 centésimas son ${n} ${n === 1 ? 'décima' : 'décimas'}.`
        : `0,0${n} son centésimas y 0,${n} son décimas, que son diez veces más.`,
      mistake: 'ignored-the-zero',
    };
  },
  // 7/100 = 0,7
  (rng, isTrue) => {
    const n = rng.int(1, 9);
    return {
      text: `${n}/100 = ${isTrue ? `0,0${n}` : `0,${n}`}`,
      isTrue,
      why: `Entre 100 hay dos cifras decimales: ${n}/100 = 0,0${n}`,
      mistake: 'wrong-place',
    };
  },
  // 1/3 = 0,3
  (rng, isTrue) => {
    const [n, d, short, long] = rng.pick([
      [1, 3, '0,3', '0,333…'],
      [2, 3, '0,6', '0,666…'],
      [1, 9, '0,1', '0,111…'],
      [1, 6, '0,16', '0,1666…'],
    ] as const);
    return {
      text: isTrue ? `${n}/${d} > ${short}` : `${n}/${d} = ${short}`,
      isTrue,
      why: `${n} : ${d} = ${long} No se acaba nunca, así que ${short} se queda corto.`,
      mistake: 'cut-the-decimals',
    };
  },
  // 1/8 > 1/5
  (rng, isTrue) => {
    const small = rng.int(2, 8);
    const large = rng.int(small + 1, 12);
    return {
      text: isTrue ? `1/${small} > 1/${large}` : `1/${large} > 1/${small}`,
      isTrue,
      why: `Cuantas más partes se hacen, más pequeña es cada una: 1/${small} es mayor que 1/${large}`,
      mistake: 'larger-denominator-is-larger',
    };
  },
  // 3/5 = 6/8
  (rng, isTrue) => {
    const [n, d] = rng.pick(NICE);
    const by = rng.int(2, 5);
    return {
      text: `${n}/${d} = ${isTrue ? `${n * by}/${d * by}` : `${n + by}/${d + by}`}`,
      isTrue,
      why: isTrue
        ? `Los dos están multiplicados por ${by}, así que vale lo mismo.`
        : `Sumar ${by} a los dos cambia la fracción. Solo vale multiplicarlos o dividirlos por el mismo número.`,
      mistake: 'added-instead',
    };
  },
];

const OPTIONS: Part[][] = [
  [{ type: 'text', text: 'Verdadero' }],
  [{ type: 'text', text: 'Falso' }],
];

/** Whether something is true, among the mistakes children make most. */
export const trueOrFalse = defineExercise({
  id: 'decimals.true-false',
  version: 1,
  params: z.object({}),
  generate: (_, rng) => {
    const { text, isTrue, why, mistake } = rng.pick(STATEMENTS)(rng, rng.int(0, 1) === 0);
    return {
      key: text,
      prompt: [line('¿Es verdad?'), sum(text)],
      response: { kind: 'choice', options: OPTIONS },
      solution: {
        kind: 'choice',
        option: isTrue ? 0 : 1,
        mistakes: [
          isTrue
            ? { id: 'denied-a-truth', hint: 'Sí que es verdad.', option: 1 }
            : { id: mistake, hint: 'No es verdad, aunque lo parezca.', option: 0 },
        ],
        explanation: [line(why)],
      },
    };
  },
});
