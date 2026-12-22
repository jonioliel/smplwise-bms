import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-icon';
import '../components/sw-pager';
import { mt } from '../i18n/meter-control';
import { historyOf, typeName } from './fixtures';
import { STATUS_LABEL } from '../electricity/meter-card';
import { LIMITS, PHASES, childrenOf, fixed, gapOf, isLate, isOld, lookOf, num, read, showLoad, shown, type ControlMeter, type Gap, type Look, type MeterAlert } from './model';
import { BoxController, ago, alertsText, calc, go, meterHref, partSilent, readText, rem, sayState, share, spark, val, whyNot } from './parts';
import { mcCss, seriesCss } from './styles';

/**
 * METER-CONTROL-2780 (MOCKUP): the single-line diagram. The main meter feeds the bus; every board hangs from it by a line as thick as its load,
 * and the difference between the main meter and the boards hangs beside them, dashed and marked as computed. The chosen board opens under the
 * bus with its own meters and its own difference. Nothing moves by itself: a line's weight says it all.
 */
@customElement('mc-diagram')
export class McDiagram extends LitElement {
  @property({ attribute: false }) meters: readonly ControlMeter[] = [];
  @property({ attribute: false }) alerts: ReadonlyMap<string, readonly MeterAlert[]> = new Map();
  @property({ attribute: false }) params: URLSearchParams = new URLSearchParams();
  @property() layout: 'wide' | 'mid' | 'phone' = 'wide';
  @state() private page = 1;
  private readonly box = new BoxController(this, '.kids');

