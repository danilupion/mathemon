import type { Topic } from '../skills.js';

import { addition } from '../exercises/arithmetic/addition.js';
import { division } from '../exercises/arithmetic/division.js';
import { multiplication, timesTable } from '../exercises/arithmetic/multiplication.js';
import { divisionWithRemainder } from '../exercises/arithmetic/remainder.js';
import { subtraction } from '../exercises/arithmetic/subtraction.js';

/** The tables with a level of their own in `times-tables`, in the order of its levels. */
export const TIMES_TABLES: readonly number[] = [2, 10, 5, 3, 4, 6, 7, 8, 9];

/** The four operations with whole numbers, and the times tables: what the first Mathemon had, and remainders. */
export const operations: Topic = {
  id: 'operations',
  name: 'Operaciones',
  // Pikachu, whom everybody knows.
  mascot: 25,
  skills: [
    {
      id: 'addition',
      name: 'Sumas',
      requires: [],
      pokemon: ['grass', 'bug'],
      // As in the first Mathemon.
      mascot: 1,
      seconds: [15, 60],
      levels: [
        {
          name: 'De una cifra, hasta 9',
          year: 1,
          exercises: [addition({ digits: 1, carrying: false })],
        },
        {
          name: 'De una cifra, a partir de 10',
          year: 1,
          exercises: [addition({ digits: 1, carrying: true })],
        },
        {
          name: 'De dos cifras, sin llevar',
          year: 1,
          exercises: [addition({ digits: 2, carrying: false })],
        },
        {
          name: 'De dos cifras, llevando',
          year: 2,
          exercises: [addition({ digits: 2, carrying: true })],
        },
        {
          name: 'De tres cifras, sin llevar',
          year: 2,
          exercises: [addition({ digits: 3, carrying: false })],
        },
        {
          name: 'De tres cifras, llevando',
          year: 3,
          exercises: [addition({ digits: 3, carrying: true })],
        },
        {
          name: 'De cinco cifras, llevando',
          year: 4,
          exercises: [addition({ digits: 5, carrying: true })],
        },
      ],
    },
    {
      id: 'subtraction',
      name: 'Restas',
      requires: ['addition'],
      pokemon: ['water', 'ice'],
      // As in the first Mathemon.
      mascot: 7,
      seconds: [15, 75],
      levels: [
        {
          name: 'De una cifra',
          year: 1,
          exercises: [subtraction({ digits: 1, borrowing: false })],
        },
        {
          name: 'De dos cifras, sin llevar',
          year: 1,
          exercises: [subtraction({ digits: 2, borrowing: false })],
        },
        {
          name: 'De dos cifras, llevando',
          year: 2,
          exercises: [subtraction({ digits: 2, borrowing: true })],
        },
        {
          name: 'De tres cifras, sin llevar',
          year: 2,
          exercises: [subtraction({ digits: 3, borrowing: false })],
        },
        {
          name: 'De tres cifras, llevando',
          year: 3,
          exercises: [subtraction({ digits: 3, borrowing: true })],
        },
        {
          name: 'De cinco cifras, llevando',
          year: 4,
          exercises: [subtraction({ digits: 5, borrowing: true })],
        },
      ],
    },
    {
      id: 'times-tables',
      name: 'Tablas de multiplicar',
      requires: ['addition'],
      pokemon: ['ground', 'rock'],
      // Dugtrio: three at a time.
      mascot: 51,
      seconds: [15, 15],
      levels: [
        ...TIMES_TABLES.map((table) => ({
          name: `Tabla del ${table}`,
          year: 2,
          exercises: [timesTable({ tables: [table] })],
        })),
        {
          name: 'Todas las tablas',
          year: 2,
          exercises: [timesTable({ tables: [2, 3, 4, 5, 6, 7, 8, 9, 10] })],
        },
      ],
    },
    {
      id: 'multiplication',
      name: 'Multiplicaciones',
      requires: ['times-tables'],
      pokemon: ['fire', 'fighting'],
      // As in the first Mathemon.
      mascot: 4,
      seconds: [45, 150],
      levels: [
        {
          name: 'Dos cifras por una',
          year: 3,
          exercises: [multiplication({ digits: 2, by: 1 })],
        },
        {
          name: 'Tres cifras por una',
          year: 3,
          exercises: [multiplication({ digits: 3, by: 1 })],
        },
        {
          name: 'Dos cifras por dos',
          year: 4,
          exercises: [multiplication({ digits: 2, by: 2 })],
        },
        {
          name: 'Tres cifras por dos',
          year: 4,
          exercises: [multiplication({ digits: 3, by: 2 })],
        },
        {
          name: 'Tres cifras por tres',
          year: 5,
          exercises: [multiplication({ digits: 3, by: 3 })],
        },
      ],
    },
    {
      id: 'division',
      name: 'Divisiones',
      requires: ['times-tables', 'subtraction'],
      pokemon: ['electric', 'steel'],
      // As in the first Mathemon.
      mascot: 25,
      seconds: [20, 180],
      levels: [
        {
          name: 'Con las tablas',
          year: 3,
          exercises: [division({ divisor: 1, quotient: 1 })],
        },
        {
          name: 'Entre una cifra, resultado de dos',
          year: 4,
          exercises: [division({ divisor: 1, quotient: 2 })],
        },
        {
          name: 'Entre una cifra, resultado de tres',
          year: 4,
          exercises: [division({ divisor: 1, quotient: 3 })],
        },
        {
          name: 'Entre dos cifras, resultado de dos',
          year: 5,
          exercises: [division({ divisor: 2, quotient: 2 })],
        },
        {
          name: 'Entre dos cifras, resultado de tres',
          year: 6,
          exercises: [division({ divisor: 2, quotient: 3 })],
        },
      ],
    },
    {
      id: 'division-with-remainder',
      name: 'Divisiones con resto',
      requires: ['division'],
      pokemon: ['electric', 'normal'],
      // Pichu: the small one left over.
      mascot: 172,
      seconds: [30, 180],
      levels: [
        {
          name: 'Con las tablas',
          year: 4,
          exercises: [divisionWithRemainder({ divisor: 1, quotient: 1 })],
        },
        {
          name: 'Entre una cifra',
          year: 4,
          exercises: [
            divisionWithRemainder({ divisor: 1, quotient: 2 }),
            divisionWithRemainder({ divisor: 1, quotient: 3 }),
          ],
        },
        {
          name: 'Entre dos cifras',
          year: 5,
          exercises: [divisionWithRemainder({ divisor: 2, quotient: 2 })],
        },
        {
          name: 'Entre dos cifras, cociente de tres',
          year: 6,
          exercises: [divisionWithRemainder({ divisor: 2, quotient: 3 })],
        },
      ],
    },
  ],
};
