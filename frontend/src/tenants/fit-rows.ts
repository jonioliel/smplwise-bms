import type { ReactiveController, ReactiveControllerHost } from 'lit';
import { scrollParentOf } from '../screens/devices-shared';

/**
 * UNIT-TYPES-2780: how many rows a paged list shows, by the height the screen is given (a control screen never scrolls). Drawn with the
 * most rows (`cap`), measured in the next frame before it is painted, and shortened by the rows that do not fit, never under `min`. Only
 * ever shorter until the screen's size or `key` (what else is drawn beside the list) changes; then it starts again from the most.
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
    private read: { cap: () => number; min: number; row: () => number; key: () => string },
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
    const sc = scrollParentOf(this.host);
    if (!sc || this.busy || !this.host.getClientRects().length) return;
    if (this.watched !== sc) {
      this.ro?.disconnect();
      this.ro?.observe(sc);
      this.watched = sc;
    }
    this.busy = true;
    try {
      const box = sc.getBoundingClientRect();
      const of = `${Math.round(box.width)}x${Math.round(box.height)}|${this.read.key()}`;
      if (of !== this.of) {
        this.of = of;
        await this.set(this.read.cap());
      }
      for (let i = 0; i < 4; i++) {
        const over = sc.scrollHeight - sc.clientHeight;
        const row = this.read.row();
        if (over <= 0 || row <= 0 || this.rows <= this.read.min) break;
        await this.set(Math.max(this.read.min, this.rows - Math.ceil(over / row)));
      }
    } finally {
      this.busy = false;
    }
  }

  private async set(rows: number) {
    if (rows === this.rows) return;
    this.rows = rows;
    this.host.requestUpdate();
    await this.host.updateComplete;
  }
}