  static styles = [
    seriesCss,
    mcCss,
    css`
      :host {
        --mc-line: color-mix(in oklab, var(--mc-1) 78%, var(--sw-surface-3));
        --mc-dead: var(--sw-border-strong);
        display: flex;
        flex-direction: column;
        min-block-size: 0;
        block-size: 100%;
      }
      .node {
        display: grid;
        justify-items: center;
        gap: 0.05rem;
        box-sizing: border-box;
        inline-size: 100%;
        min-inline-size: 0;
        padding: var(--sw-s-2) var(--sw-s-2);
        border: thin solid var(--sw-border-strong);
        border-radius: var(--sw-r-sm);
        background: var(--sw-surface);
        color: var(--sw-text);
        font: inherit;
        line-height: 1.35;
        text-align: center;
        text-decoration: none;
      }
      button.node,
      a.node {
        cursor: pointer;
      }
      .node:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        outline-offset: 0.12rem;
      }
      .node .nm {
        max-inline-size: 100%;
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .node b {
        font-size: var(--sw-fs-xl);
        font-weight: var(--sw-fw-semibold);
      }
      .node small {
        max-inline-size: 100%;
        font-size: var(--sw-fs-xs);
        color: var(--sw-text-3);
      }
      .node[data-s='alert'] {
        border-color: var(--sw-warning);
      }
      .node[data-s='silent'] {
        border-color: var(--sw-warning);
        background: var(--sw-warning-soft);
      }
      .node.gap {
        border-style: dashed;
        background: transparent;
      }
      .node.warn b {
        color: var(--sw-warning-text);
      }
      .node[aria-pressed='true'] {
        border-color: var(--sw-accent);
        box-shadow: 0 0 0 0.1rem var(--sw-accent);
      }
      .main {
        flex: none;
        display: grid;
        justify-items: center;
      }
      .main .node {
        inline-size: auto;
        min-inline-size: 15rem;
        padding-inline: var(--sw-s-5);
        border-color: var(--mc-1);
      }
      .main b {
        font-size: 2.25rem;
        line-height: 1.15;
        letter-spacing: -0.02em;
      }
      .drop {
        justify-self: center;
        inline-size: var(--w, 0.15rem);
        block-size: 1.5rem;
        background: var(--mc-line);
      }
      .bus {
        flex: none;
        block-size: 0.5rem;
        border-radius: var(--sw-r-pill);
        background: var(--mc-line);
      }
      .feeds {
        flex: none;
        display: grid;
        grid-template-columns: repeat(8, minmax(0, 1fr));
        gap: var(--sw-s-3);
        padding-inline: var(--sw-s-2);
      }
      .feed {
        display: grid;
        grid-template-rows: auto minmax(0, 1fr);
        min-inline-size: 0;
        justify-items: center;
      }
      .wire {
        position: relative;
        inline-size: var(--w);
        block-size: 2.25rem;
        background: var(--mc-line);
      }
      .wire.off {
        background: repeating-linear-gradient(to bottom, var(--mc-dead) 0 0.3rem, transparent 0.3rem 0.6rem);
      }
      .wire small {
        position: absolute;
        inset-block-start: 50%;
        inset-inline-start: calc(100% + 0.35rem);
        translate: 0 -50%;
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
        white-space: nowrap;
      }
      /* the line from the chosen board to its own bus */
      .link {
        flex: none;
        display: grid;
        grid-template-columns: repeat(8, minmax(0, 1fr));
        gap: var(--sw-s-3);
        padding-inline: var(--sw-s-2);
      }
      .link i {
        justify-self: center;
        inline-size: var(--w);
        block-size: 1.25rem;
        background: var(--mc-line);
      }
      .panel {
        flex: 1 1 0;
        display: flex;
        flex-direction: column;
        gap: var(--sw-s-2);
        min-block-size: 0;
        padding: var(--sw-s-3) var(--sw-s-4);
        background: var(--sw-surface);
        border: thin solid var(--sw-border);
        border-block-start: 0.5rem solid var(--mc-line);
        border-radius: var(--sw-r-sm) var(--sw-r-sm) var(--sw-r-lg) var(--sw-r-lg);
      }
      .phead {
        flex: none;
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: var(--sw-s-1) var(--sw-s-4);
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .phead h2 {
        margin: 0;
        font-size: var(--sw-fs-lg);
        font-weight: var(--sw-fw-semibold);
        color: var(--sw-text);
      }
      .phead b {
        color: var(--sw-text);
        font-size: var(--sw-fs-md);
      }
      .push {
        margin-inline-start: auto;
      }
      /* where the links between the meters come from */
      .src {
        flex: none;
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        margin: 0;
        padding-block-start: var(--sw-s-2);
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .kids {
        flex: 1 1 0;
        min-block-size: 0;
        overflow: hidden;
      }
      .cells {
        display: grid;
        align-content: start;
        block-size: 100%;
      }
      /* a row of meters: its own line on top, a drop to each */
      .kid {
        display: grid;
        grid-template-rows: 0.9rem minmax(0, 1fr);
        justify-items: center;
        min-inline-size: 0;
        padding: 0 0.25rem 0.45rem;
        border-block-start: 0.12rem solid var(--mc-line);
      }
      .kid .wire {
        block-size: 100%;
      }
      .kid .node {
        align-content: center;
        padding: 0.15rem 0.35rem;
      }
      .kid .node b {
        font-size: var(--sw-fs-md);
      }
      .kid .sp {
        margin-block-start: var(--sw-s-1);
        direction: ltr;
      }
      .amps {
        display: grid;
        grid-template-columns: auto auto;
        justify-content: center;
        gap: 0.1rem var(--sw-s-3);
        margin-block-start: var(--sw-s-2);
        font-size: var(--sw-fs-xs);
        color: var(--sw-text-2);
      }
      .amps .key {
        inline-size: 0.45rem;
        block-size: 0.45rem;
        margin-inline-end: 0.35rem;
      }
      .amps > :nth-child(even) {
        text-align: end;
        color: var(--sw-text);
      }
      .kid .node .nm {
        font-size: var(--sw-fs-xs);
      }
      @media (hover: hover) and (pointer: fine) {
        button.node:hover,
        a.node:hover {
          background: var(--sw-surface-2);
        }
      }
      /* ---- a phone: the same tree on its side */
      .tree {
        flex: 1 1 0;
        display: grid;
        align-content: start;
        min-block-size: 0;
        overflow: hidden;
      }
      .branch {
        display: grid;
        grid-template-columns: 1.5rem minmax(0, 1fr);
        align-items: center;
        block-size: 3.6rem;
        border-inline-start: 0.25rem solid var(--mc-line);
        margin-inline-start: 1.1rem;
      }
      .branch:last-child {
        border-image: linear-gradient(to bottom, var(--mc-line) 0 50%, transparent 50%) 1;
      }
      .branch > i {
        block-size: var(--w);
        background: var(--mc-line);
      }
      .branch > i.off {
        background: repeating-linear-gradient(to right, var(--mc-dead) 0 0.25rem, transparent 0.25rem 0.5rem);
      }
      .branch .node {
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        block-size: 3.1rem;
        padding-inline: var(--sw-s-3);
        text-align: start;
      }
      .branch .nm {
        flex: 1;
        display: grid;
        line-height: 1.25;
        font-size: var(--sw-fs-md);
        color: var(--sw-text);
      }
      .branch b {
        font-size: var(--sw-fs-md);
      }
      :host([layout='phone']) .main .node {
        inline-size: 100%;
      }
      :host([layout='phone']) .main b {
        font-size: 1.75rem;
      }
      :host([layout='phone']) .main {
        justify-items: stretch;
      }
      .foot {
        flex: none;
        display: flex;
        justify-content: space-between;
        align-items: center;
        min-block-size: 2.25rem;
      }
    `,
  ];

