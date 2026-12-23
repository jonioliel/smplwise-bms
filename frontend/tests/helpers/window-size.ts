import type { Page } from '@playwright/test';

/**
 * FLAKY-TENANTS-2790: a changed window, measured once the page knows of it, and seen as the user sees it.
 *
 * `page.setViewportSize` returns when the browser has the new size, not when the page was told of it. On a loaded machine the page ran 19
 * frames at the new size before the browser told it (the resize event, the observers), all of them alike: a measurement that waited until
 * the layout "stood still for six frames" read the layout of the old size.
 */

/** Wait until the browser has told the page's observers of the size the shell's scroller has now. An observer is always told once after it
 * starts to watch, and after the observers that watched before it - so the screen that fits itself by its size was told too. */
export async function sizeTold(page: Page): Promise<void> {
  await page.evaluate(() => new Promise<void>((done) => {
    const main = document.querySelector('sw-app')?.shadowRoot?.querySelector('main');
    if (!main) return done();
    const ro = new ResizeObserver(() => {
      ro.disconnect();
      done();
    });
    ro.observe(main, { box: 'border-box' });
  }));
}

/**
 * From now on, every size of the window at which a painted frame scrolled inside the shell: `1280x720: 5 px in 1 frame`. The browser tells
 * of a size after the layout and before the paint, so what the next frame finds at that size is what was painted (while the test changes
 * nothing but the window).
 */
export async function watchPainted(page: Page): Promise<{ scrolled: () => Promise<string[]> }> {
  await page.evaluate(() => {
    const main = document.querySelector('sw-app')?.shadowRoot?.querySelector('main') as HTMLElement;
    const seen = new Map<string, { px: number; frames: number }>();
    (window as unknown as { swPainted: typeof seen }).swPainted = seen;
    const size = () => `${main.offsetWidth}x${main.offsetHeight}`;
    let told = '';
    new ResizeObserver(() => { told = size(); }).observe(main, { box: 'border-box' });
    const look = () => {
      requestAnimationFrame(look);
      const now = size();
      const px = main.scrollHeight - main.clientHeight;
      if (now !== told || px <= 0) return;
      const was = seen.get(now);
      seen.set(now, { px: Math.max(px, was?.px ?? 0), frames: (was?.frames ?? 0) + 1 });
    };
    requestAnimationFrame(look);
  });
  return {
    scrolled: () => page.evaluate(() => [...(window as unknown as { swPainted: Map<string, { px: number; frames: number }> }).swPainted]
      .map(([size, s]) => `${size}: ${s.px} px in ${s.frames} frame${s.frames === 1 ? '' : 's'}`)),
  };
}
