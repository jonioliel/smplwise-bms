import { expect, test, type Page } from '@playwright/test';
import { allPages, pageAreas } from '../src/page-access/model';
import { addressOpen, applyPageLimits, type PageLimits } from '../src/shell/page-gate';

// PAGE-ACCESS-2770: limited people on the REAL server (tests/support/page_access_server.py: an invented site, no device). Every page that is open to a
// person is opened as he opens it: it shows something, no request of a plain load is refused, and what fails fails for an unlimited person of the same
// role too (there is no recorder behind this server, so live pictures and recordings have no source).
//   python tests/support/page_access_server.py 8191 <new folder>      then, in another shell:
//   SW_PAGE_SERVER=1 SW_API_PORT=8191 npx playwright test tests/page-access-server-2770.spec.ts --project=desktop --workers=2

test.skip(process.env.SW_PAGE_SERVER !== '1', 'needs the local server of tests/support/page_access_server.py');
test.describe.configure({ timeout: 15 * 60_000 });

interface Seen {
  refused: string[];
  errors: string[];
  empty: boolean;
  closed: boolean;
}

async function as(page: Page, who: string): Promise<PageLimits | null> {
  const base = new URL(test.info().project.use.baseURL ?? 'http://127.0.0.1:4173');
  await page.context().addCookies([{ name: 'sw_test_person', value: who, domain: base.hostname, path: '/' }]);
  const me = (await (await page.request.get('/api/v1/me', { headers: { cookie: `sw_test_person=${who}` } })).json()) as { user: { username: string }; page_access: PageLimits | null };
  expect(me.user.username).toBe(who);
  return me.page_access;
}

const look = (page: Page) => page.evaluate(() => {
  const app = document.querySelector('sw-app') as HTMLElement;
  const texts: string[] = [];
  const errors: string[] = [];
  let pictures = 0;
  const walk = (root: Document | ShadowRoot | Element) => {
    for (const el of root.querySelectorAll<HTMLElement>('*')) {
      if (el.localName === 'sw-state-panel' && el.getAttribute('state') === 'error' && !el.hasAttribute('not-shown') && el.checkVisibility()) errors.push((el.shadowRoot?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 90));
      if (/^(svg|img|video|canvas|input|button)$/.test(el.localName)) pictures++;
      if (el.shadowRoot) walk(el.shadowRoot);
      for (const n of el.childNodes) if (n.nodeType === 3 && n.textContent?.trim() && el.localName !== 'style') texts.push(n.textContent.trim());
    }
  };
  const main = app.shadowRoot?.querySelector('main');
  if (main) walk(main);
  return { chars: texts.join('').length, errors, pictures, closed: !!app.shadowRoot?.querySelector('[data-page-closed]') };
});

/** Opens an address the way a person does and says what was refused and what is on the screen. */
async function visit(page: Page, href: string): Promise<Seen> {
  const refused: string[] = [];
  const on = (r: import('@playwright/test').Response) => {
    if (r.status() === 403) refused.push(`${r.request().method()} ${new URL(r.url()).pathname.replace('/api/v1/', '')}`);
  };
  // a refused WebSocket is no response of the page: the browser says it in its console only
  const onSocket = (m: import('@playwright/test').ConsoleMessage) => {
    const at = /WebSocket connection to '([^']+)' failed.*403/.exec(m.text())?.[1];
    if (at) refused.push(`WS ${new URL(at).pathname.replace('/api/v1/', '')}`);
  };
  page.on('response', on);
  page.on('console', onSocket);
  await page.goto(`/?t=${Math.random()}${href}`);
  await page.locator('sw-app[data-shell-ready]').waitFor({ state: 'attached', timeout: 30_000 });
  await page.waitForLoadState('networkidle', { timeout: 6_000 }).catch(() => undefined); // a screen that keeps asking (a live clock) never rests
  await page.waitForTimeout(400);
  const now = await look(page);
  page.off('response', on);
  page.off('console', onSocket);
  return { refused: [...new Set(refused)], errors: now.errors, empty: now.chars < 3 && now.pictures < 2, closed: now.closed };
}

const EVERY = allPages(pageAreas()).map((p) => p.href);

/** What stands under a page: one camera, one floor and its history, one event, one case. */
async function details(page: Page): Promise<string[]> {
  const get = async <T,>(at: string): Promise<T> => (await (await page.request.get(`/api/v1/${at}`, { headers: { cookie: 'sw_test_person=joni' } })).json()) as T;
  const cam = (await get<{ cameras: { id: string }[] }>('cameras')).cameras[0]?.id;
  const one = (await get<{ cases: { id: string }[] }>('cases')).cases[0]?.id;
  expect(cam && one).toBeTruthy();
  return [`#/live/cameras/${cam}`, '#/investigate/events/e2', `#/investigate/cases/${one}`, `#/investigate/playback?camera=${cam}`];
}

