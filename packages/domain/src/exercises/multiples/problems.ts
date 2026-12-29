import { z } from 'zod';

import { line } from '../../content.js';
import { defineExercise } from '../../exercise.js';
import { distinctMistakes } from '../../grading.js';
import { gcd, lcm, rational } from '../../numbers.js';
import { list, once, range } from '../written.js';
import { explainFactors, lcmOf } from './factors.js';

/** A situation told with two numbers, asking for their LCM or their GCD. */
interface Story {
  readonly ask: 'lcm' | 'gcd';
  /** The numbers it makes sense with, and the step between them. */
  readonly numbers: { readonly from: number; readonly to: number; readonly step: number };
  /** What the answer can be, so that it makes sense too. */
  readonly answer: { readonly from: number; readonly to: number };
  readonly tell: (a: number, b: number) => string;
  readonly unit?: string;
}

const STORIES: Readonly<Record<string, Story>> = {
  buses: {
    ask: 'lcm',
    numbers: { from: 6, to: 30, step: 1 },
    answer: { from: 20, to: 120 },
    tell: (a, b) =>
      `De una parada sale un autobús rojo cada ${a} minutos y uno azul cada ${b} minutos. Acaban de salir los dos a la vez. ¿Cuántos minutos pasarán hasta que vuelvan a coincidir?`,
    unit: 'minutos',
  },
  plants: {
    ask: 'lcm',
    numbers: { from: 3, to: 15, step: 1 },
    answer: { from: 10, to: 60 },
    tell: (a, b) =>
      `Un cactus se riega cada ${b} días y un helecho cada ${a} días. Hoy se han regado los dos. ¿Dentro de cuántos días volverá a tocar regarlos el mismo día?`,
    unit: 'días',
  },
  lampposts: {
    ask: 'lcm',
    numbers: { from: 6, to: 40, step: 2 },
    answer: { from: 24, to: 200 },
    tell: (a, b) =>
      `En una avenida hay un árbol cada ${a} metros y una farola cada ${b} metros. Al principio hay un árbol y una farola juntos. ¿A cuántos metros volverán a estar juntos?`,
    unit: 'metros',
  },
  lights: {
    ask: 'lcm',
    numbers: { from: 4, to: 24, step: 1 },
    answer: { from: 20, to: 120 },
    tell: (a, b) =>
      `Una luz verde parpadea cada ${a} segundos y una amarilla cada ${b} segundos. Ahora se han encendido a la vez. ¿Cuántos segundos tardarán en volver a encenderse juntas?`,
    unit: 'segundos',
  },
  runners: {
    ask: 'lcm',
    numbers: { from: 40, to: 90, step: 5 },
    answer: { from: 100, to: 600 },
    tell: (a, b) =>
      `Dos ciclistas salen juntos y dan vueltas a una pista. Uno tarda ${a} segundos en cada vuelta y el otro ${b}. ¿Cuántos segundos pasarán hasta que crucen juntos la salida otra vez?`,
    unit: 'segundos',
  },
  envelopes: {
    ask: 'gcd',
    numbers: { from: 18, to: 96, step: 2 },
    answer: { from: 4, to: 24 },
    tell: (a, b) =>
      `Con ${a} cromos y ${b} pegatinas se quieren preparar sobres iguales, el mayor número posible y sin que sobre nada. ¿Cuántos sobres salen?`,
    unit: 'sobres',
  },
  ropes: {
    ask: 'gcd',
    numbers: { from: 40, to: 240, step: 4 },
    answer: { from: 8, to: 48 },
    tell: (a, b) =>
      `Una cuerda mide ${a} cm y otra ${b} cm. Se cortan las dos en trozos iguales, lo más largos posible, sin que sobre cuerda. ¿Cuántos centímetros mide cada trozo?`,
    unit: 'cm',
  },
  tiles: {
    ask: 'gcd',
    numbers: { from: 200, to: 600, step: 20 },
    answer: { from: 20, to: 120 },
    tell: (a, b) =>
      `Un suelo mide ${b} cm de largo y ${a} cm de ancho. Se cubre con baldosas cuadradas iguales, lo más grandes posible y sin cortar ninguna. ¿Cuántos centímetros mide el lado de cada baldosa?`,
    unit: 'cm',
  },
  teams: {
    ask: 'gcd',
    numbers: { from: 16, to: 90, step: 2 },
    answer: { from: 4, to: 20 },
    tell: (a, b) =>
      `En un campamento hay ${a} niñas y ${b} niños. Se hacen equipos iguales, cada uno con las mismas niñas y los mismos niños, y tantos equipos como se pueda. ¿Cuántos equipos salen?`,
    unit: 'equipos',
  },
  fruit: {
    ask: 'gcd',
    numbers: { from: 24, to: 120, step: 3 },
    answer: { from: 6, to: 30 },
    tell: (a, b) =>
      `Una frutería tiene ${a} manzanas y ${b} peras. Quiere hacer cestas iguales con toda la fruta, y que sean las más posibles. ¿Cuántas cestas puede hacer?`,
    unit: 'cestas',
  },
};

