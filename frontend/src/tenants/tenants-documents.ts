import { css, html, nothing, type TemplateResult } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-button';
import '../components/sw-dialog';
import '../components/sw-dropdown';
import '../components/sw-field';
import '../components/sw-icon';
import '../components/sw-segmented';
import '../components/sw-state-panel';
import '../components/sw-toggle';
import type { SegmentedChange } from '../components/sw-segmented';
import { ToastController } from '../components/toast-controller';
import { tr } from '../i18n/msg/mockup-2820';
import { tmAny } from '../i18n/tenants-messages';
import { ControlScreen } from '../mockup-2820/screen';
import { FLOORS, documents, kindName, type Doc, type DocKind } from './documents-data';

const RULES = ['all', 'owners', 'tenants', 'committee', 'business'] as const;

/**
 * MOCKUP-2820 (for the owner's approval; invented building and people, nothing is saved or sent): דיירים › מסמכים, beside the messages and with
 * their language - who sees it is the same rule and the same floors of the building as in a message. The list says how many read each
 * document; beside it the chosen one: who has not read it yet, the reminder, and its versions. A new version keeps the old ones and may
 * ask everybody to read again. Nothing scrolls: lists turn by pages; on a phone the document opens in place of the list.
 * Query: `doc`, `dlg` (new | version), `data` (demo | worst | empty).
 */
@customElement('tenants-documents')
export class TenantsDocuments extends ControlScreen {
  protected readonly tabGroup = 'area';
  @state() private kind: DocKind | 'every' = 'every';
  @state() private chosen = '';
  @state() private dialog: 'new' | 'version' | '' = '';
  @state() private rule: (typeof RULES)[number] = 'all';
  @state() private floors: ReadonlySet<string> = new Set();
  @state() private ask = true;
  @state() private tell = true;
  @state() private again = true;
  private readonly toaster = new ToastController(this, { ms: 2600 });

