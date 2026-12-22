import type { Page, Request } from '@playwright/test';

/**
 * GATE-SHORTER-2780: "the page is at rest", instead of a fixed sleep after every load, route or resize. The slowest specs of the gate
 * slept 1.5-3.5 s after each of 15-65 routes although the screens were drawn after 0.3-0.8 s. quiet() returns when for `still` ms (and
 * three looks) nothing changed - the elements of the document and of every open shadow root, their boxes, their text and their finite
 * animations - and no call to the server began, was answered or is on its way (after watchRequests(page)), the selector `ready` (open
 * shadow roots are not searched) matches and the page has the width `width`. It never waits longer than `cap`: pass the sleep it
 * replaces, and a page is never measured later than it used to be.
 *
 * SW_QUIET_PROOF=1 proves the replacement: quiet() then also sleeps what is left of `cap` (the old wait) and throws when the page is not
 * the one it had called "at rest" - run a spec once with it before its sleeps are replaced for good.
 */
export async function quiet(page: Page, { cap, still = 250, ready = '', width = 0 }: { cap: number; still?: number; ready?: string; width?: number }): Promise<void> {
  const end = Date.now() + cap;
  for (;;) {
    const left = end - Date.now();
    if (left <= 0) return;
    const seen = answers.get(page)?.events ?? 0;
    const rest = await page.evaluate(atRest, { left, still, ready, width }).catch((e: Error) => {
      if (/context was destroyed|because of a navigation/.test(e.message)) return AGAIN; // the page loaded itself again: not at rest
      throw e;
    });
    if (!rest) return; // the cap
    const net = answers.get(page);
    if (rest !== AGAIN && (!net || (net.waiting.size === 0 && net.events === seen))) { // no call began or was answered during the still time
      if (process.env.SW_QUIET_PROOF) await prove(page, rest, end - Date.now(), cap);
      return;
    }
    await sleep(Math.min(50, Math.max(0, end - Date.now())));
  }
}

const AGAIN = 'loaded again';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** One look per frame: for a resize of a page that is at rest already (it replaces 60-150 ms). */
export const resized = (page: Page, width: number, cap = 150): Promise<void> => quiet(page, { cap, still: 32, width });

async function prove(page: Page, rest: string, left: number, cap: number): Promise<void> {
  await sleep(Math.max(0, left));
  const now = await page.evaluate(atRest, { left: 0, still: 0, ready: '', width: 0 });
  if (now !== rest) throw new Error(`quiet: the page changed again within the ${cap} ms of the sleep it replaces: ${page.url()} (${rest} -> ${now})`);
}

const answers = new WeakMap<Page, { waiting: Set<Request>; events: number }>();
const KINDS = new Set(['document', 'script', 'stylesheet', 'font', 'image', 'fetch', 'xhr']);

/** Keeps the requests of `page` whose answer is on its way, and counts beginnings and ends (call it before the first load). */
export function watchRequests(page: Page): void {
  if (answers.has(page)) return;
  const net = { waiting: new Set<Request>(), events: 0 };
  answers.set(page, net);
  page.on('request', (r) => {
    if (!KINDS.has(r.resourceType())) return;
    if (r.isNavigationRequest() && r.frame() === page.mainFrame()) net.waiting.clear(); // a new page: the calls of the one before are gone
    net.waiting.add(r);
    net.events += 1;
  });
  const over = (r: Request) => {
    if (net.waiting.delete(r)) net.events += 1;
  };
  page.on('requestfinished', over);
  page.on('requestfailed', over);
}

/** Runs inside the page: what it looked like once it was at rest for `still` ms, '' when `left` ms ran out first (left 0: one look). */
async function atRest({ left, still, ready, width }: { left: number; still: number; ready: string; width: number }): Promise<string> {
  const look = (): string => {
    let n = 0;
    let h = 0;
    let moving = 0;
    const mix = (v: number) => {
      h = (Math.imul(h, 31) + Math.round(v * 4)) | 0;
    };
    const walk = (root: Document | ShadowRoot) => {
      for (const a of root.getAnimations()) if (a.playState === 'running' && Number.isFinite(Number(a.effect?.getComputedTiming().endTime))) moving += 1;
      for (const el of root.querySelectorAll('*')) {
        n += 1;
        const r = el.getBoundingClientRect();
        mix(r.x);
        mix(r.y);
        mix(r.width);
        mix(r.height);
        for (const c of el.childNodes) if (c.nodeType === 3) for (const ch of c.nodeValue ?? '') mix(ch.charCodeAt(0));
        if (el.shadowRoot) walk(el.shadowRoot);
      }
    };
    walk(document);
    return `${n}:${h}${moving ? ` moving ${moving}` : ''}`;
  };
  if (left <= 0) return look();
  const next = () => (still < 100 ? new Promise((r) => requestAnimationFrame(r)) : new Promise((r) => setTimeout(r, 50)));
  const t0 = performance.now();
  let last = look();
  let since = performance.now();
  let same = 0; // looks in a row that saw the same: a page that got no processor time was looked at once, however long it took
  for (;;) {
    await next();
    const now = look();
    const t = performance.now();
    if (now !== last || now.includes('moving')) {
      last = now;
      since = t;
      same = 0;
    } else if (++same >= 3 && t - since >= still && (!ready || document.querySelector(ready)) && (!width || innerWidth === width)) return now;
    if (t - t0 >= left) return '';
  }
}
