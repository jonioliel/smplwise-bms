import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASES, newTypeForm, typeForm, typeFormValid, typeInput, typeWord, unanswered, wordsOfKind } from '../src/tenants/unit-types-logic';
import { kindWord } from '../src/tenants/payments-words';
import { moveTargets, storedRows, wizardInput } from '../src/tenants/structure-logic';
import { allApartments, inLang, unitName, unitsWord, type NamedUnit } from '../src/i18n/unit-name';
import { tw, unitsW } from '../src/i18n/tenants-structure';
import type { TenantUnitType } from '../src/api/generated/wire-tenants-unit-types';
import type { TenantsEditorFloor } from '../src/api/tenants-structure';
import { BUILTIN, named, ownType } from './helpers/unit-types';

// UNIT-TYPES-2780 (docs/changes/UNIT-TYPES-2780.md): what a unit is called - the pure rules of the screens in Node, and the check that no
// screen writes a word of its own ("דירה", "Apartment") where the unit's own type belongs. The server's rules and its texts are
// smplwise_vms/backend/tests/test_unit_types_2780.py.
//   npx playwright test -c playwright.unit.config.ts tests/unit-unit-types-2780.spec.ts

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
const TYPES = [...BUILTIN, ownType('t_clinic', 'קליניקה', 'קליניקות', 'office', 'medical')] as unknown as TenantUnitType[];

test.describe('UNIT-TYPES-2780 the name of a unit', () => {
  test('a unit reads by its own type in the page\'s language; a missing translation shows the Hebrew', () => {
    const room = named<NamedUnit & { kind: string; type: string }>({ kind: 'apartment', type: 'room', label: '304' });
    expect(unitName(room, 'he')).toBe('חדר 304');
    expect(unitName(room, 'en')).toBe('Room 304');
    const clinic = named<NamedUnit & { kind: string; type: string }>({ kind: 'office', type: 't_clinic', label: '7' }, null, TYPES as never);
    expect(unitName(clinic, 'en')).toBe('קליניקה 7');
    // a unit that is gone has only its label
    expect(unitName({ unit_label: '12', unit_name: null }, 'he')).toBe('12');
    // a row copied without the name does not compile (tsconfig.tests.json checks this line): its screen would show the bare number
    // @ts-expect-error `unit_name` is missing from the row's type
    expect(unitName({ unit_label: '12' }, 'he')).toBe('12');
    expect(unitName(null)).toBe('');
    expect(inLang({ he: 'חדר', en: '', ar: 'غرفة', ru: 'Номер' }, 'en')).toBe('חדר');
  });

  test('several units are "apartments" only while every one of them is an apartment', () => {
    const flats = [{ type: 'apartment' }, { type: null }];
    expect(allApartments(flats)).toBe(true);
    expect(unitsWord(flats, 'residential')).toBe('דירות');
    expect(unitsWord([...flats, { type: 'room' }], 'residential')).toBe('יחידות');
    expect(unitsW(flats, 'residential', 'he')).toBe('דירות');
    expect(unitsW([{ type: 'parking' }], 'residential', 'he')).toBe('יחידות');
    expect(unitsW([{ type: 'parking' }], 'residential', 'en')).toBe('units');
  });
});

