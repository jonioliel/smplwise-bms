/**
 * RESIDENT-FRAME-REDRAW-2760 (from TENANTS-COMMITTEE-MODE-REDRAW-2750's committee-patch.ts, now in the page's entry): a part of the page
 * is drawn again INTO what it drew before. A full drawing on every answer (`me`, a language, a tab, a poll) lost a press that started
 * before the answer (it ended on a new button), and the focus, typed text and an open confirm step went with the old nodes. `patch`
 * makes the drawn tree look like a fresh drawing and touches only what differs: an attribute, a text, a child that came or went. A node
 * that stays keeps its identity (focus, a press under the finger, the caret) and takes the listeners of the node it is drawn as now
 * (dom.ts `takeListeners`), so a press runs the current handler, once. An identical drawing changes nothing.
 * Children are matched by `data-key` when they carry one (a list's items, a tab, a card), else in order by kind (tag, no key). A text box shows the text the drawing gives it (the page
 * keeps what is typed in its state): one emptied by a send is emptied, one being typed in is not touched.
 */
import { takeListeners } from './dom';

const keyOf = (n: Node): string | null => (n as Element).getAttribute?.('data-key') ?? null;
const same = (a: Node, b: Node): boolean => a.nodeName === b.nodeName && keyOf(a) === keyOf(b);

/** Makes `old` look like `next` (both the same kind of node), changing only what differs. */
export function patch(old: Node, next: Node): void {
  if (old.nodeType !== 1) {
    if (old.nodeValue !== next.nodeValue) old.nodeValue = next.nodeValue;
    return;
  }
  const a = old as HTMLInputElement;
  const b = next as HTMLInputElement;
  for (const name of a.getAttributeNames()) if (!b.hasAttribute(name)) a.removeAttribute(name);
  for (const name of b.getAttributeNames()) {
    const v = b.getAttribute(name)!;
    if (a.getAttribute(name) !== v) a.setAttribute(name, v);
  }
  takeListeners(a, b);
  // the children of `a` become those of `b`: a match is patched and stays; the rest come or go
  const have: (Node | null)[] = Array.from(a.childNodes);
  let at = 0;
  const want = Array.from(b.childNodes, (w) => {
    const loose = keyOf(w) === null;
    const i = have.findIndex((n, j) => n && same(n, w) && (!loose || j >= at));
    if (i < 0) return w;
    const m = have[i]!;
    have[i] = null;
    if (loose) at = i + 1;
    patch(m, w);
    return m;
  });
  for (const n of have) if (n) a.removeChild(n);
  let ref = a.firstChild;
  for (const n of want) {
    if (n === ref) ref = n.nextSibling;
    else a.insertBefore(n, ref);
  }
  if (/^(INPUT|TEXTAREA)$/.test(a.nodeName) && a.value !== b.value) a.value = b.value;
}
