/**
 * DIAGRAM-ALL-2810 (MOCKUP, behind the development flag): the electrical diagram with every meter on the screen at once. A meter that feeds others spans all it
 * feeds, its line hangs under it, and every line that leaves it is as thick as its load, as in the diagram of today. Nothing scrolls: the sizes come from the
 * box (forest.ts). The meters nobody placed stand outside the tree in a box of their own. The diagram of today stays, one press away: "one board".
 */
import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-icon';
import '../components/sw-pager';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import { href } from '../electricity/elec-routes';
import { mt } from '../i18n/meter-control';
import type { Control } from '../meter-control/data';
import type { Lines } from '../meter-control/lines';
import '../meter-control/diagram';
import { fixed, isLate, isLive, isOld, num, read, showLoad, type ControlMeter } from '../meter-control/model';
import { BoxController, ago, calc, go, meterHref, readText, sayState, share, whyNot } from '../meter-control/parts';
import { mcCss, seriesCss } from '../meter-control/styles';
import { GAP, LONE, SIDE, forestOf, headHeight, layoutOf, through, type Branch, type Forest, type Layout, type Plan, type Size } from './forest';
import { badUnder, chipCss, leaf, lookIn, sayMeter, saySilent, weight } from './leaf';
import './phone';
import { dt, metersText } from './words';

const WIDE: readonly Size[] = ([[104, 48], [96, 44], [88, 42], [80, 38], [74, 34]] as const).map(([w, h]) => ({ w, h, head: [58, 50, 62], drop: 12 }));
const MID: readonly Size[] = ([[88, 40], [80, 38], [74, 36], [68, 33], [66, 30], [62, 30]] as const).map(([w, h]) => ({ w, h, head: [46, 44, 56], drop: 9 }));
/** The head of the box of the meters nobody placed. */
const LOOSE_HEAD = 86;

@customElement('md-diagram')
export class MdDiagram extends LitElement {
  @property({ attribute: false }) data: Control | null = null;
  @property({ attribute: false }) lines: Lines | null = null;
  @property({ type: Boolean }) canManage = false;
  @property({ attribute: false }) params: URLSearchParams = new URLSearchParams();
  @property({ reflect: true }) layout: 'wide' | 'mid' | 'phone' = 'wide';
  /** The list of the meters nobody placed, opened over the tree (where its box is one line). */
  @state() private listed = false;
  private readonly box = new BoxController(this, '.stage');

