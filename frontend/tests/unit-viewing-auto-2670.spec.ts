import { test, expect } from '@playwright/test';
import type { DeliveryAnswer, DeliveryLogRow } from '../src/api/insights';
import { LOG_REASONS, reasonWords } from '../src/insights/model';
import { lastMonthText, retryMonths, toggledIn, unknownMonths, viewingTestError } from '../src/insights/viewing-delivery-logic';

// SHIFT-AUTO-2670 (second part): the rules of the camera viewing report's part of the monthly delivery card.
const row = (o: Partial<DeliveryLogRow>): DeliveryLogRow => ({ id: 'x', month: '2026-09', document: 'building', channel: 'email', recipient: 'a', recipient_kind: 'user', status: 'failed', reason: 'auth',
  attempts: 4, at: null, retryable: true, late: false, ...o });
const answer = (o: { on?: boolean; viewing?: boolean | null; log?: DeliveryLogRow[]; last?: DeliveryAnswer['last']; vlast?: DeliveryAnswer['last'] }): DeliveryAnswer => ({
  config: { enabled: o.on ?? false } as DeliveryAnswer['config'], problems: [], email_ready: true, recipients: [], ineligible: 0, held_sections: [], planned_month: null, last: o.last ?? null, log: o.log ?? [],
  last_test: null, addresses: [], next_send: null, can_enable: true, me_email: null, certificate_available: false, can_certificate: false,
  viewing: o.viewing === null ? null : { enabled: o.viewing ?? false, users: [], problems: [], recipients: [], ineligible: 0, last: o.vlast ?? null, last_test: null, next_send: null },
});

test('a month is offered again only for a document that is on', () => {
  const log = [row({ document: 'viewing', month: '2026-09' }), row({ month: '2026-08' }), row({ month: '2026-07', retryable: false })];
  expect(retryMonths(answer({ on: true, viewing: true, log }))).toEqual(['2026-09', '2026-08']);
  expect(retryMonths(answer({ on: false, viewing: true, log }))).toEqual(['2026-09']);
  expect(retryMonths(answer({ on: true, viewing: false, log }))).toEqual(['2026-08']);
  expect(retryMonths(answer({ on: false, viewing: null, log }))).toEqual([]);
});

test('reports that may not have arrived are counted per month, both documents together', () => {
  const last = { month: '2026-09', counts: { failed: 2 }, unknown: 2 };
  expect(unknownMonths(answer({ on: true, viewing: true, last, vlast: { ...last, unknown: 1 } }))).toEqual([{ month: '2026-09', n: 3 }]);
  expect(unknownMonths(answer({ on: true, viewing: true, last, vlast: { ...last, month: '2026-08', unknown: 1 } }))).toEqual([{ month: '2026-09', n: 2 }, { month: '2026-08', n: 1 }]);
  expect(unknownMonths(answer({ on: false, viewing: null, last }))).toEqual([]);
});

test('a pick is added once and taken off again', () => {
  expect(toggledIn(['a'], 'b')).toEqual(['a', 'b']);
  expect(toggledIn(['a', 'b'], 'a')).toEqual(['b']);
});

test('every refusal of a test and both new reasons have words in both languages', () => {
  for (const c of ['rate_limited', 'no_address', 'email_not_configured', 'viewing_not_permitted', 'viewing_too_large']) expect(viewingTestError(c)).toBe(c);
  for (const c of ['forbidden', null, 7, undefined]) expect(viewingTestError(c)).toBe('failed');
  for (const r of ['viewing_not_permitted', 'viewing_too_large']) {
    expect(LOG_REASONS as readonly string[]).toContain(r);
    for (const lang of ['he', 'en'] as const) expect(reasonWords(r, lang)).not.toBe(reasonWords('something-new', lang));
  }
});

test('the last month says what was sent and what may not have arrived', () => {
  expect(lastMonthText(null)).toBe('דוח הצפייה עדיין לא נשלח'); // not the building report's own "no report yet", two lines below it
  expect(lastMonthText({ month: '2026-09', counts: { sent: 3 }, unknown: 0 })).toContain('3 נשלחו');
  expect(lastMonthText({ month: '2026-09', counts: { sent: 1, failed: 1 }, unknown: 1 })).toContain('1 אולי לא הגיעו');
});
