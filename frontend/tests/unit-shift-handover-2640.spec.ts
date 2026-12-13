import { test, expect } from '@playwright/test';
import { SECTION_TABS, SECURITY_SETTINGS_TABS, SHIFT_HREF, SHIFT_SETTINGS_HREF, SHIFT_TAB, TAB_PERMISSIONS, INSTALLATION_ONLY_HREFS, applyShift, shiftModuleOn, visibleTabs } from '../src/shell/nav';
import { SH_KEYS, SH_TABLES, figureLabel, shortDuration } from '../src/i18n/shift-handover';
import {
  ITEMS_MAX, LEDGER, NOTES_MAX, cleanItem, defaultPeriod, defaultStart, draftProblem, figuresOf, leadFigures, minutesBetween, openItems, periodKeys,
  sectionTone, startChoices, startOf, windowOf,
} from '../src/api/shift-handover-logic';
import type { ShiftHandover, ShiftHandoverCurrent } from '../src/api/shift-handover';

// SHIFT-HANDOVER-2640 (node-only): the "משמרת" tab and its settings tab, the pure rules of the screen and the words. Fake data only.
//   npx playwright test -c playwright.unit.config.ts tests/unit-shift-handover-2640.spec.ts

const ALL = () => true;
const only = (...p: string[]) => (perm: string) => p.includes(perm);
const ids = (items: { id: string }[]) => items.map((t) => t.id);

const HANDOVER: ShiftHandover = {
  id: 'h1', created_at: '2026-10-12T12:00:00Z', window: { from: '2026-10-12T04:00:00Z', to: '2026-10-12T12:00:00Z', minutes: 480 },
  author: { name: 'דנה', me: false }, notes: 'שקט', items: ['א'], closed: [], previous_id: null, reads: [], state: 'waiting', read_by_me: false,
  can_read: true, summary_available: true,
};
const cur = (o: Partial<ShiftHandoverCurrent> = {}): ShiftHandoverCurrent => ({
  zone: 'Asia/Jerusalem', latest: HANDOVER, pending: true,
  draft: { from: '2026-10-12T12:00:00Z', source: 'last_handover', default_hours: 12, items: ['א'], previous_id: 'h1' }, ...o,
});

test.afterEach(() => applyShift(false));

test('the tab is the live section\'s last, needs reports.shift and is offered only while the part is on', () => {
  expect(ids(SECTION_TABS.live).at(-1)).toBe('shift');
  expect(SHIFT_TAB.href).toBe(SHIFT_HREF);
  expect(TAB_PERMISSIONS[SHIFT_HREF]).toEqual(['reports.shift']);
  applyShift(false);
  expect(shiftModuleOn()).toBe(false);
  expect(ids(visibleTabs(SECTION_TABS.live, true, ALL))).not.toContain('shift');
  applyShift(true);
  expect(ids(visibleTabs(SECTION_TABS.live, true, only('reports.shift')))).toContain('shift');
  expect(ids(visibleTabs(SECTION_TABS.live, true, only('video.live')))).not.toContain('shift');
  // never in the static demo (no backend to read)
  expect(ids(visibleTabs(SECTION_TABS.live, false, ALL))).not.toContain('shift');
});

test('the dot follows a handover that waits for the reader', () => {
  applyShift(true, true);
  expect(SHIFT_TAB.dot).toBe('warn');
  expect(SHIFT_TAB.alert).toBe('warn');
  applyShift(true, false);
  expect(SHIFT_TAB.dot).toBeUndefined();
  applyShift(false, true);
  expect(SHIFT_TAB.dot).toBeUndefined();
});

test('the settings tab needs system.configure at the installation and is always offered to an administrator', () => {
  expect(TAB_PERMISSIONS[SHIFT_SETTINGS_HREF]).toEqual(['system.configure']);
  expect(INSTALLATION_ONLY_HREFS.has(SHIFT_SETTINGS_HREF)).toBe(true);
  applyShift(false);
  expect(ids(visibleTabs(SECURITY_SETTINGS_TABS, true, only('system.configure')))).toContain('shift');
  expect(ids(visibleTabs(SECURITY_SETTINGS_TABS, true, only('reports.shift')))).not.toContain('shift');
  expect(ids(visibleTabs(SECURITY_SETTINGS_TABS, false, ALL))).not.toContain('shift');
});

test('periods: the previous shift first while a handover exists, the default follows what waits for the reader', () => {
  expect(periodKeys(null)).toEqual(['current', 'day']);
  expect(periodKeys(cur())).toEqual(['previous', 'current', 'day']);
  expect(periodKeys(cur({ latest: { ...HANDOVER, summary_available: false } }))).toEqual(['current', 'day']);
  expect(periodKeys(cur({ latest: null }))).toEqual(['current', 'day']);
  expect(defaultPeriod(cur())).toBe('previous');
  expect(defaultPeriod(cur({ pending: false }))).toBe('current');
  expect(defaultPeriod(cur({ latest: { ...HANDOVER, summary_available: false } }))).toBe('current');
  expect(defaultPeriod(null)).toBe('current');
});