  static styles = css`
    :host { display: flex; flex-direction: column; gap: var(--sw-s-3); min-inline-size: 0; flex: 1 1 0; contain: size; } /* the room under the heading, like the residents' screen: the page never scrolls */
    .top { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2) var(--sw-s-3); }
    :host([data-layout='phone']) .top { flex-wrap: nowrap; }
    :host([data-layout='phone']) .top sw-segmented { flex: 1; min-inline-size: 0; }
    :host([data-layout='phone']) .top .sp { display: none; }
    .sp { flex: 1; }
    .cols { flex: 1; min-block-size: 0; display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1.5fr) minmax(0, 1fr); gap: var(--sw-gap-lg, var(--sw-s-4)); }
    :host([data-layout='phone']) .cols { grid-template-columns: minmax(0, 1fr); }
    .panel { display: flex; flex-direction: column; gap: var(--sw-s-3); background: var(--sw-surface-solid, var(--sw-surface)); border: thin solid var(--sw-border); border-radius: var(--sw-r-lg); padding: var(--sw-s-3) var(--sw-s-4); min-inline-size: 0; min-block-size: 0; }
    .fit { flex: 1; min-block-size: 0; display: flex; flex-direction: column; gap: var(--sw-s-1h, 6px); overflow: hidden; }
    .cut { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-inline-size: 0; }
    .cut[dir='auto'] { text-align: match-parent; } /* another script loses its end, not its beginning */
    button.doc { display: grid; grid-template-columns: 40px minmax(0, 1fr) 9.5rem; gap: var(--sw-s-3); align-items: center; min-block-size: 64px; padding: var(--sw-s-2) var(--sw-s-3); box-sizing: border-box; border: thin solid transparent; border-radius: var(--sw-r-md); background: transparent; color: var(--sw-text); font: inherit; text-align: start; cursor: pointer; }
    button.doc[aria-current] { background: var(--sw-accent-soft); border-color: var(--sw-accent); }
    button.doc:focus-visible, button.pill:focus-visible, button.fno:focus-visible { outline: var(--sw-focus-w, 2px) solid var(--sw-focus, var(--sw-accent)); outline-offset: 1px; }
    :host([data-layout='phone']) button.doc { grid-template-columns: 40px minmax(0, 1fr) auto; }
    @media (hover: hover) and (pointer: fine) { button.doc:not([aria-current]):hover { background: var(--sw-surface-2); } }
    .di { inline-size: 40px; block-size: 48px; border-radius: var(--sw-r-sm); display: grid; place-items: center; background: var(--sw-surface-2); border: thin solid var(--sw-border); color: var(--sw-text-2); box-sizing: border-box; }
    .tx { display: grid; min-inline-size: 0; }
    .tx b { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    small, .muted { color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .rd { display: grid; gap: 4px; font-variant-numeric: tabular-nums; font-size: var(--sw-fs-sm); }
    .meter { display: block; block-size: 6px; border-radius: var(--sw-r-pill); overflow: hidden; background: var(--sw-surface-3); }
    .meter i { display: block; block-size: 100%; background: var(--sw-success); border-radius: inherit; }
    :host([data-layout='phone']) .rd .meter { display: none; }
    h2 { margin: 0; font-size: var(--sw-fs-lg); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
    h3 { margin: 0; font-size: var(--sw-fs-base); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); display: flex; align-items: center; justify-content: space-between; gap: var(--sw-s-2); }
    .meta { display: flex; flex-wrap: wrap; gap: var(--sw-s-1) var(--sw-s-2); align-items: center; }
    .tag { font-size: var(--sw-fs-xs); padding: 2px var(--sw-s-2); border-radius: var(--sw-r-pill); background: var(--sw-surface-3); color: var(--sw-text-2); white-space: nowrap; }
    .tag.ask { background: var(--sw-accent-soft); color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); }
    .hero { display: flex; align-items: baseline; gap: var(--sw-s-2); font-variant-numeric: tabular-nums; }
    .hero b { font-size: var(--sw-fs-4xl, 2rem); line-height: 1; color: var(--sw-heading); }
    .hero + .meter { block-size: var(--sw-s-2); }
    .person { display: flex; align-items: center; justify-content: space-between; gap: var(--sw-s-3); min-block-size: 36px; padding: 0 var(--sw-s-3); border-radius: var(--sw-r-sm); background: var(--sw-surface-2); box-sizing: border-box; }
    .ver { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: var(--sw-s-3); align-items: center; min-block-size: 32px; font-size: var(--sw-fs-sm); }
    .ver b { font-variant-numeric: tabular-nums; }
    .vers { display: grid; }
    .acts { display: flex; flex-wrap: wrap; gap: var(--sw-s-2); }
    /* the dialog: what, and who */
    .two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-5); }
    .form { display: grid; gap: var(--sw-s-3); align-content: start; }
    .file { display: flex; align-items: center; gap: var(--sw-s-3); padding: var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; }
    .well { display: flex; align-items: center; gap: var(--sw-s-3); min-block-size: 2.75rem; }
    .well span { flex: 1; min-inline-size: 0; }
    .pills { display: flex; flex-wrap: wrap; gap: var(--sw-s-1h, 6px); }
    button.pill, button.fno { font: inherit; font-size: var(--sw-fs-sm); min-block-size: 2.5rem; padding: 0 var(--sw-s-3); border-radius: var(--sw-r-pill); border: thin solid var(--sw-border-strong, var(--sw-border)); background: var(--sw-surface); color: var(--sw-text); cursor: pointer; }
    button.fno { display: flex; align-items: center; justify-content: space-between; gap: var(--sw-s-2); border-radius: var(--sw-r-sm); font-variant-numeric: tabular-nums; }
    button.fno span { color: var(--sw-text-2); }
    button.pill[aria-pressed='true'], button.fno[aria-pressed='true'], button.fno[aria-pressed='true'] span { background: var(--sw-accent); color: var(--sw-text-inverse); border-color: transparent; }
    .floors { display: grid; gap: var(--sw-s-1); }
    .sum { padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-accent-soft); color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); }
    @media (max-width: 47em) { .two { grid-template-columns: minmax(0, 1fr); gap: var(--sw-s-3); } .floors { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media (pointer: coarse) { button.pill, button.fno { min-block-size: var(--sw-touch, 2.75rem); } }
    .toast { position: fixed; inset-block-end: calc(var(--sw-bottomnav-h, 0rem) + var(--sw-s-5)); inset-inline: 0; margin-inline: auto; inline-size: max-content; max-inline-size: 90vw; background: var(--sw-toast-bg); color: var(--sw-toast-text); border-radius: var(--sw-r-pill); padding: var(--sw-s-2) var(--sw-s-4); z-index: var(--sw-z-toast); box-shadow: var(--sw-shadow-2); }
  `;

  private read(d: Doc): string {
    return tr('{n} מתוך {all} קראו', { n: d.read.toLocaleString(), all: d.to.toLocaleString() });
  }
  private row(d: Doc, on: boolean): TemplateResult {
    return html`<button type="button" class="doc" data-doc=${d.id} aria-current=${on ? 'true' : nothing} @click=${() => { this.chosen = d.id; }}>
      <span class="di"><sw-icon name=${d.kind === 'rules' ? 'rule' : d.kind === 'minutes' ? 'users' : 'info'} size="18"></sw-icon></span>
      <span class="tx"><b class="cut" dir="auto" title=${d.title}>${d.title}</b><small class="cut">${kindName(d.kind)}, ${d.audience}${d.versions.length > 1 ? html`, ${tr('גרסה {n}', { n: d.versions[0]?.n ?? 1 })}` : nothing}</small></span>
      <span class="rd"><span class="cut">${this.layout === 'phone' ? tr('{n}% קראו', { n: Math.round((d.read / d.to) * 100) }) : this.read(d)}</span><span class="meter"><i style=${`inline-size:${(d.read / d.to) * 100}%`}></i></span></span></button>`;
  }

