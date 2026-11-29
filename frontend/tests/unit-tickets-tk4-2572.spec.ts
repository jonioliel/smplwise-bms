import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { RfqView } from '../src/public-ticket/api';
import { freshDraft, quoteWire, switchCurrency } from '../src/public-ticket/rfq/rfq-state';
import type { RfqInstalment } from '../src/api/tickets-rfq';
import { writeThenRead } from '../src/tickets/late-answer';
import { claimDueDays } from '../src/tickets/overview-model';
import { instalmentOffers } from '../src/tickets/rfq-terms-model';

// FIX-TK4-2572 (deep review 2.57.2 TICKETS, fourth pass): TK4-02 (the due day on the board's demand row), TK4-03 (the vendor's rate
// in the wrong currency), TK4-04 (the request screen and the new paid rule), TK4-05 (a stored message reported "failed").
//   npx playwright test -c playwright.unit.config.ts tests/unit-tickets-tk4-2572.spec.ts

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src');
const read = (f: string) => readFileSync(path.join(SRC, f), 'utf8');

const LIMITS = { lines: 30, description: 500, note: 2000, vendor_ref: 64, message: 2000, decline_reason: 500, max_total_minor: 100_000_000 };
const view = (form: Partial<NonNullable<RfqView['form']>>): Pick<RfqView, 'form' | 'rfq' | 'quote' | 'time_zone'> => ({
  form: { currencies: ['ILS', 'USD'], allowed_kinds: ['labor', 'parts'], vat: { exempt: false, rate_bp: 1800, default: 'excluded' },
    labor_rate_minor: 5000, limits: LIMITS, ...form },
  quote: null, time_zone: 'Asia/Jerusalem',
});

// ---------------------------------------------------------------- TK4-03

test('TK4-03: the first quote form opens in the currency of the vendor\'s rate, with the rate in it', () => {
  const v = view({ currency: 'USD' });
  const d = freshDraft(v);
  expect(d.form.currency).toBe('USD'); // before the fix: ILS (the first currency) with "50" in the rate field
  expect(d.form.lines[0].kind).toBe('labor');
  expect(d.form.lines[0].rate).toBe('50');
  d.form.lines[0].hours = '2';
  expect(quoteWire(d, v, 'crid-1').currency).toBe('USD');
});

test('TK4-03: another currency clears the pre-filled rate; coming back offers it again; a typed rate is never touched', () => {
  const v = view({ currency: 'USD' });
  const d = freshDraft(v);
  switchCurrency(d, v, 'ILS');
  expect(d.form.currency).toBe('ILS');
  expect(d.form.lines[0].rate).toBe('');
  switchCurrency(d, v, 'USD');
  expect(d.form.lines[0].rate).toBe('50');
  d.form.lines[0].rate = '180';
  switchCurrency(d, v, 'ILS');
  expect(d.form.lines[0].rate).toBe('180');
});

test('TK4-03: an older server without `form.currency` keeps the old behaviour (the first currency, the rate pre-filled)', () => {
  const d = freshDraft(view({}));
  expect(d.form.currency).toBe('ILS');
  expect(d.form.lines[0].rate).toBe('50');
  const none = freshDraft(view({ currency: 'ILS', labor_rate_minor: null }));
  expect(none.form.lines[0].rate).toBe('');
});

// ---------------------------------------------------------------- TK4-04

const inst = (over: Partial<RfqInstalment>): RfqInstalment => ({ index: 0, kind: 'advance', amount_minor: 30000, percent_bp: 3000, due: 'date',
  date: '2026-12-05', days: null, demand: null, ...over });
const demand = (status: 'open' | 'paid' | 'cancelled') => ({ id: 'd1', status, amount_minor: 30000, currency: 'ILS', due_date: '2026-12-05',
  created_at: '2026-11-20T08:00:00Z', paid_at: null, cancelled_at: null, revision: 1 });
const can = { demand: true, move: true };

