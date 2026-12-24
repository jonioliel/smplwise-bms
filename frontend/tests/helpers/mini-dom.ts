// TENANTS-COMMITTEE-MODE-REDRAW-2750: a small document for node unit specs that need what a browser does with nodes that stay or go -
// element and text nodes, attributes in order, children (a node inserted elsewhere moves), `isConnected`, `contains`, listeners, a simple
// `querySelector` (tag, .class, [name] and [name="value"], descendants), the focus (`document.activeElement`: a focused node that leaves
// the document hands the focus to the body, as a browser does) and a log of every change made to a node that is in the document (what
// a drawing touched). Not a DOM: only what the residents' page parts use.

import { keepGlobals } from './page-globals';

export interface Change { kind: 'attr' | 'text' | 'child'; target: MiniNode; detail: string }

export class MiniNode {
  parentNode: MiniElement | null = null;
  constructor(readonly ownerDocument: MiniDocument, readonly nodeType: number, readonly nodeName: string) {}
  get nextSibling(): MiniNode | null {
    const p = this.parentNode;
    return p ? p.childNodes[p.childNodes.indexOf(this) + 1] ?? null : null;
  }
  get isConnected(): boolean {
    for (let n: MiniNode | null = this; n; n = n.parentNode) if (n === this.ownerDocument.documentElement) return true;
    return false;
  }
  get nodeValue(): string | null { return null; }
  set nodeValue(_v: string | null) { /* an element has none */ }
  get textContent(): string { return ''; }
  remove(): void { this.parentNode?.removeChild(this); }
}

export class MiniText extends MiniNode {
  private value: string;
  constructor(doc: MiniDocument, text: string) {
    super(doc, 3, '#text');
    this.value = text;
  }
  override get nodeValue(): string { return this.value; }
  override set nodeValue(v: string | null) {
    this.ownerDocument.note('text', this, `${this.value} -> ${v}`);
    this.value = v ?? '';
  }
  get data(): string { return this.value; }
  override get textContent(): string { return this.value; }
}

type Listener = (e: unknown) => void;

export class MiniElement extends MiniNode {
  childNodes: MiniNode[] = [];
  private readonly attrs = new Map<string, string>();
  private readonly listeners = new Map<string, Listener[]>();
  private typed: string | null = null;
  readonly tagName: string;
  constructor(doc: MiniDocument, tag: string) {
    super(doc, 1, tag.toUpperCase());
    this.tagName = tag.toUpperCase();
  }
  // ---------------------------------------------------------------- attributes
  getAttributeNames(): string[] { return [...this.attrs.keys()]; }
  getAttribute(k: string): string | null { return this.attrs.get(k) ?? null; }
  hasAttribute(k: string): boolean { return this.attrs.has(k); }
  setAttribute(k: string, v: string): void {
    this.ownerDocument.note('attr', this, `${k}=${v}`);
    this.attrs.set(k, String(v));
  }
  removeAttribute(k: string): void {
    if (!this.attrs.has(k)) return;
    this.ownerDocument.note('attr', this, `-${k}`);
    this.attrs.delete(k);
  }
  get className(): string { return this.getAttribute('class') ?? ''; }
  set className(v: string) { this.setAttribute('class', v); }
  /** a form control's value: what was typed into it, else its default (the attribute, or a text box's text) */
  get value(): string { return this.typed ?? this.getAttribute('value') ?? (this.tagName === 'TEXTAREA' ? this.textContent : ''); }
  set value(v: string) { this.typed = v; }
  // ---------------------------------------------------------------- children
  get firstChild(): MiniNode | null { return this.childNodes[0] ?? null; }
  get firstElementChild(): MiniElement | null { return (this.childNodes.find((c) => c instanceof MiniElement) as MiniElement | undefined) ?? null; }
  /** RESIDENT-FRAME-REDRAW-2760: the inquiries tab draws its list only when it has items (`childElementCount`) */
  get childElementCount(): number { return this.childNodes.filter((c) => c instanceof MiniElement).length; }
  override get textContent(): string { return this.childNodes.map((c) => c.textContent).join(''); }
  /** RESIDENT-BILLS-UI-2800: the page's own link writes its label this way (dom.ts `noticeLink`) */
  override set textContent(v: string) { for (const c of [...this.childNodes]) c.remove(); if (v) this.append(v); }
  appendChild<T extends MiniNode>(c: T): T { return this.insertBefore(c, null); }
  append(...cs: Array<MiniNode | string>): void {
    for (const c of cs) this.appendChild(typeof c === 'string' ? new MiniText(this.ownerDocument, c) : c);
  }
  insertBefore<T extends MiniNode>(c: T, ref: MiniNode | null): T {
    if (c.parentNode) c.parentNode.removeChild(c);
    const at = ref ? this.childNodes.indexOf(ref) : -1;
    if (at < 0) this.childNodes.push(c);
    else this.childNodes.splice(at, 0, c);
    c.parentNode = this;
    this.ownerDocument.note('child', this, `+${c.nodeName}`);
    return c;
  }
  removeChild<T extends MiniNode>(c: T): T {
    const i = this.childNodes.indexOf(c);
    if (i < 0) throw new Error('not a child');
    this.ownerDocument.note('child', this, `-${c.nodeName}`);
    const wasIn = c.isConnected;
    this.childNodes.splice(i, 1);
    c.parentNode = null;
    const doc = this.ownerDocument;
    if (wasIn && doc.activeElement && ((doc.activeElement as MiniNode) === c || (c instanceof MiniElement && c.contains(doc.activeElement)))) doc.activeElement = doc.body;
    return c;
  }
  replaceChildren(...cs: Array<MiniNode | string>): void {
    for (const c of [...this.childNodes]) this.removeChild(c);
    this.append(...cs);
  }
  contains(n: MiniNode | null): boolean {
    for (let x: MiniNode | null = n; x; x = x.parentNode) if (x === this) return true;
    return false;
  }
  // ---------------------------------------------------------------- events and focus
  addEventListener(type: string, fn: Listener): void {
    const list = this.listeners.get(type) ?? [];
    if (!list.includes(fn)) list.push(fn); // a browser adds the same listener once
    this.listeners.set(type, list);
  }
  listenerCount(type: string): number { return this.listeners.get(type)?.length ?? 0; }
  dispatch(type: string, extra: Record<string, unknown> = {}): void {
    const e = { type, target: this, currentTarget: this, preventDefault() {}, ...extra };
    for (const fn of [...(this.listeners.get(type) ?? [])]) fn(e);
  }
  click(): void {
    if (!this.hasAttribute('disabled')) this.dispatch('click');
  }
  focus(): void {
    if (this.isConnected && !this.hasAttribute('disabled')) this.ownerDocument.activeElement = this;
  }
  // ---------------------------------------------------------------- queries
  querySelectorAll(selector: string): MiniElement[] {
    const steps = selector.trim().split(/\s+/);
    const out: MiniElement[] = [];
    const walk = (el: MiniElement): void => {
      for (const c of el.childNodes) {
        if (!(c instanceof MiniElement)) continue;
        if (matchesPath(c, steps)) out.push(c);
        walk(c);
      }
    };
    walk(this);
    return out;
  }
  querySelector(selector: string): MiniElement | null { return this.querySelectorAll(selector)[0] ?? null; }
  /** RESIDENT-FRAME-REDRAW-2760: the nearest of this element and its ancestors that a simple selector (one step) matches */
  closest(selector: string): MiniElement | null {
    for (let n: MiniElement | null = this; n; n = n.parentNode) if (matchesOne(n, selector.trim())) return n;
    return null;
  }
}