  willUpdate(changed: Map<string, unknown>) {
    if (changed.has('params')) this.page = 1;
  }

  private st(m: ControlMeter): Look {
    return lookOf(m, this.alerts.get(m.id) ?? []);
  }
  /** A line's weight (rem): by the square root of its load against the main meter's, so a small one is still a line. */
  private weight(v: number | null, top: number): string {
    return v === null || v <= 0 ? '0.12rem' : `${(0.14 + 0.5 * Math.sqrt(Math.min(1, v / top))).toFixed(2)}rem`;
  }
  private load(m: ControlMeter): TemplateResult {
    const v = shown(m, 'power');
    if (m.status !== 'reporting' || v === null) return html`<b style="font-size:var(--sw-fs-sm);color:${m.status === 'paused' ? 'var(--sw-text-3)' : 'var(--sw-warning-text)'}" title=${whyNot(read(m, 'power'), 'power')}>${m.status === 'reporting' ? mt('noRead') : STATUS_LABEL[m.status]}</b>`;
    return html`<b class="num ${v === 0 ? 'zero' : ''}" style=${isOld(m) ? 'color:var(--sw-text-3);font-weight:400' : nothing} title=${isLate(m) || isOld(m) ? whyNot(read(m, 'power'), 'power') : nothing}>${v === 0 ? '0' : showLoad(v)}<span class="u">kW</span></b>`;
  }
  private gapNode(g: Gap, small = false): TemplateResult {
    return html`<div class="node gap ${Math.abs(g.pct) > LIMITS.gapPct ? 'warn' : ''}" title=${mt('gapWhat')}><span class="nm cut">${mt('gap')}</span><b class="num">${showLoad(g.gap)}<span class="u">kW</span></b>${small ? nothing : html`<small>${fixed(g.pct, 1)}%</small>`}${calc()}</div>`;
  }