  static styles = [
    seriesCss,
    mcCss,
    chipCss,
    css`
      :host {
        --mc-line: color-mix(in oklab, var(--mc-1) 78%, var(--sw-surface-3));
        display: flex;
        flex-direction: column;
        gap: var(--sw-s-3);
        min-block-size: 0;
        block-size: 100%;
      }
      .top {
        flex: none;
        display: flex;
        align-items: center;
        gap: var(--sw-s-3);
        min-inline-size: 0;
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .top sw-segmented {
        flex: none;
      }
      .count b {
        color: var(--sw-text);
        font-weight: var(--sw-fw-semibold);
      }
      .push {
        margin-inline-start: auto;
      }
      .src {
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        min-inline-size: 0;
      }
      mc-diagram,
      md-phone {
        flex: 1 1 0;
        min-block-size: 0;
      }
      .stage {
        position: relative;
        flex: 1 1 0;
        min-block-size: 0;
        overflow: hidden;
      }
      .forest {
        display: flex;
        align-items: flex-start;
        block-size: 100%;
      }
      .block {
        min-inline-size: 0;
        display: flex;
        flex-direction: column;
      }
      .kids {
        display: flex;
        align-items: flex-start;
      }
      /* a meter that feeds others: its lower edge is the line everything under it hangs from */
      .hd {
        position: relative;
        box-sizing: border-box;
        display: grid;
        align-content: center;
        grid-template-columns: minmax(0, 1fr);
        gap: 0.05rem;
        min-inline-size: 0;
        padding: 0 0.6rem 0.25rem;
        border: thin solid var(--sw-border-strong);
        border-block-end: 0;
        border-radius: var(--sw-r-sm) var(--sw-r-sm) 0.15rem 0.15rem;
        background: var(--sw-surface);
        line-height: 1.25;
      }
      .hd::after {
        content: '';
        position: absolute;
        inset-inline: -0.06rem;
        inset-block-end: 0;
        block-size: 0.3rem;
        border-radius: var(--sw-r-pill);
        background: var(--mc-line);
      }
      .hd[data-s='alert'] {
        border-color: var(--sw-warning);
      }
      .hd[data-s='silent'] {
        border-color: var(--sw-warning);
        background: var(--sw-warning-soft);
      }
      .hd .ln {
        display: flex;
        align-items: baseline;
        gap: var(--sw-s-2);
        min-inline-size: 0;
        white-space: nowrap;
      }
      .hd .ln > * {
        flex: none;
      }
      .hd .ln > .cut {
        flex: 0 1000 auto; /* the name is the last to be cut */
      }
      .hd .ln > .nm {
        flex-shrink: 1;
      }
      .hd .ln.sub {
        font-size: var(--sw-fs-xs);
        color: var(--sw-text-2);
        gap: var(--sw-s-2);
        overflow: hidden;
      }
      .hd sw-icon {
        align-self: center;
      }
      .nm {
        color: var(--sw-text);
        font-size: var(--sw-fs-md);
        font-weight: var(--sw-fw-semibold);
        text-decoration: none;
      }
      /* the whole head is the way to the page of the meter */
      .nm::before {
        content: '';
        position: absolute;
        inset: 0;
        border-radius: inherit;
      }
      .nm:focus-visible {
        outline: none;
      }
      .nm:focus-visible::before {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        outline-offset: 0.08rem;
      }
      .hd b {
        font-size: var(--sw-fs-lg);
        font-weight: var(--sw-fw-semibold);
        color: var(--sw-text);
      }
      :host([layout='mid']) .hd b {
        font-size: var(--sw-fs-md);
      }
      .hd[data-rich] b {
        font-size: var(--sw-fs-3xl);
        line-height: 1.1;
        letter-spacing: -0.02em;
      }
      .hd:is([data-rich], [data-root]):is([data-s='ok'], [data-s='late'], [data-s='old']) {
        border-color: var(--mc-1);
      }
      .hd[data-rich] .ln {
        align-items: center;
        gap: var(--sw-s-4);
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      :host([layout='mid']) .hd[data-rich] b {
        font-size: var(--sw-fs-2xl);
      }
      :host([layout='mid']) .hd {
        padding-inline: var(--sw-s-2);
      }
      .off {
        color: var(--sw-warning-text);
        font-weight: var(--sw-fw-semibold);
      }
      .solo {
        position: relative;
        z-index: 1;
        align-self: center;
        margin: -0.3rem auto -0.3rem 0;
        margin-inline: auto -0.4rem;
        display: grid;
        place-items: center;
        inline-size: 1.75rem;
        block-size: 1.75rem;
        padding: 0;
        border: 0;
        border-radius: var(--sw-r-sm);
        background: transparent;
        color: var(--sw-text-3);
        cursor: pointer;
      }
      .solo[data-tight] {
        inline-size: 1.5rem;
        margin-inline: auto -0.45rem;
      }
      .ln:has(> .solo[data-tight]) {
        gap: 0.15rem;
      }
      .solo:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
      }
      @media (hover: hover) and (pointer: fine) {
        .solo:hover {
          background: var(--sw-surface-3);
          color: var(--sw-accent-text);
        }
        .hd:hover {
          background: var(--sw-surface-2);
        }
        .hd[data-s='silent']:hover {
          background: color-mix(in oklab, var(--sw-warning-soft) 80%, var(--sw-surface-3));
        }
      }
      /* pointing at a meter marks the way up to the top */
      .block:has(:is(.lf, .nm, .solo):is(:hover, :focus-visible)) > .hd {
        border-color: var(--sw-accent);
        box-shadow: 0 0 0 0.06rem var(--sw-accent);
      }
      .wire {
        flex: none;
        align-self: center;
        inline-size: var(--w);
        background: var(--mc-line);
      }
      .ticks {
        display: grid;
      }
      .ticks i {
        justify-self: center;
        inline-size: 0.12rem;
        background: var(--mc-line);
      }
      .cells {
        display: grid;
        gap: ${GAP}px;
      }
      /* ---- the meters nobody placed */
      .box {
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        gap: var(--sw-s-2);
        min-inline-size: 0;
        padding: var(--sw-s-2);
        border: 0.09rem dashed var(--sw-border-strong);
        border-radius: var(--sw-r-md, 0.75rem);
        background: color-mix(in oklab, var(--sw-surface) 45%, transparent);
      }
      .box h2 {
        display: flex;
        align-items: baseline;
        gap: var(--sw-s-2);
        margin: 0;
        font-size: var(--sw-fs-md);
        font-weight: var(--sw-fw-semibold);
        white-space: nowrap;
      }
      .box h2 .n {
        font-size: var(--sw-fs-xl);
      }
      .box .act {
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
      }
      .btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: var(--sw-s-1);
        box-sizing: border-box;
        min-block-size: var(--sw-ctl-h-md);
        padding: 0 var(--sw-s-3);
        border: thin solid var(--sw-border);
        border-radius: var(--sw-r-sm);
        background: var(--sw-surface);
        color: var(--sw-accent-text);
        font: inherit;
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-semibold);
        text-decoration: none;
        white-space: nowrap;
        cursor: pointer;
      }
      .btn.main {
        background: var(--sw-accent);
        border-color: transparent;
        color: var(--sw-accent-ink, var(--sw-on-accent, #fff));
      }
      .btn:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        outline-offset: 0.12rem;
      }
      .side {
        position: absolute;
        inset-block: 0;
        inset-inline-end: 0;
      }
      .strip {
        position: absolute;
        inset-inline: 0;
        inset-block-end: 0;
        flex-direction: row;
        align-items: center;
        gap: var(--sw-s-3);
      }
      .strip h2 {
        flex: none;
      }
      .strip .names {
        flex: 1 1 0;
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .over {
        position: absolute;
        inset-inline: 0;
        z-index: 2;
        background: var(--sw-surface);
        border-style: solid;
        border-width: thin;
        box-shadow: var(--sw-shadow-3, var(--sw-shadow-2));
      }
      .over .act {
        justify-content: space-between;
      }
    `,
  ];

