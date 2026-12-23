/**
 * CR-023 §6 / owner decision 1: the friendly formula editor of the account wizard (step 2). Presets (sum, main minus sub-meters,
 * a percentage of one meter, free formula) produce a formula the person keeps editing; a token builder (meter chips with their
 * last-period value, the "+ מונה" menu, + − × % ( ), the number-entry dialog, delete) and a text mode for power users
 * (`[לוח סטודיו] + 30% * [תאורת לובי]`, parsed by the same grammar); a readable sentence; a live check on the last full period
 * (each meter's consumption and the result). Errors block "הבא": unbalanced parentheses, an unknown meter name, a meter times a
 * meter, a negative result. Emits `change` with `{tokens, ast, valid, preset}`.
 */
import { LitElement, html, nothing, css, type PropertyValues } from 'lit';
import '../components/sw-button';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import { customElement, property, state } from 'lit/decorators.js';
import { elec, elecErrorText, type ElecMeter, type FormulaPreview } from '../api/electricity-billing';
import { SkinController } from '../design/skin';
import { elecCss } from './styles';
import './elec-ui';
import { alertBox, n } from './elec-ui';
import { f2, fmtDate } from './elec-format';
import { PRESETS, detectPreset, parseTokens, presetTokens, sentence, textToTokens, tokensToText, type Issue, type PresetId, type Tok, type Op } from './elec-formula';
import { tr } from '../i18n/msg/electricity';
import type { VirtualItem } from '../api/electricity-virtual';
import { vt } from '../i18n/virtual-meters';
import { madeOf } from '../virtual-meters/words';
import '../components/sw-table';
import type { TableColumn } from '../components/sw-table';

/** CR-CMP2-TABLES-CONSUMPTION-2450 (owner N10): the preview as the shared sw-table (bare in the card, read-only): each meter's consumption,
 * the account's result in the foot row (a negative result in the danger ink through the `bad` part; hook `data-formula-result`). */
function previewColumns(pv: FormulaPreview): TableColumn<FormulaPreview['rows'][number]>[] {
  return [
    { key: 'name', label: tr('מונה'), render: (r) => r.name, foot: () => tr('צריכת החשבון') },
    {
      key: 'kwh',
      label: tr('צריכה (קוט״ש)'),
      kind: 'num',
      render: (r) => f2(r.kwh),
      foot: () => html`<span part=${pv.negative ? 'bad' : nothing} data-formula-result>${f2(pv.result_kwh ?? 0)}</span>`,
    },
  ];
}

export interface FormulaChange {
  tokens: Tok[];
  ast: ReturnType<typeof parseTokens>['ast'];
  valid: boolean;
  preset: PresetId;
}

@customElement('elec-formula-editor')
export class ElecFormulaEditor extends LitElement {
  /** the meters the account uses (step 1) */
  @property({ attribute: false }) meters: ElecMeter[] = [];
  @property({ attribute: false }) tokens: Tok[] = [];
  /** VIRTUAL-METER-UI-2810: the virtual meters whose formula can be taken. The host takes it (`virtual-pick`, { id }): an account holds meters, never a virtual meter. */
  @property({ attribute: false }) virtuals: readonly VirtualItem[] = [];
  @state() private virtualMenu = false;
  @state() private preset: PresetId = 'custom';
  @state() private mode: 'builder' | 'text' = 'builder';
  @state() private text = '';
  @state() private textIssues: Issue[] = [];
  @state() private selected = -1;
  @state() private menu = false;
  @state() private mainId = '';
  @state() private pctVal = '30';
  @state() private preview: FormulaPreview | null = null;
  @state() private previewErr = '';
  protected skin = new SkinController(this);
  private seq = 0;
  private timer = 0;
  private lastKey = '';

  static styles = [
    elecCss,
    css`
      :host {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      textarea.code {
        min-block-size: 76px;
        font-size: var(--sw-fs-lg);
      }
    `,
  ];

  private nameOf = (id: string): string => this.meters.find((m) => m.id === id)?.name ?? id;
  private idOf = (name: string): string | null => this.meters.find((m) => m.name.trim() === name.trim())?.id ?? null;
  private lastOf = (id: string): number | null => this.meters.find((m) => m.id === id)?.last_period_kwh ?? null;

  willUpdate(ch: PropertyValues) {
    if (ch.has('meters') && !this.mainId) this.mainId = this.meters[0]?.id ?? '';
    if (ch.has('tokens') && this.tokens.length) this.preset = detectPreset(this.tokens, this.meters.map((m) => m.id));
  }