test.describe('UNIT-TYPES-2780 the words of a kind', () => {
  test('a kind is told by the types in use that behave like it, or by its own built-in type', () => {
    expect(wordsOfKind('apartment', 'many', TYPES, new Set(['apartment', 'room']))).toEqual({ text: 'דירות, חדרים', full: 'דירות, חדרים' });
    expect(wordsOfKind('office', 'many', TYPES, new Set(['t_clinic']))).toEqual({ text: 'קליניקות', full: 'קליניקות' });
    expect(wordsOfKind('shop', 'one', TYPES, new Set(['apartment']))).toEqual({ text: 'חנות', full: 'חנות' });
    // three and more: the first two and how many more, every name in `full`
    expect(wordsOfKind('apartment', 'one', TYPES, new Set(['apartment', 'unit', 'room']))).toEqual({ text: 'דירה, יחידה +1', full: 'דירה, יחידה, חדר' });
    expect(wordsOfKind('apartment', 'one', [], new Set())).toEqual({ text: '', full: '' });
  });

  test('a payment by kind reads this building\'s types', () => {
    const floors = named([{ units: [{ kind: 'office', type: 'floor', label: '5' }, { kind: 'vacant', type: 'office', label: '6' }] }]) as never;
    expect(kindWord('office', 'many', TYPES, { floors }).full).toBe('קומות');
    expect(typeWord(TYPES, 't_clinic', 'many')).toBe('קליניקות');
    expect(typeWord(TYPES, null)).toBe('');
  });
});

test.describe('UNIT-TYPES-2780 the form of a type', () => {
  test('a new type needs a name; the plural and every translation are optional', () => {
    const f = newTypeForm();
    expect(typeFormValid(f)).toBe(false);
    const named = { ...f, name: ' קליניקה ', base: 'office' as const, icon: 'medical' };
    expect(typeFormValid(named)).toBe(true);
    expect(typeInput(named)).toEqual({
      name: 'קליניקה', plural: '', base: 'office', icon: 'medical', names: { en: { one: '', many: '' }, ar: { one: '', many: '' }, ru: { one: '', many: '' } },
    });
    expect(typeFormValid({ ...named, names: { ...named.names, en: { one: '', many: 'Clinics' } } })).toBe(false);
    expect(newTypeForm('סטודיו').name).toBe('סטודיו');
  });

  test('a built-in type shows only what the administrator wrote, may be emptied, and never sends what it behaves like', () => {
    const shop = typeForm(TYPES.find((t) => t.key === 'shop')!);
    expect([shop.name, shop.plural, shop.builtin]).toEqual(['', '', true]);
    expect(typeFormValid(shop)).toBe(true);
    expect('base' in typeInput(shop)).toBe(false);
    expect(typeFormValid({ ...shop, plural: 'בוטיקים' })).toBe(false);
    const own = typeForm(TYPES.find((t) => t.key === 't_clinic')!);
    expect([own.name, own.plural, own.base]).toEqual(['קליניקה', 'קליניקות', 'office']);
  });

  test('a type behaves like one of the five kinds; "vacant" is a state and no kind to choose', () => {
    expect([...BASES]).toEqual(['apartment', 'shop', 'office', 'storage', 'parking']);
  });
});