test('the window of each period', () => {
  const c = cur();
  expect(windowOf('day', c)).toEqual({ hours: 24 });
  expect(windowOf('current', c)).toEqual({ from: '2026-10-12T12:00:00Z' });
  expect(windowOf('previous', c)).toEqual({ from: '2026-10-12T04:00:00Z', to: '2026-10-12T12:00:00Z' });
  expect(windowOf('previous', cur({ latest: null }))).toBeNull();
  expect(windowOf('current', null)).toBeNull();
  const hist = new Map([['h0', { from: '2026-10-11T20:00:00Z', to: '2026-10-12T04:00:00Z' }]]);
  expect(windowOf('h:h0', c, hist)).toEqual({ from: '2026-10-11T20:00:00Z', to: '2026-10-12T04:00:00Z' });
  expect(windowOf('h:gone', c, hist)).toBeNull();
});

test('a section becomes a ledger: the known figures in order, "now" figures toned only when not zero', () => {
  const tickets = { key: 'tickets', counts: { closed: 2, opened: 5, open: 4, overdue: 1 }, attention: 12 };
  expect(figuresOf(tickets).map((f) => [f.key, f.n, f.tone])).toEqual([['opened', 5, ''], ['closed', 2, ''], ['open', 4, ''], ['overdue', 1, 'warn']]);
  expect(sectionTone(tickets)).toBe('warn');
  const alarms = { key: 'alarms', counts: { raised: 3, active: 1, safety: 0, safety_active: 0 }, attention: 4 };
  expect(sectionTone(alarms)).toBe('alarm');
  expect(leadFigures(alarms, 2).map((f) => f.key)).toEqual(['raised', 'active']);
  const quiet = { key: 'devices', counts: { dropped: 0, unavailable_now: 0 }, attention: 0 };
  expect(sectionTone(quiet)).toBe('quiet');
  expect(leadFigures(quiet).map((f) => f.key)).toEqual(['dropped']);
  const elevators = { key: 'elevators', counts: { affected: 1, down_minutes: 95, fire_service: 0, down_now: 0 }, attention: 1 };
  expect(figuresOf(elevators).find((f) => f.key === 'down_minutes')?.minutes).toBe(true);
  expect(sectionTone(elevators)).toBe('');
  // an unknown section still shows its counts; a key the answer lacks is skipped
  expect(figuresOf({ key: 'future', counts: { x: 1 } }).map((f) => f.key)).toEqual(['x']);
  expect(figuresOf({ key: 'generator', counts: { alerts: 2 } }).map((f) => f.key)).toEqual(['alerts']);
});

test('every ledger figure has its words in Hebrew and English', () => {
  for (const [section, defs] of Object.entries(LEDGER)) {
    for (const d of defs) {
      const key = `f.${section}.${d.key}` as (typeof SH_KEYS)[number];
      expect(SH_KEYS, key).toContain(key);
      expect(SH_TABLES.en[key], key).toBeTruthy();
    }
  }
  expect(figureLabel('nope', 'x')).toBe('x');
});

test('every key has its English, and the placeholders match', () => {
  const he = SH_TABLES.he as Record<string, string>;
  const en = SH_TABLES.en as Record<string, string>;
  const slots = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  for (const k of SH_KEYS) {
    expect(en[k], k).toBeTruthy();
    expect(slots(en[k]), k).toEqual(slots(he[k]));
  }
});

test('short durations', () => {
  expect([0, 1, 59, 60, 95, 150].map(shortDuration)).toEqual(['0 ד׳', '1 ד׳', '59 ד׳', '1 ש׳', '1 ש׳ 35 ד׳', '2 ש׳ 30 ד׳']);
  expect(minutesBetween('2026-10-12T04:00:00Z', '2026-10-12T12:00:00Z')).toBe(480);
  expect(minutesBetween('2026-10-12T12:00:00Z', '2026-10-12T04:00:00Z')).toBe(0);
  expect(minutesBetween('garbage', Date.now())).toBe(0);
});

test('the end-of-shift form: items cleaned, closed ones not handed on, limits', () => {
  expect(cleanItem('  שורה\nשבורה  ')).toBe('שורה שבורה');
  expect(openItems(['א', ' א ', '', 'ב', 'ג'], ['ב'])).toEqual(['א', 'ג']);
  expect(draftProblem('x'.repeat(NOTES_MAX), [])).toBe('');
  expect(draftProblem('x'.repeat(NOTES_MAX + 1), [])).toBe('notes');
  expect(draftProblem('', Array.from({ length: ITEMS_MAX + 1 }, (_, i) => `${i}`))).toBe('items');
  expect(draftProblem('', ['x'.repeat(201)])).toBe('item');
});

test('the start of the shift: since the last handover when the draft starts there, else N hours back', () => {
  const c = cur();
  expect(startChoices(c)).toEqual(['last', 8, 12, 24]);
  expect(defaultStart(c)).toBe('last');
  const d = cur({ latest: null, draft: { from: '2026-10-12T00:00:00Z', source: 'default', default_hours: 8, items: [], previous_id: null } });
  expect(startChoices(d)).toEqual([8, 12, 24]);
  expect(defaultStart(d)).toBe(8);
  expect(defaultStart({ ...d, draft: { ...d.draft, default_hours: 10 } })).toBe(12);
  const now = Date.parse('2026-10-12T12:00:00Z');
  expect(startOf('last', c, now)).toBe('2026-10-12T12:00:00Z');
  expect(startOf(8, c, now)).toBe('2026-10-12T04:00:00Z');
});
