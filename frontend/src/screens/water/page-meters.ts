import { html, css, nothing, type TemplateResult } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../../components/sw-icon';
import '../../components/sw-place-tree';
import '../../components/sw-button';
import '../../components/sw-dialog';
import '../../components/sw-state-panel';
import '../../components/sw-table';
import type { TableColumn } from '../../components/sw-table';
import { seen } from '../../components/seen';
import { LateRead } from '../../components/late-read';
import '../../water/meter-card';
import { describeError } from '../../api/client';
import { areaKey, buildWaterAreaTree, nightFlows, readableAlerts, viewerNight, water, type Candidate, type Meter, type MeterKind, type NightWindow, type WaterEvent } from '../../api/water';
import type { SnoozeSettings } from '../../api/water-billing';
import { onWaterAccess, waterAccess, type WaterAccess } from '../../water/access';
import { waterCss } from '../../water/styles';
import { alertOf, kindLabel, lateMark, m3OfL, meterChip, METER_KINDS, nightText, type Late } from '../../water/ui';
import { wt } from '../../water/i18n';
import { fmtM3 } from '../../water/billing-format';
import { spotOf, spotText } from '../../electricity/unit-name';
import { bubbleChrome } from '../../styles/bubble-chrome';
import { MetersPageBase, metersGridCss, metersResponsiveCss, type MetersFrameState, type MetersPageTexts } from '../meters-page-base';

const placeText = (m: Meter): string => [spotOf(m).name, m.floor_name].filter(Boolean).join(' · ');

/**
 * תשתיות › מים › מונים (CR-WATER78 section 5.1): `screens/electricity/page-meters.ts` with the water adapter - the head row (search, כרטיסים /
 * טבלה, "+ הוספת מונה" for water.manage; the area select on the phone), the four tiles (היום, מתחילת החודש, מדווחים x מתוך y, דליפה חשודה),
 * the areas tree, the table (with ספיקת לילה), the cards, the phone rows, and the meter card drawer (`?meter=<id>`). States as electricity's.
 * CR-DUP-METERS-2440: the shared parts are now really shared (screens/meters-page-base.ts); this file is the water adapter.
 */
@customElement('water-meters-page')
export class WaterMetersPage extends MetersPageBase<Meter, WaterAccess> {
  /** The open alerts complete the list: it does not wait for them (METERS-LIST-SLOW-2820). */
  private readonly alerts = new LateRead<WaterEvent[]>(this, async (opts) => (await water.events('open', undefined, {}, opts)).items);
  /** The night flows are being read: a meter without one is on its way, not without a number. */
  @state() private nightBusy = true;
  @state() private night: Record<string, number | null | 'off'> = {};
  /** FIX-FE4-2572 (FE4-08): the stored night window (the rules for water.manage, else the status's window); null = not known to this viewer */
  @state() private rules: NightWindow | null = null;
  @state() private snooze: SnoozeSettings | null = null;
  /** The leak rules were read (or are not for this viewer). As long as they were not, every round asks for them again. */
  private rulesRead = false;
  // the add dialog
  @state() private cq = '';
  @state() private cands: Candidate[] = [];
  @state() private candPhase: 'idle' | 'loading' | 'ready' | 'error' = 'idle';
  @state() private picked: Candidate | null = null;
  @state() private newName = '';
  @state() private newKind: MeterKind = 'sub';
  @state() private adding = false;
  @state() private addError = '';
  private candTimer = 0;
  /** METERS-TABLE-FIT-2820: beside the tree there is no room for a column of the place: it stands under the name. */
  @state() private compact = false;
  private compactMq?: MediaQueryList;
  private readonly onCompact = () => (this.compact = !!this.compactMq?.matches);

  static styles = [
    waterCss,
    metersGridCss,
    css`
      .mcard:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        outline-offset: var(--sw-focus-offset);
      }
      .mcard .base {
        align-items: baseline;
      }
      .cand {
        display: flex;
        flex-direction: column;
        gap: var(--sw-s-1);
        max-block-size: calc(var(--sw-s-10) * 7.5);
        overflow: auto;
      }
      .cand .li[aria-pressed='true'] {
        outline: 2px solid var(--sw-accent);
      }
    `,
    metersResponsiveCss,
    css`
      sw-table[data-meters-table][fit] {
        --sw-table-cell-pad: var(--sw-s-2);
        --sw-table-fit-min: 6.5rem;
      }
      /* two columns of names: what the numbers and the longest state leave, halved */
      sw-table[data-meters-table]:not([fit]) {
        --sw-table-trunc: clamp(calc(var(--sw-s-10) * 3.75), calc(50vw - var(--sw-s-10) * 12.7), calc(var(--sw-s-10) * 6.5));
      }
      /* 900 to 1023 px */
      @media (min-width: 56.25em) and (max-width: 63.9375em) {
        .cols {
          grid-template-columns: calc(var(--sw-s-10) * 4.5) minmax(0, 1fr);
        }
      }
    `,
    bubbleChrome,
  ];

