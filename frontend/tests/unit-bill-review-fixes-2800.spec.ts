import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { usageRule } from '../src/electricity/elec-format';

// BILL-REVIEW-FIXES-2800: the sentence under the readings of the bill on the screen is the one of its PDF, word for word - plain logic, no DOM.
const NOTES = readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../smplwise_vms/backend/smplwise/sysnote_text.py'), 'utf8');
/** The Hebrew of a note of the server: the strings of its first part, joined. */
const hebrew = (key: string): string => {
  const at = NOTES.indexOf(`"${key}": (`);
  expect(at, key).toBeGreaterThan(0);
  const said = /\(((?:\s*"[^"]*")+),/.exec(NOTES.slice(at))![1];
  return [...said.matchAll(/"([^"]*)"/g)].map((m) => m[1]).join('');
};

test('the consumption of a meter is the closing reading less the opening one', () => {
  for (const meters of [[], [{}], [{ removed: [] }, {}]]) expect(usageRule(meters)).toBe(hebrew('bill.pdf_readings'));
});

test('and less what was taken off it, when a false jump of one of the meters was', () => {
  expect(usageRule([{}, { removed: [{ at: '2026-09-10T06:00:00Z' }] }])).toBe(hebrew('bill.pdf_readings_removed'));
});
