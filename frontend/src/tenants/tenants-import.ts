import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import '../components/sw-state-panel';
import '../components/sw-segmented';
import '../components/sw-field';
import '../components/sw-button';
import '../components/sw-icon';
import { pictureFills, type TenantsStructurePicture } from './structure-picture';
import type { SegmentedChange } from '../components/sw-segmented';
import { ApiError, describeError } from '../api/client';
import { saveBlob } from '../api/download';
import { importApply, importPreview, importTemplate, type TenantsImportPreview, type TenantsImportRow, type TenantsStructureEditor } from '../api/tenants-structure';
import { ONE_PAGE, STEPS_MQ, errorRowsCsv, errorsFileName, fitRestarts, floorFitStep, importRows, looseFit, type FitRestart, type FloorFit, type FloorFitRead } from './structure-logic';
import { scrollParentOf } from '../screens/devices-shared';
import { docLang, docLangRaw } from '../i18n/core';
import type { TenantUnitTypes, UnitBase } from '../api/tenants-unit-types';
import { addUnitType } from '../api/tenants-unit-types';
import { BASES, newTypeForm, typeInput, typeWord, unanswered } from './unit-types-logic';
import { sw, tw, twAny, unitsW, type SiteKind, type TsKey } from '../i18n/tenants-structure';
import { inLang, unitName } from '../i18n/unit-name';

/** The file's rows page inside their panel (a control screen never scrolls): the most rows a page shows; a low screen shows fewer. */
const ROWS_PER_PAGE = 6;
/** UNIT-TYPES-2780: the type words waiting for an answer, a page of them; the two answers that are no type */
const WORDS_PER_PAGE = 2;
const LEAVE = '-skip';
const CREATE = '-new';
type Step = 'file' | 'building' | 'will';

/**
 * TENANTS-STRUCT-2690: the file import of the structure editor (the "ייבוא מקובץ" mode of tenants/tenants-structure.ts). The user picks a
 * CSV or Excel file; the server reads it against the building and answers what it will create and which rows are wrong - nothing is
 * stored. Three panels: the file (the columns it found, its rows with what each does or why it is wrong, paged), the building as the
 * import will leave it (new floors and units marked new), and what saving creates, with the one save button and the rows with errors
 * as a file to fix and import again. A preview the building no longer matches is refused by the server; the screen reads the same
 * file again and says so. Numbers are masked here as everywhere. Fires `imported` ({ structure }) after a save.
 * UNIT-TYPES-2780: a type word nobody knows is a question, not a refusal: the summary asks about each word once - a type, "vacant", a new
 * type with that name (whoever may add types), or without its rows - and reads the same file again with the answers. Saving waits for them.
 * TENANTS-IMPORT-TEMPLATE-2740: before a file is chosen, the guidance line points to the template and two buttons download it (Excel
 * and CSV, in the screen's language): every column the import reads and one sample row, written by the server from the importer's own
 * column names.
 * SCREEN-FIXES-2780: the screen fits the height it is given like the editor beside it, measured and never scrolled (structure-logic.ts
 * `floorFitStep`): the building's picture pages its floors by the height left for them (it showed ten a page, and 40 floors scrolled the
 * shell), the file's rows page the same way, a wide screen too low for the three panels shows them one at a time, and a phone too low for
 * the summary shows its counts two in a row, without their explanations.
 */
