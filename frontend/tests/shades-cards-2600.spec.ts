import { expect, test, type Locator, type Page } from '@playwright/test';
import { settle } from './helpers/settle';
import type { HomeMock } from './home-simple-mocks';
import { openShades } from './shades-home-2590-mocks';

// SHADES-CARDS-2600 (owner-approved follow-up of SHADES-HOME-2590): a shade in the favourites of the home screen and of a room screen is
// the shades screen's card - the drawing by kind, the name and state, the slider with the favourite ticks and ONE button (open / close,
// "אישור" once a target is marked, "עצור" while it moves) - instead of the old open / stop / close trio. A drag only marks; the shade moves
// after the confirm, through the same device action route. Mocked backend (the eight shades of shades-home-2590-mocks.ts); every project
// (desktop 1440x900, tablet 1024x768, phone 390x844) at its own size. Pictures for the compare page: test-results/shades-cards-2600/.

const SHOTS = 'test-results/shades-cards-2600';
const shade = (id: string) => ({ t: 'shade', id: `cover.${id}` });
/** "הבית שלי": four shades of four rooms (a roller with favourite positions, a gate without a position, a window, an unavailable one);
 *  the living room: its two shades */
const FAVS = { home: [shade('big'), shade('drive'), shade('kwin'), shade('util')], living: [shade('big'), shade('balcony')] };

const home = (page: Page) => page.locator('sw-home');
const widget = (page: Page, id: string) => home(page).locator(`.wdg[data-ft="shade"][data-fid="cover.${id}"]`);
const actionsOf = (m: HomeMock) => m.calls.filter((c) => c.path.startsWith('ha/entities/')).map((c) => {
  const b = c.body as { allowed_action_id: string; arguments?: Record<string, unknown>; confirmation_grant?: string };
  return `${c.path.split('/')[2]} ${b.allowed_action_id}${b.arguments && Object.keys(b.arguments).length ? ' ' + JSON.stringify(b.arguments) : ''}${b.confirmation_grant ? ' confirmed' : ''}`;
});

const open = (page: Page, route: string, scheme?: 'light' | 'dark') => openShades(page, { route, favourites: FAVS, ready: '.hs.v2 .wdg .wshd', ...(scheme ? { scheme } : {}) });

async function drag(slider: Locator, v: number) {
  await slider.locator('input[type=range]').evaluate((el, val) => {
    const i = el as HTMLInputElement;
    i.value = String(val);
    i.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
  }, v);
}

/** No scroll on the page, the shell, the main area or the favourites grid (control screens page, never scroll). */
const scrolls = (page: Page) => page.evaluate(() => {
  const root = document.querySelector('sw-app')!.shadowRoot!.querySelector('sw-home')!.shadowRoot!;
  const out: string[] = [];
  const doc = document.scrollingElement!;
  if (doc.scrollHeight - doc.clientHeight > 1) out.push('document');
  for (const sel of ['.hs', '#main', '.hs-main', '.wgrid']) {
    const el = root.querySelector(sel) as HTMLElement | null;
    if (el && el.scrollHeight - el.clientHeight > 1) out.push(`${sel} ${el.scrollHeight}>${el.clientHeight}`);
  }
  return out;
});

/** Every control of a shade widget lies inside its cell (the widget clips: a control cut off would be lost) and is at least 44 px. */
async function fitsAndTouch(w: Locator) {
  const cell = (await w.boundingBox())!;
  for (const sel of ['.shd-dr', '.ln', '.shd-dim', '.shd-ctx']) {
    const b = (await w.locator(sel).boundingBox())!;
    expect(b, sel).not.toBeNull();
    expect(b.y, `${sel} top`).toBeGreaterThanOrEqual(cell.y - 0.5);
    expect(b.y + b.height, `${sel} bottom`).toBeLessThanOrEqual(cell.y + cell.height + 0.5);
    expect(b.x, `${sel} start`).toBeGreaterThanOrEqual(cell.x - 0.5);
    expect(b.x + b.width, `${sel} end`).toBeLessThanOrEqual(cell.x + cell.width + 0.5);
    expect(b.height, `${sel} height`).toBeGreaterThanOrEqual(44);
    if (sel !== '.ln' && sel !== '.shd-dim') expect(b.width, `${sel} width`).toBeGreaterThanOrEqual(44);
  }
}

