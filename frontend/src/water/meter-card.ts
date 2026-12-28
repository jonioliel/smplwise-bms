import { html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-drawer';
import '../components/sw-dialog';
import '../components/sw-button';
import '../components/sw-field';
import '../components/sw-checkbox';
import '../components/sw-state-panel';
import './ui';
import { ApiError, describeError } from '../api/client';
import { checkedOf } from '../components/sw-checkbox-logic';
import type * as Wire from '../api/generated/wire-consumption';
import { nightRuleOff, water, type ManualReading, type MeterDetail, type NightWindow, type WaterEvent } from '../api/water';
import type { SnoozeSettings } from '../api/water-billing';
import { placeIds, placeKey } from '../electricity/connect-logic';
import { placeGroups, placeKeyText } from '../electricity/connect-words';
import { SharedEdit, type EditFields } from '../components/shared-edit';
import { conflictBox } from '../components/edit-conflict-box';
import { fmtDate } from '../electricity/format';
import { gapMark, gapNote } from '../electricity/meter-gap-note';
import '../electricity/place-gap';
import { keepKey, onlyKept } from '../electricity/reading-use';
import { asksFirst, waterUse } from './reading-use';
import { spotOf } from '../electricity/unit-name';
import { snoozedToast } from './billing-format';
import { waterZone } from './access';
import '../electricity/limit-dialog';
import { storeLimit } from '../electricity/meter-limit';
import { fromZonedInput, zonedDateTime, zonedInput, zonedParts, zonedSince, zonedUntil } from './zone-time';
import { waterCss } from './styles';
import { alertOf, eventKindLabel, eventValue, kindLabel, lateMark, m3OfL, meterChip, METER_KINDS, nightText, waterBarChart, type Bar, type Late } from './ui';
import { wt } from './i18n';
import { MeterCardBase, meterCardCss, type MeterRange, type MeterSeriesStep } from '../electricity/meter-card-base';
import { ReadBack } from '../components/read-back';
import { ToastController } from '../components/toast-controller';
import { seen } from '../components/seen';

type Range = MeterRange;
const RANGE_KEY = { hours: 'r24h', days: 'r30d', months: 'r12m' } as const;
const REASON_KEY: Record<string, 'reasonFirst' | 'reasonReplaced' | 'reasonSource'> = { first: 'reasonFirst', replaced: 'reasonReplaced', source_changed: 'reasonSource' };
const p2 = (n: number) => String(n).padStart(2, '0');
/** FIX-FE4-2572 (FE4-03): `m` = minutes after midnight in the installation's zone (the zone the server's leak rule uses). */
const inWindow = (m: number, r: NightWindow) => {
  const [fh, fm] = r.night_from.split(':').map(Number);
  const [th, tm] = r.night_to.split(':').map(Number);
  const f = fh * 60 + fm;
  const to = th * 60 + tm;
  return f <= to ? m >= f && m < to : m >= f || m < to;
};

/** The two forms of a meter, each with its own part of it: the name and the kind, and the place. */
interface MeterForm { name: string; kind: MeterDetail['kind']; place: string }
type FormField = keyof MeterForm;
const NAME_FIELDS = { name: { of: ['name'] }, kind: { of: ['kind'] } } as unknown as EditFields<MeterForm, FormField>;
const PLACE_FIELDS = { place: { of: ['place'] } } as unknown as EditFields<MeterForm, FormField>;
const formOf = (d: MeterDetail): MeterForm => ({ name: d.display_name ?? '', kind: d.kind, place: placeKey(d.place) });

/**
 * The water meter card (section 5.1): the electricity card's drawer (electricity/meter-card.ts) with water content - the chip, the facts
 * (אזור, קריאה נוכחית, דיווח אחרון, יחידה, סוג, ספיקת לילה, כללי דליפה), the consumption chart 24 שעות / 30 ימים / 12 חודשים (the 24-hour
 * view shades the night window; a leak paints its bars red), the open alerts with אישור + the snooze split button (water.ack), the counter
 * lives, the manual readings (water.manage) and the actions row (שינוי שם, מיקום, החלפת מונה, השהיה / חידוש, הסרה). Fires `close` and `changed`.
 * CR-DUP-METERS-2440: the drawer, the guarded load, the range switch and the actions row are electricity/meter-card-base.ts (shared with electricity).
 */
@customElement('water-meter-card')
export class WaterMeterCard extends MeterCardBase<MeterDetail, 'remove' | 'replace' | 'rename' | 'reading' | 'limit' | 'place'> {
  @property({ type: Boolean }) canAck = false;
  /** CUSTOMER-TURNOVER-UI-2780: opened only for a manual reading of this moment (ISO). The form opens with the card and the card closes with
   * the form; `reading-saved` says that a reading was saved. */
  @property() readingAt = '';
  /** FIX-FE4-2572 (FE4-08): the stored night window, or null when this viewer cannot know it (no window is named or shaded then). */
  @property({ attribute: false }) rules: NightWindow | null = null;
  @property({ attribute: false }) snooze: SnoozeSettings | null = null;
  @property({ attribute: false }) night: number | null | 'off' | undefined = undefined;
  /** METERS-LIST-SLOW-2820: the night flow is on its way, or did not load */
  @property({ attribute: false }) nightLate: Late = null;

  @state() private bars: Bar[] = [];
  @state() private gaps: Wire.MeterCaughtUp[] = [];
  @state() private alerts: WaterEvent[] = [];
  @state() private readings: ManualReading[] = [];
  /** CR-CMP2-TOAST-2440 (07:F12): the flash message and its one timer (stopped when the element leaves the page). */
  private readonly toaster = new ToastController(this, { ms: 4000 });
  /** UNIT-REDS-2830: "the reading was saved" is said with the readings and the meter that were read after it */
  private readonly back = new ReadBack(this, () => this.readAgain());
  private get notice(): string {
    return this.toaster.text;
  }
  @state() private f1 = '';
  @state() private f2 = '';
  @state() private f3 = '';
  /** FIX-UTIL3-2571 (CU3-03): what the replacement would do, and the explicit confirmation of an outlier */
  @state() private replacePv: Wire.WaterReplacePreview | null = null;
  /** METER-OPENING-READING-2830: what the typed reading adds, shown and waiting for the second press */
  @state() private readingUse: Wire.WaterReadingUse | null = null;
  @state() private replaceOk = false;
  /** WATER-OPENING-READING-2830: the reading was stored and changes nothing: said in the form, until it is closed */
  @state() private readingKept = '';
  /** METER-REPLACE-REFUSED-READING-2810: counts the changes of the numbers, so an answer about older ones is not shown beside the new. */
  private replaceAsk = 0;
  /** CU3-37: the last refresh of the alerts / readings failed - the last lists stay on screen, marked */
  @state() private listsStale = false;
  @state() private unit: 'm3' | 'L' = 'm3';
  /** METERS-RATIO-REST-2810: the floors and the units, asked each time the dialog opens, and the chosen one (connect-logic.placeKey) */
  @state() private places: Wire.ConnectPlaces | null = null;
  /** LOST-EDITS-2820: the name and the kind, or the place, over the meter they were read from (`formOf`) */
  private form: SharedEdit<MeterForm, FormField> | null = null;
  private formOf: MeterDetail | null = null;
  private refused = false;

  static styles = [waterCss, meterCardCss];

  constructor() {
    super('hours');
  }

  protected updated(changed: Map<string, unknown>) {
    if (changed.get('dlg') !== 'reading' || this.dlg) return;
    if (this.readingKept) this.fire('reading-saved');
    if (this.readingAt) this.fire('close');
  }

  protected beforeLoad() {
    this.back.forget(); // the whole card is read anew, or it goes to another meter
  }

  protected fetchDetail() {
    return water.meter(this.meterId);
  }

  protected async afterLoad(current: () => boolean) {
    if (this.canManage) void this.loadReadings();
    if (this.readingAt && this.canManage) this.openDlg('reading');
    await this.loadAlerts(); // the 24-hour chart paints a leak's night bars: the alerts first
    if (current()) void this.loadSeries();
  }

  protected titles(d: MeterDetail) {
    return { heading: d.display_name ?? '', subheading: [kindLabel(d.kind), spotOf(d).name, d.floor_name].filter(Boolean).join(' · ') };
  }

  protected texts() {
    return { loadError: wt('cardLoadError'), retry: wt('retry') };
  }

  // FIX-FE4-2572 (FE4-04): each list read carries its meter and its turn - an answer that arrives after the card moved to another meter
  // (or after a newer read of the same list) is dropped, so meter A's alerts never show (with live keys) under meter B
  private alertsSeq = 0;
  private readingsSeq = 0;

  private async loadAlerts() {
    const my = ++this.alertsSeq;
    const id = this.meterId;
    let items: WaterEvent[];
    try {
      items = (await water.events('open', id)).items;
    } catch {
      if (my === this.alertsSeq && id === this.meterId) this.listsStale = true; // CU3-37: an open leak alert never disappears because one request failed
      return;
    }
    if (my !== this.alertsSeq || id !== this.meterId) return;
    this.alerts = items;
    this.listsStale = false;
  }

  /** The answer: '' when it read, else why it did not. */
  private async loadReadings(): Promise<string> {
    const my = ++this.readingsSeq;
    const id = this.meterId;
    let items: ManualReading[];
    try {
      items = await water.manualReadings(id);
    } catch (err) {
      if (my === this.readingsSeq && id === this.meterId) this.listsStale = true;
      return describeError(err);
    }
    if (my !== this.readingsSeq || id !== this.meterId) return '';
    this.readings = items;
    this.listsStale = false;
    return '';
  }

  /** The readings and the meter, after a reading was added or taken back. */
  private async readAgain(): Promise<string> {
    const failed = (await Promise.all([this.loadReadings(), this.refresh()])).find(Boolean) ?? '';
    if (!failed) this.back.landed();
    return failed;
  }

  protected async fetchSeries(range: Range, step: MeterSeriesStep, from: string, to: string) {
    const { items, gaps = [] } = await water.use(this.meterId, step, from, to);
    const zone = waterZone(); // FIX-FE4-2572 (FE4-03): the hours, days and months of the installation, as the server's rule counts them
    return () => {
      const leak = alertOf(this.meterId, this.alerts) === 'leak';
      const rules = this.rules;
      this.gaps = gaps;
      if (range === 'hours') {
        this.bars = items.map((i) => {
          const p = zonedParts(new Date(i.start), zone);
          const win = rules ? inWindow(p.h * 60 + p.mi, rules) : false;
          return { label: p2(p.h), value: i.litres ?? 0, win, leak: win && leak };
        });
      } else if (range === 'days') {
        this.bars = items.map((i) => ({ label: String(zonedParts(new Date(i.start), zone).d), value: (i.litres ?? 0) / 1000, mark: gapMark(i.gap) }));
      } else {
        const by = new Map<string, number>();
        for (const i of items) {
          const d = zonedParts(new Date(i.start), zone);
          const k = `${d.mo}/${String(d.y).slice(2)}`;
          by.set(k, (by.get(k) ?? 0) + (i.litres ?? 0) / 1000);
        }
        this.bars = [...by.entries()].map(([label, value]) => ({ label, value }));
      }
    };
  }

  private flash(t: string) {
    this.toaster.show(t);
  }

  private async act(run: () => Promise<unknown>, after?: (r: unknown) => void) {
    if (this.busy) return;
    const meter = { id: this.meterId };
    this.busy = true;
    this.actionError = '';
    try {
      const r = await run();
      if (this.isOn(meter)) after?.(r);
      this.fire('changed');
    } catch (err) {
      if (!this.isOn(meter)) return;
      this.actionError = err instanceof ApiError && err.code === 'revision_conflict' ? wt('conflict') : describeError(err);
      if (err instanceof ApiError && err.code === 'revision_conflict') {
        await this.refresh();
        if (this.takeIn()) this.actionError = '';
      }
    } finally {
      this.busy = false;
    }
  }

  private ack(e: WaterEvent) {
    void this.act(() => water.ack(e.id), () => {
      this.flash(wt('acked'));
      void this.loadAlerts();
    });
  }

  private doSnooze(e: WaterEvent, minutes: number | null) {
    // FIX-FE3-2571 (FE3-03): without the settings the server applies its default - the toast says the end it returned
    const exact = this.snooze && minutes !== null ? minutes : undefined;
    void this.act(() => water.snooze(e.id, exact), (r) => {
      this.flash(snoozedToast(r as WaterEvent, exact, new Date(), waterZone()));
      void this.loadAlerts();
    });
  }

  /** METER-LIMIT-FIELD-2800: the most the meter can measure. */
  private async setLimit(lph: number): Promise<number | null> {
    const d = this.detail;
    return d ? storeLimit(d, async () => this.show(await water.meter(d.id)), (m) => m.max_flow_lph, (m) => water.patchMeter(m, { max_flow_lph: lph })) : null;
  }

  private openDlg(k: 'remove' | 'replace' | 'rename' | 'reading') {
    const d = this.detail;
    this.readingUse = null;
    this.readingKept = '';
    this.actionError = '';
    if (k === 'rename') this.begin(NAME_FIELDS);
    this.f1 = k === 'replace' ? (d?.value_l != null ? String(d.value_l / 1000) : '') : k === 'reading' ? zonedInput(this.readingAt ? new Date(this.readingAt) : new Date(), waterZone()) : '';
    this.f2 = ''; // METER-REPLACE-START-2800: the start reading of a new meter is nobody's number until a person reads it off the meter
    this.f3 = '';
    this.replacePv = null;
    this.replaceOk = false;
    this.replaceAsk++;
    this.unit = 'm3';
    this.dlg = k;
  }

  private begin(fields: EditFields<MeterForm, FormField>) {
    this.form = this.detail && new SharedEdit(fields, formOf(this.detail));
    this.formOf = this.detail;
    this.refused = false;
  }
  private set(part: Partial<MeterForm>) {
    this.form?.set(part);
    this.requestUpdate();
  }
  /** The save of an open form was refused and the meter was read again: what it is now goes under what is typed. True: what changed is shown. */
  private takeIn(): boolean {
    const [e, now] = [this.form, this.detail];
    if (!e || !now || (this.dlg !== 'rename' && this.dlg !== 'place') || now === this.formOf) return false;
    e.moved(formOf(now));
    this.formOf = now;
    this.refused = true;
    this.requestUpdate();
    return e.theirs.length + e.both.length > 0;
  }
  private get asked(): boolean {
    return !!this.form?.both.length;
  }
  private conflict() {
    return this.form ? html`<div class="wide">${conflictBox(this.form, {
      label: (f) => (f === 'name' ? wt('meterName') : f === 'kind' ? wt('meterKind') : wt('placeField')),
      value: (f, m) => (f === 'name' ? m.name : f === 'kind' ? kindLabel(m.kind) : (this.places && placeKeyText(m.place, this.places)) || wt('placeNone')),
      disabled: this.busy, refused: this.refused, chosen: () => this.requestUpdate(),
    })}</div>` : nothing;
  }

  private openPlace() {
    this.begin(PLACE_FIELDS);
    this.actionError = '';
    this.dlg = 'place';
    void water.places().then((p) => (this.places = p), (err: unknown) => {
      if (this.dlg === 'place') this.actionError = describeError(err);
    });
  }

  private save() {
    const d = this.detail;
    if (!d) return;
    if (this.dlg === 'place') {
      const [places, e, from] = [this.places, this.form, this.formOf];
      if (!places || !e || !from || this.asked) return;
      if (!e.changed.length) return void (this.dlg = '');
      return void this.act(() => water.patchMeter(from, placeIds(e.draft.place, places)), () => {
        this.dlg = '';
        void this.refresh();
      });
    }
    if (this.dlg === 'rename') {
      const [e, from] = [this.form, this.formOf];
      if (!e || !from || this.asked) return;
      const { changed, draft } = e;
      if (!draft.name.trim()) return void (this.actionError = wt('nameRequired'));
      if (!changed.length) return void (this.dlg = '');
      void this.act(() => water.patchMeter(from, { ...(changed.includes('name') ? { display_name: draft.name.trim() } : {}), ...(changed.includes('kind') ? { kind: draft.kind } : {}) }), () => {
        this.dlg = '';
        void this.refresh();
      });
    } else if (this.dlg === 'replace') {
      // FIX-FE4-2572 (FE4-04): a decimal comma ("123,4"), as the reading dialog accepts it
      const fin = Number(this.f1.trim().replace(',', '.'));
      const start = Number(this.f2.trim().replace(',', '.'));
      if (this.f1.trim() === '' || !Number.isFinite(fin) || fin < 0 || this.f2.trim() === '' || !Number.isFinite(start) || start < 0) return void (this.actionError = wt('replaceBad'));
      // FIX-UTIL3-2571 (CU3-03): the first press shows what the final reading adds; an outlier needs the explicit confirmation
      const body = { old_final_reading_l: fin * 1000, new_start_reading_l: start * 1000 };
      const pv = this.replacePv;
      const ask = this.replaceAsk;
      if (!pv) return void this.act(() => water.previewReplace(d, body), (r) => ask === this.replaceAsk && (this.replacePv = r as Wire.WaterReplacePreview));
      if (pv.needs_confirm && !this.replaceOk) return void (this.actionError = wt('replaceConfirmNeeded'));
      void this.act(() => water.replaceMeter(d, { ...body, note: this.f3.trim() || undefined, confirm: pv.needs_confirm && this.replaceOk, seen: pv.warnings.map((w) => w.code) }).catch((err: unknown) => {
        const again = err instanceof ApiError && err.code === 'replacement_needs_confirm' ? (err.body.details?.preview as Wire.WaterReplacePreview | undefined) : undefined;
        if (again && this.isOn(d) && ask === this.replaceAsk) {
          this.replacePv = again;
          this.replaceOk = false;
        }
        throw err;
      }), () => {
        this.dlg = '';
        void this.load();
      });
    } else if (this.dlg === 'reading') {
      const v = this.f2.trim().replace(',', '.');
      // FIX-FE4-2572 (FE4-03): the typed time is the installation's wall clock (what a colleague on site reads), not the browser's
      const at = fromZonedInput(this.f1, waterZone());
      if (!v || !Number.isFinite(Number(v)) || Number(v) < 0 || !at) return void (this.actionError = wt('replaceBad'));
      // METER-OPENING-READING-2830: what it adds is asked first; an amount that is worth a second look is shown, and the next press saves
      const body = { read_at: at.toISOString(), value: v, unit: this.unit, note: this.f3.trim() || undefined };
      const seen = this.readingUse?.litres;
      let look: Wire.WaterReadingUse | null = null;
      let kept = '';
      void this.act(async () => {
        const use = (await water.addManual(d.id, { ...body, dry_run: true })).use;
        if (asksFirst(use) && use.litres !== seen) return void (look = use);
        const r = await water.addManual(d.id, body);
        if (r.effect === 'record' && r.explain !== false) kept = onlyKept(r.reason);
      }, () => {
        if (look) {
          this.readingUse = look;
          void this.updateComplete.then(() => keepKey(this, '[data-meter-reading-dialog] [data-dialog-save]')); // `act` is over by then
          return;
        }
        if (kept) {
          void this.readAgain();
          return void (this.readingKept = kept);
        }
        this.dlg = '';
        void this.back.confirm(() => this.flash(wt('readingSaved')));
        this.fire('reading-saved');
      });
    } else if (this.dlg === 'remove') {
      void this.act(() => water.retireMeter(d), () => {
        this.dlg = '';
        this.fire('close');
      });
    }
  }

  private renderAlerts() {
    if (!this.alerts.length) return this.listsStale ? html`<div class="mut" data-lists-stale>${wt('staleList')}</div>` : nothing;
    // FIX-FE4-2572 (FE4-02): an alert opened days ago / snoozed for days names its day, in the installation's zone
    const now = new Date();
    const zone = waterZone();
    return html`<h3 class="sec">${wt('openAlerts')}</h3>${this.listsStale ? html`<div class="mut" data-lists-stale>${wt('staleList')}</div>` : nothing}
      <div class="list" data-open-alerts>${this.alerts.map((e) => html`<div class="li" data-alert=${e.id}>
        <div class="grow"><div class="t1">${eventKindLabel(e.kind)} · ${eventValue(e)}</div><div class="t2 wrap">${wt('colSince')} <span class="num">${zonedSince(e.opened_at, now, zone)}</span>${e.snoozed_until ? html` · ${wt('snoozedUntil', { t: zonedUntil(e.snoozed_until, now, zone) })}` : nothing}</div></div>
        ${this.canAck ? html`<span class="acts">${e.can_ack ? html`<sw-button variant="primary" size="sm" data-ack ?disabled=${this.busy} @click=${() => this.ack(e)}>${wt('ack')}</sw-button>` : nothing}
          ${e.can_snooze ? html`<water-snooze .settings=${this.snooze} ?disabled=${this.busy} @snooze=${(ev: CustomEvent<{ minutes: number | null }>) => this.doSnooze(e, ev.detail.minutes)}></water-snooze>` : nothing}</span>` : nothing}
      </div>`)}</div>`;
  }

  private renderReadings() {
    if (!this.canManage) return nothing;
    return html`<div class="row"><h3 class="sec">${wt('readings')}</h3><span class="sp"></span><sw-button size="sm" data-reading @click=${() => this.openDlg('reading')}>${wt('manualReading')}</sw-button></div>
      ${this.readings.length
        ? html`<div class="list" data-readings>${this.readings.slice(0, 5).map((r) => html`<div class="li"><div class="grow"><div class="t1"><span class="num">${m3OfL(r.litres)}</span> ${wt('m3')}</div>
            <div class="t2">${zonedDateTime(r.read_at, waterZone())} · ${r.voided_at ? wt('readingVoided') : r.effect_reason.startsWith('replacement_') ? wt('effFinal') : r.effect === 'allocation' ? wt('effAllocation') : wt('effRecorded')}${r.note ? ` · ${r.note}` : ''}</div></div>
            ${r.voided_at ? nothing : html`<sw-button variant="ghost" size="sm" data-undo-reading ?disabled=${this.busy} @click=${() => void this.act(() => water.undoManual(this.meterId, r.id), () => void this.readAgain())}>${wt('readingUndo')}</sw-button>`}</div>`)}</div>`
        : html`<div class="mut">${wt('noReadings')}</div>`}`;
  }

  protected renderBody(d: MeterDetail) {
    const alert = alertOf(d.id, this.alerts);
    const off = nightRuleOff(d);
    const w = this.rules ? `${this.rules.night_from}-${this.rules.night_to}` : '';
    const own = d.rules && Object.keys(d.rules).length > 0;
    return html`<div class="body" data-meter-card=${d.id}>
      <div class="row">${meterChip(d, alert)}</div>
      ${this.notice ? html`<div class="notice" role="status">${this.notice}</div>` : nothing}${this.back.note()}
      <dl class="kv">
        <dt>${d.place ? wt('fPlace') : wt('fArea')}</dt><dd data-meter-spot>${spotOf(d).name ?? '-'}${d.floor_name ? ` · ${d.floor_name}` : ''}</dd>
        ${d.place && d.area_name ? html`<dt>${wt('fArea')}</dt><dd data-meter-area>${d.area_name}</dd>` : nothing}
        <dt>${wt('fReading')}</dt><dd><span class="num">${m3OfL(d.value_l)}</span> <span class="mut">${wt('m3')}</span></dd>
        <dt>${wt('fLast')}</dt><dd><span class="num">${zonedDateTime(d.last_report_at, waterZone())}</span></dd>
        ${d.held?.until && Date.parse(d.held.until) > Date.now() ? html`<dt>${wt('fWaits')}</dt><dd data-meter-waits>${wt('fWaitsUntil', { t: zonedDateTime(d.held.until, waterZone()) })}</dd>` : nothing}
        <dt>${wt('fUnit')}</dt><dd>${wt('fUnitValue')}</dd>
        <dt>${wt('limit')}</dt><dd data-meter-limit-now><span class="num">${d.max_flow_lph.toLocaleString('en-US')}</span> ${wt('lph')}</dd>
        <dt>${wt('fKind')}</dt><dd>${kindLabel(d.kind)}</dd>
        <dt>${wt('fNight')}</dt><dd>${off ? wt('fNightOff') : this.nightLate ? lateMark(this.nightLate) : this.night === null || this.night === undefined ? '-' : html`<span class="num ${alert === 'leak' ? 'bad' : ''}">${nightText(this.night)}</span> ${wt('lph')}`}</dd>
        <dt>${wt('fRules')}</dt><dd data-meter-rules>${!this.rules ? wt('fRulesUnknown') : own ? wt('fRulesOwn', { w }) : wt('fRulesDefault', { w })}</dd>
      </dl>
      <div class="row"><h3 class="sec">${wt('usage')}</h3><span class="sp"></span>
        ${this.rangeSeg(wt('range'), (r) => wt(RANGE_KEY[r]))}</div>
      ${this.chartError ? html`<div class="alert err" role="alert">${wt('chartError')}</div>` : waterBarChart(this.bars, wt('chartAria', { r: wt(RANGE_KEY[this.range]) }), this.range === 'hours' ? (v) => String(Math.round(v)) : (v) => v.toFixed(v < 10 ? 2 : 1))}
      ${this.chartError ? nothing : gapNote(this.gaps, d.state === 'not_reporting' && d.last_report_at ? zonedDateTime(d.last_report_at, waterZone()) : null)}
      ${this.range === 'hours' ? html`<div class="mut" data-night-note>${this.rules ? wt('nightNote', { w }) : wt('nightNoteNoWindow')}</div>` : nothing}
      ${this.renderAlerts()}
      <h3 class="sec">${wt('epochs')}</h3>
      <div class="list" data-epochs>${d.epochs.map((e) => html`<div class="li"><div class="grow"><div class="t1">${REASON_KEY[e.reason] ? wt(REASON_KEY[e.reason]) : e.reason} · <span class="num">${fmtDate(e.started_at)}</span></div>
        <div class="t2 wrap">${wt('epochStart')} <span class="num">${m3OfL(e.start_reading_l)}</span>${e.ended_at ? html` · ${wt('epochUntil')} <span class="num">${fmtDate(e.ended_at)}</span>` : ''}${e.note ? ` · ${e.note}` : ''}</div></div>${e.ended_at ? nothing : html`<span class="chip c-acc nodot">${wt('epochActive')}</span>`}</div>`)}</div>
      ${this.renderReadings()}
      ${this.actionError && !this.dlg ? html`<div class="alert err" role="alert" data-meter-action-error>${this.actionError}</div>` : nothing}
      ${this.canManage
        ? this.actionsRow({
            rename: wt('rename'),
            limit: wt('limit'),
            place: wt('fPlace'),
            replace: wt('replace'),
            pause: d.status === 'paused' ? wt('resume') : wt('pause'),
            remove: wt('remove'),
            pauseDisabled: this.busy || d.status === 'retired',
            onRename: () => this.openDlg('rename'),
            onLimit: () => (this.dlg = 'limit'),
            onPlace: () => this.openPlace(),
            onReplace: () => this.openDlg('replace'),
            onPause: () => void this.act(() => water.patchMeter(d, { status: d.status === 'paused' ? 'active' : 'paused' }), () => void this.load()),
            onRemove: () => this.openDlg('remove'),
          })
        : nothing}
    </div>`;
  }

  /** A changed reading drops the preview: the next press previews again. */
  private replaceInput(set: () => void) {
    set();
    this.replacePv = null;
    this.replaceOk = false;
    this.replaceAsk++;
  }

  /** METER-REPLACE-START-2800: what the source shows now, once it is not a number of the old meter: one press takes it. */
  private startProposal() {
    const l = this.detail?.new_meter_l;
    if (l == null || this.f2.trim()) return nothing;
    return html`<div class="wide"><sw-button size="sm" data-replace-proposal @click=${() => this.replaceInput(() => (this.f2 = String(l / 1000)))}>${wt('replaceProposal', { v: m3OfL(l) })}</sw-button></div>`;
  }

  /** The start reading is far from what the new meter shows now. */
  private startJump(s: Wire.WaterReplacePreview['start']): string {
    return (s.added_l ?? 0) < 0
      ? wt('replaceStartAbove', { shown: m3OfL(s.shown_l), start: m3OfL(s.reading_l) })
      : wt('replaceStartBelow', { shown: m3OfL(s.shown_l), start: m3OfL(s.reading_l), v: m3OfL(s.added_l) });
  }

  /** METER-REPLACE-REFUSED-READING-2810: what happens with a final reading that is not counted, and what to do when it is right. */
  private finalLeftOut(f: Wire.WaterReplacePreview['final']): string {
    if (f?.not_counted_l == null) return wt('replaceNotCounted');
    return f.possible_l == null ? wt('replaceLeftOut') : `${wt('replaceLeftOut')} ${wt('replaceRaiseLimit')}`;
  }

  /** FIX-UTIL3-2571 (CU3-03): the preview - the volume the final reading adds, the recent daily use, the warnings, the undo window. */
  private typeReading(set: () => void) {
    set();
    this.readingUse = null;
  }

  private useNote() {
    const u = this.readingUse;
    if (this.readingKept) return html`<div class="alert info wide" role="status" data-reading-kept><div>${this.readingKept}</div></div>`;
    if (!u) return nothing;
    return html`<div class="alert warn wide" role="status">${waterUse(u)}</div>`;
  }

  private replacePreview() {
    const p = this.replacePv;
    if (!p) return nothing;
    const f = p.final;
    const main = !f
      ? wt('replacePreviewNone')
      : f.effect === 'allocation'
        ? wt('replacePreviewAdd', { v: m3OfL(f.added_l), from: zonedDateTime(f.from, waterZone()) })
        : f.reason === 'below_counter'
          ? wt('replacePreviewBelow', { v: m3OfL(f.last_reading_l) })
          : f.not_counted_l == null
            ? wt('replacePreviewKept')
            : f.possible_l == null
              ? wt('replacePreviewUnclear', { v: m3OfL(f.not_counted_l) })
              : wt('replacePreviewOver', { v: m3OfL(f.not_counted_l), from: zonedDateTime(f.from, waterZone()), most: m3OfL(f.possible_l) });
    return html`<div class="alert ${p.needs_confirm ? 'warn' : 'info'} wide" role="status" data-replace-preview=${p.needs_confirm ? 'confirm' : 'ok'}>
      <div>
        <div data-replace-preview-main>${main}</div>
        ${p.start.old_meter_shown ? html`<div data-replace-old-shown>${wt('replaceOldShown')}</div>` : nothing}
        ${f?.typical_daily_l != null ? html`<div class="mut" data-replace-typical>${wt('replaceTypical', { v: m3OfL(f.typical_daily_l), e: m3OfL(f.expected_l) })}</div>` : nothing}
        ${p.warnings.map((w) => html`<div data-replace-warning=${w.code}><b>${w.code === 'outlier' ? wt('replaceOutlier') : w.code === 'start_jump' ? this.startJump(p.start) : w.code === 'final_not_counted' ? this.finalLeftOut(f) : wt('replaceResetSeen', { at: zonedDateTime(w.at, waterZone()) })}</b></div>`)}
        ${p.needs_confirm
          ? html`<sw-checkbox data-replace-confirm .checked=${this.replaceOk} label=${wt('replaceConfirm')} @change=${(e: Event) => { this.replaceOk = checkedOf(e); this.actionError = ''; }}></sw-checkbox>`
          : nothing}
        ${f?.effect === 'allocation' ? html`<div class="mut" data-replace-undo>${wt('replaceUndoNote', { h: p.undo_window_hours })}</div>` : nothing}
      </div>
    </div>`;
  }

  private field(id: string, label: string, value: string, set: (v: string) => void, o: { type?: string; wide?: boolean; suffix?: string; off?: boolean } = {}) {
    return html`<sw-field class="fld ${o.wide ? 'wide' : ''}" label=${label} unit=${o.suffix ?? ''}><input id=${id} ?disabled=${!!o.off} type=${o.type ?? 'text'} inputmode=${o.type ? 'text' : 'decimal'} .value=${value} @input=${(e: Event) => set((e.target as HTMLInputElement).value)} /></sw-field>`;
  }

  protected renderDialogs() {
    const err = this.actionError && this.dlg ? html`<div class="alert err wide" role="alert" ${seen(this.actionError)}>${this.actionError}</div>` : nothing;
    const foot = (label: string, danger = false, off = false) => html`<sw-button slot="footer" variant=${danger ? 'danger' : 'primary'} data-dialog-save ?disabled=${this.busy || off} @click=${() => this.save()}>${label}</sw-button><sw-button slot="footer" @click=${() => (this.dlg = '')}>${wt('cancel')}</sw-button>`;
    const d = this.detail;
    return html`
      ${this.dlg === 'limit' && d
        ? html`<elec-limit-dialog medium="water" .value=${d.max_flow_lph} .save=${(lph: number) => this.setLimit(lph)} @close=${() => (this.dlg = '')} @saved=${() => this.saved(d)}></elec-limit-dialog>`
        : nothing}
      <sw-dialog ?open=${this.dlg === 'remove'} heading=${wt('removeTitle')} subheading=${d ? this.titles(d).heading : ''} data-meter-remove-dialog @close=${() => (this.dlg = '')}>
        <div>${wt('removeBody')}</div>${err}${foot(wt('remove'), true)}
      </sw-dialog>
      <sw-dialog ?open=${this.dlg === 'rename'} heading=${wt('renameTitle')} data-meter-rename-dialog @close=${() => (this.dlg = '')}>
        <div class="form">${this.field('wrn', wt('meterName'), this.form?.draft.name ?? '', (v) => this.set({ name: v }), { type: 'text', wide: true, off: this.busy })}
          <sw-field class="fld wide" label=${wt('meterKind')}><select id="wkd" ?disabled=${this.busy} @change=${(e: Event) => this.set({ kind: (e.target as HTMLSelectElement).value as MeterDetail['kind'] })}>${METER_KINDS.map((k) => html`<option value=${k} .selected=${k === this.form?.draft.kind}>${kindLabel(k)}</option>`)}</select></sw-field>${this.conflict()}${err}</div>
        ${foot(wt('save'), false, this.asked)}
      </sw-dialog>
      <sw-dialog ?open=${this.dlg === 'place'} heading=${wt('placeTitle')} data-meter-place-dialog @close=${() => (this.dlg = '')}>
        <div class="form"><sw-field class="fld wide" label=${wt('placeField')}>
          <select id="wpl" data-place-select ?disabled=${this.busy || !this.places?.floors.length} @change=${(e: Event) => this.set({ place: (e.target as HTMLSelectElement).value })}>
            <option value="" .selected=${!this.form?.draft.place}>${this.places ? wt('placeNone') : wt('loading')}</option>
            ${this.places ? placeGroups(this.places).map((g) => html`<optgroup label=${g.label}>${g.options.map((o) => html`<option value=${o.key} .selected=${o.key === this.form?.draft.place}>${o.label}</option>`)}</optgroup>`) : nothing}</select></sw-field>
          <elec-place-gap class="wide" .places=${this.places} back=${wt('placeBack')}></elec-place-gap>
          ${this.places?.units.length ? html`<div class="mut wide">${wt('placeShared')}</div>` : nothing}${this.conflict()}${err}</div>
        <sw-button slot="footer" variant="primary" data-place-save ?disabled=${this.busy || !this.places || this.asked} @click=${() => this.save()}>${wt('save')}</sw-button><sw-button slot="footer" @click=${() => (this.dlg = '')}>${wt('cancel')}</sw-button>
      </sw-dialog>
      <sw-dialog ?open=${this.dlg === 'replace'} heading=${wt('replace')} data-meter-replace-dialog @close=${() => (this.dlg = '')}>
        <div class="form">${this.field('wfr', wt('replaceFinal'), this.f1, (v) => this.replaceInput(() => (this.f1 = v)), { suffix: wt('m3') })}${this.field('wsr', wt('replaceStart'), this.f2, (v) => this.replaceInput(() => (this.f2 = v)), { suffix: wt('m3') })}${this.startProposal()}
          ${this.field('wnt', wt('replaceNote'), this.f3, (v) => (this.f3 = v), { type: 'text', wide: true })}${this.replacePreview()}${err}</div>
        <sw-button slot="footer" variant="primary" data-dialog-save ?disabled=${this.busy || (!!this.replacePv?.needs_confirm && !this.replaceOk)} @click=${() => this.save()}>${this.replacePv ? wt('replaceGo') : wt('replaceCheck')}</sw-button><sw-button slot="footer" @click=${() => (this.dlg = '')}>${wt('cancel')}</sw-button>
      </sw-dialog>
      <sw-dialog ?open=${this.dlg === 'reading'} heading=${wt('manualReading')} data-meter-reading-dialog @close=${() => (this.dlg = '')}>
        <div class="form">${this.field('wra', wt('readingAt'), this.f1, (v) => this.typeReading(() => (this.f1 = v)), { type: 'datetime-local', wide: true })}
          ${this.field('wrv', wt('readingValue'), this.f2, (v) => this.typeReading(() => (this.f2 = v)))}
          <sw-field class="fld" label=${wt('fUnit')}><select id="wru" @change=${(e: Event) => this.typeReading(() => (this.unit = (e.target as HTMLSelectElement).value as 'm3' | 'L'))}><option value="m3" ?selected=${this.unit === 'm3'}>${wt('m3')}</option><option value="L" ?selected=${this.unit === 'L'}>${wt('litre')}</option></select></sw-field>
          ${this.field('wrn2', wt('readingNote'), this.f3, (v) => (this.f3 = v), { type: 'text', wide: true })}${this.useNote()}${err}</div>
        ${this.readingKept ? html`<sw-button slot="footer" data-kept-close @click=${() => (this.dlg = '')}>${wt('close')}</sw-button>` : foot(this.readingUse ? wt('readingRight') : wt('save'))}
      </sw-dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'water-meter-card': WaterMeterCard;
  }
}
