import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hostContextSupported, rtlContext, shadowRootsAbove, type DirNode } from '../src/components/dir-context';

// RTL-CHEVRON-2600: sw-icon mirrored its chevrons only through `:host-context([dir='rtl'])`, which Safari (WebKit) and Firefox do not
// support - the pager arrows of an iPad kiosk pointed the wrong way. The pure rule of the fallback, no browser page:
//   npx playwright test -c playwright.unit.config.ts tests/unit-rtl-chevron-2600.spec.ts
// The browsers themselves: tests/unit-rtl-chevron-page-2600.spec.ts.

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src');

/** A fake element / shadow root / document: just what rtlContext and shadowRootsAbove read. */
function el(dir: string | null, parent: DirNode | null = null): DirNode {
  return { nodeType: 1, parentNode: parent, getAttribute: (n: string) => (n === 'dir' ? dir : null) };
}
function shadow(host: DirNode): DirNode {
  return { nodeType: 11, parentNode: null, host };
}
const doc = (): DirNode => ({ nodeType: 9, parentNode: null });

test.describe('rtlContext = what :host-context([dir=rtl]) matches', () => {
  test('an ancestor with dir="rtl" (the html element of a Hebrew page)', () => {
    const html = el('rtl', doc());
    const icon = el(null, el(null, el(null, html)));
    expect(rtlContext(icon)).toBe(true);
    expect(rtlContext(el(null, el('ltr', doc())))).toBe(false);
    expect(rtlContext(el(null, el(null, doc())))).toBe(false);
  });
  test('the host itself counts (as :host-context does)', () => {
    expect(rtlContext(el('rtl', doc()))).toBe(true);
  });
  test('across shadow roots: a shadow root leads to its host (sw-icon inside sw-pager inside a screen)', () => {
    const html = el('rtl', doc());
    const screenHost = el(null, el(null, html));
    const pagerHost = el(null, el(null, shadow(screenHost)));
    const icon = el(null, el(null, shadow(pagerHost)));
    expect(rtlContext(icon)).toBe(true);
    const ltrHtml = el('ltr', doc());
    const island = el('rtl', ltrHtml);   // an RTL block on an English page
    expect(rtlContext(el(null, shadow(el(null, island))))).toBe(true);
    expect(rtlContext(el(null, shadow(el(null, ltrHtml))))).toBe(false);
  });
  test('ANY rtl ancestor, as Chromium matched it: an LTR island inside a Hebrew page still mirrors (no visual change in Chromium)', () => {
    const icon = el(null, el('ltr', el(null, el('rtl', doc()))));
    expect(rtlContext(icon)).toBe(true);
  });
  test('the attribute value as a [dir=rtl] selector reads it: ASCII case-insensitive, not trimmed; other values do not count', () => {
    expect(rtlContext(el('RTL', doc()))).toBe(true);
    expect(rtlContext(el('Rtl', doc()))).toBe(true);
    expect(rtlContext(el(' rtl', doc()))).toBe(false);
    expect(rtlContext(el('auto', doc()))).toBe(false);
    expect(rtlContext(el('', doc()))).toBe(false);
  });
  test('nothing / a detached node / a node whose `host` is not a shadow host (an <a> element) -> false, no throw', () => {
    expect(rtlContext(null)).toBe(false);
    expect(rtlContext(el(null))).toBe(false);
    const anchorLike = { nodeType: 1, parentNode: null, host: 'example.com' as unknown as DirNode, getAttribute: () => null };
    expect(rtlContext(anchorLike)).toBe(false);
  });
});

test.describe('the feature test and the watched roots', () => {
  test('hostContextSupported: true only when CSS.supports says so', () => {
    expect(hostContextSupported({ supports: (q: string) => q === 'selector(:host-context(*))' })).toBe(true);
    expect(hostContextSupported({ supports: () => false })).toBe(false);
    expect(hostContextSupported({})).toBe(false);
    expect(hostContextSupported(undefined)).toBe(false);
    expect(hostContextSupported({ supports: () => { throw new SyntaxError('selector() unknown'); } })).toBe(false);
  });
  test('hostContextSupported() in Node (no CSS global): false, never a throw', () => {
    expect(hostContextSupported()).toBe(false);
  });
  test('shadowRootsAbove: every shadow root on the way up, nearest first', () => {
    const html = el('rtl', doc());
    const outer = shadow(el(null, el(null, html)));
    const inner = shadow(el(null, el(null, outer)));
    const icon = el(null, el(null, inner));
    expect(shadowRootsAbove(icon)).toEqual([inner, outer]);
    expect(shadowRootsAbove(el(null, html))).toEqual([]);
  });
});

test.describe('sw-icon wiring', () => {
  const src = readFileSync(path.join(SRC, 'components/sw-icon.ts'), 'utf8');
  test('Chromium keeps the :host-context rule; the fallback rule is a rule of its own on data-rtl', () => {
    expect(src).toMatch(/:host-context\(\[dir='rtl'\]\) svg\[data-dir\] \{\s*transform: scaleX\(-1\);\s*\}/);
    expect(src).toMatch(/:host\(\[data-rtl\]\) svg\[data-dir\] \{\s*transform: scaleX\(-1\);\s*\}/);
    // never one selector list: an engine that does not know :host-context would drop the whole rule
    expect(src).not.toMatch(/:host-context\([^)]*\)[^{]*,\s*:host\(\[data-rtl\]\)/);
    expect(src).not.toMatch(/:host\(\[data-rtl\]\)[^{]*,\s*:host-context/);
  });
  test('the fallback runs only where :host-context is missing; connect computes, disconnect stops following', () => {
    expect(src).toContain('const HOST_CONTEXT = hostContextSupported();');
    expect(src).toMatch(/connectedCallback\(\) \{\s*super\.connectedCallback\(\);\s*if \(HOST_CONTEXT\) return;\s*this\.syncDir\(\);\s*watchDir\(this, this\);/);
    expect(src).toMatch(/disconnectedCallback\(\) \{\s*super\.disconnectedCallback\(\);\s*if \(!HOST_CONTEXT\) unwatchDir\(this\);/);
    expect(src).toContain("this.toggleAttribute('data-rtl', rtlContext(this as unknown as DirNode));");
  });
  test('only the two directional glyphs carry data-dir', () => {
    expect(src).toContain("const directional = this.name === 'chevron' || this.name === 'chevronBack';");
  });
});
