import type { Page } from '@playwright/test';

/**
 * Wait until the page has really stopped changing, instead of sleeping for a fixed time and hoping the machine was fast enough.
 * A pixel spec compares the whole viewport with 0 (or a handful of) differing pixels, so a screenshot taken while a late fixture
 * answer, a lazily imported chunk, a web font or a Lit update is still on its way differs from the baseline - on a busy runner
 * the old fixed waits (400 / 500 / 900 ms) were simply too short.
 *
 * Before waiting, the font selection is re-resolved once (see the comment inside): a line's metrics must not depend on the order
 * the web-font subsets happened to arrive in.
 * Settled means, for `quietMs` of consecutive animation frames: fonts loaded, no image still loading, no Lit element with a pending
 * update (shadow roots included), no finite animation or transition running (the shadow roots' own included), and the element
 * count / document height unchanged.
 * The quiet window restarts whenever any of that moves, so it adapts to the load; `timeout` only bounds a page that never settles.
 */
export async function settlePage(page: Page, opts: { quietMs?: number; timeout?: number } = {}): Promise<void> {
  const { quietMs = 400, timeout = 20_000 } = opts;
  await page.evaluate(() => document.fonts.ready);
  await page.waitForLoadState('networkidle', { timeout }).catch(() => undefined);
  const settled = await page.evaluate(
    async ({ quietMs: quiet, timeout: limit }) => {
      // `roots` collects every open shadow root on the way: document.getAnimations() lists only the animations of the document's
      // own tree, never those inside a shadow root (an sw-dialog's @starting-style entrance, a Lit component's transition), so each
      // shadow root's own getAnimations() is counted as well (SETTLE-SHADOW-2630, gate 2620r1 triage)
      const walk = (root: ParentNode, out: Element[], roots: ShadowRoot[]): Element[] => {
        for (const el of Array.from(root.querySelectorAll('*'))) {
          out.push(el);
          const sr = (el as Element & { shadowRoot: ShadowRoot | null }).shadowRoot;
          if (sr) {
            roots.push(sr);
            walk(sr, out, roots);
          }
        }
        return out;
      };
      const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
      const finiteRunning = (a: Animation) => a.playState === 'running' && Number.isFinite(a.effect?.getTiming().iterations ?? 1);
      const snapshot = (): string => {
        const roots: ShadowRoot[] = [];
        const els = walk(document, [], roots);
        let pending = 0;
        let loading = 0;
        for (const el of els) {
          if ((el as Element & { isUpdatePending?: boolean }).isUpdatePending) pending++;
          if (el instanceof HTMLImageElement && !el.complete) loading++;
        }
        let animating = document.getAnimations().filter(finiteRunning).length;
        for (const sr of roots) animating += sr.getAnimations().filter(finiteRunning).length;
        return JSON.stringify([els.length, pending, loading, animating, document.documentElement.scrollHeight, document.fonts.status]);
      };
      // Re-resolve every font once all faces are in. Heebo ships as two unicode-range faces per weight (Hebrew, Latin) with
      // font-display: swap, and the order in which they arrive differs from one page load to the next. Text laid out before a face
      // arrived can keep the line metrics it was given then, so a line of Latin text (e.g. the "conflicts/list" caption on the
      // access-control status page) was painted 1 px higher or lower on about half of the loads - same layout boxes, same glyphs,
      // different baseline; the page then stays that way, so the screenshot retries never converge. Adding (and removing) a face
      // to document.fonts invalidates the font selection of the whole document, shadow roots included, and the next layout
      // measures every line with the faces that are now loaded - the same result whatever order they came in.
      if (document.fonts.status === 'loaded') {
        const nudge = new FontFace('sw-settle-font-nudge', 'local("sw-settle-font-nudge")');
        document.fonts.add(nudge);
        document.fonts.delete(nudge);
      }
      const start = performance.now();
      let last = '';
      let since = performance.now();
      while (performance.now() - start < limit) {
        await frame();
        await frame();
        const now = snapshot();
        const parsed = JSON.parse(now) as [number, number, number, number, number, string];
        const busy = parsed[1] > 0 || parsed[2] > 0 || parsed[3] > 0 || parsed[5] !== 'loaded';
        if (now !== last || busy) {
          last = now;
          since = performance.now();
        } else if (performance.now() - since >= quiet) return true;
      }
      return false;
    },
    { quietMs, timeout },
  );
  if (!settled) throw new Error(`the page did not settle within ${timeout} ms (a pixel check on a moving page is meaningless)`);
}