for (const [who, like] of [['wall', 'freeviewer'], ['view', 'freeviewer'], ['player', 'free'], ['recorder', 'free'], ['norec', 'free'], ['guard', 'free'], ['manager', 'freemanager']] as const) {
  test(`${who}: every open page shows something and nothing of a plain load is refused`, async ({ browser }) => {
    const mine = await (await browser.newContext()).newPage();
    const his = await (await browser.newContext()).newPage();
    const limits = await as(mine, who);
    expect(limits).not.toBeNull();
    await as(his, like);
    const wrong: string[] = [];
    const everybody = new Set<string>(); // refused to the unlimited person of the role as well: a matter of his permissions
    const under = await details(mine);
    applyPageLimits(limits);
    const pages = [...(limits?.open ?? EVERY), ...under.filter((h) => addressOpen(h))];
    let shown = 0;
    for (const href of pages) {
      const seen = await visit(mine, href);
      if (seen.closed) {
        if (limits?.open) wrong.push(`${href}: the server says open, the interface says closed`);
        continue; // by permission or by a module: the same for the unlimited person
      }
      shown++;
      if (!seen.refused.length && !seen.errors.length && !seen.empty) continue;
      const other = await visit(his, href); // what an unlimited person of the role meets too is not the choice's doing
      const refused = seen.refused.filter((r) => !other.refused.includes(r));
      const errors = seen.errors.filter((e) => !other.errors.includes(e));
      for (const r of seen.refused) if (!refused.includes(r)) everybody.add(`${href}: ${r}`);
      if (refused.length) wrong.push(`${href}: refused ${refused.join(', ')}`);
      if (errors.length) wrong.push(`${href}: error ${errors.join(' | ')}`);
      if (seen.empty && !other.empty) wrong.push(`${href}: nothing on the page`);
    }
    test.info().annotations.push({ type: 'pages', description: `${who}: ${shown} of ${pages.length} opened` });
    console.log(`${who}: ${shown} of ${pages.length} pages opened\n${wrong.join('\n')}\nrefused by the role itself:\n${[...everybody].join('\n')}`);
    expect(wrong).toEqual([]);
    expect(shown).toBeGreaterThan(0);
  });
}

test('the first screen of each: the wall without a menu, the one view by itself, the recordings without an export button', async ({ browser }) => {
  for (const who of ['wall', 'view', 'player']) {
    const page = await (await browser.newContext()).newPage();
    await as(page, who);
    const seen = await visit(page, '');
    expect(seen, who).toMatchObject({ refused: [], closed: false, empty: false });
    await expect(page.locator('sw-app nav.rail')).toHaveCount(0);
    if (who === 'view') await expect(page).toHaveURL(/#\/live\/wall\?view=/);
    if (who === 'player') {
      await expect(page.locator('investigate-playback')).toBeVisible();
      await expect(page.locator('investigate-playback [data-export]')).toHaveCount(0);
      await expect(page.locator('investigate-playback [data-add-to-case]')).toHaveCount(0);
    }
    if (process.env.SW_EVIDENCE === '1') await page.screenshot({ path: `test-results/server/${who}.png` });
    // a closed address: the page says so, the screen is not made and nothing is asked
    const shut = await visit(page, '#/system/access');
    expect(shut, who).toMatchObject({ refused: [], closed: true });
  }
});

test('a choice made while he looks: the page he stands on closes at once (the real /me/ws)', async ({ browser }) => {
  const page = await (await browser.newContext()).newPage();
  await as(page, 'freeviewer');
  await visit(page, '#/live/wall');
  await expect(page.locator('sw-app [data-page-closed]')).toHaveCount(0);
  const admin = { cookie: 'sw_test_person=joni' };
  const at = '/api/v1/access/page-access/user/dev-freeviewer';
  const full = { live: true, rec: true, exp: true };
  const r = await page.request.put(at, { headers: admin, data: { access: { mode: 'only', open: ['#/live/views'], closed: [], home: '#/live/views', views: [] }, recorders: { mode: 'all', all: full, each: {} }, revision: 0 } });
  expect(r.status()).toBe(200);
  try {
    await expect(page.locator('sw-app [data-page-closed]')).toBeVisible({ timeout: 10_000 });
  } finally {
    await page.request.delete(at, { headers: admin });
  }
  await expect(page.locator('sw-app [data-page-closed]')).toHaveCount(0, { timeout: 10_000 });
});
