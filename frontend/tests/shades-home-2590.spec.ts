import { expect, test, type Locator, type Page } from '@playwright/test';
import { settle } from './helpers/settle';
import { mockHome, overview, type HomeMock } from './home-simple-mocks';

// SHADES-HOME-2590: the shades screen of the home interface as the owner approved it (mockup_player_shades_2026-12-08, tab "תריסים בממשק
// הבית", states 1-4). Mocked backend (home-simple-mocks.ts) with the mockup's eight shades: a card per shade (drawing, name, the light
// slider, ONE button, the star), a drag only marks a target and the confirm moves it (set_cover_position through the device action route,
// confirmed), stop at once, the panel with the big drawing, favourite positions (PUT /home/shades/{id}/favourites) and the slat tilt.
// Screenshots of the four states (desktop + phone, light + dark) for the compare page: test-results/shades-home-2590/.

const SHOTS = 'test-results/shades-home-2590';

type Fav = { v: number; n?: string };
const shade = (id: string, name: string, pos: number | null, o: { kind?: string; tilt?: number | null; hasPos?: boolean; favs?: Fav[]; can?: boolean; ok?: boolean; state?: string } = {}) => ({
  entity_id: `cover.${id}`, name, domain: 'cover', state: o.state ?? ((pos ?? 0) > 0 ? 'open' : 'closed'), available: o.ok ?? true, active: (pos ?? 0) > 0,
  can_control: o.can ?? true, position: o.hasPos === false ? null : pos, moving: false, tilt: o.tilt ?? null, kind: o.kind ?? 'roller',
  has_position: o.hasPos ?? true, has_tilt: o.tilt != null, favourites: o.favs ?? [],
});

/** The mockup's eight shades, placed in the demo house's rooms. */
function shadesOverview(can = true) {
  const ov = overview('demo');
  const by: Record<string, unknown[]> = {
    living: [shade('big', 'תריס גדול', 70, { tilt: 40, favs: [{ v: 20, n: 'אוורור' }, { v: 50, n: 'חצי' }, { v: 85, n: 'בוקר' }], can }),
      shade('balcony', 'תריס מרפסת', 0, { favs: [{ v: 50, n: 'חצי' }], can })],
    kitchen: [shade('kwin', 'חלון מטבח', 30, { kind: 'window', favs: [{ v: 15, n: 'אוורור' }], can })],
    master: [shade('bed', 'תריס חדר שינה', 100, { tilt: 100, can })],
    yuval: [shade('kids', 'תריס חדר ילדים', 0, { can })],
    parking: [shade('drive', 'שער חניה', 0, { kind: 'gate', hasPos: false, can })],
    office: [shade('study', 'חלון חדר עבודה', 0, { kind: 'window', can })],
    maya: [shade('util', 'תריס מרפסת שירות', 45, { ok: false, can: false })],
  };
  for (const r of ov.rooms as { id: string; shades: unknown[] }[]) r.shades = by[r.id] ?? [];
  return ov;
}

async function open(page: Page, o: { can?: boolean; scheme?: 'light' | 'dark'; lang?: 'en' } = {}): Promise<HomeMock & { favs: { id: string; body: unknown }[] }> {
  const m = await mockHome(page, { layout: o.scheme ? { scheme: o.scheme } : {} });
  const ov = shadesOverview(o.can ?? true);
  const favs: { id: string; body: unknown }[] = [];
  await page.route('**/api/v1/home/overview', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ov) }));
  if (o.lang) await page.route('**/api/v1/me/prefs', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ prefs: { 'ui.lang': o.lang }, stored: ['ui.lang'], updated_at: null }) }));
  await page.route('**/api/v1/home/shades/*/favourites', (r) => {
    const id = decodeURIComponent(new URL(r.request().url()).pathname.split('/').slice(-2)[0]);
    const body = r.request().postDataJSON() as { favourites: Fav[] };
    favs.push({ id, body });
    for (const room of ov.rooms as { shades: { entity_id: string; favourites: Fav[] }[] }[]) for (const s of room.shades) if (s.entity_id === id) s.favourites = body.favourites;
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ entity_id: id, favourites: body.favourites }) });
  });
  await page.goto('/#/home/shades');
  await page.locator('sw-home').waitFor();
  await expect.poll(() => page.evaluate(() => !!document.querySelector('sw-app')?.shadowRoot?.querySelector('sw-home')?.shadowRoot?.querySelector('.hs.v2 .lcard.shd'))).toBe(true);
  await settle(page);
  return Object.assign(m, { favs });
}

