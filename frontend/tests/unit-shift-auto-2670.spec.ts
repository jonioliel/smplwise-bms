import { test, expect } from '@playwright/test';
import { SH_KEYS, SH_TABLES } from '../src/i18n/shift-handover';
import { DELIVERY_ROWS, chosenNames, deliveryWhy, missingOf, outcomeText, pageOf, rowView, spanText, toggledIn, withEdits } from '../src/api/shift-delivery-logic';
import type { ShiftDeliveryConfig, ShiftDeliveryLast } from '../src/api/shift-handover';

// SHIFT-AUTO-2670 (node-only): the pure rules and the words of the "send the summary automatically" card. Fake data only.
//   npx playwright test -c playwright.unit.config.ts tests/unit-shift-auto-2670.spec.ts

const CFG: ShiftDeliveryConfig = { enabled: false, when: 'handover', at: '07:00', unattended: false, email_users: [], whatsapp_users: [] };
const PEOPLE = [{ id: 'a', name: 'דנה' }, { id: 'b', name: 'בן' }, { id: 'c', name: 'מיכל' }, { id: 'd', name: 'אבי' }];

test('what is missing follows the edits on the screen, not only what is saved', () => {
  expect(missingOf({ problems: ['shift_off', 'no_recipients'], email_ready: false }, CFG)).toEqual(['shift_off', 'no_recipients']);
  expect(missingOf({ problems: ['no_recipients'], email_ready: false }, withEdits(CFG, { email_users: ['a'] }))).toEqual(['email_not_configured']);
  expect(missingOf({ problems: ['no_recipients'], email_ready: false }, withEdits(CFG, { whatsapp_users: ['a'] }))).toEqual([]);
  expect(missingOf({ problems: [], email_ready: true }, withEdits(CFG, { email_users: ['a'] }))).toEqual([]);
});

test('the chosen people are named once each, whichever channel, and the rest counted', () => {
  expect(chosenNames(PEOPLE, CFG, 2, 'he')).toBe('לא נבחרו נמענים');
  expect(chosenNames(PEOPLE, { ...CFG, email_users: ['a'], whatsapp_users: ['a', 'b'] }, 2, 'he')).toBe('דנה, בן');
  expect(chosenNames(PEOPLE, { ...CFG, email_users: ['a', 'b', 'c'], whatsapp_users: ['d'] }, 2, 'en')).toBe('דנה, בן and 2 more');
});

test('a pick adds once and takes off', () => {
  expect(toggledIn(['a'], 'a', true)).toEqual(['a']);
  expect(toggledIn(['a', 'b'], 'a', false)).toEqual(['b']);
});

test('the last result in one line', () => {
  const last = (o: ShiftDeliveryLast['outcome'], c: Partial<ShiftDeliveryLast['counts']> = {}) => ({ outcome: o, counts: { sent: 0, waiting: 0, failed: 0, skipped: 0, ...c } });
  expect(outcomeText(last('planned', { sent: 2, waiting: 1, failed: 1, skipped: 2 }), 'he')).toBe('נשלח ל־2, ממתין ל־1, לא נשלח ל־3');
  expect(outcomeText(last('planned', { sent: 1 }), 'en')).toBe('sent to 1');
  expect(outcomeText(last('nobody'), 'he')).toBe('לא נשלח, איש לא עבד');
  expect(outcomeText(last('missed'), 'en')).toBe('not sent, the system was not running');
  expect(outcomeText(last('already_sent'), 'en')).toBe('handed over after its summary was sent');
});

test('a row taken by the pass this moment is being sent, not failed; every reason has words of its own', () => {
  expect(rowView({ status: 'failed', reason: 'claimed' }, 'he')).toEqual({ status: 'sending', tone: 'warn', detail: '' });
  expect(rowView({ status: 'sent', reason: null }, 'he')).toEqual({ status: 'sent', tone: 'ok', detail: '' });
  expect(rowView({ status: 'skipped', reason: 'not_permitted' }, 'he').detail).toBe('אין הרשאה לסיכום המשמרת');
  const other = deliveryWhy('a_reason_nobody_knows', 'he');
  for (const why of ['not_permitted', 'shift_off', 'nothing_to_show', 'no_user', 'no_address', 'no_consent', 'email_not_configured', 'delivery_off', 'not_chosen', 'send_hours', 'unknown_outcome',
    'internal', 'restart_before_send', 'channel_unavailable', 'connect', 'timeout']) {
    expect(deliveryWhy(why, 'he'), why).not.toBe(other);
    expect(deliveryWhy(why, 'en'), why).not.toMatch(/[֐-׿]/);
  }
});

test('the span is in the installation\'s zone', () => {
  expect(spanText({ from: '2026-10-12T04:00:00Z', to: '2026-10-12T12:00:00Z' }, 'Asia/Jerusalem', 'he')).toMatch(/07:00.*15:00/);
});

test('pages: never more rows than fit, a page past the end is the last one', () => {
  const rows = Array.from({ length: 13 }, (_x, i) => i);
  expect(pageOf(rows, 1)).toMatchObject({ page: 1, pages: 3 });
  expect(pageOf(rows, 1).rows).toHaveLength(DELIVERY_ROWS);
  expect(pageOf(rows, 9)).toEqual({ rows: [12], page: 3, pages: 3 });
  expect(pageOf([], 1)).toEqual({ rows: [], page: 1, pages: 1 });
});

test('every text has its English', () => {
  for (const k of SH_KEYS) expect(SH_TABLES.en[k], k).toBeTruthy();
});
