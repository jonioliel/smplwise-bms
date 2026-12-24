import { test, expect } from '@playwright/test';
import {
  FLOORS_PER_PAGE, csvCell, defaultNumbering, errorRowsCsv, errorsFileName, floorsPage, importRows, moveTargets, nextLevel, numberingExample, pageOfFloor, planRows,
  planTags, storedRows, wizardInput, type WizardForm,
} from '../src/tenants/structure-logic';
import { STRUCTURE_TEXT_KEYS, sw, tw } from '../src/i18n/tenants-structure';
import { en } from '../src/i18n/lang/en/i18n/tenants-structure';
import type { TenantsEditorFloor, TenantsImportRow, TenantsStructurePlan } from '../src/api/tenants-structure';
import { nameOf } from './helpers/unit-types';

// TENANTS-STRUCT-2690 (docs/changes/TENANTS-STRUCT-2690.md): the structure editor's pure logic in Node - the quick start's request,
// the picture's rows (stored and planned), the floors' paging, the plan's tags, the moves, the file of rows with errors, and the words
// in both site kinds. The server's rules are tests/test_tenants_structure_2690.py and tests/test_tenants_import_2690.py.

const unit = (id: string, label: string, cards = 0, kind: 'apartment' | 'shop' | 'vacant' = 'apartment') =>
  ({ id, floor_id: 'f', label, kind, type: kind === 'vacant' ? null : kind, unit_name: nameOf(kind === 'vacant' ? null : kind, label), entrance: '', sort_order: 0, cards, state: cards ? 'occupied' : 'empty', revision: 1 }) as const;
const FLOORS: TenantsEditorFloor[] = [
  { id: 'f0', name: 'קרקע', level: 0, cards: 0, removable: false, units: [unit('u1', '1')] },
  { id: 'f2', name: 'קומה 2', level: 2, cards: 3, removable: false, units: [unit('u2', '2', 3), unit('u3', '3')] },
  { id: 'f1', name: 'קומה 1', level: 1, cards: 0, removable: true, units: [] },
];
const FORM: WizardForm = { perFloor: 4, topCount: null, ground: 'same', numbering: 'run', addFloors: [] };

test('the picture draws floors from the top, the stored units in their order', () => {
  const rows = storedRows(FLOORS);
  expect(rows.map((r) => r.level)).toEqual([2, 1, 0]);
  expect(rows[0].units.map((u) => [u.label, u.cards, u.mark])).toEqual([['2', 3, ''], ['3', 0, '']]);
});

test('a dry run leaves removed units out and marks new, renamed, changed and kept-with-cards units', () => {
  const plan = { floors: [
    { floor_id: null, level: 3, name: 'קומה 3', new: true, units: [{ id: null, label: '5', kind: 'apartment', cards: 0, action: 'create', from_label: null, from_kind: null }] },
    { floor_id: 'f2', level: 2, name: 'קומה 2', new: false, units: [
      { id: 'u2', label: '21', kind: 'apartment', cards: 3, action: 'change', from_label: '2', from_kind: 'apartment' },
      { id: 'u3', label: '3', kind: 'shop', cards: 0, action: 'change', from_label: '3', from_kind: 'apartment' },
      { id: 'u4', label: '4', kind: 'apartment', cards: 0, action: 'remove', from_label: '4', from_kind: 'apartment' },
      { id: 'u5', label: '6', kind: 'apartment', cards: 2, action: 'blocked', from_label: '6', from_kind: 'apartment' },
    ] },
  ] } as unknown as TenantsStructurePlan;
  const rows = planRows(plan);
  expect(rows.map((r) => [r.level, r.fresh])).toEqual([[3, true], [2, false]]);
  expect(rows[1].units.map((u) => [u.label, u.mark])).toEqual([['21', 'renamed'], ['3', 'changed'], ['6', 'blocked']]);
  expect(rows[0].units[0].mark).toBe('new');
});

test('a tall building pages its floors and the page follows the chosen floor', () => {
  const rows = Array.from({ length: 25 }, (_, i) => ({ key: `f${i}` }));
  expect(floorsPage(rows, 0).rows).toHaveLength(FLOORS_PER_PAGE);
  expect(floorsPage(rows, 9)).toMatchObject({ page: 2, pages: 3 });
  expect(floorsPage(rows, 2).rows).toHaveLength(5);
  expect(pageOfFloor(rows, 'f12')).toBe(1);
  expect(pageOfFloor(rows, 'missing')).toBe(0);
  expect(floorsPage([], 0)).toMatchObject({ page: 0, pages: 1 });
});

test('the quick start asks for the default, the top floor and the ground floor, and names new floors by level', () => {
  expect(wizardInput(FORM, FLOORS)).toEqual({ per_floor: 4, numbering: 'run', start: 1, add_floors: [], exceptions: [] });
  const withTop = wizardInput({ ...FORM, topCount: 2, ground: 'shops', addFloors: [{ level: 3, name: 'קומה 3' }] }, FLOORS);
  expect(withTop.add_floors).toEqual([{ level: 3, name: 'קומה 3' }]);
  // the ground floor (level 0) becomes shops; the top floor is the new floor 3 (named by level, it is not in the tree yet)
  expect(withTop.exceptions).toEqual([{ floor_id: 'f0', count: 4, type: 'shop' }, { level: 3, count: 2 }]);
  expect(wizardInput({ ...FORM, ground: 'none' }, FLOORS).exceptions).toEqual([{ floor_id: 'f0', count: 0 }]);
  // a top count equal to the default is no exception; a building without a level-0 floor ignores the ground choice
  expect(wizardInput({ ...FORM, topCount: 4, ground: 'shops' }, FLOORS.filter((f) => f.level)).exceptions).toEqual([]);
});

