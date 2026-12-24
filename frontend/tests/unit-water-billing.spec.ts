import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';
import { accountChip, billHead, fmtIls, fmtM3, fmtVolume, linesByComponent, priceIncVat, snoozeLabel, snoozeProblem, snoozeUntil, toMinutes } from '../src/water/billing-format';
import { wt } from '../src/water/i18n';
import type { BillLine, BillState } from '../src/api/water-billing';

// CR-WATER78 slice 3 (section 16): the water billing screens' pure helpers - node only, no browser, no network.

test('m3 has three decimals, litres under one m3, money in shekels', () => {
  expect(fmtM3('36')).toBe('36.000');
  expect(fmtM3(null)).toBe('-');
  expect(fmtVolume('0.250')).toEqual({ value: '250', unit: 'ליטר' });
  expect(fmtVolume('1.5')).toEqual({ value: '1.500', unit: 'מ״ק' });
  expect(fmtIls('649.95')).toBe('649.95\u00a0₪');
  expect(fmtIls(undefined)).toBe('');
});

test('account chip: paused wins, then a stale meter, else active', () => {
  expect(accountChip({ status: 'paused', stale_meters: [{ meter_id: 'a', name: 'x' }] }).label).toBe('מושהה');
  expect(accountChip({ status: 'active', stale_meters: [{ meter_id: 'a', name: 'x' }] })).toEqual({ label: 'מונה לא מדווח', cls: 'c-warn' });
  expect(accountChip({ status: 'active', stale_meters: [] }).cls).toBe('c-ok');
});

test('snooze labels and end times as the mockup shows them', () => {
  expect([15, 60, 240, 1440, 4320].map(snoozeLabel)).toEqual(['15 ד׳', 'שעה', '4 שעות', 'יממה', '3 ימים']);
  const now = new Date('2026-11-10T06:45:00Z'); // 08:45 in Israel (winter time; no DST change in the next 3 days)
  expect(snoozeUntil(now, 60)).toBe('09:45');
  expect(snoozeUntil(now, 1440)).toBe('מחר 08:45');
  expect(snoozeUntil(now, 3 * 1440)).toBe('3 ימים, 08:45');
  expect(toMinutes(4, 'hour')).toBe(240);
  expect(toMinutes(1, 'day')).toBe(1440);
});

test('snooze settings checks mirror the server', () => {
  expect(snoozeProblem({ durations: [15, 60, 240, 1440], default: 60, max: 10080 })).toBeNull();
  expect(snoozeProblem({ durations: [15, 60], default: 45, max: 10080 })).toContain('ברירת המחדל');
  expect(snoozeProblem({ durations: [15, 20000], default: 15, max: 10080 })).toContain('מהמקסימום');
  expect(snoozeProblem({ durations: [], default: 15, max: 10080 })).not.toBeNull();
});

test('bill lines split into water and sewage; price including VAT', () => {
  const line = (component: 'water' | 'sewage'): BillLine => ({ component, label_he: '', from: '2026-09-01', to: '2026-09-30', m3: '36.000', price_entered: '10.2', price_mode: 'ex_vat',
    unit_price_ex_vat: '10.2', amount_ex_vat: '367.20', vat_rate_percent: '18', vat_amount: '66.10', total: '433.30' });
  const s = linesByComponent([line('water'), line('sewage'), line('water')]);
  expect([s.water.length, s.sewage.length]).toEqual([2, 1]);
  expect(priceIncVat('10.20', '5.10', 'ex_vat', '18')).toBe(18.05);
  expect(priceIncVat('10.20', '0', 'inc_vat', null)).toBe(10.2);
  expect(priceIncVat('10.20', '5.10', 'ex_vat', null)).toBeNull();
});

test('the formula editor: signed terms to the AST and back (the losses account), a share stays unsupported', async () => {
  const { astOf, termsOf, isLate } = await import('../src/water/billing-format');
  const loss = { op: '-', args: [{ op: '-', args: [{ m: 'main' }, { m: 'a' }] }, { m: 'b' }] };
  expect(termsOf(loss)).toEqual([{ sign: 1, meter_id: 'main' }, { sign: -1, meter_id: 'a' }, { sign: -1, meter_id: 'b' }]);
  expect(astOf(termsOf(loss)!)).toEqual(loss);
  expect(termsOf({ op: '+', args: [{ m: 'x' }, { op: '-', args: [{ m: 'y' }, { m: 'z' }] }] })).toEqual([{ sign: 1, meter_id: 'x' }, { sign: 1, meter_id: 'y' }, { sign: -1, meter_id: 'z' }]);
  expect(termsOf({ op: '*', args: [{ n: '0.5' }, { m: 'x' }] })).toBeNull();
  expect(astOf([{ sign: -1, meter_id: 'a' }])).toBeNull(); // a plus term is needed
  expect(astOf([{ sign: -1, meter_id: 'a' }, { sign: 1, meter_id: 'b' }, { sign: 1, meter_id: 'b' }, { sign: 1, meter_id: '' }])).toEqual({ op: '-', args: [{ m: 'b' }, { m: 'a' }] });
  expect(isLate({ state: 'sent', due_date: '2026-10-01' }, '2026-10-23')).toBe(true);
  expect(isLate({ state: 'paid', due_date: '2026-10-01' }, '2026-10-23')).toBe(false);
  expect(isLate({ state: 'issued', due_date: '2026-10-30' }, '2026-10-23')).toBe(false);
});

// WATER-BILL-WORDS-2800
test('the head of a bill on the screen follows its state, also when the server sent no title', () => {
  const head = (state: BillState, number: string | null, doc?: { title_he?: string; subtitle_he?: string }) => billHead({ state, number }, doc);
  expect(head('issued', 'W-1', { title_he: 'חשבון צריכת מים ודרישת תשלום', subtitle_he: 'אינו חשבונית מס' })).toEqual({ title: 'חשבון צריכת מים ודרישת תשלום', note: 'אינו חשבונית מס', number: 'W-1', state: '' });
  expect(head('paid', 'W-1', { title_he: 'חשבון סופי לצריכת מים ודרישת תשלום' })).toEqual({ title: 'חשבון סופי לצריכת מים ודרישת תשלום', note: '', number: 'W-1', state: '' });
  for (const state of ['issued', 'sent', 'paid'] as const) expect(head(state, 'W-1'), state).toEqual({ title: 'חשבון צריכת מים ודרישת תשלום', note: '', number: 'W-1', state: '' });
  expect(head('void', 'W-1')).toEqual({ title: 'חשבון צריכת מים ודרישת תשלום', note: '', number: 'W-1', state: 'בוטל' });
  expect(head('draft', null)).toEqual({ title: 'טיוטת חשבון', note: '', number: '', state: 'טיוטה' });
  expect(head('issued', 'W-1', { title_he: 'כותרת של גרסה אחרת' }).title, 'a title this version does not know stays as it was sealed').toBe('כותרת של גרסה אחרת');
});

test('the words of the head are the words the server seals (services/water_billing.py): another wording there would leave an English screen in Hebrew', () => {
  const py = readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../smplwise_vms/backend/smplwise/services/water_billing.py'), 'utf-8');
  const sealed = /"title_he": "([^"]+)" if final else "([^"]+)", "subtitle_he": "([^"]+)"/.exec(py)?.slice(1);
  expect(sealed).toEqual([wt('docFinal', undefined, 'he'), wt('docBill', undefined, 'he'), wt('docNote', undefined, 'he')]);
});