  private get whole(): boolean {
    return this.params.get('tree') !== 'one' && !this.params.get('board');
  }

  render() {
    const { data } = this;
    if (!data) return nothing;
    const f = forestOf(data.meters);
    const phone = this.layout === 'phone';
    if (!f.roots.length && !f.loose.length) return html`<mc-diagram layout=${this.layout} .data=${data} .lines=${this.lines} .params=${this.params} ?canManage=${this.canManage}></mc-diagram>`;
    const form = html`<sw-segmented data-form size="sm" ?block=${phone} label=${dt('form')} .value=${this.whole ? 'whole' : 'one'} .options=${[{ value: 'whole', label: dt('whole') }, { value: 'one', label: dt('one') }]}
      @change=${(e: CustomEvent<SegmentedChange>) => go(this, { tree: e.detail.value === 'one' ? 'one' : null, board: null, direct: null, page: null })}></sw-segmented>`;
    if (!this.whole) return html`<div class="top">${form}</div><mc-diagram layout=${this.layout} .data=${data} .lines=${this.lines} .params=${this.params} ?canManage=${this.canManage}></mc-diagram>`;
    if (phone) return html`<div class="top">${form}${this.canManage ? html`<a class="linkbtn push" href=${href.settings('meter-tree')}>${mt('changeTree')}</a>` : nothing}</div><md-phone .data=${data} .forest=${f} .params=${this.params} ?canManage=${this.canManage}></md-phone>`;
    const drawn = this.measure(f);
    const pages = drawn ? (drawn.lay?.pages.length ?? Math.ceil(f.loose.length / (drawn.cols * drawn.rows))) : 1;
    const page = Math.min(pages, Math.max(1, Number(this.params.get('page')) || 1));
    const inTree = data.meters.length - f.loose.length;
    return html`<div class="top">${form}
        <span class="count cut" data-count><b class="num">${data.meters.length}</b> ${metersText(data.meters.length).replace(/^[\d,]+\s/, '')}${f.loose.length ? html`: <b class="num">${inTree}</b> ${dt('inTree')}, <b class="num">${f.loose.length}</b> ${dt('looseN')}` : nothing}</span>
        ${pages > 1 ? html`<span class="push cut" data-page-of style="color:var(--sw-text)">${this.names(drawn?.lay?.pages[page - 1] ?? [])}</span><sw-pager .page=${page} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => go(this, { page: String(e.detail.page) })}></sw-pager>` : nothing}
        <span class="src ${pages > 1 ? '' : 'push'}">${pages > 1 && this.layout === 'mid' ? nothing : html`<sw-icon name="info" size="14"></sw-icon><span class="cut">${mt('treeFrom')}</span>`}${this.canManage ? html`<a class="linkbtn" href=${href.settings('meter-tree')}>${mt('changeTree')}</a>` : nothing}</span></div>
      <div class="stage" data-md-stage>${drawn ? this.stage(f, drawn, page) : nothing}</div>`;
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

