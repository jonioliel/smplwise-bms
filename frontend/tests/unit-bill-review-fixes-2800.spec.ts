import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// BILL-REVIEW-FIXES-2800: the sentence under the readings of the bill on the screen is the one of its PDF, word for word - the texts
// only; when each is shown is in bill-jump-remove-2800.spec.ts.
const read = (file: string): string => readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), file), 'utf8');
const NOTES = read('../../smplwise_vms/backend/smplwise/sysnote_text.py');
const PAPER = read('../src/electricity/elec-bill-paper.ts');
/** The Hebrew of a note of the server: the strings of its first part, joined. */
const hebrew = (key: string): string => {
  const at = NOTES.indexOf(`"${key}": (`);
  expect(at, key).toBeGreaterThan(0);
  const said = /\(((?:\s*"[^"]*")+),/.exec(NOTES.slice(at))![1];
  return [...said.matchAll(/"([^"]*)"/g)].map((m) => m[1]).join('');
};

test('what the consumption of a meter is, also when something was taken off it', () => {
  const [usual, less] = [hebrew('bill.pdf_readings'), hebrew('bill.pdf_readings_removed')];
  const rule = usual.slice(0, -1);
  expect(usual.endsWith('.') && less.endsWith('.') && less.startsWith(rule)).toBe(true);
  expect(PAPER).toContain(`${rule}\${s.meters.some((m) => m.removed?.length) ? '${less.slice(rule.length, -1)}' : ''}.`);
});
