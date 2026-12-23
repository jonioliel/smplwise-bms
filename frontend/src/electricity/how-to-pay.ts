/**
 * RESIDENT-BILLS-UI-2800: how a resident pays a bill, as the management writes it once in the billing settings (<elec-settings-business>): ordered
 * details and free words, every field optional. The residents' page shows them on a bill that is not paid. Plain logic: what the form holds, what a
 * save sends, and which address may be a payment link - one the residents' page shows too (resident/base.ts `noticeAddress`).
 */
import type { HowToPay } from '../api/electricity-billing';

/** The fields and how long each may be; the server holds the same limits. */
export const HOW_FIELDS = { payee: 100, bank: 60, branch: 20, account: 40, phone: 40, link: 200, text: 500 } as const;
export type HowField = keyof typeof HOW_FIELDS;
export type HowForm = Record<HowField, string>;
const KEYS = Object.keys(HOW_FIELDS) as HowField[];

const pick = (of: (k: HowField) => string): HowForm => Object.fromEntries(KEYS.map((k) => [k, of(k)])) as HowForm;
export const blankHow = (): HowForm => pick(() => '');
/** null: a server that does not know these fields; the screen leaves them out. */
export const howFormOf = (saved: HowToPay | undefined): HowForm | null => (saved ? pick((k) => saved[k]) : null);

/** The part of a save: nothing when nothing changed, so that a save of another setting never touches the payment details. */
export function howBody(form: HowForm | null, saved: HowToPay | undefined): { how_to_pay?: HowForm } {
  if (!form || !saved) return {};
  const next = pick((k) => form[k].trim());
  return KEYS.some((k) => next[k] !== saved[k]) ? { how_to_pay: next } : {};
}

/** Empty, or an https address of a named site: no name or password before the site, plain characters only (a site in another script in its `xn--` form). */
export const payLinkOk = (v: string): boolean =>
  !v || (v.length <= HOW_FIELDS.link && /^https:\/\/([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z0-9]([a-z0-9-]*[a-z0-9])?(:\d{1,5})?([/?#][\x21-\x7e]*)?$/i.test(v) && !/[<>"'`{}\\^|]/.test(v));
