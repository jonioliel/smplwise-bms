import { html, css, nothing, type TemplateResult } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../../components/sw-icon';
import '../../components/sw-button';
import '../../components/sw-dialog';
import '../../components/sw-place-tree';
import '../../components/sw-state-panel';
import '../../components/sw-table';
import type { TableColumn } from '../../components/sw-table';
import '../../electricity/meter-picker';
import '../../electricity/meter-card';
import { addMeters, buildAreaTree, countMeters, listMeters, meterBuildingFilter, type Meter } from '../../api/electricity-meters';
import type { EnergyTotal } from '../../api/electricity-totals';
import { saidOf } from '../../electricity/totals';
import { TotalsRead } from '../../electricity/totals-read';
import { SUB_PREFIX } from '../../components/sub-area-rows';
import { spotOf, spotText, subAreaOf } from '../../electricity/unit-name';
import { alsoNote, shows } from '../../components/building-filter-logic';
import { energyAccess, onEnergyAccess, type EnergyAccess } from '../../electricity/access';
import { fmtInt, fmtKwh, fmtTime } from '../../electricity/format';
import { href } from '../../electricity/elec-routes';
import { checkMeterName, meterNames, meterSearchText } from '../../electricity/meter-name';
import { elecCss } from '../../electricity/styles';
import { STATUS_CLASS, STATUS_LABEL } from '../../electricity/meter-card';
import { toneOf } from '../../electricity/table-tones';
import { bubbleChrome } from '../../styles/bubble-chrome';
import { MetersPageBase, metersGridCss, metersResponsiveCss, type MetersFrameState, type MetersPageTexts } from '../meters-page-base';
import { LiveTouches, meterLive } from '../../meter-control/live';
import { tr } from '../../i18n/msg/screens';
import { vt } from '../../i18n/virtual-meters';
import type { VirtualItem } from '../../api/electricity-virtual';
import { countedMark, virtualMark } from '../../virtual-meters/marks';
import { floorOf } from '../../virtual-meters/model';
import { VirtualData, virtualStore } from '../../virtual-meters/store';
import { placeText } from '../../virtual-meters/words';

/** The entry of the areas that lists the virtual meters alone. */
const VIRTUAL = '_virtual';
/** A row of the table: a meter, a virtual meter, or the heading above the rows of one of them. */
type Row = Meter | VirtualItem | { id: string; head: string };
const virtualOf = (r: Row): VirtualItem | null => ('now' in r ? r : null);

/** The words of the shared parts of the page (screens/meters-page-base.ts). */
const TEXTS: MetersPageTexts = {
  search: tr('חיפוש מונה'),
  view: tr('תצוגה'),
  cards: tr('כרטיסים'),
  table: tr('טבלה'),
  area: tr('אזור'),
  areas: tr('אזורים'),
  allAreas: tr('כל האזורים'),
  fold: tr('כיווץ'),
  unfold: tr('הרחבה'),
  addMeter: tr('הוספת מונה'),
  loadError: tr('לא ניתן לטעון את המונים'),
  retry: tr('נסה שוב'),
};

/**
 * תשתיות › מוני חשמל › מונים (CR-023, mockups "מונים: טבלה / כרטיסים / טעינה / ריק / שגיאה", "כרטיס מונה", "הוספת מונה"): the tiles, the floors and
 * areas tree (per-floor collapse) beside a table or cards of the meters, search, the meter card in a drawer (`?meter=<id>`), the wizard that connects
 * several meters (`?connect=1`, electricity/connect-wizard.ts) and the dialog that adds a sensor chosen by hand (`?add=1`) with the search by name and the kWh / kW verdicts. Meters carry no money: the screen needs only `energy.view`; `energy.manage` adds the
 * add button and the card's actions. CR-DUP-METERS-2440: the page's frame, head row, areas tree, poll and filters are screens/meters-page-base.ts;
 * this file is the electricity adapter (the kWh tiles, table, cards and rows, the add dialog with the meter picker, and the meter card).
 */