@customElement('tenants-import')
export class TenantsImport extends LitElement {
  @property({ attribute: false }) view: TenantsStructureEditor | null = null;
  @property({ attribute: 'building-name' }) buildingName = '';
  @property() kind: SiteKind = 'residential';
  @property({ attribute: false }) types: TenantUnitTypes | null = null;
  /** UNIT-TYPES-2780: the answers so far ({word: a type or `vacant`}), the words whose rows stay out, the word a type is being made for */
  @state() private kinds: Readonly<Record<string, string>> = {};
  @state() private left: ReadonlySet<string> = new Set();
  @state() private making: { word: string; base: UnitBase } | null = null;
  @state() private wordPage = 0;
  @state() private file: File | null = null;
  @state() private preview: TenantsImportPreview | null = null;
  @state() private busy = false;
  @state() private fetching = false;
  @state() private error = '';
  @state() private note = '';
  /** The first row of the page shown (a page of another size shows it still). */
  @state() private from = 0;
  @state() private step: Step = 'file';
  @query('input[type=file]') private input!: HTMLInputElement;
  /** The layout measured for the height the screen is given: the picture's pages, the file's rows a page, the panels one at a time (`steps`)
   * and the summary's counts close together (`parts`). */
  @state() private fit: FloorFit = looseFit('', ROWS_PER_PAGE);
  private fitLog: FitRestart[] = [];
  private fitting = false;
  private fitFrame = 0;
  private fitRo: ResizeObserver | null = null;
  private fitWatched: Element[] = [];
  private onFonts = () => this.fitSoon();
  /** FLAKY-TENANTS-2790: a new size of the scroller is fitted before the frame is painted, a new size of the panels in the next one (as
   * tenants-structure.ts `onSize`). */
  private onSize = (entries: ResizeObserverEntry[]) => {
    if (entries.some((e) => !this.renderRoot.contains(e.target))) void this.fitNow();
    else this.fitSoon();
  };
  /** The panel last worked on: the one shown when the measure turns the panels one at a time. */
  private worked: Step | null = null;
  private onWork = (e: Event) => {
    const panel = e.composedPath().find((n): n is HTMLElement => n instanceof HTMLElement && n.matches('.cols > [data-step]'));
    if (panel) this.worked = panel.dataset.step as Step;
  };