  updated(ch: PropertyValues) {
    if (ch.has('tokens')) {
      // a change from outside (the parent seeds a preset, or the wizard re-enters): keep the preset highlight honest and re-check
      this.selected = Math.min(this.selected, this.tokens.length - 1);
      if (this.mode === 'text' && !this.textIssues.length) this.text = tokensToText(this.tokens, this.nameOf);
      this.scheduleCheck();
    }
  }

  private parse() {
    return parseTokens(this.tokens);
  }

  private emit(tokens: Tok[], preset: PresetId = this.preset) {
    this.preset = preset;
    this.tokens = tokens;
    this.selected = -1;
    const r = parseTokens(tokens);
    const detail: FormulaChange = { tokens, ast: r.ast, valid: !r.issues.length && !!r.ast, preset };
    this.dispatchEvent(new CustomEvent<FormulaChange>('change', { detail, bubbles: true, composed: true }));
  }
  private edit(tokens: Tok[]) {
    this.emit(tokens, detectPreset(tokens, this.meters.map((m) => m.id)));
  }

  /** the live check on the last full period: the server's answer (the mock imitates it) once the grammar is fine */
  private scheduleCheck() {
    window.clearTimeout(this.timer);
    const r = this.parse();
    const key = JSON.stringify(r.ast);
    if (!r.ast || r.issues.length) {
      this.preview = null;
      this.previewErr = '';
      this.lastKey = '';
      return;
    }
    if (key === this.lastKey) {
      this.emitChecked();
      return;
    }
    this.timer = window.setTimeout(() => void this.runCheck(r.ast as NonNullable<typeof r.ast>, key), 150);
  }
  private async runCheck(ast: NonNullable<ReturnType<typeof parseTokens>['ast']>, key: string) {
    const id = ++this.seq;
    try {
      const p = await elec().checkFormula(ast);
      if (id !== this.seq) return;
      this.lastKey = key;
      this.preview = p;
      this.previewErr = '';
    } catch (e) {
      if (id !== this.seq) return;
      this.preview = null;
      this.previewErr = elecErrorText(e);
    }
    this.emitChecked();
  }
  private emitChecked() {
    const ok = !!this.preview && !this.preview.negative && !this.previewErr;
    this.dispatchEvent(new CustomEvent('checked', { detail: { ok, result: this.preview?.result_kwh ?? null, negative: this.preview?.negative ?? false, error: this.previewErr }, bubbles: true, composed: true }));
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    window.clearTimeout(this.timer);
  }

  // ---------------------------------------------------------------- presets
  private applyPreset(p: PresetId) {
    const ids = this.meters.map((m) => m.id);
    if (p === 'custom') {
      this.preset = 'custom';
      return;
    }
    const toks = p === 'pct' ? presetTokens('pct', [this.mainId || ids[0]], { pct: this.pctVal }) : presetTokens(p, ids, { main: this.mainId });
    this.emit(toks, p);
  }

  // ---------------------------------------------------------------- builder actions
  private add(t: Tok) {
    const toks = [...this.tokens];
    const at = this.selected >= 0 ? this.selected + 1 : toks.length;
    toks.splice(at, 0, t);
    this.edit(toks);
    this.selected = at;
  }
  private addMeter(id: string) {
    this.menu = false;
    this.add({ t: 'm', id });
  }
  private pickVirtual(id: string) {
    this.virtualMenu = false;
    this.dispatchEvent(new CustomEvent<{ id: string }>('virtual-pick', { detail: { id }, bubbles: true, composed: true }));
  }
  private addOp(v: Op) {
    this.add({ t: 'op', v });
  }
  private togglePercent() {
    const i = this.selected >= 0 ? this.selected : this.tokens.length - 1;
    const t = this.tokens[i];
    if (t?.t !== 'n') return;
    const toks = [...this.tokens];
    toks[i] = { ...t, pct: !t.pct };
    this.edit(toks);
    this.selected = i;
  }
  private backspace() {
    const toks = [...this.tokens];
    const i = this.selected >= 0 ? this.selected : toks.length - 1;
    if (i < 0) return;
    toks.splice(i, 1);
    this.edit(toks);
    this.selected = Math.min(i - 1, toks.length - 1);
  }
  /** the number-entry dialog lives in the host page (outside the card); it calls this with the typed value */
  addNumber(raw: string, pct: boolean) {
    this.add({ t: 'n', v: raw, pct });
  }

