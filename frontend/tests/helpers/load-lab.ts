/**
 * FLAKY-LOAD-2790: a loaded machine on demand - the proof that a test which fails "only on a busy server" is really fixed.
 *
 * A test that passes alone and fails beside other jobs almost always acts on something that has not arrived yet. Waiting for the next busy
 * night to see it again costs a gate; this makes the late answer or the slow page happen now, on a quiet machine, every time:
 *
 *   SW_LOAD_FETCH="<pattern>=<ms>[;<pattern>=<ms>]"  a request of the page whose address matches the pattern (a regular expression) leaves
 *                                                    that much later, mocked or real. Images, modules and sockets are not touched.
 *   SW_LOAD_FRAME=<ms>                               what the page asked for "on the next frame" (requestAnimationFrame) comes that much later:
 *                                                    the focus a dialog takes when it opens, a measurement after a render.
 *   SW_LOAD_RESIZE=<ms>                              the browser tells the page of a new size (ResizeObserver) that much later: a measurement
 *                                                    taken right after the window changed reads the layout of the old size.
 *   SW_LOAD_CPU=<n>                                  every page runs n times slower (CDP Emulation.setCPUThrottlingRate).
 *
 *   SW_LOAD_FETCH="people/p3/edit=2500" npx playwright test tests/pixel-wiskey-people-writes.spec.ts --project=mobile -g "photo ready"
 *
 * Without the variables nothing is installed: the gate and every ordinary run are unchanged. A test must pass with a delay well under its own
 * expect timeout; a delay longer than that fails every test and proves nothing.
 */
import { chromium, type BrowserContext, type Page } from '@playwright/test';

export interface LoadRule { re: RegExp; ms: number }

/** "a=100;b=200": the last "=" of each part is the delay's, so a pattern may hold one itself. A part that cannot be read is an error. */
export function loadRules(text: string | undefined): LoadRule[] {
  return (text ?? '').split(';').map((s) => s.trim()).filter(Boolean).map((part) => {
    const at = part.lastIndexOf('=');
    const ms = Number(part.slice(at + 1));
    if (at < 1 || !Number.isFinite(ms) || ms < 0) throw new Error(`SW_LOAD_FETCH: "${part}" is not <pattern>=<ms>`);
    return { re: new RegExp(part.slice(0, at)), ms };
  });
}

/** Runs in the page before its own code: a matching fetch() leaves late. The timer is the page's own, taken before a test's clock. */
export function delayFetches(rules: Array<{ source: string; ms: number }>): void {
  const send = window.fetch.bind(window);
  const later = window.setTimeout.bind(window);
  const list = rules.map((r) => ({ re: new RegExp(r.source), ms: r.ms }));
  window.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const ms = list.find((r) => r.re.test(url))?.ms ?? 0;
    if (ms) await new Promise<void>((go) => { later(go, ms); });
    return send(input, init);
  };
}

/** Runs in the page before its own code: requestAnimationFrame() late. Wrapped once the document is read, so that it is over a test's clock. */
export function delayFrames(ms: number): void {
  const later = window.setTimeout.bind(window);
  const drop = window.clearTimeout.bind(window);
  document.addEventListener('DOMContentLoaded', () => {
    const ask = window.requestAnimationFrame.bind(window);
    const cancel = window.cancelAnimationFrame.bind(window);
    const waiting = new Map<number, { timer: number; frame?: number }>();
    let id = 0;
    window.requestAnimationFrame = (fn) => {
      const n = ++id;
      const one: { timer: number; frame?: number } = { timer: later(() => { one.frame = ask((t) => { waiting.delete(n); fn(t); }); }, ms) };
      waiting.set(n, one);
      return n;
    };
    window.cancelAnimationFrame = (n) => {
      const one = waiting.get(n);
      if (!one) return;
      drop(one.timer);
      if (one.frame !== undefined) cancel(one.frame);
      waiting.delete(n);
    };
  });
}

/** Runs in the page before its own code: a ResizeObserver is told late, in the order it would have been, and not at all once it let go. */
export function delaySizes(ms: number): void {
  const later = window.setTimeout.bind(window);
  window.ResizeObserver = class extends window.ResizeObserver {
    constructor(fn: ResizeObserverCallback) {
      let gone = false;
      super((entries) => { later(() => { if (!gone) fn(entries, this); }, ms); });
      const watch = super.observe.bind(this);
      const stop = super.disconnect.bind(this);
      this.observe = (el, how) => { gone = false; watch(el, how); };
      this.disconnect = () => { gone = true; stop(); };
    }
  };
}

let installed = false;

/** Called from playwright.config.ts (the workers load it too). A no-op without the variables above. */
export function installLoadLab(env: NodeJS.ProcessEnv = process.env): void {
  const rules = loadRules(env.SW_LOAD_FETCH);
  const cpu = Number(env.SW_LOAD_CPU || 1);
  const frame = Number(env.SW_LOAD_FRAME || 0);
  const size = Number(env.SW_LOAD_RESIZE || 0);
  if (installed || (!rules.length && !(cpu > 1) && !(frame > 0) && !(size > 0))) return;
  installed = true;
  const launch = chromium.launch.bind(chromium);
  (chromium as unknown as { launch: typeof launch }).launch = async (...args: Parameters<typeof launch>) => {
    const browser = await launch(...args);
    const newContext = browser.newContext.bind(browser);
    browser.newContext = async (...a: Parameters<typeof newContext>): Promise<BrowserContext> => {
      const context = await newContext(...a);
      if (rules.length) await context.addInitScript(delayFetches, rules.map((r) => ({ source: r.re.source, ms: r.ms })));
      if (frame > 0) await context.addInitScript(delayFrames, frame);
      if (size > 0) await context.addInitScript(delaySizes, size);
      if (cpu > 1) {
        const newPage = context.newPage.bind(context);
        context.newPage = async (): Promise<Page> => {
          const page = await newPage();
          await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: cpu });
          return page;
        };
      }
      return context;
    };
    return browser;
  };
}