  static styles = css`
    :host { display: block; min-inline-size: 0; }
    .cols { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr) minmax(0, 0.9fr); gap: var(--sw-gap-lg); align-items: stretch; }
    .panel { display: flex; flex-direction: column; gap: var(--sw-s-2); background: var(--sw-surface-solid, var(--sw-surface)); border: thin solid var(--sw-border);
      border-radius: var(--sw-r-lg); padding: var(--sw-s-3); min-inline-size: 0; }
    .panel h3 { display: flex; align-items: baseline; gap: var(--sw-s-2); margin: 0; font-size: var(--sw-fs-md); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); min-inline-size: 0; }
    .panel h3 .t { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-inline-size: 0; }
    .panel h3 small { color: var(--sw-text-2); font-weight: var(--sw-fw-regular); font-size: var(--sw-fs-xs); white-space: nowrap; }
    .sp { flex: 1; }
    .tags { display: flex; flex-wrap: wrap; gap: var(--sw-s-1); }
    .tag { display: inline-flex; align-items: center; gap: var(--sw-s-1); min-block-size: var(--sw-s-6); padding: 0 var(--sw-s-2); border-radius: var(--sw-r-pill); background: var(--sw-surface-3);
      color: var(--sw-text-2); font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-semibold); white-space: nowrap; }
    .tag[data-tone='ok'] { background: var(--sw-success-soft); color: var(--sw-success-text); }
    .tag[data-tone='acc'] { background: var(--sw-accent-soft); color: var(--sw-accent-text); }
    .tag[data-tone='bad'] { background: var(--sw-danger-soft); color: var(--sw-danger-text); }
    .tag[data-tone='off'] { text-decoration: line-through; }
    .list { display: grid; gap: var(--sw-s-1); }
    .row { display: flex; align-items: center; gap: var(--sw-s-2); padding: var(--sw-s-1) var(--sw-s-2); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; }
    .row .tx { flex: 1; display: grid; min-inline-size: 0; }
    .row .tx b { justify-self: start; max-inline-size: 100%; font-size: var(--sw-fs-sm); color: var(--sw-heading); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .row .tx small { font-size: var(--sw-fs-xs); color: var(--sw-text-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; unicode-bidi: plaintext; }
    .row .no { flex: none; min-inline-size: var(--sw-s-6); font-size: var(--sw-fs-xs); color: var(--sw-text-3); font-variant-numeric: tabular-nums; }
    .will { display: flex; align-items: center; gap: var(--sw-s-2); padding: var(--sw-s-1) var(--sw-s-2); border-radius: var(--sw-r-md); background: var(--sw-surface-2); }
    .will b.n { flex: none; min-inline-size: var(--sw-s-8); text-align: center; font-size: var(--sw-fs-2xl); font-weight: var(--sw-fw-bold); color: var(--sw-heading); font-variant-numeric: tabular-nums; }
    .will .tx { display: grid; min-inline-size: 0; }
    .will .tx b { font-size: var(--sw-fs-sm); color: var(--sw-heading); }
    .will .tx small { font-size: var(--sw-fs-xs); color: var(--sw-text-2); }
    .will[data-tone='bad'] b.n { color: var(--sw-danger-text); }
    .hint, .who { margin: 0; font-size: var(--sw-fs-xs); color: var(--sw-text-2); line-height: var(--sw-lh-tight); }
    .note { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-text); }
    .grow { flex: 1; }
    .pager { display: flex; align-items: center; justify-content: space-between; font-size: var(--sw-fs-xs); color: var(--sw-text-3); }
    /* UNIT-TYPES-2780: the type words waiting for an answer */
    .ask { display: grid; gap: var(--sw-s-2); padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-warning-soft); min-inline-size: 0; }
    .ask sw-field::part(label) { white-space: nowrap; }
    .ask h4 { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .word { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr); gap: var(--sw-s-2); align-items: center; }
    .word .tx { display: grid; min-inline-size: 0; }
    .word .tx b { justify-self: start; max-inline-size: 100%; font-size: var(--sw-fs-sm); color: var(--sw-heading); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .word .tx small { font-size: var(--sw-fs-xs); color: var(--sw-text-2); }
    .word sw-field::part(label) { display: none; }
    .keys { display: flex; flex-wrap: wrap; gap: var(--sw-s-2); }
    .pick { display: grid; gap: var(--sw-s-2); justify-items: start; }
    .tpl { display: flex; flex-wrap: wrap; gap: var(--sw-s-2); }
    input[type='file'] { display: none; }
    input.in { font: inherit; min-block-size: var(--sw-ctl-h-sm); padding: 0 var(--sw-s-2); border-radius: var(--sw-r-md); border: thin solid var(--sw-border-strong);
      background: var(--sw-surface); color: var(--sw-text); inline-size: 100%; box-sizing: border-box; }
    .steps { display: none; margin-block-end: var(--sw-s-2); --sw-seg-key-pad: var(--sw-s-2); }
    /* SMALL-FINDINGS-2780: the keys share the row, and none is narrower than its own word (English at 360 px) */
    .steps::part(key) { min-inline-size: max-content; }
    @media (max-width: 63.9375em) {
      .steps { display: block; }
      .cols { grid-template-columns: minmax(0, 1fr); }
      .cols > [data-step]:not([data-on]) { display: none; }
    }
    /* measured too low for the panels side by side (the same look as below 1024 px) */
    :host([data-fit-steps]) .steps { display: block; }
    :host([data-fit-steps]) .cols { grid-template-columns: minmax(0, 1fr); }
    :host([data-fit-steps]) .cols > [data-step]:not([data-on]) { display: none; }
    :host([data-fit-steps]) [data-import-summary] .list, [data-close] .list { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .foot { display: grid; gap: var(--sw-s-2); }
    [data-close] .foot { grid-auto-flow: column; justify-content: start; }
    [data-close] .will { gap: var(--sw-s-1); padding-inline: var(--sw-s-1); }
    [data-close] .will .tx b { font-size: var(--sw-fs-xs); line-height: var(--sw-lh-tight); }
    [data-close] .will .tx small { display: none; }
  `;

  connectedCallback() {
    super.connectedCallback();
    this.fitRo = new ResizeObserver(this.onSize);
    document.fonts?.addEventListener?.('loadingdone', this.onFonts);
    this.addEventListener('pointerdown', this.onWork);
    this.addEventListener('focusin', this.onWork);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.fitRo?.disconnect();
    this.fitRo = null;
    this.fitWatched = [];
    cancelAnimationFrame(this.fitFrame);
    document.fonts?.removeEventListener?.('loadingdone', this.onFonts);
    this.removeEventListener('pointerdown', this.onWork);
    this.removeEventListener('focusin', this.onWork);
  }