test.describe('UNIT-TYPES-2780 the structure editor and the import', () => {
  const FLOORS = named([
    { id: 'f0', name: 'קרקע', level: 0, removable: false, units: [{ id: 'u1', floor_id: 'f0', label: '1', kind: 'shop', entrance: '', sort_order: 0, cards: 0, state: 'empty', revision: 1 }] },
    { id: 'f1', name: 'קומה 1', level: 1, removable: false, units: [{ id: 'u2', floor_id: 'f1', label: '1', kind: 'apartment', type: 'room', entrance: '', sort_order: 0, cards: 0, state: 'empty', revision: 1 }] },
  ]) as unknown as TenantsEditorFloor[];

  test('the picture and the list of a move carry each unit\'s name, so two units with one number are told apart', () => {
    const rows = storedRows(FLOORS);
    expect(rows.flatMap((f) => f.units.map((u) => [u.type, unitName(u, 'he')]))).toEqual([['room', 'חדר 1'], ['shop', 'חנות 1']]);
    expect(moveTargets(rows, 'u1').map((x) => x.unit)).toEqual(['חדר 1']);
  });

  test('the quick start leaves the type to the building\'s default', () => {
    const form = { perFloor: 2, topCount: null, ground: 'shops', numbering: 'run', addFloors: [] } as const;
    const body = wizardInput({ ...form, addFloors: [] }, FLOORS);
    expect('default_kind' in body || 'default_type' in body).toBe(false);
    expect(body.exceptions).toEqual([{ floor_id: 'f0', count: 2, type: 'shop' }]);
  });

  test('saving an import waits for an answer about every unknown word', () => {
    const p = { unknown_kinds: [{ word: 'קליניקה', rows: 2, type: null, suggestion: null }, { word: 'סטודיו', rows: 1, type: 'room', suggestion: null }, { word: 'xyz', rows: 1, type: null, suggestion: null }] };
    expect(unanswered(p, new Set())).toEqual(['קליניקה', 'xyz']);
    expect(unanswered(p, new Set(['xyz']))).toEqual(['קליניקה']);
    expect(unanswered(p, new Set(['xyz', 'קליניקה']))).toEqual([]);
    expect(unanswered(null, new Set())).toEqual([]);
  });

  test('no sentence of the editor bends to the unit\'s gender or writes a word before its name', () => {
    const vars = { unit: 'חדר 304', a: 'חדר 304', b: 'חנות 12א', to: 'משרד 9', n: 2 };
    expect(tw('mergeDone', 'residential', vars, 'he')).toBe('בוצע איחוד: חדר 304 אל חנות 12א; 2 כרטיסים עברו.');
    expect(tw('removeDone', 'residential', vars, 'he')).toBe('הוסרה יחידה: חדר 304.');
    expect(tw('movedDone', 'residential', vars, 'he')).toBe('2 כרטיסים הועברו אל משרד 9, והוסרה יחידה: חדר 304.');
    expect(tw('blocked', 'residential', vars, 'he')).toContain('אי אפשר להסיר את חדר 304: יש שם 2 כרטיסי דייר');
  });
});

// ---------------------------------------------------------------- no fixed word (reads the source)

