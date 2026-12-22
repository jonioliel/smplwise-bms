import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import '../components/sw-button';
import '../components/sw-dialog';
import '../components/sw-field';
import '../components/sw-icon';
import '../components/sw-pager';
import '../components/sw-segmented';
import '../components/sw-state-panel';
import type { IconName } from '../components/sw-icon';
import type { SegmentedChange } from '../components/sw-segmented';
import { ApiError, describeError } from '../api/client';
import {
  addUnitType, changeUnitType, removeUnitType, unitTypes, type TenantUnitType, type TenantUnitTypeSaved, type TenantUnitTypes, type UnitBase, type UnitTypeInput,
} from '../api/tenants-unit-types';
import { FitRows } from './fit-rows';
import { BASES, OTHER_LANGS, newTypeForm, typeForm, typeFormValid, typeInput, typeWord, type OtherLang, type TypeForm } from './unit-types-logic';
import { ts, tsAny } from '../i18n/tenants-screens';
import { inLang } from '../i18n/unit-name';

/** The most types a page lists; fewer where the window is lower (FitRows). */
const ROWS = 12;
const ROWS_MIN = 3;
/** The preview's number: a room, a shop and a floor all read naturally with it. */
const SAMPLE = '12';

/**
 * UNIT-TYPES-2780 (docs/changes/UNIT-TYPES-2780.md): הגדרות › קשרי דיירים › סוגי יחידות - what a unit can be called. The product's types
 * can be renamed (and get their own word back), the administrator adds his own with no new release: one unit, several units, what it
 * behaves like (payments by kind, message audiences and the residents' page follow that), an icon and - optionally - the words in the
 * other languages; without them the Hebrew word is shown. A type that units have is removed only with the type they take instead.
 * The list pages by the height of the window and never scrolls. Fires `types` ({ types }) after a write.
 */
@customElement('tenants-unit-types')
export class TenantsUnitTypes extends LitElement {
  @state() private data: TenantUnitTypes | null = null;
  @state() private error = '';
  @state() private note = '';
  @state() private page = 0;
  @state() private form: TypeForm | null = null;
  @state() private formLang: OtherLang = 'en';
  @state() private dropping: TenantUnitType | null = null;
  @state() private instead = '';
  @state() private busy = false;
  @state() private failure = '';
  private fit = new FitRows(this, {
    cap: () => ROWS, min: ROWS_MIN, key: () => String(!!this.note), row: () => this.renderRoot.querySelector<HTMLElement>('[data-type-row]')?.getBoundingClientRect().height ?? 0,
  });

  static styles = css`
    :host { display: block; max-inline-size: 52rem; }
    .card { background: var(--sw-surface-solid, var(--sw-surface)); border: thin solid var(--sw-border); border-radius: var(--sw-r-lg); padding: var(--sw-s-2) var(--sw-s-5); box-shadow: var(--sw-shadow-1); }
    .head { display: flex; align-items: center; gap: var(--sw-s-3); padding-block: var(--sw-s-2); }
    .head p { flex: 1; min-inline-size: 0; margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); line-height: var(--sw-lh-tight); }
    .row { display: flex; align-items: center; gap: var(--sw-s-3); padding-block: var(--sw-s-1); min-block-size: calc(var(--sw-s-10) + var(--sw-s-1)); border-block-start: thin solid var(--sw-border); min-inline-size: 0; box-sizing: border-box; }
    .ic { flex: none; display: grid; place-items: center; inline-size: var(--sw-s-8); block-size: var(--sw-s-8); border-radius: var(--sw-r-md); background: var(--sw-surface-3); color: var(--sw-text-2); }
    .tx { flex: 1; display: grid; min-inline-size: 0; }
    .tx b { justify-self: start; max-inline-size: 100%; font-size: var(--sw-fs-base); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .tx small { font-size: var(--sw-fs-xs); color: var(--sw-text-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .n { flex: none; font-size: var(--sw-fs-sm); color: var(--sw-text-2); font-variant-numeric: tabular-nums; }
    .acts { flex: none; display: flex; justify-content: flex-end; gap: var(--sw-s-1); min-inline-size: calc(var(--sw-ctl-h-sm) * 2 + var(--sw-s-1)); }
    .foot { display: flex; align-items: center; gap: var(--sw-s-3); min-block-size: calc(var(--sw-ctl-h-md) + var(--sw-s-2)); border-block-start: thin solid var(--sw-border); }
    .foot p { flex: 1; min-inline-size: 0; margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .form { display: grid; gap: var(--sw-s-3); }
    .two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-3); }
    .cap { display: block; margin-block-end: var(--sw-s-1); font-size: var(--sw-fs-xs); color: var(--sw-text-2); }
    .icons { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: var(--sw-s-1); }
    .icons button { font: inherit; display: grid; place-items: center; min-block-size: var(--sw-ctl-h-md); padding: 0; border-radius: var(--sw-r-md); border: thin solid var(--sw-border); background: var(--sw-surface); color: var(--sw-text-2); cursor: pointer; }
    .icons button[aria-checked='true'] { border-color: var(--sw-accent); background: var(--sw-accent-soft); color: var(--sw-accent-text); }
    .icons button:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    .langs { display: grid; gap: var(--sw-s-2); }
    .see { display: flex; align-items: center; gap: var(--sw-s-2); margin: 0; padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); font-size: var(--sw-fs-sm); color: var(--sw-text-2); min-inline-size: 0; }
    .see b { color: var(--sw-heading); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-inline-size: 0; }
    .bad { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-danger-text); }
    .say { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-text); line-height: var(--sw-lh-tight); }
    .keys { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: var(--sw-s-2); inline-size: 100%; }
    .keys .sp { flex: 1; }
    @media (max-width: 47.9375em) {
      .card { padding-inline: var(--sw-s-3); }
      .row { gap: var(--sw-s-2); }
      .n { display: none; }
    }
    @media (min-width: 48em) { .tx small .un { display: none; } }
    @media (pointer: coarse) { .icons button { min-block-size: var(--sw-touch); } }
  `;

