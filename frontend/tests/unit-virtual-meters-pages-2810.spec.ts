/**
 * VIRTUAL-METER-UI-2810, in the pages themselves: the meters page, meter control, the page of a virtual meter, the dialog, and the formula of an account.
 * `@unit-page-spec`: it runs against the development server with the invented building (a build has none, and every test here is skipped on it):
 *   SW_UNIT_PAGES=1 SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test -c playwright.unit.config.ts tests/unit-virtual-meters-pages-2810.spec.ts
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { settle } from './helpers/settle';

const SIZES = { desktop: [1440, 900], tablet: [1024, 768], upright: [768, 1024], phone: [390, 844] } as const;
type Size = keyof typeof SIZES;
interface Case { q?: string; size?: Size; lang?: 'he' | 'en'; view?: boolean }

async function open(page: Page, words: string, { q = '&virtual=some', size = 'desktop', lang = 'he', view = false }: Case = {}): Promise<void> {
  await page.setViewportSize({ width: SIZES[size][0], height: SIZES[size][1] });
  await page.addInitScript(([l, v]) => {
    if (!location.protocol.startsWith('http')) return; // the blank page between two addresses has no storage
    performance.setResourceTimingBufferSize(5000);
    localStorage.setItem('sw.ui.lang', l as string);
    if (v) localStorage.setItem('sw.demo.electricity', JSON.stringify({ persona: 'view' }));
  }, [lang, view] as const);
  await page.goto('about:blank');
  await page.goto(`/?mockup=meters${q}#/infra/electricity/${words}`);
  await expect(page.locator('sw-page')).toBeVisible({ timeout: 60_000 });
  test.skip(!(await page.locator('[data-mockup]').count()), 'the invented building is in the development server only');
  await settled(page);
}
/** Nothing is loading, and the last measurement of a box has been drawn. */
async function settled(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const busy = (r: Document | ShadowRoot): boolean => [...r.querySelectorAll('*')].some((e) => (e.localName === 'sw-state-panel' && e.getAttribute('state') === 'loading') || (e.matches('[data-tiles]') && /טוען|Loading/.test(e.textContent ?? '')) || (e.shadowRoot && busy(e.shadowRoot)));
    return !busy(document);
  }, undefined, { timeout: 60_000 });
  await page.waitForTimeout(350);
}
async function go(page: Page, words: string): Promise<void> {
  await page.evaluate((w) => void (location.hash = `#/infra/electricity/${w}`), words);
  await settled(page);
}
/** The mark of an alert joins the rows of the meters page a moment after them and makes the table wider: the page is measured with it. */
const marked = (page: Page): Promise<void> => expect(page.locator('[data-meter-alert]').first()).toBeAttached({ timeout: 60_000 });
/** The numbers of the tiles have come: until then a tile says that it is loading. */
const summed = (page: Page): Promise<void> => expect(page.locator('[data-tiles]')).not.toContainText(/טוען|Loading/, { timeout: 60_000 });
const flat = async (l: Locator): Promise<string> => ((await l.textContent()) ?? '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
const visible = (page: Page, sel: string) => page.locator(sel).filter({ visible: true });
const pick = async (page: Page, side: 'add' | 'subtract', name: string): Promise<void> => {
  const menu = page.locator(`vm-dialog [data-side="${side}"] sw-dropdown`);
  await menu.locator('button').first().click();
  await menu.locator('[role="option"]', { hasText: name }).first().click();
  await page.keyboard.press('Escape');
};
const checked = async (page: Page): Promise<void> => expect(page.locator('[data-vm-see]')).toHaveAttribute('aria-busy', 'false');

/** Boxes whose content is larger than they are, and a page that scrolls, through every shadow root. */
const cut = (page: Page, doc = false) => page.evaluate((isDoc) => {
  const out: string[] = [];
  const walk = (root: ParentNode, host: string) => {
    for (const el of root.querySelectorAll<HTMLElement>('*')) {
      if (el.shadowRoot) walk(el.shadowRoot, el.localName);
      if (host === 'mc-overview' && el.localName === 'sw-table' && el.scrollWidth > el.clientWidth + 1) out.push(`the list: ${el.scrollWidth - el.clientWidth}px too wide`);
      if (!/^(vm-|mc-|elec-)/.test(host) || !el.matches('section, .card, .grid, .main, .list, .band, .cell, .in, .note, .see, .box, .top, .figs, .view, .form, .pair, .two, .chips')) continue;
      if (el.clientHeight && el.scrollHeight > el.clientHeight + 4 && !isDoc) out.push(`${host} ${el.className || el.localName}: ${el.scrollHeight - el.clientHeight}px too tall`);
      if (el.clientWidth && el.scrollWidth > el.clientWidth + 4) out.push(`${host} ${el.className || el.localName}: ${el.scrollWidth - el.clientWidth}px too wide`);
    }
  };
  walk(document, '');
  const main = document.scrollingElement as HTMLElement;
  if (main.scrollWidth > window.innerWidth + 1) out.push(`page: ${main.scrollWidth - window.innerWidth}px too wide`);
  if (!isDoc && main.scrollHeight > window.innerHeight + 1) out.push(`page scrolls: ${main.scrollHeight - window.innerHeight}px`);
  return out;
}, doc);
/** Hebrew letters that are drawn on an English page, apart from names that people gave. */
const hebrew = (page: Page, hosts: string) => page.evaluate((sel) => {
  const out = new Set<string>();
  const walk = (root: ParentNode, on: boolean) => {
    for (const el of root.querySelectorAll('*')) {
      const here = on || el.matches(sel);
      if (here) for (const n of el.childNodes) if (n.nodeType === 3 && /[\u05d0-\u05ea]/.test(n.textContent ?? '')) out.add((n.textContent ?? '').trim());
      if (el.shadowRoot) walk(el.shadowRoot, here);
    }
  };
  walk(document, false);
  return [...out];
}, hosts);

test.describe('the meters page', () => {
  test('the virtual meters stand first under a heading of their own, and are in no number of the page', async ({ page }) => {
    await open(page, 'meters', { q: '' });
    await expect(page.locator('[data-silent-alerts]').first()).toBeAttached();
    await summed(page);
    const tiles = await flat(page.locator('[data-tiles]'));
    const all = await flat(page.locator('sw-place-tree').first().locator('[data-place="all"], [role="treeitem"], button').first());
    await expect(page.locator('[data-virtual-mark]')).toHaveCount(0);
    await expect(page.locator('sw-table tr.group')).toHaveCount(0);

    await open(page, 'meters');
    await expect(page.locator('[data-silent-alerts]').first()).toBeAttached();
    await summed(page);
    expect(await flat(page.locator('[data-tiles]'))).toBe(tiles);
    expect(await flat(page.locator('sw-place-tree').first().locator('[data-place="all"], [role="treeitem"], button').first())).toBe(all);
    await expect(page.locator('sw-table tr.group').first()).toContainText('מונים וירטואליים'); // their list comes after that of the meters
    const heads = page.locator('sw-table tr.group');
    expect(await heads.allTextContents()).toEqual(['מונים וירטואליים, 5', 'מונים, 107']);
    const first = page.locator('sw-table tbody').first();
    await expect(first.locator('tr[data-meter]')).toHaveCount(5);
    await expect(first.locator('[data-virtual-mark]')).toHaveCount(5);
    const shops = page.locator('tr[data-meter="vm-shops"]');
    expect(await flat(shops)).toContain('כל החנויות');
    expect(await flat(shops.locator('[data-counted]'))).toBe('נספרו 7 מתוך 8');
    await expect(shops.locator('[data-counted]')).toHaveAttribute('data-tone', 'warn');
    await expect(shops.locator('[data-counted]')).toHaveAttribute('title', /לא נכלל: /);
    await expect(page.locator('tr[data-meter="vm-offices"] [data-counted]')).toHaveAttribute('data-tone', 'ok');
  });

  test('the area of the virtual meters lists them alone; the numbers above stay those of the building', async ({ page }) => {
    await open(page, 'meters');
    await expect(page.locator('[data-silent-alerts]').first()).toBeAttached();
    await summed(page);
    const tiles = await flat(page.locator('[data-tiles]'));
    await go(page, 'meters?area=_virtual');
    await expect(page.locator('sw-table tr.group').first()).toContainText('מונים וירטואליים'); // their list comes after that of the meters
    expect(await page.locator('sw-table tr.group').allTextContents()).toEqual(['מונים וירטואליים, 5']);
    expect(await flat(page.locator('[data-tiles]'))).toBe(tiles);
    // the search finds one by its name and all of them by the word
    await go(page, 'meters');
    await page.locator('[data-meters-search]').fill('וירטואלי');
    await expect(page.locator('sw-table tr[data-meter]')).toHaveCount(5);
    await page.locator('[data-meters-search]').fill('כל המשרדים');
    await expect(page.locator('sw-table tr[data-meter]')).toHaveCount(1);
  });

  test('a row opens the page of the virtual meter, by a click and by the keyboard, and back returns here', async ({ page }) => {
    await open(page, 'meters');
    await page.locator('tr[data-meter="vm-offices"]').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('vm-page [data-meter-name]')).toHaveText('כל המשרדים');
    await page.locator('vm-page [data-meter-back]').click();
    await expect(page).toHaveURL(/electricity\/meters/);
    await visible(page, 'tr[data-meter="vm-shops"]').click();
    await expect(page.locator('vm-page [data-meter-name]')).toHaveText('כל החנויות');
  });

  test('on a phone: a heading with the button, and both marks on every one', async ({ page }) => {
    await open(page, 'meters', { size: 'phone' });
    const rows = page.locator('[data-meters-rows]');
    expect(await flat(rows.locator('[data-virtual-head]'))).toMatch(/^מונים וירטואליים ?5 ?חדש$/);
    const shops = rows.locator('[data-meter="vm-shops"]');
    await expect(shops.locator('[data-virtual-mark]')).toBeVisible();
    await expect(shops.locator('[data-counted]')).toBeVisible();
    await rows.locator('[data-virtual-new]').click();
    await expect(page.locator('vm-dialog [data-vm-name]')).toBeVisible();
    expect.soft(await cut(page, true)).toEqual([]);
  });

  test('nobody made one yet: a manager has the button, a viewer sees no trace of the subject', async ({ page }) => {
    await open(page, 'meters', { q: '' });
    await expect(visible(page, '[data-virtual-new]')).toHaveCount(1);
    await open(page, 'meters', { q: '', view: true });
    await expect(page.locator('[data-virtual-new]')).toHaveCount(0);
    await expect(page.getByText('וירטואלי')).toHaveCount(0);
    await open(page, 'meters', { q: '', view: true, size: 'phone' });
    await expect(page.getByText('וירטואלי')).toHaveCount(0);
  });

  test('a server from before them: the page is the page of today', async ({ page }) => {
    await open(page, 'meters', { q: '&virtual=off' });
    await expect(page.locator('sw-table tr[data-meter]')).toHaveCount(107);
    await expect(page.getByText('וירטואלי')).toHaveCount(0);
    await go(page, 'control');
    await expect(page.locator('mc-overview')).toBeVisible();
    await expect(page.getByText('וירטואלי')).toHaveCount(0);
    await go(page, 'control?meter=vm-shops');
    await expect(page.locator('[data-vm-gone]')).toBeVisible();
  });
});

