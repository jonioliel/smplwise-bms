/**
 * RTL-CHEVRON-2600: the reading direction of a shadow-DOM component in engines without `:host-context()`.
 *
 * sw-icon mirrors its directional glyphs (chevron, chevronBack) with `:host-context([dir='rtl'])`. Chromium supports that selector;
 * Safari (WebKit) and Firefox do not, so on an iPad kiosk the pager arrows pointed the wrong way. Where the selector is missing the
 * icon reflects the same rule into an attribute of its own (`data-rtl`) and styles `:host([data-rtl])`:
 *   - `rtlContext(el)` is the rule `:host-context([dir='rtl'])` applies - the element or any of its shadow-including ancestors (a
 *     shadow root's parent is its host) carries dir="rtl" (ASCII case-insensitive and untrimmed, as an HTML `dir` attribute selector matches);
 *   - it is computed when the icon connects and again whenever a `dir` attribute changes in the document or in any shadow root on the
 *     path of a watched icon (one shared MutationObserver, batched per microtask).
 * Chromium keeps the `:host-context` rule and never sets `data-rtl`: nothing changes there.
 * No DOM global is touched at import time (the node unit spec imports this module).
 */

/** The parts of a DOM node the walk reads (an Element, a ShadowRoot or the Document). */
export interface DirNode {
  nodeType?: number;
  parentNode: DirNode | null;
  host?: DirNode | null;
  getAttribute?: (name: string) => string | null;
}

const SHADOW_ROOT = 11; // Node.DOCUMENT_FRAGMENT_NODE: a fragment with a host is a shadow root

/** The next node up the shadow-including tree: the parent, else the host of a shadow root, else null. */
function up(n: DirNode): DirNode | null {
  if (n.parentNode) return n.parentNode;
  return n.nodeType === SHADOW_ROOT && n.host ? n.host : null;
}

/** True when `el` or one of its shadow-including ancestors has dir="rtl" - the match of `:host-context([dir='rtl'])` for a host `el`. */
export function rtlContext(el: DirNode | null): boolean {
  for (let n: DirNode | null = el; n; n = up(n)) {
    const d = typeof n.getAttribute === 'function' ? n.getAttribute('dir') : null;
    if (d !== null && d.toLowerCase() === 'rtl') return true;
  }
  return false;
}

/** The parts of the CSS namespace the feature test reads. */
interface CssLike {
  supports?: (conditionText: string) => boolean;
}

/** True when the engine understands `:host-context()` (Chromium). Unknown (no CSS.supports, or it throws): false - the fallback runs. */
export function hostContextSupported(css: CssLike | undefined = typeof CSS === 'undefined' ? undefined : CSS): boolean {
  try {
    return !!css && typeof css.supports === 'function' && css.supports('selector(:host-context(*))');
  } catch {
    return false;
  }
}

/** Shadow roots on the path from `el` up to the document (where a dir change can come from). */
export function shadowRootsAbove(el: DirNode | null): DirNode[] {
  const out: DirNode[] = [];
  for (let n: DirNode | null = el; n; n = up(n)) {
    if (!n.parentNode && n.nodeType === SHADOW_ROOT && n.host) out.push(n);
  }
  return out;
}

/** An element that follows the reading direction itself (sw-icon). */
interface DirFollower {
  syncDir(): void;
}

const followers = new Set<DirFollower>();
const watched = new WeakSet<object>();
let observer: MutationObserver | null = null;
let queued = false;

function flush(): void {
  queued = false;
  for (const f of followers) f.syncDir();
}

function observe(node: Node): void {
  if (!observer || watched.has(node)) return;
  watched.add(node);
  observer.observe(node, { attributes: true, attributeFilter: ['dir'], subtree: true });
}

/** Start following: `follower.syncDir()` runs again after any `dir` change in the document or in the shadow roots above `el`. */
export function watchDir(follower: DirFollower, el: Element): void {
  followers.add(follower);
  if (typeof MutationObserver === 'undefined' || typeof document === 'undefined') return;
  if (!observer) {
    observer = new MutationObserver(() => {
      if (queued) return;
      queued = true;
      queueMicrotask(flush);
    });
  }
  observe(document.documentElement);
  for (const root of shadowRootsAbove(el as unknown as DirNode)) observe(root as unknown as Node);
}

/** Stop following (disconnected). The observer stays for the others; it is cheap and only reads `dir` changes. */
export function unwatchDir(follower: DirFollower): void {
  followers.delete(follower);
}