  constructor() {
    super({ viewKey: 'sw.water.meters.view', collapseKey: 'sw.water.meters.collapsed', route: '/infra/water/meters', access: waterAccess, onAccess: onWaterAccess });
  }

  connectedCallback() {
    super.connectedCallback();
    this.compactMq = window.matchMedia('(max-width: 85.3125em)'); // 1365 px
    this.compactMq.addEventListener('change', this.onCompact);
    this.onCompact();
  }

  disconnectedCallback() {
    this.compactMq?.removeEventListener('change', this.onCompact);
    window.clearTimeout(this.candTimer);
    super.disconnectedCallback();
  }

  willUpdate(ch: Map<string, unknown>) {
    // a deep link to the add dialog (?add=1) lists the candidates as the button does
    if (ch.has('params') && this.params.get('add') === '1' && this.candPhase === 'idle' && this.access.manage) void this.searchCands();
  }

  protected texts(): MetersPageTexts {
    return {
      search: wt('search'),
      view: wt('view'),
      cards: wt('cards'),
      table: wt('table'),
      area: wt('area'),
      areas: wt('areas'),
      allAreas: wt('allAreas'),
      fold: wt('fold'),
      unfold: wt('unfold'),
      addMeter: wt('addMeter'),
      loadError: wt('loadMetersError'),
      retry: wt('retry'),
    };
  }

  protected fetchMeters(anew: boolean): Promise<Meter[]> {
    void this.alerts.again(anew);
    return water.listMeters(anew);
  }

  private get open(): WaterEvent[] {
    return this.alerts.value ?? [];
  }

  /** The first load also reads the leak rules, for the night flows; a round reads them only when that read failed. */
  protected async afterLoad(initial: boolean, meters: Meter[]) {
    this.nightBusy = true;
    if (initial || !this.rulesRead) {
      const cfg = await readableAlerts(!initial);
      if (cfg) this.snooze = cfg.snooze;
      this.rulesRead = !!cfg || !waterAccess().manage;
      this.rules = viewerNight(cfg, waterAccess().night);
    }
    // FE5-06 (FE5-2580): on EVERY refresh, not only the first - a page left open keeps the night flow of the night before it was opened, and a meter
    // added from this page shows "-" until a reload. `nightFlows` keeps a ten-minute cache per meter, so the poll asks the server at most that often.
    // METERS-LIST-SLOW-2820: the answer takes the place of the one before it. A meter whose read failed is "not loaded", never with the number of another
    // night; without the window (its read failed) nothing was asked, and only "the rule is off" is known.
    const got = await nightFlows(meters, this.rules, waterAccess().zone).finally(() => (this.nightBusy = false)); // FIX-FE4-2572 (FE4-03): the installation's night
    this.night = this.rules || this.rulesRead ? got : Object.fromEntries(Object.entries(got).filter(([, v]) => v === 'off'));
  }

  protected areaTree() {
    return buildWaterAreaTree(this.meters);
  }

  protected inArea(m: Meter, area: string): boolean {
    const floor = area.startsWith('floor:') ? area.slice(6) : null;
    return floor !== null ? (m.floor_id ?? '') === floor : areaKey(m) === area;
  }

  protected matchesSearch(m: Meter, needle: string): boolean {
    return `${m.display_name} ${m.device_name ?? ''}`.toLowerCase().includes(needle) || spotText(m).includes(needle);
  }

  protected openMeter(m: Meter) {
    this.setParams({ meter: m.id, add: null });
  }

  /** The chip says what is known of the meter; as long as its alerts are not, a mark beside it says so. */
  private chip(m: Meter) {
    const late = this.alerts.phase;
    const chip = meterChip(m, alertOf(m.id, this.open));
    // the sign stays on the line of its chip: under it the row was higher, and the rows below moved when the alerts came
    return late === 'ready' || late === 'stale' ? chip : html`<span style="white-space:nowrap">${chip}<span data-alerts=${late} style="margin-inline-start:0.25rem">${lateMark(late)}</span></span>`;
  }

