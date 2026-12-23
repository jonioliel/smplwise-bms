import { test, expect } from '@playwright/test';
import {
  addsNumber, appState, createBody, dayText, instantDay, filterBody, filterCount, filtersActive, floorOfUnit, floorsTopDown, formOf, kpisOf, deviceKeys, instantTime, liveDevices, NO_FILTERS, NO_PAIRING, pageCountOf,
  patchBody, peopleOf, phoneCell, phoneChangeWarning, phoneLooksValid, phoneUsage, reachMap, refusalOf, statusOf, treePageOf, treePerPage, treeRows, validateForm,
  type CardForm, type TenantDevice, type TreeInput,
} from '../src/tenants/residents-logic';
import { deviceSource, setDeviceSource, type DeviceSource } from '../src/tenants/residents-api';
import type { TenantsStructure } from '../src/api/generated/wire-tenants';
import type { TenantsResidentsUnit } from '../src/api/generated/wire-tenants-residents';
import { nameOf } from './helpers/unit-types';

// TENANTS-RESIDENTS-2690: the pure rules of the residents screen (src/tenants/residents-logic.ts).
//   npx playwright test -c playwright.unit.config.ts tests/unit-tenants-residents-2690.spec.ts
// Invented sample data only.

const u = (id: string, floor: string, label: string, kind: 'apartment' | 'vacant' = 'apartment') =>
  ({ id, floor_id: floor, label, kind, entrance: '', sort_order: 0, cards: 0, state: 'empty' as const, revision: 1, type: 'apartment', unit_name: nameOf('apartment', label) });
const STRUCT: TenantsStructure = {
  building_id: 'b1', revision: 'r1',
  floors: [
    { id: 'f1', name: 'קומה 1', level: 1, units: [u('u1', 'f1', '1'), u('u2', 'f1', '2')] },
    { id: 'f3', name: 'קומה 3', level: 3, units: [u('u5', 'f3', '5'), u('u6', 'f3', '6', 'vacant')] },
    { id: 'f2', name: 'קומה 2', level: 2, units: [u('u3', 'f2', '3'), u('u4', 'f2', '4')] },
  ],
};
const REACH: TenantsResidentsUnit[] = [
  { id: 'u1', reach: 'app', cards: 2, phones: 2, former: 0 }, { id: 'u2', reach: 'none', cards: 1, phones: 0, former: 1 },
  { id: 'u3', reach: 'wa', cards: 1, phones: 1, former: 0 }, { id: 'u4', reach: 'empty', cards: 0, phones: 0, former: 0 },
  { id: 'u5', reach: 'empty', cards: 0, phones: 0, former: 0 }, { id: 'u6', reach: 'empty', cards: 0, phones: 0, former: 0 },
];
const tree = (over: Partial<TreeInput> = {}): TreeInput => ({
  buildingId: 'b1', buildingName: 'מגדל הים', structure: STRUCT, reach: reachMap(REACH), people: { floors: new Map([['f1', 3], ['f2', 1], ['f3', 0]]), building: 4 }, openFloor: 'f1', selectedUnit: 'u1', perPage: 0, page: 1,
  unitName: (x, n) => `דירה ${x.label} · ${n}`, floorName: (f) => f.name, ...over,
});

test('the tree: the building, the floors from the roof down, the open floor with its units and their channel dots', () => {
  const t = treeRows(tree());
  expect(t.rows.map((r) => r.id)).toEqual(['b:b1', 'f:f3', 'f:f2', 'f:f1', 'u:u1', 'u:u2']);
  expect(t.rows[0]).toMatchObject({ kind: 'all', name: 'מגדל הים', count: 4 });
  expect(t.rows.find((r) => r.id === 'f:f1')).toMatchObject({ kind: 'floor', open: true, count: 3 });
  expect(t.rows.find((r) => r.id === 'f:f3')).toMatchObject({ open: false, count: 0 });
  expect(t.rows.find((r) => r.id === 'u:u1')).toMatchObject({ kind: 'area', depth: 1, dot: 'live', name: 'דירה 1 · 2' });
  expect(t.rows.find((r) => r.id === 'u:u2')?.dot).toBe('off');
  expect(treeRows(tree({ openFloor: 'f2', selectedUnit: 'u3' })).rows.find((r) => r.id === 'u:u3')?.dot).toBe('ok');
  expect(treeRows(tree({ openFloor: 'f3' })).rows.find((r) => r.id === 'u:u6')?.dot).toBeNull();
  expect(t.pages).toBe(1);
});