test.describe('who may only look', () => {
  test('no button that makes, changes or deletes one, and no question about new meters; an address does not open the dialog', async ({ page }) => {
    await open(page, 'meters', { q: '&virtual=new', view: true });
    await expect(page.locator('tr[data-meter="vm-shops"]')).toBeVisible();
    await expect(page.locator('[data-virtual-new], [data-virtual-fits]')).toHaveCount(0);
    await go(page, 'meters?dlg=virtual');
    await expect(page.locator('vm-dialog')).toHaveCount(0);
    await go(page, 'control?dlg=virtual');
    await expect(page.locator('mc-overview')).toBeVisible();
    await expect(page.locator('vm-dialog, [data-virtual-new]')).toHaveCount(0);
    await go(page, 'control?meter=vm-shops&dlg=virtual');
    await expect(page.locator('vm-page [data-vm-load]')).toBeVisible();
    await expect(page.locator('vm-dialog, [data-vm-edit], [data-vm-fits]')).toHaveCount(0);
  });
});

test.describe('its page', () => {
  test('the number says who is missing, since when, and which way it is wrong; the chart marks the time', async ({ page }) => {
    await open(page, 'control?meter=vm-shops');
    const p = page.locator('vm-page');
    await expect(p.locator('[data-virtual-mark]')).toBeVisible();
    expect(await flat(p.locator('[data-counted]').first())).toBe('נספרו 7 מתוך 8');
    expect(await flat(p.locator('[data-vm-made]'))).toBe('קומת קרקע, סכום של 8 מונים');
    const note = await flat(p.locator('[data-vm-missing]'));
    expect(note).toMatch(/נספרו 7 מתוך 8\. לא נכלל: .+ \(לא מדווח מאז .+\)\. בפועל המספר גבוה יותר\./);
    await expect(p.locator('[data-vm-term]')).toHaveCount(8);
    // the meter that is missing has no number of its own, and its line says why
    const out = p.locator('[data-vm-term]', { hasText: 'לא מדווח' });
    await expect(out).toHaveCount(1);
    expect(await flat(out.locator('.num').last())).toBe('–');
    await expect(p.locator('mc-chart [data-mc-lack]').first()).toBeVisible();
    expect(await p.locator('mc-chart text.lack').first().textContent()).toContain('בלי ');
    // the same by the keyboard, in words: now a shop is missing, and a day ago nobody was
    const chart = p.locator('mc-chart').first();
    await chart.locator('svg[data-mc-chart]').press('End');
    await expect(chart.locator('[role="status"]')).toContainText('בלי חנות 5');
    await chart.locator('svg[data-mc-chart]').press('Home');
    await expect(chart.locator('[role="status"]')).toContainText('kW');
    await expect(chart.locator('[role="status"]')).not.toContainText('בלי ');
    await expect(p.locator('vm-bars rect.part').first()).toBeAttached();
    // it has no counter: no readings and no management
    await expect(p.locator('[data-reading-add], [data-epochs]')).toHaveCount(0);
    expect.soft(await cut(page)).toEqual([]);
  });

  test('subtracted meters: the main meter less the units, by what they are, and the result under them', async ({ page }) => {
    await open(page, 'control?meter=vm-rest');
    const p = page.locator('vm-page');
    const lines = p.locator('[data-vm-term]');
    expect(await lines.count()).toBeLessThan(12);
    await expect(p.locator('.term.sum')).toHaveCount(1);
    const load = await flat(p.locator('[data-vm-load]'));
    expect(load.startsWith(await flat(p.locator('.term.sum .num')))).toBe(true);
    // the sum of the lines is the number above them
    const n = (s: string) => (s === '–' ? 0 : Number(s.replace(/,/g, '').replace('\u2212', '-')));
    const parts = await lines.evaluateAll((l) => l.map((e) => [e.querySelector('.sign')?.textContent?.trim() ?? '', e.querySelector('.num:last-child')?.textContent?.trim() ?? '']));
    const total = parts.reduce((a, [sign, v]) => a + (sign === '+' ? 1 : -1) * n(v ?? ''), 0);
    expect(Math.abs(total - n(await flat(p.locator('.term.sum .num'))))).toBeLessThan(1);
  });

  test('the days: seven, fourteen, thirty; by the keyboard too', async ({ page }) => {
    await open(page, 'control?meter=vm-offices');
    const bars = page.locator('vm-page vm-bars');
    await expect(bars.locator('rect.bar')).toHaveCount(14);
    await page.locator('vm-page [data-vm-use] sw-segmented').getByText('30 ימים').click();
    await expect(bars.locator('rect.bar')).toHaveCount(30);
    await bars.locator('svg').focus();
    await page.keyboard.press('End');
    await expect(bars.locator('[data-vm-tip]')).toContainText('קוט״ש');
    await page.keyboard.press('Home');
    await expect(bars.locator('rect.bar').first()).toHaveClass(/hot/);
  });

  test('the row of its parts has the parts it has, on a phone and by the settings of the tabs', async ({ page }) => {
    await open(page, 'control?meter=vm-shops', { size: 'phone' });
    const p = page.locator('vm-page');
    await expect(p.locator('[data-vm-now]')).toBeVisible();
    await expect(p.locator('section')).toHaveCount(1);
    const tabs = p.locator('sw-tabs');
    await expect(tabs).toBeVisible();
    expect(await flat(tabs)).not.toMatch(/קריאות|ניהול/);
    await go(page, 'control?meter=vm-shops&part=use');
    await expect(p.locator('[data-vm-use]')).toBeVisible();
    // an address of a part that a meter has and it does not
    await go(page, 'control?meter=vm-shops&part=readings');
    await expect(p.locator('[data-vm-now]')).toBeVisible();
    expect.soft(await cut(page)).toEqual([]);
  });

  test('a meter that was connected since and fits: it asks, takes it in, or leaves it out for good', async ({ page }) => {
    await open(page, 'control?meter=vm-shops', { q: '&virtual=new' });
    const p = page.locator('vm-page');
    await expect(p.locator('[data-vm-fits]')).toBeVisible();
    await expect(p.locator('[data-vm-term]')).toHaveCount(7);
    await p.locator('[data-vm-take-in]').click();
    await expect(p.locator('[data-vm-term]')).toHaveCount(8);
    await expect(p.locator('[data-vm-fits]')).toHaveCount(0);

    await open(page, 'control?meter=vm-shops', { q: '&virtual=new' });
    await p.locator('[data-vm-leave-out]').click();
    await expect(p.locator('[data-vm-fits]')).toHaveCount(0);
    await expect(p.locator('[data-vm-term]')).toHaveCount(7);
  });

  test('one that was saved with a meter counted twice says it', async ({ page }) => {
    await open(page, 'control?meter=vm-shops', { q: '&virtual=twice' });
    await expect(page.locator('vm-page [data-vm-is-twice]')).toContainText('נספרים פעמיים');
  });
});

