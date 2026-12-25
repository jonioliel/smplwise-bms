import type { ReactiveController, ReactiveControllerHost } from 'lit';

type DocumentsLayout = 'wide' | 'mid' | 'phone';
/** The room (px) under which the screen shows one thing at a time. */
export const PHONE_BELOW = 640;

/**
 * DOCUMENTS-OFFICE-2820: a control screen never scrolls, so every list of the documents screen shows exactly the rows its box holds and
 * turns the rest by pages. A box is an element with `data-fit="<name>"`; it is measured after each drawing and whenever the screen's room
 * changes (`per(name)`). `layout` is the room the screen was given, not the window: beside an open rail a tablet is as narrow as a phone.
 */
export class DocumentsFit implements ReactiveController {
  layout: DocumentsLayout = 'wide';
  private readonly rooms = new Map<string, number>();
  private readonly crowded = new Set<string>();
  private ro: ResizeObserver | null = null;
  private frame = 0;

  constructor(private readonly host: ReactiveControllerHost & HTMLElement & { renderRoot: HTMLElement | DocumentFragment }) {
    host.addController(this);
  }

  hostConnected() {
    this.ro = new ResizeObserver(([e]) => {
      const w = e?.contentRect.width ?? 0;
      if (!w) return;
      const next: DocumentsLayout = w < PHONE_BELOW ? 'phone' : w < 1080 ? 'mid' : 'wide';
      if (next !== this.layout) {
        this.layout = next;
        this.relax();
        this.host.requestUpdate();
      }
      this.measure();
    });
    this.ro.observe(this.host);
  }

  hostDisconnected() {
    this.ro?.disconnect();
    this.ro = null;
    cancelAnimationFrame(this.frame);
  }

  hostUpdated() {
    this.host.dataset['layout'] = this.layout;
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => this.measure()); // the pager draws itself a moment later and takes room from the rows
  }

  /** How many rows the box holds; `first` until it was measured. */
  per(name: string, first = 3): number {
    return this.rooms.get(name) ?? first;
  }

  /** The box had no room for two of its rows, so its neighbours give some of theirs. It stays so until `relax()`, or the two would keep trading places. */
  tight(name: string): boolean {
    return this.crowded.has(name);
  }

  /** Another document, or another width: everything gets its full room again. */
  relax() {
    this.crowded.clear();
  }

  private measure() {
    let changed = false;
    for (const box of this.host.renderRoot.querySelectorAll<HTMLElement>('[data-fit]')) {
      const row = box.firstElementChild as HTMLElement | null;
      const name = box.dataset['fit'] ?? '';
      if (!row?.offsetHeight) continue;
      const gap = Number.parseFloat(getComputedStyle(box).rowGap) || 0;
      if (Number(box.dataset['of']) > 1 && box.clientHeight < 2 * row.offsetHeight + gap && !this.crowded.has(name)) {
        this.crowded.add(name);
        changed = true;
      }
      if (!box.clientHeight) continue;
      const n = Math.max(1, Math.floor((box.clientHeight + gap) / (row.offsetHeight + gap)));
      if (this.rooms.get(name) === n) continue;
      this.rooms.set(name, n);
      changed = true;
    }
    if (changed) this.host.requestUpdate();
  }
}
