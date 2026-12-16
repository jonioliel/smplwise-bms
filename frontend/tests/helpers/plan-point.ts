import type { Locator, Page } from '@playwright/test';

/**
 * GATE-REDS-2660: the page pixels of a normalized plan point on a plan canvas (the canvas converts plan to host pixels itself), with the
 * point brought into the viewport first. The plan editor's page scrolls as a whole when its side column is taller than the screen (a long
 * inspector, the detect panel's rows, the setup banner of a fresh install above it), and a field filled or a button pressed in that column
 * scrolls the plan out of view. Playwright scrolls an element it clicks, but a press at coordinates lands where they are - above the
 * viewport, on nothing. Like a user, this scrolls the page so the point is in view; when it already is, nothing moves.
 */
export async function planPointInView(page: Page, canvas: Locator, p: readonly [number, number]): Promise<{ x: number; y: number }> {
  const read = async () => {
    const box = (await canvas.boundingBox())!;
    const s = await canvas.evaluate((el, q) => (el as unknown as { toScreen: (a: number, b: number) => { x: number; y: number } }).toScreen(q[0], q[1]), [p[0], p[1]] as [number, number]);
    return { x: box.x + s.x, y: box.y + s.y };
  };
  const pt = await read();
  const vh = page.viewportSize()?.height ?? 0;
  if (!vh || (pt.y >= 8 && pt.y <= vh - 8)) return pt;
  // the nearest scrolling ancestor, across shadow roots (the shell's main), else the window
  await canvas.evaluate((el, dy) => {
    let n: Element | null = el;
    while (n) {
      const cs = getComputedStyle(n);
      if ((cs.overflowY === 'auto' || cs.overflowY === 'scroll') && n.scrollHeight > n.clientHeight) {
        n.scrollBy({ top: dy, behavior: 'instant' });
        return;
      }
      n = n.parentElement ?? ((n.getRootNode() as ShadowRoot).host ?? null);
    }
    window.scrollBy({ top: dy, behavior: 'instant' });
  }, pt.y - vh / 2);
  return read();
}
