import { test, expect } from '@playwright/test';
import { listIncidents, queuePerPage } from '../src/api/incidents';
import { badCount, loadStats, statsPerPage, statsPresetOf, statsQuery, statsRange, toLookAt } from '../src/api/incident-stats';
import { IST_KEYS, IST_TABLES, ist } from '../src/i18n/incident-stats';
import { IT_TABLES, itn } from '../src/i18n/incidents';
import { decideJump, noteSummary, JUMP_START } from '../src/incidents/jump';

// ALARM-STATS-2670 (node-only): the pure rules of the queue and the statistics on the page side, the words, the static demo. Fake data only.
//   npx playwright test -c playwright.unit.config.ts tests/unit-alarm-stats-2670.spec.ts

test('words: every statistics text has an English one with the same places to fill', () => {
  const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
  for (const k of IST_KEYS) {
    expect(IST_TABLES.en[k], k).toBeTruthy();
    expect(holes(IST_TABLES.en[k]), k).toBe(holes(IST_TABLES.he[k]));
  }
  for (const k of ['viewQueue', 'viewClosed', 'viewStats', 'qOpen', 'qOpenOne', 'qWaiting', 'qSeen', 'qHandled', 'qNobody', 'urgHigh', 'urgMedium', 'urgLow'] as const) expect(IT_TABLES.en[k], k).toBeTruthy();
  expect(ist('lookFalse', { n: 4, of: 5 }, 'he')).toBe('4 אזעקות שווא מתוך 5');
  expect(itn('qOpen', 1)).toBe('אירוע פתוח אחד');
  expect(itn('qOpen', 3)).toBe('3 אירועים פתוחים');
});

test('the question: presets end today, a half period is never sent', () => {
  expect(statsRange('30', '2027-01-18')).toEqual({ from: '2026-12-20', to: '2027-01-18' });
  expect(statsPresetOf('2026-10-21', '2027-01-18', '2027-01-18')).toBe('90');
  expect(statsPresetOf('2026-10-21', '2027-01-17', '2027-01-18')).toBe('custom');
  expect(statsQuery({ from: '', to: '', area: '' })).toBe('');
  expect(statsQuery({ from: '2027-01-01', to: '', area: 'floor:f1' })).toBe('area=floor%3Af1');
  expect(statsQuery({ from: '2027-01-01', to: '2027-01-02', area: '' })).toBe('from=2027-01-01&to=2027-01-02');
});

test('a lower window shows fewer rows, never none', () => {
  for (const [h, phone] of [[1080, false], [768, false], [720, false], [844, true], [667, true], [400, true]] as const) {
    expect(queuePerPage(h, phone)).toBeGreaterThanOrEqual(1);
    expect(statsPerPage(h, phone, true)).toBeGreaterThanOrEqual(1);
    expect(statsPerPage(h, phone, false)).toBeGreaterThanOrEqual(statsPerPage(h, phone, true));
  }
  expect(statsPerPage(720, false, false)).toBeLessThan(statsPerPage(1080, false, false));
  // the bound of a page, not the page: the view takes rows away after measuring - a 375x667 phone holds 4 detector rows, so it may ask for them
  expect(statsPerPage(667, true, false)).toBeGreaterThanOrEqual(4);
});

test('the demo answers in the shape of the server: what to check first, and the queue in its order', async () => {
  const s = await loadStats({ from: '2026-12-20', to: '2027-01-18', area: '' });
  const look = toLookAt(s);
  expect(look.length).toBeGreaterThan(0);
  for (const d of look) {
    expect(badCount(d.counts)).toBeGreaterThanOrEqual(s.rule.min);
    expect(100 * badCount(d.counts)).toBeGreaterThanOrEqual(s.rule.share * d.counts.rated);
  }
  expect(s.spans[0].from).toBe('2026-12-20');
  expect(s.spans.at(-1)?.to).toBe('2027-01-18');
  const l = await listIncidents('all');
  const open = l.incidents.filter((i) => i.status === 'open');
  expect(l.queue).toEqual({ open: open.length, unhandled: open.filter((i) => i.queue?.state !== 'handled').length, unseen: open.filter((i) => i.queue?.state === 'waiting').length });
  const rank = { high: 0, medium: 1, low: 2 };
  const order = open.map((i) => rank[i.queue!.urgency]);
  expect(order).toEqual([...order].sort());
});

test("the station's jump still works from the list page whatever its view", () => {
  const sum = (ids: string[]) => ({ enabled: true, open: ids.length, latest_id: ids[0] ?? null, open_ids: ids, red_dot: 'active' as const });
  const st = noteSummary(noteSummary(JUMP_START, sum(['a']), true), sum(['b', 'a']), true);
  for (const view of ['queue', 'closed', 'stats']) expect(decideJump(st, `#/investigate/incidents?view=${view}`, false).to, view).toBe('b');
});