  /** The largest meters with which the tree and the box beside it fit; with none of them the tree goes in pages. */
  private measure(f: Forest): { lay: Layout | null; side: number; cols: number; rows: number } | null {
    const { w, h } = this.box;
    if (!w || !h) return null;
    const wide = this.layout === 'wide';
    const n = f.loose.length;
    const strip = n && !wide ? 52 : 0;
    const sizes = wide ? WIDE : MID;
    const at = (s: Size, most = 99): { side: number; cols: number; rows: number } => {
      const rows = Math.max(1, Math.floor((h - LOOSE_HEAD - 16 + GAP) / (s.h + GAP)));
      const cols = Math.min(most, Math.max(2, Math.ceil(n / rows)));
      return { side: n && wide ? cols * s.w + (cols - 1) * GAP + 20 : 0, cols, rows };
    };
    if (!f.roots.length) {
      const s = sizes[wide ? 1 : 2] as Size;
      return { lay: null, side: 0, cols: Math.max(1, Math.floor((w - 20 + GAP) / (s.w + GAP))), rows: Math.max(1, Math.floor((h - 72 + GAP) / (s.h + GAP))) };
    }
    const room = (side: number): number => w - (side ? side + 24 : 0);
    const rowsAt = (l: Layout): number => Math.max(1, Math.floor((h - LOOSE_HEAD - 16 + GAP) / (l.h + GAP)));
    for (const s of sizes) {
      const box = at(s);
      const lay = layoutOf(f, room(box.side), h - strip, [s]);
      if (lay?.pages.length === 1) return { lay, ...box, rows: rowsAt(lay) };
    }
    const box = at(sizes[2] as Size, 2);
    const lay = layoutOf(f, room(box.side), h - strip, sizes);
    return { lay, ...box, rows: lay ? rowsAt(lay) : box.rows };
  }

  private stage(f: Forest, { lay, side, cols, rows }: { lay: Layout | null; side: number; cols: number; rows: number }, page: number): TemplateResult {
    const { w, h } = this.box;
    if (!lay) return this.none(f, cols, rows, page);
    const wide = this.layout === 'wide';
    const strip = f.loose.length && !wide ? 52 : 0;
    const W = w - (side ? side + 24 : 0);
    const top = Math.max(0.001, ...f.roots.map((r) => Math.abs(through(r).value ?? 0)));
    const plans = lay.pages[page - 1] ?? [];
    const all = plans.reduce((a, p) => a + p.wide, 0);
    const room = W - SIDE * Math.max(0, plans.length - 1);
    const rich = plans.every((p) => !p.b || (room * p.wide) / all >= 560); // beside each other the main meters are drawn alike
    return html`<div class="forest" role="group" aria-label=${dt('tree')} style="inline-size:${W}px;block-size:${h - strip}px;gap:${SIDE}px">${plans.map((p) => (p.b ? this.block(p, p.b, 0, (room * p.wide) / all, top, lay, null, rich) : html`<div style="inline-size:${(room * p.wide) / all}px">${this.cells(p, lay, false, false)}</div>`))}</div>
      ${!f.loose.length ? nothing : side ? this.side(f, side, cols, rows, lay.h) : this.strip(f)}`;
  }

