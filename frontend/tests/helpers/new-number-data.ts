import type { Page, Route } from '@playwright/test';
import type { BillsNewNumber } from '../../src/api/resident-bills';

// RESIDENT-BILLS-PHONE-OK-2800: the answers of the server about the bills of the days before a new number, by its contract. Invented data only.
export const newNumber = (over: Partial<BillsNewNumber> = {}): BillsNewNumber => ({
  card_id: 'c', revision: 7, rule: 'office', state: 'waiting', opens_on: null, changed_at: '2026-12-01T08:00:00Z', changed_by: 'מנהלת לדוגמה', number: '02', number_before: '01', said_at: null, said_by: null,
  receives_bills: true, bills: { count: 2, first: '2026-10-01', last: '2026-11-30' }, may_confirm: true, may_withdraw: false, why_not: null, ...over,
});
export const SAID: Partial<BillsNewNumber> = { state: 'confirmed', said_at: '2026-12-22T09:00:00Z', said_by: 'מנהל לדוגמה', may_confirm: false, may_withdraw: true };

/** The same number on the resident's card, in the week the management watches it. `closed`: this person may not open what was closed. */
export const watchOf = (n: BillsNewNumber, closed = false) => ({ changed_at: n.changed_at, until: '2026-12-30T08:00:00Z', changed_by_you: false, same_person_at: n.said_at, ...(closed ? { closed } : {}) });

export interface NumberServer { calls: string[]; now: BillsNewNumber; refuse?: { status: number; code: string; user_message: string }; slow: Promise<unknown>[]; lost?: boolean; slowWrite?: Promise<unknown>; closed?: boolean }
/** The three routes: reading, the word, and taking it back. `refuse`: the next write, or every reading when it is 403 / 404 / 500. `slow`: what the
 *  next readings wait for, each with the state of the moment it was asked in. `lost`: the next write is written, and its answer does not arrive.
 *  `slowWrite`: what the answer of the next write waits for, after it was written. The word of the watch week has `refuse` too. */
export async function serveNumber(page: Page, over: Partial<BillsNewNumber> = {}): Promise<NumberServer> {
  const s: NumberServer = { calls: [], now: newNumber(over), slow: [] };
  const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
  await page.route('**/api/v1/resident-bills/new-number/**', async (route) => {
    const req = route.request();
    const [, id = '', what] = /new-number\/([^/]+)(?:\/(\w+))?$/.exec(new URL(req.url()).pathname) ?? [];
    s.calls.push(what ? `${what} ${id} ${req.postData() ?? ''}` : `read ${id}`);
    const no = s.refuse;
    if (no && (what || no.status !== 409)) {
      if (no.status === 409) delete s.refuse;
      return json(route, { code: no.code, user_message: no.user_message, retryable: false, correlation_id: '', details: {} }, no.status);
    }
    if (what) s.now = { ...s.now, revision: s.now.revision + 1, ...(what === 'confirm' ? SAID : { state: 'withdrawn', said_at: null, may_confirm: true, may_withdraw: false }) };
    const answer = { ...s.now, card_id: id };
    if (what && s.lost) {
      s.lost = false;
      return route.abort('connectionreset');
    }
    await (what ? s.slowWrite : s.slow.shift());
    return json(route, answer);
  });
  // the word of the watch week, which every manager of the residents has
  await page.route('**/api/v1/tenants/cards/*/same-person', (route) => {
    s.calls.push('same-person');
    const no = s.refuse;
    if (no?.status === 409) {
      delete s.refuse;
      return json(route, { code: no.code, user_message: no.user_message, retryable: false, correlation_id: '', details: {} }, 409);
    }
    s.now = { ...s.now, ...SAID, revision: s.now.revision + 1 };
    return json(route, { revision: s.now.revision, number_watch: watchOf(s.now) });
  });
  return s;
}
