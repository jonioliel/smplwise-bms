import { expect, test, type Page } from '@playwright/test';
import { settlePage } from './pixel-settle';

// SETTLE-SHADOW-2630 (gate 2620r1 triage): settlePage() counted running animations with document.getAnimations() only, which never
// lists an animation inside a shadow root - so it could report "settled" while an sw-dialog (its @starting-style entrance lives in
// the dialog's shadow root) was still scaling in. It now counts every open shadow root's own animations too, nested ones included.
// A plain page built with setContent (no app, no server): runs in the node-only unit config.
//   npx playwright test -c playwright.unit.config.ts tests/unit-settle-shadow-2630.spec.ts

/** A host with an open shadow root two levels deep; `animate` starts `ms` of animation on the inner box (`iterations`). */
async function mount(page: Page) {
  await page.setContent(`<!doctype html><html><body>
    <outer-host></outer-host>
    <script>
      class InnerHost extends HTMLElement {
        constructor() { super(); this.attachShadow({ mode: 'open' }).innerHTML = '<div id="box" style="width:40px;height:40px;background:#08f"></div>'; }
      }
      class OuterHost extends HTMLElement {
        constructor() { super(); this.attachShadow({ mode: 'open' }).innerHTML = '<inner-host></inner-host>'; }
      }
      customElements.define('inner-host', InnerHost);
      customElements.define('outer-host', OuterHost);
    </script></body></html>`);
}

const startAnimation = (page: Page, ms: number, iterations: number) =>
  page.evaluate(
    ({ ms: d, iterations: n }) => {
      const box = document.querySelector('outer-host')!.shadowRoot!.querySelector('inner-host')!.shadowRoot!.getElementById('box')!;
      box.animate([{ transform: 'scale(0.96)' }, { transform: 'scale(1)' }], { duration: d, iterations: n });
    },
    { ms, iterations },
  );

/** Running animations inside the nested shadow root, and whether the document's own list sees any of them. */
const counts = (page: Page) =>
  page.evaluate(() => {
    const inner = document.querySelector('outer-host')!.shadowRoot!.querySelector('inner-host')!.shadowRoot!;
    return {
      shadow: inner.getAnimations().filter((a) => a.playState === 'running').length,
      document: document.getAnimations().filter((a) => a.playState === 'running').length,
    };
  });

test('a finite animation inside a nested shadow root holds settlePage until it has finished', async ({ page }) => {
  await mount(page);
  await startAnimation(page, 1500, 1);
  // the premise: the document's own list does not see it
  expect(await counts(page)).toEqual({ shadow: 1, document: 0 });
  const t0 = Date.now();
  await settlePage(page, { quietMs: 200, timeout: 10_000 });
  const took = Date.now() - t0;
  expect((await counts(page)).shadow, 'nothing is still animating when settlePage returns').toBe(0);
  expect(took, 'settlePage waited for the 1.5 s animation').toBeGreaterThanOrEqual(1200);
});

test('an endless animation inside a shadow root does not hold settlePage (only finite ones count)', async ({ page }) => {
  await mount(page);
  await startAnimation(page, 800, Infinity);
  const t0 = Date.now();
  await settlePage(page, { quietMs: 200, timeout: 10_000 });
  expect(Date.now() - t0, 'settled without waiting for the endless animation').toBeLessThan(5_000);
  expect((await counts(page)).shadow).toBe(1);
});