test('TK4-04: an instalment paid by the vendor\'s demand shows paid and offers no demand, no "paid", no date change', () => {
  const o = instalmentOffers(inst({ settled: 'paid' }), can);
  expect(o).toEqual({ settled: 'paid', create: false, paid: false, cancel: false, move: false });
  // the stale open manager demand of an instalment after the first: no "paid" any more, it may still be cancelled
  const stale = instalmentOffers(inst({ settled: 'paid', demand: demand('open') }), can);
  expect(stale).toEqual({ settled: 'paid', create: false, paid: false, cancel: true, move: false });
});

test('TK4-04: in payment (the vendor\'s demand approved, not paid): no second demand, no "paid"; its date may still move', () => {
  expect(instalmentOffers(inst({ settled: 'in_payment' }), can)).toEqual({ settled: 'in_payment', create: false, paid: false, cancel: false, move: true });
});

test('TK4-04: nothing settled - the RFQPAY2 actions as before; the manager\'s own paid demand shows its own chip only', () => {
  expect(instalmentOffers(inst({}), can)).toEqual({ settled: null, create: true, paid: false, cancel: false, move: true });
  expect(instalmentOffers(inst({ demand: demand('open') }), can)).toEqual({ settled: null, create: false, paid: true, cancel: true, move: true });
  expect(instalmentOffers(inst({ demand: demand('paid'), settled: 'paid' }), can)).toEqual({ settled: null, create: false, paid: false, cancel: false, move: false });
  expect(instalmentOffers(inst({ settled: undefined }), { demand: false, move: false })).toEqual({ settled: null, create: false, paid: false, cancel: false, move: false });
});

// ---------------------------------------------------------------- TK4-05

test('TK4-05 writeThenRead: a stored write whose re-read failed answers the fallback; a failed write throws and reads nothing', async () => {
  const kept = { id: 'A', shown: true };
  expect(await writeThenRead(async () => 'stored', async () => { throw new Error('network'); }, () => kept)).toBe(kept);
  expect(await writeThenRead(async () => 'stored', async () => ({ id: 'A', shown: false }), () => kept)).toEqual({ id: 'A', shown: false });
  let reread = false;
  await expect(writeThenRead(async () => { throw new Error('refused'); }, async () => { reread = true; return kept; }, () => kept)).rejects.toThrow('refused');
  expect(reread).toBe(false);
});

// ---------------------------------------------------------------- TK4-02

test('TK4-02 claimDueDays: the days from the board\'s today to the instalment\'s due day', () => {
  expect(claimDueDays('2026-12-05', '2026-12-04')).toBe(1);
  expect(claimDueDays('2026-12-01', '2026-12-04')).toBe(-3);
  expect(claimDueDays('2026-12-04', '2026-12-04')).toBe(0);
  expect(claimDueDays(null, '2026-12-04')).toBeNull();
  expect(claimDueDays(undefined, '2026-12-04')).toBeNull();
});

// ---------------------------------------------------------------- the wiring

test('the screens use the helpers (the wiring)', () => {
  const conv = read('tickets/conversation-tab.ts');
  const send = conv.slice(conv.indexOf('private async send('), conv.indexOf('private onKey('));
  expect(send).toContain('writeThenRead(post, () => ticketsApi().get(id)');
  expect(send).not.toMatch(/await api\.vendorMessage\(id, plan\.text\);\s*return ticketsApi\(\)\.get\(id\)/);
  const terms = read('tickets/rfq-terms.ts');
  const draft = terms.slice(terms.indexOf('private async sendDraft('), terms.indexOf('private done('));
  expect(draft).toContain('writeThenRead(');
  expect(draft).toContain('this.draftSent = {');
  expect(terms).toContain('t.draft && !this.draftSent[draftKey(a, t)]');
  expect(terms).toContain('instalmentOffers(it,');
  expect(terms).toContain('data-settled=${settled}');
  const page = read('public-ticket/rfq/rfq-page.ts');
  expect(page).toContain('switchCurrency(d, v, (e.target as HTMLSelectElement).value)');
  expect(page).not.toContain('newLine(k, s)');
  const ov = read('screens/tickets-overview.ts');
  expect(ov).toContain('claimDueDays(x.due_date, p.today)');
});
