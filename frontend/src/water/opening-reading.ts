/** WATER-OPENING-READING-2830: a draft of a water bill whose meter began reporting inside the period, or never did. An administrator types what the
 * meter showed when the period began, as in electricity (electricity/elec-bill-page.ts); a reading that would not change the bill is not saved. */
import { html, nothing, type LitElement, type ReactiveController } from 'lit';
import '../components/sw-button';
import { ApiError, describeError } from '../api/client';
import { parseReading } from '../api/electricity-readings';
import type { WaterReadingUse } from '../api/generated/wire-consumption';
import { water } from '../api/water';
import { waterBilling, type Bill } from '../api/water-billing';
import { openingSource } from '../electricity/elec-format';
import { alertBox, n } from '../electricity/elec-ui';
import { fmtDate } from '../electricity/format';
import { keepKey, onlyKept, whyNot } from '../electricity/reading-use';
import { tr } from '../i18n/msg/electricity';
import { fmtM3 } from './billing-format';
import { wt } from './i18n';
import { mayTypeOpening } from './measured-from';
import { asksFirst, waterUse } from './reading-use';

type Meter = NonNullable<Bill['snapshot']['meters']>[number];

export class OpeningReading implements ReactiveController {
  private meter: Meter | null = null;
  private value = '';
  private note = '';
  private busy = false;
  /** the reading is in, and only the bill has to be computed again */
  private saved = false;
  private error = '';
  private info = '';
  private use: WaterReadingUse | null = null;

  /** `done`: the bill as it is after the reading */
  constructor(private host: LitElement, private done: (b: Bill) => void) {
    host.addController(this);
  }
  hostDisconnected() {
    this.close();
  }

  private open(meter: Meter) {
    Object.assign(this, { meter, value: '', note: '', saved: false, error: '', info: '', use: null });
    this.host.requestUpdate();
  }
  close() {
    this.meter = null;
    this.host.requestUpdate();
  }
  private type(text: string) {
    Object.assign(this, { value: text, error: '', info: '', use: null });
    this.host.requestUpdate();
  }

  /** All of it goes into this bill: the meter counts once, and the time ends inside the period. */
  private allInBill(b: Bill, u: WaterReadingUse): boolean {
    const end = b.snapshot.period?.end_utc;
    return Number(this.meter?.coefficient) === 1 && !!end && Date.parse(u.to) <= Date.parse(end);
  }

  private async keep(b: Bill, m: Meter, at: string, value: string): Promise<boolean> {
    const body = { read_at: at, value, unit: 'm3' as const, note: this.note.trim() || undefined, ...(b.replaces_bill_id ? { corrected_bill: true } : {}) };
    let plan;
    try {
      plan = await water.addManual(m.meter_id, { ...body, dry_run: true });
    } catch (e) {
      const said = e instanceof ApiError ? e.body.details : null; // before the meter was added a reading that counts nothing is refused
      if (typeof said?.reason !== 'string') throw e;
      this.info = whyNot(said);
      return false;
    }
    if (plan.effect !== 'allocation') {
      this.info = whyNot(plan);
      return false;
    }
    if (asksFirst(plan.use) && this.use?.litres !== plan.use.litres) {
      this.use = plan.use;
      return false;
    }
    const r = await water.addManual(m.meter_id, body);
    if (r.effect !== 'allocation') this.info = onlyKept(r.reason, r.explain); // something was measured between the question and the save
    return r.effect === 'allocation';
  }

  private async save(b: Bill) {
    const m = this.meter;
    const value = parseReading(this.value);
    const at = b.snapshot.period?.start_utc;
    if (!m || value === null || !at || this.busy) return;
    this.busy = true;
    this.error = this.info = '';
    this.host.requestUpdate();
    try {
      this.saved = this.saved || (await this.keep(b, m, at, value));
      if (!this.saved) return;
      const after = await waterBilling.recalculate(b);
      if (this.meter !== m) return;
      this.close();
      this.done(after);
    } catch (e) {
      this.error = describeError(e);
    } finally {
      this.busy = false;
      this.host.requestUpdate();
      if (this.use && this.meter === m) void keepKey(this.host, '[data-dialog="opening"] [data-confirm]');
    }
  }

  card(b: Bill, manages: boolean) {
    const open = manages && b.snapshot.period?.start_utc ? (b.snapshot.meters ?? []).filter((m) => mayTypeOpening(b, m)) : [];
    if (!open.length) return nothing;
    return html`<div class="card" data-card="opening"><div class="hd"><b>${tr('קריאת פתיחה')}</b></div>
      <div class="list">${open.map((m) => html`<div class="row" data-opening-meter=${m.meter_id} style="flex-wrap:nowrap"><div class="grow"><div class="b">${m.name}</div>
        <div class="mut">${m.start.reading_m3 ? html`${n(fmtM3(m.start.reading_m3))} ${wt('m3')} · ${openingSource(m.start.kind)}` : openingSource('none')}</div></div>
        <sw-button size="sm" data-opening-enter @click=${() => this.open(m)}>${m.start.kind === 'manual' ? tr('שינוי') : tr('הזנה')}</sw-button></div>`)}</div></div>`;
  }

  dialog(b: Bill) {
    const bad = parseReading(this.value) === null;
    const input = (set: (v: string) => void) => (e: Event) => set((e.target as HTMLInputElement).value);
    return html`<elec-dialog heading=${tr('קריאת פתיחה - {name}', { name: this.meter?.name ?? '' })} ?open=${!!this.meter} data-dialog="opening" @close=${() => this.close()}>
      <div>${tr('מה הראה המונה ב-')}${n(fmtDate(b.period.from))} ${tr('בשעה {time}. הצריכה מאז ועד הקריאה הראשונה שנקלטה תתווסף לחשבון.', { time: b.snapshot.period?.from_time ?? '00:00' })}
        ${tr('אם חלק מהזמן הזה כבר נמדד במערכת, תתווסף רק הצריכה שלפני המדידה הראשונה; אם הוא כולו נמדד, לא תתווסף צריכה והקריאה לא תישמר.')}</div>
      <div class="fld"><label for="wov">${wt('openingValue')}</label><input id="wov" class="ltr ${this.value && bad ? 'err' : ''}" inputmode="decimal" data-opening-value ?disabled=${this.busy || this.saved} .value=${this.value} @input=${input((v) => this.type(v))} /></div>
      <div class="fld"><label for="won">${tr('הערה (לא חובה)')}</label><input id="won" data-opening-note placeholder=${tr('לא חובה')} ?disabled=${this.busy || this.saved} .value=${this.note} @input=${input((v) => (this.note = v))} /></div>
      ${this.info ? alertBox('warn', this.info) : nothing}${this.use ? alertBox('warn', waterUse(this.use, this.allInBill(b, this.use))) : nothing}
      ${this.error ? html`<div class="alert err" role="alert">${this.error}</div>` : nothing}
      <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy || bad} @click=${() => void this.save(b)}>${this.use ? tr('הקריאה נכונה, לשמור') : tr('שמירה וחישוב מחדש')}</sw-button>
      <sw-button slot="actions" data-cancel @click=${() => this.close()}>${wt('cancel')}</sw-button>
    </elec-dialog>`;
  }
}