  render() {
    const main = this.meters.find((m) => m.role === 'main');
    if (!main) return nothing;
    const boards = childrenOf(main, this.meters);
    const asked = this.params.get('board');
    const board = boards.find((b) => b.id === asked);
    const top = num(main, 'power') ?? 1;
    if (this.layout === 'phone') return this.phone(board ?? main, board ? childrenOf(board, this.meters) : boards, top, !!board);
    const g = gapOf(main, this.meters);
    const open = board ?? boards[0];
    const at = boards.indexOf(open as ControlMeter);
    return html`<div class="main"><a class="node" href=${meterHref(main.id)} data-s=${this.st(main)}><span class="nm">${main.name}</span>${this.load(main)}<small>${mt('readAgo', { t: ago(main.powerReadAt) })}</small></a><span class="drop" style="--w:${this.weight(top, top)}"></span></div>
      <div class="bus"></div>
      <div class="feeds">${boards.map((b) => {
        const v = num(b, 'power');
        const n = childrenOf(b, this.meters);
        const bad = n.filter((k) => ['alert', 'silent'].includes(this.st(k))).length;
        return html`<div class="feed"><span class="wire ${v ? '' : 'off'}" style="--w:${this.weight(v, top)}"><small class="num">${share(v, top)}</small></span>
          <button class="node" type="button" aria-pressed=${b === open} data-s=${this.st(b)} @click=${() => go(this, { board: b.id })}><span class="nm cut">${b.name}</span>${this.load(b)}<small class="cut">${bad ? html`<span class="bad">${mt('badUnder', { n: bad })}</span>` : mt('metersN', { n: n.length })}</small></button></div>`;
      })}${g ? html`<div class="feed"><span class="wire off" style="--w:0.12rem"></span>${this.gapNode(g)}</div>` : nothing}</div>
      <div class="link">${open ? html`<i style="grid-column:${at + 1};--w:${this.weight(num(open, 'power'), top)}"></i>` : nothing}</div>
      ${open ? this.panel(open) : nothing}${this.source()}`;
  }

  private source(): TemplateResult {
    return html`<p class="src" data-tree-source><sw-icon name="info" size="14"></sw-icon>${mt('treeFrom')}</p>`;
  }

