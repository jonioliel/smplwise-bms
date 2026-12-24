import { test, expect } from '@playwright/test';
import { PageLookController } from '../src/design/page-look';
import { leavesNoGlobals } from './helpers/page-globals';

// SW-TOGGLE-LTR-2640 (theme / skin rules): PageLookController mirrors <html>'s data-theme / data-skin onto its host as
// data-page-theme / data-page-skin, so the calendars, sw-plan-3d and sw-wall key on :host([data-page-...]) instead of
// :host-context(html[...]) (Chromium only). Node only: a fake <html> and a fake MutationObserver (the module has no imports and touches
// no DOM global until a host connects). The CSS itself is checked in a browser by unit-page-look-css-2640.spec.ts.

type Listener = () => void;
const observers = new Set<FakeObserver>();

class FakeEl {
  private attrs = new Map<string, string>();
  constructor(private onChange?: (name: string) => void) {}
  getAttribute(n: string) {
    return this.attrs.get(n) ?? null;
  }
  hasAttribute(n: string) {
    return this.attrs.has(n);
  }
  setAttribute(n: string, v: string) {
    this.attrs.set(n, String(v));
    this.onChange?.(n);
  }
  removeAttribute(n: string) {
    if (this.attrs.delete(n)) this.onChange?.(n);
  }
}

class FakeObserver {
  target: unknown = null;
  filter: string[] = [];
  pending = false;
  constructor(private cb: Listener) {}
  observe(target: unknown, o: { attributes?: boolean; attributeFilter?: string[] }) {
    expect(o.attributes).toBe(true);
    this.target = target;
    this.filter = o.attributeFilter ?? [];
    observers.add(this);
  }
  disconnect() {
    observers.delete(this);
  }
  /** the microtask: deliver the queued records */
  deliver() {
    if (this.pending) {
      this.pending = false;
      this.cb();
    }
  }
}

const html = new FakeEl((name) => observers.forEach((o) => o.target === html && o.filter.includes(name) && (o.pending = true)));
const flush = () => [...observers].forEach((o) => o.deliver());

class FakeHost extends FakeEl {
  private ctl: { hostConnected(): void; hostDisconnected(): void }[] = [];
  addController(c: { hostConnected(): void; hostDisconnected(): void }) {
    this.ctl.push(c);
  }
  connect() {
    this.ctl.forEach((c) => c.hostConnected());
  }
  disconnect() {
    this.ctl.forEach((c) => c.hostDisconnected());
  }
}

function host() {
  const h = new FakeHost();
  new PageLookController(h as unknown as HTMLElement & { addController(c: unknown): void });
  return h;
}

// The fakes are this file's only: a worker runs the next spec file in the same Node process, and a `document` without a `style` left behind
// broke unit-palettes.spec.ts:253 there (design/look.ts writes <html>'s style as soon as a `document` exists). REPORTS-FLAKES-2641.
const FAKED = ['document', 'MutationObserver'] as const;
const before = new Map<string, PropertyDescriptor | undefined>();
test.beforeAll(() => {
  const g = globalThis as unknown as Record<string, unknown>;
  for (const k of FAKED) before.set(k, Object.getOwnPropertyDescriptor(globalThis, k));
  g.document = { documentElement: html };
  g.MutationObserver = FakeObserver;
});
test.afterAll(() => {
  for (const k of FAKED) {
    const was = before.get(k);
    if (was) Object.defineProperty(globalThis, k, was);
    else delete (globalThis as unknown as Record<string, unknown>)[k];
  }
});

test.describe.configure({ mode: 'serial' });

test('a host mirrors the page scheme and skin when it connects; an attribute <html> lacks is absent on the host', () => {
  html.setAttribute('data-theme', 'dark');
  html.removeAttribute('data-skin');
  const a = host();
  expect(a.getAttribute('data-page-theme')).toBeNull();
  a.connect();
  expect(a.getAttribute('data-page-theme')).toBe('dark');
  expect(a.hasAttribute('data-page-skin')).toBe(false);
  expect(observers.size).toBe(1);
  const [o] = observers;
  expect(o.target).toBe(html);
  expect([...o.filter].sort()).toEqual(['data-skin', 'data-theme']);
  a.disconnect();
  expect(observers.size).toBe(0);
});

test('a change on <html> reaches every connected host, never a disconnected one; a removed attribute is removed', () => {
  html.setAttribute('data-theme', 'light');
  html.setAttribute('data-skin', 'classic');
  const a = host();
  const b = host();
  const c = host();
  a.connect();
  b.connect();
  c.connect();
  expect(observers.size).toBe(1); // one shared observer
  c.disconnect();
  html.setAttribute('data-theme', 'dark');
  html.setAttribute('data-skin', 'bubble');
  flush();
  for (const h of [a, b]) {
    expect(h.getAttribute('data-page-theme')).toBe('dark');
    expect(h.getAttribute('data-page-skin')).toBe('bubble');
  }
  expect(c.getAttribute('data-page-theme')).toBe('light');
  expect(c.getAttribute('data-page-skin')).toBe('classic');
  html.removeAttribute('data-skin');
  flush();
  expect(a.hasAttribute('data-page-skin')).toBe(false);
  // another attribute of <html> is not watched
  html.setAttribute('data-rail', 'dark');
  expect([...observers].some((o) => o.pending)).toBe(false);
  a.disconnect();
  expect(observers.size).toBe(1);
  b.disconnect();
  expect(observers.size).toBe(0);
});

test('a host that reconnects reads the page as it is now', () => {
  html.setAttribute('data-theme', 'light');
  html.setAttribute('data-skin', 'tesla');
  const a = host();
  a.connect();
  a.disconnect();
  html.setAttribute('data-theme', 'dark');
  html.setAttribute('data-skin', 'soft');
  expect(a.getAttribute('data-page-theme')).toBe('light');
  a.connect();
  expect(a.getAttribute('data-page-theme')).toBe('dark');
  expect(a.getAttribute('data-page-skin')).toBe('soft');
  expect(observers.size).toBe(1);
  a.disconnect();
});

leavesNoGlobals();