@customElement('elec-meters-page')
export class ElecMetersPage extends MetersPageBase<Meter, EnergyAccess> {
  /** METER-CONTROL-2780: drawn again when what the meters say now changes. */
  protected readonly live = new LiveTouches(this);
  @state() private picked: string[] = [];
  /** the friendly name typed for each picked sensor (pre-filled from the picker's suggestion) */
  @state() private pickedNames: Record<string, string> = {};
  @state() private nameTouched = false;
  @state() private adding = false;
  @state() private addErrors: string[] = [];

  static styles = [
    elecCss,
    metersGridCss,
    css`
      /* "new" beside the title of the virtual meters: words, as in the list of meter control */
      .vnew {
        display: inline-flex;
        align-items: center;
        gap: 0.3em;
        min-block-size: 2.75rem;
        padding: 0 0.75rem;
        border: 0;
        border-radius: var(--sw-r-md);
        background: none;
        color: var(--sw-accent-text);
        font: inherit;
        cursor: pointer;
      }
      .vnew:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        outline-offset: calc(-1 * var(--sw-focus-w));
      }
      :host {
        display: flex;
        flex-direction: column;
        gap: 14px;
        min-inline-size: 0;
      }
      .head .inp {
        flex: 0 1 280px;
      }
      .ent {
        font-weight: var(--sw-fw-regular);
        font-size: var(--sw-fs-sm);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-inline-size: 100%;
      }
      .phone-only {
        display: none;
      }
      .notice {
        font-size: var(--sw-fs-sm);
        color: var(--sw-success-text, var(--sw-live-text));
      }
      .errs {
        display: flex;
        flex-direction: column;
        gap: 6px;
        margin-block-start: 8px;
      }
    `,
    metersResponsiveCss,
    css`
      @media (max-width: 899px) {
        .phone-only {
          display: flex;
        }
        .desk-only {
          display: none;
        }
      }
      /* R5 fix: the R5 type (bolder chips and names) made the meters table 8 px wider than its card at 1024 px (classic); the cells
         give 2 px of inline padding a side back so the table fits its card again. The sensor's name line is cut at 320 px. */
      sw-table[data-meters-table] {
        --sw-table-cell-pad: 12px 10px;
        --sw-table-trunc: 320px;
        --meters-place: calc(var(--sw-s-10) * 6);
      }
      @media (max-width: 1439px) {
        sw-table[data-meters-table] {
          --sw-table-trunc: calc(var(--sw-s-10) * 6);
          --meters-place: calc(var(--sw-s-10) * 5);
        }
      }
      sw-table[data-meters-table][fit] {
        --sw-table-cell-pad: calc(var(--sw-s-1) * 3) calc(var(--sw-s-1) * 1.75);
        --sw-table-fit-min: 7rem;
        --meters-place: clamp(5.75rem, calc(100vw - var(--sw-s-10) * 25.75), calc(var(--sw-s-10) * 5));
        --meters-place-is: var(--meters-place);
        --meters-place-lines: 2;
      }
      @media (max-width: 1099px) {
        sw-table[data-meters-table][fit] {
          --meters-place: clamp(5rem, calc(100vw - var(--sw-s-10) * 24), 8.5rem);
        }
      }
    `,
    bubbleChrome,
  ];

  constructor() {
    super({ viewKey: 'sw.elec.meters.view', collapseKey: 'sw.elec.meters.collapsed', route: '/infra/electricity/meters', access: energyAccess, onAccess: onEnergyAccess });
  }

