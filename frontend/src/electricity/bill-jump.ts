/** BILL-JUMP-REMOVE-2800: a false jump of a meter is taken off a draft, or put back. One window, opened from the issue dialog of the electricity and the
 * water bill; when it closes, the issue dialog is there again with what is left to decide on. The server has every limit; here only what a person sees. */
import { html, nothing, type ReactiveController, type ReactiveControllerHost, type TemplateResult } from 'lit';
import '../components/sw-field';
import { alertBox, n } from './elec-ui';
import { REASON_MAX, type BeforeIssue } from './before-issue';
import { dayText, jumpText, unitOf, type Medium } from './before-issue-text';
import { f2, ilsOr } from './elec-format';
import { tr } from '../i18n/msg/electricity';

export interface JumpChange {
  meter_id: string;
  at: string;
  /** null: put back */
  amount: string | null;
  reason: string;
}
type Line = BeforeIssue['readings'][number];
type Gone = BeforeIssue['removed'][number];
interface After {
  amount: string;
  total: string;
}
interface Calls {
  preview(c: JumpChange): Promise<After>;
  /** writes, and resolves when the page shows the bill as it is now */
  save(c: JumpChange): Promise<void>;
  error(e: unknown): string;
}

const PAUSE_MS = 400; // after the last key: the server computes the whole bill for every amount

export class JumpWindow implements ReactiveController {
  private line: Line | null = null;
  private gone: Gone | null = null;
  private amount = '';
  private reason = '';
  private after: After | null = null;
  private error = '';
  private busy = false;
  private timer = 0;
  private asked = 0;
  private running: Promise<void> = Promise.resolve();

  constructor(private host: ReactiveControllerHost, private medium: Medium, private calls: Calls) {
    host.addController(this);
  }
  hostDisconnected() {
    this.close();
  }

  get open(): boolean {
    return !!(this.line ?? this.gone);
  }
  takeOff(line: Line) {
    this.start(line, null, line.take_off ?? '');
  }
  putBack(gone: Gone) {
    this.start(null, gone, '');
  }
  private start(line: Line | null, gone: Gone | null, amount: string) {
    Object.assign(this, { line, gone, amount, reason: '', after: null, error: '' });
    this.host.requestUpdate();
    this.look();
  }
  close() {
    window.clearTimeout(this.timer);
    this.asked++;
    Object.assign(this, { line: null, gone: null });
    this.host.requestUpdate();
  }

  private get change(): JumpChange {
    const { meter, at } = (this.line ?? this.gone) as Line | Gone;
    return { meter_id: meter.id, at, amount: this.gone ? null : this.amount.trim(), reason: this.reason.trim() };
  }
  /** More than nothing and no more than the jump. The server says the same, with the digits of the medium. */
  private get wrong(): boolean {
    const x = Number(this.amount.trim() || NaN);
    return !this.gone && !(x > 0 && x <= Number(this.line?.amount));
  }