const home = (page: Page) => page.locator('sw-home');
const card = (page: Page, name: string) => home(page).locator('.lcard.shd', { has: page.locator('.ln b', { hasText: new RegExp(`^${name}$`) }) });
const actionsOf = (m: HomeMock) => m.calls.filter((c) => c.path.startsWith('ha/entities/')).map((c) => {
  const b = c.body as { allowed_action_id: string; args?: Record<string, unknown>; confirmation_grant?: string };
  return `${c.path.split('/')[2]} ${b.allowed_action_id}${b.args && Object.keys(b.args).length ? ' ' + JSON.stringify(b.args) : ''}${b.confirmation_grant ? ' confirmed' : ''}`;
});

/** A slider dragged to a value: the range input's own value and input event (what a drag or an arrow key gives). */
async function drag(slider: Locator, v: number) {
  await slider.locator('input[type=range]').evaluate((el, val) => {
    const i = el as HTMLInputElement;
    i.value = String(val);
    i.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
  }, v);
}

test.describe('SHADES-HOME-2590 the shades screen', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'sizes are set per test'));

  test('state 1: a card per shade - drawing by kind, name, the slider with favourite ticks, one button, the star; no scrolling', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page);
    await expect(home(page).locator('.lcard.shd')).toHaveCount(8); // eight a page on a computer
    const big = card(page, 'תריס גדול');
    await expect(big.locator('.shd-dr svg[data-kind="roller"]')).toHaveCount(1);
    await expect(card(page, 'חלון מטבח').locator('svg[data-kind="window"]')).toHaveCount(1);
    await expect(card(page, 'שער חניה').locator('svg[data-kind="gate"]')).toHaveCount(1);
    await expect(big.locator('.dim-tick')).toHaveCount(3);
    await expect(big.locator('[data-act="shdCtx"]')).toHaveAttribute('aria-label', /^סגור/);
    await expect(card(page, 'תריס מרפסת').locator('[data-act="shdCtx"]')).toHaveAttribute('aria-label', /^פתח/);
    // a gate without a position: no slider; an unavailable shade: dimmed, its controls off
    await expect(card(page, 'שער חניה')).toContainText('פתיחה וסגירה בלבד');
    await expect(card(page, 'שער חניה').locator('input[type=range]')).toHaveCount(0);
    const na = card(page, 'תריס מרפסת שירות');
    await expect(na).toHaveClass(/\bna\b/);
    await expect(na).toContainText('לא זמין כרגע');
    await expect(na.locator('[data-act="shdCtx"]')).toBeDisabled();
    const fits = await page.evaluate(() => {
      const root = document.querySelector('sw-app')!.shadowRoot!.querySelector('sw-home')!.shadowRoot!;
      const main = root.querySelector('#main') as HTMLElement;
      return main.scrollHeight - main.clientHeight <= 1 && document.scrollingElement!.scrollHeight - document.scrollingElement!.clientHeight <= 1;
    });
    expect(fits).toBe(true);
  });

  test('state 2: a drag only marks the target; the one button turns into confirm and the shade moves after it', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const m = await open(page);
    const big = card(page, 'תריס גדול');
    await drag(big.locator('.shd-dim'), 85);
    await expect(big).toContainText('ממתין לאישור');
    await expect(big.locator('.shd-dim')).toHaveClass(/\btgt\b/);
    await expect(big.locator('.dim-v')).toContainText('70%');
    await expect(big.locator('.dim-v')).toContainText('85%');
    await expect(big.locator('[data-act="shdCtx"]')).toHaveAttribute('aria-label', /^אישור/);
    expect(actionsOf(m)).toEqual([]); // nothing moved while dragging
    await page.screenshot({ path: `${SHOTS}/desktop-light-s2-marked.png` });
    await big.locator('[data-act="shdCtx"]').click();
    await expect.poll(() => actionsOf(m)).toEqual(['cover.big cover.set_cover_position {"position":85} confirmed']);
    // state 3: while it moves - the target stays marked, the button is "stop", stop is sent at once (never asked twice)
    await expect(big.locator('[data-act="shdCtx"]')).toHaveAttribute('aria-label', /^עצור/);
    await expect(big).toHaveAttribute('data-phase', 'moving');
    await page.screenshot({ path: `${SHOTS}/desktop-light-s3-moving.png` });
    await big.locator('[data-act="shdCtx"]').click();
    await expect.poll(() => actionsOf(m)).toEqual(['cover.big cover.set_cover_position {"position":85} confirmed', 'cover.big cover.stop_cover']);
    await expect(big).toHaveAttribute('data-phase', 'idle');
  });

  test('the slider snaps to a favourite position; Escape drops the mark; an end is open / close', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const m = await open(page);
    const big = card(page, 'תריס גדול');
    await drag(big.locator('.shd-dim'), 50);
    await expect(big.locator('.dim-v')).toContainText('50%');
    await big.locator('input[type=range]').press('Escape');
    await expect(big).toHaveAttribute('data-phase', 'idle');
    await drag(big.locator('.shd-dim'), 100);
    await big.locator('input[type=range]').press('Enter');
    await expect.poll(() => actionsOf(m)).toEqual(['cover.big cover.open_cover confirmed']);
  });

  test('state 4: the panel - big drawing, favourite positions (saved as percent, named in edit), tilt confirmed with the position', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const m = await open(page);
    await card(page, 'תריס גדול').locator('.ln').click();
    const sh = home(page).locator('.sheet.shd-sheet');
    await expect(sh).toBeVisible();
    await settle(page);
    await expect(sh.locator('.shd-big svg[data-kind="roller"]')).toBeVisible();
    await expect(sh.locator('.shd-fav')).toHaveText(['אוורור · 20%', 'חצי · 50%', 'בוקר · 85%']);
    await page.screenshot({ path: `${SHOTS}/desktop-light-s4-panel.png` });
    // a favourite marks its position; the tilt slider adds a tilt; one confirm sends both
    await sh.locator('.shd-fav', { hasText: 'חצי' }).click();
    await drag(sh.locator('.shd-dim[data-shd="tilt"]'), 80);
    await expect(sh.locator('[data-act="shdConfirm"]')).toContainText('50%');
    await expect(sh.locator('[data-act="shdConfirm"]')).toContainText('הטיה 80%');
    expect(actionsOf(m)).toEqual([]);
    await sh.locator('[data-act="shdConfirm"]').click();
    await expect.poll(() => actionsOf(m)).toEqual(['cover.big cover.set_cover_position {"position":50} confirmed', 'cover.big cover.set_cover_tilt_position {"tilt_position":80} confirmed']);
    // save the current position: the percent only; a fourth one is the last that fits
    await drag(sh.locator('.shd-dim[data-shd="pos"]'), 35);
    await sh.locator('[data-act="shdFavAdd"]').click();
    await expect.poll(() => m.favs.map((f) => JSON.stringify(f.body))).toEqual(['{"favourites":[{"v":20,"n":"אוורור"},{"v":35},{"v":50,"n":"חצי"},{"v":85,"n":"בוקר"}]}']);
    await expect(sh.locator('[data-act="shdFavAdd"]')).toHaveCount(0); // four: no more
    // edit: name the new one, remove another
    await sh.locator('[data-act="shdFavEdit"]').click();
    await sh.locator('[data-act="shdFavName"]').nth(1).click();
    await sh.locator('.shd-name input').fill('קריאה');
    await sh.locator('.shd-name button').click();
    await expect.poll(() => JSON.stringify(m.favs.at(-1)?.body)).toBe('{"favourites":[{"v":20,"n":"אוורור"},{"v":35,"n":"קריאה"},{"v":50,"n":"חצי"},{"v":85,"n":"בוקר"}]}');
    await sh.locator('[data-act="shdFavRm"]').first().click();
    await expect.poll(() => JSON.stringify(m.favs.at(-1)?.body)).toBe('{"favourites":[{"v":35,"n":"קריאה"},{"v":50,"n":"חצי"},{"v":85,"n":"בוקר"}]}');
    expect(m.favs.every((f) => f.id === 'cover.big')).toBe(true);
    // closing the panel drops an unconfirmed mark
    await drag(sh.locator('.shd-dim[data-shd="pos"]'), 10);
    await sh.locator('[data-act="shdClose"]').click();
    await expect(sh).toHaveCount(0);
    await expect(card(page, 'תריס גדול')).toHaveAttribute('data-phase', /idle|moving/);
    await expect(card(page, 'תריס גדול')).not.toContainText('ממתין לאישור');
  });

  test('the big drawing drags: up and down for a roller', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const m = await open(page);
    await card(page, 'תריס חדר ילדים').locator('.shd-dr').click();
    const sh = home(page).locator('.sheet.shd-sheet');
    await settle(page);
    const box = (await sh.locator('.shd-big svg').boundingBox())!;
    // the drawing's window spans 22 % .. 84 % of its height: the middle is half open
    await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.53);
    await page.mouse.down();
    await page.mouse.up();
    await expect(sh.locator('[data-act="shdConfirm"]')).toContainText('50%');
    expect(actionsOf(m)).toEqual([]);
  });

  test('a person who may not move the shades sees them, cannot mark, confirm or save positions', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const m = await open(page, { can: false });
    const big = card(page, 'תריס גדול');
    await expect(big.locator('[data-act="shdCtx"]')).toBeDisabled();
    await expect(big.locator('input[type=range]')).toBeDisabled();
    await big.locator('.ln').click();
    const sh = home(page).locator('.sheet.shd-sheet');
    await expect(sh.locator('[data-act="shdFavAdd"]')).toHaveCount(0);
    await expect(sh.locator('[data-act="shdFavEdit"]')).toHaveCount(0);
    await expect(sh.locator('.shd-fav').first()).toBeDisabled();
    expect(actionsOf(m)).toEqual([]);
    expect(m.favs).toEqual([]);
  });

  test('phone: four a page with paging, the slider under the name, the panel from below; nothing scrolls', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page);
    await expect(home(page).locator('.lcard.shd')).toHaveCount(4);
    await expect(home(page).locator('.pager')).toBeVisible();
    const small = await home(page).locator('.lcard.shd button:not([disabled]), .lcard.shd input:not([disabled])').evaluateAll((els) =>
      els.map((e) => e.getBoundingClientRect()).filter((r) => r.width && Math.min(r.width, r.height) < 43.5).length);
    expect(small).toBe(0); // touch targets of 44 px at least
    await page.screenshot({ path: `${SHOTS}/phone-light-s1.png` });
    await card(page, 'תריס גדול').locator('.ln').click();
    const sh = home(page).locator('.sheet.shd-sheet.bottom');
    await expect(sh).toBeVisible();
    await settle(page);
    const inView = await sh.evaluate((el) => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1 && el.scrollHeight <= el.clientHeight + 1; });
    expect(inView).toBe(true);
    await page.screenshot({ path: `${SHOTS}/phone-light-s4-panel.png` });
  });

  test('English: the words and the arrow follow the interface language, the drawing is never mirrored', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    // the language as evidence-fix-mh3-2571 sets it: the server's ui.lang and the page's mirror
    await page.addInitScript(() => { try { localStorage.setItem('sw.ui.lang', 'en'); } catch { /* about:blank */ } });
    await open(page, { lang: 'en' });
    expect(await page.evaluate(() => document.documentElement.lang)).toMatch(/^en/);
    const big = card(page, 'תריס גדול'); // a device's own name is never translated
    await expect(big.locator('[data-act="shdCtx"]')).toHaveAttribute('aria-label', /^Close/);
    await drag(big.locator('.shd-dim'), 85);
    await expect(big.locator('[data-shd-st]')).toContainText('Waiting for confirmation');
    await expect(big.locator('[data-act="shdCtx"]')).toHaveAttribute('aria-label', /^Confirm/);
    await expect(big.locator('svg.sd')).toHaveCSS('direction', 'ltr');
    await page.screenshot({ path: `${SHOTS}/desktop-light-en-s2.png` });
  });

  for (const scheme of ['light', 'dark'] as const) {
    for (const dev of [{ id: 'desktop', width: 1440, height: 900 }, { id: 'phone', width: 390, height: 844 }]) {
      test(`compare shots: ${dev.id} ${scheme}`, async ({ page }) => {
        await page.setViewportSize({ width: dev.width, height: dev.height });
        await open(page, { scheme });
        await page.screenshot({ path: `${SHOTS}/${dev.id}-${scheme}-s1.png` });
        const big = card(page, 'תריס גדול');
        await drag(big.locator('.shd-dim'), 85);
        await page.screenshot({ path: `${SHOTS}/${dev.id}-${scheme}-s2.png` });
        await big.locator('[data-act="shdCtx"]').click();
        await page.screenshot({ path: `${SHOTS}/${dev.id}-${scheme}-s3.png` });
        await big.locator('[data-act="shdCtx"]').click();
        await big.locator('.ln').click();
        await settle(page);
        await page.screenshot({ path: `${SHOTS}/${dev.id}-${scheme}-s4.png` });
      });
    }
  }
});
