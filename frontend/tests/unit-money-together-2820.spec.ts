import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { money as cardMoney } from '../src/customer-card/words';
import { money as turnoverMoney } from '../src/customer-card/turnover-words';
import { ils, ilsOr } from '../src/electricity/elec-format';
import { fmtIls as meterIls } from '../src/electricity/format';
import { fmtIls as waterIls } from '../src/water/billing-format';

// METERS-WIDTH-2820: an amount and its shekel sign never stand on two lines - the space between them does not break.
const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');

test('every amount of the bills holds its sign', () => {
  for (const f of [cardMoney, turnoverMoney, ils, ilsOr, waterIls]) expect(f('1234567.89')).toBe('1,234,567.89\u00a0₪');
  expect(meterIls(1234567.89)).toBe('1,234,567.89\u00a0₪');
});

test('no screen of the meters, the bills and the customers writes an amount with a space that breaks', () => {
  const files = (d: string): string[] => readdirSync(d).flatMap((f) => {
    const p = path.join(d, f);
    return statSync(p).isDirectory() ? files(p) : p.endsWith('.ts') ? [p] : [];
  });
  const found = ['electricity', 'water', 'customer-card', 'meter-control', 'virtual-meters', 'screens/water', 'screens/electricity', 'resident'].flatMap((d) => files(path.join(SRC, d)))
    .flatMap((p) => readFileSync(p, 'utf8').split('\n').flatMap((line, i) => (/[})>'"`] ₪/.test(line) && !/^\s*(\/\/|\/?\*)/.test(line) ? [`${path.relative(SRC, p)}:${i + 1}`] : [])));
  expect(found).toEqual([]);
});