test.describe('making one', () => {
  test('an offer in one press: the name, the meters and the result; then its page', async ({ page }) => {
    await open(page, 'meters', { q: '' });
    await visible(page, '[data-virtual-new]').click();
    const d = page.locator('vm-dialog');
    await d.locator('[data-offer="unit_type:b1:shop"]').click();
    await expect(d.locator('[data-vm-name]')).toHaveValue('כל החנויות');
    await expect(d.locator('[data-vm-place]')).toHaveValue(/^f:/);
    await checked(page);
    expect(await flat(d.locator('[data-counted]'))).toBe('נספרו 7 מתוך 8');
    await expect(d.locator('[data-vm-lack]')).toContainText('לא נכלל עכשיו');
    // another offer replaces the name the first one gave
    await d.locator('[data-offer="unit_type:b1:office"]').click();
    await expect(d.locator('[data-vm-name]')).toHaveValue('כל המשרדים');
    await d.locator('[data-vm-save]').click();
    await expect(d).toHaveCount(0);
    await expect(page.locator('tr[data-meter^="vm-demo"]')).toContainText('כל המשרדים');
    expect(await page.locator('sw-table tr.group').allTextContents()).toEqual(['מונים וירטואליים, 1', 'מונים, 107']);
    // it was made of this offer, so it is not offered again
    await visible(page, '[data-virtual-new]').click();
    await expect(d.locator('[data-offer="unit_type:b1:shop"]')).toBeVisible();
    await expect(d.locator('[data-offer="unit_type:b1:office"]')).toHaveCount(0);
  });

  test('by hand: two sides, a meter on one of them only, and what is missing before it can be kept', async ({ page }) => {
    await open(page, 'control?dlg=virtual');
    const d = page.locator('vm-dialog');
    await d.locator('[data-vm-save]').click();
    await expect(d.locator('[data-vm-name-error]')).toBeVisible();
    await expect(d.locator('[data-vm-meters-error]')).toBeVisible();
    await d.locator('[data-vm-name]').fill('  שתי חנויות  ');
    await expect(d.locator('[data-vm-name-error]')).toHaveCount(0);
    const menu = d.locator('[data-side="add"] sw-dropdown');
    await menu.locator('button').first().click();
    const options = menu.locator('[role="option"]');
    const [a, b] = [(await options.nth(12).textContent()) ?? '', (await options.nth(13).textContent()) ?? ''];
    await options.nth(12).click();
    await options.nth(13).click();
    await page.keyboard.press('Escape');
    await expect(d.locator('[data-side="add"] .one')).toHaveCount(2);
    await expect(menu.locator('.txt').first()).toHaveText('הוספת מונים');
    await checked(page);
    await expect(d.locator('[data-vm-value]')).toBeVisible();
    // the same meter to the other side: it leaves this one
    await pick(page, 'subtract', b.trim());
    await expect(d.locator('[data-side="add"] .one')).toHaveCount(1);
    await expect(d.locator('[data-side="subtract"] .one')).toHaveCount(1);
    await checked(page);
    await d.locator('[data-vm-save]').click();
    await expect(page.locator('vm-page [data-meter-name]')).toHaveText('שתי חנויות');
    expect(a).not.toBe(b);
  });

  test('the first one of a building has its small line at once, not at the next round', async ({ page }) => {
    await open(page, 'control?dlg=virtual', { q: '' });
    await page.locator('vm-dialog [data-offer="unit_type:b1:shop"]').click();
    await checked(page);
    await page.locator('vm-dialog [data-vm-save]').click();
    await expect(page.locator('vm-page [data-meter-name]')).toHaveText('כל החנויות');
    await go(page, 'control');
    await expect(page.locator('mc-overview sw-table tr', { hasText: 'כל החנויות' }).locator('svg')).toBeVisible();
  });

  test('a whole group stands as one mark, and goes with one press', async ({ page }) => {
    await open(page, 'control?dlg=virtual');
    const d = page.locator('vm-dialog');
    await pick(page, 'add', 'כל החנויות');
    await expect(d.locator('[data-side="add"] .one')).toHaveCount(1);
    expect(await flat(d.locator('[data-side="add"] .one'))).toMatch(/כל החנויות ?8/);
    await d.locator('[data-side="add"] .one button').press('Enter');
    await expect(d.locator('[data-side="add"] .one')).toHaveCount(0);
    await expect(d.locator('[data-vm-value]')).toHaveCount(0);
    // the mark left with the press, and the keyboard is still in the dialog
    await expect.poll(() => page.evaluate(() => document.activeElement?.localName)).not.toBe('body');
  });

  test('counted twice: it is said before saving, and one press takes the double ones out', async ({ page }) => {
    await open(page, 'control?dlg=virtual', { q: '' });
    const d = page.locator('vm-dialog');
    const twice = d.locator('[data-vm-twice]');
    // half of the homes are behind their board: they go, and the board and the other half stay
    await d.locator('[data-offer="unit_type:b1:apartment"]').click();
    await checked(page);
    await expect(twice).toHaveCount(0);
    await pick(page, 'add', 'לוח דירות א');
    await checked(page);
    await expect(twice).toContainText('ייספרו פעמיים');
    const before = await flat(d.locator('[data-vm-value]'));
    await expect(d.locator('[data-vm-fix]')).toHaveText('להוציא אותם');
    await d.locator('[data-vm-fix]').press('Enter');
    await checked(page);
    await expect(twice).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => document.activeElement?.localName)).not.toBe('body');
    expect(await flat(d.locator('[data-vm-value]'))).not.toBe(before);
    await expect(d.locator('[data-counted]')).toHaveAttribute('data-counted', /\/25$/);
    // all the shops are behind their board: without them one meter alone is left, so the board is what goes
    await d.locator('[data-offer="unit_type:b1:shop"]').click();
    await checked(page);
    await pick(page, 'add', 'לוח מסחר');
    await checked(page);
    await expect(d.locator('[data-vm-fix]')).toHaveText('להוציא את לוח מסחר');
    await d.locator('[data-vm-fix]').click();
    await checked(page);
    await expect(twice).toHaveCount(0);
    await expect(d.locator('[data-counted]')).toHaveAttribute('data-counted', '7/8');
  });

  test('two chosen by hand in one that exists: the main meter over offices that are two levels under it; it is said, and it can be saved', async ({ page }) => {
    await open(page, 'control?meter=vm-offices');
    await page.locator('[data-vm-edit]').click();
    const d = page.locator('vm-dialog');
    await expect(d.locator('[data-vm-name]')).not.toHaveValue('');
    await pick(page, 'add', 'לוח ראשי');
    await checked(page);
    await expect(d.locator('[data-vm-twice]').first()).toContainText('פעמיים');
    await d.locator('[data-vm-save]').click();
    await expect(d).toHaveCount(0);
    await expect(page.locator('vm-page [data-vm-is-twice]')).toContainText('פעמיים');
  });

  test('a building nobody drew yet: the double count is said as a guess', async ({ page }) => {
    await open(page, 'control?dlg=virtual', { q: '&data=notree' });
    const d = page.locator('vm-dialog');
    await d.locator('[data-offer="unit_type:b1:shop"]').click();
    await pick(page, 'add', 'לוח ראשי');
    await checked(page);
    await expect(d.locator('[data-vm-twice][data-maybe]')).toContainText('כנראה');
  });

  test('a name that is taken is said at the name, and nothing is lost', async ({ page }) => {
    await open(page, 'control?dlg=virtual');
    const d = page.locator('vm-dialog');
    await d.locator('[data-offer]').first().click();
    await d.locator('[data-vm-name]').fill('כל החנויות');
    await checked(page);
    await d.locator('[data-vm-save]').click();
    await expect(d.locator('[data-vm-name-error]')).toContainText('קיים כבר מונה בשם הזה');
    await expect(d.locator('[data-side="add"] .one').first()).toBeVisible();
  });

  test('changing and deleting', async ({ page }) => {
    await open(page, 'control?meter=vm-shops');
    await page.locator('[data-vm-edit]').click();
    const d = page.locator('vm-dialog');
    await expect(d.locator('[data-vm-name]')).toHaveValue('כל החנויות');
    await expect(d.locator('[data-vm-offers]')).toHaveCount(0);
    await d.locator('[data-vm-name]').fill('חנויות הקומה');
    await d.locator('[data-vm-save]').click();
    await expect(d).toHaveCount(0);
    await expect(page.locator('vm-page [data-meter-name]')).toHaveText('חנויות הקומה');
    await page.locator('[data-vm-edit]').click();
    await expect(d.locator('[data-vm-name]')).toHaveValue('חנויות הקומה'); // until it was read nothing can be deleted
    await d.locator('[data-vm-remove]').click();
    const ask = page.locator('sw-dialog[data-confirm-dialog]');
    await expect(ask.getByText('למחוק את המונה הווירטואלי חנויות הקומה?')).toBeVisible();
    await ask.locator('sw-button[variant="danger"]').click();
    await expect(page.locator('mc-overview')).toBeVisible();
    await expect(page.locator('mc-overview').getByText('חנויות הקומה')).toHaveCount(0);
  });
});

