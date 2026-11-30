import { test, expect } from '@playwright/test';
import { vatDeletable, vatRows } from '../src/electricity/vat-rows';
import { appendPage, foldRefresh, olderThan } from '../src/water/alert-pages';
import { mockBackend } from '../src/api/electricity-billing-mock';

// UTIL-FOLLOWUPS-2580: the screen side of the review follow-ups (docs/review/DEEP-REVIEW-2570-COMMS-UTILITIES.md).
//  - CU2-28 b: the VAT card hid a scheduled future rate (it showed `items.slice(1)` "until" the previous item, so the scheduled rate was
//    nowhere and the rate in force read as ending), and offered no way to delete a wrongly typed rate;
//  - CU2-27 b: the water alert log is read in server pages; "older alerts" appends, a poll folds its re-read into what is loaded.
// Fails before the change (the modules do not exist; the mock has no deleteVat), passes after.

const rate = (id: string, from: string, pct: string, used = true) => ({ id, effective_from: from, rate_percent: pct, used });

test.describe('VAT card rows', () => {
  test('a scheduled rate is shown and the rate in force does not "end"', () => {
    const items = [rate('v3', '2027-01-01', '19', false), rate('v2', '2025-01-01', '18'), rate('v1', '2013-06-02', '17')];
    const r = vatRows(items, items[1]);
    expect(r.current?.id).toBe('v2');
    expect(r.scheduled.map((v) => v.id)).toEqual(['v3']);
    expect(r.past.map((v) => [v.id, v.until])).toEqual([['v1', '2024-12-31']]);
  });

  test('several scheduled rates read nearest first; history newest first, each until the next newer one', () => {
    const items = [rate('a', '2013-06-02', '17'), rate('b', '2028-01-01', '20', false), rate('c', '2025-01-01', '18'), rate('d', '2027-01-01', '19', false), rate('e', '2010-01-01', '16')];
    const r = vatRows(items, items[2]);
    expect(r.scheduled.map((v) => v.id)).toEqual(['d', 'b']);
    expect(r.past.map((v) => [v.id, v.until])).toEqual([['a', '2024-12-31'], ['e', '2013-06-01']]);
  });

  test('no rate in force yet: every rate is scheduled; across a month and a leap day the "until" is the day before', () => {
    expect(vatRows([rate('x', '2027-01-01', '18', false)], null).scheduled.map((v) => v.id)).toEqual(['x']);
    const r = vatRows([rate('n', '2028-03-01', '19'), rate('o', '2020-01-01', '17')], rate('n', '2028-03-01', '19'));
    expect(r.past[0].until).toBe('2028-02-29');
  });

  test('only a rate the server marked unused may be deleted (an older server without the flag: never)', () => {
    expect(vatDeletable(rate('u', '2027-01-01', '19', false))).toBe(true);
    expect(vatDeletable(rate('u', '2025-01-01', '18', true))).toBe(false);
    expect(vatDeletable({ id: 'o', effective_from: '2025-01-01', rate_percent: '18' })).toBe(false);
  });

  test('the demo backend: a scheduled rate is listed, not in force; an unused one is deleted, a used one refused', async () => {
    const after = await mockBackend.addVat('19', '2030-01-01');
    expect(after.current?.effective_from).toBe('2025-01-01');
    const added = after.items.find((v) => v.effective_from === '2030-01-01')!;
    expect(added.used).toBe(false);
    const left = await mockBackend.deleteVat(added.id);
    expect(left.items.some((v) => v.id === added.id)).toBe(false);
    await expect(mockBackend.deleteVat('v2')).rejects.toMatchObject({ status: 409, code: 'tariff_in_use' });
  });
});

const row = (id: string, at: string) => ({ id, opened_at: at });

test.describe('water alert log pages', () => {
  test('the order is opened_at then id, both descending', () => {
    expect(olderThan(row('a', '2026-10-01T00:00:00Z'), row('b', '2026-10-02T00:00:00Z'))).toBe(true);
    expect(olderThan(row('a', '2026-10-02T00:00:00Z'), row('b', '2026-10-02T00:00:00Z'))).toBe(true);
    expect(olderThan(row('c', '2026-10-02T00:00:00Z'), row('b', '2026-10-02T00:00:00Z'))).toBe(false);
  });

  test('"older alerts" appends without drawing a row twice', () => {
    const loaded = [row('3', '2026-10-03T00:00:00Z'), row('2', '2026-10-02T00:00:00Z')];
    expect(appendPage(loaded, [row('2', '2026-10-02T00:00:00Z'), row('1', '2026-10-01T00:00:00Z')]).map((e) => e.id)).toEqual(['3', '2', '1']);
  });

  test('a poll keeps the older rows already loaded beyond what one read returns', () => {
    const loaded = [row('5', '2026-10-05T00:00:00Z'), row('4', '2026-10-04T00:00:00Z'), row('3', '2026-10-03T00:00:00Z'), row('2', '2026-10-02T00:00:00Z')];
    const fresh = [row('6', '2026-10-06T00:00:00Z'), row('5', '2026-10-05T00:00:00Z')];
    expect(foldRefresh(loaded, 'old-cursor', fresh, 'fresh-cursor')).toEqual({ items: [fresh[0], fresh[1], loaded[1], loaded[2], loaded[3]], cursor: 'old-cursor' });
    // the read covered everything loaded (or the log ends): it replaces, with its own cursor
    expect(foldRefresh(loaded.slice(0, 2), 'old', fresh, null)).toEqual({ items: fresh, cursor: null });
    expect(foldRefresh(loaded.slice(0, 2), 'old', fresh, 'next')).toEqual({ items: fresh, cursor: 'next' });
  });
});
