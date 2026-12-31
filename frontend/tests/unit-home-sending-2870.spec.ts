import { expect, test, type Page } from '@playwright/test';
import { ORIGIN, serveApp, stand, still } from './helpers/whole-app';
import { mockFavs } from './home-favorites-2500-mocks';
import { mockHome } from './home-simple-mocks';
import { NOW_ISO } from './wiskey-stations-mocks';

// HOME-SENDING-2870 (docs/changes/HOME-SENDING-2870.md, owner answer 17a): from the press until the answer, the button of a door or a scene shows a turning ring and
// "שולח…", and the line of the door goes on saying what is known. The whole application on a mocked page: nothing is opened, locked or run anywhere.
//   npx playwright test -c playwright.unit.config.ts tests/unit-home-sending-2870.spec.ts --workers=1
//   SW_SHOTS=<folder> also keeps the pictures
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
test.setTimeout(90_000);

const act = (name: string) => `sw-home [data-act="${name}"]`;
const PHYSICAL = /\/api\/v1\/(ha\/entities\/lock\.[^/]+\/actions|automations\/scene\/[^/]+\/apply|intercom\/stations\/[^/]+\/release)$/;
const SENDING = { he: 'שולח…', en: 'Sending…' } as const;
type Lang = keyof typeof SENDING;

