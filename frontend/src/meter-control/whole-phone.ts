/**
 * METERS-DIAGRAM-ALL-2830: the whole tree on a phone. It opens with every meter that feeds others already on the screen; a press opens the meters under a board
 * in their place, four beside each other, and nobody leaves the screen. Nothing scrolls: what does not fit beside an open board steps aside (the meters that
 * hang straight from a higher board first, then the boards farthest from it), and one press brings it back.
 */
import { LitElement, html, css, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { focusIfLost } from '../components/focus-return';
import '../components/sw-icon';
import '../components/sw-pager';
import '../components/sw-state-panel';
import { href } from '../electricity/elec-routes';
import { STATUS_LABEL } from '../electricity/meter-card';
import { dt, metersText } from '../i18n/diagram-all';
import { mt } from '../i18n/meter-control';
import type { Control } from './data';
import { num, showLoad, shown, type ControlMeter } from './model';
import { BoxController, calc, go, meterHref, share } from './parts';
import { mcCss, seriesCss } from './styles';
import { GAP, LOW, takes, through, type Branch, type Forest } from './whole-forest';
import { badUnder, leaf, leafCss, lookIn, sayMeter, sayLoad, saySilent, weight } from './whole-leaf';

const LOOSE = '_loose';
const STEP = 14;
const FOOT = 50;
type Row = { id: string; depth: number; rails: boolean[]; last: boolean } & ({ kind: 'board'; b: Branch; up: ControlMeter | null; leaves: ControlMeter[] } | { kind: 'direct'; leaves: ControlMeter[] } | { kind: 'leaf'; m: ControlMeter } | { kind: 'loose'; leaves: ControlMeter[] } | { kind: 'hidden'; n: number });

/** The rows of the tree, down the page. `apart`: the meters that hang from a board beside other boards stand one by one, else as one row. */
function rowsOf(f: Forest, apart: boolean): Row[] {
  const out: Row[] = [];
  const walk = (b: Branch, up: ControlMeter | null, depth: number, rails: boolean[], last: boolean): void => {
    const mixed = b.subs.length > 0 && b.leaves.length > 0;
    out.push({ kind: 'board', id: b.m.id, b, up, depth, rails, last, leaves: mixed || !b.leaves.length ? [] : b.leaves });
    const below = depth ? [...rails, !last] : rails;
    const lone = apart || b.leaves.length === 1;
    b.subs.forEach((s, i) => walk(s, b.m, depth + 1, below, !mixed && i === b.subs.length - 1));
    if (!mixed) return;
    if (lone) b.leaves.forEach((m, i) => out.push({ kind: 'leaf', id: m.id, m, depth: depth + 1, rails: below, last: i === b.leaves.length - 1 }));
    else out.push({ kind: 'direct', id: `${b.m.id}+`, depth: depth + 1, rails: below, last: true, leaves: b.leaves });
  };
  f.roots.forEach((r) => walk(r, null, 0, [], true));
  f.tops.forEach((m) => out.push({ kind: 'leaf', id: m.id, m, depth: 0, rails: [], last: true }));
  if (f.loose.length) out.push({ kind: 'loose', id: LOOSE, depth: 0, rails: [], last: true, leaves: f.loose });
  return out;
}

@customElement('mc-whole-phone')
export class McWholePhone extends LitElement {
  @property({ attribute: false }) data: Control | null = null;
  @property({ attribute: false }) forest: Forest | null = null;
  @property({ attribute: false }) params: URLSearchParams = new URLSearchParams();
  @property({ type: Boolean }) canManage = false;
  /** The page of the open list, when even alone it is longer than the screen. */
  @state() private leafPage = 1;
  private readonly box = new BoxController(this, '.rows');

  static styles = [
    seriesCss,
    mcCss,
    leafCss,
    css`
      :host {
        --mc-line: color-mix(in oklab, var(--mc-1) 78%, var(--sw-surface-3));
        display: flex;
        flex-direction: column;
      }
      .rows {
        flex: 1 1 0;
        min-block-size: 0;
        overflow: hidden;
      }
      .r {
        position: relative;
        box-sizing: border-box;
        padding-block: 0.125rem;
        padding-inline-start: calc(var(--d) * ${STEP}px);
      }
      .r > i {
        position: absolute;
        background: var(--mc-line);
      }
      .r > i.v {
        inset-block-start: 0;
        inline-size: 0.16rem;
        block-size: 100%;
      }
      .r > i.v.end {
        block-size: 50%;
      }
      .r > i.h {
        inset-block-start: 50%;
        translate: 0 -50%;
        inline-size: ${STEP - 5}px;
        block-size: min(var(--w), 0.5rem);
      }
      .n {
        box-sizing: border-box;
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        inline-size: 100%;
        block-size: 100%;
        min-inline-size: 0;
        padding: 0 var(--sw-s-3);
        border: thin solid var(--sw-border-strong);
        border-radius: var(--sw-r-sm);
        background: var(--sw-surface);
        color: var(--sw-text);
        font: inherit;
        text-align: start;
        text-decoration: none;
      }
      button.n {
        cursor: pointer;
      }
      .n:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        outline-offset: -0.1rem;
      }
      .n[data-root] {
        border-color: var(--mc-1);
      }
      .n[data-s='alert'] {
        border-color: var(--sw-warning);
      }
      .n[data-s='silent'] {
        border-color: var(--sw-warning);
        background: var(--sw-warning-soft);
      }
      .n[aria-expanded='true'] {
        border-color: var(--sw-accent);
        box-shadow: 0 0 0 0.06rem var(--sw-accent);
      }
      .n.quiet {
        border-style: dashed;
        background: transparent;
      }
      .n.quiet[aria-expanded='true'] {
        border-style: solid;
      }
      .t {
        flex: 1;
        display: grid;
        min-inline-size: 0;
        line-height: 1.2;
        font-size: var(--sw-fs-md);
      }
      .t small {
        font-size: var(--sw-fs-xs);
        color: var(--sw-text-2);
      }
      .n[data-s='silent'] small {
        color: var(--sw-warning-text);
      }
      .n b {
        flex: none;
        font-size: var(--sw-fs-md);
        font-weight: var(--sw-fw-semibold);
      }
      .n > sw-icon {
        color: var(--sw-text-3);
      }
      .n > sw-icon.bad {
        color: var(--sw-warning-text);
      }
      .cells {
        display: grid;
        gap: ${GAP}px;
      }
      .lf.to {
        border-color: transparent;
        background: var(--sw-surface-3);
        color: var(--sw-accent-text);
        font-size: var(--sw-fs-xs);
        font-weight: var(--sw-fw-semibold);
      }
      .lf.to.main {
        background: var(--sw-accent);
        color: var(--sw-text-inverse);
      }
      .foot {
        display: flex;
        justify-content: center;
        block-size: ${FOOT}px;
        align-items: center;
      }
    `,
  ];

  protected willUpdate(changed: PropertyValues<this>): void {
    const before = changed.get('params');
    if (before && before.get('open') !== this.params.get('open')) this.leafPage = 1;
  }
  /** A press redraws the rows around it: when the pressed row was moved the focus is lost with it, and it returns to that row. */
  protected updated(changed: PropertyValues<this>): void {
    const was = changed.get('params')?.get('open');
    const now = this.params.get('open');
    if (was === undefined || was === now) return;
    const id = now ?? was;
    if (id) focusIfLost((this.renderRoot as ShadowRoot).querySelector<HTMLElement>(`[data-row="${CSS.escape(id)}"] > .n`));
  }

  render() {
    const { data, forest: f } = this;
    if (!data || !f) return nothing;
    return html`<div class="rows" data-rows>${this.box.h ? this.rows(f, data) : nothing}</div>`;
  }

  private rows(f: Forest, data: Control): TemplateResult {
    const { w, h } = this.box;
    const open = this.params.get('open') ?? '';
    const top = Math.max(0.001, ...f.roots.map((r) => Math.abs(through(r.m).value ?? 0)));
    const least = 38;
    let list = rowsOf(f, true);
    if (open || list.length * least > h) list = rowsOf(f, open.endsWith('+') ? false : list.length * least <= h && !open);
    const at = list.findIndex((r) => r.id === open && 'leaves' in r && r.leaves.length);
    const opened = at < 0 ? null : (list[at] as Extract<Row, { leaves: ControlMeter[] }>);
    if (!opened) {
      // more rows than the screen has: pages, and the meters nobody placed stay in sight on each
      const paged = list.length * least > h;
      const pinned = paged && h >= LOW ? list.filter((r) => r.kind === 'loose') : [];
      if (pinned.length) list = list.filter((r) => r.kind !== 'loose');
      const per = paged ? Math.max(1, Math.floor((h - FOOT) / least) - pinned.length) : list.length;
      const pages = paged ? Math.ceil(list.length / per) : 1;
      const page = Math.min(pages, Math.max(1, Number(this.params.get('page')) || 1));
      const rh = Math.min(50, Math.floor((h - (paged ? FOOT : 0)) / Math.max(per + pinned.length, 1)));
      return html`${repeat([...list.slice((page - 1) * per, page * per), ...pinned], (r) => r.id, (r) => this.row(r, rh, data, top, false))}
        ${!f.roots.length ? html`<sw-state-panel compact state="empty" icon="route" data-no-tree heading=${mt('noTree')} hint=${mt(this.canManage ? 'noTreeHint' : 'noTreeAsk')} actionLabel=${this.canManage ? mt('setTree') : ''} @action=${() => (window.location.hash = href.settings('meter-tree'))}></sw-state-panel>` : nothing}
        ${pages > 1 ? html`<div class="foot"><sw-pager .page=${page} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => go(this, { page: String(e.detail.page) })}></sw-pager></div>` : nothing}`;
    }
    // the open list first: its rows, then as many of the others as the height has room for
    const inset = (opened.depth + 1) * STEP;
    const cols = Math.max(3, Math.floor((w - inset + GAP) / (78 + GAP)));
    const cells = opened.leaves.length + (opened.kind === 'direct' || (opened.kind === 'loose' && !this.canManage) ? 0 : 1);
    const ch = 36;
    const tall = Math.ceil(cells / cols) * (ch + GAP) + 4;
    const rh = 40;
    const low = h < LOW; // a phone on its side: the open board and its meters, alone
    const min = low ? new Set([at]) : this.path(list, at);
    const room = h - Math.min(tall, h - (min.size + 2) * rh);
    const here = low ? [opened] : this.nearest(list, at, min, Math.floor(room / rh), opened.kind === 'loose');
    const left = h - here.length * rh;
    const lines = Math.max(1, Math.floor((left - 4 + GAP) / (ch + GAP)));
    const whole = Math.ceil(cells / cols) <= lines;
    const per = whole ? opened.leaves.length : cols * Math.max(1, Math.floor((left - FOOT - 4 + GAP) / (ch + GAP))) - (cells - opened.leaves.length);
    const pages = Math.ceil(opened.leaves.length / per);
    const part = Math.min(this.leafPage, pages);
    const grow = whole ? Math.min(46, Math.floor((left - 4) / Math.ceil(cells / cols)) - GAP) : ch;
    return html`${repeat(here, (r) => r.id, (r) => html`${this.row(r, rh, data, top, r.id === open)}${r.id !== open ? nothing : html`<div class="r" data-open-list style="--d:${opened.depth + 1};padding-block:0.125rem 0.25rem">${this.rails(opened, true)}
        <div class="cells" style="grid-template-columns:repeat(${cols},minmax(0,1fr));grid-auto-rows:${grow}px">${opened.leaves.slice((part - 1) * per, part * per).map((m) => leaf(m, lookIn(data, m), sayMeter(data, m), { loose: opened.kind === 'loose' }))}${
          opened.kind === 'board' ? html`<a class="lf to" href=${meterHref(opened.b.m.id)}>${mt('toMeter')}</a>` : opened.kind === 'loose' && this.canManage ? html`<a class="lf to main" href=${href.settings('meter-tree')} data-place>${dt('place')}</a>` : nothing}</div>
        ${pages > 1 ? html`<div class="foot"><sw-pager .page=${part} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => (this.leafPage = e.detail.page)}></sw-pager></div>` : nothing}</div>`}`)}`;
  }

  /** The rows that always stay beside an open one: the way up from it, itself, and the meters nobody placed. */
  private path(list: readonly Row[], at: number): Set<number> {
    const out = new Set([at]);
    let depth = (list[at] as Row).depth;
    for (let i = at - 1; i >= 0 && depth > 0; i -= 1) if ((list[i] as Row).depth < depth) {
      out.add(i);
      depth = (list[i] as Row).depth;
    }
    list.forEach((r, i) => (r.kind === 'loose' || i === 0) && out.add(i));
    return out;
  }
  private nearest(list: readonly Row[], at: number, stay: ReadonlySet<number>, room: number, high: boolean): Row[] {
    if (list.length <= room) return [...list];
    const keep = new Set(stay);
    const far = list.map((_, i) => i).filter((i) => !keep.has(i)).sort((a, b) => (high ? (list[a] as Row).depth - (list[b] as Row).depth : 0) || Math.abs(a - at) - Math.abs(b - at));
    // a row stays only beside the board it hangs from
    const above = list.map((r, i) => list.reduce((up, x, j) => (j < i && x.depth < r.depth ? j : up), -1));
    while (keep.size < room - 2) {
      const i = far.findIndex((x) => above[x] === -1 || keep.has(above[x] as number));
      if (i < 0) break;
      keep.add(far.splice(i, 1)[0] as number);
    }
    const out: Row[] = [];
    let gone: Row[] = [];
    const say = (): void => {
      const depth = Math.min(...gone.map((r) => r.depth));
      const at = gone.filter((r) => r.depth === depth).pop();
      if (at && gone.length === 1) out.push(at); // it takes the place its "and 1 more" would
      else if (at) out.push({ kind: 'hidden', id: `hidden${out.length}`, n: gone.length, depth, rails: at.rails, last: at.last });
      gone = [];
    };
    list.forEach((r, i) => {
      if (!keep.has(i)) gone.push(r);
      else {
        say();
        out.push(r);
      }
    });
    say();
    return out;
  }

  private rails(r: Row, list = false): TemplateResult {
    const x = (d: number): string => `inset-inline-start:${(d - 1) * STEP + 4}px`;
    return html`${r.rails.map((on, i) => (on ? html`<i class="v" style=${x(i + 1)}></i>` : nothing))}${r.depth ? (list ? (r.last ? nothing : html`<i class="v" style=${x(r.depth)}></i>`) : html`<i class="v ${r.last ? 'end' : ''}" style=${x(r.depth)}></i>`) : nothing}`;
  }

  private row(r: Row, rh: number, data: Control, top: number, open: boolean): TemplateResult {
    const stub = (v: number | null) => (r.depth ? html`<i class="h" style="inset-inline-start:${(r.depth - 1) * STEP + 4}px;--w:${weight(v, top)}"></i>` : nothing);
    const line = (body: TemplateResult, v: number | null = null): TemplateResult => html`<div class="r" data-row=${r.id} style="--d:${r.depth};block-size:${rh}px">${this.rails(r)}${stub(v)}${body}</div>`;
    const press = (id: string): void => go(this, { open: open ? null : id });
    const arrow = html`<sw-icon name=${open ? 'chevronUp' : 'chevronDown'} size="15"></sw-icon>`;
    if (r.kind === 'hidden') return line(html`<button class="n quiet" type="button" @click=${() => go(this, { open: null })}><span class="t">${dt('more', { n: r.n })}</span></button>`);
    if (r.kind === 'loose')
      return line(html`<button class="n quiet" type="button" data-loose aria-expanded=${open} @click=${() => press(r.id)}><span class="t">${dt('loose')}</span><b class="num">${r.leaves.length}</b>${arrow}</button>`);
    if (r.kind === 'direct')
      return line(html`<button class="n" type="button" aria-expanded=${open} @click=${() => press(r.id)}><span class="t"><span class="cut">${dt('directN', { n: r.leaves.length })}</span></span>${arrow}</button>`, Math.max(0, ...r.leaves.map((m) => Math.abs(num(m, 'power') ?? 0))));
    if (r.kind === 'leaf') {
      const v = shown(r.m, 'power');
      return line(html`<a class="n" href=${meterHref(r.m.id)} data-s=${lookIn(data, r.m)} data-leaf=${r.m.id} title=${sayMeter(data, r.m)}><span class="t"><span class="cut" dir="auto">${r.m.name}</span></span>${r.m.status === 'reporting' && v !== null ? html`<b class="num">${showLoad(v)}<span class="u">kW</span></b>` : html`<b class="bad" style="font-size:var(--sw-fs-sm)">${r.m.status === 'reporting' ? '–' : STATUS_LABEL[r.m.status]}</b>`}</a>`, v);
    }
    const { b, up } = r;
    const t = through(b.m);
    const silent = b.m.status === 'stale' && (t.worked || t.value === null);
    const bad = badUnder(data, b);
    const part = takes(b.m, up);
    const of = part && share(part.kw, part.of);
    const quiet = saySilent(b);
    const small = silent ? `${STATUS_LABEL.stale}. ${quiet.short}` : [b.m.status !== 'reporting' && STATUS_LABEL[b.m.status], of && `\u2068${of}\u2069`, metersText(b.under.length), bad ? mt('badUnder', { n: bad }) : null].filter(Boolean).join(', ');
    const body = html`${silent ? html`<sw-icon class="bad" name="offline" size="16"></sw-icon>` : nothing}<span class="t"><span class="cut" dir="auto">${b.m.name}</span><small class="cut">${small}</small></span>${bad && !silent ? html`<sw-icon class="bad" name="warning" size="15"></sw-icon>` : nothing}${t.value === null ? html`<b class="mut">–</b>` : html`${t.worked ? calc() : nothing}<b class="num">${showLoad(t.value)}<span class="u">kW</span></b>`}`;
    const load = sayLoad(t);
    const say = silent ? [`${b.m.name}: ${quiet.since}`, quiet.under, load].filter(Boolean).join('. ') : [sayMeter(data, b.m), t.worked && load, small].filter(Boolean).join(', ');
    return line(r.leaves.length ? html`<button class="n" type="button" ?data-root=${!r.depth} data-s=${lookIn(data, b.m)} data-board=${b.m.id} aria-expanded=${open} aria-label="${dt(open ? 'close' : 'open', { name: b.m.name })}. ${[load, small].filter(Boolean).join(', ')}" title=${say} @click=${() => press(r.id)}>${body}${arrow}</button>`
      : html`<a class="n" ?data-root=${!r.depth} href=${meterHref(b.m.id)} data-s=${lookIn(data, b.m)} data-board=${b.m.id} title=${say}>${body}</a>`, t.value);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'mc-whole-phone': McWholePhone;
  }
}