  protected willUpdate() {
    this.toggleAttribute('data-fit-steps', this.fit.steps);
  }

  protected updated() {
    const els = [scrollParentOf(this), this.renderRoot.querySelector('.cols')].filter((e): e is HTMLElement => !!e);
    if (this.fitRo && (els.length !== this.fitWatched.length || els.some((e, i) => e !== this.fitWatched[i]))) {
      this.fitRo.disconnect();
      this.fitWatched = els;
      for (const e of els) this.fitRo.observe(e, { box: this.renderRoot.contains(e) ? 'content-box' : 'border-box' });
    }
    this.fitSoon();
  }

  /** Measure in the next frame, once this render is laid out. */
  private fitSoon() {
    cancelAnimationFrame(this.fitFrame);
    this.fitFrame = requestAnimationFrame(() => void this.fitNow());
  }

  private get picture(): TenantsStructurePicture | null {
    return this.renderRoot.querySelector('tenants-structure-picture');
  }

  /** Measure and tighten until the screen fits, all before the frame is painted (as tenants-structure.ts `fitNow`). A page key drawn anew
   * gets the focus back. */
  private async fitNow() {
    if (this.fitting) return;
    this.fitting = true;
    const key = this.picture?.shadowRoot?.activeElement;
    try {
      for (let i = 0; i < 16; i++) {
        if (this.isUpdatePending) await this.updateComplete;
        await this.picture?.updateComplete;
        const read = this.fitRead();
        if (!read) break;
        let hold = false;
        if (read.key !== this.fit.key) {
          const r = fitRestarts(this.fitLog, read.key, performance.now());
          this.fitLog = r.log;
          hold = r.hold;
        }
        const next = floorFitStep(this.fit, read, hold);
        if (!next) break;
        if (next.steps && !this.fit.steps) this.step = this.worked ?? this.step;
        this.fit = next;
        await this.updateComplete;
      }
    } finally {
      this.fitting = false;
    }
    if (key && !this.picture?.shadowRoot?.activeElement) this.picture?.focusPageKey(key);
  }

  /** What the screen measures for a step of the fit: the panel that sets the height - the building's floors, the file's rows (the `floor`
   * and `list` of the fit), or the summary alone (its `wizard`: the panel that has a shorter look, not pages). */
  private fitRead(): FloorFitRead | null {
    const sc = scrollParentOf(this);
    const panel = this.renderRoot.querySelector<HTMLElement>('[data-import-building]');
    const file = this.renderRoot.querySelector<HTMLElement>('[data-import-file]');
    if (!sc || !panel || !file) return null;
    const r = sc.getBoundingClientRect();
    const shape = this.rows.map((f) => `${f.name}:${f.units.length}`).join(',');
    const over = sc.scrollHeight - sc.clientHeight;
    const wide = !matchMedia(STEPS_MQ).matches;
    const row = file.querySelector('.row');
    return {
      key: [Math.round(r.width), Math.round(r.height), this.view?.building_id, this.preview?.plan_id ?? '', docLangRaw(), shape].join('|'),
      cap: ROWS_PER_PAGE, wide, over, canOne: false,
      floor: file.getClientRects().length > 0 && (file.querySelector('.grow')?.getBoundingClientRect().height ?? 0) < 1,
      list: !!row?.getClientRects().length,
      step: (row?.getBoundingClientRect().height ?? 0) + (row ? parseFloat(getComputedStyle(row.parentElement!).rowGap) || 0 : 0),
      picture: over > 0 && pictureFills(panel) ? this.picture?.measure() : undefined,
      wizard: (!wide || this.fit.steps) && this.step === 'will',
    };
  }

  /** The building as the import will leave it (as stored, before a file is read). */
  private get rows() {
    return importRows(this.view?.floors ?? [], this.preview ?? { floors_new: [], units_new: [] });
  }

  private t(key: TsKey, vars?: Record<string, string | number>) {
    return tw(key, this.kind, { units: unitsW([...(this.view?.floors.flatMap((f) => f.units) ?? []), ...(this.preview?.units_new ?? [])], this.kind), ...vars });
  }

  private floorWord = '';

  private get word(): string {
    return this.floorWord || this.t('floorNameDefault', { n: '' }).trim();
  }

