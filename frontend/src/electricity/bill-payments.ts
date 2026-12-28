/** BILL-PAID-AMOUNT-2830: the payments of a bill on its page (electricity and water): the list, the question "how much was paid", and taking a payment back
 *  with a reason. Each page has one, says how to send, and is given the bill as it is afterwards. */
import { html, nothing, type ReactiveController, type ReactiveControllerHost, type TemplateResult } from 'lit';
import '../components/sw-checkbox';
import { checkedOf } from '../components/sw-checkbox-logic';
import '../components/sw-field';
import type { Bill } from '../api/electricity-billing';
import { after, agorot, expected, money, returnsText, type Payment, type Payments } from './bill-payments-text';
import { dayBody, dayField, dayOf, dayReady, earlyBox, isDayRefused, type Day } from './bill-day';
import { fmtDate, ils } from './elec-format';
import { alertBox, n } from './elec-ui';
import { markPaidNotice } from './paid-before-rows';
import type { PaidBefore } from './paid-before';
import { tr } from '../i18n/msg/electricity';

export interface PaidBody {
  at: string;
  reference: string;
  row_version: number;
  amount?: string;
  client_request_id?: string;
  /** BILL-DATES-CHECK-2830: the worker confirmed a day before the bill was issued */
  before_issue?: boolean;
}
/** `tell` (BILL-PAYMENT-TELL-2830): also send the residents of the bill a message; only when the worker chose it. */
export interface TakeBackBody {
  reason: string;
  row_version: number;
  tell?: boolean;
}
interface Paid {
  id: string;
  state: Bill['state'];
  issue_date?: string | null;
  row_version: number;
  paid: { at: string; reference: string | null } | null;
  payments?: Payments;
  paid_before_moved?: boolean;
  snapshot: { paid_before?: PaidBefore };
}
interface Calls {
  /** both write, and resolve when the page shows the bill as it is now */
  pay(body: PaidBody): Promise<void>;
  /** `payment` null: the mark that has no sum */
  takeBack(payment: string | null, body: TakeBackBody): Promise<void>;
  error(e: unknown): string;
  today(): string;
  /** a new id for one press */
  id(): string;
}
/** The button of a bill that waits for money, or that has some to give back; a server that takes no sum only marks. */
export const payLabel = (b: Pick<Paid, 'payments'>): string => (!b.payments ? tr('סימון כשולם') : b.payments.next === 'out' ? tr('רישום החזר') : tr('רישום תשלום'));
const SHOWN = 3; // payments of a bill that are seen at once; the card grows only when asked

export class PaymentWindow implements ReactiveController {
  private asks: '' | 'pay' | 'back' = '';
  private payment: Payment | null = null; // null while `back`: the mark without a sum
  private amount = '';
  private day: Day = dayOf('');
  private text = ''; // the reference, or the reason
  private tell = false; // off every time the question opens
  private press = '';
  private error = '';
  private busy = false;
  private all = false;

  constructor(private host: ReactiveControllerHost, private calls: Calls) {
    host.addController(this);
  }
  hostDisconnected() {
    this.close();
  }

  pay(b: Paid) {
    const sum = b.payments ? expected(b.payments) : 0;
    this.start('pay', null, sum ? money(sum) : '');
  }
  private start(asks: 'pay' | 'back', payment: Payment | null, amount = '') {
    Object.assign(this, { asks, payment, amount, day: dayOf(this.calls.today()), text: '', tell: false, press: this.calls.id(), error: '' });
    this.host.requestUpdate();
  }
  close() {
    this.asks = '';
    this.host.requestUpdate();
  }
  private set(change: Partial<{ amount: string; day: Day; text: string; all: boolean; tell: boolean }>) {
    Object.assign(this, change);
    this.host.requestUpdate();
  }

  /** `press` stays the same until the window closes: an answer that was lost is asked for again, and nothing is written twice. */
  private async send(run: () => Promise<void>) {
    if (this.busy) return;
    this.busy = true;
    this.error = '';
    this.host.requestUpdate();
    try {
      await run();
      this.close();
    } catch (e) {
      if (isDayRefused(e)) this.day = { ...this.day, refused: this.calls.error(e) };
      else this.error = this.calls.error(e);
    } finally {
      this.busy = false;
      this.host.requestUpdate();
    }
  }