  private nightLate(id: string): Late {
    return this.night[id] !== undefined ? null : this.nightBusy ? 'loading' : 'failed';
  }
  private nightCell(m: Meter) {
    const late = this.nightLate(m.id);
    return late ? lateMark(late) : nightText(this.night[m.id]);
  }

  protected renderBelow() {
    const late = this.alerts.phase;
    return late === 'failed' || late === 'stale'
      ? html`<div class="row" role="status" ?data-alerts-failed=${late === 'failed'} ?data-alerts-stale=${late === 'stale'}><sw-icon name="warning" size="16" style="flex:none"></sw-icon><span>${wt(late === 'stale' ? 'alertsStale' : 'alertsNotLoaded')}</span><span class="sp"></span><sw-button size="sm" @click=${() => void this.alerts.again(true)}>${wt('retry')}</sw-button></div>`
      : nothing;
  }

  protected renderTiles() {
    const live = this.meters.filter((m) => m.status !== 'retired');
    const sum = (k: 'today_l' | 'month_l') => (live.some((m) => m[k] != null) ? live.reduce((s, m) => s + (m[k] ?? 0), 0) / 1000 : null);
    const reporting = live.filter((m) => m.state === 'reporting').length;
    const leaks = live.filter((m) => alertOf(m.id, this.open) === 'leak').length;
    const late = this.alerts.phase === 'stale' ? 'ready' : this.alerts.phase; // the last known number; the line under the list says that it is not of now
    return html`<div class="tiles" data-tiles>
      <div class="tile"><div class="k">${wt('tToday')}</div><div class="v"><span class="num" data-t="today">${fmtM3(sum('today_l'))}</span><span class="u">${wt('m3')}</span></div></div>
      <div class="tile"><div class="k">${wt('tMonth')}</div><div class="v"><span class="num" data-t="month">${fmtM3(sum('month_l'))}</span><span class="u">${wt('m3')}</span></div></div>
      <div class="tile"><div class="k">${wt('tReporting')}</div><div class="v"><span class="num" data-t="reporting">${reporting}</span><span class="u">${wt('tOf', { n: live.length })}</span></div></div>
      <div class="tile"><div class="k">${wt('tLeak')}</div><div class="v ${leaks ? 'alarm' : ''}" data-t-leak><span class="num" data-t="leaks">${late === 'ready' ? leaks : late === 'loading' ? '…' : '–'}</span><span class="u">${wt(late === 'ready' ? 'tMeters' : late === 'loading' ? 'loading' : 'notLoaded')}</span></div></div>
    </div>`;
  }

  /** CR-CMP2-TABLES-CONSUMPTION-2450 (owner N10): the meters table is the shared sw-table - the name, the area (its floor steps out at
   * the module's narrow edge, `narrow`), the readings in m³ (LTR figures at the reading end; the month steps out at `narrow`), the night flow (a leak's in the
   * danger ink through the `bad` part) and the state chip (meterChip carries the shared tone). The table is the list's card and its
   * scroll box (the header row stays in place); a row opens the meter card (click, Enter / Space; the block arrows walk the rows). Row
   * hook `data-meter`. */
  private tableColumns(): TableColumn<Meter>[] {
    return [
      ...(this.compact
        ? [{ key: 'name', label: wt('colName'), kind: 'truncate', cellTitle: (m) => [m.display_name, placeText(m)].filter(Boolean).join(' · '), render: (m) => html`<b class="t1">${m.display_name}</b><span class="t2">${placeText(m) || '-'}</span>` } satisfies TableColumn<Meter>]
        : [
            { key: 'name', label: wt('colName'), kind: 'truncate', cellTitle: (m) => m.display_name, render: (m) => html`<b>${m.display_name}</b>` },
            { key: 'area', label: wt('colArea'), kind: 'truncate', cellTitle: placeText, render: (m) => html`${spotOf(m).name ?? '-'}<span class="mut">${m.floor_name ? ` · ${m.floor_name}` : ''}</span>` },
          ] satisfies TableColumn<Meter>[]),
      { key: 'value', label: wt('colReading'), kind: 'num', render: (m) => m3OfL(m.value_l) },
      { key: 'today', label: wt('colToday'), kind: 'num', render: (m) => m3OfL(m.today_l) },
      ...(this.narrow ? [] : [{ key: 'month', label: wt('colMonth'), kind: 'num', render: (m) => m3OfL(m.month_l) } satisfies TableColumn<Meter>]),
      { key: 'night', label: wt('colNight'), kind: 'num', render: (m) => html`<span part=${alertOf(m.id, this.open) === 'leak' ? 'bad' : nothing} data-night=${this.nightLate(m.id) ?? nothing}>${this.nightCell(m)}</span>` },
      { key: 'state', label: wt('colState'), kind: 'status', render: (m) => this.chip(m) },
    ];
  }

