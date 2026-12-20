/**
 * TENANTS-COMMITTEE-MODE-REDRAW-2750: committee mode draws a screen again INTO the section it drew before. A gate answer (a screen's
 * read, a write's answer, a read again) used to redraw the whole page, so a press that started before the answer ended on a new button
 * and was lost, and the focus and an open confirm step went with the old nodes. `patch` makes the drawn tree look like a fresh drawing
 * of the same screen and touches only what differs: an attribute, a text, a child that came or went. A node that stays keeps its
 * identity (focus, a press under the finger, the caret in a text box) and takes the listeners of the node it is drawn as now
 * (dom.ts `takeListeners`), so the press runs the current handler, once. An identical answer changes nothing.
 * Children are matched by `data-key` when they carry one (a list's items, a screen's parts), else in order by kind (tag, no key).
 * A form control keeps the value typed into it (the attribute is its default, as when it was drawn). Imported by committee-mode.ts
 * only, so it is in that part and never in the page's entry.
 */
import { takeListeners } from './dom';

const keyOf = (n: Node): string | null => (n.nodeType === 1 ? (n as Element).getAttribute('data-key') : null);
const same = (a: Node, b: Node): boolean => a.nodeType === b.nodeType && a.nodeName === b.nodeName && keyOf(a) === keyOf(b);

/** Makes `old` look like `next` (both the same kind of node), changing only what differs. */
export function patch(old: Node, next: Node): void {
  if (old.nodeType !== 1) {
    if (old.nodeValue !== next.nodeValue) old.nodeValue = next.nodeValue;
    return;
  }
  const a = old as Element;
  const b = next as Element;
  for (const name of a.getAttributeNames()) if (!b.hasAttribute(name)) a.removeAttribute(name);
  for (const name of b.getAttributeNames()) {
    const v = b.getAttribute(name) ?? '';
    if (a.getAttribute(name) !== v) a.setAttribute(name, v);
  }
  takeListeners(a, b);
  children(a, b);
}

/** The children of `a` become those of `b`: a match is patched and stays where it is; the rest come or go. */
function children(a: Element, b: Element): void {
  const have = Array.from(a.childNodes);
  const keyed = new Map<string, Node>();
  const loose: Node[] = [];
  for (const n of have) {
    const k = keyOf(n);
    if (k === null) loose.push(n);
    else if (!keyed.has(k)) keyed.set(k, n);
  }
  const used = new Set<Node>();
  let at = 0;
  const want = Array.from(b.childNodes).map((w) => {
    let m: Node | undefined;
    const k = keyOf(w);
    if (k !== null) m = keyed.get(k);
    else {
      for (let j = at; j < loose.length; j++) {
        if (same(loose[j], w)) {
          m = loose[j];
          at = j + 1;
          break;
        }
      }
    }
    if (!m || used.has(m) || !same(m, w)) return w;
    used.add(m);
    patch(m, w);
    return m;
  });
  for (const n of have) if (!used.has(n)) a.removeChild(n);
  let ref: ChildNode | null = a.firstChild;
  for (const n of want) {
    if (n === ref) ref = n.nextSibling;
    else a.insertBefore(n, ref);
  }
}