  /** The card beside the bill: what was received, what is left, and every payment. Nothing before the first one. */
  card(b: Paid): TemplateResult | typeof nothing {
    const p = b.payments;
    if (!p || (!p.items.length && !b.paid)) return nothing;
    const items = this.all ? p.items : p.items.slice(-SHOWN);
    const row = (key: string, name: string, sum: string | null | undefined) => (sum && Number(sum) ? html`<dt>${name}</dt><dd data-payments-sum=${key}>${n(ils(sum))}</dd>` : nothing);
    return html`<div class="card" data-card="payments"><div class="hd"><b class="h3">${tr('תשלומים')}</b></div>
      <dl class="kv">${row('received', tr('התקבל'), p.received)}${row('credit_in', tr('ירדו בזכות'), p.credit_in)}${row('credit_out', tr('ירדו מחשבון אחר'), p.credit_out)}${row('left', tr('נשאר לתשלום'), p.left)}${row('over', tr('לזכות הלקוח'), p.over)}</dl>
      <div class="list">
        ${b.paid && !p.items.some((x) => !x.cancelled && x.bill_id === b.id)
          ? html`<div class="row" data-payment="mark"><div class="grow"><div class="b">${n(fmtDate(b.paid.at))}</div><div class="mut">${tr('סומן כשולם, הסכום לא נרשם')}</div></div>${this.backButton(null, fmtDate(b.paid.at))}</div>`
          : nothing}
        ${items.length < p.items.length ? html`<button type="button" class="btn ghost sm" data-payments-all @click=${() => this.set({ all: true })}>${tr('כל התשלומים ({n})', { n: p.items.length })}</button>` : nothing}
        ${items.map((x) => this.line(b, x))}
      </div>
      ${b.state === 'paid' && p.next === 'out' ? html`<sw-button size="sm" data-act="refund" @click=${() => this.pay(b)}>${tr('רישום החזר')}</sw-button>` : nothing}</div>`;
  }
  private line(b: Paid, x: Payment) {
    const gone = x.cancelled;
    const used = x.credit;
    const about = [used ? (x.direction === 'out' ? tr('ירדו מחשבון {no}', { no: used.number }) : tr('זכות מחשבון {no}', { no: used.number })) : x.direction === 'out' ? tr('החזר') : '', x.reference, x.by, x.bill_id === b.id ? '' : tr('בחשבון {no}', { no: x.number ?? '' })].filter(Boolean).join(' · ');
    return html`<div class="row" data-payment=${x.id} ?data-cancelled=${!!gone}><div class="grow"><div class="b">${gone ? html`<s>${n(ils(x.amount))}</s>` : n(ils(x.amount))} <span class="mut">${n(fmtDate(x.on))}</span></div>
        <div class="mut" data-content>${about}</div>${gone ? html`<div data-payment-reason data-content>${used ? tr('הזכות חזרה ב-{day}', { day: fmtDate(gone.at.slice(0, 10)) }) : tr('בוטל ב-{day}, {name}. הסיבה: {reason}', { day: fmtDate(gone.at.slice(0, 10)), name: gone.by, reason: gone.reason })}</div>` : nothing}</div>
      ${gone || used ? nothing : this.backButton(x, `${ils(x.amount)}, ${fmtDate(x.on)}`)}</div>`;
  }
  private backButton(x: Payment | null, what: string) {
    return html`<sw-button size="sm" data-payment-cancel description=${tr('ביטול התשלום: {what}', { what })} @click=${() => this.start('back', x)}>${tr('ביטול')}</sw-button>`;
  }

