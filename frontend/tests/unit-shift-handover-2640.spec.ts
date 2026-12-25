import { test, expect } from '@playwright/test';
import { AREA_TABS, SECURITY_SETTINGS_TABS, SHIFT_HREF, SHIFT_SETTINGS_HREF, SHIFT_TAB, TAB_PERMISSIONS, INSTALLATION_ONLY_HREFS, applyShift, shiftModuleOn, visibleTabs } from '../src/shell/nav';
import { searchSettings, visibleGroups } from '../src/screens/system-index';
import { SH_KEYS, SH_TABLES, figureLabel, shortDuration } from '../src/i18n/shift-handover';
import {
  FORM_ROWS, ITEMS_MAX, ITEM_MAX, LEDGER, NOTES_MAX, cleanItem, defaultPeriod, defaultStart, detailPages, draftProblem, figuresOf, itemPages, justBegan,
  leadFigures, minutesBetween, openItems, pageCount, periodKeys, sectionTone, startChoices, startClamped, startOf, startParam, textPages, windowKey, windowOf,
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
const PREVIOUS = { from: '2026-10-12T04:00:00Z', to: '2026-10-12T12:00:00Z', minutes: 480, summary_available: true };
const cur = (o: Partial<ShiftHandoverCurrent> = {}): ShiftHandoverCurrent => ({
  zone: 'Asia/Jerusalem', access: 'site', previous: PREVIOUS, latest: HANDOVER, pending: true,
  draft: { from: '2026-10-12T12:00:00Z', source: 'last_handover', default_hours: 12, items: ['א'], previous_id: 'h1' }, ...o,
});

test.afterEach(() => applyShift(false));

test('the page is the first of the shift area, needs reports.shift and is offered only while the part is on', () => {
  expect(ids(AREA_TABS.shift)[0]).toBe('now'); // SHIFT-NAV-2820: an area of its own
  expect(SHIFT_TAB.href).toBe(SHIFT_HREF);
  expect(TAB_PERMISSIONS[SHIFT_HREF], 'SHIFT-SCREENS-2820: the server says who has the page; without its answer the holders of reports.shift').toBeUndefined();
  applyShift(false);
  expect(shiftModuleOn()).toBe(false);
  expect(ids(visibleTabs(AREA_TABS.shift, true, ALL))).not.toContain('now');
  applyShift(true);
  expect(ids(visibleTabs(AREA_TABS.shift, true, only('reports.shift')))).toContain('now');
  expect(ids(visibleTabs(AREA_TABS.shift, true, only('video.live')))).not.toContain('now');
  // never in the static demo (no backend to read)
  expect(ids(visibleTabs(AREA_TABS.shift, false, ALL))).not.toContain('now');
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
  expect(ids(visibleTabs(AREA_TABS.system, true, only('system.configure')))).toContain('shift');
  expect(ids(visibleTabs(AREA_TABS.system, true, only('reports.shift')))).not.toContain('shift');
  expect(ids(visibleTabs(AREA_TABS.system, false, ALL))).not.toContain('shift');
  expect(ids(SECURITY_SETTINGS_TABS), 'a page of its own, not a page of security').not.toContain('shift');
});

test('periods: the previous shift first while a handover exists, the default follows what waits for the reader', () => {
  expect(periodKeys(null)).toEqual(['current', 'day']);
  expect(periodKeys(cur())).toEqual(['previous', 'current', 'day']);
  expect(periodKeys(cur({ previous: { ...PREVIOUS, summary_available: false } }))).toEqual(['current', 'day']);
  expect(periodKeys(cur({ latest: null, previous: null }))).toEqual(['current', 'day']);
  // review M1: a holder bound to floors gets the previous shift's window without the handover itself
  expect(periodKeys(cur({ access: 'scoped', latest: null, pending: false }))).toEqual(['previous', 'current', 'day']);
  expect(defaultPeriod(cur())).toBe('previous');
  expect(defaultPeriod(cur({ pending: false }))).toBe('current');
  expect(defaultPeriod(cur({ previous: { ...PREVIOUS, summary_available: false } }))).toBe('current');
  expect(defaultPeriod(null)).toBe('current');
});

test('the window of each period, and its key (the summary is read again only when the key changes)', () => {
  const c = cur();
  const later = Date.parse('2026-10-12T15:00:00Z');
  expect(windowOf('day', c, undefined, later)).toEqual({ hours: 24 });
  expect(windowOf('current', c, undefined, later)).toEqual({ from: '2026-10-12T12:00:00Z' });
  expect(windowOf('previous', c)).toEqual({ from: '2026-10-12T04:00:00Z', to: '2026-10-12T12:00:00Z' });
  expect(windowOf('previous', cur({ latest: null, previous: null }))).toBeNull();
  expect(windowOf('current', null)).toBeNull();
  const hist = new Map([['h0', { from: '2026-10-11T20:00:00Z', to: '2026-10-12T04:00:00Z' }]]);
  expect(windowOf('h:h0', c, hist)).toEqual({ from: '2026-10-11T20:00:00Z', to: '2026-10-12T04:00:00Z' });
  expect(windowOf('h:gone', c, hist)).toBeNull();
  expect(windowKey({ hours: 24 })).toBe('24h');
  expect(windowKey({ from: 'a' })).toBe('a|now');
  expect(windowKey({ from: 'a', to: 'b' })).toBe('a|b');
  expect(windowKey(null)).toBe('');
  expect(windowKey(windowOf('current', c, undefined, later))).toBe(windowKey(windowOf('current', c, undefined, later + 3_600_000))); // the minute's poll: the same
});

test('review L4: the current shift in its first minute has no window yet (the screen shows it as just begun)', () => {
  const c = cur();
  const at = Date.parse('2026-10-12T12:00:00Z');
  expect(justBegan(c, at + 30_000)).toBe(true);
  expect(windowOf('current', c, undefined, at + 30_000)).toBeNull();
  expect(justBegan(c, at + 60_000)).toBe(false);
  expect(windowOf('current', c, undefined, at + 60_000)).toEqual({ from: '2026-10-12T12:00:00Z' });
  expect(windowOf('day', c, undefined, at + 1)).toEqual({ hours: 24 });
  expect(justBegan(null, at)).toBe(false);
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

test('review L10: a window that ended before now labels every "now" figure at the end of the shift, in Hebrew and English', () => {
  const he = SH_TABLES.he as Record<string, string>;
  const en = SH_TABLES.en as Record<string, string>;
  for (const [section, defs] of Object.entries(LEDGER)) {
    for (const d of defs) {
      const f = `f.${section}.${d.key}`;
      const p = `p.${section}.${d.key}`;
      // whatever the figure, its label for a past window never says "now" (in either language)
      expect(figureLabel(section, d.key, true), p).not.toContain('עכשיו');
      expect((en[p] ?? en[f]).toLowerCase(), p).not.toMatch(/\bnow\b/);
      expect(figureLabel(section, d.key, false)).toBe(he[f]);
      if (!he[f].includes('עכשיו') && !/\bnow\b/i.test(en[f])) continue;
      // a "now" label has its own past wording
      expect(he[p], p).toContain('בסוף המשמרת');
      expect(en[p], p).toContain('shift end');
      expect(figureLabel(section, d.key, true)).toBe(he[p]);
    }
  }
  for (const k of SH_KEYS.filter((x) => x.startsWith('p.'))) {
    expect(he[k], k).not.toContain('עכשיו');
    expect(en[k].toLowerCase(), k).not.toContain('now');
  }
  expect(figureLabel('tickets', 'opened', true)).toBe(he['f.tickets.opened']); // a figure about the window itself is the same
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

test('the start of the shift: a choice the server turns into the instant (review L7), since the last handover once one exists', () => {
  const c = cur();
  expect(startChoices(c)).toEqual(['since_last', 8, 12, 24]);
  expect(defaultStart(c)).toBe('since_last');
  expect(startChoices(c).map(startParam)).toEqual(['since_last', '8h', '12h', '24h']);
  const d = cur({ latest: null, previous: null, draft: { from: '2026-10-12T00:00:00Z', source: 'default', default_hours: 8, items: [], previous_id: null } });
  expect(startChoices(d)).toEqual([8, 12, 24]);
  expect(defaultStart(d)).toBe(8);
  expect(defaultStart({ ...d, draft: { ...d.draft, default_hours: 10 } })).toBe(12);
  const now = Date.parse('2026-10-12T12:00:00Z');
  expect(startOf('since_last', c, now)).toBe('2026-10-12T12:00:00Z');
  expect(startOf(8, c, now)).toBe('2026-10-12T04:00:00Z');
  // the last handover is more than 72 hours old: the since-last choice stays, the form says the window was cut to 72 hours
  const old = cur({ draft: { ...c.draft, from: '2026-10-09T12:00:00Z', source: 'clamped' } });
  expect(startChoices(old)).toEqual(['since_last', 8, 12, 24]);
  expect(startClamped('since_last', old)).toBe(true);
  expect(startClamped(24, old)).toBe(false);
  expect(startClamped('since_last', c)).toBe(false);
});

test('review M3: pages instead of scrolling - text, items and a handover\'s detail', () => {
  const budget = { chars: 36, lines: 14 };
  const fits = (pages: string[]) => pages.every((p) => p.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / budget.chars)), 0) <= budget.lines);
  expect(textPages('', budget)).toEqual(['']);
  expect(textPages('שורה אחת', budget)).toEqual(['שורה אחת']);
  const words = Array.from({ length: 400 }, (_, i) => `מילה${i}`).join(' '); // one 2,000-odd character paragraph
  const pages = textPages(words, budget);
  expect(pages.length).toBeGreaterThan(3);
  expect(fits(pages)).toBe(true);
  expect(pages.join(' ').split(' ')).toEqual(words.split(' ')); // nothing lost, nothing doubled, cut at spaces
  const lines = Array.from({ length: 40 }, (_, i) => `${i}`).join('\n'); // many short lines: the lines count, not the characters
  expect(textPages(lines, budget).map((p) => p.split('\n').length)).toEqual([14, 14, 12]);
  const solid = 'א'.repeat(NOTES_MAX); // no space at all: cut where the page ends
  expect(textPages(solid, budget).join('')).toBe(solid);
  expect(fits(textPages(solid, budget))).toBe(true);
  const long = Array.from({ length: ITEMS_MAX }, (_, i) => `${i} ${'פריט ארוך '.repeat(20)}`.slice(0, ITEM_MAX));
  const ip = itemPages(long, { chars: 36, lines: 13 });
  expect(ip.flat()).toEqual(long);
  expect(ip.every((p) => p.length <= FORM_ROWS && p.reduce((n, it) => n + Math.ceil(it.length / 36), 0) <= 13)).toBe(true);
  expect(itemPages(['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז'], budget).map((p) => p.length)).toEqual([5, 2]);
  expect(itemPages([], budget)).toEqual([]);
  // a short handover is one page; the worst case is the notes first, then the items
  expect(detailPages('שקט', ['א', 'ב'], budget)).toEqual([{ notes: 'שקט', notesCont: false, items: ['א', 'ב'], itemsCont: false }]);
  expect(detailPages('', [], budget)).toEqual([{ notes: '', notesCont: false, items: null, itemsCont: false }]);
  const worst = detailPages(words, long, budget);
  const firstItems = worst.findIndex((p) => p.items);
  expect(worst.slice(0, firstItems).every((p, i) => p.notes !== null && p.items === null && p.notesCont === i > 0)).toBe(true);
  expect(worst.slice(firstItems).every((p, i) => p.notes === null && p.items !== null && p.itemsCont === i > 0)).toBe(true);
  expect(worst.slice(firstItems).flatMap((p) => p.items ?? [])).toEqual(long);
  expect([0, 1, 5, 6, 10, 20].map((n) => pageCount(n, FORM_ROWS))).toEqual([1, 1, 1, 2, 2, 4]);
});

test('SHIFT-SCREENS-2820: the settings page is a page of its own with the name of the area, and is found by its old words', () => {
  expect(SHIFT_SETTINGS_HREF).toBe('#/system/shift');
  expect(AREA_TABS.system.find((t) => t.id === 'shift')).toMatchObject({ label: 'משמרת', href: SHIFT_SETTINGS_HREF });
  expect(visibleGroups(true, ALL).find((g) => g.id === 'people')?.entries.find((e) => e.href === SHIFT_SETTINGS_HREF)).toMatchObject({ tab: 'shift', label: 'משמרת' });
  const groups = visibleGroups(true, ALL);
  const found = (q: string) => searchSettings(groups, q).map((r) => r.entry.href);
  for (const q of ['משמרת', 'סיכום', 'מסירה', 'סיכום ומסירת משמרת', 'shift', 'summary', 'handover']) expect(found(q), q).toContain(SHIFT_SETTINGS_HREF);
  expect(found('משמרת')[0]).toBe(SHIFT_SETTINGS_HREF);
  expect(searchSettings(visibleGroups(true, only('reports.shift')), 'משמרת').map((r) => r.entry.href)).not.toContain(SHIFT_SETTINGS_HREF);
});
