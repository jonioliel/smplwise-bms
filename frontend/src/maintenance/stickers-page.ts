import { css, html, nothing, svg, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-button';
import '../components/sw-dialog';
import '../components/sw-dropdown';
import '../components/sw-field';
import '../components/sw-icon';
import '../components/sw-segmented';
import '../components/sw-state-panel';
import type { DropdownItem } from '../components/sw-dropdown';
import type { SegmentedChange } from '../components/sw-segmented';
import { ToastController } from '../components/toast-controller';
import { tr } from '../i18n/msg/mockup-2820';
import { ControlScreen } from '../mockup-2820/screen';
import { qrPath } from '../tenants/invite-logic';
import type { MaintAccess } from './access';
import { stickers, type Sticker } from './stickers-data';

type Filter = 'every' | 'all' | 'team';
/** The label sizes in millimetres, and how many of them an A4 sheet takes. */
const SIZES = [{ id: 's', w: 60, h: 40, cols: 3, rows: 6 }, { id: 'm', w: 90, h: 60, cols: 2, rows: 4 }, { id: 'l', w: 180, h: 125, cols: 1, rows: 2 }] as const;

/**
 * MOCKUP-2820 (for the owner's approval; invented equipment, nothing is saved): "תגי QR" as it would be with stickers everybody may scan.
 * The same page, the same tags: each one now says who may scan it. "הצוות" opens the task, as today; "כל אחד" opens a page that only
 * reports a fault. Beside the list: what is printed, in real millimetres on an A4 sheet. Nothing scrolls. With the requests module off
 * there is nobody to report to, so there is no "כל אחד" at all. Query: `dlg` (new | tag), `data` (demo | worst | empty).
 */
@customElement('maint-stickers-page')
export class MaintStickersPage extends ControlScreen {
  protected readonly tabGroup = 'area';
  @property({ attribute: false }) access!: MaintAccess;
  @state() private filter: Filter = 'every';
  @state() private picked: ReadonlySet<string> = new Set(['a1', 'a2', 'g1', 't1']);
  @state() private size: (typeof SIZES)[number]['id'] = 'm';
  @state() private words: 'he' | 'both' = 'both';
  @state() private open: Sticker | null = null;
  @state() private adding = false;
  @state() private draft: { thing: string; scan: Sticker['scan'] } = { thing: 'a3', scan: 'all' };
  private readonly toaster = new ToastController(this, { ms: 2600 });

  static styles = css`
    :host { display: flex; flex-direction: column; flex: 1; min-block-size: 0; inline-size: 100%; box-sizing: border-box; gap: var(--sw-s-3); }
    header { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2) var(--sw-s-3); }
    h1 { margin: 0; font-size: var(--sw-fs-3xl); line-height: 1.2; color: var(--sw-heading); }
    :host([data-layout='phone']) h1 { font-size: var(--sw-fs-2xl); }
    .sp { flex: 1; }
    .body { flex: 1; min-block-size: 0; display: grid; gap: var(--sw-s-4); grid-template: minmax(0, 1fr) / minmax(0, 1fr) 21rem; }
    :host([data-layout='mid']) .body { grid-template-columns: minmax(0, 1fr) 17rem; gap: var(--sw-s-3); }
    :host([data-layout='phone']) .body { grid-template: minmax(0, 1fr) / minmax(0, 1fr); }
    .card { background: var(--sw-surface); border: thin solid var(--sw-border); border-radius: var(--sw-r-lg); box-shadow: var(--sw-shadow-1); padding: var(--sw-s-3) var(--sw-s-4); display: flex; flex-direction: column; gap: var(--sw-s-3); min-inline-size: 0; min-block-size: 0; }
    .bar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2); }
    .fit { flex: 1; min-block-size: 0; display: flex; flex-direction: column; overflow: hidden; }
    .row { display: grid; grid-template-columns: 44px 36px minmax(0, 1fr) 9rem 9.5rem 7.5rem 44px; gap: var(--sw-s-3); align-items: center; min-block-size: 56px; border-block-end: thin solid var(--sw-border); box-sizing: border-box; }
    :host([data-layout='mid']) .row { grid-template-columns: 44px 36px minmax(0, 1fr) 8rem 44px; }
    :host([data-layout='mid']) .row > .wide, :host([data-layout='phone']) .row > .wide { display: none; }
    :host([data-layout='phone']) .row { grid-template-columns: 44px minmax(0, 1fr) auto 44px; gap: var(--sw-s-2); min-block-size: 64px; }
    :host([data-layout='phone']) .row > .ic { display: none; }
    .ic { inline-size: 36px; block-size: 36px; border-radius: var(--sw-r-md); display: grid; place-items: center; background: var(--sw-surface-2); color: var(--sw-text-2); }
    .tx { display: grid; min-inline-size: 0; }
    .tx b { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    .tx small, .dim { color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .cut { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-inline-size: 0; }
    .cut[dir='auto'] { text-align: match-parent; } /* another script loses its end, not its beginning */
    .num { font-variant-numeric: tabular-nums; }
    .scan { justify-self: start; display: inline-flex; align-items: center; gap: var(--sw-s-1); padding: 2px var(--sw-s-2); border-radius: var(--sw-r-pill); font-size: var(--sw-fs-sm); background: var(--sw-surface-3); color: var(--sw-text-2); white-space: nowrap; }
    .scan[data-all] { background: var(--sw-accent-soft); color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); }
    label.pick { display: grid; place-items: center; inline-size: 44px; block-size: 44px; cursor: pointer; }
    label.pick input { inline-size: 20px; block-size: 20px; accent-color: var(--sw-accent); margin: 0; }

    /* the sheet: an A4 in the proportion of the paper, each label at its size in millimetres (1cqw = 2.1 mm) */
    .sheetroom { flex: 1; min-block-size: 0; display: grid; place-items: center; container-type: size; }
    .sheet { inline-size: min(100cqw, calc(100cqh * 210 / 297)); aspect-ratio: 210 / 297; background: #fff; color: #111; border: thin solid var(--sw-border-strong, var(--sw-border)); box-shadow: var(--sw-shadow-2); container-type: inline-size; box-sizing: border-box; }
    .cells { display: grid; justify-content: center; align-content: start; padding-block-start: 5cqw; gap: 2.4cqw; }
    .label { box-sizing: border-box; border: 0.07em dashed #bbb; border-radius: 0.6em; padding: 0.9em; display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 0.9em; align-items: center; overflow: hidden; line-height: 1.25; background: #fff; color: #111; }
    .label svg { display: block; }
    .label .n { font-size: 1.15em; font-weight: 700; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .label .p { color: #444; font-size: 0.9em; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .label .a { font-weight: 700; margin-block-start: 0.5em; white-space: nowrap; }
    /* one label, enlarged: what will be on the wall */
    .one { container-type: inline-size; flex: none; }
    .one .label { border-style: solid; border-color: var(--sw-border-strong, #bbb); box-shadow: var(--sw-shadow-1); }
    .row.head { min-block-size: 1.75rem; font-size: var(--sw-fs-xs); color: var(--sw-text-2); }

    .form { display: grid; gap: var(--sw-s-4); }
    .choice { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-2); }
    .choice button { display: grid; gap: 2px; align-content: start; text-align: start; padding: var(--sw-s-3); border-radius: var(--sw-r-md); border: thin solid var(--sw-border); background: var(--sw-surface); color: var(--sw-text); font: inherit; cursor: pointer; min-block-size: 4.5rem; }
    .choice button b { font-weight: var(--sw-fw-semibold); }
    .choice button span { font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .choice button[aria-pressed='true'] { border-color: var(--sw-accent); background: var(--sw-accent-soft); box-shadow: inset 0 0 0 1px var(--sw-accent); }
    dl { margin: 0; display: grid; grid-template-columns: auto minmax(0, 1fr); gap: var(--sw-s-2) var(--sw-s-4); }
    dt { color: var(--sw-text-2); }
    dd { margin: 0; font-weight: var(--sw-fw-semibold); }
    .foot { display: flex; gap: var(--sw-s-2); flex-wrap: wrap; }
    .toast { position: fixed; inset-block-end: calc(var(--sw-bottomnav-h, 0rem) + var(--sw-s-5)); inset-inline: 0; margin-inline: auto; inline-size: max-content; max-inline-size: 90vw; background: var(--sw-toast-bg); color: var(--sw-toast-text); border-radius: var(--sw-r-pill); padding: var(--sw-s-2) var(--sw-s-4); z-index: var(--sw-z-toast); box-shadow: var(--sw-shadow-2); }
    @media (max-width: 40em) { .choice { grid-template-columns: minmax(0, 1fr); } }
  `;

  private get publicOn(): boolean {
    return this.access.ticketsOn;
  }
  private get list(): Sticker[] {
    const all = stickers(this.params.get('data') ?? 'demo').filter((s) => this.publicOn || s.scan === 'team');
    return this.filter === 'every' ? all : all.filter((s) => s.scan === this.filter);
  }
  private who(s: Sticker): TemplateResult {
    return html`<span class="scan" ?data-all=${s.scan === 'all'}><sw-icon name=${s.scan === 'all' ? 'globe' : 'users'} size="14"></sw-icon>${s.scan === 'all' ? tr('כל אחד') : tr('הצוות')}</span>`;
  }

  private row(s: Sticker): TemplateResult {
    const on = this.picked.has(s.id);
    const pick = () => {
      const next = new Set(this.picked);
      if (on) next.delete(s.id); else next.add(s.id);
      this.picked = next;
    };
    return html`<div class="row" role="listitem" data-sticker=${s.id}>
      <label class="pick"><input type="checkbox" .checked=${on} aria-label=${tr('להדפיס את {n}', { n: s.name })} @change=${pick}></label>
      <span class="ic"><sw-icon name=${s.icon} size="20"></sw-icon></span>
      <span class="tx"><b class="cut" dir="auto" title=${s.name}>${s.name}</b><small class="cut" dir="auto" title=${s.place}>${s.place}</small></span>
      ${this.who(s)}
      <span class="dim wide num cut">${s.last || tr('עוד לא נסרק')}</span>
      <span class="wide num cut">${s.reports ? (s.reports === 1 ? tr('דיווח אחד') : tr('{n} דיווחים', { n: s.reports.toLocaleString() })) : ''}</span>
      <sw-button iconOnly size="sm" variant="ghost" icon="more" label=${tr('פרטים: {n}', { n: s.name })} @click=${() => { this.open = s; }}></sw-button></div>`;
  }

  /** A label in real proportions; `span` is how many millimetres its container is wide (the sheet: 210, the enlarged one: the label itself). The printed
      words do not follow the screen's language: Hebrew always, English beside it when asked. */
  private label(s: Sticker, z: (typeof SIZES)[number], span = 210): TemplateResult {
    const mm = (n: number) => `${(n / span) * 100}cqw`;
    const q = qrPath(`https://example.test/s#s.${s.token}`);
    const side = mm(z.h * 0.72);
    return html`<div class="label" style=${`inline-size:${mm(z.w)};block-size:${mm(z.h)};font-size:${mm(z.h / 12)}`}>
      ${svg`<svg style=${`inline-size:${side};block-size:${side}`} viewBox=${`0 0 ${q.size} ${q.size}`} role="img" aria-label=${s.name} shape-rendering="crispEdges"><rect width=${q.size} height=${q.size} fill="#fff"></rect><path d=${q.d} fill="#000"></path></svg>`}
      <div><div class="n">${s.name}</div><div class="p">${s.place}</div>${s.scan === 'all' ? html`<div class="a"><bdi dir="rtl" lang="he">תקלה? סרקו</bdi>${this.words === 'both' ? html`<br><bdi dir="ltr">Fault? Scan</bdi>` : nothing}</div>` : nothing}</div></div>`;
  }
  private printCard(): TemplateResult {
    const z = SIZES.find((x) => x.id === this.size) ?? SIZES[1];
    const chosen = stickers(this.params.get('data') ?? 'demo').filter((s) => this.picked.has(s.id) && (this.publicOn || s.scan === 'team'));
    const sheets = Math.max(1, Math.ceil(chosen.length / (z.cols * z.rows)));
    const sizes: DropdownItem[] = SIZES.map((x) => ({ id: x.id, label: tr('{w}×{h} מ״מ', { w: x.w, h: x.h }) }));
    return html`<section class="card" data-sticker-print>
      <div class="bar"><sw-dropdown label=${tr('גודל')} .items=${sizes} .value=${z.id} @change=${(e: CustomEvent<{ id: string }>) => { this.size = e.detail.id as typeof this.size; }}></sw-dropdown>
        <sw-segmented size="sm" label=${tr('שפת המדבקה')} value=${this.words} .options=${[{ value: 'he', label: tr('עברית') }, { value: 'both', label: tr('עברית ואנגלית') }]} @change=${(e: CustomEvent<SegmentedChange>) => { this.words = e.detail.value as 'he' | 'both'; }}></sw-segmented></div>
      ${chosen[0] ? html`<div class="one">${this.label(chosen[0], z, z.w)}</div>` : nothing}
      <div class="sheetroom"><div class="sheet"><div class="cells" style=${`grid-template-columns:repeat(${z.cols}, max-content)`}>
        ${chosen.length ? chosen.slice(0, z.cols * z.rows).map((s) => this.label(s, z)) : nothing}</div></div></div>
      <sw-button block variant="primary" icon="qr" ?disabled=${!chosen.length} @click=${() => this.toaster.show(tr('נפתח חלון ההדפסה.'))}>${chosen.length ? sheets > 1 ? tr('הדפסת {n} מדבקות, {s} דפים', { n: chosen.length, s: sheets }) : chosen.length === 1 ? tr('הדפסת מדבקה אחת') : tr('הדפסת {n} מדבקות', { n: chosen.length }) : tr('סמנו מה להדפיס')}</sw-button>
    </section>`;
  }

  private addDialog(): TemplateResult {
    const things: DropdownItem[] = [{ id: 'a3', label: tr('מעלית 4'), group: tr('מעליות') }, { id: 'g2', label: tr('שער צפוני'), group: tr('שערים') }, { id: 'g3', label: tr('גנרטור'), group: tr('גנרטורים') }, { id: 'p1', label: tr('לובי, בניין ג׳'), group: tr('מקומות') }];
    const close = () => { this.adding = false; this.params = new URLSearchParams(); };
    const scan = this.publicOn ? this.draft.scan : 'team';
    const pick = (v: Sticker['scan'], title: string, text: string) => html`<button type="button" aria-pressed=${String(scan === v)} @click=${() => { this.draft = { ...this.draft, scan: v }; }}><b>${title}</b><span>${text}</span></button>`;
    return html`<sw-dialog open wide heading=${tr('מדבקה חדשה')} data-sticker-new @close=${close}><div class="form">
      <sw-field label=${tr('על מה מדביקים')}><sw-dropdown block label=${tr('על מה מדביקים')} .items=${things} .value=${this.draft.thing} @change=${(e: CustomEvent<{ id: string }>) => { this.draft = { ...this.draft, thing: e.detail.id }; }}></sw-dropdown></sw-field>
      <sw-field label=${tr('מי יכול לסרוק')}><div class="choice" role="group" aria-label=${tr('מי יכול לסרוק')}>
        ${this.publicOn ? pick('all', tr('כל אחד'), tr('דיווח על תקלה בלבד, בלי כניסה למערכת')) : nothing}${pick('team', tr('הצוות'), tr('פותח את המשימה, אחרי כניסה למערכת'))}</div></sw-field>
      ${scan === 'all' ? html`<sw-field label=${tr('לאן מגיע הדיווח')}><sw-dropdown block label=${tr('לאן מגיע הדיווח')} .items=${[{ id: 'care', label: tr('אחזקה') }, { id: 'guard', label: tr('אבטחה') }]} value="care"></sw-dropdown></sw-field>` : nothing}
    </div>
      <sw-button slot="footer" @click=${close}>${tr('ביטול')}</sw-button><sw-button slot="footer" variant="primary" @click=${() => { close(); this.toaster.show(tr('המדבקה נוצרה וסומנה להדפסה.')); }}>${tr('יצירה')}</sw-button></sw-dialog>`;
  }
  private tagDialog(s: Sticker): TemplateResult {
    const close = () => { this.open = null; this.params = new URLSearchParams(); };
    const done = (text: string) => { close(); this.toaster.show(text); };
    return html`<sw-dialog open heading=${s.name} subheading=${s.place} data-sticker-open @close=${close}>
      <dl><dt>${tr('מי סורק')}</dt><dd>${this.who(s)}</dd><dt>${tr('סריקה אחרונה')}</dt><dd class="num">${s.last || tr('עוד לא נסרק')}</dd>
        ${s.scan === 'all' ? html`<dt>${tr('דיווחים החודש')}</dt><dd class="num">${s.reports.toLocaleString()}</dd><dt>${tr('נחסמו')}</dt><dd class="num">${s.blocked ? s.blocked.toLocaleString() : tr('אין')}</dd>
          <dt>${tr('מגבלה')}</dt><dd>${tr('3 בשעה מאותו טלפון, 20 ביום')}</dd>` : nothing}</dl>
      <sw-button slot="footer" variant="danger" @click=${() => done(tr('המדבקה כובתה. מי שסורק רואה שאינה פעילה.'))}>${tr('כיבוי')}</sw-button>
      <sw-button slot="footer" icon="refresh" @click=${() => done(tr('נוצר קוד חדש. הישן כבר לא עובד.'))}>${tr('החלפת הקוד')}</sw-button></sw-dialog>`;
  }

  render() {
    if (!this.access.manage) return html`<sw-state-panel state="forbidden" heading=${tr('אין הרשאה למדבקות')}></sw-state-panel>`;
    const all = this.list;
    const dlg = this.params.get('dlg');
    const open = this.open ?? (dlg === 'tag' ? all.find((s) => s.id === 'a2') ?? null : null);
    const add = () => { this.adding = true; };
    return html`<header><h1>${tr('תגים ומדבקות')}</h1><span class="sp"></span>
        ${this.layout === 'phone' && all.length ? html`<sw-button iconOnly icon="qr" label=${tr('הדפסה')}></sw-button>` : nothing}${all.length || this.filter !== 'every' ? html`<sw-button variant="primary" icon="plus" @click=${add}>${tr('מדבקה חדשה')}</sw-button>` : nothing}</header>
      ${all.length || this.filter !== 'every' ? html`<div class="body"><section class="card" data-sticker-list>
          ${this.publicOn ? html`<div class="bar"><sw-segmented size="sm" label=${tr('מי סורק')} value=${this.filter} .options=${[{ value: 'every', label: tr('הכול') }, { value: 'all', label: tr('כל אחד') }, { value: 'team', label: tr('הצוות') }]} @change=${(e: CustomEvent<SegmentedChange>) => { this.filter = e.detail.value as Filter; }}></sw-segmented></div>` : nothing}
          ${this.layout === 'wide' ? html`<div class="row head" aria-hidden="true"><span></span><span></span><span>${tr('איפה')}</span><span>${tr('מי סורק')}</span><span>${tr('סריקה אחרונה')}</span><span>${tr('דיווחים החודש')}</span><span></span></div>` : nothing}
          ${this.fitList('stickers', all, (s) => this.row(s))}</section>
          ${this.layout === 'phone' ? nothing : this.printCard()}</div>`
        : html`<sw-state-panel icon="qr" state="empty" heading=${tr('עוד אין מדבקות')} hint=${tr('מדביקים על מעלית, שער או ארון, ומי שסורק מדווח על תקלה.')}><sw-button variant="primary" icon="plus" @click=${add}>${tr('מדבקה ראשונה')}</sw-button></sw-state-panel>`}
      ${this.adding || dlg === 'new' ? this.addDialog() : nothing}${open ? this.tagDialog(open) : nothing}
      ${this.toaster.text ? html`<div class="toast" role="status" aria-live="polite">${this.toaster.text}</div>` : nothing}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'maint-stickers-page': MaintStickersPage;
  }
}