test.describe('meter control', () => {
  test('the list: first and marked, with a load and a small line; the building above them does not change', async ({ page }) => {
    await open(page, 'control', { q: '' });
    const band = await flat(page.locator('[data-mc-band]'));
    await open(page, 'control');
    expect(await flat(page.locator('[data-mc-band]'))).toBe(band);
    const o = page.locator('mc-overview');
    const table = o.locator('sw-table');
    await expect(table.locator('[data-virtual-mark]')).toHaveCount(5);
    expect(await flat(table.locator('tr.group').first())).toMatch(/^מונים וירטואליים ?5 מונים/);
    await expect(table.locator('tr', { hasText: 'כל החנויות' }).locator('svg')).toBeVisible();
    await expect(table.locator('tr', { hasText: 'כל החנויות' }).locator('[data-counted]')).toHaveAttribute('data-counted', '7/8');
    await expect(o.locator('.foot')).toContainText('107');
    // by kind and by board they stay together on top
    await go(page, 'control?by=board');
    expect(await flat(table.locator('tr.group').first())).toContain('מונים וירטואליים');
    // a state is a state of meters
    await go(page, 'control?only=reporting');
    await expect(table.locator('[data-virtual-mark]')).toHaveCount(0);
    expect.soft(await cut(page)).toEqual([]);
  });

  test('their own entry among the places: the list alone; for the phases it says why there are none', async ({ page }) => {
    await open(page, 'control?place=_virtual');
    const o = page.locator('mc-overview');
    await expect(o.locator('sw-table tr[data-row-id^="vm-"]')).toHaveCount(5);
    await expect(o.locator('.foot')).toContainText('5 מונים וירטואליים');
    await go(page, 'control?place=_virtual&values=phases');
    await expect(o.locator('[data-mc-only-load]')).toBeVisible();
    await o.locator('[data-mc-only-load] button').first().click();
    await expect(o.locator('sw-table tr[data-row-id^="vm-"]')).toHaveCount(5);
  });

  test('the tiles: a broken edge and how many are counted; the scale stays that of the meters', async ({ page }) => {
    await open(page, 'control?dense=1', { q: '' });
    const scale = await flat(page.locator('mc-overview .foot .scale'));
    await open(page, 'control?dense=1');
    const tiles = page.locator('mc-overview .tile[data-virtual]');
    await expect(tiles).toHaveCount(5);
    await expect(tiles.filter({ hasText: 'כל החנויות' }).locator('.part')).toHaveText('7/8');
    expect(await flat(page.locator('mc-overview .foot .scale'))).toBe(scale);
    expect.soft(await cut(page)).toEqual([]);
  });

  test('the comparison: a menu of their own, a mark, a broken line where a meter is missing, and no power factor', async ({ page }) => {
    await open(page, 'control?view=compare');
    const c = page.locator('mc-compare');
    // until something is chosen: the busiest units, as before
    await expect(c.locator('.one')).toHaveCount(2);
    await expect(c.locator('[data-virtual-mark]')).toHaveCount(0);
    await go(page, 'control?view=compare&ids=vm-shops,vm-offices');
    await expect(c.locator('.pick [data-virtual-mark]')).toHaveCount(2);
    await expect(c.locator('mc-chart path.line:not(.part)')).not.toHaveCount(0);
    await expect(c.locator('mc-chart [data-mc-part]').first()).toBeAttached();
    await expect(c.locator('.sum [role="row"]')).toHaveCount(3);
    await go(page, 'control?view=compare&ids=vm-shops,sh1&metric=power_factor');
    await expect(c.locator('[data-mc-no-factor]')).toBeVisible();
    expect.soft(await cut(page)).toEqual([]);
  });

  test('the diagram and the alerts know nothing of them', async ({ page }) => {
    await open(page, 'control?view=diagram');
    await expect(page.locator('mc-whole [data-stage] > *').first()).toBeVisible(); // METERS-DIAGRAM-ALL-2830: the whole tree is what opens
    await expect(page.locator('mc-whole a[href*="vm-"]')).toHaveCount(0);
    await open(page, 'control?view=diagram&tree=one');
    await expect(page.locator('mc-diagram')).toBeVisible();
    await expect(page.locator('mc-diagram a[href*="vm-"]')).toHaveCount(0);
    await go(page, 'control?view=alerts');
    await expect(page.locator('mc-alerts a[href*="vm-"]')).toHaveCount(0);
  });

  test('with 107 meters the list is as quick as without them', async ({ page }) => {
    const time = async (): Promise<number> => {
      const runs: number[] = [];
      for (let i = 0; i < 5; i += 1) {
        runs.push(await page.evaluate(async () => {
          const o = [...document.querySelectorAll('*')].flatMap(function deep(e): Element[] { return [e, ...(e.shadowRoot ? [...e.shadowRoot.querySelectorAll('*')].flatMap(deep) : [])]; }).find((e) => e.localName === 'mc-overview') as HTMLElement & { requestUpdate(): void; updateComplete: Promise<unknown> };
          const t = performance.now();
          for (let n = 0; n < 10; n += 1) {
            o.requestUpdate();
            await o.updateComplete;
          }
          return (performance.now() - t) / 10;
        }));
      }
      return runs.sort((a, b) => a - b)[2] as number;
    };
    await open(page, 'control', { q: '' });
    const without = await time();
    await open(page, 'control');
    const withThem = await time();
    test.info().annotations.push({ type: 'ms', description: `one drawing of the list: ${without.toFixed(1)} without, ${withThem.toFixed(1)} with five virtual meters` });
    expect(withThem).toBeLessThan(without * 2 + 10);
  });
});

