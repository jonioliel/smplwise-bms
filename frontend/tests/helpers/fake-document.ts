// A small fake document for node unit specs that draw a part of the residents' page (src/resident/dom.ts `h`, `icon`) without a browser:
// elements with attributes, listeners and children, text nodes, and `document.querySelector` for the last `[name="value"]` of a selector
// inside the root the spec shows. Not a DOM: only what the residents' page parts use. TENANTS-COMMITTEE-BUILDING-PICKER-2750 (security
// review P1, P3/FM9); the same shape as the fake inside unit-resident-committee-photos-revoke-2750.spec.ts.

export class FakeNode {
  parentNode: FakeEl | null = null;
  get textContent(): string { return ''; }
  remove(): void {
    const p = this.parentNode;
    if (!p) return;
    p.childNodes.splice(p.childNodes.indexOf(this), 1);
    this.parentNode = null;
  }
}

export class FakeText extends FakeNode {
  constructor(readonly data: string) { super(); }
  override get textContent(): string { return this.data; }
}

export class FakeEl extends FakeNode {
  childNodes: FakeNode[] = [];
  readonly attrs = new Map<string, string>();
  readonly listeners = new Map<string, Array<(e: unknown) => void>>();
  className = '';
  src = '';
  alt = '';
  decoding = '';
  value = '';
  constructor(readonly tagName: string) { super(); }
  setAttribute(k: string, v: string): void { this.attrs.set(k, String(v)); }
  getAttribute(k: string): string | null { return this.attrs.get(k) ?? null; }
  removeAttribute(k: string): void { this.attrs.delete(k); }
  addEventListener(type: string, fn: (e: unknown) => void): void { this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]); }
  appendChild<T extends FakeNode>(c: T): T {
    c.remove();
    c.parentNode = this;
    this.childNodes.push(c);
    return c;
  }
  append(...cs: Array<FakeNode | string>): void { for (const c of cs) this.appendChild(typeof c === 'string' ? new FakeText(c) : c); }
  replaceChildren(...cs: Array<FakeNode | string>): void {
    for (const c of this.childNodes) c.parentNode = null;
    this.childNodes = [];
    this.append(...cs);
  }
  get firstElementChild(): FakeEl | null { return (this.childNodes.find((c) => c instanceof FakeEl) as FakeEl | undefined) ?? null; }
  override get textContent(): string { return this.childNodes.map((c) => c.textContent).join(''); }
  focus(): void {}
  /** every element below this one, in document order */
  all(): FakeEl[] {
    return this.childNodes.flatMap((c) => (c instanceof FakeEl ? [c, ...c.all()] : []));
  }
  /** this element and every element below it with the attribute (and value, when given) */
  having(name: string, value?: string): FakeEl[] {
    return [this, ...this.all()].filter((el) => (value === undefined ? el.attrs.has(name) : el.getAttribute(name) === value));
  }
  /** fires the element's listeners of one event type, as a browser would for a press or a typed value */
  fire(type: string, extra: Record<string, unknown> = {}): void {
    for (const fn of this.listeners.get(type) ?? []) fn({ target: this, preventDefault() {}, ...extra });
  }
}

/** Puts the fake document in place of `document` while a spec draws; `show` names the root that querySelector searches. */
export function fakeDocument(): { show(root: FakeEl | null): void; restore(): void } {
  let shown: FakeEl | null = null;
  const before = (globalThis as { document?: unknown }).document;
  (globalThis as { document?: unknown }).document = {
    createElement: (tag: string) => new FakeEl(tag),
    createElementNS: (_ns: string, tag: string) => new FakeEl(tag),
    createTextNode: (text: string) => new FakeText(text),
    querySelector: (selector: string) => {
      const parts = [...selector.matchAll(/\[([a-z-]+)(?:="([^"]*)")?\]/g)];
      const last = parts[parts.length - 1];
      return last && shown ? shown.having(last[1], last[2])[0] ?? null : null;
    },
    adoptedStyleSheets: [] as unknown[],
  };
  return {
    show: (root) => { shown = root; },
    restore: () => { (globalThis as { document?: unknown }).document = before; },
  };
}
