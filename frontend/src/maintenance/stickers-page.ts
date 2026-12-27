import { css, html, nothing, svg, unsafeCSS, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import '../components/sw-button';
import '../components/sw-checkbox';
import '../components/sw-dialog';
import '../components/sw-dropdown';
import '../components/sw-field';
import '../components/sw-icon';
import '../components/sw-segmented';
import '../components/sw-state-panel';
import type { DropdownItem } from '../components/sw-dropdown';
import type { SegmentedChange } from '../components/sw-segmented';
import { ReadBack } from '../components/read-back';
import { checkedOf } from '../components/sw-checkbox-logic';
import { liftRef } from '../components/top-layer';
import { ToastController } from '../components/toast-controller';
import { printHtml } from '../access-control/events-print';
import { describeError } from '../api/client';
import { maintApi, type StickerKind, type StickerList, type Tag, type TagMedium, type Task } from '../api/maintenance';
import { CustomerScreen } from '../customer-card/base';
import { LABEL_INK } from '../design/print-ink';
import { mt } from '../i18n/maintenance';
import { STICKER_CALL, STICKER_KINDS, tr } from '../i18n/msg/stickers';
import { qrPath } from '../tenants/invite-logic';
import { fmtInstant, kindText, stickerUrl } from './model';
import { blockedBy, GAP, printable, rowsOf, sheetHtml, sheetsOf, SIZES, STICKER_CSS, topOf, type Row, type Size, type Words } from './stickers-model';

type Filter = 'every' | 'all' | 'team';
interface Thing { id: string; label: string; group: string; kind: StickerKind; name: string; place: string; entity?: string }
/** What a write says once the list that was read shows it. `also`: what goes with the words. */
interface Done { text: string; holds: () => boolean; also?: () => void }
interface Draft { scan: 'all' | 'team'; thing: string; name: string; place: string; kind: StickerKind; department: string; target: string; medium: TagMedium }
const NEW: Draft = { scan: 'all', thing: '', name: '', place: '', kind: 'elevator', department: '', target: '', medium: 'qr' };

/** A maintenance category as the kind of a sticker. */
const CATEGORY_KIND: Record<string, StickerKind> = { elevator: 'elevator', generator: 'power', electrical: 'power', pumps: 'water', water: 'water', hvac: 'climate' };

/**
 * REPORT-STICKER-2820 (approved mockup, picture 4): the team's tags and the stickers everybody may scan, as one page. Each one says who may
 * scan it: "the team" opens the task after a sign-in, as before; "anyone" opens a page that only reports a fault. Beside the list: what is
 * printed, in real millimetres on an A4 sheet. Nothing scrolls. The tags page shows this one only when the stickers are on (tags-page.ts).
 */
@customElement('maint-stickers-page')
export class MaintStickersPage extends CustomerScreen {
  @property({ attribute: false }) first!: StickerList;
  @state() private got: StickerList | null = null;
  @state() private tags: Tag[] = [];
  @state() private base = '';
  @state() private tasks: Task[] = [];
  @state() private things: Thing[] = [];
  @state() private ready = false;
  @state() private error = '';
  @state() private filter: Filter = 'every';
  @state() private picked: ReadonlySet<string> = new Set();
  @state() private size: Size['id'] = 'm';
  @state() private words: Words = 'both';
  @state() private openId = '';
  @state() private ask: 'replace' | 'remove' | null = null;
  @state() private adding = false;
  @state() private printing = false;
  @state() private draft: Draft = NEW;
  @state() private formError = '';
  @state() private busy = false;
  private readonly toaster = new ToastController(this, { ms: 3200 });
  private readonly back = new ReadBack(this, () => this.load());

  static styles = css`
    :host { display: flex; flex-direction: column; flex: 1; min-block-size: 0; inline-size: 100%; box-sizing: border-box; gap: var(--sw-s-3); }
    header { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2) var(--sw-s-3); }
    h1 { margin: 0; font-size: var(--sw-fs-3xl); line-height: 1.2; color: var(--sw-heading); }
    :host([data-layout='phone']) h1 { font-size: var(--sw-fs-2xl); }
    .sp { flex: 1; }
    .notice { display: flex; align-items: center; gap: var(--sw-s-2); padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-warning-soft); color: var(--sw-warning-text); font-size: var(--sw-fs-sm); }
    .body { flex: 1; min-block-size: 0; display: grid; gap: var(--sw-s-4); grid-template: minmax(0, 1fr) / minmax(0, 1fr) 21rem; }
    :host([data-layout='mid']) .body { grid-template-columns: minmax(0, 1fr) 17rem; gap: var(--sw-s-3); }
    :host([data-layout='phone']) .body { grid-template: minmax(0, 1fr) / minmax(0, 1fr); }
    .card { background: var(--sw-surface); border: thin solid var(--sw-border); border-radius: var(--sw-r-lg); box-shadow: var(--sw-shadow-1); padding: var(--sw-s-3) var(--sw-s-4); display: flex; flex-direction: column; gap: var(--sw-s-3); min-inline-size: 0; min-block-size: 0; }
    .bar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2); }
    .fit { flex: 1; min-block-size: 0; display: flex; flex-direction: column; overflow: hidden; }
    .row { display: grid; grid-template-columns: var(--sw-check-touch) 2.25rem minmax(0, 1fr) 9rem 9.5rem 7.5rem var(--sw-check-touch); gap: var(--sw-s-3); align-items: center; min-block-size: 3.5rem; border-block-end: thin solid var(--sw-border); box-sizing: border-box; flex: none; }
    :host([data-layout='mid']) .row { grid-template-columns: var(--sw-check-touch) 2.25rem minmax(0, 1fr) 8rem var(--sw-check-touch); }
    :host([data-layout='mid']) .row > .wide, :host([data-layout='phone']) .row > .wide { display: none; }
    :host([data-layout='phone']) .row { grid-template-columns: var(--sw-check-touch) minmax(0, 1fr) auto var(--sw-check-touch); gap: var(--sw-s-2); min-block-size: 4rem; }
    :host([data-layout='phone']) .row > .ic { display: none; }
    .row.head { min-block-size: 1.75rem; font-size: var(--sw-fs-xs); color: var(--sw-text-2); }
    .ic { inline-size: 2.25rem; block-size: 2.25rem; border-radius: var(--sw-r-md); display: grid; place-items: center; background: var(--sw-surface-2); color: var(--sw-text-2); }
    .tx { display: grid; min-inline-size: 0; }
    .tx > * { justify-self: start; max-inline-size: 100%; } /* a name in another direction stays beside its icon */
    .tx b { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    .tx small, .dim { color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .cut { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-inline-size: 0; }
    .cut[dir='auto'] { text-align: match-parent; } /* another script loses its end, not its beginning */
    .num { font-variant-numeric: tabular-nums; }
    .scan { justify-self: start; display: inline-flex; align-items: center; gap: var(--sw-s-1); padding: 0.125rem var(--sw-s-2); border-radius: var(--sw-r-pill); font-size: var(--sw-fs-sm); background: var(--sw-surface-3); color: var(--sw-text-2); white-space: nowrap; }
    .scan[data-all] { background: var(--sw-accent-soft); color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); }
    .scan[data-off] { background: var(--sw-warning-soft); color: var(--sw-warning-text); }
    label.pick { display: grid; place-items: center; inline-size: var(--sw-check-touch); block-size: var(--sw-check-touch); cursor: pointer; }
    .all { display: inline-flex; align-items: center; min-block-size: var(--sw-check-touch); padding-inline: var(--sw-s-3); gap: var(--sw-s-3); font-size: var(--sw-fs-sm); color: var(--sw-text-2); cursor: pointer; }
    label.pick:has(sw-checkbox[disabled]) { cursor: default; }

    /* the sheet: an A4 in the proportion of the paper, each label at its size in millimetres (1cqw = 2.1 mm) */
    .sheetroom { flex: 1; min-block-size: 0; display: grid; place-items: center; container-type: size; }
    .sheet { inline-size: min(100cqw, calc(100cqh * 210 / 297)); aspect-ratio: 210 / 297; background: ${unsafeCSS(LABEL_INK.paper)}; color: ${unsafeCSS(LABEL_INK.ink)}; border: thin solid var(--sw-border-strong, var(--sw-border)); box-shadow: var(--sw-shadow-2); container-type: inline-size; box-sizing: border-box; }
    .cells { display: grid; justify-content: center; align-content: start; }
    .label { box-sizing: border-box; border: thin dashed ${unsafeCSS(LABEL_INK.cut)}; overflow: hidden; display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; line-height: 1.25; background: ${unsafeCSS(LABEL_INK.paper)}; color: ${unsafeCSS(LABEL_INK.ink)}; padding: 0.667em; gap: 0.667em; border-radius: 0.667em; }
    .label svg { display: block; }
    .label .n, .label .p { overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow-wrap: anywhere; }
    .label .n { font-size: 1.267em; font-weight: 700; }
    .label .p { color: ${unsafeCSS(LABEL_INK.muted)}; -webkit-line-clamp: 2; }
    .label .a { font-weight: 700; font-size: 1.133em; margin-block-start: 0.47em; white-space: nowrap; }
    .label .n, .label .p, .label .a bdi { text-align: right; } /* a label is a Hebrew one: its other language stands under the same edge */
    .label .a bdi { display: block; }
    /* one label, enlarged: what will be on the wall */
    .one { container-type: inline-size; flex: none; }
    .one .label { border-style: solid; border-color: var(--sw-border-strong, ${unsafeCSS(LABEL_INK.cut)}); box-shadow: var(--sw-shadow-1); }
    .hint { margin: 0; font-size: var(--sw-fs-xs); color: var(--sw-text-2); }

    .form { display: grid; gap: var(--sw-s-3); }
    .two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-3); }
    .choice { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-2); }
    .choice button { display: grid; gap: 0.125rem; align-content: start; text-align: start; padding: var(--sw-s-3); border-radius: var(--sw-r-md); border: thin solid var(--sw-border); background: var(--sw-surface); color: var(--sw-text); font: inherit; cursor: pointer; min-block-size: 4.5rem; }
    .choice button b { font-weight: var(--sw-fw-semibold); }
    .choice button span { font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .choice button[aria-pressed='true'] { border-color: var(--sw-accent); background: var(--sw-accent-soft); box-shadow: inset 0 0 0 0.0625rem var(--sw-accent); }
    .choice button:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    .err { margin: 0; color: var(--sw-danger-text); font-size: var(--sw-fs-sm); }
    .p { margin: 0; }
    dl { margin: 0; display: grid; grid-template-columns: auto minmax(0, 1fr); gap: var(--sw-s-2) var(--sw-s-4); }
    dt { color: var(--sw-text-2); }
    dd { margin: 0; font-weight: var(--sw-fw-semibold); overflow-wrap: anywhere; }
    .toast { position: fixed; border: 0; margin-block: 0; inset-block-start: auto; inset-block-end: calc(var(--sw-bottomnav-h, 0rem) + var(--sw-s-5)); inset-inline: 0; margin-inline: auto; inline-size: max-content; max-inline-size: 90vw; background: var(--sw-toast-bg); color: var(--sw-toast-text); border-radius: var(--sw-r-pill); padding: var(--sw-s-2) var(--sw-s-4); z-index: var(--sw-z-toast); box-shadow: var(--sw-shadow-2); }
    @media (max-width: 40em) { .choice, .two { grid-template-columns: minmax(0, 1fr); } }
  `;
  private sizer?: ResizeObserver;

  connectedCallback() {
    super.connectedCallback();
    this.sizer = new ResizeObserver(([e]) => {
      const w = e?.contentRect.width ?? 0;
      this.layout = w < 640 ? 'phone' : w < 1080 ? 'mid' : 'wide';
    });
    this.sizer.observe(this);
    void this.load().then((why) => { if (why && this.ready) this.toaster.show(why); });
  }

  disconnectedCallback() {
    this.sizer?.disconnect();
    super.disconnectedCallback();
  }

  private get stickers(): StickerList {
    return this.got ?? this.first;
  }

  /** '' when it read, else why it did not. The list of before stays on the screen. */
  private async load(): Promise<string> {
    try {
      const [s, t, tasks] = await Promise.all([this.ready ? maintApi.stickers() : this.first, maintApi.tags(), maintApi.tasks({ include_inactive: false }).catch(() => ({ items: [] as Task[] }))]);
      Object.assign(this, { got: s, tags: t.items, base: t.base_url, tasks: tasks.items, error: '', ready: true });
    } catch (e) {
      const why = describeError(e);
      if (!this.ready) this.error = why;
      return why;
    }
    this.back.landed();
    return '';
  }

  private targetText(t: Tag): string {
    return t.target_kind === 'entity' ? mt('deviceSuffix', { n: t.target_name || t.target_id }) : t.target_name || '';
  }

  private get rows(): Row[] {
    const here = { origin: window.location.origin, pathname: window.location.pathname };
    return rowsOf(this.stickers.items, this.tags, (t) => stickerUrl(this.base, t.token, here), (t) => this.targetText(t));
  }

  // ---------------------------------------------------------------- the list

  private who(r: Row): TemplateResult {
    if (!r.on) return html`<span class="scan" data-off>${tr('כבויה')}</span>`;
    return html`<span class="scan" ?data-all=${r.scan === 'all'}><sw-icon name=${r.scan === 'all' ? 'globe' : 'users'} size="14"></sw-icon>${r.scan === 'all' ? tr('כל אחד') : tr('הצוות')}</span>`;
  }

  private mark(ids: readonly string[], on: boolean) {
    const next = new Set(this.picked);
    for (const id of ids) if (on) next.add(id); else next.delete(id);
    this.picked = next;
  }

  private row(r: Row): TemplateResult {
    const checked = this.picked.has(r.id) && printable(r);
    return html`<div class="row" role="listitem" data-sticker=${r.id}>
      <label class="pick"><sw-checkbox in-label labelHidden .checked=${live(checked)} ?disabled=${!printable(r)} label=${tr('להדפיס את {n}', { n: r.name })} @change=${(e: Event) => this.mark([r.id], checkedOf(e))}></sw-checkbox></label>
      <span class="ic"><sw-icon name=${r.icon} size="20"></sw-icon></span>
      <span class="tx"><b class="cut" dir="auto" title=${r.name}>${r.name}</b><small class="cut" dir="auto" title=${r.place}>${r.place}</small></span>
      ${this.who(r)}
      <span class="dim wide num cut">${r.last ? fmtInstant(r.last) : tr('עוד לא נסרק')}</span>
      <span class="wide num cut">${r.reports ? this.count(r.reports) : ''}</span>
      <sw-button iconOnly size="sm" variant="ghost" icon="more" label=${tr('פרטים: {n}', { n: r.name })} @click=${() => { this.ask = null; this.openId = r.id; }}></sw-button></div>`;
  }

  private count(n: number): string {
    return n === 1 ? tr('דיווח אחד') : tr('{n} דיווחים', { n: n.toLocaleString() });
  }

  // ---------------------------------------------------------------- the print

  /** A label in real proportions; `span` is how many millimetres its container is wide (the sheet: 210; the enlarged one: the label itself). */
  private label(r: Row, z: Size, span = 210): TemplateResult {
    const mm = (n: number) => `${(n / span) * 100}cqw`;
    const q = qrPath(r.url ?? '');
    const side = mm(z.h * 0.72);
    return html`<div class="label" dir="rtl" style=${`inline-size:${mm(z.w)};block-size:${mm(z.h)};font-size:${mm(z.h * 0.075)}`}>
      ${svg`<svg style=${`inline-size:${side};block-size:${side}`} viewBox=${`0 0 ${q.size} ${q.size}`} role="img" aria-label=${r.name} shape-rendering="crispEdges"><rect width=${q.size} height=${q.size} fill=${LABEL_INK.paper}></rect><path d=${q.d} fill=${LABEL_INK.code}></path></svg>`}
      <div><div class="n" dir="auto">${r.name}</div>${r.place ? html`<div class="p" dir="auto">${r.place}</div>` : nothing}
        ${r.scan === 'all' ? html`<div class="a"><bdi dir="rtl" lang="he">${STICKER_CALL.he}</bdi>${this.words === 'both' ? html`<bdi dir="ltr" lang="en">${STICKER_CALL.en}</bdi>` : nothing}</div>` : nothing}</div></div>`;
  }

  private print(chosen: readonly Row[], z: Size) {
    this.printing = false;
    if (!printHtml(sheetHtml(chosen, z, this.words), STICKER_CSS)) this.toaster.show(tr('לא הצלחנו לפתוח את חלון ההדפסה.'));
  }

  private printBody(rows: readonly Row[], phone = false): TemplateResult {
    const z = SIZES.find((x) => x.id === this.size) ?? SIZES[1];
    const chosen = rows.filter((r) => this.picked.has(r.id) && printable(r));
    const sheets = sheetsOf(chosen.length, z);
    const sizes: DropdownItem[] = SIZES.map((x) => ({ id: x.id, label: tr('{w}×{h} מ״מ', { w: x.w, h: x.h }) }));
    const words = !chosen.length ? tr('סמנו מה להדפיס') : sheets > 1 ? tr('הדפסת {n} מדבקות, {s} דפים', { n: chosen.length, s: sheets }) : chosen.length === 1 ? tr('הדפסת מדבקה אחת') : tr('הדפסת {n} מדבקות', { n: chosen.length });
    return html`<div class="bar"><sw-dropdown label=${tr('גודל')} .items=${sizes} .value=${z.id} data-sticker-size @change=${(e: CustomEvent<{ id: string }>) => { this.size = e.detail.id as Size['id']; }}></sw-dropdown>
        <sw-segmented size="sm" label=${tr('שפת המדבקה')} value=${this.words} .options=${[{ value: 'he', label: tr('עברית') }, { value: 'both', label: tr('עברית ואנגלית') }]} @change=${(e: CustomEvent<SegmentedChange>) => { this.words = e.detail.value as Words; }}></sw-segmented></div>
      ${chosen[0] ? html`<div class="one">${this.label(chosen[0], z, z.w)}</div>` : nothing}
      ${phone ? nothing : html`<div class="sheetroom"><div class="sheet"><div class="cells" style=${`grid-template-columns:repeat(${z.cols}, ${(z.w / 210) * 100}cqw);padding-block-start:${(topOf(z) / 210) * 100}cqw;gap:${(GAP / 210) * 100}cqw`}>
        ${chosen.slice(0, z.cols * z.rows).map((r) => this.label(r, z))}</div></div></div>`}
      <p class="hint">${tr('בחלון ההדפסה בוחרים גודל 100%, בלי התאמה לדף.')}</p>
      <sw-button block variant="primary" icon="qr" ?disabled=${!chosen.length} data-sticker-print-go @click=${() => this.print(chosen, z)}>${words}</sw-button>`;
  }

  // ---------------------------------------------------------------- a new one

  private get canPublic(): boolean {
    return blockedBy(this.stickers.missing) !== 'intake' && this.stickers.departments.length > 0;
  }

  private async openNew(): Promise<void> {
    const departments = this.stickers.departments;
    this.draft = { ...NEW, scan: this.canPublic ? 'all' : 'team', department: departments.length === 1 ? departments[0].id : '' };
    this.formError = '';
    this.adding = true;
    if (this.things.length) return;
    const devices = [...new Map(this.tasks.filter((t) => t.entity_id).map((t): [string, Thing] => {
      const name = t.entity_name || t.title;
      return [t.entity_id ?? '', { id: `device:${t.entity_id}`, label: name, group: tr('התקנים'), kind: CATEGORY_KIND[t.category] ?? 'other', name, place: t.place_path.map((p) => p.name).join(', '), entity: t.entity_id ?? undefined }];
    })).values()];
    const o = await maintApi.options().catch(() => null); // only a shortcut: the name can always be typed
    const plain = (group: string, kind: StickerKind, list: readonly { id: string; name: string }[]): Thing[] => list.map((x) => ({ id: `${kind}:${x.id}`, label: x.name, group, kind, name: x.name, place: '' }));
    this.things = [...plain(tr('מעליות'), 'elevator', o?.elevators ?? []), ...plain(tr('גנרטורים'), 'power', o?.generators ?? []), ...devices, ...plain(tr('מקומות'), 'other', o?.places ?? [])];
  }

  private async create(): Promise<void> {
    const d = this.draft;
    const name = d.name.trim();
    const [kind, ...rest] = d.target.split(':');
    if (d.scan === 'all' ? !name || !d.department : !d.target) {
      this.formError = tr('חסרים פרטים.');
      return;
    }
    await this.run(async () => {
      const id = d.scan === 'all'
        ? (await maintApi.createSticker({ name, place: d.place.trim(), kind: d.kind, department_id: d.department, entity_id: this.things.find((t) => t.id === d.thing)?.entity })).id
        : `tag:${(await maintApi.createTag({ target_kind: kind === 'entity' ? 'entity' : 'task', target_id: rest.join(':'), label: name || undefined, medium: d.medium })).id}`;
      this.adding = false;
      return { text: tr('המדבקה נוצרה וסומנה להדפסה.'), holds: () => this.rows.some((r) => r.id === id), also: () => this.mark([id], true) };
    });
  }

  /** One write at a time. What it did is said only with the list that shows it. */
  private async run(act: () => Promise<Done>): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    this.formError = '';
    try {
      const done = await act();
      await this.back.confirm(() => {
        done.also?.();
        this.toaster.show(done.text);
      }, done.holds);
    } catch (e) {
      this.formError = describeError(e);
    } finally {
      this.busy = false;
    }
  }

  private set(patch: Partial<Draft>) {
    this.draft = { ...this.draft, ...patch };
    this.formError = '';
  }

  private newDialog(): TemplateResult {
    const d = this.draft;
    const close = () => { this.adding = false; };
    const pick = (v: Draft['scan'], title: string, text: string) => html`<button type="button" aria-pressed=${String(d.scan === v)} data-scan=${v} @click=${() => this.set({ scan: v })}><b>${title}</b><span>${text}</span></button>`;
    const input = (value: string, max: number, set: (v: string) => void, name: string) => html`<input class="in" dir="auto" maxlength=${max} autocomplete="off" data-sticker-field=${name} .value=${value} @input=${(e: Event) => set((e.target as HTMLInputElement).value)}>`;
    const choose = (label: string, items: DropdownItem[], value: string, set: (v: string) => void, name: string, placeholder = '') =>
      html`<sw-field label=${label}><sw-dropdown block label=${label} placeholder=${placeholder} data-sticker-field=${name} .items=${items} .value=${value} @change=${(e: CustomEvent<{ id: string }>) => set(e.detail.id)}></sw-dropdown></sw-field>`;
    const targets: DropdownItem[] = [...this.tasks.map((t) => ({ id: `task:${t.id}`, label: `${t.title} · ${kindText(t.kind)}`, group: tr('משימות') })),
      ...this.things.filter((t) => t.entity).map((t) => ({ id: `entity:${t.entity}`, label: t.label, group: tr('התקנים') }))];
    return html`<sw-dialog open wide heading=${tr('מדבקה חדשה')} data-sticker-new @close=${close}><div class="form">
      <sw-field label=${tr('מי יכול לסרוק')}><div class="choice" role="group" aria-label=${tr('מי יכול לסרוק')}>
        ${this.canPublic ? pick('all', tr('כל אחד'), tr('דיווח על תקלה בלבד, בלי כניסה למערכת')) : nothing}${pick('team', tr('הצוות'), tr('פותח את המשימה, אחרי כניסה למערכת'))}</div></sw-field>
      ${d.scan === 'all' ? html`
        ${this.things.length ? choose(tr('על מה מדביקים'), this.things.map((t) => ({ id: t.id, label: t.label, group: t.group })), d.thing, (id) => {
          const t = this.things.find((x) => x.id === id);
          if (t) this.set({ thing: id, name: t.name.slice(0, 60), place: t.place.slice(0, 80), kind: t.kind });
        }, 'thing', tr('בחירה מהרשימה (לא חובה)')) : nothing}
        <div class="two"><sw-field label=${tr('השם על המדבקה')}>${input(d.name, 60, (name) => this.set({ name }), 'name')}</sw-field>
          <sw-field label=${tr('המקום (לא חובה)')}>${input(d.place, 80, (place) => this.set({ place }), 'place')}</sw-field></div>
        <div class="two">${choose(tr('סוג הציוד'), this.stickers.kinds.map((k) => ({ id: k, label: tr(STICKER_KINDS[k] ?? STICKER_KINDS.other) })), d.kind, (v) => this.set({ kind: v as StickerKind }), 'kind')}
          ${choose(tr('לאן מגיע הדיווח'), this.stickers.departments.map((x) => ({ id: x.id, label: x.name })), d.department, (department) => this.set({ department }), 'department', tr('בחרו מחלקה'))}</div>`
      : html`${choose(tr('על מה מדביקים'), targets, d.target, (target) => this.set({ target }), 'target', tr('בחרו משימה או התקן'))}
        <div class="two"><sw-field label=${tr('השם על המדבקה')}>${input(d.name, 120, (name) => this.set({ name }), 'name')}</sw-field>
          <sw-field label=${mt('tagMedium')}><sw-segmented label=${mt('tagMedium')} value=${d.medium} .options=${(['qr', 'nfc'] as const).map((m) => ({ value: m, label: m.toUpperCase() }))} @change=${(e: CustomEvent<SegmentedChange>) => this.set({ medium: e.detail.value as TagMedium })}></sw-segmented></sw-field></div>`}
      ${this.formError ? html`<p class="err" role="alert">${this.formError}</p>` : nothing}</div>
      <sw-button slot="footer" @click=${close}>${tr('ביטול')}</sw-button><sw-button slot="footer" variant="primary" ?disabled=${this.busy} data-sticker-create @click=${() => void this.create()}>${tr('יצירה')}</sw-button></sw-dialog>`;
  }

  // ---------------------------------------------------------------- one sticker

  private openDialog(r: Row): TemplateResult {
    const close = () => { this.openId = ''; this.ask = null; this.formError = ''; };
    const s = r.sticker;
    const done = (act: () => Promise<unknown>, text: string, holds: () => boolean, also?: () => void) => () => void this.run(async () => { await act(); close(); return { text, holds, also }; });
    const now = () => this.stickers.items.find((x) => x.id === r.id);
    const error = this.formError ? html`<p class="err" role="alert">${this.formError}</p>` : nothing;
    if (this.ask) {
      const replace = this.ask === 'replace';
      const text = r.tag ? mt('tagRevokeConfirm', { l: r.name }) : replace ? tr('המדבקה המודפסת תפסיק לעבוד מיד, ויהיה צריך להדביק חדשה במקומה.') : tr('המדבקה תוסר ולא תעבוד יותר. אי אפשר להחזיר אותה.');
      const go = replace && s ? done(async () => {
        await maintApi.replaceSticker(s.id);
        this.mark([r.id], false); // the code on the screen is dead: it is marked again with the new one
      }, tr('נוצר קוד חדש וסומן להדפסה. הישן כבר לא עובד.'), () => {
        const n = now();
        return !!n && (n.url !== s.url || n.replaced_at !== s.replaced_at);
      }, () => this.mark([r.id], true))
        : done(async () => {
          await (s ? maintApi.removeSticker(s.id) : maintApi.revokeTag(r.tag?.id ?? ''));
          this.mark([r.id], false);
        }, tr('המדבקה הוסרה.'), () => !this.rows.some((x) => x.id === r.id));
      return html`<sw-dialog open heading=${replace ? tr('החלפת הקוד') : tr('הסרה')} subheading=${r.name} data-sticker-ask=${this.ask} @close=${close}><p class="p">${text}</p>${error}
        <sw-button slot="footer" @click=${() => { this.ask = null; this.formError = ''; }}>${tr('ביטול')}</sw-button>
        <sw-button slot="footer" variant=${replace ? 'primary' : 'danger'} ?disabled=${this.busy} data-sticker-yes @click=${go}>${replace ? tr('החלפת הקוד') : tr('הסרה')}</sw-button></sw-dialog>`;
    }
    return html`<sw-dialog open heading=${r.name} subheading=${r.place} data-sticker-open @close=${close}>
      <dl><dt>${tr('מי סורק')}</dt><dd>${r.scan === 'all' ? tr('כל אחד') : tr('הצוות')}</dd><dt>${tr('סריקה אחרונה')}</dt><dd class="num">${r.last ? fmtInstant(r.last) : tr('עוד לא נסרק')}</dd>
        ${s ? html`<dt>${tr('מצב')}</dt><dd>${s.on ? tr('פעילה') : tr('כבויה')}</dd><dt>${tr('מחלקה')}</dt><dd>${s.department}</dd>
          <dt>${tr('דיווחים החודש')}</dt><dd class="num">${s.reports_month.toLocaleString()}</dd><dt>${tr('סורבו היום')}</dt><dd class="num">${s.refused.toLocaleString()}</dd>
          <dt>${tr('מגבלה')}</dt><dd>${tr('6 בשעה מאותו טלפון, 20 ביום לכל מדבקה')}</dd>` : nothing}</dl>
      ${s && !s.department_active ? html`<p class="err">${tr('המחלקה כבויה, ולכן המדבקה לא פעילה.')}</p>` : nothing}${error}
      <sw-button slot="footer" variant="danger" data-sticker-remove @click=${() => { this.ask = 'remove'; }}>${r.tag ? mt('tagRevoke') : tr('הסרה')}</sw-button>
      ${s ? html`<sw-button slot="footer" icon="refresh" data-sticker-replace @click=${() => { this.ask = 'replace'; }}>${tr('החלפת הקוד')}</sw-button>
        <sw-button slot="footer" variant=${s.on ? 'secondary' : 'primary'} ?disabled=${this.busy} data-sticker-switch @click=${done(() => maintApi.switchSticker(s.id, !s.on), s.on ? tr('המדבקה כובתה. מי שסורק רואה שאינה פעילה.') : tr('המדבקה פועלת שוב.'), () => now()?.on === !s.on)}>${s.on ? tr('כיבוי') : tr('הפעלה')}</sw-button>` : nothing}</sw-dialog>`;
  }

  // ---------------------------------------------------------------- the page

  private listCard(rows: readonly Row[]): TemplateResult {
    const shown = this.filter === 'every' ? rows : rows.filter((r) => r.scan === this.filter);
    const ids = shown.filter(printable).map((r) => r.id);
    const n = ids.filter((id) => this.picked.has(id)).length;
    return html`<section class="card" data-sticker-list>
      <div class="bar"><sw-segmented size="sm" label=${tr('מי סורק')} value=${this.filter} .options=${[{ value: 'every', label: tr('הכול') }, { value: 'all', label: tr('כל אחד') }, { value: 'team', label: tr('הצוות') }]} @change=${(e: CustomEvent<SegmentedChange>) => { this.filter = e.detail.value as Filter; this.goTo('stickers', 1); }}></sw-segmented>
        <span class="sp"></span>${ids.length ? html`<sw-checkbox class="all" .checked=${live(n === ids.length)} .indeterminate=${live(n > 0 && n < ids.length)} label=${tr('סימון הכול להדפסה')} data-sticker-all @change=${(e: Event) => this.mark(ids, checkedOf(e))}></sw-checkbox>` : nothing}</div>
      ${this.layout === 'wide' && shown.length ? html`<div class="row head" aria-hidden="true"><span></span><span></span><span>${tr('איפה')}</span><span>${tr('מי סורק')}</span><span>${tr('סריקה אחרונה')}</span><span>${tr('דיווחים החודש')}</span><span></span></div>` : nothing}
      ${shown.length ? this.list('stickers', shown, (r) => this.row(r)) : html`<sw-state-panel icon="qr" state="empty" heading=${tr('אין כאן מדבקות')}></sw-state-panel>`}</section>`;
  }

  render() {
    if (!this.ready) {
      return this.error ? html`<sw-state-panel state="error" heading=${mt('errTags')} hint=${mt('errHint')} actionLabel=${mt('retry')} @action=${() => { this.error = ''; void this.load(); }}></sw-state-panel>`
        : html`<sw-state-panel state="loading" heading=${mt('loading')}></sw-state-panel>`;
    }
    const rows = this.rows;
    const phone = this.layout === 'phone';
    const open = rows.find((r) => r.id === this.openId);
    const stop = blockedBy(this.stickers.missing);
    const add = () => void this.openNew();
    return html`<header><h1>${tr('תגים ומדבקות')}</h1><span class="sp"></span>
        ${phone && rows.length ? html`<sw-button iconOnly icon="qr" label=${tr('הדפסה')} data-sticker-print-open @click=${() => { this.printing = true; }}></sw-button>` : nothing}
        ${rows.length ? html`<sw-button variant="primary" icon="plus" data-sticker-add @click=${add}>${tr('מדבקה חדשה')}</sw-button>` : nothing}</header>
      ${stop ? html`<div class="notice" role="status" data-sticker-stop=${stop}><sw-icon name="warning" size="16"></sw-icon>${stop === 'intake' ? tr('קליטת הפניות כבויה בהגדרות, ולכן הדיווחים לא יגיעו.') : tr('הדף הציבורי עוד לא מוכן, ולכן המדבקות לא יעבדו.')}</div>` : nothing}
      ${this.back.note()}
      ${rows.length ? html`<div class="body">${this.listCard(rows)}${phone ? nothing : html`<section class="card" aria-label=${tr('הדפסה')} data-sticker-print>${this.printBody(rows)}</section>`}</div>`
        : html`<sw-state-panel icon="qr" state="empty" heading=${tr('עוד אין מדבקות')} hint=${tr('מדביקים על מעלית, שער או ארון, ומי שסורק מדווח על תקלה.')}><sw-button variant="primary" icon="plus" data-sticker-add @click=${add}>${tr('מדבקה ראשונה')}</sw-button></sw-state-panel>`}
      ${this.adding ? this.newDialog() : nothing}${open ? this.openDialog(open) : nothing}
      ${this.printing && phone ? html`<sw-dialog open heading=${tr('הדפסה')} data-sticker-print @close=${() => { this.printing = false; }}><div class="form">${this.printBody(rows, true)}</div></sw-dialog>` : nothing}
      ${this.toaster.text ? html`<div class="toast" role="status" aria-live="polite" ${liftRef()}>${this.toaster.text}</div>` : nothing}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'maint-stickers-page': MaintStickersPage;
  }
}