test('a person who holds several units is one person on a floor and in the building, and is in each of his units', () => {
  const counts = { units: 6, cards: 3, app: 1, wa: 1, none: 1, link_sent: 0, former: 0 };
  // one of the two in u1 holds u2 and u3 too: the units of floor 1 add up to 3 and those of the building to 4
  const t = treeRows(tree({ people: peopleOf({ counts, floors: [{ id: 'f1', cards: 2 }, { id: 'f2', cards: 1 }, { id: 'f3', cards: 0 }] }) }));
  expect(t.rows.map((r) => [r.id, r.count])).toEqual([['b:b1', 3], ['f:f3', 0], ['f:f2', 1], ['f:f1', 2], ['u:u1', 2], ['u:u2', 1]]);
  expect(peopleOf(null)).toEqual({ floors: new Map(), building: 0 }); // nothing read yet
});

test('the tree pages: the building row on every page, the page that holds the selection, clamped page numbers', () => {
  const t1 = treeRows(tree({ perPage: 2, page: 1 }));
  expect(t1.pages).toBe(3);
  expect(t1.rows.map((r) => r.id)).toEqual(['b:b1', 'f:f3', 'f:f2']);
  expect(treeRows(tree({ perPage: 2, page: 2 })).rows.map((r) => r.id)).toEqual(['b:b1', 'f:f1', 'u:u1']);
  expect(treeRows(tree({ perPage: 2, page: 3 })).rows.map((r) => r.id)).toEqual(['b:b1', 'u:u2']);
  expect(treeRows(tree({ perPage: 2, page: 99 })).page).toBe(3);
  expect(treeRows(tree({ perPage: 2, page: -4 })).page).toBe(1);
  expect(treePageOf({ ...tree({ perPage: 2 }) })).toBe(2); // the selected unit u1 is the 4th row under the building
  expect(treePageOf({ ...tree({ perPage: 2, selectedUnit: 'u6' }) })).toBe(2); // a unit of a closed floor: its open floor's row (f1, 3rd)
  expect(treePageOf({ ...tree({ perPage: 2, openFloor: 'f3', selectedUnit: '' }) })).toBe(1);
  expect(treePageOf({ ...tree({ perPage: 0 }) })).toBe(1); // the long lists scroll: one page
  expect(treeRows(tree({ structure: null })).rows.map((r) => r.id)).toEqual(['b:b1']); // nothing defined yet
});

test('the tree page takes what its panel holds: measured rows, the building row and the pager counted, no pager when all fit', () => {
  // rows of 44 with a gap of 2 (a step of 46), 44 above the first row and under the last, a pager row of 38 with its gap
  const m = { room: 606, chrome: 44, step: 46, gap: 2, pager: 38 };
  expect(treePerPage(m, 11)).toBe(0); // 12 rows (the building and 11) take 44 + 12 * 46 - 2 = 594 <= 606: one page, no pager
  expect(treePerPage(m, 12)).toBe(10); // 13 rows do not fit: with the pager, 11 rows fit - the building row and 10
  expect(treePerPage(m, 40)).toBe(10);
  expect(treePerPage({ ...m, room: 330 }, 40)).toBe(4); // a lower panel takes fewer rows
  expect(treePerPage({ ...m, room: 100 }, 40)).toBe(1); // never less than one row under the building
  expect(treePerPage({ ...m, step: 0 }, 40)).toBe(0); // nothing measured: no paging decision (the caller keeps its default)
  // the pages that follow from it: 5 rows under the building at 2 a page are 3 pages, at 0 (all fit) one page
  expect(treeRows(tree({ perPage: treePerPage({ ...m, room: 230 }, 5), page: 1 })).pages).toBe(3);
  expect(treeRows(tree({ perPage: treePerPage(m, 5), page: 1 })).pages).toBe(1);
});