test('the numbering example and the next floor level', () => {
  expect(numberingExample('floor', 5, 4, 16)).toBe('51, 52, 53');
  expect(numberingExample('run', 5, 4, 16)).toBe('17, 18, 19');
  expect(numberingExample('run', 5, 1, 0)).toBe('1');
  expect(numberingExample('keep', 5, 4, 0)).toBe('');
  expect(nextLevel([0, 1, 2])).toBe(3);
  expect(nextLevel([])).toBe(1);
});

test('the plan tags say only what happens; a kind change is not counted twice with a rename', () => {
  expect(planTags({ floors_added: 1, created: 8, changed: 3, renamed: 2, removed: 0, blocked: 1, units_after: 20 }).map((t) => [t.key, t.n]))
    .toEqual([['plan.floors', 1], ['plan.created', 8], ['plan.renamed', 2], ['plan.changed', 1], ['plan.blocked', 1]]);
  expect(planTags({ floors_added: 0, created: 0, changed: 0, renamed: 0, removed: 0, blocked: 0, units_after: 3 })).toEqual([]);
});

test('an import preview adds its new floors and units to the picture, marked new, and removes nothing', () => {
  const rows = importRows(FLOORS, { floors_new: [{ level: 4, name: 'קומה 4' }], units_new: [
    { level: 4, label: '41', kind: 'apartment', type: 'apartment', unit_name: nameOf('apartment', '41') }, { level: 2, label: '2א', kind: 'shop', type: 'shop', unit_name: nameOf('shop', '2א') }] });
  expect(rows.map((r) => [r.level, r.fresh])).toEqual([[4, true], [2, false], [1, false], [0, false]]);
  expect(rows[0].units.map((u) => [u.label, u.mark])).toEqual([['41', 'new']]);
  expect(rows[1].units.map((u) => [u.label, u.mark])).toEqual([['2', ''], ['3', ''], ['2א', 'new']]);
});

test('cards move to any other unit of the building, never to the unit itself', () => {
  const t = moveTargets(storedRows(FLOORS), 'u2');
  expect(t.map((x) => x.id)).toEqual(['u3', 'u1']);
  expect(t[0].floor).toBe('קומה 2');
  // a vacant unit takes no card (review 2026-12-15): it is never offered as the place the cards move to
  const withVacant = storedRows([...FLOORS.slice(0, 2), { id: 'f1', name: 'קומה 1', level: 1, cards: 0, removable: false, units: [unit('u9', '9', 0, 'vacant')] }]);
  expect(moveTargets(withVacant, 'u2').map((x) => x.id)).toEqual(['u3', 'u1']);
});

test('the quick start keeps the labels of a numbered building and the removable mark reaches the picture', () => {
  expect(defaultNumbering(FLOORS)).toBe('keep');
  expect(defaultNumbering([{ units: [] }, { units: [] }])).toBe('run');
  expect(defaultNumbering([])).toBe('run');
  expect(storedRows(FLOORS).map((f) => [f.level, f.removable])).toEqual([[2, false], [1, true], [0, false]]);
});

test('the file of rows with errors: Excel reads the Hebrew, no formula runs, only rows with errors, no phone column', () => {
  const rows = [
    { row: 2, floor: '2', unit: '5', name: 'דנה', phone_masked: '••••••67', role: 'owner', action: 'create', creates: ['card'], errors: [], warnings: [] },
    { row: 3, floor: 'abc', unit: '7', name: '=HYPERLINK("x")', phone_masked: null, role: null, action: 'error', creates: [], errors: ['floor_invalid'], warnings: [] },
    { row: 4, floor: '2', unit: '8, 9', name: 'רון "הגדול"', phone_masked: null, role: null, action: 'error', creates: [], errors: ['role_invalid', 'x'], warnings: [] },
  ] as TenantsImportRow[];
  const out = errorRowsCsv(rows, ['שורה', 'קומה', 'דירה', 'שם', 'שגיאה'], (c) => `E:${c}`);
  expect(out.startsWith('﻿')).toBe(true);
  const lines = out.slice(1).trim().split('\r\n');
  expect(lines).toHaveLength(3);
  expect(lines[1]).toBe(`3,abc,7,"'=HYPERLINK(""x"")",E:floor_invalid`);
  expect(lines[2]).toBe('4,2,"8, 9","רון ""הגדול""",E:role_invalid; E:x');
  expect(out).not.toContain('67');
  expect(csvCell('-cmd')).toBe("'-cmd");
  expect(errorsFileName('שגיאות-ייבוא', 'מבנה א/ראשי')).toBe('שגיאות-ייבוא-מבנה-א-ראשי.csv');
});

test('the words follow the site kind, and every Hebrew text has an English one', () => {
  expect(sw('units', 'residential', 'he')).toBe('דירות');
  expect(sw('units', 'commercial', 'he')).toBe('יחידות');
  expect(sw('cards', 'mixed', 'he')).toBe('כרטיסי דייר');
  expect(tw('perFloor', 'commercial', undefined, 'he')).toBe('יחידות בקומה');
  expect(tw('blocked', 'residential', { unit: 'דירה 23', n: 2 }, 'he')).toContain('יש שם 2 כרטיסי דייר');
  const missing = STRUCTURE_TEXT_KEYS.filter((k) => !(k in en));
  expect(missing).toEqual([]);
  expect(Object.keys(en).filter((k) => !(STRUCTURE_TEXT_KEYS as string[]).includes(k))).toEqual([]);
});