  private detail(d: Doc): TemplateResult {
    const left = d.to - d.read;
    return html`<section class="panel" data-doc-detail>
      ${this.layout === 'phone' ? html`<div><sw-button size="sm" variant="ghost" icon="chevronBack" @click=${() => { this.chosen = ''; }}>${tr('כל המסמכים')}</sw-button></div>` : nothing}
      <div class="tx"><h2>${d.title}</h2><div class="meta"><small>${d.date}, ${tr('{n} עמודים', { n: d.pages })}</small><span class="tag">${d.audience}</span>${d.ask ? html`<span class="tag ask">${tr('מבקשים אישור קריאה')}</span>` : nothing}</div></div>
      <div class="hero"><b>${d.read.toLocaleString()}</b><span class="muted">${tr('מתוך {n} קראו', { n: d.to.toLocaleString() })}</span></div>
      <span class="meter"><i style=${`inline-size:${(d.read / d.to) * 100}%`}></i></span>
      ${d.missing.length ? html`<h3>${tr('עוד לא קראו')}<sw-button size="sm" icon="bell" @click=${() => this.toaster.show(tr('נשלחה תזכורת ל־{n} דיירים.', { n: left }))}>${tr('תזכורת ל־{n}', { n: left.toLocaleString() })}</sw-button></h3>
        ${this.fitList(`missing-${d.id}`, d.missing, (p) => html`<div class="person" role="listitem"><span class="cut" dir="auto" title=${p.name}>${p.name}</span><small class="cut">${tr('דירה {n}', { n: p.unit })}, ${p.why}</small></div>`)}` : html`<span class="sp"></span>`}
      <h3>${tr('גרסאות')}</h3><div class="vers">${d.versions.slice(0, 3).map((v) => html`<div class="ver"><b>${v.n}</b><span class="cut" dir="auto" title=${v.what}>${v.what}</span><small>${v.date}</small></div>`)}</div>
      <div class="acts"><sw-button variant="primary" icon="upload" @click=${() => { this.dialog = 'version'; }}>${tr('גרסה חדשה')}</sw-button><sw-button icon="eye">${tr('פתיחה')}</sw-button><sw-button icon="eyeOff" @click=${() => this.toaster.show(tr('הדיירים כבר לא רואים את המסמך.'))}>${tr('הסתרה')}</sw-button></div></section>`;
  }

