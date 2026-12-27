import { html, nothing } from 'lit';
import type { LitElement, ReactiveController } from 'lit';
import { everyPage } from '../api/every-page';
import { LongListsController } from '../api/long-lists';
import { pageCount } from '../api/screen-display';
import { fitRows, type FitCap } from '../components/fit-rows';
import { FIT_MQ } from '../components/page-fit';
import { scrollParentOf } from '../components/scroll-parent';
import '../components/sw-pager';
import { billRoom } from './bill-room';

/** The bills that a list is about. */
interface BillsFilter<S extends string> {
  state: S | '';
  q: string;
  month: string;
  /** the bills of one customer alone, and the numbers over the list too */
  customer_id: string;
}
interface Answer<B> {
  items: B[];
  total: number;
  next: string | null;
  counts: object;
}

/** no row is lower than this, so the first answer always has enough of them for the window */
const ROW_PX = 40;
const LEAST = 3;
const TYPING_MS = 250;

/**
 * WATER-BILLS-200-2820: the list of the bills of a utility, page by page from the server. The filter and the search are the server's as well, so they
 * are of every bill and not of those that were read. `whole` is the answer without a search and a month: the numbers over the list, and the name of the one customer, are of it.
 */
export class BillPages<B, S extends string, R extends Answer<B>> implements ReactiveController {
  st: 'loading' | 'ready' | 'error' = 'loading';
  filter: BillsFilter<S> = { state: '', q: '', month: '', customer_id: '' };
  typed = '';
  page = 1;
  shown: R | null = null;
  whole: R | null = null;
  /** another page or another filter is on its way; the rows on the screen are still those before it */
  busy = false;
  /** of the rows that are on the screen: it changes together with them, so a list that is not whole never stands without its pager */
  pages = 1;
  private rows = 0;
  /** how many bills fit when all of them are on one page, with no pager under them */
  private most = 0;
  private cap?: FitCap;
  private capMost?: FitCap;
  /** the answer of the first page, which has more bills than were drawn */
  private got: R | null = null;
  private turn = 0;
  private typing = 0;
  private readonly lists: LongListsController;
  private readonly sizes = new ResizeObserver(() => void this.measure());
  private seen: (Element | null)[] = [];

  constructor(
    private host: LitElement,
    private ask: (o: Partial<BillsFilter<S>> & { limit: number; offset?: number; after?: string }) => Promise<R>,
  ) {
    this.lists = new LongListsController(host, () => this.shown && this.set({}));
    host.addController(this);
  }

  hostDisconnected() {
    window.clearTimeout(this.typing);
    this.sizes.disconnect();
    this.seen = [];
  }
  hostUpdated() {
    const seen = [this.host.renderRoot.querySelector('.page'), scrollParentOf(this.host)];
    if (seen.some((e, i) => e !== this.seen[i])) {
      this.sizes.disconnect();
      for (const e of (this.seen = seen)) if (e) this.sizes.observe(e);
    }
    void this.measure();
  }

  private get sheets(): number {
    const total = this.shown?.total ?? 0;
    return total <= this.most ? 1 : pageCount(total, this.rows);
  }
  /** Of all the bills, whatever the filter is. */
  count(state?: S): number {
    const counts = Object.entries((this.whole?.counts ?? {}) as Record<string, number>);
    return counts.reduce((sum, [s, n]) => sum + (state === undefined || s === state ? n : 0), 0);
  }

  /** The bills of this customer, or ('') of everybody. */
  of(customer_id: string): Promise<void> {
    if (customer_id !== this.filter.customer_id) {
      this.filter = { state: '', q: '', month: '', customer_id };
      this.typed = '';
      this.page = 1;
    }
    return this.load();
  }

