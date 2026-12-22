import { expect, test, type Page } from '@playwright/test';
import { gotoApp } from './helpers/app-ready';
import { VIEWER, pageDoc } from './page-access-fixtures';
import { at, installPageAccessMock, type PageAccessMock } from './page-access-mock';

// PAGE-ACCESS-2770: the page access screen with the longest values that are still believable (names, roles, places, recorders, views, many of
// each), with one of everything and with nothing. Invented data. Nothing may leave its box, cover a control or make the screen scroll.
//   npx playwright test tests/page-access-worst-2770.spec.ts --project=desktop --workers=1      SW_EVIDENCE=1 also keeps the pictures (test-results)

test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');

const LONG = 'Aleksandra Wiśniewska-Kowalczyk, אחראית משמרת לילה';
const ROLE = 'שומרי לילה של מתחם המשרדים והחניונים (קבלן חיצוני)';
const PLACE = 'מתחם המשרדים הצפוני, בניין ג׳, קומות מרתף וחניון עליון';
const screen = (page: Page) => page.locator('page-access-screen');

function worst(mock: PageAccessMock): void {
  const roles = [ROLE, 'צוות תחזוקה', 'מנהלת אירועים', 'J', 'Benachrichtigungseinstellungen'].map((name, i) => ({ id: `r${i}`, name, scope_name: i % 2 ? PLACE : 'א', choice: i === 0 }));
  const d = pageDoc('user', 'dana', 'viewer', VIEWER, 'all', {
    access: { mode: 'only', open: ['#/live/wall', '#/live/views', '#/investigate/events', '#/investigate/playback', '#/system/access'], home: '#/live/wall', views: ['w0', 'w1', 'gone-1'] },
    recorders: { mode: 'list', all: { live: true, rec: false, exp: false }, each: { s0: { live: true, rec: true, exp: true } } },
    new_pages: ['#/live/shift'], new_recorders: ['s3'],
    sources: Array.from({ length: 24 }, (_, i) => ({ id: `s${i}`, name: i === 1 ? 'J' : `מקליט ${i + 1} - ${i % 3 ? 'חניון' : 'מתחם המשרדים הצפוני, חדר תקשורת ראשי בקומת המרתף'}`, model: 'DS-9664NI-M16-R-extended-storage', cameras: i === 2 ? 1 : 1284, in_place: i === 2 ? 1 : 1284 })),
    views: Array.from({ length: 30 }, (_, i) => ({ id: `w${i}`, name: i === 1 ? 'J' : `תצוגה ${i + 1}: כל הכניסות, החניונים והמעליות של המתחם הצפוני`, cameras: i === 2 ? 1 : 64, shared: true })),
    updated_by: LONG,
  });
  d.subject.name = LONG;
  d.subject.roles = roles;
  mock.docs['user/dana'] = d;
}

/** What leaves its box or lies over another control, and what scrolls. */
const broken = (page: Page) => page.evaluate(() => {
  const out: string[] = [];
  const app = document.querySelector('sw-app') as HTMLElement;
  const main = app.shadowRoot?.querySelector('main') as HTMLElement;
  if (main.scrollHeight - main.clientHeight > 1 || main.scrollWidth - main.clientWidth > 1) out.push(`main scrolls ${main.scrollHeight - main.clientHeight}/${main.scrollWidth - main.clientWidth}`);
  const host = main.querySelector('page-access-screen') as HTMLElement;
  const box = host.getBoundingClientRect();
  const all: { el: Element; name: string }[] = [];
  const walk = (root: ShadowRoot | Element) => {
    for (const el of root.querySelectorAll<HTMLElement>('sw-button, sw-segmented, sw-field, sw-checkbox, sw-chip-choice, sw-pager, .note, .strip, .foot, .facts, .pvhead, .tag')) all.push({ el, name: `${el.localName}.${el.className}|${(el.getAttribute('data-note') ?? el.textContent ?? '').trim().slice(0, 24)}` });
    for (const el of root.querySelectorAll('page-access-tree, page-access-recorders')) if (el.shadowRoot) walk(el.shadowRoot);
  };
  if (host.shadowRoot) walk(host.shadowRoot);
  // what is cut off without a scroll cannot be reached at all
  for (const el of host.shadowRoot?.querySelectorAll('page-access-tree, page-access-recorders') ?? [])
    for (const x of el.shadowRoot?.querySelectorAll<HTMLElement>('.agrid, .areas, .grid, .room') ?? []) if (x.scrollHeight - x.clientHeight > 1) out.push(`cut off: ${x.className} ${x.scrollHeight - x.clientHeight}`);
  // a phone lower than the layout: the rows above the save bar scroll, so only what stands in that window counts
  const part = host.shadowRoot?.querySelector<HTMLElement>('.main > .main, .main > .pv');
  const port = part && getComputedStyle(part).overflowY === 'auto' ? part.getBoundingClientRect() : null;
  const inPort = (el: Element): boolean => !!part && (part.contains(el) || (el.getRootNode() instanceof ShadowRoot && part.contains((el.getRootNode() as ShadowRoot).host)));
  const rect = (el: Element): DOMRect => {
    const r = el.getBoundingClientRect();
    if (!port || !inPort(el)) return r;
    const top = Math.max(r.top, port.top), bottom = Math.min(r.bottom, port.bottom);
    return new DOMRect(r.left, top, bottom > top ? r.width : 0, Math.max(0, bottom - top));
  };
  const seen = all.filter(({ el }) => (el as HTMLElement).checkVisibility() && !el.closest('sw-dialog, sw-confirm-dialog')).map((x) => ({ ...x, r: rect(x.el) })).filter((x) => x.r.width > 0);
  for (const { name, r } of seen) if (r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1) out.push(`outside: ${name} ${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}`);
  const controls = seen.filter((x) => /^sw-(button|segmented|field|checkbox|chip-choice|pager)/.test(x.name));
  for (let i = 0; i < controls.length; i++)
    for (let j = i + 1; j < controls.length; j++) {
      const a = controls[i], b = controls[j];
      if (!a || !b || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      if (Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) > 2 && Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top) > 2) out.push(`over each other: ${a.name} / ${b.name}`);
    }
  return out;
});

