import { test, expect } from '@playwright/test';
import { posterAfterMade, posterNotice } from '../src/tenants/invite-logic';
import { en } from '../src/i18n/lang/en/i18n/msg/tenants-link';

// TENANTS-LOBBY-POSTER-WARNING-2750: the link dialog's warning about old lobby posters stays until a manager marks the posters replaced
// (the review of TENANTS-LOBBY-QR-2750, L1-3, owner answer 2a) - a poster made here moves the line's date and keeps the warning; the new
// texts have their English. Node only; invented sample data only.
//   npx playwright test -c playwright.unit.config.ts tests/unit-tenants-lobby-poster-warning-2750.spec.ts

const STALE = { code: 'PRD-NEW', since: '2026-12-19T09:00:00Z', last_made_at: '2026-12-18T09:00:00Z', stale: true };
const TEXTS: Record<string, string> = {
  'הקישור הוחלף. כרזות עם קוד קודם כבר לא פותחות דבר.': 'The link was replaced. Posters with an earlier code open nothing.',
  'סימון שהוחלפו': 'Mark replaced',
  'סימון שהכרזות הוחלפו': 'Mark the posters replaced',
  'סמנו רק אחרי שכרזה עם הקוד {code} תלויה בכל כניסה של הבניין. האזהרה תיעלם לכל המנהלים, והסימון יירשם ביומן.':
    'Mark only once a poster with code {code} hangs at every entrance of the building. The warning goes for every manager, and the mark is logged.',
  'סימון': 'Mark',
};

test('a poster made on the screen moves the date and keeps the warning', () => {
  const after = posterAfterMade(STALE, '2026-12-20T10:00:00Z');
  expect(after).toEqual({ ...STALE, last_made_at: '2026-12-20T10:00:00Z' });
  expect(posterNotice(after).kind).toBe('stale');
  expect(STALE.last_made_at).toBe('2026-12-18T09:00:00Z'); // the line read before is not changed in place
  const current = { ...STALE, stale: false };
  expect(posterNotice(posterAfterMade(current, '2026-12-20T10:00:00Z')).kind).toBe('current');
});

test('the new texts have their English, with the same places for values', () => {
  const pack = en as Record<string, string>;
  for (const [he, english] of Object.entries(TEXTS)) {
    expect(pack[he], he).toBe(english);
    expect(english.match(/\{\w+\}/g) ?? [], he).toEqual(he.match(/\{\w+\}/g) ?? []);
  }
  // the warning no longer names "the last poster": a poster made after the replacement does not end it
  expect(pack['הקישור הוחלף אחרי הכרזה האחרונה ({d}). כרזות שהודפסו לפני כן כבר לא פותחות דבר.']).toBeUndefined();
});