  /** What the bill would be; the newest amount wins, and one computation runs at a time. */
  private look() {
    const mine = ++this.asked;
    this.after = null;
    if (this.wrong) return;
    this.running = this.running.then(async () => {
      if (mine !== this.asked) return;
      const after = await this.calls.preview(this.change).catch(() => null); // no number to show; the save says why
      if (mine !== this.asked) return;
      this.after = after;
      this.host.requestUpdate();
    });
  }
  private type(text: string) {
    this.amount = text;
    this.asked++;
    this.after = null;
    this.error = '';
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.look(), PAUSE_MS);
    this.host.requestUpdate();
  }

  private async save() {
    if (this.busy || this.wrong || !this.reason.trim()) return;
    window.clearTimeout(this.timer);
    this.busy = true;
    this.error = '';
    this.host.requestUpdate();
    try {
      await this.running;
      await this.calls.save(this.change);
      this.close();
    } catch (e) {
      this.error = this.calls.error(e);
    } finally {
      this.busy = false;
      this.host.requestUpdate();
    }
  }

  /** `now`: the bill as it is. */
  dialog(now: { amount: string | null | undefined; total: string | null | undefined }): TemplateResult {
    const unit = unitOf(this.medium);
    const num = (x: string | null | undefined) => (this.medium === 'energy' && x ? f2(x) : (x ?? ''));
    const back = !!this.gone;
    const most = this.line?.amount ?? '';
    const change = (was: string, will: string | undefined) => html`${n(was)} <span class="mut" aria-hidden="true">${tr('←')}</span> <b data-after>${will === undefined ? html`<span class="mut">…</span>` : n(will)}</b>`;
    return html`<elec-dialog heading=${back ? tr('החזרת קפיצה לחשבון') : tr('הורדת קפיצה מהחשבון')} row ?open=${this.open} data-dialog="jump" @close=${() => this.close()}>
      ${this.open
        ? html`<div>${back ? tr('הורדו {n} {unit} בגלל קפיצה של המונה {meter} ב־{day}. אחרי ההחזרה החשבון שוב יחכה לאישור.', { n: num(this.gone?.amount), unit, meter: this.gone?.meter.name ?? '', day: dayText(this.gone?.day ?? '') }) : jumpText(this.line as Line, this.medium)}</div>
            ${back
              ? nothing
              : html`<sw-field class="fld" label=${tr('כמה להוריד')} unit=${unit} hint=${this.line?.take_off ? tr('ההצעה: הקפיצה, פחות מה שהמונה סופר בדרך כלל בזמן הזה. אפשר עד {n}.', { n: num(most) }) : tr('אין הצעה, כי הכמות קרובה לצריכה הרגילה. אם נבדק שהיא שגויה, אפשר עד {n}.', { n: num(most) })}><input class="ltr ${this.wrong ? 'err' : ''}" aria-invalid=${this.wrong ? 'true' : 'false'} data-jump-amount inputmode="decimal" autocomplete="off" .value=${this.amount} @input=${(e: Event) => this.type((e.target as HTMLInputElement).value)} /></sw-field>`}
            <div class="fld"><label for="jr">${tr('הסיבה')}</label>
              <textarea id="jr" data-jump-reason rows="2" maxlength=${REASON_MAX} aria-required="true" placeholder=${tr('חובה, נשמר בהיסטוריה של החשבון')} .value=${this.reason} @input=${(e: Event) => { this.reason = (e.target as HTMLTextAreaElement).value; this.host.requestUpdate(); }}></textarea></div>
            <dl class="kv" data-jump-after aria-live="polite"><dt>${tr('צריכה ({unit})', { unit })}</dt><dd>${change(num(now.amount), this.after ? num(this.after.amount) : undefined)}</dd><dt>${tr('סה״כ לתשלום')}</dt><dd>${change(ilsOr(now.total), this.after ? ilsOr(this.after.total) : undefined)}</dd></dl>
            ${back ? nothing : html`<div data-jump-real>${tr('צריכה אמיתית לא מורידים, גם אם היא חריגה: חוזרים ומנפיקים עם סיבה.')}</div>`}
            <div class="mut">${this.line?.partly ? tr('חלק מהקפיצה נספר בתקופה הסמוכה, והוא יורד שם. הקריאה עצמה נשארת כפי שנמדדה.') : tr('הקריאה עצמה והגרפים של המונה נשארים כפי שנמדדו.')}</div>
            ${this.error ? alertBox('err', this.error) : nothing}`
        : nothing}
      <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy || this.wrong || !this.reason.trim()} @click=${() => void this.save()}>${back ? tr('החזרה לחשבון') : tr('הורדה מהחשבון')}</sw-button>
      <sw-button slot="actions" data-cancel @click=${() => this.close()}>${tr('חזרה')}</sw-button>
    </elec-dialog>`;
  }
}
