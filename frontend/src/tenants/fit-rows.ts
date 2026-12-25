import type { ReactiveController, ReactiveControllerHost } from 'lit';
import { scrollParentOf } from '../screens/devices-shared';

/**
 * UNIT-TYPES-2780: how many rows a paged list shows, by the height the screen is given (a control screen never scrolls). Drawn with the
 * most rows (`cap`), measured in the next frame before it is painted, and shortened by the rows that do not fit, never under `min`. Only
 * ever shorter until the screen's size or `key` (what else is drawn beside the list) changes; then it starts again from the most.
 *
 * RESULTS-FIT-2830: a list that is held inside a panel of its own (`flex: 1; min-block-size: 0`, its pager under it) does not make the page
 * taller; its last rows lie under the pager. `box` names that panel, whose size does not follow the rows, and the list; null = not drawn, or
 * the long lists scroll. `changed` tells a list that is read from the server page by page.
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
    private read: { cap: () => number; min: number; row: () => number; key: () => string; box?: () => { panel: Element; list: Element } | null; changed?: (rows: number, before: number) => void },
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
        await this.set(this.read.cap());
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
    if (this.rows !== before) this.read.changed?.(this.rows, before);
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
  return {
    box: at,
    row: () => {
      const [a, b] = at()?.list.children ?? [];
      return a ? (b ? b.getBoundingClientRect().top - a.getBoundingClientRect().top : a.getBoundingClientRect().height) : 0;
    },
  };
}