  connectedCallback() {
    super.connectedCallback();
    void this.load();
  }

  private async load() {
    this.error = '';
    try {
      this.data = await unitTypes();
    } catch (err) {
      this.error = describeError(err) || ts('loadError');
    }
  }

  private units(n: number): string {
    return n === 1 ? ts('ut.unit') : ts('ut.units', { n });
  }

  private open(t: TenantUnitType | null) {
    this.failure = '';
    this.note = '';
    this.formLang = 'en';
    this.form = t ? typeForm(t) : newTypeForm();
  }

  private set(part: Partial<TypeForm>) {
    this.form = { ...this.form!, ...part };
  }

  private setWord(part: { one?: string; many?: string }) {
    const f = this.form!;
    this.set({ names: { ...f.names, [this.formLang]: { ...f.names[this.formLang], ...part } } });
  }

  /** A write: the dialog stays with what the server said when it refuses; a list that moved meanwhile is read again. */
  private async write(fn: () => Promise<TenantUnitTypeSaved>, said: (d: TenantUnitTypeSaved) => string) {
    if (this.busy) return;
    this.busy = true;
    this.failure = '';
    try {
      const d = await fn();
      this.data = d;
      this.form = this.dropping = null;
      this.note = said(d);
      this.page = Math.min(this.page, Math.max(0, Math.ceil(d.types.length / this.fit.rows) - 1));
      this.dispatchEvent(new CustomEvent('types', { detail: { types: d }, bubbles: true, composed: true }));
    } catch (err) {
      this.failure = describeError(err);
      if (err instanceof ApiError && (err.code === 'tenants_unit_type_moved' || err.code === 'tenants_unit_type_gone')) await this.load();
    } finally {
      this.busy = false;
    }
  }

  private save() {
    const f = this.form;
    if (!f || !typeFormValid(f)) return;
    const input = typeInput(f);
    return this.write(() => (f.key ? changeUnitType(f.key, f.revision, input) : addUnitType(input as UnitTypeInput)), () => ts('ut.saved'));
  }

  private drop() {
    const t = this.dropping;
    if (!t) return;
    return this.write(() => removeUnitType(t.key, t.revision, this.instead), (d) => (d.moved ? ts('ut.removedMoved', { units: this.units(d.moved) }) : ts('ut.removed')));
  }