  // ---------------------------------------------------------------- text mode
  private setMode(m: 'builder' | 'text') {
    if (m === this.mode) return;
    if (m === 'text') {
      this.text = tokensToText(this.tokens, this.nameOf);
      this.textIssues = [];
    } else if (this.textIssues.length) {
      // leaving text mode with an unparsed text: keep the last good tokens
      this.textIssues = [];
    }
    this.mode = m;
  }
  private onText(e: Event) {
    this.text = (e.target as HTMLTextAreaElement).value;
    const r = textToTokens(this.text, this.idOf);
    this.textIssues = r.issues;
    if (!r.issues.length) this.edit(r.toks);
    else {
      // a text that does not resolve is not a valid formula: tell the parent
      const detail: FormulaChange = { tokens: this.tokens, ast: null, valid: false, preset: this.preset };
      this.dispatchEvent(new CustomEvent<FormulaChange>('change', { detail, bubbles: true, composed: true }));
    }
  }

  // ---------------------------------------------------------------- render
  private tok(t: Tok, i: number, bad: Set<number>) {
    const cls = `tok ${t.t === 'm' ? 'm' : t.t === 'op' ? 'op' : 'k'} ${bad.has(i) ? 'bad' : ''} ${this.selected === i ? 'sel' : ''}`;
    const click = () => (this.selected = this.selected === i ? -1 : i);
    if (t.t === 'm') {
      const last = this.lastOf(t.id);
      return html`<button type="button" class=${cls} data-tok="meter" aria-pressed=${this.selected === i} @click=${click}>${this.nameOf(t.id)}${last !== null ? html`<small class="num">${f2(last)}</small>` : nothing}</button>`;
    }
    if (t.t === 'op') return html`<button type="button" class=${cls} data-tok="op" aria-pressed=${this.selected === i} aria-label=${t.v === '*' ? tr('כפל') : t.v === '-' ? tr('מינוס') : t.v === '+' ? tr('פלוס') : t.v === '/' ? tr('חילוק') : t.v} @click=${click}>${t.v === '*' ? '×' : t.v === '-' ? '−' : t.v === '/' ? '÷' : t.v}</button>`;
    return html`<button type="button" class=${cls} data-tok="num" aria-pressed=${this.selected === i} @click=${click}><span class="num">${t.v}${t.pct ? '%' : ''}</span></button>`;
  }

