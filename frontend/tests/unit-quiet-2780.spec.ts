import { test, expect, type Page } from '@playwright/test';
import { quiet, resized, watchRequests } from './helpers/quiet';

// GATE-SHORTER-2780 (docs/changes/GATE-SHORTER-2780.md): quiet() replaces the fixed sleeps of the slowest specs ("1.5 s after every route").
// It must end soon on a page that is at rest, and must NOT end while the page still changes: while something moves or is added - in a
// shadow root too - and while an answer of the server is on its way. It never waits longer than the sleep it replaces (cap).
//   npx playwright test tests/unit-quiet-2780.spec.ts --project=desktop

const ORIGIN = 'http://quiet.test/';

async function open(page: Page, script = '') {
  await page.route(`${ORIGIN}**`, async (route) => {
    const u = new URL(route.request().url());
    const p = u.pathname;
    if (p === '/slow') {
      await new Promise((r) => setTimeout(r, Number(u.searchParams.get('ms') ?? 900)));
      return route.fulfill({ status: 200, contentType: 'text/plain', body: 'late' }).catch(() => undefined);
    }
    if (p === '/never') return;
    return route.fulfill({ status: 200, contentType: 'text/html', body: `<!doctype html><meta charset="utf-8"><body><main id="m"><p>at rest</p></main><script>${script}</script>` });
  });
  await page.goto(ORIGIN);
}

const took = async (f: () => Promise<unknown>) => {
  const t = Date.now();
  await f();
  return Date.now() - t;
};

