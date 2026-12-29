import type { Response } from '@mathemon/domain/grading';

import { parts } from '@mathemon/domain/content';
import { describe, expect, it } from 'vitest';

import { emptyBox, emptyDraft, place, toAnswer } from './draft';

const write = (response: Response, ...texts: string[]) =>
  toAnswer(response, { ...emptyDraft(response), texts });

describe('an answer being written', () => {
  it('is a number once it can be read as one', () => {
    const response: Response = { kind: 'number', decimals: true };
    expect(emptyDraft(response).texts).toEqual(['']);
    expect(write(response, '')).toBeUndefined();
    expect(write(response, '3,')).toBeUndefined();
    expect(write(response, '3,5')).toEqual({ kind: 'number', text: '3,5' });
  });

  it('is a fraction with both its parts, and never over zero', () => {
    const response: Response = { kind: 'fraction', mixed: false };
    expect(write(response, '3', '')).toBeUndefined();
    expect(write(response, '3', '0')).toBeUndefined();
    expect(write(response, '3', '4')).toEqual({ kind: 'fraction', n: '3', d: '4' });
  });

  it('is a mixed number, whose whole part can be left out', () => {
    const response: Response = { kind: 'fraction', mixed: true };
    expect(write(response, '2', '3', '4')).toEqual({
      kind: 'fraction',
      whole: '2',
      n: '3',
      d: '4',
    });
    expect(write(response, '', '11', '4')).toEqual({ kind: 'fraction', n: '11', d: '4' });
    expect(emptyBox(response, { ...emptyDraft(response), texts: ['', '', '4'] })).toBe(1);
  });

  it('is several numbers, all of them there', () => {
    const response: Response = { kind: 'numbers', fields: ['a', 'b'], decimals: false };
    expect(write(response, '36', '')).toBeUndefined();
    expect(write(response, '36', '6')).toEqual({ kind: 'numbers', texts: ['36', '6'] });
  });

  it('is an option, or every slot with its item', () => {
    const choice: Response = { kind: 'choice', options: [parts('<'), parts('>')] };
    expect(toAnswer(choice, emptyDraft(choice))).toBeUndefined();
    expect(toAnswer(choice, { ...emptyDraft(choice), option: 0 })).toEqual({
      kind: 'choice',
      option: 0,
    });
    const slots = [parts('1.º'), parts('2.º')];
    const order: Response = { kind: 'place', relation: 'order', slots, items: slots };
    expect(toAnswer(order, { ...emptyDraft(order), items: [1, null] })).toBeUndefined();
    expect(toAnswer(order, { ...emptyDraft(order), items: [1, 0] })).toEqual({
      kind: 'place',
      items: [1, 0],
    });
  });
});

it('places items, and takes them out again', () => {
  expect(place([null, null], 1, 0)).toEqual([1, null]);
  expect(place([1, null], 0, 0)).toEqual([0, null]);
  expect(place([1, 0], 1, 1)).toEqual([null, 0]);
});
