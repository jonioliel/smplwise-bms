import type { ReactiveController, ReactiveControllerHost } from 'lit';

interface RowFitOptions {
  /** False while the list is not paged (the long lists scroll, `ui.long_lists`): every row is drawn and nothing is measured. */
  on?: () => boolean;
  /** The box whose content must end inside it. */
  box: () => HTMLElement | null | undefined;
  /** The rows of the page on screen (a table's rows sit inside its shadow root). */
  rows: () => HTMLElement[];
  /** The page on screen, and how to move to another one. */
  page: () => number;
  setPage: (page: number) => void;
  /** What the rows wait for before they can be measured (a sw-table's own update). */
  ready?: () => Promise<unknown> | undefined;
  /** The free height after the list, where more rows would go (`roomBetween`); without it the fit only takes rows away. */
  room?: () => number;
}

/** The free height between the bottom of `above` (the list) and the top of `below` (what follows it), less `gap`; 0 when one is missing. */
export function roomBetween(above: Element | null | undefined, below: Element | null | undefined, gap = 0): number {
  if (!above || !below) return 0;
  return below.getBoundingClientRect().top - above.getBoundingClientRect().bottom - gap;
}

/**
 * ALARM-STATS-2670: how many rows one page of a list holds, measured. A control screen never scrolls (owner rule), so its lists are split
 * into pages. The rows of a page are first guessed from the window's height (api/incidents.ts `queuePerPage`, api/incident-stats.ts
 * `statsPerPage`), but the lines around a list wrap to as many lines as their words need (a long name, the warnings of a partial period),
 * a touch screen draws taller rows and taller buttons, and a font may be wider. So after every layout the box that must hold the list is
 * measured: while its content runs past its bottom edge, the page holds fewer rows - never fewer than one, never a cut row - and the
 * first row of the page stays on the page, so no row is skipped between two pages. What the measure took away is kept until `reset()`
 * (the window's size, or the lines around the list, changed), so a live update of the rows never makes the page jump.
 * A measure taken before the layout settled (a font still loading, a table's second pass) can take too much; with `room` a full page gives
 * back the rows its free height holds. If a page that was given rows overflows, the rows are taken again and nothing more is given back
 * until the next reset, so the two steps cannot alternate. A layout that settles later changes no property of the host, so the box and the
 * rows on screen are watched too (ResizeObserver): when one of them changes its size, the page is measured again.
 */
export class RowFit implements ReactiveController {
  private cut = 0;
  private per = 1;
  /** Rows were given back since the last reset; `settled`: a page overflowed after that, so none are given back again until a reset. */
  private grew = false;
  private settled = false;
  /** The box and the rows being watched, and the height each had when last seen (the first report of an element only records it). */
  private watched: Element[] = [];
  private readonly heights = new WeakMap<Element, number>();
  private readonly ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver((entries) => {
    let changed = false;
    for (const e of entries) {
      const h = Math.round(e.contentRect.height);
      if (this.heights.has(e.target) && this.heights.get(e.target) !== h) changed = true;
      this.heights.set(e.target, h);
    }
    if (changed) this.schedule();
  });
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
    this.grew = false;
    this.settled = false;
  }

  hostUpdated(): void {
    this.schedule();
  }

  hostDisconnected(): void {
    cancelAnimationFrame(this.raf);
    this.ro?.disconnect();
    this.watched = [];
  }

  private schedule(): void {
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(() => void this.fit());
  }

  private watch(els: Element[]): void {
    if (!this.ro || (els.length === this.watched.length && els.every((e, i) => e === this.watched[i]))) return;
    this.ro.disconnect();
    this.watched = els;
    for (const e of els) this.ro.observe(e);
  }

  private async fit(): Promise<void> {
    const per = this.per;
    await this.o.ready?.();
    if (this.host.isUpdatePending || per !== this.per) return; // a render is on its way: it measures again
    const box = this.o.box();
    if (box && this.o.on && !this.o.on()) {
      delete box.dataset.fitCut;
      return;
    }
    const rows = this.o.rows();
    if (!box || !rows.length) return;
    this.watch([box, ...rows]);
    const rowH = Math.max(1, ...rows.map((r) => r.offsetHeight));
    const over = box.scrollHeight - box.clientHeight;
    let next = per;
    if (over > 1) {
      next = Math.max(1, Math.min(rows.length, per) - Math.ceil(over / rowH));
      if (next < per && this.grew) this.settled = true;
    } else if (this.cut > 0 && !this.settled && rows.length >= per && this.o.room) {
      next = Math.max(per, Math.min(per + this.cut, per + Math.floor(this.o.room() / rowH)));
      if (next > per) this.grew = true;
    }
    box.dataset.fitCut = String(this.cut + per - next); // the rows the measure took from the guess (the layout specs read it)
    if (next === per) return;
    this.o.setPage(Math.floor(((this.o.page() - 1) * per) / next) + 1);
    this.cut += per - next;
    this.host.requestUpdate();
  }
}