function matchesOne(el: MiniElement, step: string): boolean {
  const tag = /^[a-z][a-z0-9]*/i.exec(step)?.[0];
  if (tag && el.tagName !== tag.toUpperCase()) return false;
  const classes = el.className.split(/\s+/);
  for (const m of step.matchAll(/\.([\w-]+)/g)) if (!classes.includes(m[1])) return false;
  for (const m of step.matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)) {
    if (!el.hasAttribute(m[1])) return false;
    if (m[2] !== undefined && el.getAttribute(m[1]) !== m[2]) return false;
  }
  return true;
}

function matchesPath(el: MiniElement, steps: string[]): boolean {
  if (!matchesOne(el, steps[steps.length - 1])) return false;
  let i = steps.length - 2;
  for (let p = el.parentNode; p && i >= 0; p = p.parentNode) if (matchesOne(p, steps[i])) i--;
  return i < 0;
}

export class MiniDocument {
  readonly documentElement: MiniElement;
  readonly body: MiniElement;
  activeElement: MiniElement | null;
  adoptedStyleSheets: unknown[] = [];
  readonly changes: Change[] = [];
  constructor() {
    this.documentElement = new MiniElement(this, 'html');
    this.body = new MiniElement(this, 'body');
    this.documentElement.appendChild(this.body);
    this.activeElement = this.body;
  }
  createElement(tag: string): MiniElement { return new MiniElement(this, tag); }
  createElementNS(_ns: string, tag: string): MiniElement { return new MiniElement(this, tag); }
  createTextNode(text: string): MiniText { return new MiniText(this, text); }
  querySelector(selector: string): MiniElement | null { return this.documentElement.querySelector(selector); }
  /** a change is logged only for a node in the document (building a fresh drawing off the page is not a change of the page) */
  note(kind: Change['kind'], target: MiniNode, detail: string): void {
    if (target.isConnected) this.changes.push({ kind, target, detail });
  }
}

/** Puts a new mini document in place of `document`; `restore` puts back whatever was there. */
export function installMiniDom(): { doc: MiniDocument; restore(): void } {
  const g = globalThis as { document?: unknown };
  const restore = keepGlobals('document');
  const doc = new MiniDocument();
  g.document = doc;
  return { doc, restore };
}
