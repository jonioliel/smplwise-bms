import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { leftAfter } from '../src/public-ticket/rfq/rfq-upload';
import type { PayClaim } from '../src/api/tickets-dashboard';
import { lateClaimRows } from '../src/tickets/overview-model';
import { changedDates, editOffered, eventLine, isoToLocal, linkNote, refusalKey } from '../src/tickets/rfq-model';
import { RFQ_TEXT_EN_KEYS, RFQ_TEXT_KEYS } from '../src/tickets/rfq-text';

// FIX-TK5-2573 (deep review 2.57.3 TICKETS, fifth pass): TK5-03 (the board's revoked link + "new link"), TK5-04 (a late approved demand
// on the overview), TK5-05 (the RFQ edit sends only what changed), TK5-06 (the address-driven department change), TK5-07 (the vendor's
// question with files that failed half-way), TK5-09 (the RFQ page's files card), TK5-10 (a late answer of the previous request).
//   npx playwright test -c playwright.unit.config.ts tests/unit-tickets-tk5-2573.spec.ts

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src');
const read = (f: string) => readFileSync(path.join(SRC, f), 'utf8');
const method = (src: string, head: string): string => {
  const i = src.indexOf(head);
  expect(i, head).toBeGreaterThan(-1);
  const next = src.indexOf('\n  private ', i + head.length);
  return src.slice(i, next === -1 ? undefined : next);
};

// ---------------------------------------------------------------- TK5-05

test('TK5-05: an untouched date is never sent again; a changed one is', () => {
  const d = { due_at: '2026-12-03T10:00:00Z', work_from: '2026-11-20T22:00:00Z', work_to: '2026-11-27T22:00:00Z' };
  const due = isoToLocal(d.due_at);
  const form = { dueDate: due.date, dueTime: due.time, from: isoToLocal(d.work_from).date, to: isoToLocal(d.work_to).date };
  expect(changedDates(d, form)).toEqual({}); // before the fix the dialog sent all three - after an award: 409 rfq_field_locked
  const later = changedDates(d, { ...form, dueDate: '2026-12-10' });
  expect(Object.keys(later)).toEqual(['due_at']); // only the deadline: the window that already began is not validated again
  expect(Object.keys(changedDates(d, { ...form, to: '2026-12-01' }))).toEqual(['work_to']);
  expect(changedDates({ due_at: null, work_from: null, work_to: null }, { dueDate: '', dueTime: '', from: '', to: '' })).toEqual({});
});