/** A type's word in a text of the product: Hebrew with its prefix letters, English inside a sentence. */
const HEBREW = /(?<![א-ת])[והלבמשכ]{0,3}(?:דירה|דירות|דירת|דירתי|דירתך|חנות|חנויות|משרד|משרדים|מחסן|מחסנים|חניה|חניות)(?![א-ת])/;
const ENGLISH = /\b(?:apartments?|flats?|shops?|offices?|storage rooms?|storerooms?|parking spaces?)\b/i;
/** "{unit} {label}", "יחידה {unit}", "Unit ${label}": a word, any word, put before a unit's number instead of the unit's name. */
const BEFORE = /(?:\{unit\}|יחידה|Unit|unit)\s+\$?\{\s*(?:label|unit|unit_label|[a-z.]+\.(?:label|unit|unit_label))\b/;
/** A text that is about something else, or the one place a word stands in: the file, the text, why. */
const ALLOWED: readonly [string, string, string][] = [
  ['tenants/committee-items-words.ts', 'דלת, שער או חניה', 'a parking barrier the committee opens, not a unit'],
  ['i18n/lang/en/i18n/msg/tenants-committee.ts', 'דלת, שער או חניה', 'the same text'],
  ['resident/download-page.ts', 'Google Play', 'the shop of the telephone'],
  ['i18n/lang/en/i18n/msg/tenants-residents.ts', 'The billing office confirms', 'the people who keep the bills, not a unit'],
  ['i18n/tenants-screens.ts', 'נפתחים אחרי אישור המשרד', 'the same people, on the screen where a phone number is changed'],
  ['i18n/tenants-screens.ts', 'הם נפתחים כשהמשרד מאשר שזה אותו דייר', 'the same people'],
  ['i18n/lang/en/i18n/tenants-screens.ts', 'Open when the office confirms', 'the same people'],
  ['i18n/lang/en/i18n/tenants-screens.ts', 'they open when the office confirms it is the same resident', 'the same people'],
  ['i18n/tenants.ts', 'דירה', 'the vocabulary the server mirrors (services/tenants/vocabulary.py)'],
  ['i18n/tenants.ts', 'דירות', 'the word for several units that are all apartments'],
  ['i18n/tenants-structure.ts', 'דירות', 'the word for several units that are all apartments'],
  ['i18n/lang/en/i18n/tenants-screens.ts', 'Shop front', 'the name of an icon'],
];

const folder = (dir: string, name: RegExp) => readdirSync(path.join(SRC, dir)).filter((f) => name.test(f)).map((f) => `${dir}/${f}`);
const SCREENS = [
  ...folder('tenants', /\.ts$/), ...folder('resident', /\.ts$/), ...folder('i18n', /^tenants.*\.ts$/), ...folder('i18n/msg', /^tenants.*\.ts$/),
  ...folder('i18n/lang/en/i18n', /^tenants.*\.ts$/), ...folder('i18n/lang/en/i18n/msg', /^tenants.*\.ts$/),
  ...folder('customer-card', /^(?!.*(?:fixture|demo)).*\.ts$/), // CUSTOMERS-2790; the example building is not a screen
  'i18n/unit-name.ts', 'tickets/drawer-text.ts', 'i18n/lang/en/tickets/drawer-text.ts', 'tickets/overview-tab.ts',
];

/** The texts of a source file with their lines: comments out, then every string, template and piece of markup. */
function texts(source: string): [number, string][] {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, '')).replace(/(^|\s)\/\/.*$/gm, '$1');
  return code.split('\n').flatMap((line, i) => [...line.matchAll(/'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"|`((?:[^`\\]|\\.)*)`|>([^<>]+)</g)].map((m) => [i + 1, m[1] ?? m[2] ?? m[3] ?? m[4]] as [number, string]));
}
const fixed = (text: string): boolean => HEBREW.test(text) || (ENGLISH.test(text) && /\s/.test(text.trim())) || BEFORE.test(text);

test.describe('UNIT-TYPES-2780 no screen writes a fixed word for a unit', () => {
  test('every text about a unit takes its name from its own type', () => {
    const bad = SCREENS.flatMap((file) => texts(readFileSync(path.join(SRC, file), 'utf8'))
      .filter(([, t]) => fixed(t) && !ALLOWED.some(([f, part]) => f === file && t.includes(part)))
      .map(([line, t]) => `src/${file}:${line}: ${t.slice(0, 120)}`));
    expect(bad, 'a unit is named by unitName(row) (src/i18n/unit-name.ts), several units by unitsWord(...); a type\'s word by typeWord(...)').toEqual([]);
  });

  test('no screen asks the vocabulary for "a unit"', () => {
    const bad = SCREENS.filter((f) => !f.startsWith('i18n/')).filter((file) => /(?:tenantsWord|tenantsWordFor|sw)\(\s*'unit'/.test(readFileSync(path.join(SRC, file), 'utf8')) && file !== 'tenants/tenants-import.ts');
    expect(bad).toEqual([]);
  });

  test('the scan finds a word someone adds', () => {
    for (const t of ['דירה {n}', 'לדירה אחרת', 'החנות נסגרה', 'the apartment is empty', '{unit} {label}', 'יחידה ${u.label}', 'Unit ${row.unit_label}']) expect(fixed(t), t).toBe(true);
    for (const t of ['{unit}', 'יחידה חדשה', 'office', 'הודעה אל {unit}', 'חנייה', 'New unit', 'unit_label']) expect(fixed(t), t).toBe(false);
    expect(texts("const a = 'דירה'; // 'חנות'\n/* 'משרד' */ html`<b>מחסן</b>`").map(([, t]) => t)).toContain('דירה');
    expect(texts("// 'חנות'").length).toBe(0);
  });

  test('every exception is still there', () => {
    for (const [file, part] of ALLOWED) expect(texts(readFileSync(path.join(SRC, file), 'utf8')).some(([, t]) => t.includes(part)), `${file}: ${part}`).toBe(true);
  });
});