test('floors and units: top down, the floor of a unit', () => {
  expect(floorsTopDown(STRUCT).map((f) => f.level)).toEqual([3, 2, 1]);
  expect(floorOfUnit(STRUCT, 'u4')).toBe('f2');
  expect(floorOfUnit(STRUCT, 'nope')).toBe('');
  expect(floorsTopDown(null)).toEqual([]);
});

test('the counts: percent of the current residents, zero-safe', () => {
  expect(kpisOf({ units: 10, cards: 8, app: 3, wa: 2, none: 3, link_sent: 1, former: 2 })).toEqual({ units: 10, cards: 8, appPct: 38, waPct: 25, none: 3, former: 2 });
  expect(kpisOf({ units: 3, cards: 0, app: 0, wa: 0, none: 0, link_sent: 0, former: 0 })).toMatchObject({ appPct: 0, waPct: 0 });
  expect(kpisOf(null).cards).toBe(0);
});

test('the filters: active or not, their count, the query of one page', () => {
  expect(filtersActive(NO_FILTERS)).toBe(false);
  expect(filtersActive({ ...NO_FILTERS, q: '   ' })).toBe(false);
  expect(filtersActive({ ...NO_FILTERS, q: 'כהן' })).toBe(true);
  expect(filtersActive({ ...NO_FILTERS, status: 'former' })).toBe(true);
  expect(filterCount({ ...NO_FILTERS, q: 'x', role: 'owner', channel: 'wa', status: 'all' })).toBe(3);
  expect(filterBody(NO_FILTERS, 1, 8)).toEqual({ offset: 0, limit: 8 });
  expect(filterBody({ ...NO_FILTERS, q: '  דנה ', role: 'committee_any', channel: 'app', consent: 'no', status: 'former', floorId: 'f1', unitId: 'u1' }, 3, 8)).toEqual({
    q: 'דנה', role: 'committee_any', channel: 'app', consent: 'no', status: 'former', floor_id: 'f1', unit_id: 'u1', offset: 16, limit: 8 });
  expect(filterBody({ ...NO_FILTERS, q: 'א'.repeat(200) }, 1, 500).q?.length).toBe(80);
  expect(filterBody(NO_FILTERS, 1, 500).limit).toBe(100);
  expect(pageCountOf(0, 8)).toBe(1);
  expect(pageCountOf(17, 8)).toBe(3);
});

test('a card: status from its dates, the phone cell, the app row, the live devices', () => {
  const today = '2026-12-15';
  expect(statusOf({ lives_from: null, lives_until: null }, today)).toBe('current');
  expect(statusOf({ lives_from: '2027-01-01', lives_until: null }, today)).toBe('incoming');
  expect(statusOf({ lives_from: null, lives_until: '2026-12-15' }, today)).toBe('leaving');
  expect(statusOf({ lives_from: null, lives_until: '2026-12-14' }, today)).toBe('former');
  expect(statusOf({ lives_from: null, lives_until: null, removed: true }, today)).toBe('former');
  expect(phoneCell({ phone_masked: '••••••67' }, true)).toEqual({ kind: 'masked', text: '••••••67' });
  expect(phoneCell({ phone_masked: null }, true)).toEqual({ kind: 'none' });
  expect(phoneCell({ phone_masked: '••••••67' }, false)).toEqual({ kind: 'hidden' }); // the committee setting took the numbers away
  expect(appState({ state: 'none', link_sent_at: null, devices: 0 })).toEqual({ kind: 'none' });
  expect(appState({ state: 'link_sent', link_sent_at: '2026-12-10T08:00:00Z', devices: 0 })).toEqual({ kind: 'link_sent', at: '2026-12-10T08:00:00Z' });
  expect(appState({ state: 'paired', link_sent_at: null, devices: 3 })).toEqual({ kind: 'paired', devices: 3 });
  const d = (id: string, state: TenantDevice['state'], paired_at: string): TenantDevice => ({ id, kind: 'android', label: 'Android · Chrome', paired_at, last_seen_at: null, app_version: '1.0.0', update_available: false, state });
  expect(liveDevices([d('a', 'active', '2026-12-01'), d('b', 'revoked', '2026-12-09'), d('c', 'pending_approval', '2026-12-05')]).map((x) => x.id)).toEqual(['c', 'a']);
});

