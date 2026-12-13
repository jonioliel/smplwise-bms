import { expect, type Page } from '@playwright/test';

/**
 * SW-TOGGLE-LTR-2640: where a sw-toggle draws its knob. The knob is the button's `::after`: it starts at the track's inline start
 * (`inset-inline-start`: the left edge in LTR, the right edge in RTL) and an ON switch moves it with a physical `translateX`. The box
 * below is that start moved by the computed transform, in px from the track's left edge.
 */
export type Knob = {
  /** data-id of the switch, or its index under the root */
  id: string;
  /** the button's CSS direction */
  dir: string;
  checked: boolean;
  /** track width */
  track: number;
  /** the knob's inset from the track's inline start (the same gap is expected at the inline end when ON) */
  start: number;
  left: number;
  right: number;
  /** the computed translateX of the knob */
  tx: number;
};

/** Every drawn sw-toggle under the element `root` selects (found through shadow roots): its light DOM and every open shadow root below it. */
export async function knobs(page: Page, root: string): Promise<Knob[]> {
  return page.evaluate((sel) => {
    const found: Element[] = [];
    const walk = (n: ParentNode) => {
      for (const el of Array.from(n.querySelectorAll('*'))) {
        if (el.localName === 'sw-toggle') found.push(el);
        else if (el.shadowRoot) walk(el.shadowRoot);
      }
    };
    // the root itself may sit inside a shadow root (a screen inside sw-app)
    const deep = (n: ParentNode): Element | null => {
      const hit = n.querySelector(sel);
      if (hit) return hit;
      for (const el of Array.from(n.querySelectorAll('*'))) {
        const inner = el.shadowRoot ? deep(el.shadowRoot) : null;
        if (inner) return inner;
      }
      return null;
    };
    const top = deep(document);
    if (top?.shadowRoot) walk(top.shadowRoot);
    if (top) walk(top);
    const out: Knob[] = [];
    found.forEach((el, i) => {
      const b = el.shadowRoot?.querySelector('button');
      if (!b) return;
      const r = b.getBoundingClientRect();
      if (r.width === 0) return; // not drawn (a closed tab, a hidden row)
      const dir = getComputedStyle(b).direction;
      const k = getComputedStyle(b, '::after');
      const w = parseFloat(k.inlineSize || k.width);
      const start = parseFloat(k.insetInlineStart);
      const tx = k.transform === 'none' ? 0 : new DOMMatrixReadOnly(k.transform).m41;
      const left = (dir === 'rtl' ? r.width - start - w : start) + tx;
      out.push({ id: el.getAttribute('data-id') ?? String(i), dir, checked: el.hasAttribute('checked'), track: r.width, start, left, right: left + w, tx });
    });
    return out;
  }, root);
}

/** Inside the track; ON at the inline end (the same gap as at the start), OFF at the inline start. */
export function expectKnobPlaced(k: Knob): void {
  const where = `${k.id} (${k.dir}, ${k.checked ? 'on' : 'off'}): knob ${k.left.toFixed(1)}..${k.right.toFixed(1)} in a ${k.track}px track`;
  expect(k.left, `${where} - past the track's left edge`).toBeGreaterThanOrEqual(-0.5);
  expect(k.right, `${where} - past the track's right edge`).toBeLessThanOrEqual(k.track + 0.5);
  const atLeft = Math.abs(k.left - k.start) < 0.5;
  const atRight = Math.abs(k.track - k.right - k.start) < 0.5;
  const atEnd = k.dir === 'rtl' ? atLeft : atRight;
  const atStart = k.dir === 'rtl' ? atRight : atLeft;
  expect(k.checked ? atEnd : atStart, `${where} - expected at the inline ${k.checked ? 'end' : 'start'}`).toBe(true);
}
