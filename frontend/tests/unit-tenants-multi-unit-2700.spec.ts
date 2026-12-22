import { test, expect } from '@playwright/test';
import { createBody, draftProblems, freshDraft, optionKey, type InquiryList } from '../src/resident/inquiries-logic';
import { unitKey, unitsOf } from '../src/resident/section-payments';
import { SavedState } from '../src/resident/store';
import { WORDS } from '../src/resident/text';
import { extraUnitChoices, unitLinkRefusal } from '../src/tenants/residents-logic';
import type { Me } from '../src/resident/api';
import type { TenantsStructure } from '../src/api/generated/wire-tenants';

// TENANTS-MULTI-UNIT (docs/changes/TENANTS-MULTI-UNIT.md): the pure logic of one person, several units - the operator's choice of an extra
// unit and its refusals, the resident page's inquiry choice per unit, its payments unit picker, and the saved person with units.
// Node only:
//   npx playwright test -c playwright.unit.config.ts tests/unit-tenants-multi-unit-2700.spec.ts
// Invented data only.

const u = (id: string, floor: string, kind = 'apartment') => ({ id, floor_id: floor, label: id.slice(1), kind, entrance: '', sort_order: 0, cards: 0, state: 'empty', revision: 1 });
const STRUCTURE = {
  building_id: 'b1', revision: 'r1',
  floors: [
    { id: 'f1', name: 'קומה 1', level: 1, units: [u('u1', 'f1'), u('u2', 'f1', 'vacant')] },
    { id: 'f2', name: 'קומה 2', level: 2, units: [u('u3', 'f2'), u('u4', 'f2'), u('u5', 'f2', 'shop')] },
  ],
} as unknown as TenantsStructure;

test.describe('TENANTS-MULTI-UNIT pure logic', () => {
  test('the operator may pick any unit but the home unit, one the card holds, or a vacant one (from the roof down)', () => {
    const ids = (c: { unit_id: string; extra_units?: { unit_id: string; label: string; floor_id: string; lives_from: string | null }[] }) =>
      extraUnitChoices(STRUCTURE, c).map((x) => x.unit.id);
    expect(ids({ unit_id: 'u3', extra_units: [] })).toEqual(['u4', 'u5', 'u1']);
    expect(ids({ unit_id: 'u3', extra_units: [{ unit_id: 'u1', label: '1', floor_id: 'f1', lives_from: null }] })).toEqual(['u4', 'u5']);
    expect(extraUnitChoices(null, { unit_id: 'u3' })).toEqual([]);
  });

  test('every refusal of an add has its own text key; an unknown code is "other"', () => {
    expect(unitLinkRefusal('tenants_unit_is_home')).toBe('is_home');
    expect(unitLinkRefusal('tenants_unit_linked')).toBe('linked');
    expect(unitLinkRefusal('tenants_unit_other_building')).toBe('other_building');
    expect(unitLinkRefusal('tenants_unit_vacant')).toBe('vacant');
    expect(unitLinkRefusal('tenants_units_full')).toBe('full');
    expect(unitLinkRefusal('tenants_phone_taken')).toBe('phone_taken');
    expect(unitLinkRefusal('tenants_phone_limit')).toBe('phone_limit');
    expect(unitLinkRefusal('tenants_card_moved')).toBe('card_moved');
    expect(unitLinkRefusal('tenants_card_has_units')).toBe('has_units');
    expect(unitLinkRefusal('nope')).toBe('other');
  });

  test('a new inquiry: one choice per unit; the body names the card and the unit only when there is a choice', () => {
    const one: InquiryList = { inquiries: [], photo: false, unread: 0, options: [{ card_id: 'c1', unit_id: 'u5', building: 'A', unit: '5', to: ['committee'] }] };
    const two: InquiryList = { ...one, options: [...one.options, { card_id: 'c1', unit_id: 'u6', building: 'A', unit: '6', to: ['committee'] }] };
    expect(optionKey(two.options[1])).toBe('c1|u6');
    expect(optionKey({ card_id: 'c1' })).toBe('c1|');
    expect(freshDraft(two)).toEqual({ card_id: 'c1', unit_id: 'u5', to: 'committee', subject: '', text: '' });
    const d = { card_id: 'c1', unit_id: 'u6', to: 'committee' as const, subject: 'נזילה', text: '' };
    expect(draftProblems(d, two)).toEqual({});
    expect(draftProblems({ ...d, unit_id: 'u9' }, two)).toEqual({ card_id: 'noAddressee' }); // not one of the person's units
    expect(createBody(d, two)).toEqual({ to: 'committee', subject: 'נזילה', card_id: 'c1', unit_id: 'u6' });
    expect(createBody({ ...d, unit_id: 'u5' }, one)).toEqual({ to: 'committee', subject: 'נזילה' }); // one unit: no choice, nothing named
  });

  test('the payments picker: the distinct units of the rows in order; one unit means no picker', () => {
    const rows = [{ building: 'A', unit: '5' }, { building: 'A', unit: '6' }, { building: 'A', unit: '5' }, { building: 'B', unit: '5' }];
    expect(unitsOf(rows).map((x) => x.key)).toEqual(['A|5', 'A|6', 'B|5']);
    expect(unitKey(rows[1])).toBe('A|6');
    expect(unitsOf([{ building: 'A', unit: '5' }, { building: 'A', unit: '5' }])).toHaveLength(1);
    // UNIT-TYPES-2780: one number under two types is two units
    const name = (he: string) => ({ he, en: he, ar: he, ru: he });
    expect(unitsOf([{ building: 'A', unit: '5', unit_name: name('דירה 5') }, { building: 'A', unit: '5', unit_name: name('חניה 5') }]).map((x) => x.key)).toEqual(['A|דירה 5', 'A|חניה 5']);
  });

  test('the picker\'s words exist in Hebrew and in English', () => {
    for (const k of ['unitPick', 'unitAll'] as const) {
      expect(WORDS[k].he.trim()).not.toBe('');
      expect(WORDS[k].en.trim()).not.toBe('');
    }
  });

  test('the saved person keeps every unit of a card, field by field; an older record without units still reads', () => {
    const map = new Map<string, string>();
    const st = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v); }, removeItem: (k: string) => { map.delete(k); } };
    const me = (units?: unknown): Me => ({
      device: { id: 'd1', kind: 'browser', label: 'x', paired_at: '2026-12-15T09:00:00Z' }, consent: { asked: true, answer: 'yes' }, new_devices: 0, features: [],
      cards: [{ id: 'c1', name: 'דנה', role: 'owner', building: 'A', unit: '5', lang: 'he', ...(units === undefined ? {} : { units }) } as Me['cards'][number]],
    });
    const s = new SavedState(st);
    s.patch({ paired: true, me: me([{ id: 'u5', label: '5', extra: false, name: { he: 'חדר 5', en: 'Room 5' } }, { id: 'u6', label: '6', extra: true, phone: 'x', name: 'x' }, { label: 'no id' }]) });
    expect(new SavedState(st).read().me?.cards[0].units).toEqual([{ id: 'u5', label: '5', extra: false, name: { he: 'חדר 5', en: 'Room 5', ar: 'חדר 5', ru: 'חדר 5' } }, { id: 'u6', label: '6', extra: true, name: null }]);
    s.patch({ me: me() });
    const old = new SavedState(st).read().me?.cards[0];
    expect(old?.unit).toBe('5');
    expect(old && 'units' in old).toBe(false);
  });
});
