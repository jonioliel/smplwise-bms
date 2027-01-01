/**
 * METERS-DIAGRAM-ALL-2830: the electrical diagram with every meter on the screen at once. A meter that feeds others spans all it feeds, its line hangs under
 * it, and every line that leaves it is as thick as its load, as in the diagram of one board. Nothing scrolls: the sizes come from the box (whole-forest.ts).
 * The meters nobody placed stand outside the tree in a box of their own. The diagram of one board (diagram.ts) stays, one press away, and the device
 * remembers which of the two was chosen. Everything it draws is in the answer the page already has: it asks the server nothing.
 */
import { LitElement, html, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { focusIfLost } from '../components/focus-return';
import '../components/sw-icon';
import '../components/sw-pager';
import '../components/sw-segmented';
import '../components/sw-state-panel';
import type { SegmentedChange } from '../components/sw-segmented';
import { href } from '../electricity/elec-routes';
import { STATUS_LABEL } from '../electricity/meter-card';
import { countText, dt, metersText } from '../i18n/diagram-all';
import { mt } from '../i18n/meter-control';
import type { Control } from './data';
import './diagram';
import type { Lines } from './lines';
import { farGap, fixed, isLate, isLive, isOld, read, showLoad, type ControlMeter } from './model';
import { BoxController, ago, calc, go, meterHref, partSilent, readText, rem, sayState, share, whyNot } from './parts';
import { mcCss, seriesCss } from './styles';
import { formOf, keepForm, type Form } from './whole-choice';
import { LOAD, SIGN, SLIM, between, loadIn, quietIn, roomIn, sumIn, textIn, widthOf, type Quiet, type Sum } from './whole-fit';
import { GAP, LONE, LOW, SIDE, fold, forestOf, headHeight, layoutOf, levels, looseGrid, looseRows, takes, through, type Branch, type Forest, type Layout, type Plan, type Size } from './whole-forest';
import { moveIn } from './whole-keys';
import { badUnder, boardTile, lacking, leaf, leafCss, lookIn, partOf, sayFolded, sayLoad, sayMeter, sayPart, saySilent, sign, sumMark, sumOf, weight } from './whole-leaf';
import './whole-phone';
import { wholeCss } from './whole-styles';

const tight = ([w, h]: readonly [number, number]): Size => ({ w, h, head: [46, 44, 56], drop: 9 });
const MID: readonly Size[] = ([[88, 40], [80, 38], [74, 36], [68, 33], [66, 30], [62, 30]] as const).map(tight);
/** The last three, with the lower boards of a tablet, are for a low screen (1366x768). */
const WIDE: readonly Size[] = [...([[104, 48], [96, 44], [88, 42], [80, 38], [74, 34]] as const).map(([w, h]) => ({ w, h, head: [58, 50, 62], drop: 12 }) as const), ...([[80, 36], [74, 33], [68, 31]] as const).map(tight)];
/** The line under the tree that stands for that box where there is no room beside the tree. */
const STRIP = 52;
/** A meter in the list that opens over the tree. */
const OVER_ROW = 42;

/** What fits: the tree and its layout (null = there is no tree), and the box beside it. */
interface Fit {
  tree: Forest;
  lay: Layout | null;
  side: number;
  cols: number;
  rows: number;
  /** The height of a meter in that box, when there is a tree. */
  each?: number;
}

@customElement('mc-whole')
export class McWhole extends LitElement {
  @property({ attribute: false }) data: Control | null = null;
  @property({ attribute: false }) lines: Lines | null = null;
  @property({ attribute: false }) params: URLSearchParams = new URLSearchParams();
  @property({ reflect: true }) layout: 'wide' | 'mid' | 'phone' = 'wide';
  /** Whoever may say which meter feeds which has the way there; an operator sees the same tree without it. */
  @property({ type: Boolean }) canManage = false;
  /** The list of the meters nobody placed, opened over the tree (where its box has no room for all of them), and its page. */
  @state() private listed = false;
  @state() private listPage = 1;
  private readonly box = new BoxController(this, '.stage');
  /** The board that was opened alone from the tree: on the way back the focus returns to it. */
  private opened: string | null = null;

  static styles = [seriesCss, mcCss, leafCss, wholeCss];

  private choose(form: Form): void {
    keepForm(form);
    go(this, { tree: form, board: null, direct: null, open: null, page: null });
  }
  private readonly onlyThis = (id: string): void => {
    this.opened = id;
    go(this, { board: id, tree: 'one', direct: null, page: null }, true);
  };

  /** A sum with no room after all, for the letters are larger than they were counted (whole-fit.ts), gives its place to a sign: the screen itself is asked, after
   * every drawing. A number is never there without its mark, and never gone without a sign. */
  private guard(): void {
    const sums = [...this.renderRoot.querySelectorAll<HTMLElement>('.sum')];
    const away = (e: HTMLElement): boolean => {
      const [r, line] = [e.getBoundingClientRect(), (e.parentElement as HTMLElement).getBoundingClientRect()];
      return r.top >= line.bottom - 2 || r.left < line.left - 0.5 || r.right > line.right + 0.5;
    };
    for (const e of sums) {
      e.removeAttribute('data-lost');
      e.parentElement?.removeAttribute('data-only');
    }
    const lost = sums.filter(away);
    for (const e of lost) e.setAttribute('data-lost', '');
    for (const e of lost.filter(away)) e.parentElement?.setAttribute('data-only', '');
  }
  protected firstUpdated(): void {
    void document.fonts.ready.then(() => this.guard());
  }
  protected updated(changed: PropertyValues<this>): void {
    this.guard();
    const before = changed.get('params');
    if (!before || formOf(before) === formOf(this.params)) return;
    this.listed = false;
    // the control that was pressed is gone with its view
    const back = formOf(this.params) === 'whole' && this.opened;
    requestAnimationFrame(() => {
      const root = this.renderRoot as ShadowRoot;
      if (back) focusIfLost(root.querySelector<HTMLElement>(`[data-board="${CSS.escape(back)}"] .nm, [data-folded][data-leaf="${CSS.escape(back)}"]`));
      focusIfLost(root.querySelector('[data-form]')?.shadowRoot?.querySelector<HTMLElement>('[aria-pressed="true"]'));
    });
  }

  private list(open: boolean): void {
    this.listed = open;
    this.listPage = 1;
    if (!open) void this.updateComplete.then(() => (this.renderRoot as ShadowRoot).querySelector<HTMLElement>('[data-list], [data-more]')?.focus());
  }
  private readonly onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && this.listed) {
      e.stopPropagation();
      this.list(false);
      return;
    }
    const grid = (e.target as HTMLElement).closest<HTMLElement>('[data-grid]');
    if (grid) moveIn(grid, e);
  };

  render() {
    const { data } = this;
    if (!data) return nothing;
    const f = forestOf(data.meters);
    const phone = this.layout === 'phone';
    const form = formOf(this.params);
    const one = html`<mc-diagram layout=${this.layout} .data=${data} .lines=${this.lines} .params=${this.params} ?canManage=${this.canManage}></mc-diagram>`;
    const pick = html`<sw-segmented data-form size="sm" ?block=${phone} label=${dt('form')} .value=${form} .options=${[{ value: 'whole', label: dt('whole') }, { value: 'one', label: dt('one') }]}
      @change=${(e: CustomEvent<SegmentedChange<Form>>) => this.choose(e.detail.value)}></sw-segmented>`;
    if (form === 'one') return html`<div class="top">${pick}</div>${one}`;
    // a building of the site without a meter: the page itself says so only when the whole site has none
    if (!data.meters.length) return html`<sw-state-panel state="empty" icon="bolt" data-mc-empty heading=${mt('noMeters')}></sw-state-panel>`;
    const change = this.canManage ? html`<a class="linkbtn ${phone ? 'push' : ''}" href=${href.settings('meter-tree')}>${mt('changeTree')}</a>` : nothing;
    const list = html`<mc-whole-phone .data=${data} .forest=${f} .params=${this.params} ?canManage=${this.canManage}></mc-whole-phone>`;
    if (phone) return html`<div class="top">${pick}${change}</div>${list}`;
    const fit = this.fitOf(data, f);
    const pages = fit ? (fit.lay?.pages.length ?? Math.ceil(f.loose.length / (fit.cols * fit.rows))) : 1;
    const page = Math.min(pages, Math.max(1, Number(this.params.get('page')) || 1));
    const all = data.meters.length;
    const here = this.names(fit?.lay?.pages[page - 1] ?? []);
    const count = countText(all, f.loose.length);
    return html`<div class="top">${pick}
        <span class="count cut" data-count title=${count}>${count.split(/(\d+)/).map((x, i) => (i % 2 ? html`<b class="num">${x}</b>` : x))}</span>
        ${pages > 1 ? html`<span class="push cut" data-page-of title=${here} style="color:var(--sw-text)">${here}</span><sw-pager label=${dt('tree')} .page=${page} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => go(this, { page: String(e.detail.page) })}></sw-pager>` : nothing}
        <span data-tree-source class="src ${pages > 1 ? '' : 'push'}" ?data-alone=${pages > 1 && this.layout === 'mid'}>${pages > 1 && this.layout === 'mid' ? nothing : html`<sw-icon name="info" size="14"></sw-icon><span class="cut">${mt('treeFrom')}</span>`}${change}</span></div>
      <p class="sr" id="keys">${dt('keys')}</p>
      <div class="stage" data-stage @keydown=${this.onKey}>${fit ? this.stage(fit, page) : this.box.h ? list : nothing}</div>`;
  }

  /** Which boards are on a page: "Floor 4 board to Floor 7 board". */
  private names(plans: readonly Plan[]): string {
    const out: string[] = [];
    const walk = (p: Plan): void => {
      if (p.b && !p.b.subs.length) out.push(p.b.m.name);
      p.subs.forEach(walk);
    };
    plans.forEach(walk);
    return out.length > 1 ? dt('pageOf', { a: out[0] ?? '', b: out.at(-1) ?? '' }) : (out[0] ?? '');
  }

  /** Turning a page or opening the list measures nothing again: the same answer in the same box. */
  private last: { data: Control; at: string; fit: Fit | null } | null = null;
  private fitOf(data: Control, f: Forest): Fit | null {
    const at = `${this.layout} ${this.box.w} ${this.box.h}`;
    if (this.last?.data !== data || this.last.at !== at) this.last = { data, at, fit: this.box.h < LOW ? null : this.measure(f) };
    return this.last.fit;
  }

  /** The largest meters with which the tree and the box beside it fit; with none of them the tree goes in pages, and a tree too deep for a page is folded. */
  private measure(f: Forest): Fit | null {
    const { w, h } = this.box;
    if (!w || !h) return null;
    const wide = this.layout === 'wide';
    const n = f.loose.length;
    const strip = n && !wide ? STRIP : 0;
    const sizes = wide ? WIDE : MID;
    const at = (s: Size, most = 99): { side: number; cols: number; least: number } => {
      const cols = Math.min(most, Math.max(2, Math.ceil(n / looseRows(h, s.h))));
      return { side: n && wide ? cols * s.w + (cols - 1) * GAP + 20 : 0, cols, least: s.h };
    };
    const fit = (tree: Forest, lay: Layout, { side, cols, least }: { side: number; cols: number; least: number }): Fit => ({ tree, lay, side, cols, ...looseGrid(Math.max(1, n), cols, h, least, lay.h) });
    if (!f.roots.length && !f.tops.length) {
      const s = sizes[wide ? 1 : 2] as Size;
      return { tree: f, lay: null, side: 0, cols: Math.max(1, Math.floor((w - 20 + GAP) / (s.w + GAP))), rows: Math.max(1, Math.floor((h - 72 + GAP) / (s.h + GAP))) };
    }
    const room = (side: number): number => w - (side ? side + 24 : 0);
    for (const s of sizes) {
      const box = at(s);
      const lay = layoutOf(f, room(box.side), h - strip, [s]);
      if (lay?.pages.length === 1) return fit(f, lay, box);
    }
    const box = at(sizes[2] as Size, 2);
    for (let keep = Math.max(1, levels(f)); keep > 0; keep -= 1) {
      const tree = keep >= levels(f) ? f : fold(f, keep);
      const lay = layoutOf(tree, room(box.side), h - strip, sizes);
      if (lay) return fit(tree, lay, box);
    }
    return null;
  }

  private stage({ tree: f, lay, side, cols, rows, each }: Fit, page: number): TemplateResult {
    const { w, h } = this.box;
    if (!lay) return this.none(f, cols, rows, page);
    const wide = this.layout === 'wide';
    const strip = f.loose.length && !wide ? STRIP : 0;
    const W = w - (side ? side + 24 : 0);
    const top = Math.max(0.001, ...f.roots.map((r) => Math.abs(through(r.m).value ?? 0)));
    const plans = lay.pages[page - 1] ?? [];
    const all = plans.reduce((a, p) => a + p.wide, 0);
    const room = W - SIDE * Math.max(0, plans.length - 1);
    const rich = plans.every((p) => !p.b || (room * p.wide) / all >= 560); // beside each other the main meters are drawn alike
    return html`<div class="forest" ?data-tight=${lay.size.drop < 12} data-grid role="group" aria-label=${dt('tree')} aria-describedby="keys" style="inline-size:${W}px;block-size:${h - strip}px;gap:${SIDE}px">${plans.map((p) => (p.b ? this.block(p, p.b, 0, (room * p.wide) / all, top, lay, f, null, rich) : html`<div style="inline-size:${(room * p.wide) / all}px">${this.cells(p, lay, f, false, (room * p.wide) / all, true)}</div>`))}</div>
      ${!f.loose.length ? nothing : side ? this.side(f, side, cols, rows, each ?? lay.h) : this.strip(f)}`;
  }

  /** A meter that feeds others, with everything under it. */
  private block(p: Plan, b: Branch, depth: number, px: number, top: number, lay: Layout, f: Forest, up: ControlMeter | null, rich = false): TemplateResult {
    const { size } = lay;
    const each = p.subs.length + (p.cols && p.subs.length ? 1 : 0);
    const room = px - SIDE * Math.max(0, each - 1);
    const part = (n: number): number => (room * n) / p.wide;
    const drop = size.drop;
    return html`<div class="block" style="inline-size:${px}px" data-board=${b.m.id}>${this.head(b, depth, px, headHeight(size, depth, lay.low), up, p.again, rich)}
      ${!p.subs.length ? this.cells(p, lay, f, true, px)
        : html`<div class="kids" style="gap:${SIDE}px">${p.subs.map((s) => html`<div style="inline-size:${part(s.wide)}px;display:flex;flex-direction:column"><i class="wire" style="--w:${weight(through((s.b as Branch).m).value, top)};block-size:${drop}px"></i>${this.block(s, s.b as Branch, depth + 1, part(s.wide), top, lay, f, b.m)}</div>`)}
          ${p.cols ? html`<div style="inline-size:${part(p.cols * LONE)}px" title=${dt('direct')}>${this.cells(p, lay, f, true, part(p.cols * LONE))}</div>` : nothing}</div>`}</div>`;
  }

  /** The meters right under a board. `first`: no board stands above them, so the Tab key stops on the first one. */
  private cells(p: Plan, { h, size }: Layout, f: Forest, hangs: boolean, px: number, first = false): TemplateResult {
    const data = this.data as Control;
    const unit = hangs && px >= p.cols * 84;
    const cols = `grid-template-columns:repeat(${p.cols},minmax(0,1fr))`;
    return html`${hangs ? html`<div class="ticks" style="${cols};gap:${GAP}px;block-size:${size.drop}px" aria-hidden="true">${Array.from({ length: Math.min(p.cols, p.leaves.length) }, () => html`<i></i>`)}</div>` : nothing}
      <div class="cells" style="${cols};grid-auto-rows:${h}px">${p.leaves.map((m, i) => {
        const under = f.folded.get(m.id);
        const tab = first && !i;
        return under === undefined ? leaf(m, lookIn(data, m), sayMeter(data, m), { unit, tab }) : this.tile(m, under, (px - (p.cols - 1) * GAP) / p.cols, tab);
      })}</div>`;
  }

  /** A board that is folded into a tile, `px` wide. */
  private tile(m: ControlMeter, under: number, px: number, tab: boolean): TemplateResult {
    const data = this.data as Control;
    return boardTile(m, under, px, lookIn(data, m), sayFolded(data, m, under), () => this.onlyThis(m.id), tab);
  }

  /** What a meter that feeds others says: its name; its load, and how much of the one above it that is; what is under it. One that does not report says so in
   * the second line, and in the third that the meters under it are measured, with their sum. What has no room is not said by halves (whole-fit.ts). */
  private head(b: Branch, depth: number, px: number, h: number, up: ControlMeter | null, again: boolean, rich: boolean): TemplateResult {
    const data = this.data as Control;
    const { m } = b;
    const t = through(m);
    const silent = m.status === 'stale' && (t.worked || t.value === null);
    const state = !silent && m.status !== 'reporting' ? STATUS_LABEL[m.status] : ''; // paused, or a counter that is not counted, with a load all the same
    const bad = badUnder(data, b);
    const look = lookIn(data, m);
    const g = m.gap;
    const far = !!g && farGap(g, data.limits);
    const quiet = saySilent(b);
    // a sum with only some of the meters in it says how many, whatever the reason that the board has no load of its own
    const lacks = silent ? null : partOf(m);
    const three = h > 52;
    const wide = px >= 300;
    const part = takes(m, up);
    const of = part && share(part.kw, part.of);
    const free = roomIn(px, rem());
    const sp = between(px);
    const took = (text: string): number => (text ? sp + widthOf(text) : 0);
    const badW = !bad ? 0 : px >= 150 ? took(mt('badUnder', { n: bad })) : sp + SIGN + 4 + widthOf(String(bad));
    // whether the words for how many are measured have room, in their line; else the mark of the sum says the number
    const beside = wide && !three ? sumIn(free, sumOf(m, true) ?? { load: '–', part: '', words: [''] }, sp).w + took(of || '') + took(state) + sp : 0;
    const told = rich || ((wide || (three && !state && px >= 150)) && beside + widthOf(quiet.short) + badW <= free);
    const checks = !bad ? nothing : px >= 150 ? html`<span class="bad">${mt('badUnder', { n: bad })}</span>` : html`<span class="bad" title=${mt(bad === 1 ? 'badUnder1' : 'badUnderN', { n: bad })}><sw-icon name="warning" size="12"></sw-icon> <span class="num">${bad}</span></span>`;
    const gapText = g ? `${showLoad(g.gap)} kW${g.pct === null ? '' : ` (${fixed(g.pct, 1)}%)`}` : '';
    const lacksText = g?.missing ? lacking(g.missing) : '';
    const gapW = g && wide && (three || px >= 460) ? took(`${mt('gap')} ${gapText}`) + took(lacksText) : 0;
    const gap = g ? html`<span class=${far ? 'bad' : ''} title=${mt('gapWhat')}>${mt('gap')} <span class="num">${gapText}</span></span>${!g.missing ? nothing : badW + gapW <= free ? html`<span class="bad" data-lacks title=${partSilent(g.missing)}>${lacksText}</span>` : sign(partSilent(g.missing), true)}` : nothing;
    const title = `${m.name || '–'}${again ? ` ${dt('again')}` : ''}`;
    const say = (silent ? [`${title}: ${quiet.since}`, quiet.under, bad ? mt(bad === 1 ? 'badUnder1' : 'badUnderN', { n: bad }) : '', sayLoad(t)]
      : [`${title}: ${sayLoad(t) || '–'}`, of && dt('ofUp', { p: of, up: up?.name ?? '' }), metersText(b.under.length), lacks ? sayPart(lacks) : '', bad ? mt(bad === 1 ? 'badUnder1' : 'badUnderN', { n: bad }) : '', g ? `${mt('gap')} ${showLoad(g.gap)} kW` : '', g?.missing ? partSilent(g.missing) : '', sayState(m, data.alerts.get(m.id) ?? []), readText(m, m.powerReadAt)]).filter(Boolean).join(', ');
    const tight = px < 150; // the name of the board comes before the mark; the words under it say the same
    const off = silent && !tight ? html`<sw-icon name="offline" size="15" class="off"></sw-icon>` : nothing;
    const name = html`<a class="nm cut" dir="auto" href=${meterHref(m.id)} aria-label=${say}>${m.name || '–'}${again ? html` <small class="mut">${dt('again')}</small>` : nothing}</a>`;
    const room = free - (bad && !three && !wide && !state ? sp + 13 : 0); // the sign of a meter to check stands beside the load
    const said = t.value === null ? null : t.worked ? sumIn(room, sumOf(m, told) as Sum, sp) : loadIn(room, showLoad(t.value));
    const value = !said ? html`<b class="mut" title=${isLive(m) ? whyNot(read(m, 'power'), 'power') : mt('noLive')}>–</b>`
      : html`<span class="sum">${said.load ? html`<b class="num" style=${!t.worked && (isOld(m) || isLate(m)) ? 'color:var(--sw-text-3)' : nothing}>${showLoad(t.value)}${said.unit ? html`<span class="u">kW</span>` : nothing}</b>` : nothing}${t.worked ? sumMark(m, said) : said.sign ? sign(sayLoad(t), false) : nothing}${sign(sayLoad(t), !!partOf(m), true)}</span>`;
    const solo = html`<button class="solo" ?data-tight=${tight} type="button" title=${dt('onlyThis')} aria-label="${dt('onlyThis')}: ${m.name}" @click=${() => this.onlyThis(m.id)}><sw-icon name="expand" size="15"></sw-icon></button>`;
    const all = !!m.below && m.below.measured === m.below.count;
    const since = [px >= 200 ? quiet.since : '', quiet.sinceShort, quiet.sinceDay, dt('silent')].filter(Boolean);
    if (rich) {
      // one line, and what has no room beside the name, the load and the meters to check is not there: the hour of a reading goes first, and what is missing
      // from the sum is said before the difference, or a sign says it
      let spare = free - Math.min(160, widthOf(title, LOAD)) - (said ? said.w + widthOf(showLoad(t.value), 12) + 15 : 20) - badW - took(silent ? dt('silent') : state) - (silent ? 23 : 0) - 44;
      const has = (w: number): boolean => {
        if (w > spare) return false;
        spare -= w;
        return true;
      };
      const some = silent ? !all : !!lacks;
      const texts = silent ? [quiet.under, quiet.short] : lacks ? [sayPart(lacks), quiet.short] : [dt('underN', { m: metersText(b.under.length) })];
      const first = (): string | undefined => texts.find((x) => has(took(x)));
      const missingText = some ? first() : undefined;
      const readAt = silent || t.worked ? '' : mt('readAgo', { t: ago(m.powerReadAt) });
      const gapHere = !silent && !!g && has(gapW + took(mt('calc')) + 9);
      const under = some ? missingText : first();
      const readHere = !!readAt && has(took(readAt));
      const underIt = under ? html`<span>${under}</span>` : some ? sign(texts[0] ?? '', true) : nothing;
      return html`<div class="hd" data-rich data-s=${look} style="block-size:${h}px" title=${say}><div class="ln">${off}${name}${value}${silent ? html`<span class="off">${textIn(spare + widthOf(dt('silent')), since) ?? dt('silent')}</span>${underIt}`
        : html`${state ? html`<span class="off">${state}</span>` : nothing}${readHere ? html`<span>${readAt}</span>` : nothing}${underIt}${gapHere ? html`${gap}${calc()}` : g?.missing ? sign(partSilent(g.missing), true) : nothing}`}${checks}${solo}</div></div>`;
    }
    // a board that does not report: how many under it are measured
    const words = all && px < 230 ? [] : wide ? [quiet.under, quiet.short] : px < 200 ? [quiet.tiny] : [quiet.short];
    const line = (q: Quiet, first: boolean): TemplateResult => html`${!first ? nothing : q.since === null ? html`<sw-icon name="offline" size="13" class="off" title=${quiet.since}></sw-icon>` : html`<span class="off">${q.since}</span>`}${q.words ? html`<span>${q.words}</span>` : nothing}${
      q.sum ? html`<span class="sum">${q.sum.load ? html`<span class="num">${showLoad(t.value)}${q.sum.unit ? ' kW' : ''}</span>` : nothing}${sumMark(m, q.sum)}${sign([sayLoad(t), quiet.under].join('. '), !all, true)}</span>` : q.sign ? sign(quiet.under, !all) : nothing}`;
    // the room under its name is for what differs from the others: a state, and a meter that is missing from the difference
    const percent = of && px >= (t.worked ? 200 : 120) && (said?.w ?? 8) + took(of) + (three ? 0 : took(state) + (wide ? badW : 0)) <= room ? of : '';
    const left = free - badW - gapW - (three ? 0 : (said?.w ?? 8) + took(percent) + took(state) + sp);
    const many = textIn(left, [lacks && told ? quiet.short : metersText(b.under.length)]);
    const word = widthOf(state) <= free - (three ? badW : (said?.w ?? 8) + sp) ? html`<span class="off">${state}</span>` : sign(state, true);
    const count = state && !wide ? word : (g?.missing && px < 460 && wide) || many === null ? nothing : html`<span title=${lacks ? sayPart(lacks) : nothing}>${many}</span>`;
    const second = silent ? line(three ? { since: textIn(free, since), words: '', sum: null, sign: false } : quietIn(free, sp, since, words, sumOf(m)), true)
      : html`${value}${percent ? html`<span class="num">${percent}</span>` : nothing}${wide && state ? html`<span class="off">${state}</span>` : nothing}${three ? nothing : wide ? html`${count}${checks}${px >= 460 ? gap : nothing}` : state ? count : bad ? html`<sw-icon name="warning" size="13" class="bad"></sw-icon>` : nothing}`;
    const third = silent ? line(quietIn(free, sp, [], words, sumOf(m)), false) : html`${count}${checks}${wide ? gap : nothing}`;
    return html`<div class="hd" ?data-root=${!depth} ?data-slim=${px < SLIM} data-s=${look} style="block-size:${h}px" title=${say}><div class="ln">${off}${name}${px >= 126 ? solo : nothing}</div><div class="ln sub">${second}</div>${three ? html`<div class="ln sub">${third}</div>` : nothing}</div>`;
  }

  /** Nobody said yet what feeds what: the meters are here all the same, under what to do about it. */
  private none({ loose }: Forest, cols: number, rows: number, page: number): TemplateResult {
    const per = cols * rows;
    return html`<section class="box" data-loose data-no-tree style="block-size:100%" aria-label=${dt('loose')}>
      <div class="act" style="min-block-size:2.75rem"><h2><span class="num n">${loose.length}</span>${dt('loose')}</h2><span class="cut" style="flex:1;font-size:var(--sw-fs-sm);color:var(--sw-text-2)">${mt('noTree')}. ${mt(this.canManage ? 'noTreeHint' : 'noTreeAsk')}</span>${this.place(mt('setTree'))}</div>
      <div class="cells" data-grid style="grid-template-columns:repeat(${cols},minmax(0,1fr));grid-auto-rows:${Math.min(48, Math.floor((this.box.h - 72 + GAP) / rows) - GAP)}px">${loose.slice((page - 1) * per, page * per).map((m, i) => this.looseLeaf(m, this.box.w / cols >= 90, !i))}</div></section>`;
  }

  /** The box of the meters nobody placed, beside the tree: how many, who they are, and - for whoever may - the way to place them. */
  private side(f: Forest, w: number, cols: number, rows: number, h: number): TemplateResult {
    const { loose } = f;
    const room = cols * rows;
    const cut = loose.length > room;
    const here = cut ? loose.slice(0, room - 1) : loose;
    return html`<section class="box side" data-loose style="inline-size:${w}px" aria-label=${dt('loose')}>
        <h2 title=${dt('looseWhy')}><span class="num n">${loose.length}</span><span class="cut">${dt('loose')}</span></h2>
        ${this.canManage ? html`<div class="act">${this.place()}</div>` : nothing}
        <div class="cells" data-grid style="grid-template-columns:repeat(${cols},minmax(0,1fr));grid-auto-rows:${h}px">${here.map((m, i) => this.looseLeaf(m, w / cols >= 90, !i))}${cut ? html`<button class="btn" type="button" data-more aria-expanded=${this.listed} @click=${() => this.list(!this.listed)}>${dt('more', { n: loose.length - here.length })}</button>` : nothing}</div></section>
      ${this.listed && cut ? this.over(f, 0) : nothing}`;
  }
  /** The way to say what feeds these meters, for whoever may. */
  private place(words = dt('place')): TemplateResult | typeof nothing {
    return this.canManage ? html`<a class="btn main" href=${href.settings('meter-tree')} data-place>${words}</a>` : nothing;
  }
  private looseLeaf(m: ControlMeter, unit: boolean, tab: boolean): TemplateResult {
    const data = this.data as Control;
    return leaf(m, lookIn(data, m), `${sayMeter(data, m)}. ${dt('loose')}`, { unit, loose: true, tab });
  }

  /** The same box where there is no room beside the tree: one line under it, and its list opens over the tree. */
  private strip(f: Forest): TemplateResult {
    const { loose } = f;
    return html`<section class="box strip" data-loose style="block-size:${STRIP - 8}px" aria-label=${dt('loose')}><h2 title=${dt('looseWhy')}><span class="num n">${loose.length}</span>${dt('loose')}</h2>
        <span class="names cut">${loose.map((m) => m.name).join(', ')}</span>
        <button class="btn" type="button" data-list aria-expanded=${this.listed} @click=${() => this.list(!this.listed)}><sw-icon name=${this.listed ? 'chevronDown' : 'chevronUp'} size="14"></sw-icon>${dt(this.listed ? 'hide' : 'list')}</button>
        ${this.place()}</section>${this.listed ? this.over(f, STRIP) : nothing}`;
  }
  /** All of them, over the tree; more than it has room for go in pages. */
  private over({ loose }: Forest, bottom: number): TemplateResult {
    const cols = Math.max(2, Math.floor((this.box.w - 20) / 96));
    const rows = Math.max(1, Math.floor((this.box.h - bottom - 72) / (OVER_ROW + GAP)));
    const per = cols * rows;
    const pages = Math.ceil(loose.length / per);
    const page = Math.min(pages, this.listPage);
    return html`<section class="box over" data-over style="inset-block-end:${bottom}px" aria-label=${dt('loose')}>
      <div class="act"><span class="cut" style="font-size:var(--sw-fs-sm);color:var(--sw-text-2)">${dt('looseWhy')}</span>
        ${pages > 1 ? html`<sw-pager label=${dt('loose')} .page=${page} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => (this.listPage = e.detail.page)}></sw-pager>` : nothing}
        ${bottom ? nothing : html`<button class="btn" type="button" @click=${() => this.list(false)}>${dt('hide')}</button>`}</div>
      <div class="cells" data-grid style="grid-template-columns:repeat(${cols},minmax(0,1fr));grid-auto-rows:${OVER_ROW}px">${loose.slice((page - 1) * per, page * per).map((m, i) => this.looseLeaf(m, true, !i))}</div></section>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'mc-whole': McWhole;
  }
}