  /** `again`: in its place, so what the user is doing over the list stays. */
  async load(again = false): Promise<void> {
    window.clearTimeout(this.typing);
    if (this.typed.trim() !== this.filter.q) {
      this.filter = { ...this.filter, q: this.typed.trim() }; // what is in the box counts, also when something else asked before the typing stopped
      this.page = 1;
    }
    const turn = ++this.turn;
    if (!again) this.st = 'loading';
    this.busy = true;
    this.host.requestUpdate();
    if (!this.measured) this.rows = this.most = this.lists.paged ? 25 : 200;
    else if (!this.rows) this.rows = this.most = this.first();
    const { filter, rows, most } = this;
    const at = (page: number): Promise<R> => this.ask({ ...filter, limit: page === 1 ? this.first() : rows, offset: (page - 1) * rows });
    try {
      const others = filter.q || filter.month || (filter.customer_id && filter.state);
      const [first, all]: [R, R | null] = await Promise.all([at(this.page), others ? this.ask({ customer_id: filter.customer_id, limit: 1, offset: 0 }) : null]);
      let shown: R = first;
      let page = this.page;
      // there are fewer bills than before
      if (turn === this.turn && page > 1 && shown.total && (!shown.items.length || shown.total <= most)) shown = await at((page = shown.total <= most ? 1 : pageCount(shown.total, rows)));
      if (turn !== this.turn) return; // another answer is on its way
      this.got = page === 1 ? shown : null;
      Object.assign(this, { shown, page, whole: all ?? shown, st: 'ready' });
      this.cut();
    } catch {
      if (turn !== this.turn) return;
      this.st = 'error';
    }
    this.busy = false;
    this.host.requestUpdate();
  }

  set(change: Partial<BillsFilter<S>>) {
    this.filter = { ...this.filter, ...change };
    this.page = 1;
    this.cap = this.capMost = undefined; // these are other rows
    void this.load(true);
  }
  /** The search, once the person stopped typing. */
  type(q: string) {
    this.typed = q;
    window.clearTimeout(this.typing);
    this.typing = window.setTimeout(() => this.set({}), TYPING_MS);
  }
  go(page: number) {
    this.page = page;
    void this.load(true);
  }

  /** Every bill of the filter, for a file. */
  all(): Promise<B[]> {
    const filter = { ...this.filter, q: this.typed.trim() };
    return everyPage((o) => this.ask({ ...filter, ...o }));
  }

  /** On a desktop a page is the rows that are drawn whole in the page area, so that nothing scrolls. */
  private get measured(): boolean {
    return this.lists.paged && window.matchMedia(FIT_MQ).matches;
  }
  /** How many bills the first page asks for: more than fit, so that the measure needs no second answer. */
  private first(): number {
    return this.measured ? Math.min(100, Math.max(LEAST, Math.ceil(window.innerHeight / ROW_PX))) : this.rows;
  }
  private cut() {
    const { got } = this;
    this.pages = this.sheets;
    if (!got || !this.rows) return;
    const n = this.pages === 1 ? this.most : this.rows;
    this.shown = got.items.length > n ? { ...got, items: got.items.slice(0, n) } : got;
  }
  private async measure(): Promise<void> {
    if (!this.measured || this.busy || this.st !== 'ready' || !this.shown?.items.length) return;
    const { turn } = this;
    const room = await billRoom(this.host);
    if (!room || turn !== this.turn || this.busy) return;
    const { height, pager, first, drawn, whole, turns } = room;
    // rows that were cut say how many fit in the place they are in now, with a pager or without
    const alone = fitRows({ height, gap: 0, first, drawn, whole: turns ? drawn : whole }, this.capMost);
    const paged = fitRows({ height: height - pager, gap: 0, first, drawn, whole: turns ? whole : drawn }, this.cap);
    this.capMost = alone.cap;
    this.cap = paged.cap;
    const most = Math.max(LEAST, alone.per), rows = Math.max(LEAST, paged.per);
    if (most === this.most && rows === this.rows) return;
    const at = (this.page - 1) * this.rows; // the bill that is first on the screen stays on it
    Object.assign(this, { most, rows });
    const { sheets } = this;
    this.page = sheets === 1 ? 1 : Math.floor(at / rows) + 1;
    if (this.page > 1 || !this.got || this.got.items.length < Math.min(this.got.total, sheets === 1 ? most : rows)) return this.load(true);
    this.cut();
    this.host.requestUpdate();
  }
}

/** Over the list of one customer: whose bills these are, and the way back to all of them (`href`). */
export const billsOfOne = (l: { filter: { customer_id: string }; whole: { items: { customer: { name: string | null } }[] } | null }, words: { of: (name: string) => string; all: string; href: string }) =>
  l.filter.customer_id ? html`<div class="row" data-bills-of=${l.filter.customer_id}><b>${words.of(l.whole?.items[0]?.customer.name ?? '')}</b><a class="btn ghost sm" href=${words.href}>${words.all}</a></div>` : nothing;

/** Under the list; nothing when every bill is on it. */
export const billPager = (l: { page: number; pages: number; go(page: number): void }) =>
  l.pages > 1 ? html`<sw-pager data-bill-pager style="align-self:flex-end" .page=${l.page} .pages=${l.pages} @page-change=${(e: CustomEvent<{ page: number }>) => l.go(e.detail.page)}></sw-pager>` : nothing;