  private count(): number {
    const base = { all: 52, owners: 38, tenants: 14, committee: 5, business: 2 }[this.rule];
    return this.floors.size ? Math.max(1, Math.round((base * this.floors.size) / FLOORS.length)) : base;
  }
  private toggle(label: string, on: boolean, set: (v: boolean) => void): TemplateResult {
    return html`<label class="well"><span>${label}</span><sw-toggle labelHidden label=${label} .checked=${on} @change=${() => set(!on)}></sw-toggle></label>`;
  }
  private newDialog(): TemplateResult {
    const close = () => { this.dialog = ''; this.params = new URLSearchParams(); };
    return html`<sw-dialog open wide heading=${tr('מסמך חדש')} data-doc-new @close=${close}><div class="two">
      <div class="form">
        <div class="file"><span class="di"><sw-icon name="check" size="18"></sw-icon></span><span class="tx"><b class="cut" dir="auto">house-rules-2026.pdf</b><small>${tr('{n} עמודים', { n: 12 })}</small></span><span class="sp"></span><sw-button size="sm">${tr('החלפה')}</sw-button></div>
        <sw-field label=${tr('שם')}><input maxlength="80" .value=${tr('תקנון הבית')}></sw-field>
        <sw-field label=${tr('סוג')}><sw-segmented block label=${tr('סוג')} value="rules" .options=${(['rules', 'minutes', 'guide'] as const).map((k) => ({ value: k, label: kindName(k) }))}></sw-segmented></sw-field>
        <div>${this.toggle(tr('לבקש אישור "קראתי"'), this.ask, (v) => { this.ask = v; })}${this.toggle(tr('לשלוח הודעה לדיירים'), this.tell, (v) => { this.tell = v; })}</div>
      </div>
      <div class="form"><h3>${tr('מי רואה')}</h3>
        <div class="pills" role="group" aria-label=${tr('מי רואה')}>${RULES.map((r) => html`<button type="button" class="pill" aria-pressed=${String(this.rule === r)} @click=${() => { this.rule = r; }}>${tmAny(`rule.${r}`)}</button>`)}</div>
        <div class="floors" role="group" aria-label=${tr('קומות')}>${FLOORS.map((f) => {
          const on = this.floors.has(f.id);
          return html`<button type="button" class="fno" aria-pressed=${String(on)} @click=${() => { const next = new Set(this.floors); if (on) next.delete(f.id); else next.add(f.id); this.floors = next; }}><b>${tr('קומה {n}', { n: f.name })}</b><span>${tr('דירות {a} עד {b}', { a: f.units[0] ?? '', b: f.units[f.units.length - 1] ?? '' })}</span></button>`;
        })}</div>
        <div class="sum" role="status">${this.count() === 1 ? tr('יראה את המסמך דייר אחד') : this.floors.size ? tr('יראו את המסמך {n} דיירים, רק בקומות שסומנו', { n: this.count() }) : tr('יראו את המסמך {n} דיירים, בכל הקומות', { n: this.count() })}</div></div></div>
      <sw-button slot="footer" @click=${close}>${tr('ביטול')}</sw-button><sw-button slot="footer" variant="primary" @click=${() => { close(); this.toaster.show(tr('המסמך פורסם.')); }}>${this.count() === 1 ? tr('פרסום לדייר אחד') : tr('פרסום ל־{n} דיירים', { n: this.count() })}</sw-button></sw-dialog>`;
  }
  private versionDialog(d: Doc): TemplateResult {
    const close = () => { this.dialog = ''; this.params = new URLSearchParams(); };
    const n = (d.versions[0]?.n ?? 1) + 1;
    return html`<sw-dialog open heading=${tr('גרסה {n}', { n })} subheading=${d.title} data-doc-version @close=${close}><div class="form">
      <div class="file"><span class="di"><sw-icon name="check" size="18"></sw-icon></span><span class="tx"><b class="cut" dir="auto">house-rules-2027.pdf</b><small>${tr('{n} עמודים', { n: 13 })}</small></span></div>
      <sw-field label=${tr('מה השתנה')} hint=${tr('הדיירים רואים את זה לפני המסמך')}><input maxlength="160" .value=${tr('שעות המנוחה בשבת הוארכו עד 16:00')}></sw-field>
      ${this.toggle(tr('לבקש מכולם לקרוא שוב'), this.again, (v) => { this.again = v; })}</div>
      <sw-button slot="footer" @click=${close}>${tr('ביטול')}</sw-button><sw-button slot="footer" variant="primary" @click=${() => { close(); this.toaster.show(tr('הגרסה החדשה פורסמה. הקודמת נשמרה.')); }}>${tr('פרסום הגרסה')}</sw-button></sw-dialog>`;
  }

  render() {
    const all = documents(this.params.get('data') ?? 'demo');
    const phone = this.layout === 'phone';
    const list = this.kind === 'every' ? all : all.filter((d) => d.kind === this.kind);
    const id = this.chosen || this.params.get('doc') || (phone ? '' : list[0]?.id ?? '');
    const doc = list.find((d) => d.id === id) ?? null;
    const dialog = this.dialog || this.params.get('dlg');
    const start = () => { this.dialog = 'new'; };
    const add = phone && all.length ? html`<sw-button iconOnly variant="primary" icon="plus" label=${tr('מסמך חדש')} @click=${start}></sw-button>` : html`<sw-button variant="primary" icon="plus" @click=${start}>${tr('מסמך חדש')}</sw-button>`;
    if (!all.length) return html`<sw-state-panel state="empty" heading=${tr('עוד אין מסמכים')} hint=${tr('תקנון, פרוטוקולים והוראות, במקום אחד לכל הדיירים.')}>${add}</sw-state-panel>${dialog === 'new' ? this.newDialog() : nothing}`;
    return html`${phone && doc ? nothing : html`<div class="top"><sw-segmented size="sm" ?block=${phone} label=${tr('סוג')} value=${this.kind} .options=${[{ value: 'every', label: tr('הכול') }, { value: 'rules', label: tr('תקנון') }, { value: 'minutes', label: tr('פרוטוקולים') }, { value: 'guide', label: tr('הוראות') }]}
        @change=${(e: CustomEvent<SegmentedChange>) => { this.kind = e.detail.value as DocKind | 'every'; this.chosen = ''; }}></sw-segmented><span class="sp"></span>${add}</div>`}
      <div class="cols">${phone && doc ? nothing : html`<section class="panel" data-doc-list>${this.fitList(`docs-${this.kind}`, list, (d) => this.row(d, !phone && d.id === doc?.id))}</section>`}${doc ? this.detail(doc) : nothing}</div>
      ${dialog === 'new' ? this.newDialog() : nothing}${dialog === 'version' && doc ? this.versionDialog(doc) : nothing}
      ${this.toaster.text ? html`<div class="toast" role="status" aria-live="polite">${this.toaster.text}</div>` : nothing}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tenants-documents': TenantsDocuments;
  }
}
