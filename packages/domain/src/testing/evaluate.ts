import { minus, over, parseNumber, plus, type Rational, rational, times } from '../numbers.js';

/** For the tests: works out what a text says, without the exercises' help. */

const SUPERSCRIPTS = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const TOKEN =
  /\s*(?:(\d+) (\d+)\/(\d+)|(\d+)\/(\d+)|(\d{1,3}(?:\u00A0\d{3})+|\d+(?:,\d+)?)([⁰¹²³⁴⁵⁶⁷⁸⁹]?)|([+−×:()]))/y;

type Token = Rational | string;

const tokens = (text: string): Token[] | undefined => {
  const found: Token[] = [];
  TOKEN.lastIndex = 0;
  while (text.slice(TOKEN.lastIndex).trim() !== '') {
    const match = TOKEN.exec(text);
    if (!match) {
      return undefined;
    }
    const [, whole, n, d, top, bottom, digits, power, sign] = match;
    if (sign !== undefined) {
      found.push(sign);
    } else if (digits === undefined) {
      const below = Number(d ?? bottom);
      found.push(rational(Number(whole ?? 0) * below + Number(n ?? top), below));
    } else {
      const value = parseNumber(digits.replaceAll('\u00A0', '')) ?? rational(0);
      const exponent = power ? SUPERSCRIPTS.indexOf(power) : 1;
      found.push(Array.from({ length: exponent }, () => value).reduce(times, rational(1)));
    }
  }
  return found;
};

/** What an expression comes to, with brackets and the order signs have; undefined when it isn't one. */
export const evaluate = (text: string): Rational | undefined => {
  const all = tokens(text);
  let at = 0;
  const take = (...signs: string[]): string | undefined => {
    const token = all?.[at];
    if (typeof token !== 'string' || !signs.includes(token)) {
      return undefined;
    }
    at += 1;
    return token;
  };
  const chain = (
    next: () => Rational | undefined,
    operations: Readonly<Record<string, (a: Rational, b: Rational) => Rational>>,
  ): Rational | undefined => {
    let value = next();
    for (
      let sign = take(...Object.keys(operations));
      sign !== undefined && value !== undefined;
      sign = take(...Object.keys(operations))
    ) {
      const other = next();
      value = other && operations[sign]?.(value, other);
    }
    return value;
  };
  const term = (): Rational | undefined => {
    const token = all?.[at];
    if (take('(')) {
      const inner = sum();
      return take(')') ? inner : undefined;
    }
    at += 1;
    return typeof token === 'object' ? token : undefined;
  };
  const product = (): Rational | undefined => chain(term, { '×': times, ':': over });
  const sum = (): Rational | undefined => chain(product, { '+': plus, '−': minus });
  const value = sum();
  return at === all?.length ? value : undefined;
};

// A colon with a space before it divides; one without it is the text's.
const EXPRESSION = '[\\d(](?:[\\d\\s,/+−×()⁰¹²³⁴⁵⁶⁷⁸⁹]|(?<=\\s):)*';
const EQUALITY = new RegExp(`${EXPRESSION}(?:[=<>] ?${EXPRESSION})+`, 'g');

/**
 * Every `a = b`, `a < b` and `a > b` a text states between numbers, each side worked out. Those with a side that goes
 * on (0,333…) are left out: they aren't equalities.
 */
export const statements = (
  text: string,
): { text: string; sign: string; left: Rational; right: Rational }[] =>
  [...text.matchAll(EQUALITY)].flatMap((match) => {
    const [found] = match;
    if (text[match.index + found.length] === '…') {
      return [];
    }
    const pieces = found.split(/([=<>])/).map((piece) => piece.trim().replace(/[,:]$/, ''));
    return pieces.flatMap((sign, index) => {
      const [left, right] = [pieces[index - 1], pieces[index + 1]].map((side) =>
        side === undefined ? undefined : evaluate(side.replace(/^[:,]\s*/, '')),
      );
      return index % 2 === 1 && left && right ? [{ text: found.trim(), sign, left, right }] : [];
    });
  });
