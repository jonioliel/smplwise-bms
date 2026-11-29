import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RFQ_FILTERS } from '../src/api/tickets-rfq';
import { mockRfq, resetDemoRfq } from '../src/api/tickets-rfq-mock';
import { countRfqs, inFilter, parseRfqRoute, RFQ_SEARCH_MAX, serverFilter, stripCounts } from '../src/tickets/rfq-model';

// RFQ-SERVER-LIST-2580: the RFQ list screen's counts, state filter and search are answered by the server over EVERY visible request.
//   npx playwright test -c playwright.unit.config.ts tests/unit-rfq-server-list-2580.spec.ts

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src');
const read = (f: string) => readFileSync(path.join(SRC, f), 'utf8');

test('serverFilter: the strip\'s "collecting" chip asks the server for sent + collecting', () => {
  expect(serverFilter('collecting')).toBe('waiting');
  for (const f of RFQ_FILTERS.filter((x) => x !== 'collecting')) expect(serverFilter(f)).toBe(f);
});

test('countRfqs equals the strip the screen used to compute from the loaded rows', async () => {
  resetDemoRfq();
  const all = (await mockRfq.list({ state: 'all', limit: 200 })).items;
  expect(all.length).toBeGreaterThan(2);
  const c = await mockRfq.counts();
  const old = stripCounts(all, RFQ_FILTERS);
  for (const s of old) expect(c.filters[s.id === 'collecting' ? 'waiting' : s.id], s.id).toBe(s.count);
  expect(c.filters.all).toBe(all.length);
  expect(c.tiles.open).toBe(all.filter((i) => inFilter(i.state, 'open')).length);
});

test('the mock server counts the whole list while one page holds one row', async () => {
  // RFQ-FIX6-2580 (R6RA-05): the mock pages like the server (limit + cursor) - with the mock that ignored `limit` this was `n >= n`
  resetDemoRfq();
  const one = await mockRfq.list({ state: 'all', limit: 1 });
  expect(one.items).toHaveLength(1);
  expect(one.next_cursor).not.toBeNull();
  const ids: string[] = [];
  let cursor: string | null = null;
  for (let i = 0; i < 50; i += 1) {
    const page = await mockRfq.list({ state: 'all', limit: 1, cursor });
    expect(page.items.length).toBeLessThanOrEqual(1);
    ids.push(...page.items.map((r) => r.id));
    cursor = page.next_cursor;
    if (!cursor) break;
  }
  expect(cursor).toBeNull();
  expect(new Set(ids).size).toBe(ids.length);
  const c = await mockRfq.counts();
  expect(ids.length).toBeGreaterThan(one.items.length);
  expect(c.filters.all).toBe(ids.length);
});

test('the mock searches like the server: "RFQ-07" / "#7" / "rfq7" is the number, case folded (RFQ-FIX6-2580)', async () => {
  resetDemoRfq();
  const all = (await mockRfq.list({ state: 'all', limit: 200 })).items;
  const seven = all.find((i) => i.number === 7);
  expect(seven).toBeTruthy();
  for (const q of ['RFQ-07', 'rfq-7', '#7', 'rfq7', '7']) expect((await mockRfq.list({ state: 'all', q })).items.map((i) => i.id), q).toContain(seven!.id);
  const eight = all.find((i) => i.number === 8); // "ניקוי חלונות חיצוני - בניין A"
  expect((await mockRfq.list({ state: 'all', q: 'בניין a' })).items.map((i) => i.id)).toContain(eight!.id);
});

test('a link's department and search never reach the server unchecked (RFQ-FIX6-2580, R6RA-10)', () => {
  const r = parseRfqRoute(new URLSearchParams(`dept=${encodeURIComponent('a b')}&q=${'x'.repeat(121)}`));
  expect(r.dept).toBe('');
  expect(r.q).toHaveLength(RFQ_SEARCH_MAX);
  expect(RFQ_SEARCH_MAX).toBeLessThanOrEqual(120); // the server's max_length
  expect(parseRfqRoute(new URLSearchParams('dept=dept-maintenance&q=מזגן')).dept).toBe('dept-maintenance');
  expect(parseRfqRoute(new URLSearchParams('dept=dept-maintenance&q=מזגן')).q).toBe('מזגן');
  expect(parseRfqRoute(new URLSearchParams(`dept=${'d'.repeat(65)}`)).dept).toBe('');
});

test('the mock list filters by the waiting chip, the department and the search on the server side', async () => {
  resetDemoRfq();
  const all = (await mockRfq.list({ state: 'all' })).items;
  const waiting = (await mockRfq.list({ state: 'waiting' })).items;
  expect(waiting.map((i) => i.id).sort()).toEqual(all.filter((i) => i.state === 'sent' || i.state === 'collecting').map((i) => i.id).sort());
  const dept = all[0].department;
  const inDept = (await mockRfq.list({ state: 'all', department_id: dept.id })).items;
  expect(inDept.every((i) => i.department.id === dept.id)).toBe(true);
  expect((await mockRfq.counts({ department_id: dept.id })).filters.all).toBe(inDept.length);
  expect((await mockRfq.list({ state: 'all', q: all[0].title })).items.map((i) => i.id)).toContain(all[0].id);
  expect((await mockRfq.list({ state: 'all', q: dept.name })).items.map((i) => i.id)).toContain(all[0].id);
  expect((await mockRfq.list({ state: 'all', q: 'zzz-no-such-request' })).items).toEqual([]);
});

test('the screen asks the server and no longer filters or counts the loaded rows (wiring)', () => {
  const s = read('screens/tickets-rfqs.ts');
  expect(s).toContain('serverFilter(chip)');
  expect(s).toContain('ticketsRfqApi().counts(');
  expect(s).toContain('this.counts?.filters');
  expect(s).not.toContain('matchesQuery(');
  expect(s).not.toContain('stripCounts(');
  expect(s).not.toContain('listTiles(');
  expect(s).not.toContain('data-rfq-loaded-only');
  const api = read('api/tickets-rfq.ts');
  expect(api).toContain('/counts');
  expect(api).toContain("'waiting'");
});