  protected renderTable(list: Meter[]) {
    return html`<sw-table class="t card flush scrollx desk-only" data-meters-table ?fit=${this.compact} .columns=${this.tableColumns() as unknown as TableColumn[]} .rows=${list as unknown as Record<string, unknown>[]}
      .rowAttrs=${(r: Record<string, unknown>) => ({ 'data-meter': String(r.id) })} @row-select=${(e: CustomEvent<{ row: Record<string, unknown> }>) => this.openMeter(e.detail.row as unknown as Meter)}></sw-table>`;
  }

  protected renderCards(list: Meter[]) {
    return html`<div class="cards desk-only" data-meters-cards>${list.map((m) => html`<div class="card mcard" role="button" tabindex="0" data-meter=${m.id} @click=${() => this.openMeter(m)} @keydown=${(e: KeyboardEvent) => this.onKey(e, m)}>
      <div class="row"><b>${m.display_name}</b><span class="sp"></span>${this.chip(m)}</div>
      <div class="mut">${spotOf(m).name ?? ''}${m.floor_name ? ` · ${m.floor_name}` : ''}</div>
      <div class="row base"><span class="big num">${m3OfL(m.today_l)}</span><span class="mut">${wt('todayM3')}</span><span class="sp"></span><span class="mut num">${m3OfL(m.value_l)}</span></div>
      <div class="mut">${wt('colNight')} <span class="num">${this.nightCell(m)}</span>${typeof this.night[m.id] === 'number' ? ` ${wt('lph')}` : ''}</div></div>`)}</div>`;
  }

  protected renderRows(list: Meter[]) {
    return html`<div class="list phone-only" style="flex-direction:column" data-meters-rows>${list.map((m) => html`<div class="li pick" role="button" tabindex="0" data-meter=${m.id} @click=${() => this.openMeter(m)} @keydown=${(e: KeyboardEvent) => this.onKey(e, m)}>
      <div class="grow"><div class="t1">${m.display_name}</div><div class="t2">${spotOf(m).name ?? ''} · ${wt('tToday')} <span class="num">${m3OfL(m.today_l)}</span> ${wt('m3')}</div></div>
      <div class="rowend">${this.chip(m)}<div class="t2 num">${m3OfL(m.value_l)}</div></div></div>`)}</div>`;
  }

  // ---------------------------------------------------------------- add a meter (water.manage)
  protected openAdd() {
    this.picked = null;
    this.newName = '';
    this.newKind = 'sub';
    this.addError = '';
    this.cq = '';
    this.setParams({ add: '1', meter: null });
    void this.searchCands();
  }

  private async searchCands() {
    this.candPhase = 'loading';
    try {
      this.cands = await water.candidates(this.cq.trim());
      this.candPhase = 'ready';
    } catch {
      this.candPhase = 'error';
    }
  }

  private onCq(v: string) {
    this.cq = v;
    window.clearTimeout(this.candTimer);
    this.candTimer = window.setTimeout(() => void this.searchCands(), 300);
  }

  private pick(c: Candidate) {
    if (c.verdict === 'rejected' || c.already_meter_id) return;
    this.picked = c;
    this.newName = c.device_name || c.name;
  }

  private async confirmAdd() {
    const c = this.picked;
    if (!c || this.adding) return;
    if (!this.newName.trim()) return void (this.addError = wt('nameRequired'));
    this.adding = true;
    this.addError = '';
    try {
      await water.createMeter({ source_ref: c.ref, display_name: this.newName.trim(), kind: this.newKind });
      this.setParams({ add: null });
      this.toaster.show(wt('added'), { ms: 5000 });
      await this.load(false);
    } catch (err) {
      this.addError = describeError(err);
    } finally {
      this.adding = false;
    }
  }

