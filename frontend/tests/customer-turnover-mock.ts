import type { Page, Route } from '@playwright/test';
import { demoTurnovers, type DemoState } from '../src/customer-card/turnover-demo';
import type { TurnoverAsk, TurnoverSaveAsk, TurnoverSource } from '../src/api/customer-turnover';
import { ADMIN } from './page-access-fixtures';
import { installPageAccessMock, type Person } from './page-access-mock';

/**
 * CUSTOMER-TURNOVER-UI-2780: the server of the browser specs. The routes of the contract, answered by the same examples as the design preview
 * (invented people only), so a built page is looked at and not only the development server. `source` can be changed before a call; `fail`
 * answers a refusal once: `fail['save'] = { status: 409, code: 'turnover_changed', ... }`.
 */
export interface Refusal {
  status: number;
  code: string;
  user_message: string;
  details?: Record<string, unknown>;
}
type Call = 'card' | 'customers' | 'people' | 'holders' | 'link' | 'preview' | 'save' | 'list' | 'undo' | 'bill';
export interface TurnoverMock {
  source: TurnoverSource;
  /** What each call was sent, in order. */
  sent: { call: Call; body?: unknown }[];
  fail: Partial<Record<Call, Refusal>>;
  /** Hold the answers of a call until it is released. */
  hold: Partial<Record<Call, Promise<void>>>;
}
export const TODAY = '2026-12-22';
export const PERMISSIONS = ['tenants.view', 'tenants.manage', 'energy.view', 'energy.manage', 'energy.bills', 'water.view', 'water.manage', 'water.bills'];

export async function installTurnoverMock(page: Page, state: DemoState = 'preview', opts: { lang?: 'he' | 'en'; person?: Person } = {}): Promise<TurnoverMock> {
  const person = opts.person ?? { permissions: [...new Set([...ADMIN, ...PERMISSIONS])] };
  await page.clock.setFixedTime(new Date(`${TODAY}T10:00:00+02:00`));
  await installPageAccessMock(page, { lang: opts.lang ?? 'he', person });
  const st: TurnoverMock = { source: demoTurnovers(state), sent: [], fail: {}, hold: {} };
  const answer = async (route: Route, call: Call, run: () => Promise<unknown>, status = 200) => {
    const body = route.request().postDataJSON() as unknown;
    st.sent.push({ call, ...(body ? { body } : {}) });
    await st.hold[call];
    const no = st.fail[call];
    if (no) {
      delete st.fail[call];
      return route.fulfill({ status: no.status, contentType: 'application/json', body: JSON.stringify({ code: no.code, user_message: no.user_message, details: no.details ?? {}, correlation_id: 'test' }) });
    }
    return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(await run()) });
  };
  await page.route(/\/api\/v1\/tenants\/units\/[^/]+\/cards/, (r) => answer(r, 'people', async () => ({ unit: {}, cards: await st.source.people('u412') })));
  await page.route(/\/api\/v1\/(energy|infra\/water)\/accounts\/[^/]+\/bills$/, (r) => {
    const id = new URL(r.request().url()).pathname.split('/').at(-2) ?? '';
    const { period } = r.request().postDataJSON() as { period: { from: string; to: string } };
    return answer(r, 'bill', () => st.source.bill({ medium: r.request().url().includes('/water/') ? 'water' : 'energy', id }, period), 201);
  });
  await page.route(/\/api\/v1\/customers\/units\//, (r) => answer(r, 'holders', async () => {
    const [customer = null, ...also] = await st.source.holders('u412');
    return { customer, holding: null, others: also.length, also, bills: null, use: {}, meters: [], before: null };
  }));
  await page.route(/\/api\/v1\/customers(?!\/units\/)(\/|\?|$)/, (r) => {
    const [, id = '', part = '', turnover = '', last = ''] = new URL(r.request().url()).pathname.replace(/^.*\/api\/v1\//, '').split('/');
    const post = r.request().method() === 'POST';
    const body = () => r.request().postDataJSON() as TurnoverSaveAsk;
    if (!id) return answer(r, 'customers', async () => ({ items: await st.source.customers() }));
    if (!part) return answer(r, 'card', () => st.source.card(id));
    if (part === 'contacts') return answer(r, 'link', () => st.source.link(id, (body() as unknown as { card_id: string }).card_id));
    if (part === 'turnovers' && turnover === 'preview') return answer(r, 'preview', () => st.source.preview(id, body() as TurnoverAsk));
    if (part === 'turnovers' && last === 'undo') return answer(r, 'undo', () => st.source.undo(id, turnover));
    if (part === 'turnovers' && post) return answer(r, 'save', () => st.source.save(id, body()), 201);
    if (part === 'turnovers') return answer(r, 'list', async () => ({ items: await st.source.list(id) }));
    return r.fallback();
  });
  return st;
}
/** The address of the dialog, over the customer card's mockup page. */
export const TURNOVER = '/mockup/customer-card/card?who=c2&unit=u412&dlg=turnover';
/** The same, opened from a form that already knows something about who enters. */
export const turnoverFrom = (start: { name?: string; phone?: string; starts?: string }): string => `${TURNOVER}&${new URLSearchParams(start).toString()}`;
