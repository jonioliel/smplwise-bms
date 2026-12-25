import { html, nothing } from 'lit';
import type { ReactiveController, ReactiveControllerHost } from 'lit';
import { LongListsController } from '../api/long-lists';
import { pageCount } from '../api/screen-display';
import { FIT_MQ } from '../components/page-fit';
import '../components/sw-pager';

/** The bills that a list is about. */
export interface BillsFilter<S extends string> {
  state: S | '';
  q: string;
  month: string;
}
interface Answer<B> {
  items: B[];
  total: number;
  counts: object;
}

const MOST = 500; // in one answer of the server
const ROW_PX = 45;
const TYPING_MS = 250;

/**
 * WATER-BILLS-200-2820: the list of the bills of a utility, page by page from the server. The filter and the search are the server's as well, so they
 * are of every bill and not of those that were read. `whole` is the answer without a search and a month: the numbers over the list are of it.
 */
export class BillPages<B, S extends string, R extends Answer<B>> implements ReactiveController {
  st: 'loading' | 'ready' | 'error' = 'loading';
  filter: BillsFilter<S> = { state: '', q: '', month: '' };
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

  /** `beside`: how many pixels of the window are not rows of the list. */
  constructor(
    private host: ReactiveControllerHost & HTMLElement,
    private ask: (o: Partial<BillsFilter<S>> & { limit: number; offset: number }) => Promise<R>,
    private beside: number,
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

  /** `again`: in its place, so what the user is doing over the list stays. */
  async load(again = false): Promise<void> {
    window.clearTimeout(this.typing);
    const turn = ++this.turn;
    if (!again) this.st = 'loading';
    this.busy = true;
    this.host.requestUpdate();
    if (this.page === 1) this.rows = this.fits();
    const { rows, filter } = this;
    const at = (page: number) => this.ask({ ...filter, limit: rows, offset: (page - 1) * rows });
    try {
      const [first, all] = await Promise.all([at(this.page), filter.q || filter.month ? this.ask({ limit: 1, offset: 0 }) : null]);
      let shown = first;
      let page = this.page;
      if (turn === this.turn && !shown.items.length && shown.total) shown = await at((page = pageCount(shown.total, rows))); // there are fewer bills than before
      if (turn !== this.turn) return; // another answer is on its way
      Object.assign(this, { shown, page, whole: all ?? shown, st: 'ready' });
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
    this.typing = window.setTimeout(() => this.set({ q: q.trim() }), TYPING_MS);
  }
  go(page: number) {
    this.page = page;
    void this.load(true);
  }

  /** Every bill of the filter, for a file. */
  async all(): Promise<B[]> {
    const { filter } = this;
    const out: B[] = [];
    for (;;) {
      const { items, total } = await this.ask({ ...filter, limit: MOST, offset: out.length });
      out.push(...items);
      if (!items.length || out.length >= total) return out;
    }
  }

  /** On a desktop the rows that the window has room for, so that the page does not scroll. */
  private fits(): number {
    if (!this.lists.paged) return 200;
    return window.matchMedia(FIT_MQ).matches ? Math.min(100, Math.max(5, Math.floor((window.innerHeight - this.beside) / ROW_PX))) : 25;
  }
}

/** Under the list; nothing when every bill is on it. */
export const billPager = (l: { page: number; pages: number; go(page: number): void }) =>
  l.pages > 1 ? html`<sw-pager data-bill-pager style="align-self:flex-end" .page=${l.page} .pages=${l.pages} @page-change=${(e: CustomEvent<{ page: number }>) => l.go(e.detail.page)}></sw-pager>` : nothing;
