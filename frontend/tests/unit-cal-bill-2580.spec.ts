import { test, expect } from '@playwright/test';
import { astToTokens, parseTokens, type Tok } from '../src/electricity/elec-formula';
import { openingSource, ratePct } from '../src/electricity/elec-format';

// CAL-BILL-2580 (fourth deep review of 2.57, CU4-17 and CU4-04): the formula keeps a typed multiplier exactly, the account wizard shows
// a VAT rate with its decimals, and a bill's opening whose raw readings were pruned has its own words. Pure logic, no DOM.
const m = (id: string): Tok => ({ t: 'm', id });
const op = (v: '+' | '-' | '*' | '/' | '(' | ')'): Tok => ({ t: 'op', v });
const num = (v: string, pct = false): Tok => ({ t: 'n', v, pct });

test.describe('CU4-17 formula multipliers are kept exactly', () => {
  test('a percent with many decimals is not rounded to 6 decimals', () => {
    const r = parseTokens([m('a'), op('*'), num('0.00125', true)]);
    expect(r.issues).toEqual([]);
    expect(r.ast).toEqual({ op: '*', args: [{ m: 'a' }, { n: '0.0000125' }] }); // 2.57: '0.000013'
    expect(parseTokens([num('0.0000125'), op('*'), m('a')]).ast).toEqual({ op: '*', args: [{ n: '0.0000125' }, { m: 'a' }] });
  });

  test('ordinary values stay as before', () => {
    expect(parseTokens([m('a'), op('+'), num('30', true), op('*'), m('b')]).ast).toEqual({ op: '+', args: [{ m: 'a' }, { op: '*', args: [{ n: '0.3' }, { m: 'b' }] }] });
    expect(parseTokens([m('a'), op('/'), num('50', true)]).ast).toEqual({ op: '/', args: [{ m: 'a' }, { n: '0.5' }] });
    expect(parseTokens([m('a'), op('*'), num('012.50')]).ast).toEqual({ op: '*', args: [{ m: 'a' }, { n: '12.5' }] });
    expect(parseTokens([m('a'), op('*'), num('100', true)]).ast).toEqual({ op: '*', args: [{ m: 'a' }, { n: '1' }] });
  });

  test('a stored fraction comes back as the exact percent', () => {
    const toks = astToTokens({ op: '*', args: [{ n: '0.0000125' }, { m: 'a' }] });
    expect(toks[0]).toEqual({ t: 'n', v: '0.00125', pct: true });
    expect(astToTokens({ op: '*', args: [{ n: '0.333333333' }, { m: 'a' }] })[0]).toEqual({ t: 'n', v: '33.3333333', pct: true }); // 2.57: '33.333333'
  });
});

test('CU4-17 the VAT rate keeps its decimals', () => {
  expect(ratePct('17.5')).toBe('17.5%'); // 2.57: "18%"
  expect(ratePct('18')).toBe('18%');
  expect(ratePct('17.25')).toBe('17.25%');
});

test('CU4-04 an opening whose raw readings were pruned has its own words', () => {
  expect(openingSource('pruned')).toBe('הקריאות של התקופה כבר לא נשמרות');
  expect(openingSource('first_reading')).toBe('הקריאה הראשונה שנקלטה');
});
