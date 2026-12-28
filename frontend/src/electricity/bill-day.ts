/** BILL-DATES-CHECK-2830: the day of "sent" and of a payment. A day that has not come is refused by the server, which knows the day of the site, and the reason stands
 *  by the field. A day before the bill was issued may be true (somebody paid ahead), so the worker confirms it here. */
import { html, nothing } from 'lit';
import '../components/sw-checkbox';
import { checkedOf } from '../components/sw-checkbox-logic';
import { ApiError } from '../api/client';
import { dateInputLang } from '../api/day-format';
import { fmtDate, isIsoDate } from './elec-format';
import { tr } from '../i18n/msg/electricity';

export interface Day {
  date: string;
  /** the worker confirmed a day before the issue; another day has to be confirmed again */
  early: boolean;
  /** why the server refused the day */
  refused: string;
}
export const dayOf = (date: string): Day => ({ date, early: false, refused: '' });
export const isDayRefused = (e: unknown): boolean => e instanceof ApiError && e.body.code.startsWith('bill_day_');

const isEarly = (d: Day, issued: string | null | undefined): boolean => isIsoDate(d.date) && !!issued && d.date < issued;
/** Whether it may be sent; and what goes with it. */
export const dayReady = (d: Day, issued: string | null | undefined): boolean => isIsoDate(d.date) && !d.refused && (d.early || !isEarly(d, issued));
export const dayBody = (d: Day, issued: string | null | undefined) => ({ at: d.date, ...(isEarly(d, issued) ? { before_issue: d.early } : {}) });

export const dayField = (id: string, label: string, d: Day, set: (d: Day) => void) => html`<div class="fld"><label for=${id}>${label}</label>
  <input id=${id} type="date" lang=${dateInputLang()} class="ltr ${isIsoDate(d.date) && !d.refused ? '' : 'err'}" data-date aria-invalid=${isIsoDate(d.date) && !d.refused ? 'false' : 'true'} aria-describedby="${id}-why" .value=${d.date} @change=${(e: Event) => set(dayOf((e.target as HTMLInputElement).value))} />
  <div class="msg" id="${id}-why" role="alert" data-day-refused ?hidden=${!d.refused}>${d.refused}</div></div>`;

export const earlyBox = (d: Day, issued: string | null | undefined, set: (d: Day) => void) =>
  isEarly(d, issued)
    ? html`<sw-checkbox data-day-early label=${tr('התאריך מוקדם מיום ההנפקה, {day}. לרשום אותו בכל זאת', { day: fmtDate(issued as string) })} ?checked=${d.early} @change=${(e: Event) => set({ ...d, early: checkedOf(e) })}></sw-checkbox>`
    : nothing;
