/**
 * CUSTOMER-CARD-2780: the way to "replacing the customer" of a unit. The dialog itself is `<customer-turnover-dialog>` (./turnover-dialog.ts,
 * the row CUSTOMER-TURNOVER-UI-2780), fetched when it is opened. It holds both sides, so its button is only for
 * whoever manages the residents of the building and the accounts and the bills.
 */
import { html, nothing } from 'lit';
import '../components/sw-icon';
import { energyAccess } from '../electricity/access';
import { tr } from '../i18n/msg/customer-card';

export const canTurnover = (residents: boolean): boolean => {
  const energy = energyAccess();
  return residents && energy.manage && energy.bills;
};

export const turnoverKey = (press: () => void, mini = false) => html`<button type="button" class="pill ${mini ? 'mini' : ''}" data-turnover @click=${press}><sw-icon name="users" size="15"></sw-icon>${tr('החלפת לקוח')}</button>`;
/** The same key where a customer is one line: its icon, named by whom it replaces. */
export const turnoverIcon = (name: string, press: () => void) => html`<button type="button" class="pill mini swap" data-turnover aria-label=${tr('החלפת הלקוח {name}', { name })} title=${tr('החלפת הלקוח {name}', { name })} @click=${press}><sw-icon name="users" size="16"></sw-icon></button>`;

/** The key of another form that goes on in the turnover: it takes the place of that form's own save. */
export const turnoverNext = (press: () => void) => html`<button type="button" class="pill primary" data-to-turnover @click=${press}><sw-icon name="users" size="16"></sw-icon>${tr('המשך להחלפת לקוח')}</button>`;

/** Back in that form: the unit has its new customer, and the person still has no card. */
export const turnoverDone = () => html`<div class="full note-box saved" role="status" data-turned><sw-icon name="check" size="16"></sw-icon><span>${tr('ההחלפה נשמרה. נשאר ליצור את כרטיס הדייר.')}</span></div>`;

/** What was typed in another form about whoever comes in, so that it is not typed twice. `startsOn` is a day (YYYY-MM-DD) or ''. */
export interface TurnoverStart {
  name?: string;
  phone?: string;
  startsOn?: string;
  kind?: 'person' | 'company';
  taxId?: string;
  email?: string;
}

/** What was done in the dialog, told when it closes: '' when it was only closed. */
export type TurnoverEnd = '' | 'saved' | 'undone';
const ends = new WeakMap<EventTarget, { end: TurnoverEnd; next: string }>();
interface Done {
  kind?: TurnoverEnd;
  turnover?: { next?: { id: string | null } | null };
}

/**
 * The dialog over a unit and the customer who leaves it. It stays open with its result after it saved, so whoever opened it reads again only
 * when it closes: a unit or a customer that changed under it would start it over. `unitId`: a unit, a floor, or one stay of the customer (the id
 * of his holding). `at: 'undo'`: a turnover that was made before, on the question before its undo. `next`: the customer who came in ('' when nobody did).
 */
export function turnoverDialog(o: { unitId: string; customerId: string; start?: TurnoverStart; at?: 'undo' | ''; close: (end: TurnoverEnd, next: string) => void }) {
  if (!o.unitId || !o.customerId) return nothing;
  void import('./turnover-dialog');
  return html`<customer-turnover-dialog .unitId=${o.unitId} .customerId=${o.customerId} .start=${o.start ?? null} .at=${o.at ?? ''} .open=${true}
    @done=${(e: CustomEvent<Done | undefined>) => { e.stopPropagation(); if (e.currentTarget) ends.set(e.currentTarget, { end: e.detail?.kind ?? 'saved', next: e.detail?.turnover?.next?.id ?? '' }); }}
    @close=${(e: Event) => { const did = e.currentTarget ? ends.get(e.currentTarget) : undefined; o.close(did?.end ?? '', did?.next ?? ''); }}></customer-turnover-dialog>`;
}