  /** A meter that feeds others, with everything under it. */
  private block(p: Plan, b: Branch, depth: number, px: number, top: number, lay: Layout, up: ControlMeter | null, rich = false): TemplateResult {
    const { size } = lay;
    const each = p.subs.length + (p.cols && p.subs.length ? 1 : 0);
    const room = px - SIDE * Math.max(0, each - 1);
    const part = (n: number): number => (room * n) / p.wide;
    const drop = size.drop;
    return html`<div class="block" style="inline-size:${px}px" data-board=${b.m.id}>${this.head(b, depth, px, headHeight(size, depth, lay.low), up, p.again, rich)}
      ${!p.subs.length ? this.cells(p, lay, true, px >= p.cols * 84)
        : html`<div class="kids" style="gap:${SIDE}px">${p.subs.map((s) => html`<div style="inline-size:${part(s.wide)}px;display:flex;flex-direction:column"><i class="wire" style="--w:${weight(through(s.b as Branch).value, top)};block-size:${drop}px"></i>${this.block(s, s.b as Branch, depth + 1, part(s.wide), top, lay, b.m)}</div>`)}
          ${p.cols ? html`<div style="inline-size:${part(p.cols * LONE)}px" title=${dt('direct')}>${this.cells(p, lay, true, part(p.cols * LONE) >= p.cols * 84)}</div>` : nothing}</div>`}</div>`;
  }

  private cells(p: Plan, { h, size }: Layout, hangs: boolean, unit: boolean): TemplateResult {
    const { data } = this;
    const cols = `grid-template-columns:repeat(${p.cols},minmax(0,1fr))`;
    return html`${hangs ? html`<div class="ticks" style="${cols};gap:${GAP}px;block-size:${size.drop}px" aria-hidden="true">${Array.from({ length: Math.min(p.cols, p.leaves.length) }, () => html`<i></i>`)}</div>` : nothing}
      <div class="cells" style="${cols};grid-auto-rows:${h}px">${p.leaves.map((m) => leaf(m, lookIn(data as Control, m), sayMeter(data as Control, m), unit))}</div>`;
  }