  // ---- VIRTUAL-METER-UI-2810: the virtual meters stand on top of the list. They are in no number of this page: not in the tiles, not in "reporting", not in a floor.
  protected readonly virtualData = new VirtualData(this);
  /** Those that match the building, the area and the search. */
  private virtuals(): readonly VirtualItem[] {
    const area = this.areaFilter;
    const needle = this.q.trim().toLowerCase();
    return virtualStore.of(this.building).filter((v) => (!area || area === VIRTUAL || area === `floor:${floorOf(v)}`) && (!needle || [v.name, this.placeOf(v), vt('virtual')].join(' ').toLowerCase().includes(needle)));
  }
  private placeOf(v: VirtualItem): string {
    return placeText(v.place, (this.buildingMeta?.buildings.length ?? 0) > 1);
  }
  protected morePlaces() {
    const n = virtualStore.of(this.building).length;
    return n ? [{ id: VIRTUAL, kind: 'area' as const, name: vt('group'), depth: 0 as const, count: n, dot: null }] : [];
  }
  protected moreRows(): number {
    return this.virtuals().length;
  }
  protected extraAdd() {
    return virtualStore.canManage && this.meters.length > 1 ? html`<sw-button class="desk-only" icon="plus" data-virtual-new @click=${() => this.openVirtual()}>${vt('add')}</sw-button>` : nothing;
  }
  private openVirtual() {
    this.setParams({ dlg: 'virtual', add: null, connect: null, meter: null });
  }
  /** The dialog is a chunk of its own, fetched when it is opened. */
  private renderVirtual() {
    if (this.params.get('dlg') !== 'virtual' || !virtualStore.canManage) return nothing;
    void import('../../virtual-meters/dialog');
    return html`<vm-dialog .meters=${this.meters} @saved=${(e: CustomEvent<{ name: string }>) => { this.setParams({ dlg: null }); this.flash(vt('shown', { name: e.detail.name })); }} @close=${() => this.setParams({ dlg: null })}></vm-dialog>`;
  }
  /** For who may change it: a meter was connected since that fits this sum. */
  private fits(v: VirtualItem): boolean {
    return virtualStore.canManage && v.new_meters.length > 0;
  }
  private fitsTag(v: VirtualItem) {
    return this.fits(v) ? html`<span class="mut" data-virtual-fits> · ${vt('fitsMark')}</span>` : nothing;
  }

  protected texts(): MetersPageTexts {
    return TEXTS;
  }

  /** The numbers above the list: of the building and the area that are chosen. */
  private readonly totals = new TotalsRead(this, () => (this.phase === 'ready' && this.meters.length ? { building: this.building || null, area: this.metersArea || null, as_set: this.metersArea ? 'true' : null } : null));

  /** The area for whatever counts meters: the list of virtual meters is no place, and the numbers above it stay those of the whole. */
  private get metersArea(): string {
    return this.areaFilter === VIRTUAL ? '' : this.areaFilter;
  }

  protected fetchMeters(anew: boolean): Promise<Meter[]> {
    return listMeters(anew);
  }

  protected async afterLoad(initial: boolean): Promise<void> {
    if (!initial) await this.totals.again();
  }

  /** MULTI-BUILDING-NEXT-2500: the meters list's building filter (services/building_filter) and each meter's buildings. */
  protected readBuildingFilter() {
    return meterBuildingFilter();
  }

  protected inBuilding(m: Meter, building: string): boolean {
    return shows(m.buildings, building);
  }

  /** Q67: " · גם ב..." after the area of a meter that serves the chosen building and others (nothing otherwise). */
  private alsoTag(m: Meter) {
    const note = alsoNote(m.buildings, this.building, this.buildingMeta);
    return note ? html`<span class="mut" data-also> · ${note}</span>` : nothing;
  }

  protected areaTree() {
    return buildAreaTree(this.scoped());
  }

  protected inArea(m: Meter, area: string): boolean {
    if (area === VIRTUAL) return false;
    if (area.startsWith(SUB_PREFIX)) return subAreaOf(m)?.sub_area_id === area.slice(SUB_PREFIX.length);
    const floor = area.startsWith('floor:') ? area.slice(6) : '';
    return floor ? (m.floor_id ?? m.floor_name ?? '_none') === floor : spotOf(m).id === area;
  }

  protected matchesSearch(m: Meter, needle: string): boolean {
    return meterSearchText(m).includes(needle) || spotText(m).includes(needle);
  }

  private flash(text: string) {
    this.toaster.show(text, { ms: 6000 });
  }

  /** METERS-EASY-CONNECT-2780: the add button opens the wizard; one sensor chosen by hand (the dialog below) is a step aside from it. */
  protected openAdd() {
    this.setParams({ connect: '1', add: null, meter: null });
  }

  private openManual() {
    this.picked = [];
    this.pickedNames = {};
    this.nameTouched = false;
    this.addErrors = [];
    this.setParams({ add: '1', connect: null, meter: null });
  }

  private closeAdd() {
    this.setParams({ add: null });
  }

