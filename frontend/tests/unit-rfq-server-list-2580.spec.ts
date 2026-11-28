import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RFQ_FILTERS } from '../src/api/tickets-rfq';
import { mockRfq, resetDemoRfq } from '../src/api/tickets-rfq-mock';
import { countRfqs, inFilter, serverFilter, stripCounts } from '../src/tickets/rfq-model';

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
  resetDemoRfq();
  const one = await mockRfq.list({ state: 'all', limit: 1 });
  const c = await mockRfq.counts();
  expect(c.filters.all).toBe((await mockRfq.list({ state: 'all' })).items.length);
  expect(c.filters.all).toBeGreaterThanOrEqual(one.items.length);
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