  /** What a meter that feeds others says: its name; its load, and how much of the one above it that is; what is under it. One that does not report says so in
   * the second line, and in the third that the meters under it are measured, with their sum. */
  private head(b: Branch, depth: number, px: number, h: number, up: ControlMeter | null, again: boolean, rich: boolean): TemplateResult {
    const data = this.data as Control;
    const { m } = b;
    const t = through(b);
    const silent = m.status === 'stale';
    const bad = badUnder(data, b);
    const look = lookIn(data, m);
    const g = m.gap;
    const far = !!g && g.pct !== null && Math.abs(g.pct) > (data.limits.gap_pct ?? Infinity);
    const quiet = saySilent(b);
    const of = up && num(up, 'power') !== null && t.value !== null ? share(t.value, num(up, 'power')) : null;
    const checks = !bad ? nothing : px >= 150 ? html`<span class="bad">${mt('badUnder', { n: bad })}</span>` : html`<span class="bad" title=${mt('badUnder', { n: bad })}><sw-icon name="warning" size="12"></sw-icon> <span class="num">${bad}</span></span>`;
    const gap = g ? html`<span class=${far ? 'bad' : ''} title=${mt('gapWhat')}>${mt('gap')} <span class="num">${showLoad(g.gap)}</span> kW${g.pct === null ? '' : html` (<span class="num">${fixed(g.pct, 1)}%</span>)`}</span>` : nothing;
    const say = (silent ? [`${m.name}: ${quiet.since}`, quiet.under, t.value === null ? '' : `${showLoad(t.value)} kW (${mt('calc')})`]
      : [`${m.name}: ${t.value === null ? '–' : `${showLoad(t.value)} kW`}`, of && dt('ofUp', { p: of, up: up?.name ?? '' }), metersText(b.under.length), bad ? mt('badUnder', { n: bad }) : '', g ? `${mt('gap')} ${showLoad(g.gap)} kW` : '', sayState(m, data.alerts.get(m.id) ?? []), readText(m, m.powerReadAt)]).filter(Boolean).join(', ');
    const tight = px < 150; // the name of the board comes before the mark; the words under it say the same
    const off = silent && !tight ? html`<sw-icon name="offline" size="15" class="off"></sw-icon>` : nothing;
    const name = html`<a class="nm cut" dir="auto" href=${meterHref(m.id)}>${m.name || '–'}${again ? html` <small class="mut">${dt('again')}</small>` : nothing}</a>`;
    const value = t.value === null ? html`<b class="mut" title=${isLive(m) ? whyNot(read(m, 'power'), 'power') : mt('noLive')}>–</b>`
      : html`<b class="num" style=${!t.worked && (isOld(m) || isLate(m)) ? 'color:var(--sw-text-3)' : nothing}>${showLoad(t.value)}<span class="u">kW</span></b>`;
    const solo = html`<button class="solo" ?data-tight=${tight} type="button" title=${dt('onlyThis')} aria-label="${dt('onlyThis')}: ${m.name}" @click=${() => go(this, { board: m.id, tree: 'one', direct: null, page: null }, true)}><sw-icon name="expand" size="15"></sw-icon></button>`;
    if (rich) {
      return html`<div class="hd" data-rich data-s=${look} style="block-size:${h}px" title=${say}><div class="ln">${off}${name}${value}${silent ? html`${t.value === null ? nothing : calc()}<span class="off">${quiet.since}</span><span class="cut">${quiet.under}</span>`
        : html`<span>${mt('readAgo', { t: ago(m.powerReadAt) })}</span><span>${dt('underN', { m: metersText(b.under.length) })}</span>${gap}${g ? calc() : nothing}`}${checks}${solo}</div></div>`;
    }
    const three = h > 52;
    const wide = px >= 300;
    const under = wide ? quiet.under : px >= 160 && px < 200 ? quiet.tiny : quiet.short;
    const sum = silent && t.value !== null && px >= 160 ? html`<span><span class="num">${showLoad(t.value)}</span> kW</span>${wide ? calc() : nothing}` : nothing;
    const second = silent ? html`<span class="off">${px >= 200 ? quiet.since : px >= 118 ? quiet.sinceShort : dt('silent')}</span>${three ? nothing : html`<span class="cut">${under}</span>${sum}`}`
      : html`${value}${of && px >= 120 ? html`<span class="num">${of}</span>` : nothing}${three ? nothing : wide ? html`<span>${metersText(b.under.length)}</span>${checks}${px >= 460 ? gap : nothing}` : bad ? html`<sw-icon name="warning" size="13" class="bad"></sw-icon>` : nothing}`;
    const third = silent ? html`<span class="cut">${under}</span>${sum}` : html`<span>${metersText(b.under.length)}</span>${checks}${wide ? gap : nothing}`;
    return html`<div class="hd" ?data-root=${!depth} data-s=${look} style="block-size:${h}px" title=${say}><div class="ln">${off}${name}${px >= 126 ? solo : nothing}</div><div class="ln sub">${second}</div>${three ? html`<div class="ln sub">${third}</div>` : nothing}</div>`;
  }

  /** Nobody said yet what feeds what: the meters are here all the same, under what to do about it. */
  private none({ loose }: Forest, cols: number, rows: number, page: number): TemplateResult {
    const per = cols * rows;
    return html`<section class="box" data-loose data-no-tree style="block-size:100%" aria-label=${dt('loose')}>
      <div class="act" style="min-block-size:2.75rem"><h2><span class="num n">${loose.length}</span>${dt('loose')}</h2><span class="cut" style="flex:1;font-size:var(--sw-fs-sm);color:var(--sw-text-2)">${mt('noTree')}. ${mt(this.canManage ? 'noTreeHint' : 'noTreeAsk')}</span>${
        this.canManage ? html`<a class="btn main" href=${href.settings('meter-tree')} data-place>${mt('setTree')}</a>` : nothing}</div>
      <div class="cells" style="grid-template-columns:repeat(${cols},minmax(0,1fr));grid-auto-rows:${Math.min(48, Math.floor((this.box.h - 72 + GAP) / rows) - GAP)}px">${loose.slice((page - 1) * per, page * per).map((m) => this.looseLeaf(m, this.box.w / cols >= 90))}</div></section>`;
  }