  private onPick(e: CustomEvent<{ selected: string[]; names?: Record<string, string> }>) {
    this.picked = e.detail.selected;
    const next: Record<string, string> = {};
    for (const id of this.picked) next[id] = this.pickedNames[id] ?? e.detail.names?.[id] ?? '';
    this.pickedNames = next;
  }

  /** The names this add would create: each checked, with a duplicate flag against the registered meters and the other new ones. */
  private nameChecks() {
    return this.picked.map((id) => {
      const others = [...this.meters.map((m) => m.name), ...this.picked.filter((x) => x !== id).map((x) => this.pickedNames[x] ?? '')];
      return { id, ...checkMeterName(this.pickedNames[id] ?? '', others) };
    });
  }

  private async confirmAdd() {
    if (!this.picked.length || this.adding) return;
    this.nameTouched = true;
    const checks = this.nameChecks();
    if (checks.some((c) => c.error)) return;
    this.adding = true;
    this.addErrors = [];
    const res = await addMeters(checks.map((c) => ({ entity_id: c.id, name: c.name })));
    this.adding = false;
    if (res.added.length) {
      await this.load(false);
      this.flash(res.added.length === 1 ? tr('המונה נוסף') : tr('{n} מונים נוספו', { n: res.added.length }));
    }
    if (res.failed.length) {
      this.addErrors = res.failed.map((f) => f.message);
      this.picked = res.failed.map((f) => f.entity_id);
    } else {
      this.picked = [];
      this.closeAdd();
    }
  }

  /** METERS-EASY-CONNECT-2780: a main meter says so beside its name (it is not part of the totals above). */
  private mainTag(m: Meter) {
    return m.main ? html`<span class="mut" data-main> · ${tr('מונה ראשי')}</span>` : nothing;
  }

  private statusChip(m: Meter) {
    return html`<span class="chip ${STATUS_CLASS[m.status]}" data-status=${m.status}>${STATUS_LABEL[m.status]}</span>`;
  }

  /** the status chip in a table cell: the shared tones (the module's chip classes do not reach into sw-table) */
  private statusCellChip(m: Meter) {
    return html`<span class="chip" data-tone=${toneOf(STATUS_CLASS[m.status])} data-status=${m.status}>${STATUS_LABEL[m.status]}</span>`;
  }

  private staleNote(m: Meter) {
    return m.status === 'stale' && m.last_report_at ? html` <span class="mut">${tr('מ-')}<span class="num">${fmtTime(m.last_report_at)}</span></span>` : nothing;
  }

