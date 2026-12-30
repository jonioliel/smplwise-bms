import { html, nothing } from 'lit';
import type { ReactiveController, ReactiveControllerHost } from 'lit';
import { everyPage } from '../api/every-page';
import { LongListsController } from '../api/long-lists';
import { pageCount } from '../api/screen-display';
import { FIT_MQ } from '../components/page-fit';
import '../components/sw-pager';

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

/** A row as it was measured in a wide window (57), and the lower guess that a narrow one keeps until its rows are measured (BILLS-MEASURED-2830). */
const isWide = (): boolean => window.innerWidth >= 1280;
const rowPx = (): number => (isWide() ? 57 : 45);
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
  private rows = 0;
  private turn = 0;
  private typing = 0;
  private readonly lists: LongListsController;

  /** `beside`: how many pixels of the window are not rows of the list; `besideWide`: the same in a wide window, where it was measured. */
  constructor(
    private host: ReactiveControllerHost & HTMLElement,
    private ask: (o: Partial<BillsFilter<S>> & { limit: number; offset?: number; after?: string }) => Promise<R>,
    private beside: number,
    private besideWide = beside,
  ) {
    this.lists = new LongListsController(host, () => this.shown && this.set({}));
    host.addController(this);
  }

  hostDisconnected() {
    window.clearTimeout(this.typing);
  }

  get pages(): number {
    return pageCount(this.shown?.total ?? 0, this.rows);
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
    const { filter } = this;
    let rows = this.page === 1 ? this.fits() : this.rows; // taken over with the answer: until then the pager is of the rows on the screen
    // one more than a page holds: a last bill that is alone stands where the pager would, and is not a page of its own
    const at = (page: number): Promise<R> => this.ask({ ...filter, limit: page === 1 ? rows + 1 : rows, offset: (page - 1) * rows });
    try {
      const others = filter.q || filter.month || (filter.customer_id && filter.state);
      const [first, all]: [R, R | null] = await Promise.all([at(this.page), others ? this.ask({ customer_id: filter.customer_id, limit: 1, offset: 0 }) : null]);
      let shown: R = first;
      let page = this.page;
      if (turn === this.turn && !shown.items.length && shown.total) shown = await at((page = pageCount(shown.total, rows))); // there are fewer bills than before
      if (turn !== this.turn) return; // another answer is on its way
      if (page === 1 && shown.total === rows + 1) rows += 1;
      else if (page === 1) shown = { ...shown, items: shown.items.slice(0, rows) };
      Object.assign(this, { shown, page, rows, whole: all ?? shown, st: 'ready' });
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

  /** On a desktop the rows that the window has room for, so that the page does not scroll. */
  private fits(): number {
    if (!this.lists.paged) return 200;
    return window.matchMedia(FIT_MQ).matches ? Math.min(100, Math.max(5, Math.floor((window.innerHeight - (isWide() ? this.besideWide : this.beside)) / rowPx()))) : 25;
  }
}

/** Over the list of one customer: whose bills these are, and the way back to all of them (`href`). */
export const billsOfOne = (l: { filter: { customer_id: string }; whole: { items: { customer: { name: string | null } }[] } | null }, words: { of: (name: string) => string; all: string; href: string }) =>
  l.filter.customer_id ? html`<div class="row" data-bills-of=${l.filter.customer_id}><b>${words.of(l.whole?.items[0]?.customer.name ?? '')}</b><a class="btn ghost sm" href=${words.href}>${words.all}</a></div>` : nothing;

/** Under the list; nothing when every bill is on it. */
export const billPager = (l: { page: number; pages: number; go(page: number): void }) =>
  l.pages > 1 ? html`<sw-pager data-bill-pager style="align-self:flex-end" .page=${l.page} .pages=${l.pages} @page-change=${(e: CustomEvent<{ page: number }>) => l.go(e.detail.page)}></sw-pager>` : nothing;