const CARD = { revision: 4, name: 'דנה כהן', role: 'tenant' as const, lang: 'he' as const, wa_consent: 'yes' as const, lives_from: null, lives_until: null, note: 'קומה עליונה', phone_masked: '••••••67' };

test('the form of a new card: the checks, the body (no empty fields), the per-apartment limit', () => {
  const f: CardForm = { ...formOf(), name: '  משה לוי ', phone: '050-765 4321', role: 'owner' };
  expect(validateForm(f)).toEqual({});
  expect(createBody('u1', f, true)).toEqual({ unit_id: 'u1', name: 'משה לוי', role: 'owner', lang: 'he', wa_consent: 'unknown', phone: '050-765 4321' });
  expect(createBody('u1', { ...f, note: 'x', lives_from: '2026-01-01' }, false)).not.toHaveProperty('note');
  expect(validateForm({ ...f, name: ' ' })).toEqual({ name: 'required' });
  expect(validateForm({ ...f, name: 'א'.repeat(81) })).toEqual({ name: 'too_long' });
  expect(validateForm({ ...f, phone: '12345' })).toEqual({ phone: 'format' });
  expect(validateForm({ ...f, lives_from: '2026-05-01', lives_until: '2026-04-30' })).toEqual({ lives_until: 'before_from' });
  expect(phoneLooksValid('+972 50-123-4567')).toBe(true);
  expect(phoneLooksValid('0501234567')).toBe(true);
  expect(phoneLooksValid('05012')).toBe(false);
  expect(phoneLooksValid('050-abc-4567')).toBe(false);
  expect(addsNumber(true, false, f)).toBe(true);
  expect(phoneUsage(3, 4, true)).toEqual({ used: 3, limit: 4, full: false });
  expect(phoneUsage(4, 4, true)).toEqual({ used: 4, limit: 4, full: true });
  expect(phoneUsage(4, 4, false).full).toBe(false); // a card without a number never counts
});

test('an edit sends only what changed, with the revision; a new number warns that the paired phones end', () => {
  const f = formOf(CARD);
  expect(f).toMatchObject({ name: 'דנה כהן', phone: '', clearPhone: false, wa_consent: 'yes', note: 'קומה עליונה' });
  expect(patchBody(CARD, f)).toBeNull();
  expect(phoneChangeWarning(false, f)).toBe(false);
  expect(patchBody(CARD, { ...f, name: 'דנה כהן-לוי' })).toEqual({ revision: 4, name: 'דנה כהן-לוי' });
  expect(patchBody(CARD, { ...f, lives_until: '2027-02-01' })).toEqual({ revision: 4, lives_until: '2027-02-01' });
  expect(patchBody({ ...CARD, lives_until: '2027-02-01' }, { ...f, lives_until: '' })).toEqual({ revision: 4, lives_until: null });
  const renumber = { ...f, phone: '052-1112233' };
  expect(phoneChangeWarning(false, renumber)).toBe(true);
  expect(phoneChangeWarning(true, renumber)).toBe(false); // a new card has no paired phone to end
  // the server resets the consent with a new number: a consent kept in the form is sent again with it
  expect(patchBody(CARD, renumber)).toEqual({ revision: 4, phone: '052-1112233', wa_consent: 'yes' });
  expect(patchBody(CARD, { ...renumber, wa_consent: 'unknown' })).toEqual({ revision: 4, phone: '052-1112233', wa_consent: 'unknown' });
  expect(patchBody(CARD, { ...f, clearPhone: true, phone: '052-9' })).toEqual({ revision: 4, phone: '', wa_consent: 'yes' });
  expect(addsNumber(false, true, renumber)).toBe(false); // a card that had a number keeps the apartment's count
  expect(addsNumber(false, false, renumber)).toBe(true);
  // a caller who does not manage the card never sends a note (the core answers no note to it)
  expect(patchBody({ ...CARD, note: undefined }, { ...f, note: 'x' })).toBeNull();
});