test.describe('quiet(): the page is at rest', () => {
  test.beforeEach(({}, info) => {
    test.skip(/tablet|mobile/.test(info.project.name), 'no layout is measured: one project is enough');
  });

  test('a page at rest: it ends long before the cap, after the still time', async ({ page }) => {
    await open(page);
    const ms = await took(() => quiet(page, { cap: 20_000, still: 200 }));
    expect(ms).toBeGreaterThanOrEqual(200);
    expect(ms).toBeLessThan(10_000);
  });

  test('the page still changes: elements added, text that grows, a box that moves - it waits for the last change', async ({ page }) => {
    for (const change of ["document.getElementById('m').append(document.createElement('i'))", "document.querySelector('p').textContent += 'x'", "document.querySelector('p').style.marginTop = n * 3 + 'px'"]) {
      await open(page, `let n = 0; window.done = 0; const t = setInterval(() => { n++; ${change}; if (n === 9) { clearInterval(t); window.done = performance.now(); } }, 100);`);
      await quiet(page, { cap: 8000, still: 250 });
      expect(await page.evaluate(() => (window as unknown as { done: number }).done), change).toBeGreaterThan(0);
    }
  });

  test('a change inside a shadow root counts', async ({ page }) => {
    await open(
      page,
      `const h = document.createElement('x-box'); const r = h.attachShadow({ mode: 'open' }); r.innerHTML = '<div><b>0</b></div>'; document.body.append(h);
       let n = 0; window.done = 0; const t = setInterval(() => { n++; r.querySelector('b').textContent = 'n'.repeat(n); if (n === 9) { clearInterval(t); window.done = 1; } }, 100);`,
    );
    await quiet(page, { cap: 8000, still: 250 });
    expect(await page.evaluate(() => (window as unknown as { done: number }).done)).toBe(1);
  });

  test('an answer on its way keeps it waiting although nothing on the page moves', async ({ page }) => {
    watchRequests(page);
    await open(page, "window.got = ''; fetch('/slow').then((r) => r.text()).then((t) => { window.got = t; document.querySelector('p').textContent = t; });");
    await quiet(page, { cap: 8000, still: 200 });
    expect(await page.evaluate(() => (window as unknown as { got: string }).got)).toBe('late');
  });

  test('the still time starts again when an answer arrives: what the page draws from it is waited for', async ({ page }) => {
    watchRequests(page);
    for (const ms of [500, 550, 600, 650, 700]) {
      await open(page, `fetch('/slow?ms=${ms}').then((r) => r.text()).then(() => setTimeout(() => { document.body.append('drawn'); window.done = 1; }, 90));`);
      await quiet(page, { cap: 8000, still: 200 });
      expect(await page.evaluate(() => (window as unknown as { done?: number }).done), `answered after ${ms} ms`).toBe(1);
    }
  });

  test('a picture or a font on its way keeps it waiting too: it can still move the page', async ({ page }) => {
    watchRequests(page);
    await open(page, "const i = new Image(); i.onload = i.onerror = () => { window.pic = 1; }; i.src = '/slow'; document.body.append(i);");
    await quiet(page, { cap: 8000, still: 200 });
    expect(await page.evaluate(() => (window as unknown as { pic?: number }).pic)).toBe(1);
  });

  test('a request that is never answered and a page that never rests: it ends at the cap, as the sleep did', async ({ page }) => {
    watchRequests(page);
    await open(page, "fetch('/never').catch(() => 0);");
    const hung = await took(() => quiet(page, { cap: 900, still: 200 }));
    expect(hung).toBeGreaterThanOrEqual(850);
    await open(page, "let n = 0; setInterval(() => { document.querySelector('p').textContent = 'n'.repeat(++n % 50); }, 40);");
    const busy = await took(() => quiet(page, { cap: 900, still: 200 }));
    expect(busy).toBeGreaterThanOrEqual(850);
    expect(busy).toBeLessThan(15_000);
  });

  test('a call the page before left unanswered does not hold up the next page', async ({ page }) => {
    watchRequests(page);
    await open(page, "fetch('/never').catch(() => 0);");
    await page.waitForTimeout(200);
    await page.goto('about:blank');
    await open(page);
    expect(await took(() => quiet(page, { cap: 20_000, still: 200 }))).toBeLessThan(10_000);
  });

  test('a page that loads itself again while it is waited for is not at rest: the wait goes on in the new page', async ({ page }) => {
    watchRequests(page);
    await open(page, "if (sessionStorage.getItem('again')) window.second = 1; else setTimeout(() => { sessionStorage.setItem('again', '1'); location.reload(); }, 150);");
    await quiet(page, { cap: 8000, still: 250 });
    expect(await page.evaluate(() => (window as unknown as { second?: number }).second)).toBe(1);
  });

  test('a page that got no processor time is not a page at rest: only looks at it count as still time', async ({ page }) => {
    // the page works for 700 ms without a break and only then draws: the first look after it sees nothing new and 700 ms gone
    await open(page, "window.go = () => setTimeout(() => { const t = performance.now(); while (performance.now() - t < 700); setTimeout(() => { document.body.append('drawn'); window.done = 1; }, 60); }, 70);");
    await page.evaluate(() => (window as unknown as { go: () => void }).go());
    await quiet(page, { cap: 8000, still: 200 });
    expect(await page.evaluate(() => (window as unknown as { done?: number }).done)).toBe(1);
  });

  test('ready: a condition of the caller that is not met yet keeps it waiting', async ({ page }) => {
    await open(page, "setTimeout(() => document.body.setAttribute('data-ready', ''), 800);");
    await quiet(page, { cap: 8000, still: 200, ready: 'body[data-ready]' });
    expect(await page.evaluate(() => document.body.hasAttribute('data-ready'))).toBe(true);
  });

  test('resized: a page that lays itself out again after the resize is waited for, and a page at rest takes a few frames', async ({ page }) => {
    await page.setViewportSize({ width: 900, height: 600 });
    await open(page, "addEventListener('resize', () => requestAnimationFrame(() => requestAnimationFrame(() => { document.querySelector('p').style.width = innerWidth / 2 + 'px'; })));");
    await page.setViewportSize({ width: 500, height: 600 });
    await resized(page, 500, 2000);
    expect(await page.evaluate(() => document.querySelector('p')!.getBoundingClientRect().width)).toBe(250);
    expect(await took(() => resized(page, 500, 20_000))).toBeLessThan(10_000);
  });

  test('resized: the frame of the whole app lays itself out in steps some frames apart, so a longer still time can be asked for', async ({ page }) => {
    await page.setViewportSize({ width: 900, height: 600 });
    await open(page, "addEventListener('resize', () => { const p = document.querySelector('p'); let n = 0; const step = () => { if (++n % 5 === 0) p.style.width = 300 - n + 'px'; if (n < 100) requestAnimationFrame(step); }; step(); });");
    await page.setViewportSize({ width: 500, height: 600 });
    await resized(page, 500, 20_000, 200);
    expect(await page.evaluate(() => document.querySelector('p')!.getBoundingClientRect().width)).toBe(200);
  });

  test('a finite animation counts as a change, a spinner does not', async ({ page }) => {
    await open(page, "const p = document.querySelector('p'); p.animate([{ color: 'red' }, { color: 'blue' }], { duration: 700 }).finished.then(() => { window.done = 1; }); p.animate([{ opacity: 0.9 }, { opacity: 1 }], { duration: 300, iterations: Infinity });");
    await quiet(page, { cap: 8000, still: 200 });
    expect(await page.evaluate(() => (window as unknown as { done?: number }).done)).toBe(1);
  });

  test('the proof mode (SW_QUIET_PROOF=1) says when the old sleep would have seen another page', async ({ page }) => {
    process.env.SW_QUIET_PROOF = '1';
    try {
      await open(page);
      await quiet(page, { cap: 900, still: 200 });
      await open(page, "setTimeout(() => document.body.append('later'), 1200);");
      await expect(quiet(page, { cap: 2500, still: 200 })).rejects.toThrow('changed again');
      // the app's own speed probe (src/design/performance.ts: hidden, moving, gone after a moment) is not a change of the screen
      await open(page, "setTimeout(() => { const d = document.createElement('div'); d.setAttribute('data-perf-probe', ''); d.style.position = 'fixed'; d.innerHTML = '<div>x</div>'; document.body.append(d); }, 1200);");
      await quiet(page, { cap: 2500, still: 200 });
    } finally {
      delete process.env.SW_QUIET_PROOF;
    }
  });
});
