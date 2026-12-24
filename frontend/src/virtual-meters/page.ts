/**
 * VIRTUAL-METER-UI-2810: the page of a virtual meter, in the place and the look of a meter's page (meter-control/meter-page.ts): its load now and what is counted in it, the
 * load of the last hours, and its use by day. It has no counter, so it has no readings, no phases and no alerts. A control screen: nothing scrolls. The row of
 * its parts is the row of a meter's page, by the settings of the tabs.
 */
import { LitElement, css, html, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-button';
import '../components/sw-icon';
import '../components/sw-pager';
import '../components/sw-segmented';
import '../components/sw-state-panel';
import type { SegmentedChange } from '../components/sw-segmented';
import { PollController } from '../components/poll-controller';
import { describeError } from '../api/client';
import { noVirtual, signOf, virtualApi, type VirtualChange, type VirtualHistory, type VirtualItem, type VirtualOne, type VirtualSum } from '../api/electricity-virtual';
import { fmtKwh } from '../electricity/format';
import { mt, type MeterControlKey } from '../i18n/meter-control';
import { vt } from '../i18n/virtual-meters';
import '../meter-control/chart';
import type { Control } from '../meter-control/data';
import { HistoryController } from '../meter-control/history';
import { RANGES, fixed, showLoad, type Range } from '../meter-control/model';
import { BoxController, go, meterHref, noHistory, rem } from '../meter-control/parts';
import { cardLook, mcCss, seriesCss } from '../meter-control/styles';
import { partsOf as tabsOf, type Layout } from '../meter-control/tab-items';
import { TabRows } from '../meter-control/tabs';
import { now } from '../meter-control/time';
import { sinceText } from '../meter-control/when';
import './bars';
import './dialog';
import { countedMark, virtualMark } from './marks';
import { barsOf, drawnOf, isPart, lastDays, partsOf, type Part } from './model';
import { VirtualData, virtualStore } from './store';
import { countedShort, isTwiceText, lackSpans, lackText, madeOf, manyName, nameOf, namesText, placeText, whyText } from './words';

const PARTS = ['now', 'charts', 'use'];
/** More meters than this stand together by what they are: "apartments, 48". */
const EACH = 12;
const DAYS = [7, 14, 30] as const;
type Days = (typeof DAYS)[number];

@customElement('vm-page')
export class VmPage extends LitElement {
  @property() meterId = '';
  /** The meters of meter control: what kind each is. */
  @property({ attribute: false }) data: Control | null = null;
  @property({ attribute: false }) params: URLSearchParams = new URLSearchParams();
  @property() layout: Layout = 'wide';
  /** Where "back" goes: the page it was opened from, else the list (null). */
  @property() back: string | null = null;
  @state() private one: VirtualOne | null = null;
  @state() private phase: 'loading' | 'ok' | 'gone' | 'error' = 'loading';
  @state() private error = '';
  @state() private page = 1;
  @state() private days: Days = 14;
  @state() private use: VirtualHistory | null = null;
  @state() private useError = '';
  @state() private asking = false;
  @state() private asked = '';
  private readonly rows = new TabRows(this);
  private readonly past = new HistoryController(this);
  private readonly box = new BoxController(this, '.in');
  private readonly poll = new PollController(this);
  protected readonly virtualData = new VirtualData(this);

  static styles = [
    seriesCss,
    mcCss,
    css`
      :host {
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
        gap: var(--sw-s-2) var(--sw-s-3);
        min-inline-size: 0;
      }
      .who {
        display: grid;
        gap: 0.15rem;
        min-inline-size: 0;
        line-height: 1.3;
      }
      h2 {
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        margin: 0;
        min-inline-size: 0;
        font-size: var(--sw-fs-xl);
        font-weight: var(--sw-fw-semibold);
      }
      .who p {
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        min-inline-size: 0;
        margin: 0;
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .push {
        margin-inline-start: auto;
      }
      .nav {
        display: flex;
        flex: none;
        gap: var(--sw-s-1);
      }
      .note {
        flex: none;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--sw-s-1) var(--sw-s-3);
        padding: var(--sw-s-2) var(--sw-s-3);
        border-radius: var(--sw-r-sm);
        background: var(--sw-warning-soft);
        color: var(--sw-warning-text);
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-medium);
      }
      .note.ask {
        background: var(--sw-accent-soft);
        color: var(--sw-accent-text);
      }
      .note > span {
        flex: 1 1 0;
        min-inline-size: 12rem;
      }
      .acts {
        display: flex;
        flex: none;
        gap: var(--sw-s-2);
      }
      .note sw-icon {
        flex: none;
      }
      :host > sw-tabs {
        flex: none;
        align-self: flex-start;
      }
      :host([layout='phone']) > sw-tabs {
        align-self: stretch;
      }
      .grid {
        flex: 1 1 0;
        min-block-size: 0;
        display: grid;
        grid-template: minmax(0, 1.15fr) minmax(0, 1fr) / minmax(20rem, 0.62fr) minmax(0, 1fr);
        gap: var(--sw-s-3);
      }
      .grid[data-n='3'] .first {
        grid-row: 1 / -1;
      }
      .grid[data-n='2'] {
        grid-template: minmax(0, 1.1fr) minmax(0, 1fr) / minmax(0, 1fr);
      }
      .grid[data-n='1'] {
        grid-template: minmax(0, 1fr) / minmax(0, 1fr);
      }
      section {
        display: flex;
        flex-direction: column;
        gap: var(--sw-s-2);
        min-inline-size: 0;
        min-block-size: 0;
        overflow: hidden;
        padding: var(--sw-s-3) var(--sw-s-4);
        ${cardLook}
      }
      h3 {
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        margin: 0;
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-semibold);
        color: var(--sw-text-2);
        white-space: nowrap;
      }
      .figs {
        flex: none;
        display: grid;
        grid-template-columns: auto minmax(0, 1fr) minmax(0, 1fr);
        align-items: end;
        gap: var(--sw-s-4);
        padding-block-end: var(--sw-s-3);
        border-block-end: thin solid var(--sw-border);
      }
      .fig {
        display: grid;
        gap: 0.1rem;
        min-inline-size: 0;
      }
      .fig small {
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .fig b {
        font-size: var(--sw-fs-xl);
        font-weight: var(--sw-fw-semibold);
        line-height: 1.25;
      }
      .fig .hero {
        font-size: 2.6rem;
        letter-spacing: -0.03em;
        line-height: 1.1;
      }
      .fig .hero.long {
        font-size: 2rem;
      }
      .hero.none {
        color: var(--sw-text-3);
      }
      .fig small.bad {
        color: var(--sw-warning-text);
        font-size: var(--sw-fs-xs);
      }
      .in {
        flex: 1 1 0;
        min-block-size: 0;
        overflow: hidden;
        display: flex;
        flex-direction: column;
      }
      .term {
        flex: none;
        box-sizing: border-box;
        block-size: 2.6rem;
        display: grid;
        grid-template-columns: 1.4rem minmax(0, 1fr) 4.4rem 4.6rem;
        align-items: center;
        gap: var(--sw-s-2);
        border-block-end: thin solid var(--sw-border);
        color: inherit;
        text-decoration: none;
        font-size: var(--sw-fs-md);
      }
      a.term:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        outline-offset: -0.15rem;
        border-radius: var(--sw-r-xs);
      }
      @media (hover: hover) and (pointer: fine) {
        a.term:hover {
          background: var(--sw-hover-wash);
        }
      }
      .sign {
        display: grid;
        place-items: center;
        inline-size: 1.4rem;
        block-size: 1.4rem;
        border-radius: 50%;
        background: var(--sw-surface-3);
        color: var(--sw-text-2);
        font-weight: var(--sw-fw-semibold);
        line-height: 1;
      }
      .nm {
        display: flex;
        align-items: baseline;
        gap: 0.5em;
        min-inline-size: 0;
      }
      .nm small {
        flex: 0 1 auto;
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-3);
      }
      .nm small.bad {
        color: var(--sw-warning-text);
      }
      .share {
        block-size: 0.5rem;
        border-radius: var(--sw-r-pill);
        background: var(--sw-surface-3);
        overflow: hidden;
      }
      .share i {
        display: block;
        block-size: 100%;
        border-radius: inherit;
        background: var(--mc-1);
      }
      .share i.minus {
        background: var(--mc-soft);
      }
      .term .num {
        justify-self: end;
        font-weight: var(--sw-fw-semibold);
      }
      .term.sum {
        border: 0;
        font-weight: var(--sw-fw-semibold);
      }
      .bar1 {
        flex: none;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--sw-s-2);
        min-inline-size: 0;
      }
      .stats {
        flex: none;
        display: flex;
        flex-wrap: wrap;
        gap: var(--sw-s-1) var(--sw-s-4);
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .stats b {
        color: var(--sw-text);
        font-weight: var(--sw-fw-semibold);
      }
      .say {
        flex: none;
        margin: 0;
        font-size: var(--sw-fs-xs);
        color: var(--sw-text-2);
      }
      mc-chart,
      vm-bars {
        flex: 1 1 0;
      }
      sw-pager {
        flex: none;
        align-self: center;
      }
      :host([layout='phone']) {
        gap: var(--sw-s-2);
      }
      :host([layout='phone']) .top {
        flex-wrap: wrap;
      }
      :host([layout='phone']) .who {
        flex: 1 1 0;
      }
      /* a narrow heading: the whole name, on two rows when it needs them, and the word "virtual" under it */
      :host([layout='phone']) h2 .cut {
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        white-space: normal;
        overflow-wrap: anywhere;
      }
      :host([layout='phone']) .acts {
        flex-basis: 100%;
      }
      /* why it is not counted stands under the name: beside it both would be cut */
      :host([layout='phone']) .nm:has(.bad) {
        flex-wrap: wrap;
        gap: 0 0.5em;
        line-height: 1.25;
      }
      :host([layout='phone']) .nm .bad {
        flex-basis: 100%;
      }
      :host([layout='phone']) .figs {
        gap: var(--sw-s-3);
      }
      :host([layout='phone']) .fig .hero {
        font-size: 2.1rem;
      }
      :host([layout='phone']) .fig .hero.long {
        font-size: 1.6rem;
      }
      :host([layout='phone']) .fig b {
        font-size: var(--sw-fs-lg);
      }
      :host([layout='phone']) .term {
        block-size: 2.85rem;
        grid-template-columns: 1.4rem minmax(0, 1fr) 3.2rem 3.8rem;
      }
    `,
  ];

  connectedCallback() {
    super.connectedCallback();
    this.poll.every('virtual-one', 60_000, () => Promise.all([this.read(), this.readUse()]).then(() => undefined), { when: () => this.phase !== 'gone' });
  }
  willUpdate(changed: PropertyValues) {
    if (changed.has('meterId') && this.meterId) {
      this.one = null;
      this.use = null;
      this.phase = 'loading';
      this.page = 1;
      this.asked = '';
      void this.read();
      void this.readUse();
    }
  }

  private async read(): Promise<void> {
    const id = this.meterId;
    try {
      const one = await virtualApi().one(id);
      if (id !== this.meterId) return;
      this.one = one;
      this.phase = 'ok';
    } catch (err) {
      if (id !== this.meterId) return;
      // what was read before stays; one that was deleted meanwhile is said
      if (noVirtual(err)) this.phase = 'gone';
      else if (!this.one) this.phase = 'error';
      this.error = describeError(err);
    }
  }
  private async readUse(): Promise<void> {
    const { meterId: id, days } = this;
    const [from = now()] = lastDays(days, now());
    try {
      const use = await virtualApi().history(id, { key: 'energy', by: 'day', from: new Date(from).toISOString(), to: new Date(now()).toISOString() });
      if (id !== this.meterId || days !== this.days) return;
      this.use = use;
      this.useError = '';
    } catch (err) {
      if (id === this.meterId && days === this.days && !this.use) this.useError = describeError(err);
    }
  }

  /** Before its own answer is here the page draws what the list says about it. */
  private get item(): VirtualItem | null {
    return this.one ?? virtualStore.get(this.meterId) ?? null;
  }
  private get several(): boolean {
    return (this.data?.buildings?.buildings.length ?? 0) > 1;
  }

  render() {
    const v = this.item;
    if (this.phase === 'gone' || (!v && this.phase === 'ok')) return html`<sw-state-panel state="empty" icon="bolt" data-vm-gone heading=${vt('missingPage')} actionLabel=${mt('backAll')} @action=${() => this.leave()}></sw-state-panel>`;
    if (!v) return this.phase === 'error' ? html`<sw-state-panel state="error" heading=${vt('failed')} hint=${this.error} actionLabel=${vt('retry')} @action=${() => void this.read()}></sw-state-panel>` : html`<sw-state-panel state="loading"></sw-state-panel>`;
    const { layout } = this;
    const { items, at } = tabsOf(this.params, layout, PARTS);
    const parts = at?.parts ?? [];
    return html`${this.top(v)}${this.notes(v)}
      ${this.rows.bar({ section: 'infra.electricity.meter', label: mt('parts'), items, at: at?.id ?? '', phone: layout === 'phone', pick: (id) => go(this, { part: id === items[0]?.id ? null : id }) })}
      <div class="grid" data-n=${parts.length}>${parts.map((p, i) => (p === 'now' ? this.now(v, i === 0) : p === 'charts' ? this.load(v, i === 0) : this.daily(v, i === 0)))}</div>
      ${this.params.get('dlg') === 'virtual' && virtualStore.canManage ? html`<vm-dialog edit=${v.id} .meters=${this.data && !this.data.building ? this.data.list : null} @saved=${() => { go(this, { dlg: null }); void this.read(); void this.readUse(); }} @removed=${() => this.leave()} @close=${() => go(this, { dlg: null })}></vm-dialog>` : nothing}`;
  }
  private leave(): void {
    if (this.back) window.location.hash = this.back;
    else go(this, { meter: null, part: null, from: null, dlg: null }, true);
  }

  private top(v: VirtualItem): TemplateResult {
    const list = virtualStore.of(this.data?.building ?? '');
    const i = list.findIndex((x) => x.id === v.id);
    const step = (n: number) => list[(i + n + list.length) % list.length];
    const phone = this.layout === 'phone';
    return html`<div class="top">
      <sw-button variant="ghost" icon="chevronBack" iconOnly data-meter-back label=${mt('backAll')} title=${mt('backAll')} @click=${() => this.leave()}></sw-button>
      <div class="who"><h2><span class="cut" title=${v.name} data-meter-name>${v.name}</span>${phone ? nothing : html`${virtualMark()}${countedMark(v.now)}`}</h2>
        <p data-vm-made>${phone ? virtualMark() : nothing}<span class="cut">${[placeText(v.place, this.several), phone ? '' : madeOf(v, true)].filter(Boolean).join(', ')}</span></p></div>
      <span class="push"></span>
      ${virtualStore.canManage ? html`<sw-button icon="edit" ?iconOnly=${phone} label=${vt('edit')} data-vm-edit @click=${() => go(this, { dlg: 'virtual' }, true)}>${phone ? nothing : vt('edit')}</sw-button>` : nothing}
      ${list.length > 1 ? html`<div class="nav"><sw-button variant="ghost" icon="chevronBack" iconOnly label=${vt('prev')} title=${step(-1)?.name ?? ''} @click=${() => go(this, { meter: step(-1)?.id ?? v.id })}></sw-button>
        <sw-button variant="ghost" icon="chevron" iconOnly label=${vt('next')} title=${step(1)?.name ?? ''} @click=${() => go(this, { meter: step(1)?.id ?? v.id })}></sw-button></div>` : nothing}
    </div>`;
  }

  // ---- what to know about the number before reading it
  private notes(v: VirtualItem): TemplateResult {
    const most = this.layout === 'phone' ? 2 : 4;
    const twice = this.one ? isTwiceText(this.one.overlaps) : '';
    const fits = v.new_meters;
    return html`${isPart(v.now) ? html`<div class="note" role="status" data-vm-missing><sw-icon name="warning" size="16"></sw-icon><span>${lackText(v.now, most)}.</span></div>` : nothing}
      ${twice ? html`<div class="note" role="status" data-vm-is-twice><sw-icon name="warning" size="16"></sw-icon><span>${twice}</span></div>` : nothing}
      ${fits.length && virtualStore.canManage ? html`<div class="note ask" role="status" data-vm-fits><sw-icon name="info" size="16"></sw-icon><span>${vt(fits.length === 1 ? 'fitsOne' : 'fitsMany', { n: fits.length, who: namesText(fits.map((m) => m.name), most) })}</span>
        <div class="acts"><sw-button size="sm" variant="primary" data-vm-take-in ?disabled=${this.asking} @click=${() => void this.answer(v, true)}>${vt('takeIn')}</sw-button><sw-button size="sm" data-vm-leave-out ?disabled=${this.asking} @click=${() => void this.answer(v, false)}>${vt('leaveOut')}</sw-button></div></div>` : nothing}
      ${this.asked ? html`<div class="note" role="alert"><sw-icon name="warning" size="16"></sw-icon><span>${this.asked}</span></div>` : nothing}`;
  }
  /** The answer about the meters that were connected since. */
  private async answer(v: VirtualItem, yes: boolean): Promise<void> {
    const on = (side: 'add' | 'subtract') => v.new_meters.filter((m) => m.side === side).map((m) => m.meter_id);
    const change: VirtualChange = yes ? { revision: v.revision, add: [...v.add, ...on('add')], subtract: [...v.subtract, ...on('subtract')] } : { revision: v.revision, leave_out: v.new_meters.map((m) => m.meter_id) };
    this.asking = true;
    this.asked = '';
    try {
      this.one = await virtualApi().change(v.id, change);
      void this.readUse();
      await virtualStore.again();
    } catch (err) {
      this.asked = describeError(err);
      void this.read();
    } finally {
      this.asking = false;
    }
  }

  // ---- 1 now, and what is counted in it
  private now(v: VirtualItem, first: boolean): TemplateResult {
    const phone = this.layout === 'phone';
    const kinds = new Map((this.data?.meters ?? []).map((m) => [m.id, m]));
    const lines = this.one ? partsOf(this.one.terms, (id) => kinds.get(id)?.type ?? '', EACH) : [];
    const minus = v.subtract.length > 0;
    const row = (phone ? 2.85 : 2.6) * rem();
    const room = this.box.h ? Math.floor(this.box.h / row) : lines.length + 1;
    const all = lines.length + (minus ? 1 : 0) <= room;
    const fit = all ? Math.max(1, lines.length) : Math.max(1, room);
    const pages = Math.max(1, Math.ceil(lines.length / fit));
    const page = Math.min(this.page, pages);
    const top = Math.max(...lines.map((l) => Math.abs(l.kw ?? 0)), 0.001);
    const load = showLoad(v.now.value);
    const fig = (name: string, s: VirtualSum, key: string) => html`<div class="fig" data-fig=${key} title=${isPart(s) ? lackText(s) : nothing}><small class="cut">${name}</small><b><span class="num">${phone && s.value !== null && Math.abs(s.value) >= 100_000 ? fixed(s.value, 0) : fmtKwh(s.value)}</span><span class="u">${vt('kwh')}</span></b>
      ${isPart(s) ? html`<small class="bad cut" data-vm-part>${countedShort(s)}</small>` : nothing}</div>`;
    return html`<section class=${first ? 'first' : ''} data-vm-now>
      <div class="figs"><div class="fig"><small>${vt('now')}</small><b class="num hero ${v.now.value === null ? 'none' : ''} ${load.length > 5 ? 'long' : ''}" data-vm-load>${load}<span class="u">kW</span></b></div>${fig(vt('today'), v.today, 'today')}${fig(vt('month'), v.month, 'month')}</div>
      <h3>${vt('counting')}<span class="push"></span><span class="u">kW</span></h3>
      <div class="in">${lines.slice((page - 1) * fit, page * fit).map((l) => this.line(l, top, [...kinds.values()].find((m) => m.type === l.type)?.typeName ?? ''))}
        ${minus && all && lines.length ? html`<div class="term sum"><span class="sign">=</span><span class="nm">${vt('result')}</span><span></span><span class="num">${load}</span></div>` : nothing}</div>
      ${pages > 1 ? html`<sw-pager .page=${page} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => (this.page = e.detail.page)}></sw-pager>` : nothing}</section>`;
  }
  private line(l: Part, top: number, typeName: string): TemplateResult {
    const t = l.term;
    const plus = signOf(l.side) > 0;
    const name = t ? nameOf(t.name) : manyName(l.type, typeName);
    const why = t?.now_reason ? whyText({ reason: t.now_reason, since: this.one?.now.missing.find((m) => m.meter_id === t.meter_id)?.since ?? null }) : l.out && !t ? (l.out === 1 ? vt('outOne') : vt('outMany', { n: l.out })) : '';
    const body = html`<span class="sign" role="img" aria-label=${vt(plus ? 'added' : 'taken')}>${plus ? '+' : '\u2212'}</span>
      <span class="nm"><span class="cut" title=${name}>${name}</span>${l.count > 1 ? html`<small>${l.count}</small>` : nothing}${t && t.factor !== '1' ? html`<small class="num" data-vm-factor>×${t.factor}</small>` : nothing}${why ? html`<small class="bad cut" title=${why}>${why}</small>` : nothing}</span>
      <span class="share"><i class=${plus ? '' : 'minus'} style="inline-size:${((Math.abs(l.kw ?? 0) / top) * 100).toFixed(1)}%"></i></span><span class="num ${l.kw === null ? 'mut' : ''}">${showLoad(l.kw)}</span>`;
    return t && t.state !== 'removed' ? html`<a class="term" data-vm-term=${t.meter_id} href=${meterHref(t.meter_id)}>${body}</a>` : html`<div class="term" data-vm-term=${l.key}>${body}</div>`;
  }

  // ---- 2 the load of the last hours
  private load(v: VirtualItem, first: boolean): TemplateResult {
    const range = (RANGES.includes(this.params.get('range') as Range) ? this.params.get('range') : 'day') as Range;
    const h = this.past.for({ meter_ids: [v.id], key: 'power', slots: [], range });
    const s = h.series[0];
    const F = (x: number) => showLoad(x);
    return html`<section class=${first ? 'first' : ''} data-vm-load-chart><div class="bar1"><h3>${vt('load')}<span class="u">kW</span></h3><span class="push"></span>
        <sw-segmented size="sm" label=${mt('range')} .value=${range} .options=${RANGES.map((r) => ({ value: r, label: mt(`r_${r}` as MeterControlKey) }))} @change=${(e: CustomEvent<SegmentedChange>) => go(this, { range: e.detail.value })}></sw-segmented></div>
      ${h.phase !== 'ok' ? noHistory(h) : html`${s?.stats ? html`<div class="stats"><span>${mt('min')} <b class="num">${F(s.stats.min.v)}</b></span><span>${mt('avg')} <b class="num">${F(s.stats.avg)}</b></span><span>${mt('max')} <b class="num">${F(s.stats.max.v)}</b></span></div>` : nothing}
        <mc-chart marks zero label=${`${v.name}, ${vt('load')}`} unit="kW" .digits=${1} .from=${h.from} .to=${h.to} .lines=${[{ id: v.id, name: v.name, tone: 1 as const, points: s?.points ?? [], lacks: lackSpans(s?.lacks ?? []) }]}></mc-chart>${this.about(s?.whole ?? [], h.from)}`}</section>`;
  }
  /** Under a chart: who was not measured in the whole time, and that the definition was changed inside it. */
  private about(whole: readonly (string | null)[], from: number): TemplateResult {
    const at = this.one?.formula_changed_at ? Date.parse(this.one.formula_changed_at) : 0;
    const who = this.one?.formula_changed_by_name;
    return html`${whole.length ? html`<p class="say" data-vm-whole>${vt(whole.length === 1 ? 'wholeOne' : 'wholeMany', { who: namesText(whole, 3) })}</p>` : nothing}
      ${at > from ? html`<p class="say" data-vm-changed>${vt(who ? 'changedBy' : 'changed', { t: sinceText(at), who: who ?? '' })}</p>` : nothing}`;
  }

  // ---- 3 the use by day
  private daily(v: VirtualItem, first: boolean): TemplateResult {
    const { use, days } = this;
    const starts = lastDays(days, now());
    const bars = use?.reason === null ? barsOf(use, starts) : [];
    const part = bars.some((b) => b.who.length);
    return html`<section class=${first ? 'first' : ''} data-vm-use><div class="bar1"><h3>${vt('daily')}<span class="u">${vt('kwh')}</span></h3><span class="push"></span>
        <sw-segmented size="sm" label=${vt('daysLabel')} .value=${String(days)} .options=${DAYS.map((n) => ({ value: String(n), label: vt('days', { n }) }))} @change=${(e: CustomEvent<SegmentedChange>) => { this.days = Number(e.detail.value) as Days; void this.readUse(); }}></sw-segmented></div>
      ${!use ? noHistory({ phase: this.useError ? 'error' : 'loading', error: this.useError }) : !bars.length ? noHistory({ phase: 'none', error: '' })
        : html`<div class="stats"><span>${vt('total')} <b class="num">${fmtKwh(use.total)}</b></span>${part ? html`<span class="bad">${this.lackOfDays(bars)}</span>` : nothing}</div><vm-bars .bars=${bars} label=${`${v.name}, ${vt('daily')}`}></vm-bars>${this.about(drawnOf(use).whole, starts[0] ?? 0)}`}</section>`;
  }
  private lackOfDays(bars: readonly { who: readonly (string | null)[] }[]): string {
    const n = bars.filter((b) => b.who.length).length;
    return n === 1 ? vt('partDay') : vt('partDays', { n });
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'vm-page': VmPage;
  }
}