  private row(t: TenantUnitType) {
    const one = inLang(t.one);
    const many = inLang(t.many);
    const like = t.key === t.base ? '' : ts('ut.like', { type: typeWord(this.data!.types, t.base) });
    const can = this.data!.can_manage;
    return html`<div class="row" data-type-row=${t.key}><span class="ic"><sw-icon name=${t.icon as IconName} size="18"></sw-icon></span>
      <div class="tx"><b dir="auto" title=${`${one} · ${many}`}>${one}${many !== one ? ` · ${many}` : ''}</b>
        <small>${like}<span class="un">${like ? ' · ' : ''}${this.units(t.units)}</span></small></div>
      <span class="n">${this.units(t.units)}</span>
      ${can ? html`<span class="acts"><sw-button size="sm" variant="ghost" icon="edit" iconOnly label=${ts('ut.edit', { type: one })} data-type-edit @click=${() => this.open(t)}></sw-button>${
        t.builtin ? nothing : html`<sw-button size="sm" variant="ghost" icon="trash" iconOnly label=${ts('ut.remove', { type: one })} data-type-remove
          @click=${() => { this.failure = this.note = this.instead = ''; this.dropping = t; }}></sw-button>`}</span>` : nothing}</div>`;
  }

  /** The arrow keys move the choice inside the icons' radio group. */
  private iconKey(e: KeyboardEvent) {
    const icons = this.data!.icons;
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const flip = e.key.startsWith('ArrowL') || e.key.startsWith('ArrowR') ? (getComputedStyle(this).direction === 'rtl' ? -1 : 1) : 1;
    const at = (icons.indexOf(this.form!.icon) + step * flip + icons.length) % icons.length;
    this.set({ icon: icons[at] });
    void this.updateComplete.then(() => this.renderRoot.querySelector<HTMLElement>('.icons [aria-checked="true"]')?.focus());
  }

  private editDialog(f: TypeForm) {
    const d = this.data!;
    const now = d.types.find((t) => t.key === f.key);
    const max = d.limits.name;
    const other = f.names[this.formLang];
    const input = (hook: string, label: string, value: string, hint: string, set: (v: string) => void, lang = 'he') => html`<sw-field label=${label}><input data-f=${hook} dir=${lang === 'he' || lang === 'ar' ? 'rtl' : 'ltr'}
      lang=${lang} maxlength=${max} autocomplete="off" placeholder=${hint} .value=${live(value)} ?disabled=${this.busy} @input=${(e: Event) => set((e.target as HTMLInputElement).value)} /></sw-field>`;
    // an empty name of a built-in type is the product's own word (told by name once the administrator's word hides it)
    const own = f.builtin && now ? (now.own.he ? ts('ut.originalName') : now.one.he) : undefined;
    const word = f.name.trim() || (f.builtin && now ? (now.own.he ? '' : now.one.he) : '');
    return html`<sw-dialog open heading=${now ? ts('ut.editTitle', { type: inLang(now.one) }) : ts('ut.newTitle')} ?locked=${this.busy} @close=${() => (this.form = null)} data-type-dialog>
      <div class="form">
        <div class="two">${input('name', ts('ut.one'), f.name, own ?? ts('ut.oneHint'), (v) => this.set({ name: v }))}
          ${input('plural', ts('ut.many'), f.plural, own === undefined ? ts('ut.manyHint') : now!.own.he ? own : now!.many.he, (v) => this.set({ plural: v }))}</div>
        ${f.builtin ? nothing : html`<sw-field label=${ts('ut.base')} hint=${ts('ut.baseHint')}><select data-f="base" ?disabled=${this.busy} .value=${live(f.base)} @change=${(e: Event) => this.set({ base: (e.target as HTMLSelectElement).value as UnitBase })}>
          ${BASES.map((b) => html`<option value=${b} ?selected=${b === f.base}>${typeWord(d.types, b)}</option>`)}</select></sw-field>`}
        <div><span class="cap" id="icons">${ts('ut.icon')}</span><div class="icons" role="radiogroup" aria-labelledby="icons" @keydown=${(e: KeyboardEvent) => this.iconKey(e)}>${d.icons.map((i) => html`<button type="button" role="radio" data-icon=${i}
          aria-checked=${i === f.icon ? 'true' : 'false'} tabindex=${i === f.icon ? '0' : '-1'} aria-label=${tsAny(`ut.ic.${i}`)} title=${tsAny(`ut.ic.${i}`)} ?disabled=${this.busy} @click=${() => this.set({ icon: i })}><sw-icon name=${i as IconName} size="18"></sw-icon></button>`)}</div></div>
        <div class="langs"><span class="cap">${ts('ut.langs')}</span>
          <sw-segmented size="sm" block label=${ts('ut.langs')} data-type-lang .value=${this.formLang} .options=${OTHER_LANGS.map((l) => ({ value: l, label: ts(`ut.lang.${l}`), attrs: { 'data-lang': l } }))}
            @change=${(e: CustomEvent<SegmentedChange>) => (this.formLang = e.detail.value as OtherLang)}></sw-segmented>
          <div class="two">${input('other-one', ts('ut.one'), other.one, '', (v) => this.setWord({ one: v }), this.formLang)}${input('other-many', ts('ut.many'), other.many, '', (v) => this.setWord({ many: v }), this.formLang)}</div></div>
        ${word ? html`<p class="see" data-type-preview>${ts('ut.preview')}<sw-icon name=${f.icon as IconName} size="16"></sw-icon><b dir="auto">${word} ${SAMPLE}</b></p>` : nothing}
        ${this.failure ? html`<p class="bad" role="alert" data-type-failure>${this.failure}</p>` : nothing}
      </div>
      <div class="keys" slot="footer">${f.builtin && (f.name || f.plural) ? html`<sw-button variant="ghost" ?disabled=${this.busy} data-type-original @click=${() => this.set({ name: '', plural: '' })}>${ts('ut.original')}</sw-button><span class="sp"></span>` : nothing}
        <sw-button ?disabled=${this.busy} @click=${() => (this.form = null)}>${ts('ut.cancel')}</sw-button>
        <sw-button variant="primary" ?disabled=${this.busy || !typeFormValid(f)} data-type-save @click=${() => void this.save()}>${ts('save')}</sw-button></div>
    </sw-dialog>`;
  }

