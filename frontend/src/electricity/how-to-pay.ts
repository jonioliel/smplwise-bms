/**
 * RESIDENT-BILLS-UI-2800: how a resident pays a bill, as the management writes it once in the billing settings (<elec-settings-business>): ordered
 * details and free words, every field optional. The residents' page shows them on a bill that is not paid. Plain logic: what the form holds, what a
 * save sends, and which address may be a payment link - one the residents' page shows too (resident/base.ts `noticeAddress`).
 */
import { ApiError } from '../api/client';
import type { HowToPay, PayConfirm, PayMove } from '../api/electricity-billing';

/** The fields and how long each may be; the server holds the same limits. */
export const HOW_FIELDS = { payee: 100, bank: 60, branch: 20, account: 40, phone: 40, link: 200, text: 500 } as const;
export type HowField = keyof typeof HOW_FIELDS;
export type HowForm = Record<HowField, string>;
const KEYS = Object.keys(HOW_FIELDS) as HowField[];

const pick = (of: (k: HowField) => string): HowForm => Object.fromEntries(KEYS.map((k) => [k, of(k)])) as HowForm;
export const blankHow = (): HowForm => pick(() => '');
/** null: a server that does not know these fields; the screen leaves them out. */
export const howFormOf = (saved: HowToPay | undefined): HowForm | null => (saved ? pick((k) => saved[k]) : null);

/** The part of a save: nothing when nothing changed, so that a save of another setting never touches the payment details. `ask`, `was`: what a change
 *  of them takes (PAY-DETAILS-CONFIRM-2800), as chosen and as saved. */
export function howBody(form: HowForm | null, saved: HowToPay | undefined, ask?: PayConfirm, was?: PayConfirm): { how_to_pay?: HowForm; pay_confirm?: PayConfirm } {
  if (!form || !saved) return {};
  const next = pick((k) => form[k].trim());
  return { ...(KEYS.some((k) => next[k] !== saved[k]) ? { how_to_pay: next } : {}), ...(was && ask !== was ? { pay_confirm: ask } : {}) };
}

/** The question of a save that changes where the customers pay (409): what to show, and what to send back when it is confirmed. null: another answer. */
export function payAsk(err: unknown): { changes: PayMove[]; confirm: string } | null {
  if (!(err instanceof ApiError) || err.code !== 'pay_details_need_confirm') return null;
  const { changes, confirm } = (err.body.details ?? {}) as { changes?: PayMove[]; confirm?: unknown };
  return Array.isArray(changes) && changes.length && typeof confirm === 'string' && confirm ? { changes, confirm } : null;
}

// i18n-keep-start: the bill document is issued in Hebrew (the names on it, as on the PDF)
/** The names on the paper of an electricity bill, as the settings and the page of the resident name them (pay-change-words.ts, resident/bills.ts). */
export const PAPER_NAMES: Record<HowField, string> = { payee: 'למי משלמים', bank: 'בנק', branch: 'סניף', account: 'חשבון בנק', link: 'קישור לתשלום', phone: 'טלפון לבירורים', text: '' };
// i18n-keep-end

/** BILL-PAPER-HOW-TO-PAY-2800: what a bill says about how to pay, from what was sealed into it on the day it was issued: where to transfer, then the
 *  payment site and whom to ask, then the free words. An empty field is not named; null: the bill was issued without any. */
export function paperPay(sealed: Partial<HowForm> | null | undefined): { rows: [HowField, string][][]; text: string } | null {
  const of = (k: HowField): string => { const v: unknown = sealed?.[k]; return typeof v === 'string' ? v : ''; };
  const lines: HowField[][] = [['payee', 'bank', 'branch', 'account'], ['link', 'phone']];
  const rows = lines.map((l) => l.filter(of).map((k): [HowField, string] => [k, of(k)])).filter((l) => l.length);
  return rows.length || of('text') ? { rows, text: of('text') } : null;
}

/** Empty, or an https address of a named site: no name or password before the site, plain characters only (a site in another script in its `xn--` form). */
export const payLinkOk = (v: string): boolean =>
  !v || (v.length <= HOW_FIELDS.link && /^https:\/\/([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z0-9]([a-z0-9-]*[a-z0-9])?(:\d{1,5})?([/?#][\x21-\x7e]*)?$/i.test(v) && !/[<>"'`{}\\^|]/.test(v));