  render() {
    const r = this.parse();
    const bad = new Set(r.issues.map((x) => x.at).filter((x) => x >= 0));
    const pv = this.preview;
    const negative = !!pv?.negative;
    const issues: string[] = this.mode === 'text' && this.textIssues.length ? this.textIssues.map((i) => i.message) : r.issues.map((i) => i.message);
    const wrongErr = issues.length || negative || this.previewErr;
    const ok = !issues.length && !negative && !this.previewErr && !!r.ast && !!pv;
    const sent = this.tokens.length ? sentence(this.tokens, this.nameOf) : '';
    const dup = r.warnings;
    return html`<div data-elec="formula-editor" data-formula-state=${wrongErr ? 'error' : ok ? 'ok' : 'pending'} data-preset=${this.preset}>
      <div class="presets" role="group" aria-label=${tr('תבנית נוסחה')}>
        ${PRESETS.map((p) => html`<button type="button" class="preset" data-preset-btn=${p.id} aria-pressed=${this.preset === p.id} @click=${() => this.applyPreset(p.id)}><b>${p.label}</b><span>${p.hint}</span></button>`)}
      </div>
      ${this.preset === 'mainsub' || this.preset === 'pct'
        ? html`<div class="row">
            <div class="fld" style="min-inline-size:200px"><label for="main">${this.preset === 'pct' ? tr('מונה') : tr('מונה ראשי')}</label>
              <select id="main" data-preset-main @change=${(e: Event) => { this.mainId = (e.target as HTMLSelectElement).value; this.applyPreset(this.preset); }}>
                ${this.meters.map((m) => html`<option value=${m.id} ?selected=${m.id === this.mainId}>${m.name}</option>`)}
              </select></div>
            ${this.preset === 'pct'
              ? html`<div class="fld" style="inline-size:120px"><label for="pct">${tr('אחוז')}</label><input id="pct" class="ltr" data-preset-pct inputmode="decimal" .value=${this.pctVal} @input=${(e: Event) => { this.pctVal = (e.target as HTMLInputElement).value; if (Number(this.pctVal) > 0) this.applyPreset('pct'); }} /></div>`
              : nothing}
          </div>`
        : nothing}
      <div class="row"><b class="h3">${tr('הנוסחה')}</b><span class="sp"></span>
        <sw-segmented label=${tr('מצב עריכה')} value=${this.mode} @change=${(e: CustomEvent<SegmentedChange>) => {
          // the editor's own `change` (the formula) is what the wizard listens to: the mode key's composed change stays inside
          e.stopPropagation();
          this.setMode(e.detail.value as 'builder' | 'text');
        }}
        .options=${[{ value: 'builder', label: tr('בונה'), attrs: { 'data-mode': 'builder' } }, { value: 'text', label: tr('טקסט'), attrs: { 'data-mode': 'text' } }]}></sw-segmented>
      </div>
      ${this.mode === 'text'
        ? html`<textarea class="code ${this.textIssues.length ? 'err' : ''}" data-text aria-label=${tr('נוסחה בטקסט')} dir="ltr" spellcheck="false" .value=${this.text} @input=${this.onText}></textarea>
            <div class="mut">${tr('שמות מונים בסוגריים מרובעים. פעולות: + − × ( ) ומספרים או אחוזים.')}</div>`
        : html`<div class="expr ${issues.length || negative ? 'err' : ''}" data-expr>
              ${this.tokens.length ? this.tokens.map((t, i) => this.tok(t, i, bad)) : html`<span class="mut">${tr('הוסיפו מונה או בחרו תבנית')}</span>`}
            </div>
            <div class="pal">
              <button type="button" class="btn" data-add-meter aria-expanded=${this.menu} aria-haspopup="listbox" @click=${() => { this.menu = !this.menu; this.virtualMenu = false; }}>${tr('+ מונה')} ▾</button>
              ${this.virtuals.length ? html`<button type="button" class="btn" data-add-virtual aria-expanded=${this.virtualMenu} aria-haspopup="listbox" @click=${() => { this.virtualMenu = !this.virtualMenu; this.menu = false; }}>${vt('inAccount')} ▾</button>` : nothing}
              ${(['+', '-', '*'] as Op[]).map((v) => html`<button type="button" class="btn" data-op=${v} aria-label=${v === '+' ? tr('פלוס') : v === '-' ? tr('מינוס') : tr('כפל')} @click=${() => this.addOp(v)}>${v === '*' ? '×' : v === '-' ? '−' : v}</button>`)}
              <button type="button" class="btn" data-op="percent" aria-label=${tr('אחוז')} @click=${() => this.togglePercent()}>%</button>
              <button type="button" class="btn" data-op="(" aria-label=${tr('סוגר פותח')} @click=${() => this.addOp('(')}>(</button>
              <button type="button" class="btn" data-op=")" aria-label=${tr('סוגר סוגר')} @click=${() => this.addOp(')')}>)</button>
              <sw-button data-number-btn @click=${() => this.dispatchEvent(new CustomEvent('number-request', { bubbles: true, composed: true }))}>${tr('מספר')}</sw-button>
              <span class="sp"></span>
              <sw-button variant="ghost" data-backspace @click=${() => this.backspace()}>⌫ ${tr('מחיקה')}</sw-button>
            </div>
            ${this.virtualMenu ? html`<div class="menu" role="listbox" aria-label=${vt('group')} data-virtual-menu>${this.virtuals.map((v) => html`<button type="button" role="option" data-virtual-option=${v.id} @click=${() => this.pickVirtual(v.id)}><span>${v.name}</span><span class="mut">${madeOf(v)}</span></button>`)}</div>` : nothing}
            ${this.menu ? html`<div class="menu" role="listbox" data-meter-menu>${this.meters.map((m) => html`<button type="button" role="option" data-meter-option=${m.id} @click=${() => this.addMeter(m.id)}><span>${m.name}</span>${m.last_period_kwh !== null ? html`<span class="mut num">${f2(m.last_period_kwh)}</span>` : nothing}</button>`)}</div>` : nothing}`}
      ${sent ? html`<div class="mut" data-sentence>${sent}</div>` : nothing}
      ${issues.map((m) => alertBox('err', m))}
      ${dup.map((m) => alertBox('warn', m))}
      ${negative && pv ? alertBox('err', html`${tr('התוצאה שלילית בתקופה האחרונה')} (${n(f2(pv.result_kwh ?? 0))} ${tr('קוט״ש')}). ${tr('בדקו את הסימנים בנוסחה.')}`) : nothing}
      ${this.previewErr ? alertBox('err', this.previewErr) : nothing}
      ${ok ? alertBox('ok', tr('הנוסחה תקינה')) : nothing}
      ${pv && !issues.length ? this.renderPreview(pv) : nothing}
    </div>`;
  }

  private renderPreview(pv: FormulaPreview) {
    return html`<div class="card soft" data-formula-preview>
      <div class="hd"><b class="h3">${tr('בדיקה על {period}', { period: pv.period_from ? `${fmtDate(pv.period_from)} - ${fmtDate(pv.period_to)}` : tr('התקופה האחרונה') })}</b></div>
      <sw-table bare static-rows class="t" .columns=${previewColumns(pv) as unknown as TableColumn[]} .rows=${pv.rows as unknown as Record<string, unknown>[]}></sw-table>
    </div>`;
  }
}
declare global {
  interface HTMLElementTagNameMap {
    'elec-formula-editor': ElecFormulaEditor;
  }
}
