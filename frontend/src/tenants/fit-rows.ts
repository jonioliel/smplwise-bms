import type { ReactiveController, ReactiveControllerHost } from 'lit';
import { scrollParentOf } from '../screens/devices-shared';

/**
 * UNIT-TYPES-2780: how many rows a paged list shows, by the height the screen is given (a control screen never scrolls). Drawn with the
 * most rows (`cap`), measured in the next frame before it is painted, and shortened by the rows that do not fit, never under `min`. Only
 * ever shorter until the screen's size or `key` (what else is drawn beside the list) changes; then it starts again from the most.
 *
 * RESULTS-FIT-2830: a list that is held inside a panel of its own (`flex: 1; min-block-size: 0`, its pager under it) does not make the page
 * taller; its last rows lie under the pager. `box` names that panel, whose size does not follow the rows, and the list; null = not drawn, or
 * the long lists scroll. `changed` tells a list that is read from the server page by page. `room` is how many rows such a panel has the height
 * for: a new height starts from it and not from the most, whose rows are not here and would have to be read only to be dropped.
 */
export class FitRows implements ReactiveController {
  rows: number;
  private of = '';
  private frame = 0;
  private busy = false;
  private ro: ResizeObserver | null = null;
  private watched: Element | null = null;

  constructor(
    private host: ReactiveControllerHost & HTMLElement,
    private read: { cap: () => number; min: number; row: () => number; key: () => string; box?: () => { panel: Element; list: Element } | null; room?: () => number; changed?: () => void },
  ) {
    this.rows = read.cap();
    host.addController(this);
  }

  hostConnected() {
    if (typeof ResizeObserver === 'function') this.ro = new ResizeObserver(() => this.soon());
  }

  hostDisconnected() {
    this.ro?.disconnect();
    this.ro = this.watched = null;
    cancelAnimationFrame(this.frame);
  }

  hostUpdated() {
    this.soon();
  }

  private soon() {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => void this.measure());
  }

  private async measure() {
    const own = this.read.box?.();
    const sc = this.read.box ? own?.panel : scrollParentOf(this.host);
    const list = own?.list ?? sc;
    if (!sc || !list || this.busy || !sc.getClientRects().length || !this.host.getClientRects().length) return; // a panel that is folded away keeps its page
    if (this.watched !== sc) {
      this.ro?.disconnect();
      this.ro?.observe(sc);
      this.watched = sc;
    }
    this.busy = true;
    const before = this.rows;
    try {
      const box = sc.getBoundingClientRect();
      const of = `${Math.round(box.width)}x${Math.round(box.height)}|${this.read.key()}`;
      if (of !== this.of) {
        this.of = of;
        const room = this.read.changed ? (this.read.room?.() ?? 0) : 0;
        await this.set(room > 0 ? Math.max(this.read.min, Math.min(this.read.cap(), room)) : this.read.cap());
      }
      for (let i = 0; i < 4; i++) {
        const over = list.scrollHeight - list.clientHeight;
        const row = this.read.row();
        if (over <= 0 || row <= 0 || this.rows <= this.read.min) break;
        await this.set(Math.max(this.read.min, this.rows - Math.ceil(over / row)));
      }
    } finally {
      this.busy = false;
    }
    if (this.rows !== before) this.read.changed?.();
  }

  private async set(rows: number) {
    if (rows === this.rows) return;
    this.rows = rows;
    this.host.requestUpdate();
    await this.host.updateComplete;
  }
}

/** RESULTS-FIT-2830: the reads of a list with its pager under it, inside `panel` (selectors in the host's own root); null while the long lists scroll. */
export function rowsIn(host: HTMLElement, panel: string, list: string, paged: () => boolean) {
  const at = () => {
    const p = host.shadowRoot?.querySelector(panel);
    const l = p?.querySelector(list);
    return p && l && paged() ? { panel: p, list: l } : null;
  };
  const row = () => {
    const l = at()?.list;
    const a = l?.firstElementChild;
    return l && a ? a.getBoundingClientRect().height + gapOf(l) : 0;
  };
  return {
    box: at,
    row,
    room: () => {
      const l = at()?.list;
      const step = row();
      return l && step > 0 ? Math.floor((l.clientHeight + gapOf(l)) / step) : 0;
    },
  };
}

const gapOf = (list: Element) => parseFloat(getComputedStyle(list).rowGap) || 0;

/** RESULTS-FIT-2830: the page that shows row `first` (from 0). A list keeps the first row its reader went to, not a page number: whatever a
 * page holds meanwhile, the reader comes back to it. */
export const pageWith = (first: number, rows: number) => Math.floor(first / rows) + 1;

/** Whether what was read last already holds that page. */
export function isHere(read: { offset: number; total: number } | null, count: number, first: number, rows: number): boolean {
  const from = (pageWith(first, rows) - 1) * rows;
  return !!read && read.offset === from && count >= Math.min(rows, read.total - from);
}