test.describe('SHADES-CARDS-2600 the shade card in the favourites', () => {
  test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');

  test('home screen: each shade favourite is the shades screen card - drawing by kind, name + room, slider with ticks, one button; no trio, no scrolling', async ({ page }) => {
    await open(page, 'r/home');
    await expect(home(page).locator('.wdg[data-ft="shade"]')).toHaveCount(4);
    await expect(home(page).locator('.wdg .trio, [data-act="shade"]')).toHaveCount(0);
    const big = widget(page, 'big');
    await expect(big.locator('.wshd .shd-dr svg[data-kind="roller"]')).toHaveCount(1);
    await expect(widget(page, 'kwin').locator('svg[data-kind="window"]')).toHaveCount(1);
    await expect(widget(page, 'drive').locator('svg[data-kind="gate"]')).toHaveCount(1);
    await expect(big.locator('.ln b')).toHaveText('תריס גדול');
    await expect(big.locator('[data-shd-st]')).toContainText('סלון'); // "הבית שלי" is no room: the shade's room is named
    await expect(big.locator('.dim-tick')).toHaveCount(3);
    await expect(big.locator('.star')).toHaveCount(0); // the widget is the favourite
    await expect(big.locator('[data-act="shdCtx"]')).toHaveAttribute('aria-label', /^סגור/);
    await expect(widget(page, 'drive')).toContainText('פתיחה וסגירה בלבד');
    await expect(widget(page, 'drive').locator('input[type=range]')).toHaveCount(0);
    await expect(widget(page, 'drive').locator('[data-act="shdCtx"]')).toHaveAttribute('aria-label', /^פתח/);
    const na = widget(page, 'util');
    await expect(na.locator('.wshd')).toHaveClass(/\bna\b/);
    await expect(na).toContainText('לא זמין כרגע');
    await expect(na.locator('[data-act="shdCtx"]')).toBeDisabled();
    for (const id of ['big', 'drive', 'kwin', 'util']) await fitsAndTouch(widget(page, id));
    expect(await scrolls(page)).toEqual([]);
  });

  test('home screen: a drag only marks; the one button confirms, then stops - through the device action route', async ({ page }) => {
    const m = await open(page, 'r/home');
    const big = widget(page, 'big');
    await drag(big.locator('.shd-dim'), 85);
    await expect(big.locator('[data-shd-st]')).toContainText('ממתין לאישור');
    await expect(big.locator('.shd-dim')).toHaveClass(/\btgt\b/);
    await expect(big.locator('.dim-v')).toContainText('70%');
    await expect(big.locator('.dim-v')).toContainText('85%');
    await expect(big.locator('[data-act="shdCtx"]')).toHaveAttribute('aria-label', /^אישור/);
    expect(actionsOf(m)).toEqual([]); // nothing moved while dragging
    await big.locator('[data-act="shdCtx"]').click();
    await expect.poll(() => actionsOf(m)).toEqual(['cover.big cover.set_cover_position {"position":85} confirmed']);
    await expect(big.locator('.wshd')).toHaveAttribute('data-phase', 'moving');
    await expect(big.locator('[data-act="shdCtx"]')).toHaveAttribute('aria-label', /^עצור/);
    await big.locator('[data-act="shdCtx"]').click();
    await expect.poll(() => actionsOf(m)).toEqual(['cover.big cover.set_cover_position {"position":85} confirmed', 'cover.big cover.stop_cover']);
    await expect(big.locator('.wshd')).toHaveAttribute('data-phase', 'idle');
    // a gate without a position: the button marks the other end, a second tap confirms it as open
    const gate = widget(page, 'drive');
    await gate.locator('[data-act="shdCtx"]').click();
    await expect(gate.locator('[data-act="shdCtx"]')).toHaveAttribute('aria-label', /^אישור/);
    expect(actionsOf(m)).toHaveLength(2);
    await gate.locator('[data-act="shdCtx"]').click();
    await expect.poll(() => actionsOf(m)).toContain('cover.drive cover.open_cover confirmed');
  });

  test('home screen: the drawing opens the shade panel; closing it drops the mark', async ({ page }) => {
    const m = await open(page, 'r/home');
    const big = widget(page, 'big');
    await drag(big.locator('.shd-dim'), 50);
    await big.locator('.shd-dr').click();
    const sh = home(page).locator('.sheet.shd-sheet');
    await expect(sh).toBeVisible();
    await expect(sh.locator('h2')).toHaveText('תריס גדול');
    await expect(sh.locator('.shd-fav')).toHaveCount(3);
    await expect(sh.locator('[data-act="shdConfirm"]')).toContainText('50%'); // the widget's mark is the panel's mark
    await sh.locator('[data-act="shdClose"]').first().click();
    await expect(sh).toHaveCount(0);
    await expect(big.locator('.wshd')).toHaveAttribute('data-phase', 'idle');
    expect(actionsOf(m)).toEqual([]);
  });

  test('room screen: the room\'s shade favourite is the same card (no room name), inside its cell, no scrolling', async ({ page }) => {
    const m = await open(page, 'r/living');
    const big = widget(page, 'big');
    await expect(big.locator('.wshd')).toHaveCount(1);
    await expect(home(page).locator('.wdg .trio, [data-act="shade"]')).toHaveCount(0);
    await expect(big.locator('[data-shd-st]')).not.toContainText('סלון');
    await fitsAndTouch(big);
    expect(await scrolls(page)).toEqual([]);
    await drag(big.locator('.shd-dim'), 20); // a favourite position: the tick's value
    await big.locator('input[type=range]').press('Enter');
    await expect.poll(() => actionsOf(m)).toEqual(['cover.big cover.set_cover_position {"position":20} confirmed']);
  });

  test('pictures: home and room favourites, light and dark (compare page)', async ({ page }, info) => {
    for (const scheme of ['light', 'dark'] as const) {
      for (const route of ['r/home', 'r/living']) {
        await page.unrouteAll({ behavior: 'ignoreErrors' });
        await page.goto('about:blank');
        await openShades(page, { route, favourites: FAVS, ready: '.hs.v2 .wgrid', scheme });
        await settle(page);
        await page.screenshot({ path: `${SHOTS}/${info.project.name}-${scheme}-${route.replace('r/', '')}.png` });
      }
    }
  });
});