const pickNumbers = once((name: string) => {
  const story = STORIES[name];
  if (!story) {
    return [];
  }
  const { from, to, step } = story.numbers;
  const numbers = range(from, to).filter((value) => (value - from) % step === 0);
  const work = story.ask === 'lcm' ? lcm : gcd;
  return numbers.flatMap((a) =>
    numbers
      .filter((b) => {
        const value = work(a, b);
        // None divides the other, or it would be answered without working anything out.
        return (
          b > a &&
          b % a !== 0 &&
          gcd(a, b) > 1 &&
          value >= story.answer.from &&
          value <= story.answer.to
        );
      })
      .map((b): readonly [number, number] => [a, b]),
  );
});

const WHY = {
  lcm: 'Se busca cuándo coinciden otra vez: un múltiplo de los dos números, y el más pequeño. Es el m.c.m.',
  gcd: 'Se busca repartir en partes iguales sin que sobre: un divisor de los dos números, y el mayor. Es el m.c.d.',
} as const;

const SWAPPED = {
  lcm: 'Has calculado el m.c.d. Aquí hay que buscar cuándo coinciden, que es un múltiplo.',
  gcd: 'Has calculado el m.c.m. Aquí hay que repartir en partes iguales, que es un divisor.',
} as const;

const askParams = z.object({ ask: z.enum(['lcm', 'gcd', 'either']) });

/** The stories that ask for something. */
const about = ({ ask }: z.infer<typeof askParams>): [string, Story][] =>
  Object.entries(STORIES).filter(([, story]) => ask === 'either' || story.ask === ask);

/** A problem that needs the LCM or the GCD. */
export const lcmGcdProblem = defineExercise({
  id: 'multiples.problem',
  version: 1,
  params: askParams,
  generate: (params, rng) => {
    const [name, { ask, tell, unit }] = rng.pick(about(params));
    const [a, b] = pickNumbers(name, rng);
    const values = { lcm: rational(lcm(a, b)), gcd: rational(gcd(a, b)) };
    return {
      key: `${name} ${a} ${b}`,
      prompt: [line(tell(a, b))],
      response: { kind: 'number', decimals: false, ...(unit === undefined ? {} : { unit }) },
      solution: {
        kind: 'number',
        value: values[ask],
        mistakes: distinctMistakes(values[ask], [
          {
            id: 'swapped-lcm-gcd',
            hint: SWAPPED[ask],
            value: values[ask === 'lcm' ? 'gcd' : 'lcm'],
          },
        ]),
        explanation: [line(WHY[ask]), ...explainFactors([a, b], ask)],
      },
    };
  },
});