  private panel(b: ControlMeter): TemplateResult {
    const kids = childrenOf(b, this.meters);
    const g = gapOf(b, this.meters);
    const n = kids.length + (g ? 1 : 0);
    // as many beside each other as fit: a board reads as one line, not as a list
    const least = this.layout === 'mid' ? 104 : 118;
    const rows = Math.max(1, Math.min(Math.ceil(n / Math.max(1, Math.floor(this.box.w / least))), Math.max(1, Math.floor(this.box.h / 74))));
    const fit = Math.max(1, Math.floor(this.box.w / least));
    const grid = { cols: Math.min(fit, Math.ceil(n / rows)), rows, per: Math.min(n, fit * rows) };
    // the more room a meter has, the more it says: its load; its customer and the last day; the current of every phase
    const cellH = Math.min(256, Math.floor(this.box.h / rows));
    const tall = cellH >= 112;
    const full = cellH >= 216;
    const most = Math.max(...kids.map((k) => shown(k, 'power') ?? 0), 0.001);
    const pages = Math.ceil(n / grid.per);
    const from = (Math.min(this.page, pages) - 1) * grid.per;
    const cells = [...kids.map((k) => ({ k, gap: null as Gap | null })), ...(g ? [{ k: null, gap: g }] : [])].slice(from, from + grid.per);
    return html`<div class="panel" data-mc-panel><div class="phead"><h2>${b.name}</h2>
        ${g ? html`<span>${mt('onBoard')} <b class="num">${showLoad(g.own)}</b> kW</span><span>${mt('sumUnder')} <b class="num">${showLoad(g.sum)}</b> kW</span>${g.missing ? html`<span class="bad">${partSilent(g.missing)}</span>` : nothing}` : html`<span class="bad">${sayState(b, this.alerts.get(b.id) ?? [])}</span>`}
        <a class="linkbtn push" href=${meterHref(b.id)}>${mt('toMeter')}<sw-icon name="chevron" size="14"></sw-icon></a>
        ${pages > 1 ? html`<sw-pager .page=${Math.min(this.page, pages)} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => (this.page = e.detail.page)}></sw-pager>` : nothing}</div>
      <div class="kids">${this.box.h ? html`<div class="cells" style="grid-template-columns:repeat(${grid.cols},minmax(0,1fr));grid-auto-rows:${cellH}px">
        ${cells.map(({ k, gap }) => (k ? html`<div class="kid"><span class="wire ${shown(k, 'power') ? '' : 'off'}" style="--w:${this.weight(shown(k, 'power'), most)}"></span>
            <a class="node" href=${meterHref(k.id)} data-s=${this.st(k)} title=${[k.name, k.customer, sayState(k, this.alerts.get(k.id) ?? []), readText(k, k.powerReadAt)].filter(Boolean).join(', ')}><span class="nm cut">${k.name}</span>${this.load(k)}${tall ? html`<small class="cut">${this.st(k) === 'never' ? mt('al_never') : (k.customer ?? '\u00a0')}</small><span class="sp">${spark(historyOf(k, 'power', '', 'day'), 84, full ? 40 : 24)}</span>` : nothing}${full ? html`<span class="amps num">${PHASES.map((p) => html`<span><i class="key t${p}"></i>L${p}</span><span>${val(read(k, 'current', p), 'current', true)}</span>`)}</span>` : nothing}</a></div>`
          : gap ? html`<div class="kid"><span class="wire off" style="--w:0.12rem"></span>${this.gapNode(gap, true)}</div>` : nothing))}</div>` : nothing}</div></div>`;
  }

  private phone(head: ControlMeter, kids: readonly ControlMeter[], top: number, drilled: boolean): TemplateResult {
    const g = gapOf(head, this.meters);
    const most = drilled ? Math.max(...kids.map((k) => shown(k, 'power') ?? 0), 0.001) : top;
    const all = [...kids.map((k) => ({ k: k as ControlMeter | null })), ...(g ? [{ k: null }] : [])];
    const per = Math.max(3, Math.floor((this.box.h || 420) / (3.6 * rem())));
    const pages = Math.ceil(all.length / per);
    const page = Math.min(this.page, pages);
    return html`<div class="main"><a class="node" href=${meterHref(head.id)} data-s=${this.st(head)}><span class="nm">${head.name}</span>${this.load(head)}<small>${mt('readAgo', { t: ago(head.powerReadAt) })}</small></a></div>
      <div class="kids tree">${all.slice((page - 1) * per, page * per).map(({ k }) => {
        if (!k) return g ? html`<div class="branch"><i class="off" style="--w:0.12rem"></i><div class="node gap ${Math.abs(g.pct) > LIMITS.gapPct ? 'warn' : ''}"><span class="nm">${mt('gap')}</span>${calc()}<b class="num">${showLoad(g.gap)}<span class="u">kW</span></b></div></div>` : nothing;
        const s = this.st(k);
        const v = shown(k, 'power');
        const under = drilled ? (s === 'never' ? mt('al_never') : (k.customer ?? typeName(k.type))) : `${share(v, top)}, ${mt('metersN', { n: childrenOf(k, this.meters).length })}`;
        const body = html`<span class="nm"><span class="cut">${k.name}</span><small class="cut">${under}</small></span>${s === 'alert' ? html`<sw-icon name="warning" size="15" style="color:var(--sw-warning-text)" title=${alertsText(this.alerts.get(k.id) ?? [])}></sw-icon>` : nothing}${this.load(k)}`;
        return html`<div class="branch"><i class=${shown(k, 'power') ? '' : 'off'} style="--w:${this.weight(shown(k, 'power'), most)}"></i>${drilled ? html`<a class="node" href=${meterHref(k.id)} data-s=${s}>${body}</a>` : html`<button class="node" type="button" data-s=${s} @click=${() => go(this, { board: k.id }, true)}>${body}</button>`}</div>`;
      })}</div>
      ${this.source()}
      <div class="foot">${drilled ? html`<button class="linkbtn" type="button" @click=${() => go(this, { board: null }, true)}><sw-icon name="chevronBack" size="14"></sw-icon>${mt('allBoards')}</button>` : html`<span></span>`}
        ${pages > 1 ? html`<sw-pager .page=${page} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => (this.page = e.detail.page)}></sw-pager>` : nothing}</div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'mc-diagram': McDiagram;
  }
}