  protected openMeter(m: Meter) {
    this.setParams({ meter: m.id });
  }
  private openRow(r: Row) {
    if (virtualOf(r)) window.location.hash = href.meter(r.id, 'meters');
    else if (!('head' in r)) this.openMeter(r as Meter);
  }
  private onVirtualKey(e: KeyboardEvent, v: VirtualItem) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    this.openRow(v);
  }

  protected renderTiles() {
    // the tiles count what the list shows: the building, or the area that was chosen in it - unless the settings keep them of the whole building
    const whole = !!this.metersArea && this.totals.whole;
    const area = whole ? '' : this.metersArea;
    // on a narrow tile the second part takes a line of its own, without the dot, and keeps off the arrow of the last tile
    const head = (name: string, arrow = false) => (whole ? html`<div class="k below" data-whole style=${arrow ? 'padding-inline-end:1.75rem' : nothing}><span>${name}</span><span><i> · </i>${tr('כל האזורים')}</span></div>` : html`<div class="k">${name}</div>`);
    const here = area ? this.scoped().filter((m) => this.inArea(m, area)) : this.scoped();
    const s = countMeters(here);
    const all = this.totals.page;
    const several = all?.reason === 'several_mains';
    const value = (t: EnergyTotal | undefined) => ((said) => (said?.virtual ? '–' : fmtInt(said?.value)))(all && t ? saidOf(all, t) : null);
    const under = (t: EnergyTotal | undefined, none: string) => {
      const said = all && t ? saidOf(all, t) : null;
      const line = (parts: string[]) => parts.map((part, i) => html`<span>${i ? html`<i> · </i>` : nothing}${part}</span>`);
      if (said?.below) return html`<div class="mut below" data-below>${line([said.below, ...said.lack])}</div>${said.virtual ? html`<div class="below virtual" data-virtual>${line([said.virtual.name, said.virtual.text])}</div>` : nothing}`;
      return !s.total || (t && t.total !== null) ? nothing : html`<div class="mut">${t ? none : this.totals.failed ? tr('הסכום לא נטען') : tr('טוען…')}</div>`;
    };
    return html`<div class="tiles" data-tiles>
      <div class="tile">${head(tr('היום'))}<div class="v"><span class="num" data-today>${value(all?.today)}</span><span class="u">${tr('קוט״ש')}</span></div>${under(all?.today, tr('אין נתון להיום'))}</div>
      <div class="tile">${head(tr('מתחילת החודש'))}<div class="v"><span class="num" data-month>${value(all?.month)}</span><span class="u">${tr('קוט״ש')}</span></div>${under(all?.month, tr('אין נתון לחודש הזה'))}</div>
      <div class="tile">${head(tr('מדווחים'))}<div class="v"><span class="num" data-count="reporting">${s.reporting}</span><span class="u">${tr('מתוך {n}', { n: s.total })}</span></div></div>
      <div class="tile" ?data-warn=${s.stale > 0} style=${meterLive() ? 'position:relative' : nothing}>${head(tr('לא מדווחים'), s.stale > 0)}<div class="v" style=${s.stale ? 'color:var(--sw-warning-text)' : ''}><span class="num" data-count="stale">${s.stale}</span></div>${s.stale ? meterLive()?.silentTile() : nothing}</div>
    </div>${several ? html`<div class="row mut" style="flex-wrap:nowrap" role="status" data-several-mains><sw-icon name="route" size="16" style="flex:none"></sw-icon><span>${all.unplaced_dash && [all.today, all.month].some((t) => saidOf(all, t).value === null) ? tr('יש כמה מונים ראשיים. עד שיסודר מי מזין את מי, אין מספר מדוד.') : tr('יש כמה מונים ראשיים. עד שיסודר מי מזין את מי, הסכום הוא של היחידות.')}${this.access.manage ? html` <a class="lnk" style="display:inline" href=${href.settings('meter-tree')}>${tr('סידור המונים')}</a>` : nothing}</span></div>` : nothing}`;
  }

  /** The sensor's name under the device's name, only when it differs. */
  private entityLine(m: Meter, cls: string) {
    const s = meterNames(m).secondary;
    return s ? html`<div class="${cls} ent" data-meter-entity title=${tr('שם הישות')}>${s}</div>` : nothing;
  }

  /** METERS-TABLE-FIT-2820: the place is not wider than `--meters-place`. In a table that fits its card the column has that width, whatever it says (the name
   * would leave it no more than its longest word), and the place is cut after two lines; the title says the whole of it. */
  private placeCell(whole: string, shown: TemplateResult | string) {
    return html`<span data-meter-place title=${whole} style="display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:var(--meters-place-lines,none);overflow:hidden;overflow-wrap:break-word;inline-size:var(--meters-place-is,auto);max-inline-size:var(--meters-place)">${shown}</span>`;
  }
  private placeWords(m: Meter): string {
    return [spotOf(m).name, m.floor_name, alsoNote(m.buildings, this.building, this.buildingMeta)].filter(Boolean).join(' · ');
  }

  /** CR-CMP2-TABLES-CONSUMPTION-2450 (owner N10): the meters table is the shared sw-table - the name (+ the sensor's name; each line cut
   * with an ellipsis), the area (its floor steps out at the module's narrow edge, `narrow`), the three readings (LTR figures at the reading
   * end), the status chip in the shared tones (+ since when a stale meter is silent) and the accounts count (steps out at `narrow`). The table is the list's
   * card and its scroll box (the header row stays in place); a row opens the meter card (click, Enter / Space; the block arrows walk the
   * rows). Row hook `data-meter`. */
  private tableColumns(showAcc: boolean): TableColumn<Meter>[] {
    const meters: TableColumn<Meter>[] = [
      {
        key: 'name',
        label: tr('שם'),
        kind: 'truncate',
        cellTitle: (m) => [[meterNames(m).primary, meterNames(m).secondary].filter(Boolean).join(' - '), this.tight ? this.placeWords(m) : ''].filter(Boolean).join(' · '),
        render: (m) => html`<span class="t1">${meterNames(m).primary}${this.mainTag(m)}</span>${this.tight ? html`<span class="t2" data-meter-place>${this.placeWords(m) || '-'}</span>` : nothing}${this.entityLine(m, 't2')}`,
      },
      { key: 'area', label: tr('אזור'), render: (m) => this.placeCell(this.placeWords(m), html`${spotOf(m).name ?? '-'}${this.narrow ? nothing : html`<span class="mut"> · ${m.floor_name ?? ''}</span>`}${this.alsoTag(m)}`) },
      { key: 'reading', label: tr('קריאה נוכחית (קוט״ש)'), kind: 'num', render: (m) => fmtKwh(m.reading_kwh) },
      { key: 'today', label: tr('היום'), kind: 'num', render: (m) => fmtKwh(m.today_kwh) },
      { key: 'month', label: tr('מתחילת החודש'), kind: 'num', render: (m) => fmtKwh(m.month_kwh) },
      { key: 'status', label: tr('מצב'), kind: 'status', render: (m) => html`${this.statusCellChip(m)}${this.staleNote(m)}${meterLive()?.mark(m.id, this.compact)}` },
    ];
    if (showAcc && !this.narrow) meters.push({ key: 'accounts', label: tr('בקבוצות'), render: (m) => (m.accounts_count ? String(m.accounts_count) : html`<span class="mut">-</span>`) });
    // a virtual meter has a place, two numbers and a mark; it has no counter, no sensor and no account
    const virtual: Record<string, (v: VirtualItem) => unknown> = {
      name: (v) => (this.compact ? html`<span class="t1">${v.name}</span><span class="t2">${virtualMark()}${this.fitsTag(v)}</span>${this.tight ? html`<span class="t2" data-meter-place>${this.placeOf(v)}</span>` : nothing}` : html`<span class="t1">${v.name}<span style="margin-inline-start:0.6em">${virtualMark()}</span>${this.fitsTag(v)}</span>`),
      area: (v) => this.placeCell(this.placeOf(v), this.placeOf(v)),
      today: (v) => fmtKwh(v.today.value),
      month: (v) => fmtKwh(v.month.value),
      status: (v) => countedMark(v.today, { table: true, short: this.compact }),
    };
    // in the least room the place stands under the name
    return meters.filter((c) => !(this.tight && c.key === 'area')).map((c): TableColumn<Meter> => ({
      ...c,
      ...(c.cellTitle ? { cellTitle: (r: Meter) => ((v) => (v ? [v.name, this.tight ? this.placeOf(v) : '', this.fits(v) ? vt('fitsMark') : ''].filter(Boolean).join(' · ') : (c.cellTitle?.(r) ?? '')))(virtualOf(r)) } : {}),
      render: (r: Meter) => {
        const v = virtualOf(r);
        return (v ? (virtual[c.key]?.(v) ?? html`<span class="mut">-</span>`) : c.render?.(r)) as TemplateResult | string;
      },
    }));
  }

  /** The virtual meters under a heading of their own, then the meters. */
  private withHeads(list: readonly Meter[]): readonly Row[] {
    const mine = this.virtuals();
    if (!mine.length) return list;
    return [{ id: 'head:virtual', head: vt('groupN', { n: mine.length }) }, ...mine, ...(list.length ? [{ id: 'head:meters', head: vt('metersN', { n: list.length }) }, ...list] : [])];
  }

  protected renderTable(list: Meter[]) {
    const showAcc = list.some((m) => m.accounts_count != null);
    return html`<sw-table class="t card flush scrollx desk-only" data-meters-table ?fit=${this.compact} .columns=${this.tableColumns(showAcc) as unknown as TableColumn[]} .rows=${this.withHeads(list) as unknown as Record<string, unknown>[]} .groupHeading=${(r: Record<string, unknown>) => (r.head as string | undefined) ?? null}
      .rowAttrs=${(r: Record<string, unknown>) => ('head' in r ? {} : { 'data-meter': String(r.id) })} @row-select=${(e: CustomEvent<{ row: Record<string, unknown> }>) => this.openRow(e.detail.row as unknown as Row)}></sw-table>`;
  }

  protected renderCards(list: Meter[]) {
    return html`<div class="cards desk-only" data-meters-cards>${this.virtuals().map((v) => html`<div class="card mcard" role="button" tabindex="0" data-meter=${v.id} @click=${() => this.openRow(v)} @keydown=${(e: KeyboardEvent) => this.onVirtualKey(e, v)}>
      <div class="row"><b>${v.name}</b><span class="sp"></span>${virtualMark()}</div>
      <div class="mut">${this.placeOf(v)}${this.fitsTag(v)}</div>
      <div class="row" style="align-items:baseline"><span class="big num">${fmtKwh(v.today.value)}</span><span class="mut">${tr('קוט״ש היום')}</span><span class="sp"></span>${countedMark(v.today)}</div></div>`)}${list.map((m) => html`<div class="card mcard" role="button" tabindex="0" data-meter=${m.id} @click=${() => this.openMeter(m)} @keydown=${(e: KeyboardEvent) => this.onKey(e, m)}>
      <div class="row"><b>${meterNames(m).primary}${this.mainTag(m)}</b><span class="sp"></span>${this.statusChip(m)}${meterLive()?.mark(m.id)}</div>
      ${this.entityLine(m, 'mut')}
      <div class="mut">${spotOf(m).name ?? ''}${m.floor_name ? ` · ${m.floor_name}` : ''}${this.alsoTag(m)}</div>
      <div class="row" style="align-items:baseline"><span class="big num">${fmtKwh(m.today_kwh)}</span><span class="mut">${tr('קוט״ש היום')}</span><span class="sp"></span><span class="mut num">${fmtKwh(m.reading_kwh)}</span></div></div>`)}</div>`;
  }

  /** The phone's list (the same rows as the table, one line of context). */
  protected renderRows(list: Meter[]) {
    const mine = this.virtuals();
    // the heading holds the button that makes one, so it stands for a manager while there are none yet
    const heading = mine.length || (virtualStore.canManage && this.meters.length > 1 && !this.q.trim() && !this.areaFilter);
    return html`<div class="list phone-only" style="flex-direction:column" data-meters-rows>${heading ? html`<div data-virtual-head style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;min-block-size:2.75rem;padding-inline-start:0.75rem;font-weight:600"><span>${vt('group')}<span class="mut" style="margin-inline-start:0.5em;font-weight:400">${mine.length || vt('noneYet')}</span></span>
        ${virtualStore.canManage ? html`<button type="button" class="vnew" data-virtual-new aria-label=${vt('makeNew')} title=${vt('makeNew')} @click=${() => this.openVirtual()}><sw-icon name="plus" size="16"></sw-icon>${vt('addShort')}</button>` : nothing}</div>` : nothing}
      ${mine.map((v) => html`<div class="li pick" role="button" tabindex="0" data-meter=${v.id} @click=${() => this.openRow(v)} @keydown=${(e: KeyboardEvent) => this.onVirtualKey(e, v)}>
      <div class="grow"><div class="t1">${v.name}</div><div class="t2">${this.placeOf(v)}${this.fitsTag(v)} · ${tr('היום')} <span class="num">${fmtKwh(v.today.value)}</span> ${tr('קוט״ש')}</div></div>
      <div style="display:grid;justify-items:end;gap:var(--sw-s-1)">${virtualMark()}${countedMark(v.today)}</div></div>`)}
      ${mine.length && list.length ? html`<div style="padding:0.5rem 0.75rem 0;font-weight:600">${vt('metersN', { n: list.length })}</div>` : nothing}${list.map((m) => html`<div class="li pick" role="button" tabindex="0" data-meter=${m.id} @click=${() => this.openMeter(m)} @keydown=${(e: KeyboardEvent) => this.onKey(e, m)}>
      <div class="grow"><div class="t1">${meterNames(m).primary}${this.mainTag(m)}</div>${this.entityLine(m, 't2')}<div class="t2">${spotOf(m).name ?? ''}${this.alsoTag(m)} · ${tr('היום')} <span class="num">${fmtKwh(m.today_kwh)}</span> ${tr('קוט״ש')}</div></div>
      <div style="text-align:end">${this.statusChip(m)}<div class="t2 num" style="margin-block-start:4px">${fmtKwh(m.reading_kwh)}</div>${meterLive()?.mark(m.id)}</div></div>`)}</div>`;
  }

  private renderNames() {
    return html`<div class="names" data-add-names>
      ${this.nameChecks().map((c, i) => {
        const show = c.error && (this.nameTouched || c.duplicate);
        return html`<div class="fld">
          <label for="mn${i}">${this.picked.length > 1 ? tr('שם המונה {n}', { n: i + 1 }) : tr('שם המונה')}</label>
          <div class="inp ${show ? 'err' : ''}"><input id="mn${i}" data-add-name=${c.id} autocomplete="off" aria-invalid=${show ? 'true' : 'false'} .value=${this.pickedNames[c.id] ?? ''}
            @input=${(e: Event) => (this.pickedNames = { ...this.pickedNames, [c.id]: (e.target as HTMLInputElement).value })} /></div>
          ${show ? html`<div class="msg" role="alert" data-add-name-error>${c.error}</div>` : nothing}
        </div>`;
      })}
    </div>`;
  }

  /** The wizard is a chunk of its own, fetched when it is opened. */
  private renderConnect() {
    if (this.params.get('connect') !== '1' || !this.access.manage) return nothing;
    void import('../../electricity/connect-wizard');
    return html`<elec-connect-wizard .taken=${this.meters.map((m) => m.name)} @connected=${() => void this.load(false)} @manual=${() => this.openManual()} @close=${() => this.setParams({ connect: null })}></elec-connect-wizard>`;
  }

  protected renderAdd() {
    const open = this.params.get('add') === '1' && this.access.manage;
    return html`${this.renderVirtual()}${this.renderConnect()}<sw-dialog ?open=${open} wide heading=${tr('הוספת מונה')} data-add-dialog @close=${() => this.closeAdd()}>
      ${open ? html`<elec-meter-picker mode="register" multi .selected=${this.picked} @change=${(e: CustomEvent<{ selected: string[]; names?: Record<string, string> }>) => this.onPick(e)}></elec-meter-picker>` : nothing}
      ${open && this.picked.length ? this.renderNames() : nothing}
      ${this.addErrors.length ? html`<div class="errs" data-add-errors>${this.addErrors.map((m) => html`<div class="alert err" role="alert">${m}</div>`)}</div>` : nothing}
      <sw-button slot="footer" variant="primary" data-add-confirm ?disabled=${!this.picked.length || this.adding || this.nameChecks().some((c) => c.duplicate)} @click=${() => void this.confirmAdd()}>${tr('הוספה')}${this.picked.length > 1 ? ` (${this.picked.length})` : ''}</sw-button>
      <sw-button slot="footer" data-add-cancel @click=${() => this.closeAdd()}>${tr('ביטול')}</sw-button>
    </sw-dialog>`;
  }

  protected frame(state: MetersFrameState, body: TemplateResult) {
    return html`<div data-elec="meters" data-state=${state} aria-busy=${state === 'loading' ? 'true' : nothing} style=${state === 'ready' ? 'display:flex;flex-direction:column;gap:14px' : nothing}>${body}</div>`;
  }

  protected renderForbidden() {
    return html`<sw-state-panel state="forbidden" data-elec="meters" data-state="forbidden"></sw-state-panel>`;
  }

  protected skeletonRow(cells: TemplateResult) {
    return html`<div class="row" style="padding:10px 0">${cells}</div>`;
  }

  protected renderEmpty(addButton: TemplateResult | typeof nothing) {
    return html`<sw-state-panel icon="bolt" state="empty" heading=${tr('אין מונים עדיין')}>${addButton}</sw-state-panel>`;
  }

  protected renderNoResults() {
    return html`<sw-state-panel icon="bolt" state="empty" compact heading=${tr('לא נמצאו מונים')} data-no-results></sw-state-panel>`;
  }

  protected renderCard(meterId: string) {
    return html`<elec-meter-card .meterId=${meterId} ?canManage=${this.access.manage} @close=${() => this.setParams({ meter: null })} @changed=${() => void this.load(false)}></elec-meter-card>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'elec-meters-page': ElecMetersPage;
  }
}
