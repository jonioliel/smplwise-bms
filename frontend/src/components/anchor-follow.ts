/**
 * STICKY-BAR-2582 (owner report 08.12: in the infrastructure and the security areas, scrolling left "the row of dropdowns fixed on the
 * screen and something there broke"): a list that lives in the top layer (sw-dropdown's popover, the recorded-days card) is placed ONCE,
 * in viewport coordinates, when it opens. The control that opened it sits in a scrolling page (the shell's <main>, a screen's own
 * scroller): when that page scrolled, the control moved away and the list stayed where it was - a detached panel hanging over the
 * content. `followAnchor` keeps such a list with its control: on every scroll of a container the control sits in (through shadow roots
 * and slots) and on a window resize it asks the owner to place the list again, and once the control has left the visible part of
 * those containers (or the window) it asks the owner to close it.
 */

/** The flat-tree parent: the slot an element is assigned to, else its parent, else (at a shadow root) the host. */
function flatParent(el: Element): Element | null {
  if (el.assignedSlot) return el.assignedSlot;
  if (el.parentElement) return el.parentElement;
  const root = el.getRootNode();
  return root instanceof ShadowRoot ? root.host : null;
}

/** Every container of `el` that scrolls or clips (overflow other than visible), nearest first, through shadow roots and slots. */
export function clippingAncestors(el: Element): Element[] {
  const out: Element[] = [];
  for (let node = flatParent(el); node; node = flatParent(node)) {
    if (node === document.documentElement || node === document.body) continue; // the window's own scroll is watched separately
    const cs = getComputedStyle(node);
    if (cs.display === 'contents') continue;
    if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') out.push(node);
  }
  return out;
}

/** Whether any part of `el` is inside the window and inside every clipping container in `clips`. */
export function anchorInView(el: Element, clips: readonly Element[]): boolean {
  if (!el.isConnected) return false;
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return false; // hidden (display: none somewhere above)
  const vw = document.documentElement.clientWidth || window.innerWidth;
  const vh = window.innerHeight;
  if (r.bottom <= 0 || r.top >= vh || r.right <= 0 || r.left >= vw) return false;
  for (const c of clips) {
    const b = c.getBoundingClientRect();
    if (r.bottom <= b.top || r.top >= b.bottom || r.right <= b.left || r.left >= b.right) return false;
  }
  return true;
}

/**
 * Watches the scroll of every container `anchor` sits in, the window's scroll and its resize, while a list anchored to it is open.
 * After each of them: `onLost()` when the anchor is out of view (or gone), else `onMove()` (place the list again). Scroll events come
 * at most once a frame, so the work is done at once, before the frame paints. Returns the function that stops watching.
 */
export function followAnchor(anchor: Element, onMove: () => void, onLost: () => void): () => void {
  const clips = clippingAncestors(anchor);
  let stopped = false;
  const check = () => {
    if (stopped) return;
    if (anchorInView(anchor, clips)) onMove();
    else onLost();
  };
  const opts: AddEventListenerOptions = { passive: true };
  for (const c of clips) c.addEventListener('scroll', check, opts);
  window.addEventListener('scroll', check, opts);
  window.addEventListener('resize', check, opts);
  return () => {
    if (stopped) return;
    stopped = true;
    for (const c of clips) c.removeEventListener('scroll', check);
    window.removeEventListener('scroll', check);
    window.removeEventListener('resize', check);
  };
}