  dialogs(b: Paid): TemplateResult {
    const p = b.payments;
    const err = this.error ? alertBox('err', this.error) : nothing;
    const out = p?.next === 'out';
    const asksSum = !!p && expected(p) > 0; // nothing is left to pay, or a server that takes no sum: the mark alone
    const will = p && asksSum ? after(p, this.amount) : null;
    const heading = payLabel(b);
    const body = (): PaidBody => ({ ...dayBody(this.day, b.issue_date), reference: this.text.trim(), row_version: b.row_version, ...(asksSum ? { amount: money(agorot(this.amount) ?? 0), client_request_id: this.press } : {}) });
    const x = this.payment;
    const people = x?.direction === 'out' ? 0 : p?.tell_to ?? 0; // a refund was never confirmed to the resident as a payment of his
    return html`<elec-dialog heading=${heading} ?open=${this.asks === 'pay'} data-dialog="paid" @close=${() => this.close()}>
        ${b.paid_before_moved || p?.items.some((i) => !i.cancelled && i.bill_id === b.id) ? nothing : markPaidNotice(b.snapshot.paid_before)}<div class="form">
          ${asksSum
            ? html`<sw-field class="fld" label=${out ? tr('כמה הוחזר') : tr('כמה שולם')} unit="₪"><input class="ltr ${this.amount && !will ? 'err' : ''}" inputmode="decimal" autocomplete="off" data-amount aria-describedby="pay-will" .value=${this.amount} @input=${(e: Event) => this.set({ amount: (e.target as HTMLInputElement).value })} /></sw-field>`
            : nothing}
          ${dayField('pd', out ? tr('תאריך ההחזר') : tr('תאריך תשלום'), this.day, (day) => this.set({ day }))}
          <div class="fld"><label for="pr">${tr('אסמכתה (לא חובה)')}</label><input id="pr" class="ltr" maxlength="100" data-reference placeholder=${tr('לא חובה')} .value=${this.text} @input=${(e: Event) => this.set({ text: (e.target as HTMLInputElement).value })} /></div>
        </div>${earlyBox(this.day, b.issue_date, (day) => this.set({ day }))}
        ${asksSum ? html`<div id="pay-will" aria-live="polite" data-pay-will>${will ? (will.more ? alertBox('warn', will.text) : will.text) : tr('יש לכתוב סכום גדול מאפס, עד שתי ספרות אחרי הנקודה.')}</div>` : nothing}${err}
        <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy || !dayReady(this.day, b.issue_date) || (asksSum && !will)} @click=${() => void this.send(() => this.calls.pay(body()))}>${will?.more ? tr('רישום בכל זאת') : tr('שמירה')}</sw-button>
        <sw-button slot="actions" data-cancel @click=${() => this.close()}>${tr('ביטול')}</sw-button>
      </elec-dialog>
      <elec-dialog heading=${tr('ביטול תשלום')} ?open=${this.asks === 'back'} data-dialog="payment-cancel" @close=${() => this.close()}>
        <div>${x ? tr('{sum}, {day}. התשלום יישאר ברשימה כמבוטל, והסכום שנשאר לתשלום יחושב מחדש.', { sum: ils(x.amount), day: fmtDate(x.on) }) : tr('החשבון לא יהיה מסומן כשולם.')} ${tr('הדייר יראה שאישור התשלום בוטל, בלי הסיבה.')}</div>${x?.returns?.length ? html`<div data-returns>${alertBox('warn', html`${returnsText(x.returns).map((t) => html`<div>${t}</div>`)}`)}</div>` : nothing}
        <div class="fld"><label for="pcr">${tr('סיבת הביטול')}</label><textarea id="pcr" rows="2" maxlength="300" data-reason aria-required="true" placeholder=${tr('חובה')} .value=${this.text} @input=${(e: Event) => this.set({ text: (e.target as HTMLTextAreaElement).value })}></textarea></div>
        ${people ? html`<sw-checkbox data-tell label=${people === 1 ? tr('לשלוח לדייר הודעה שאישור התשלום בוטל') : tr('לשלוח ל-{n} דיירים הודעה שאישור התשלום בוטל', { n: people })} ?checked=${this.tell} @change=${(e: Event) => this.set({ tell: checkedOf(e) })}></sw-checkbox>` : nothing}${err}
        <sw-button variant="danger" slot="actions" data-confirm ?disabled=${this.busy || !this.text.trim()} @click=${() => void this.send(() => this.calls.takeBack(x?.id ?? null, { reason: this.text.trim(), row_version: b.row_version, ...(this.tell && people ? { tell: true } : {}) }))}>${tr('ביטול התשלום')}</sw-button>
        <sw-button slot="actions" data-cancel @click=${() => this.close()}>${tr('חזרה')}</sw-button>
      </elec-dialog>`;
  }
}

/** What the bill says was paid before it is not so any more: a payment was cancelled since. */
export const movedNotice = (b: Pick<Paid, 'paid_before_moved'>) =>
  b.paid_before_moved ? html`<div data-paid-moved>${alertBox('warn', tr('מאז שהחשבון הונפק השתנה מה ששולם על החשבון הקודם. הסכום הנכון הוא זה שבכרטיס התשלומים.'))}</div>` : nothing;