test.describe('an account', () => {
  test('choosing a virtual meter copies its formula, and the screen says so', async ({ page }) => {
    await open(page, 'accounts/new');
    await page.locator('[data-picker-item="sh1"]').click();
    await page.locator('[data-next]').click();
    const e = page.locator('elec-formula-editor');
    await e.locator('[data-add-virtual]').click();
    await e.locator('[data-virtual-option="vm-offices"]').click();
    await expect(page.locator('[data-virtual-copied]')).toContainText('הועתקה לקבוצת המונים');
    await expect(page.locator('[data-virtual-copied]')).toContainText('לא ישנה את הקבוצה');
    // the nine offices, one chain as the server makes it: pluses and no brackets
    await expect(e.locator('[data-tok="meter"]')).toHaveCount(9);
    expect(new Set(await e.locator('[data-tok="op"]').allInnerTexts())).toEqual(new Set(['+']));
    await expect(e.locator('[data-elec="formula-editor"]')).toHaveAttribute('data-formula-state', 'ok');
    // more meters than an account holds: it is refused with the reason, and the formula stays
    const kept = await e.locator('[data-tok]').count();
    await e.locator('[data-add-virtual]').click();
    await e.locator('[data-virtual-option="vm-rest"]').click();
    await expect(page.locator('[data-virtual-copied]')).toContainText('64');
    await expect(e.locator('[data-tok]')).toHaveCount(kept);
  });

  test('a formula that counts a meter twice warns before the next step, until it does not', async ({ page }) => {
    await open(page, 'accounts/new', { q: '&virtual=twice' });
    await page.locator('[data-picker-item="sh1"]').click();
    await page.locator('[data-next]').click();
    const e = page.locator('elec-formula-editor');
    const warning = page.locator('[data-virtual-doubled]');
    await e.locator('[data-add-virtual]').click();
    await e.locator('[data-virtual-option="vm-offices"]').click();
    await expect(e.locator('[data-tok="meter"]')).toHaveCount(9);
    await expect(warning).toHaveCount(0);
    await e.locator('[data-add-virtual]').click();
    await e.locator('[data-virtual-option="vm-shops"]').click();
    await expect(warning).toContainText('תחויב פעמיים');
    // it is still there after the step was left and entered again
    await page.locator('[data-prev]').click();
    await page.locator('[data-next]').click();
    await expect(warning).toContainText('תחויב פעמיים');
    await e.locator('[data-add-virtual]').click();
    await e.locator('[data-virtual-option="vm-offices"]').click();
    await expect(warning).toHaveCount(0);
  });

  for (const size of Object.keys(SIZES) as Size[]) {
    for (const lang of ['he', 'en'] as const) {
      test(`meters chosen by hand, one behind the other at any depth, warn and block nothing: ${size}, ${lang}`, async ({ page }) => {
        await open(page, 'accounts/new', { size, lang });
        // the shop is two levels under the main meter; the board between them is not in the formula
        for (const id of ['main', 'sh1']) await page.locator(`[data-picker-item="${id}"]`).click();
        await page.locator('[data-next]').click();
        const warning = page.locator('[data-virtual-doubled]');
        await expect(warning).toContainText(lang === 'he' ? 'תחויב פעמיים' : 'charged twice');
        await expect(warning).toHaveCount(1);
        await settle(page);
        await expect(warning).toBeInViewport({ ratio: 1 });
        expect(await page.evaluate(() => (document.scrollingElement as HTMLElement).scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
        expect(await warning.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
        if (lang === 'en') expect(await hebrew(page, '[data-virtual-doubled] .alert')).toEqual([]);
        // the main meter less the shop is no double count
        await page.locator('[data-preset-btn="mainsub"]').click();
        await expect(warning).toHaveCount(0);
        await page.locator('[data-preset-btn="sum"]').click();
        await expect(warning).toHaveCount(1);
        // after a change the step is closed until the formula was tried on the last month; the warning does not keep it closed
        await expect(page.locator('sw-button[data-next]')).not.toHaveAttribute('disabled');
        await expect(warning).toHaveCount(1);
        await page.locator('[data-next]').click();
        await expect(page.locator('elec-formula-editor')).toHaveCount(0);
      });
    }
  }

  test('the last choice wins, also when the answer about the one before it comes later', async ({ page }) => {
    await open(page, 'accounts/new');
    await page.locator('[data-picker-item="sh1"]').click();
    await page.locator('[data-next]').click();
    const e = page.locator('elec-formula-editor');
    await expect(e.locator('[data-tok="meter"]')).toHaveCount(1);
    await page.evaluate(async () => {
      const file = '/src/electricity/virtual-mock.ts';
      const { demoVirtual } = (await import(/* @vite-ignore */ file)) as { demoVirtual: { one: (id: string) => Promise<unknown> } };
      const ask = demoVirtual.one;
      demoVirtual.one = async (id) => {
        const got = await ask(id);
        if (id === 'vm-offices') await new Promise((r) => setTimeout(r, 1500));
        return got;
      };
    });
    await e.locator('[data-add-virtual]').click();
    await e.locator('[data-virtual-option="vm-offices"]').click();
    await e.locator('[data-add-virtual]').click();
    await e.locator('[data-virtual-option="vm-shared"]').click();
    await expect(e.locator('[data-tok="meter"]')).toHaveCount(3);
    await page.waitForTimeout(2000);
    await expect(e.locator('[data-tok="meter"]')).toHaveCount(3);
    await expect(page.locator('[data-virtual-copied]')).toContainText('הועתקה לקבוצת המונים');
    // and what a person writes while a copy is on its way stays
    await e.locator('[data-add-virtual]').click();
    await e.locator('[data-virtual-option="vm-offices"]').click();
    await e.evaluate((el) => el.dispatchEvent(new CustomEvent('change', { detail: { tokens: [{ t: 'm', id: 'sh1' }], valid: true } })));
    await expect(e.locator('[data-tok="meter"]')).toHaveCount(1);
    await page.waitForTimeout(2000);
    await expect(e.locator('[data-tok="meter"]')).toHaveCount(1);
    await expect(page.locator('[data-virtual-copied]')).toHaveCount(0);
  });
});

test.describe('every size, both languages, the names that break a screen', () => {
  for (const size of Object.keys(SIZES) as Size[]) {
    for (const lang of ['he', 'en'] as const) {
      test(`${size}, ${lang}`, async ({ page }) => {
        test.setTimeout(240_000);
        const errors: string[] = [];
        page.on('pageerror', (e) => errors.push(e.message));
        for (const data of ['', '&data=worst']) {
          const c = { size, lang, q: `&virtual=some${data}` };
          // what the building without virtual meters shows at this size is the measure: they do not make anything wider (long names scroll in the table of the meters page)
          await open(page, 'meters', { ...c, q: data });
          await marked(page);
          const before = await cut(page, true);
          const bare: Record<string, string[]> = {};
          for (const words of ['control', 'control?values=energy', 'control?dense=1']) {
            await go(page, words);
            bare[words] = await cut(page);
          }
          await open(page, 'control', c);
          for (const words of ['control', 'control?values=energy', 'control?place=_virtual&values=energy', 'control?dense=1', 'control?view=compare&ids=vm-shops,vm-rest,sh1', 'control?meter=vm-shops', 'control?meter=vm-shops&part=charts', 'control?meter=vm-shops&part=use', 'control?meter=vm-rest', 'control?meter=vm-shared']) {
            await go(page, words);
            // the band on top is that of the whole building in its own entry too: a number that is too long for it there is not of the virtual meters
            // how many rows fit is measured after they are drawn: on a busy machine the right number of them comes a moment later
            let now = await cut(page);
            for (let i = 0; i < 8 && now.length; i++) {
              await page.waitForTimeout(500);
              now = await cut(page);
            }
            const known = bare[words] ?? (words.includes('place=_virtual') ? bare['control?values=energy'] : []);
            expect.soft(now.filter((x) => !known?.includes(x)), `${words}${data}`).toEqual([]);
            if (lang === 'en' && !data) expect.soft(await hebrew(page, 'vm-page, mc-compare .pick'), words).toEqual([]);
          }
          await go(page, 'meters');
          await marked(page);
          expect.soft(await cut(page, true), `meters${data}`).toEqual(before);
          await go(page, 'meters?dlg=virtual');
          await page.locator('vm-dialog [data-offer]').first().click();
          await checked(page);
          expect.soft(await cut(page, true), `the dialog${data}`).toEqual(before);
          if (lang === 'en' && !data) expect.soft(await hebrew(page, 'vm-dialog'), 'the dialog').toEqual([]);
        }
        expect(errors).toEqual([]);
      });
    }
  }
});
