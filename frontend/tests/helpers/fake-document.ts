// A small fake document for node unit specs that draw a part of the residents' page (src/resident/dom.ts `h`, `icon`) without a browser.
// TENANTS-COMMITTEE-BUILDING-PICKER-2750 (security review P1, P3/FM9) brought it; RELEASE-2750-TRAIN builds it on helpers/mini-dom.ts
// (TENANTS-COMMITTEE-MODE-REDRAW-2750): committee mode keeps ONE section and patches it in place while it is on the page, so a spec's
// page must do what a browser does with nodes that stay - `show(root)` puts the root on the page (`isConnected`), and the node API a
// patch uses (`nodeType`, `getAttributeNames`, `insertBefore`, `contains`, `querySelector`, the focus) is mini-dom's. `all`, `having`
// and `fire` are the specs' own finders and presses. Not a DOM: only what the residents' page parts use.

import { MiniDocument, MiniElement } from './mini-dom';
import { keepGlobals } from './page-globals';

export class FakeEl extends MiniElement {
  /** every element below this one, in document order */
  all(): FakeEl[] {
    return this.childNodes.flatMap((c) => (c instanceof FakeEl ? [c, ...c.all()] : []));
  }
  /** this element and every element below it with the attribute (and value, when given) */
  having(name: string, value?: string): FakeEl[] {
    return [this, ...this.all()].filter((el) => (value === undefined ? el.hasAttribute(name) : el.getAttribute(name) === value));
  }
  /** fires the element's listeners of one event type, as a browser would for a press or a typed value */
  fire(type: string, extra: Record<string, unknown> = {}): void {
    this.dispatch(type, extra);
  }
}

class FakeDocument extends MiniDocument {
  /** the page is shown (committee-schedules.ts polls only while it is) */
  hidden = false;
  override createElement(tag: string): FakeEl { return new FakeEl(this, tag); }
  override createElementNS(_ns: string, tag: string): FakeEl { return new FakeEl(this, tag); }
  /** a part may listen to the page (`visibilitychange`); nothing fires it here */
  addEventListener(): void {}
}

/** Puts the fake document in place of `document` while a spec draws; `show` puts the root the page shows now on the page (null: none). */
export function fakeDocument(): { show(root: FakeEl | null): void; restore(): void } {
  const g = globalThis as { document?: unknown };
  const restore = keepGlobals('document');
  const doc = new FakeDocument();
  g.document = doc;
  return {
    show: (root) => { doc.body.replaceChildren(...(root ? [root] : [])); },
    restore,
  };
}