  /** Read the file; `keep`: the same file again, with the answers about its type words. */
  private async read(file: File, keep = false) {
    if (!this.view) return;
    if (!keep) {
      this.kinds = {};
      this.left = new Set();
      this.wordPage = 0;
    }
    this.making = null;
    this.file = file;
    this.busy = true;
    this.error = '';
    this.note = '';
    this.preview = null;
    this.from = 0;
    try {
      this.preview = await importPreview(this.view.building_id, file, this.word, this.kinds);
      this.step = this.worked = 'will';
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private async save() {
    const p = this.preview;
    const file = this.file;
    if (!p || !file) return;
    this.busy = true;
    try {
      const done = await importApply(p.plan_id);
      this.preview = null;
      this.file = null;
      this.note = this.t('imp.done');
      this.dispatchEvent(new CustomEvent('imported', { detail: { structure: done.structure }, bubbles: true, composed: true }));
    } catch (err) {
      const code = err instanceof ApiError ? err.code : '';
      if (code === 'tenants_import_stale' || code === 'tenants_import_gone') {
        this.busy = false;
        await this.read(file, true);
        this.note = this.t('imp.stale');
        return;
      }
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  /** UNIT-TYPES-2780: an answer about a word of the type column. A type or `vacant`: the file is read again with it. */
  private answer(word: string, value: string) {
    this.making = null;
    if (value === CREATE) {
      this.making = { word, base: 'apartment' };
      return;
    }
    const kinds = { ...this.kinds };
    const left = new Set(this.left);
    delete kinds[word];
    left.delete(word);
    if (value === LEAVE) left.add(word);
    else if (value) kinds[word] = value;
    const again = JSON.stringify(kinds) !== JSON.stringify(this.kinds);
    this.kinds = kinds;
    this.left = left;
    if (again && this.file) return this.read(this.file, true);
  }

  /** A new type with the word's own name; its rows take it. */
  private async make() {
    const m = this.making;
    if (!m || this.busy) return;
    this.busy = true;
    this.error = '';
    try {
      const saved = await addUnitType({ ...typeInput(newTypeForm(m.word)), base: m.base });
      this.dispatchEvent(new CustomEvent('types', { detail: { types: saved }, bubbles: true, composed: true }));
      this.busy = false;
      await this.answer(m.word, saved.key);
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private async downloadTemplate(format: 'xlsx' | 'csv') {
    if (!this.view) return;
    this.fetching = true;
    this.error = '';
    try {
      const blob = await importTemplate(this.view.building_id, format, docLang(['en']));
      saveBlob(blob, errorsFileName(this.t('templateFile'), this.buildingName, format));
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.fetching = false;
    }
  }

  private downloadErrors() {
    const p = this.preview;
    if (!p) return;
    const csv = errorRowsCsv(p.rows, ['#', this.t('col.floor'), sw('unit', this.kind), this.t('col.name'), this.t('act.error')], (c) => twAny(`e.${c}`, this.kind));
    saveBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), errorsFileName(this.t('errorsFile'), this.buildingName));
  }

  private rowLine(r: TenantsImportRow) {
    const person = [r.name, r.phone_masked ?? (r.name ? this.t('noPhone') : ''), r.role ? twAny(`role.${r.role}`, this.kind) : ''].filter(Boolean).join(' · ');
    const tag = r.errors.length ? { tone: 'bad', text: twAny(`e.${r.errors[0]}`, this.kind) }
      : r.action === 'create' ? { tone: 'acc', text: r.creates.map((c) => this.t(`cr.${c}`)).join(' + ') }
        : r.action === 'update' ? { tone: '', text: this.t('act.update') } : { tone: 'ok', text: this.t('act.unchanged') };
    return html`<div class="row" data-import-row=${r.row} data-action=${r.action}><span class="no">${r.row}</span>
      <div class="tx"><b dir="auto">${this.t('rowPlace', { floor: r.floor || '—', unit: unitName(r) || r.unit || '—' })}</b>${person ? html`<small>${person}</small>` : nothing}${r.depends_on?.length ? html`<small data-import-depends>${r.depends_on.map((d) => this.t('rowDepends', { unit: unitName(d), row: d.row })).join(' · ')}</small>` : nothing}</div>
      <span class="tag" data-tone=${tag.tone} title=${r.warnings.map((w) => twAny(`w.${w}`, this.kind)).join(' · ')}>${tag.text}</span></div>`;
  }

  private filePanel() {
    const p = this.preview;
    const v = this.view!;
    const per = this.fit.rows;
    const pages = p ? Math.max(1, Math.ceil(p.rows.length / per)) : 1;
    const page = Math.min(Math.floor(this.from / per), pages - 1);
    const shown = p ? p.rows.slice(page * per, page * per + per) : [];
    return html`<section class="panel" data-step="file" ?data-on=${this.step === 'file'} data-import-file>
      <h3><sw-icon name="upload" size="18"></sw-icon><span class="t" dir="auto">${this.file?.name ?? this.t('mode.import')}</span>
        ${p ? html`<small>${this.t('imp.fileRows', { n: p.file.rows })}${p.file.sheet ? html` · <span dir="auto">${p.file.sheet}</span>` : nothing}</small>` : nothing}<span class="sp"></span>
        <sw-button size="sm" icon=${this.file ? 'refresh' : 'upload'} ?disabled=${this.busy} data-import-pick @click=${() => this.input.click()}>${this.file ? this.t('imp.other') : this.t('imp.pick')}</sw-button></h3>
      <input type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" data-import-input
        @change=${(e: Event) => { const f = (e.target as HTMLInputElement).files?.[0]; (e.target as HTMLInputElement).value = ''; if (f) void this.read(f); }} />
      ${!p ? html`<div class="pick">
          <p class="hint">${this.t('imp.empty')}</p>
          <div class="tpl" data-import-templates><sw-button size="sm" icon="download" ?disabled=${this.busy || this.fetching} data-import-template="xlsx"
            @click=${() => void this.downloadTemplate('xlsx')}>${this.t('imp.template')}</sw-button><sw-button size="sm" variant="ghost" ?disabled=${this.busy || this.fetching}
            data-import-template="csv" @click=${() => void this.downloadTemplate('csv')}>${this.t('imp.templateCsv')}</sw-button></div>
          <p class="hint">${this.t('imp.formats', { kb: Math.floor(v.limits.import_bytes / 1024), rows: v.limits.import_rows })}</p>
          <sw-field label=${this.t('imp.floorWord')}><input class="in" dir="auto" maxlength="30" data-import-floor-word .value=${this.word}
            @input=${(e: Event) => (this.floorWord = (e.target as HTMLInputElement).value)} /></sw-field>
          ${this.busy ? html`<sw-state-panel state="loading" compact heading=${this.t('imp.reading')}></sw-state-panel>` : nothing}
          ${this.error ? html`<p class="note" role="alert" data-import-error>${this.error}</p>` : nothing}
        </div>`
        : html`<div class="tags" role="group" aria-label=${this.t('imp.columns')} data-import-columns>${p.columns.map((c) => html`<span class="tag" data-tone=${c.field ? 'ok' : 'off'}
            data-column=${c.field ?? ''} title=${c.field ? '' : this.t('imp.ignored')}>${c.field ? html`<sw-icon name="check" size="12"></sw-icon>` : nothing}<span dir="auto">${c.header || '—'}</span></span>`)}</div>
          <div class="list" data-import-rows>${shown.map((r) => this.rowLine(r))}</div>
          ${pages > 1 ? html`<div class="pager" data-import-pager><sw-button size="sm" variant="ghost" icon="chevronUp" iconOnly label=${this.t('floorsUp')} ?disabled=${page === 0} @click=${() => (this.from = (page - 1) * per)}></sw-button>
            <span>${page + 1} / ${pages}</span><sw-button size="sm" variant="ghost" icon="chevronDown" iconOnly label=${this.t('floorsDown')} ?disabled=${page >= pages - 1} @click=${() => (this.from = (page + 1) * per)}></sw-button></div>` : nothing}
          <div class="grow"></div>
          <p class="hint">${this.t('imp.rowsShown', { shown: p.rows_shown, n: p.totals.rows })}</p>`}
    </section>`;
  }

  /** UNIT-TYPES-2780: the words of the type column that are no type: what each means here. */
  private wordsBox(p: TenantsImportPreview) {
    const words = p.unknown_kinds ?? [];
    if (!words.length) return nothing;
    const pages = Math.ceil(words.length / WORDS_PER_PAGE);
    const page = Math.min(this.wordPage, pages - 1);
    const types = this.types?.types ?? [];
    const m = this.making;
    if (m) {
      const name = this.t('uk.createTitle', { word: m.word });
      return html`<div class="ask" role="group" aria-label=${name} data-word-make><h4>${name}</h4>
        <sw-field inline label=${this.t('uk.like')}><select data-word-base ?disabled=${this.busy} @change=${(e: Event) => (this.making = { ...m, base: (e.target as HTMLSelectElement).value as UnitBase })}>
          ${BASES.map((b) => html`<option value=${b} ?selected=${b === m.base}>${typeWord(types, b)}</option>`)}</select></sw-field>
        <div class="keys"><sw-button size="sm" variant="primary" ?disabled=${this.busy} data-word-make-yes @click=${() => void this.make()}>${this.t('uk.create.do')}</sw-button>
          <sw-button size="sm" variant="ghost" @click=${() => (this.making = null)}>${this.t('cancel')}</sw-button></div></div>`;
    }
    return html`<div class="ask" role="group" aria-label=${this.t('uk.title')} data-import-words><h4>${this.t('uk.title')}</h4>
      <p class="hint">${this.t('uk.hint')}</p>
      ${words.slice(page * WORDS_PER_PAGE, page * WORDS_PER_PAGE + WORDS_PER_PAGE).map((w) => {
        const now = this.left.has(w.word) ? LEAVE : w.type ?? '';
        const hint = w.suggestion && !now ? w.suggestion : '';
        const opt = (value: string, text: string) => html`<option value=${value} ?selected=${value === now}>${text}</option>`;
        return html`<div class="word" data-word=${w.word}><div class="tx"><b dir="auto" title=${w.word}>${w.word}</b><small>${w.rows === 1 ? this.t('uk.row') : this.t('uk.rows', { n: w.rows })}</small></div>
          <sw-field label=${this.t('uk.choose')}><select data-word-type aria-label=${`${w.word}: ${this.t('uk.choose')}`} ?disabled=${this.busy} .value=${live(now)} @change=${(e: Event) => void this.answer(w.word, (e.target as HTMLSelectElement).value)}>
            ${opt('', this.t('uk.choose'))}
            ${hint ? opt(hint, this.t('uk.maybe', { type: typeWord(types, hint) })) : nothing}
            ${this.types?.can_manage ? opt(CREATE, this.t('uk.create')) : nothing}
            ${types.filter((x) => x.key !== hint).map((x) => opt(x.key, inLang(x.one)))}
            ${opt('vacant', this.t('uk.vacant'))}${opt(LEAVE, this.t('uk.skip'))}</select></sw-field></div>`;
      })}
      ${pages > 1 ? html`<div class="pager" data-word-pager><sw-button size="sm" variant="ghost" icon="chevronUp" iconOnly label=${this.t('uk.prev')} ?disabled=${page === 0} @click=${() => (this.wordPage = page - 1)}></sw-button>
        <span>${page + 1} / ${pages}</span><sw-button size="sm" variant="ghost" icon="chevronDown" iconOnly label=${this.t('uk.next')} ?disabled=${page >= pages - 1} @click=${() => (this.wordPage = page + 1)}></sw-button></div>` : nothing}</div>`;
  }

  private willPanel() {
    const p = this.preview;
    const items = p ? [
      { n: p.totals.floors_new, t: this.t('imp.floorsNew'), s: this.t('imp.floorsNewHint'), tone: 'acc', key: 'floors' },
      { n: p.totals.units_new, t: this.t('imp.unitsNew'), s: p.units_new.slice(0, 4).map((u) => unitName(u)).join(', '), tone: 'acc', key: 'units' },
      { n: p.totals.cards_new, t: this.t('imp.cardsNew'), s: this.t('imp.cardsNewHint'), tone: 'ok', key: 'cards' },
      { n: p.totals.cards_updated, t: this.t('imp.cardsUpdated'), s: this.t('imp.cardsUpdatedHint'), tone: '', key: 'updated' },
      { n: p.totals.links ?? 0, t: this.t('imp.links'), s: this.t('imp.linksHint'), tone: '', key: 'links' },
      { n: p.totals.areas ?? 0, t: this.t('imp.areas'), s: this.t('imp.areasHint'), tone: '', key: 'areas' },
      { n: p.totals.unchanged, t: this.t('imp.unchanged'), s: '', tone: '', key: 'unchanged' },
      { n: p.totals.errors, t: this.t('imp.errors'), s: this.t('imp.errorsHint'), tone: 'bad', key: 'errors' },
    ].filter((x) => x.n > 0 || x.key === 'errors' || x.key === 'cards') : [];
    const nothingToSave = !!p && p.totals.floors_new + p.totals.units_new + p.totals.cards_new + p.totals.cards_updated + (p.totals.links ?? 0) + (p.totals.areas ?? 0) === 0;
    const allowed = !!p && p.can_apply;
    const waits = unanswered(p, this.left).length > 0;
    return html`<section class="panel" data-step="will" ?data-on=${this.step === 'will'} ?data-close=${this.fit.parts} data-import-summary>
      <h3>${this.t('imp.will')}</h3>
      ${p ? html`<div class="list">${items.map((x) => html`<div class="will" data-tone=${x.tone} data-will=${x.key}><b class="n">${x.n}</b>
          <div class="tx"><b>${x.t}</b>${x.s ? html`<small dir="auto">${x.s}</small>` : nothing}</div></div>`)}</div>`
        : html`<p class="hint">${this.t('imp.empty')}</p>`}
      ${p ? this.wordsBox(p) : nothing}
      ${this.note ? html`<p class="note" role="status" data-import-note>${this.note}</p>` : nothing}
      ${p && this.error ? html`<p class="note" role="alert" data-import-error>${this.error}</p>` : nothing}
      <div class="grow"></div>
      <p class="who">${this.t('imp.who')}</p>
      ${p && !allowed && !nothingToSave ? html`<p class="hint" data-import-no-right>${this.t('imp.noRight')}</p>` : nothing}
      <div class="foot"><sw-button variant="primary" ?disabled=${!p || this.busy || nothingToSave || !allowed || waits} data-import-save @click=${() => void this.save()}>
        ${nothingToSave ? this.t('imp.saveNothing') : this.t('imp.save')}</sw-button>
      ${p && p.totals.errors ? html`<sw-button icon="download" ?disabled=${this.busy} data-import-errors @click=${() => this.downloadErrors()}>${this.t('imp.downloadErrors')}</sw-button>` : nothing}</div>
    </section>`;
  }

  render() {
    if (!this.view) return html`<sw-state-panel state="loading"></sw-state-panel>`;
    const rows = this.rows;
    const n = rows.reduce((s, f) => s + f.units.length, 0);
    return html`<sw-segmented class="steps" size="sm" block label=${this.t('steps')} data-import-steps .value=${this.step}
        .options=${(['file', 'building', 'will'] as const).map((s) => ({ value: s, label: this.t(s === 'will' ? 'step.will' : s === 'file' ? 'step.file' : 'step.building'), attrs: { 'data-step-key': s } }))}
        @change=${(e: CustomEvent<SegmentedChange>) => (this.step = this.worked = e.detail.value as Step)}></sw-segmented>
      <div class="cols" data-import-view>
        ${this.filePanel()}
        <section class="panel" data-step="building" ?data-on=${this.step === 'building'} data-import-building>
          <h3><span class="t">${this.buildingName}</span><small>${this.t('picTitle', { n, floors: rows.length })}</small></h3>
          <tenants-structure-picture .rows=${rows} .types=${this.types?.types ?? []} .pages=${this.fit.pages ?? ONE_PAGE} kind=${this.kind} .interactive=${false} label=${this.buildingName}></tenants-structure-picture>
        </section>
        ${this.willPanel()}
      </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tenants-import': TenantsImport;
  }
}