  private dropDialog(t: TenantUnitType) {
    const name = inLang(t.one);
    return html`<sw-dialog open heading=${ts('ut.removeTitle', { type: name })} ?locked=${this.busy} @close=${() => (this.dropping = null)} data-type-drop>
      <div class="form"><p class="say">${t.units ? ts('ut.removeUsed', { units: this.units(t.units) }) : ts('ut.removeFree')}</p>
        ${t.units ? html`<sw-field label=${ts('ut.instead')}><select data-f="instead" ?disabled=${this.busy} .value=${live(this.instead)} @change=${(e: Event) => (this.instead = (e.target as HTMLSelectElement).value)}>
          <option value="" ?selected=${!this.instead} disabled>${ts('ut.choose')}</option>
          ${this.data!.types.filter((x) => x.key !== t.key).map((x) => html`<option value=${x.key} ?selected=${x.key === this.instead}>${inLang(x.one)}</option>`)}</select></sw-field>` : nothing}
        ${this.failure ? html`<p class="bad" role="alert" data-type-failure>${this.failure}</p>` : nothing}</div>
      <div class="keys" slot="footer"><sw-button ?disabled=${this.busy} @click=${() => (this.dropping = null)}>${ts('ut.cancel')}</sw-button>
        <sw-button variant="danger" ?disabled=${this.busy || (!!t.units && !this.instead)} data-type-drop-yes @click=${() => void this.drop()}>${ts('ut.removeDo')}</sw-button></div>
    </sw-dialog>`;
  }

  render() {
    if (!this.data) {
      return this.error ? html`<sw-state-panel state="error" heading=${ts('loadError')} hint=${this.error} actionLabel=${ts('retry')} @action=${() => void this.load()}></sw-state-panel>`
        : html`<sw-state-panel state="loading"></sw-state-panel>`;
    }
    const { types, can_manage, limits } = this.data;
    const per = this.fit.rows;
    const pages = Math.max(1, Math.ceil(types.length / per));
    const page = Math.min(this.page, pages - 1);
    const full = types.filter((t) => !t.builtin).length >= limits.types;
    return html`<div class="card" data-unit-types>
        <div class="head"><p>${ts(can_manage ? 'ut.lead' : 'readOnly')}</p>${can_manage ? html`<sw-button size="sm" variant="primary" icon="plus" ?disabled=${full} title=${full ? ts('ut.full', { n: limits.types }) : ''} data-type-add
          @click=${() => this.open(null)}>${ts('ut.add')}</sw-button>` : nothing}</div>
        ${types.slice(page * per, page * per + per).map((t) => this.row(t))}
        ${pages > 1 || this.note ? html`<div class="foot"><p role="status" data-types-note>${this.note}</p><sw-pager .page=${page + 1} .pages=${pages} data-types-pager
          @page-change=${(e: CustomEvent<{ page: number }>) => { this.page = e.detail.page - 1; this.note = ''; }}></sw-pager></div>` : nothing}</div>
      ${this.form ? this.editDialog(this.form) : nothing}${this.dropping ? this.dropDialog(this.dropping) : nothing}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tenants-unit-types': TenantsUnitTypes;
  }
}