test('a refusal is the field it belongs to and the text the screen shows', () => {
  expect(refusalOf(409, 'tenants_phone_limit', { field: 'phone', limit: 4 })).toEqual({ key: 'phone_limit', field: 'phone', limit: 4 });
  expect(refusalOf(409, 'tenants_phone_taken', { field: 'phone' })).toEqual({ key: 'phone_taken', field: 'phone' });
  expect(refusalOf(409, 'tenants_card_moved', {})).toEqual({ key: 'card_moved' });
  expect(refusalOf(404, 'not_found', {})).toEqual({ key: 'gone' });
  expect(refusalOf(403, 'forbidden', {})).toEqual({ key: 'forbidden' });
  expect(refusalOf(422, 'validation_failed', { fields: ['lives_until'], problems: [{ field: 'lives_until', code: 'before_from' }] })).toEqual({ key: 'invalid', field: 'lives_until' });
  expect(refusalOf(422, 'validation_failed', { fields: ['body'] })).toEqual({ key: 'invalid' });
  expect(refusalOf(500, 'internal', null)).toEqual({ key: 'other' });
});

test('dates: a calendar date and the local day of an instant', () => {
  expect(dayText('2026-12-01')).toBe('1.12.2026');
  expect(dayText('')).toBe('');
  expect(dayText(null)).toBe('');
  expect(dayText('1.12.2026')).toBe('');
  expect(instantDay('2026-12-10T08:00:00Z')).toBe('10.12.2026');
  expect(instantDay('2026-12-10T23:30:00Z')).toBe('11.12.2026'); // Asia/Jerusalem (the specs' zone): already the next day
  expect(instantDay('nope')).toBe('');
});

test('the paired phones plug point: the gate row (or a demo) swaps the source, null puts the HTTP source back', async () => {
  const http = deviceSource();
  const revoked: string[] = [];
  const fake: DeviceSource = {
    list: async (cardId) => [{ id: `${cardId}-d`, kind: 'android', label: 'Pixel', paired_at: '2026-12-01T00:00:00Z', last_seen_at: null, app_version: '1.0.0', update_available: false, state: 'active' }],
    revoke: async (id) => void revoked.push(id),
    view: async () => ({ devices: [], pairing: NO_PAIRING }),
    approve: async () => ({ devices: [], pairing: NO_PAIRING }),
    resume: async () => ({ devices: [], pairing: NO_PAIRING }),
  };
  setDeviceSource(fake);
  expect(deviceSource()).toBe(fake);
  expect((await deviceSource().list('c1')).map((d) => d.id)).toEqual(['c1-d']);
  await deviceSource().revoke('c1-d');
  expect(revoked).toEqual(['c1-d']);
  setDeviceSource(null);
  expect(deviceSource()).toBe(http);
});

test('TENANTS-CARD-DEVICE-BUTTONS-2730: the management keys - approve only for a waiting phone, lift the pause only for a paused number, nothing without the permission', () => {
  const d = (id: string, state: TenantDevice['state']): TenantDevice => ({ id, kind: 'android', label: 'Pixel', paired_at: '2026-12-01T00:00:00Z', last_seen_at: null, app_version: '1.0.0', update_available: false, state });
  const paused = { ...NO_PAIRING, paused: true, paused_until: '2026-12-18T20:30:00Z' };
  expect(deviceKeys([d('a', 'active'), d('w', 'pending_approval'), d('w2', 'pending_approval')], paused, true)).toEqual({ approve: ['w', 'w2'], resume: true });
  expect(deviceKeys([d('a', 'active')], NO_PAIRING, true)).toEqual({ approve: [], resume: false });
  expect(deviceKeys(null, null, true)).toEqual({ approve: [], resume: false });
  expect(deviceKeys([d('w', 'pending_approval')], paused, false)).toEqual({ approve: [], resume: false });
  expect(instantTime('nope')).toBe('');
  expect(instantTime('2026-12-18T20:30:00Z')).toMatch(/^\d\d:\d\d$/);
});