/** Which of the two a problem needs, without working it out. */
export const lcmOrGcdChoice = defineExercise({
  id: 'multiples.which-one',
  version: 1,
  params: z.object({}),
  generate: (_, rng) => {
    const [name, { ask, tell }] = rng.pick(about({ ask: 'either' }));
    const [a, b] = pickNumbers(name, rng);
    return {
      key: `${name} ${a} ${b}`,
      prompt: [line(tell(a, b)), line('¿Qué hay que calcular para resolverlo?')],
      response: {
        kind: 'choice',
        options: [[{ type: 'text', text: 'El m.c.m.' }], [{ type: 'text', text: 'El m.c.d.' }]],
      },
      solution: {
        kind: 'choice',
        option: ask === 'lcm' ? 0 : 1,
        mistakes: [
          {
            id: 'swapped-lcm-gcd',
            hint: 'Fíjate en lo que se busca.',
            option: ask === 'lcm' ? 1 : 0,
          },
        ],
        explanation: [line(WHY[ask])],
      },
    };
  },
});

/** Groups of two or three sizes; the LCM is what they'd need with nobody left over. */
const pickGroups = once(() =>
  range(3, 12)
    .flatMap((a) =>
      range(a + 1, 12).flatMap((b) => [[a, b], ...range(b + 1, 12).map((c) => [a, b, c])]),
    )
    .filter((sizes) => {
      const value = lcmOf(sizes);
      return (
        value >= 20 &&
        value <= 180 &&
        sizes.every((size) => sizes.every((other) => size === other || other % size !== 0)) &&
        value > Math.max(...sizes)
      );
    }),
);

const THINGS = [
  { them: 'alumnos de una excursión', verb: 'se agrupan', least: 'alumnos hay' },
  { them: 'libros de una biblioteca', verb: 'se colocan', least: 'libros hay' },
  { them: 'canicas de una bolsa', verb: 'se reparten', least: 'canicas hay' },
  { them: 'huevos de una granja', verb: 'se ponen', least: 'huevos hay' },
] as const;

/** The challenge: groups that always leave the same number over. */
export const alwaysLeftOver = defineExercise({
  id: 'multiples.always-left-over',
  version: 1,
  params: z.object({}),
  generate: (_, rng) => {
    const sizes = pickGroups(undefined, rng);
    // Fewer than the smallest group, or they'd make another one.
    const left = rng.int(1, Math.min(3, Math.min(...sizes) - 1));
    const { them, verb, least } = rng.pick(THINGS);
    const together = lcmOf(sizes);
    const value = rational(together + left);
    const over = left === 1 ? 'siempre sobra 1' : `siempre sobran ${left}`;
    const isFeminine = them.startsWith('canicas');
    return {
      key: `${sizes.join(' ')} + ${left}`,
      prompt: [
        line(
          `${isFeminine ? 'Las' : 'Los'} ${them} ${verb} de ${list(
            sizes.map((size) => `${size} en ${size}`),
          )
            .replace(/ y (?=\d+ en \d+$)/, ' o de ')
            .replaceAll(
              ', ',
              ', de ',
            )}, y ${over}. Son más de 12. ¿${isFeminine ? 'Cuántas' : 'Cuántos'} ${least} como mínimo?`,
        ),
      ],
      response: { kind: 'number', decimals: false },
      solution: {
        kind: 'number',
        value,
        mistakes: distinctMistakes(value, [
          {
            id: 'forgot-left-over',
            hint: 'Con esos no sobraría ninguno. Falta añadir lo que sobra.',
            value: rational(together),
          },
          {
            id: 'left-over-taken-away',
            hint: 'Lo que sobra se suma, no se quita.',
            value: rational(together - left),
          },
        ]),
        explanation: [
          line('Si no sobrara nada, sería un múltiplo de todos: el menor es su m.c.m.'),
          ...explainFactors(sizes, 'lcm'),
          line(
            `${over[0]?.toUpperCase() ?? ''}${over.slice(1)}: ${together} + ${left} = ${together + left}.`,
          ),
        ],
      },
    };
  },
});
