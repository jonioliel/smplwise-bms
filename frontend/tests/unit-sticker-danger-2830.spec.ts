import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { asksDanger, cardOf, dangerSent, edited, EMPTY, needsCheck, picked, received, type Card } from '../src/public-ticket/report/report-model';
import { byDanger, dangerAnswer, dangerCounts } from '../src/tickets/sticker-words';

// STICKER-DANGER-ASK-2830: "is a person in danger now?" after a serious problem (docs/changes/STICKER-DANGER-SCREENS-2830.md).

const CARD = { organization: 'O', logo: null, theme: 'light', name: 'N', place: 'P', kind: 'elevator', problems: ['no_come', 'between', 'other'], emergency_phone: '' };
const card = (ask: unknown) => cardOf({ ...CARD, ask_danger: ask }) as Card;
const NONE = new Set<string>();

test('the server names the problems: an older one asks nothing, a problem the card does not offer is dropped', () => {
  expect((cardOf(CARD) as Card).askDanger).toEqual([]);
  expect(card([]).askDanger).toEqual([]);
  expect(card(['between', 'sparks', 'boom', 5]).askDanger).toEqual(['between']);
  expect(card('between').askDanger).toEqual([]);
  expect(asksDanger(card(['between']), { problem: 'between' })).toBe(true);
  expect(asksDanger(card(['between']), { problem: 'no_come' })).toBe(false);
  expect(asksDanger(card(['between']), { problem: '' })).toBe(false);
  expect(asksDanger(null, { problem: 'between' })).toBe(false);
});

test('the field travels only with an answer to a question that was asked; empty is never sent', () => {
  const c = card(['between']);
  expect(dangerSent(c, { problem: 'between', danger: 'yes' })).toBe('yes');
  expect(dangerSent(c, { problem: 'between', danger: 'no' })).toBe('no');
  expect(dangerSent(c, { problem: 'between', danger: '' })).toBeNull();
  expect(dangerSent(c, { problem: 'no_come', danger: 'yes' })).toBeNull();
});

test('a person in danger is not stopped by "already reported"; everybody else still is', () => {
  expect(needsCheck('between', NONE, 'yes')).toBe(false);
  expect(needsCheck('between', NONE, 'no')).toBe(true);
  expect(needsCheck('between', NONE)).toBe(true);
});

test('the answer belongs to its problem, and another answer is another report', () => {
  const d = { ...EMPTY, problem: 'between' as const, danger: 'yes' as const, details: 'x', crid: 'id-1' };
  expect(picked(d, 'between', NONE)).toBe(d); // the same press again keeps the answer and the id
  expect(picked(d, 'no_come', NONE)).toMatchObject({ problem: 'no_come', danger: '', details: 'x', crid: null });
  expect(picked(d, 'no_come', new Set(['no_come'])).mode).toBe('separate');
  expect(edited(d, { danger: 'no' }).crid).toBeNull();
  expect(received(d).draft.danger).toBe('');
});

test('the queue: a "yes" is read first like words of danger; not asked and an older server say nothing', () => {
  expect(byDanger([{ id: 1 }, { id: 2, in_danger: 'no' as const }, { id: 3, in_danger: 'yes' as const }, { id: 4, danger: true }]).map((r) => r.id)).toEqual([3, 4, 1, 2]);
  expect([null, undefined].map(dangerAnswer)).toEqual(['', '']);
  expect(new Set((['yes', 'no', 'unanswered'] as const).map(dangerAnswer)).size).toBe(3);
  expect(dangerCounts({ yes: 1, no: 0, unanswered: 2 })).toBe('כן: 1 · לא: 0 · לא ענו: 2');
  expect(dangerCounts({ yes: 1, no: 0, unanswered: 0 })).toBe(''); // one report: said once, in words
  expect(dangerCounts(null)).toBe('');
});

test('the page never decides which problem is serious', () => {
  const src = readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/public-ticket/report/report-page.ts'), 'utf8');
  expect(src).not.toMatch(/'between'|'sparks'/);
});
