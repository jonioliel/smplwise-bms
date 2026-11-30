import { test, expect } from '@playwright/test';
import { dateInZone, foldInZone, instantInZone, minuteInZone, repeatedInstants, wallRanges } from '../src/api/recordings';
import { keptFold, repeatedHourChoice } from '../src/screens/repeated-hour';

// PLAYBACK-DST-2580 (follow-up of FIX-VIDEO2-2570 VD2-04): the screens whose time model is a minute of the local day can name the
// second occurrence of the hour the autumn clock change repeats - IANA zone + fold, never a fixed offset. Node only.
//   npx playwright test -c playwright.unit.config.ts tests/unit-playback-dst-2580.spec.ts
// Asia/Jerusalem 2026: the clocks go back on Sunday 25.10 at 02:00 (+03:00) to 01:00 (+02:00) = 2026-10-24T23:00:00Z, so 01:30 is
// 22:30Z (first) and 23:30Z (second). Europe/London 2026: back on 25.10 at 02:00 BST to 01:00 GMT = 01:00Z.

const IL = 'Asia/Jerusalem';
const iso = (d: Date) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');

test('the repeated hour has two instants; an ordinary time and the spring gap have none', () => {
  expect(repeatedInstants('2026-10-25', 90, IL)?.map(iso)).toEqual(['2026-10-24T22:30:00Z', '2026-10-24T23:30:00Z']);
  expect(repeatedInstants('2026-10-25', 60, IL)?.map(iso)).toEqual(['2026-10-24T22:00:00Z', '2026-10-24T23:00:00Z']);
  expect(repeatedInstants('2026-10-25', 120, IL), '02:00 happens once (after the change)').toBeNull();
  expect(repeatedInstants('2026-10-25', 30, IL)).toBeNull();
  expect(repeatedInstants('2026-10-26', 90, IL), 'the day after').toBeNull();
  expect(repeatedInstants('2026-03-27', 150, IL), 'a spring-gap time is not repeated').toBeNull();
  expect(repeatedInstants('2026-10-25', 90, 'Europe/London')?.map(iso)).toEqual(['2026-10-25T00:30:00Z', '2026-10-25T01:30:00Z']);
  expect(repeatedInstants('2026-10-25', 90, 'UTC')).toBeNull();
});

test('fold picks the occurrence; without fold the old answer stays; an instant knows its fold', () => {
  expect(iso(instantInZone('2026-10-25', 90, IL, 0))).toBe('2026-10-24T22:30:00Z');
  expect(iso(instantInZone('2026-10-25', 90, IL, 1))).toBe('2026-10-24T23:30:00Z');
  expect(iso(instantInZone('2026-10-25', 90.5, IL, 1))).toBe('2026-10-24T23:30:30Z');
  expect(instantInZone('2026-10-25', 90, IL).getTime(), 'no fold = unchanged').toBe(instantInZone('2026-10-25', 90, IL, foldInZone(instantInZone('2026-10-25', 90, IL), IL)).getTime());
  expect(iso(instantInZone('2026-10-25', 615, IL, 1)), 'an ordinary time ignores fold').toBe('2026-10-25T08:15:00Z');
  expect(iso(instantInZone('2026-06-21', 615, IL, 0))).toBe('2026-06-21T07:15:00Z');
  for (const [at, fold] of [['2026-10-24T22:30:00Z', 0], ['2026-10-24T23:30:00Z', 1], ['2026-10-24T23:59:59Z', 1], ['2026-10-24T22:59:59Z', 0], ['2026-10-25T00:00:00Z', 0], ['2026-06-21T07:15:00Z', 0]] as const) {
    expect(foldInZone(new Date(at), IL), at).toBe(fold);
    // the round trip: wall minute + fold back to the same instant
    const d = new Date(at);
    expect(iso(instantInZone(dateInZone(d, IL), minuteInZone(d, IL), IL, fold))).toBe(at);
  }
});

test('a recording across the autumn change is two wall ranges, not a range to midnight', () => {
  // 01:40 (first) -> 01:20 (second)
  expect(wallRanges(new Date('2026-10-24T22:40:00Z'), new Date('2026-10-24T23:20:00Z'), IL)).toEqual([[100, 120], [60, 80]]);
  // an ordinary file, and one that ends at local midnight
  expect(wallRanges(new Date('2026-06-21T07:00:00Z'), new Date('2026-06-21T08:00:00Z'), IL)).toEqual([[600, 660]]);
  expect(wallRanges(new Date('2026-06-21T20:30:00Z'), new Date('2026-06-21T21:00:00Z'), IL)).toEqual([[1410, 1440]]);
  // a file inside the first occurrence and one inside the second stay one range each
  expect(wallRanges(new Date('2026-10-24T22:10:00Z'), new Date('2026-10-24T22:50:00Z'), IL)).toEqual([[70, 110]]);
  expect(wallRanges(new Date('2026-10-24T23:10:00Z'), new Date('2026-10-24T23:50:00Z'), IL)).toEqual([[70, 110]]);
});

test('the screens choice: both occurrences with the zone own offset name, kept only inside the repeated hour', () => {
  const c = repeatedHourChoice('2026-10-25', 90, IL, 1);
  expect(c?.fold).toBe(1);
  expect(c?.options.map((o) => [o.fold, iso(o.at), o.offset])).toEqual([[0, '2026-10-24T22:30:00Z', 'GMT+3'], [1, '2026-10-24T23:30:00Z', 'GMT+2']]);
  expect(repeatedHourChoice('2026-10-25', 615, IL, 0)).toBeNull();
  expect(repeatedHourChoice('', 90, IL, 0)).toBeNull();
  expect(keptFold('2026-10-25', 100, IL, 1)).toBe(1);
  expect(keptFold('2026-10-25', 130, IL, 1), 'out of the repeated hour = the first (the only) occurrence').toBe(0);
  expect(keptFold('2026-10-25', 100, IL, 0)).toBe(0);
});