async function open(page: Page, hash: string, mock: (page: Page) => Promise<unknown>, lang: Lang = 'he') {
  if (lang !== 'he') {
    await page.addInitScript((l) => localStorage.setItem('sw.ui.lang', l), lang);
  }
  await serveApp(page, NOW_ISO);
  await mock(page);
  if (lang !== 'he') await page.route('**/api/v1/me/prefs', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ prefs: { 'ui.lang': lang } }) }));
  let go = () => undefined as void;
  const gate = new Promise<void>((res) => { go = () => res(); });
  await page.route(PHYSICAL, async (r) => { await gate; return r.fallback(); });
  await page.goto(`${ORIGIN}/${hash}`);
  return { go };
}
const shot = async (page: Page, name: string) => { if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/${name}.png` }); };
/** Every word of the button is inside it, and the button is inside its row, clear of the door's name. */
const fits = (page: Page, sel: string) => page.locator(sel).first().evaluate((b) => {
  const box = b.getBoundingClientRect();
  const row = b.closest('.tile')!.getBoundingClientRect();
  const name = b.closest('.tile')!.querySelector('.dn')?.getBoundingClientRect();
  return { inside: b.scrollWidth <= b.clientWidth + 1, row: box.left >= row.left - 1 && box.right <= row.right + 1, clear: !name || box.right <= name.left + 1 || box.left >= name.right - 1, page: document.documentElement.scrollWidth <= innerWidth };
});
const FITS = { inside: true, row: true, clear: true, page: true };

const SIZES = [[320, 640], [390, 844], [768, 1024], [1440, 900]] as const;
for (const [width, height] of SIZES)
  for (const lang of (width < 400 ? ['he', 'en'] : ['he']) as Lang[])
    test.describe(`${width} ${lang}`, () => {
      test.use({ viewport: { width, height } });
      test.beforeEach(() => test.skip(['tablet', 'mobile'].includes(test.info().project.name), 'its own sizes'));

      test('a door that is opened', async ({ page }) => {
        const { go } = await open(page, '#/home/doors', (p) => mockHome(p), lang);
        const ask = page.locator(act('doorAsk')).first();
        await expect(ask).toBeVisible({ timeout: 45_000 });
        await still(page);
        const row = page.locator('sw-home .tile').filter({ has: page.locator('[data-act="doorAsk"]') }).first();
        const word = await ask.innerText();
        const line = await row.locator('.dst').innerText();
        await ask.click();
        await stand(page);
        await page.locator(act('doorOpen')).click();
        await expect(ask).toContainText(SENDING[lang]);
        await expect(ask.locator('.turning')).toBeVisible();
        await expect(ask).toHaveAttribute('aria-disabled', 'true');
        await expect(ask).toHaveCSS('opacity', '1');
        expect(await row.locator('.dst').innerText(), 'what is known about the door stays').toBe(line);
        expect(await fits(page, act('doorAsk'))).toEqual(FITS);
        await expect(page.locator('sw-home .turning'), 'only the door that was pressed').toHaveCount(1);
        await page.clock.runFor(300);
        await shot(page, `17-door-${width}-${lang}`);
        go();
        await expect.poll(async () => { await page.clock.runFor(200); return ask.innerText(); }).toBe(word);
        await expect(page.locator('sw-home .turning')).toHaveCount(0);
      });

      test('a scene', async ({ page }) => {
        const { go } = await open(page, '#/home/scenes', (p) => mockFavs(p, { editable: ['none'] }), lang);
        const scene = page.locator(act('scene')).first();
        await expect(scene).toBeVisible({ timeout: 45_000 });
        await still(page);
        const card = page.locator('sw-home .tile').filter({ has: page.locator('[data-act="scene"]') }).first();
        const does = await card.locator('.ln .muted').innerText();
        await scene.click();
        await expect(card.locator('.ln .muted')).toHaveText(SENDING[lang]);
        await expect(scene.locator('.turning')).toBeVisible();
        expect(await fits(page, act('scene'))).toEqual(FITS);
        await page.clock.runFor(700);
        await shot(page, `17-scene-${width}-${lang}`);
        go();
        await expect.poll(async () => { await page.clock.runFor(200); return card.locator('.ln .muted').innerText(); }).toBe(does);
        await expect(page.locator('sw-home .turning')).toHaveCount(0);
      });

      test('a door and a scene among the favourites', async ({ page }) => {
        const favs = async (p: Page) => {
          await mockHome(p, { layout: {} } as never);
          await p.route('**/api/v1/home/prefs', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ favourites: { home: [{ t: 'door', id: 'lock.front' }, { t: 'scene', id: 'evening' }] }, layout: { welcomed: true }, seed: {} }) }));
        };
        const { go } = await open(page, '#/home/r/home', favs, lang);
        const scene = page.locator('sw-home .wg-btn.scene').first();
        await expect(scene).toBeVisible({ timeout: 45_000 });
        await still(page);
        const name = await scene.locator('.sn').innerText();
        await scene.click();
        await expect(scene.locator('.going')).toHaveText(SENDING[lang]);
        await expect(scene.locator('.sn')).toHaveText(name);
        const ask = page.locator('sw-home .wdg [data-act="doorAsk"]').first();
        await ask.click();
        await stand(page);
        await page.locator(act('doorOpen')).click();
        await expect(ask).toContainText(SENDING[lang]);
        await page.clock.runFor(300);
        await shot(page, `17-favourites-${width}-${lang}`);
        expect(await fits(page, 'sw-home .wdg [data-act="doorAsk"]')).toEqual(FITS);
        expect(await fits(page, 'sw-home .wg-btn.scene')).toEqual(FITS);
        // lint-wait: ok - the clock of the page stands still (a wait for a frame would never end), and it was run past the drawing above
        expect(await scene.evaluate((b) => b.scrollHeight <= b.clientHeight + 1), 'no word is cut below').toBe(true);
        go();
        await expect.poll(async () => { await page.clock.runFor(200); return page.locator('sw-home .turning').count(); }).toBe(0);
      });
    });

test('a door that is locked says it too', async ({ page }) => {
  const { go } = await open(page, '#/home/doors', (p) => mockFavs(p, { backDoor: true }));
  const lock = page.locator(act('doorLock')).first();
  await expect(lock).toBeVisible({ timeout: 45_000 });
  await still(page);
  await lock.click();
  await expect(lock).toContainText('שולח…');
  go();
  await expect.poll(async () => { await page.clock.runFor(200); return page.locator('sw-home .turning').count(); }).toBe(0);
});

test('a door that is opened from the call sheet', async ({ page }) => {
  const { go } = await open(page, '#/home/r/home', (p) => mockHome(p, { ringing: true }));
  const door = page.locator('sw-home-call [data-call-door]').first();
  await expect(door).toBeVisible({ timeout: 45_000 });
  await still(page);
  await door.click();
  await stand(page);
  await page.locator('sw-home-call [data-call-door-yes]').click();
  await expect(door).toContainText('שולח…');
  await expect(door.locator('.turning')).toBeVisible();
  await expect(door).toHaveCSS('opacity', '1');
  await page.clock.runFor(300);
  await shot(page, '17-call-1440-he');
  go();
  await expect.poll(async () => { await page.clock.runFor(200); return page.locator('sw-home-call .turning').count(); }).toBe(0);
});

test('with less motion the ring stands still, and the word says it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, '#/home/scenes', (p) => mockFavs(p, { editable: ['none'] }));
  const scene = page.locator(act('scene')).first();
  await expect(scene).toBeVisible({ timeout: 45_000 });
  await still(page);
  await scene.click();
  await expect(scene.locator('.turning')).toBeVisible();
  await expect(scene.locator('.turning')).toHaveCSS('animation-iteration-count', '1');
  await expect(page.locator('sw-home .tile .ln .muted').first()).toHaveText('שולח…');
});
