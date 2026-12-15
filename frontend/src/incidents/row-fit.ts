import type { ReactiveController, ReactiveControllerHost } from 'lit';

interface RowFitOptions {
  /** The box whose content must end inside it. */
  box: () => HTMLElement | null | undefined;
  /** The rows of the page on screen (a table's rows sit inside its shadow root). */
  rows: () => HTMLElement[];
  /** The page on screen, and how to move to another one. */
  page: () => number;
  setPage: (page: number) => void;
  /** What the rows wait for before they can be measured (a sw-table's own update). */
  ready?: () => Promise<unknown> | undefined;
}

/**
 * ALARM-STATS-2670: how many rows one page of a list holds, measured. A control screen never scrolls (owner rule), so its lists are split
 * into pages. The rows of a page are first guessed from the window's height (api/incidents.ts `queuePerPage`, api/incident-stats.ts
 * `statsPerPage`), but the lines around a list wrap to as many lines as their words need (a long name, the warnings of a partial period),
 * a touch screen draws taller rows and taller buttons, and a font may be wider. So after every layout the box that must hold the list is
 * measured: while its content runs past its bottom edge, the page holds fewer rows - never fewer than one, never a cut row - and the
 * first row of the page stays on the page, so no row is skipped between two pages. What the measure took away is kept until `reset()`
 * (the window's size, or the lines around the list, changed), so a live update of the rows never makes the page jump.
 */
export class RowFit implements ReactiveController {
  private cut = 0;
  private per = 1;
  private raf = 0;

  constructor(private readonly host: ReactiveControllerHost & { readonly isUpdatePending?: boolean }, private readonly o: RowFitOptions) {
    host.addController(this);
  }

  /** The rows one page holds: the guess, less what the measure took away. */
  take(guess: number): number {
    this.per = Math.max(1, guess - this.cut);
    return this.per;
  }

  /** Measure again from the guess. */
  reset(): void {
    this.cut = 0;
  }

  hostUpdated(): void {
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(() => void this.fit());
  }

  hostDisconnected(): void {
    cancelAnimationFrame(this.raf);
  }

  private async fit(): Promise<void> {
    const per = this.per;
    await this.o.ready?.();
    if (this.host.isUpdatePending || per !== this.per) return; // a render is on its way: it measures again
    const box = this.o.box();
    if (!box || per <= 1) return;
    const over = box.scrollHeight - box.clientHeight;
    if (over <= 1) return;
    const rows = this.o.rows();
    if (!rows.length) return;
    const rowH = Math.max(1, ...rows.map((r) => r.offsetHeight));
    const next = Math.max(1, Math.min(rows.length, per) - Math.ceil(over / rowH));
    if (next >= per) return;
    this.o.setPage(Math.floor(((this.o.page() - 1) * per) / next) + 1);
    this.cut += per - next;
    this.host.requestUpdate();
  }
}