  protected renderAdd() {
    const open = this.params.get('add') === '1' && this.access.manage;
    if (!open) return nothing;
    return html`<sw-dialog open wide heading=${wt('addTitle')} data-add-dialog @close=${() => this.setParams({ add: null })}>
      <label class="inp"><sw-icon name="search" size="16"></sw-icon><input type="search" data-cand-search placeholder=${wt('candSearch')} aria-label=${wt('candSearch')} .value=${this.cq} @input=${(e: Event) => this.onCq((e.target as HTMLInputElement).value)} /></label>
      <div class="cand list" data-candidates>
        ${this.candPhase === 'loading' ? html`<sw-state-panel state="loading" compact></sw-state-panel>` : nothing}
        ${this.candPhase === 'error' ? html`<sw-state-panel state="error" compact actionLabel=${wt('retry')} @action=${() => void this.searchCands()}></sw-state-panel>` : nothing}
        ${this.candPhase === 'ready' && !this.cands.length ? html`<sw-state-panel icon="drop" state="empty" compact heading=${wt('candNone')}></sw-state-panel>` : nothing}
        ${this.candPhase === 'ready'
          ? this.cands.map((c) => {
              const off = c.verdict === 'rejected' || !!c.already_meter_id;
              return html`<div class="li ${off ? 'dis' : 'pick'}" role="button" tabindex=${off ? -1 : 0} aria-disabled=${off ? 'true' : 'false'} aria-pressed=${this.picked?.ref === c.ref ? 'true' : 'false'} data-cand=${c.ref}
                @click=${() => this.pick(c)} @keydown=${(e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.pick(c); } }}>
                <div class="grow"><div class="t1">${c.device_name || c.name}</div><div class="t2 wrap">${[c.area_name, c.unit].filter(Boolean).join(' · ')}${c.verdict !== 'ok' && c.message ? html` · <span class=${c.verdict === 'rejected' ? 'bad' : ''}>${c.message}</span>` : nothing}</div></div>
                ${off ? html`<span class="chip c-mut nodot">${wt('candRejected')}</span>` : nothing}</div>`;
            })
          : nothing}
      </div>
      ${this.picked
        ? html`<div class="formgrid">
            <div class="fld"><label for="wnm">${wt('meterName')}</label><div class="inp"><input id="wnm" data-add-name .value=${this.newName} @input=${(e: Event) => (this.newName = (e.target as HTMLInputElement).value)} /></div></div>
            <div class="fld"><label for="wnk">${wt('meterKind')}</label><div class="inp"><select id="wnk" data-add-kind @change=${(e: Event) => (this.newKind = (e.target as HTMLSelectElement).value as MeterKind)}>${METER_KINDS.map((k) => html`<option value=${k} ?selected=${k === this.newKind}>${kindLabel(k)}</option>`)}</select></div></div>
          </div>`
        : nothing}
      ${this.addError ? html`<div class="alert err" role="alert" data-add-error ${seen(this.addError)}>${this.addError}</div>` : nothing}
      <sw-button slot="footer" variant="primary" data-add-confirm ?disabled=${!this.picked || this.adding} @click=${() => void this.confirmAdd()}>${wt('add')}</sw-button>
      <sw-button slot="footer" @click=${() => this.setParams({ add: null })}>${wt('cancel')}</sw-button>
    </sw-dialog>`;
  }

  protected frame(state: MetersFrameState, body: TemplateResult) {
    return html`<div class=${state === 'ready' ? 'page' : nothing} data-water="meters" data-state=${state} aria-busy=${state === 'loading' ? 'true' : nothing}>${body}</div>`;
  }

  protected renderForbidden() {
    return html`<sw-state-panel state="forbidden" data-water="meters" data-state="forbidden"></sw-state-panel>`;
  }

  protected skeletonRow(cells: TemplateResult) {
    return html`<div class="row skrow">${cells}</div>`;
  }

  protected renderEmpty(addButton: TemplateResult | typeof nothing) {
    return html`<sw-state-panel icon="drop" state="empty" heading=${wt('emptyMeters')}>${addButton}</sw-state-panel>`;
  }

  protected renderNoResults() {
    return html`<sw-state-panel icon="drop" state="empty" compact heading=${wt('noResults')} data-no-results></sw-state-panel>`;
  }

  protected renderCard(meterId: string) {
    return html`<water-meter-card .meterId=${meterId} ?canManage=${this.access.manage} ?canAck=${this.access.ack} .rules=${this.rules} .snooze=${this.snooze} .night=${this.night[meterId]} .nightLate=${this.nightLate(meterId)}
          @close=${() => this.setParams({ meter: null })} @changed=${() => void this.load(false)}></water-meter-card>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'water-meters-page': WaterMetersPage;
  }
}
