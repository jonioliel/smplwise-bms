import type { ReactiveController, ReactiveControllerHost } from 'lit';

/**
 * ALARM-FOLLOWUPS-2641: the room of the incident pill on the first row ("אירוע פעיל", or "אירוע חדש · מעבר" while a jump waits).
 *
 * The pill hangs beside the floating corner, outside the corner's own box, and every reserve of that row (the tab rows' end padding,
 * --sw-float-reserve of the page title, --sw-corner-extra of the notice lines) was written for the corner alone - so the pill lay over
 * whatever stood there: the last tabs of the investigate strip at 1024 px, the settings strip at every width. Its width is not a constant
 * (one incident or "{n} אירועים פעילים", two languages, the logos that push it aside), so it is measured: while a pill is drawn the host
 * carries `data-evpill` and --sw-pill-end, the distance from the shell's end edge to the pill's far edge and a gap (--sw-s-2); the rows
 * read it (sw-app styles, next to each corner reserve). With no pill there is neither, and nothing of the layout changes.
 *
 * Measured by a ResizeObserver on the pill and on the corner's row alone: it answers for a pill that was drawn, replaced or re-worded, for
 * a logo that loaded and for the 1200 px boundary where the jump pill keeps only its dot - after the frame's layout and before its paint,
 * so the row is never shown under the pill first, and a render of the shell never has to lay the page out to ask.
 */
export class PillReserve implements ReactiveController {
  private ro: ResizeObserver | null = null;
  private pill: HTMLElement | null = null;

  constructor(private readonly host: ReactiveControllerHost & HTMLElement & { readonly renderRoot: ParentNode }) {
    host.addController(this);
  }

  hostDisconnected(): void {
    this.ro?.disconnect();
    this.ro = null;
    this.pill = null;
  }

  /** After a render of the shell: follow the pill that is drawn now. */
  sync(): void {
    const pill = this.host.renderRoot.querySelector<HTMLElement>('.evpill');
    if (pill !== this.pill) {
      this.ro?.disconnect();
      this.ro = null;
      this.pill = pill;
      if (!pill) this.clear();
      else {
        this.ro = new ResizeObserver(() => this.measure());
        this.ro.observe(pill);
        if (pill.parentElement) this.ro.observe(pill.parentElement); // the corner's row: the pill hangs at its far edge
      }
    }
  }

  private clear(): void {
    this.host.removeAttribute('data-evpill');
    this.host.style.removeProperty('--sw-pill-end');
  }

  private measure(): void {
    const { host, pill } = this;
    const p = pill?.getBoundingClientRect();
    if (!p?.width) return this.clear(); // the corner is not drawn here
    host.toggleAttribute('data-evpill', true);
    const h = host.getBoundingClientRect();
    const far = getComputedStyle(host).direction === 'rtl' ? p.right - h.left : h.right - p.left;
    const value = `calc(${Math.ceil(far)}px + var(--sw-s-2))`;
    if (host.style.getPropertyValue('--sw-pill-end') !== value) host.style.setProperty('--sw-pill-end', value);
  }
}