  /** The box of the meters nobody placed, beside the tree: how many, who they are, and - for whoever may - the way to place them. */
  private side(f: Forest, w: number, cols: number, rows: number, h: number): TemplateResult {
    const { loose } = f;
    const room = cols * rows;
    const cut = loose.length > room;
    const here = cut ? loose.slice(0, room - 1) : loose;
    return html`<section class="box side" data-loose style="inline-size:${w}px" aria-label=${dt('loose')}>
        <h2 title=${dt('looseWhy')}><span class="num n">${loose.length}</span><span class="cut">${dt('loose')}</span></h2>
        <div class="act">${this.canManage ? html`<a class="btn main" href=${href.settings('meter-tree')} data-place>${dt('place')}</a>` : html`<span class="cut" style="font-size:var(--sw-fs-xs);color:var(--sw-text-2)" title=${mt('noTreeAsk')}>${mt('noTreeAsk')}</span>`}</div>
        <div class="cells" style="grid-template-columns:repeat(${cols},minmax(0,1fr));grid-auto-rows:${h}px">${here.map((m) => this.looseLeaf(m, w / cols >= 90))}${cut ? html`<button class="btn" type="button" data-more @click=${() => (this.listed = true)}>${dt('more', { n: loose.length - here.length })}</button>` : nothing}</div></section>
      ${this.listed && cut ? this.over(f, 0) : nothing}`;
  }
  private looseLeaf(m: ControlMeter, unit: boolean): TemplateResult {
    const data = this.data as Control;
    return leaf(m, lookIn(data, m), `${sayMeter(data, m)}. ${dt('loose')}`, unit, true);
  }

  /** The same box where there is no room beside the tree: one line under it, and its list opens over the tree. */
  private strip(f: Forest): TemplateResult {
    const { loose } = f;
    return html`<section class="box strip" data-loose style="block-size:44px" aria-label=${dt('loose')}><h2 title=${dt('looseWhy')}><span class="num n">${loose.length}</span>${dt('loose')}</h2>
        <span class="names cut">${loose.map((m) => m.name).join(', ')}</span>
        <button class="btn" type="button" data-list aria-expanded=${this.listed} @click=${() => (this.listed = !this.listed)}><sw-icon name=${this.listed ? 'chevronDown' : 'chevronUp'} size="14"></sw-icon>${dt(this.listed ? 'hide' : 'list')}</button>
        ${this.canManage ? html`<a class="btn main" href=${href.settings('meter-tree')} data-place>${dt('place')}</a>` : nothing}</section>${this.listed ? this.over(f, 52) : nothing}`;
  }
  private over({ loose }: Forest, bottom: number): TemplateResult {
    const cols = Math.max(2, Math.floor((this.box.w - 20) / 96));
    const rows = Math.max(1, Math.floor((this.box.h - bottom - 60) / 46));
    const pages = Math.ceil(loose.length / (cols * rows));
    return html`<section class="box over" style="inset-block-end:${bottom}px" @keydown=${(e: KeyboardEvent) => e.key === 'Escape' && (this.listed = false)}>
      <div class="act"><span style="font-size:var(--sw-fs-sm);color:var(--sw-text-2)">${dt('looseWhy')}</span>${bottom ? nothing : html`<button class="btn" type="button" @click=${() => (this.listed = false)}>${dt('hide')}</button>`}</div>
      <div class="cells" style="grid-template-columns:repeat(${cols},minmax(0,1fr));grid-auto-rows:42px">${loose.slice(0, pages > 1 ? cols * rows : undefined).map((m) => this.looseLeaf(m, true))}</div></section>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'md-diagram': MdDiagram;
  }
}
