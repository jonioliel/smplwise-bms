/**
 * CALL-OVER-DRAWER-2820: the windows that would keep the incoming call out of reach, and the place inside them where its card goes.
 *
 * A modal `<dialog>` (sw-drawer, the automation editor) makes everything outside it inert, whatever its z-index, and a window in the browser's
 * top layer (sw-dialog, the player's panel) paints above every z-index and keeps Tab to itself. So the card of the call is moved INTO the window
 * that was opened last: it is seen, pressed and reached by the keyboard there, and the window - with a form half filled - stays as it was.
 *
 * No DOM at import time.
 */

/** Where the card goes in a window: the parent and the node it stands before (null: at the end). */
type Spot = [parent: Element, before: Node | null];

const WINDOWS: { owner: object; spot: () => Spot }[] = [];
const watchers = new Set<() => void>();

/** `owner` opened its window (say it after the window is shown), or closed it (null). */
export function coversCalls(owner: object, spot: (() => Spot) | null): void {
  const at = WINDOWS.findIndex((w) => w.owner === owner);
  if (at >= 0) WINDOWS.splice(at, 1);
  if (spot) WINDOWS.push({ owner, spot });
  else if (at < 0) return;
  watchers.forEach((w) => w());
}

/** Whether `node` is inside `root`, through shadow hosts and slots. */
function within(node: Node, root: Node): boolean {
  let n: Node | null = node;
  while (n && n !== root) n = (n as Element).assignedSlot ?? n.parentNode ?? (n as ShadowRoot).host ?? null;
  return n === root;
}

/** The window the card goes into (null: none covers it): the one opened last - never one that a modal window made inert, nor a `<dialog>` that
 * the browser closed by itself (its host may not have said so). */
export function callSpot(): Spot | null {
  const open = WINDOWS.map((w) => w.spot()).filter(([parent]) => parent.isConnected && !(parent instanceof HTMLDialogElement && !parent.open));
  const modal = open.filter(([parent]) => parent instanceof HTMLDialogElement).at(-1);
  return (modal ? open.filter(([parent]) => within(parent, modal[0])) : open).at(-1) ?? null;
}

export function onCallSpot(fn: () => void): () => void {
  watchers.add(fn);
  return () => void watchers.delete(fn);
}

/** The mark of the card while it is inside a window. */
export const IN_WINDOW = 'data-call-in-window';

/** Whether a key was pressed in a card that is inside a window: it is the call's, so it never answers or closes that window. */
export function callKey(e: object): boolean {
  return !!(e as Partial<Event>).composedPath?.().some((n) => (n as Partial<Element>).hasAttribute?.(IN_WINDOW));
}