async function check(page: Page, label: string): Promise<void> {
  if (process.env.SW_EVIDENCE === '1') {
    await page.waitForTimeout(400);
    await page.screenshot({ path: `test-results/worst/${label}-${test.info().project.name}.png` });
  }
  await expect.poll(() => broken(page), { message: label }).toEqual([]);
}

for (const lang of ['he', 'en'] as const) {
  test(`long names, many roles, recorders and views (${lang})`, async ({ page }) => {
    const mock = await installPageAccessMock(page, { lang });
    worst(mock);
    await gotoApp(page, at('/system/access/pages/user/dana'));
    const s = screen(page);
    await expect(s.locator('[data-card]')).toBeVisible();
    await check(page, `${lang}-pages`);
    const tabs = s.locator('[data-tabs] button');
    await tabs.nth(1).click();
    await check(page, `${lang}-recorders`);
    if ((await tabs.count()) === 3) {
      await tabs.nth(2).click();
      await check(page, `${lang}-preview`);
    }
    await tabs.nth(0).click();
    await s.locator('[data-views-edit]').click();
    const dlg = s.locator('[data-views-dialog]');
    await expect(dlg.locator('[data-view]')).toHaveCount(31);
    // the way out of a long list stays on the screen
    const apply = s.locator('[data-views-apply]');
    await expect(apply).toBeInViewport({ ratio: 1 });
    if (process.env.SW_EVIDENCE === '1') await page.screenshot({ path: `test-results/worst/${lang}-views-${test.info().project.name}.png` });
    await apply.click();
    await expect(apply).toBeHidden();
  });
}

for (const [project, width, height] of [['desktop', 1366, 768], ['desktop', 1280, 720], ['tablet', 768, 1024], ['mobile', 375, 667], ['mobile', 360, 640], ['mobile', 320, 640]] as const) {
  test(`the same data at ${width} x ${height}`, async ({ page }) => {
    test.skip(test.info().project.name !== project, 'one project each');
    await page.setViewportSize({ width, height });
    worst(await installPageAccessMock(page));
    await gotoApp(page, at('/system/access/pages/user/dana'));
    const s = screen(page);
    await expect(s.locator('[data-card]')).toBeVisible();
    await check(page, `${width}-pages`);
    const n = await s.locator('[data-tabs] button').count();
    for (let i = 1; i < n; i++) {
      await s.locator('[data-tabs] button').nth(i).click();
      await check(page, `${width}-tab${i}`);
    }
  });
}

test('one of everything reads as one, and nothing at all has words of its own', async ({ page }) => {
  const mock = await installPageAccessMock(page);
  const one = pageDoc('user', 'dana', 'viewer', VIEWER, 'all', {
    access: { mode: 'only', open: ['#/live/wall'], home: '#/live/wall' }, sources: [{ id: 's0', name: 'J', model: null, cameras: 1, in_place: 1 }], views: [],
  });
  one.subject.name = 'J';
  one.subject.roles = [];
  mock.docs['user/dana'] = one;
  await gotoApp(page, at('/system/access/pages/user/dana?tab=recorders'));
  const s = screen(page);
  await expect(s.locator('[data-card]')).toBeVisible();
  await check(page, 'one-recorders');
  const words = await page.evaluate(() => {
    const all = (r: ShadowRoot | null | undefined): string => !r ? '' : `${r.textContent ?? ''} ${[...r.querySelectorAll('*')].map((e) => all(e.shadowRoot)).join(' ')}`;
    return all(document.querySelector('sw-app')?.shadowRoot?.querySelector('page-access-screen')?.shadowRoot);
  });
  expect(words).not.toMatch(/undefined|NaN|null|(^|\s)1 (מצלמות|דפים|תצוגות|אזורים)/);
  await s.locator('[data-tabs] button').nth(0).click();
  if (test.info().project.name === 'mobile') await s.locator('[data-templates]').selectOption('view');
  else await s.locator('[data-templates] button').nth(1).click();
  await expect(s.locator('[data-views-dialog]')).toContainText('אין עדיין תצוגות שמורות משותפות');
  await expect(s.locator('[data-views-apply]')).toHaveAttribute('disabled', '');
});