test('TK5-05: "Edit" is offered only while the dialog has a field the server lets change', () => {
  for (const s of ['draft', 'sent', 'collecting', 'due_passed'] as const) expect(editOffered(s), s).toBe(true);
  for (const s of ['awarded', 'ordered', 'closed', 'cancelled'] as const) expect(editOffered(s), s).toBe(false);
  const board = read('tickets/rfq-board.ts');
  expect(board).toContain('...changedDates(d, e)');
  expect(board).not.toMatch(/due_at: localToIso\(e\.dueDate/);
  expect(board).toContain("if (d.can.edit && editOffered(d.state)) out.push({ key: 'edit'");
});

// ---------------------------------------------------------------- TK5-03

test('TK5-03: the board says a vendor\'s link was revoked (and why) or expired; nothing for a live link or a vendor reached by hand', () => {
  const v = (state: string, link: Record<string, unknown> | null) => ({ state, link }) as never;
  expect(linkNote(v('sent', { state: 'revoked', revoked_reason: 'contact_changed' }))).toEqual({ kind: 'revoked', why: 'contact_changed' });
  expect(linkNote(v('opened', { state: 'revoked', revoked_reason: 'manual' }))).toEqual({ kind: 'revoked', why: 'manual' });
  expect(linkNote(v('quoted', { state: 'revoked', revoked_reason: 'resent' }))).toEqual({ kind: 'revoked', why: null });
  expect(linkNote(v('sent', { state: 'expired' }))).toEqual({ kind: 'expired', why: null });
  expect(linkNote(v('sent', { state: 'live' }))).toBeNull();
  expect(linkNote(v('sent', { state: 'none' }))).toBeNull();
  expect(linkNote(v('removed', { state: 'revoked', revoked_reason: 'removed' }))).toBeNull();
  expect(linkNote(v('sent', null))).toBeNull();
});

test('TK5-03: the new link is a vendor-menu action behind the server flag, with its words, refusals and timeline line (he + en)', () => {
  const keys = ['newLink', 'newLinkTitle', 'newLinkQ', 'newLinkDone', 'linkRevoked', 'linkExpired', 'linkWhy_contact_changed', 'linkWhy_manual',
    'linkWhy_module_key', 'remindNoLink', 'ev_link_new', 'err_link_live', 'err_vendor_manual', 'err_link_no_channel', 'err_vendor_state',
    'err_code_channel_unavailable'];
  expect(RFQ_TEXT_KEYS).toEqual(expect.arrayContaining(keys));
  expect(RFQ_TEXT_EN_KEYS).toEqual(expect.arrayContaining(keys));
  for (const c of ['link_live', 'vendor_manual', 'link_no_channel', 'vendor_state', 'code_channel_unavailable']) expect(refusalKey(c)).toBe(`err_${c}`);
  const ev = { id: 1, kind: 'link_new', at: '2026-11-29T10:00:00Z', vendor_id: 'v1', actor: { kind: 'user', name: 'x' }, data: { generation: 2 } };
  expect(eventLine(ev as never, () => 'קירור', (m) => String(m)).key).toBe('ev_link_new');
  const board = read('tickets/rfq-board.ts');
  expect(board).toContain("next: { kind: 'newlink', v }");
  expect(board).toContain('!!v.can.new_link && !!ticketsRfqApi().newLink');
  expect(read('api/tickets-rfq.ts')).toContain('/link/new`');
  // a removed vendor is not offered in the picker again (the server refuses the same contact: 409 vendor_duplicate)
  expect(board).toContain('const have = new Set(d.vendors.map((v) => v.contact.id));');
});

// ---------------------------------------------------------------- TK5-04 / TK5-06

const claim = (over: Partial<PayClaim>): PayClaim => ({ id: 'c1', kind: 'claim', ticket: { id: 't1', number: 1043, title: 'מזגן' }, department_id: 'd',
  vendor: 'קירור', since: '2026-11-21T08:00:00Z', instalment_index: 0, due_date: '2026-11-25', late: true, amount_minor: 300000, currency: 'ILS', ...over });

test('TK5-04: a late approved demand is a row of the "overdue" card (it opens the ticket); a demand on time is not', () => {
  const now = new Date('2026-11-29T12:00:00');
  const rows = lateClaimRows([claim({}), claim({ id: 'c2', late: false, due_date: '2026-12-05' }), claim({ id: 'c3', due_date: null, late: false })], now);
  expect(rows.map((r) => r.id)).toEqual(['t1']);
  expect(rows[0]).toMatchObject({ kind: 'pay', ref: '#1043', rfq: false, who: 'קירור', tone: 'bad', since: '2026-11-25' });
  expect(lateClaimRows([claim({ due_date: '2026-11-28' })], now)[0].tone).toBe('warn'); // late by one day
  const ov = read('screens/tickets-overview.ts');
  expect(ov).toContain('lateClaimRows(this.payments.claims.items, this.now)');
  expect(ov).toContain('const pyBad = !!this.payments?.overdue.count || !!this.payments?.claims.late;');
});

test('TK5-06: the address-driven department change resets what the chips reset (one resetView, the payments included)', () => {
  const ov = read('screens/tickets-overview.ts');
  const will = method(ov, '  protected willUpdate(changed: PropertyValues<this>): void {');
  expect(will).toContain('this.resetView();');
  const reset = method(ov, '  private resetView(): void {');
  for (const f of ['this.payments = null;', 'this.paymentsFailed = false;', 'this.expanded = new Set();', 'this.summary = null;']) expect(reset).toContain(f);
  expect(method(ov, '  private setDept(id: string): void {')).toContain('this.resetView();');
});

// ---------------------------------------------------------------- TK5-07

test('TK5-07: after a refused file only the files NOT stored stay to try again; a busy server keeps the refused one', () => {
  const f = (n: string) => ({ name: n }) as File;
  const files = [f('a.jpg'), f('b.jpg'), f('c.jpg')];
  expect(leftAfter(files, 3, false)).toEqual([]); // all stored
  expect(leftAfter(files, 1, false).map((x) => x.name)).toEqual(['c.jpg']); // a stored, b refused (by content): c stays
  expect(leftAfter(files, 1, true).map((x) => x.name)).toEqual(['b.jpg', 'c.jpg']); // busy: b may pass in a moment
  expect(leftAfter(files, 0, false).map((x) => x.name)).toEqual(['b.jpg', 'c.jpg']);
  expect(leftAfter(files, -1, false)).toHaveLength(3); // the link is gone: nothing changes (the page ends)
});

test('TK5-07: one question per text - the same request id on a repeated press, the remaining files to the SAME question, the text kept', () => {
  const up = read('public-ticket/rfq/rfq-upload.ts');
  expect(up).toContain("rawCall(host.creds, 'POST', '/t/api/rfq/message', { text, client_request_id: qRid })");
  expect(up).toContain('qRid = qRid ?? newRequestId();');
  expect(up).toContain('await send(host, files, { message_id: qMid })');
  expect(up).not.toContain("} else qText = '';"); // before the fix: the text cleared, every file kept
  expect(up).toContain("if (all.length > room) problem = 'full';"); // the picker's cut is said
});

// ---------------------------------------------------------------- TK5-09 / TK5-10

test('TK5-09: the RFQ page builds its files card once per answer and releases the replaced card\'s blob addresses', () => {
  const page = read('public-ticket/rfq/rfq-page.ts');
  expect(page).toContain('this.filesEl(v.rfq.attachments)');
  expect(page).not.toContain("filesCard(v.rfq.attachments, this.creds, 'rfq', this.lang)");
  expect(page).toContain('if (this.files) releaseFiles(this.files.el);');
  const files = read('public-ticket/rfq/rfq-files.ts');
  expect(files).toContain('URL.revokeObjectURL(u)');
  expect(files).toContain('urls.push(u);');
});

test('TK5-10: a write still in flight when another request is opened never puts the old request back (run / add vendors / code switch)', () => {
  const board = read('tickets/rfq-board.ts');
  const run = method(board, '  private async run(');
  expect(run).toContain('const asked = this.rfqId;');
  expect(run.match(/if \(!stillOn\(asked, this\.rfqId\)\) return false;/g)?.length).toBe(2);
  expect(run.indexOf('if (!stillOn(asked, this.rfqId)) return false;')).toBeLessThan(run.indexOf('if (d) this.d = d;'));
  expect(method(board, '  private async addVendors(')).toContain('if (!stillOn(asked, this.rfqId)) return;');
  expect(method(board, '  private async setCode(')).toContain('if (!stillOn(asked, this.rfqId)) return;');
  expect(method(board, '  protected willUpdate(')).toContain('this.dlg = null;');
});

// ---------------------------------------------------------------- review 6 (R6MT-01 / R6MT-06)

test('R6MT-01: the request schedule says the work order moved to another vendor; the timeline names the release (he + en)', () => {
  expect(RFQ_TEXT_KEYS).toEqual(expect.arrayContaining(['trmGone', 'trmGoneSub', 'ev_award_released']));
  expect(RFQ_TEXT_EN_KEYS).toEqual(expect.arrayContaining(['trmGone', 'trmGoneSub', 'ev_award_released']));
  const ev = { id: 1, kind: 'award_released', at: '2026-11-29T10:00:00Z', vendor_id: 'v1', actor: { kind: 'system', name: '' }, data: { award_id: 'a1' } };
  expect(eventLine(ev as never, () => 'קירור', (m) => String(m)).key).toBe('ev_award_released');
  expect(read('tickets/rfq-terms.ts')).toContain("${t.gone ? html`<div class=\"banner warn\" role=\"status\" data-terms-gone>");
});

test('R6MT-06: under a company whose amounts include VAT the person\'s switch is not offered - the directory says it follows the company', () => {
  const dir = read('tickets/contacts-directory.ts');
  expect(dir).toContain("return co?.vat_default === 'included' ? co.display_name : null;");
  expect(dir).toContain("ct('ctVatFromCompany', { name: this.companyIncludesVat(d) ?? '' })");
  expect(read('tickets/cost-text.ts')).toContain('ctVatFromCompany:');
  expect(read('i18n/lang/en/tickets/cost-text.ts')).toContain('ctVatFromCompany:');
});
