import { expect, test, type Locator, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { FAKE_MEDIA } from './live-fake-media';
import { settlePage } from './pixel-settle';
import { settle } from './helpers/settle';
import { openCameraMore } from './helpers/camera-menu';

// PLAYER-HA2612-2590 (owner decisions 08.12; the approved mockup private/planning/mockup_player_shades_2026-12-08.html, tab "נגן מצלמה"):
// the camera screen's digital zoom (the zoom group, double click, Ctrl + wheel, the hint of a plain wheel, the keys, drag, the mini-map
// only while zoomed, x6 at most), the "how the video arrives" badge in plain words with its opaque explanation panel, the audio button
// beside the "live" label, the screen kept on while watching (the Wake Lock API, stubbed here so its requests can be counted), the
// floating window (stubbed: headless Chromium has no real one), and the camera wall's per-tile badge, the refreshing still and the offline
// tile. Mocked backend and the drawn video of tests/live-fake-media.ts - nothing real is contacted.
//   SW_BASE_URL=http://127.0.0.1:4791/ npx playwright test tests/evidence-player-ha2612-2590.spec.ts --workers=2

const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
const ENCODING = { main: { codec: 'H.264', webrtc: 'ok', gov_length: 50, fps: 25 }, sub: { codec: 'H.264', webrtc: 'ok', gov_length: 50, fps: 25 } };
const CAMS = [
  { id: 'c1', name: 'כניסה ראשית', status: 'online' },
  { id: 'c2', name: 'שער אחורי', status: 'online', live_kind: 'still', still_refresh_s: 10 },
  { id: 'c3', name: 'מחסן', status: 'offline' },
  { id: 'c4', name: 'חניון', status: 'online' },
];

/** The Wake Lock and picture-in-picture stand-ins: every request / release is logged in `window.__wake` / `window.__pip`. */
const STUBS = () => {
  const w = window as unknown as Record<string, unknown>;
  const wake: string[] = [];
  w.__wake = wake;
  if (!(w as { __noWake?: boolean }).__noWake) {
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: {
        request: async (type: string) => {
          wake.push(`request ${type}`);
          const fns: (() => void)[] = [];
          const s = {
            released: false,
            release: async () => {
              if (s.released) return;
              s.released = true;
              wake.push('release');
              fns.forEach((f) => f());
            },
            addEventListener: (_t: string, f: () => void) => fns.push(f),
          };
          return s;
        },
      },
    });
  }
  const pip: string[] = [];
  w.__pip = pip;
  let floating: HTMLVideoElement | null = null;
  Object.defineProperty(Document.prototype, 'pictureInPictureEnabled', { configurable: true, get: () => true });
  Object.defineProperty(Document.prototype, 'pictureInPictureElement', { configurable: true, get: () => floating });
  (Document.prototype as unknown as { exitPictureInPicture: () => Promise<void> }).exitPictureInPicture = async function () {
    const v = floating;
    floating = null;
    pip.push('exit');
    v?.dispatchEvent(new Event('leavepictureinpicture'));
  };
  (HTMLVideoElement.prototype as unknown as { requestPictureInPicture: () => Promise<unknown> }).requestPictureInPicture = async function (this: HTMLVideoElement) {
    floating = this;
    pip.push('request');
    this.dispatchEvent(new Event('enterpictureinpicture'));
    return {};
  };
};

async function setup(page: Page, o: { noWake?: boolean; arrival?: 'issue' | 'always' } = {}) {
  await page.addInitScript((x) => {
    const w = window as unknown as Record<string, unknown>;
    w.__rtc = { main: 'ok', sub: 'ok' };
    if (x.noWake) w.__noWake = true;
    try {
      localStorage.setItem('sw.wall.count', '4');
      localStorage.removeItem('sw.wall.quality');
      localStorage.removeItem('sw.wall.cols');
      localStorage.removeItem('sw.live.works');
      localStorage.removeItem('sw.player.keep_awake');
    } catch {
      /* storage unavailable */
    }
  }, { noWake: !!o.noWake });
  await page.addInitScript(FAKE_MEDIA);
  await page.addInitScript(STUBS);
  await page.route('**/api/v1/**', async (route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === 'me') {
      const perms = ['video.live'];
      return json({ user: { id: 'u', username: 'dana', display_name: 'Dana', source: 'ingress' }, channel: 'local', remote: null, bindings: [], permissions_installation: perms, permissions_any: perms, has_access: true, permission_revision: 1, bootstrap_state: 'done' });
    }
    if (p === 'me/prefs') return json({ prefs: {}, stored: [], updated_at: null });
    if (p === 'media/video-policy') return json({ choice: 'webrtc', source: 'installation', explicit: true, installation: 'webrtc', personal: null, channel: 'local', order: ['webrtc'], remote: null });
    if (p === 'cameras') {
      const cameras = CAMS.map((c, i) => ({ recorder_id: 'r', channel: i + 1, name_source: 'nvr', alias: null, enabled: true, sort_order: i, grid_col_span: 1, main_track: 1, sub_track: 2, last_seen_at: null, can_view_live: true, encoding: ENCODING, ...c }));
      return json({ cameras, recorder: null, can_sync: false, media: {} });
    }
    if (p === 'settings') return json({ settings: { 'media.transport_default': 'webrtc', 'media.max_live_sessions': 16, 'media.wall_profile': 'sub', 'media.video_notices': 'false', 'snapshots.max_age_s': 60, 'ui.wall_phone_bar': 'icons', ...(o.arrival ? { 'ui.wall_arrival_badge': o.arrival } : {}) }, can_edit: false });
    if (p === 'health/summary') return json({ status: 'ok', items: [], checked_at: '2026-12-08T00:00:00Z', version: 'test' });
    if (/^cameras\/[^/]+\/snapshot\.jpg$/.test(p)) return route.fulfill({ status: 200, contentType: 'image/jpeg', body: GIF });
    return json({ code: 'not_found', user_message: 'לא נמצא', retryable: false, correlation_id: '', details: {} }, 404);
  });
}

const cam = (page: Page) => page.locator('live-camera');
const player = (page: Page) => cam(page).locator('sw-live-player');
const zoomBox = (page: Page) => player(page).locator('[data-zoom-box]');
const zoomValue = (page: Page) => cam(page).locator('[data-zoom-value]');
const level = async (page: Page) => Number(await zoomBox(page).getAttribute('data-zoom'));

async function openCamera(page: Page, id = 'c1') {
  await page.goto(`/?design=a#/live/cameras/${id}`);
  await page.waitForSelector('sw-app');
  if (id === 'c1' || id === 'c4') await expect.poll(() => player(page).evaluate((p) => (p as unknown as { status: string }).status), { timeout: 20_000 }).toBe('playing');
}

test.describe('PLAYER-HA2612-2590: the camera player', () => {
  test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');

  test('the badge says how the video arrives in plain words; a press opens the opaque panel (the technical name only there); Escape closes it', async ({ page }, info) => {
    await setup(page);
    await openCamera(page);
    const badge = player(page).locator('.vbadge.arr');
    await expect(badge).toHaveAttribute('data-arrival', 'direct');
    await expect(badge.locator('[data-arrival-words]')).toHaveText('קו ישיר · איכות גבוהה');
    await expect(badge).not.toContainText('WebRTC');
    await expect(badge).toHaveAttribute('aria-expanded', 'false');
    // the live label no longer carries the technical name. CAMWALL-REDESIGN-2630 step 4: the camera screen has ONE audio control - the
    // key on the picture; the player's own button beside the label (decision 9) is not drawn there
    await expect(player(page).locator('.hudrow .status')).toHaveText('חי');
    await expect(player(page).locator('.hudrow .mute')).toHaveCount(0);
    await expect(page.locator('live-camera [data-audio-key]')).toBeVisible();
    await badge.click();
    const pop = player(page).locator('[data-arrival-pop] .pop');
    await expect(pop).toBeVisible();
    await expect(badge).toHaveAttribute('aria-expanded', 'true');
    await expect(pop).toHaveAttribute('role', 'dialog');
    await expect(player(page).locator('sw-arrival-panel [data-arrival-method]')).toHaveText('WebRTC · main');
    await expect(player(page).locator('sw-arrival-panel [data-arrival-quality]')).toHaveText('גבוהה (הזרם הראשי)');
    // opaque: the panel's background has no transparency
    const bg = await pop.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(bg, `panel background ${bg}`).not.toMatch(/rgba\([^)]*,\s*0(\.\d+)?\)$/);
    await page.screenshot({ path: info.outputPath(`arrival-panel-${info.project.name}.png`) });
    await page.keyboard.press('Escape');
    await expect(pop).toBeHidden();
    await expect(badge).toHaveAttribute('aria-expanded', 'false');
  });

  test('digital zoom: the group (+, the level, -), up to x6; the mini-map only while zoomed; a press on the level goes back', async ({ page }, info) => {
    test.skip(info.project.name === 'mobile', 'the gestures of a phone: the next test');
    await setup(page);
    await openCamera(page);
    const mm = player(page).locator('[data-minimap]');
    await expect(zoomValue(page)).toHaveText('1.0×');
    await expect(cam(page).locator('[data-zoom-out]')).toBeDisabled();
    await expect(mm).not.toHaveClass(/show/);
    await cam(page).locator('[data-zoom-in]').click();
    await expect(zoomValue(page)).toHaveText('1.5×');
    await expect(mm).toHaveClass(/show/);
    for (let i = 0; i < 6; i++) if (await cam(page).locator('[data-zoom-in]').isEnabled()) await cam(page).locator('[data-zoom-in]').click();
    await expect(zoomValue(page)).toHaveText('6.0×');
    await expect(cam(page).locator('[data-zoom-in]')).toBeDisabled();
    expect(await level(page)).toBe(6);
    // the mini-map's frame is a sixth of the picture
    const view = await player(page).locator('[data-minimap-view]').evaluate((el) => (el as HTMLElement).style.width);
    expect(parseFloat(view)).toBeCloseTo(100 / 6, 1);
    await page.screenshot({ path: info.outputPath(`zoom-x6-${info.project.name}.png`) });
    await zoomValue(page).click();
    await expect(zoomValue(page)).toHaveText('1.0×');
    await expect(mm).not.toHaveClass(/show/);
  });

  test('digital zoom: double click, Ctrl + wheel, a plain wheel only shows the hint, the keys, drag with edge resistance, the mini-map jumps', async ({ page }, info) => {
    test.skip(info.project.name === 'mobile', 'mouse and keyboard');
    await setup(page);
    await openCamera(page);
    const box = zoomBox(page);
    const r = (await box.boundingBox())!;
    // a plain wheel: the hint, no zoom
    await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
    await page.mouse.wheel(0, 120);
    await expect(player(page).locator('[data-zoom-hint]')).toHaveClass(/show/);
    expect(await level(page)).toBe(1);
    // Ctrl + wheel up: in
    await page.keyboard.down('Control');
    await page.mouse.wheel(0, -300);
    await page.keyboard.up('Control');
    await expect.poll(() => level(page)).toBeGreaterThan(1.5);
    await zoomValue(page).click();
    await expect.poll(() => level(page)).toBe(1);
    // double click: x2.5 at the point; again: back
    await page.mouse.click(r.x + r.width * 0.25, r.y + r.height * 0.25);
    await page.mouse.click(r.x + r.width * 0.25, r.y + r.height * 0.25);
    await expect.poll(() => level(page)).toBe(2.5);
    // drag: the picture follows; past the edge it springs back inside
    const before = await player(page).locator('[data-zoom-pic]').evaluate((el) => (el as HTMLElement).style.transform);
    await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
    await page.mouse.down();
    await page.mouse.move(r.x + r.width / 2 - 120, r.y + r.height / 2 - 60, { steps: 6 });
    await page.mouse.up();
    const after = await player(page).locator('[data-zoom-pic]').evaluate((el) => (el as HTMLElement).style.transform);
    expect(after).not.toBe(before);
    await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
    await page.mouse.down();
    await page.mouse.move(r.x + r.width / 2 + 600, r.y + r.height / 2 + 600, { steps: 8 });
    await page.mouse.up();
    await expect.poll(() => player(page).locator('[data-zoom-pic]').evaluate((el) => (el as HTMLElement).style.transform)).toBe('translate(0px, 0px) scale(2.5)');
    // the mini-map: a press in its bottom-right corner moves the view there
    // (a locator click: it fails, naming the element, if anything on the screen covers the mini-map). The mini-map is rounded
    // (border-radius 12 px, overflow hidden): a point 3 px from the box corner is outside its shape (the video gets it), 8 px is inside
    // and still past 80 % of both sides, the press that puts the view at its far corner.
    const map = player(page).locator('[data-minimap]');
    const mm = (await map.boundingBox())!;
    await map.click({ position: { x: mm.width - 8, y: mm.height - 8 } });
    const frame = () => player(page).locator('[data-minimap-view]').evaluate((el) => [Math.round(parseFloat((el as HTMLElement).style.left)), Math.round(parseFloat((el as HTMLElement).style.top))]);
    await expect.poll(frame).toEqual([60, 60]);
    // keys on the focused picture: 0 back, + in, Escape back
    await box.focus();
    await page.keyboard.press('0');
    await expect.poll(() => level(page)).toBe(1);
    await page.keyboard.press('+');
    await expect.poll(() => level(page)).toBeCloseTo(1.35, 2);
    await page.keyboard.press('Escape');
    await expect.poll(() => level(page)).toBe(1);
  });

  test('phone: pinch zooms (two touch pointers), double tap zooms, the panel rises from the bottom', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'a phone');
    await setup(page);
    await openCamera(page);
    const box = zoomBox(page);
    const r = (await box.boundingBox())!;
    const cx = r.x + r.width / 2;
    const cy = r.y + r.height / 2;
    // a pinch: two pointers moving apart (dispatched as pointer events - the surface follows pointer events, as a touch screen sends them)
    await box.evaluate((el, p) => {
      const ev = (type: string, id: number, x: number, y: number) => el.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, composed: true, isPrimary: id === 1 }));
      ev('pointerdown', 1, p.cx - 20, p.cy);
      ev('pointerdown', 2, p.cx + 20, p.cy);
      for (let i = 1; i <= 5; i++) {
        ev('pointermove', 1, p.cx - 20 - i * 12, p.cy);
        ev('pointermove', 2, p.cx + 20 + i * 12, p.cy);
      }
      ev('pointerup', 1, p.cx - 80, p.cy);
      ev('pointerup', 2, p.cx + 80, p.cy);
    }, { cx, cy });
    await expect.poll(() => level(page)).toBeGreaterThan(3.5);
    await zoomValue(page).click();
    await expect.poll(() => level(page)).toBe(1);
    await page.mouse.click(cx, cy);
    await page.mouse.click(cx, cy);
    await expect.poll(() => level(page)).toBe(2.5);
    await page.screenshot({ path: info.outputPath('zoom-phone.png') });
    await player(page).locator('.vbadge.arr').click();
    const pop = player(page).locator('[data-arrival-pop] .pop');
    await expect(pop).toBeVisible();
    await settle(page); // the sheet slides up: measure where it rests
    const pb = (await pop.boundingBox())!;
    const vh = page.viewportSize()!.height;
    expect(Math.round(pb.y + pb.height)).toBeGreaterThanOrEqual(vh - 1); // a bottom sheet
    await page.screenshot({ path: info.outputPath('arrival-sheet-phone.png') });
    await player(page).locator('[data-pop-scrim]').click({ position: { x: 10, y: 10 } });
    await expect(pop).toBeHidden();
  });

  test('the screen stays on while the video plays (decision 5): requested once, released by the off switch and when leaving the camera', async ({ page }) => {
    await setup(page);
    await openCamera(page);
    const wake = () => page.evaluate(() => (window as unknown as { __wake: string[] }).__wake.slice());
    await expect.poll(wake).toEqual(['request screen']);
    // CAMWALL-REDESIGN-2630 (owner decision 15): "keep the screen on" is a row of "עוד"
    await openCameraMore(page);
    const mark = cam(page).locator('[data-awake]');
    await expect(mark).toHaveAttribute('data-awake', 'on');
    const sw = mark.locator('[data-awake-switch]');
    await expect(sw).toBeVisible();
    await sw.click();
    await expect.poll(wake).toEqual(['request screen', 'release']);
    await expect(mark).toHaveAttribute('data-awake', 'off');
    expect(await page.evaluate(() => localStorage.getItem('sw.player.keep_awake'))).toBe('false');
    await sw.click();
    await expect.poll(wake).toEqual(['request screen', 'release', 'request screen']);
    await page.keyboard.press('Escape');
    await page.goto('/?design=a#/live/wall');
    await expect.poll(wake).toEqual(['request screen', 'release', 'request screen', 'release']);
  });

  test('a browser without the Wake Lock API: the mark is grey ("may turn off"), nothing breaks', async ({ page }) => {
    await setup(page, { noWake: true });
    await page.addInitScript(() => {
      try {
        Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: undefined });
      } catch {
        /* not redefinable */
      }
    });
    await openCamera(page);
    await openCameraMore(page);
    await expect(cam(page).locator('[data-awake]')).toHaveAttribute('data-awake', 'unavailable');
  });

  test('picture-in-picture: the key floats the video, the player says where it went, "bring it back here" returns it', async ({ page }, info) => {
    // CAMWALL-REDESIGN-2630 (step 2): the phone's row of keys under the picture has no floating-window key (the row is 390 px wide)
    test.skip(info.project.name === 'mobile', 'the phone row has no floating-window key');
    await setup(page);
    await openCamera(page);
    const key = cam(page).locator('[data-pip-button]');
    await expect(key).toBeVisible();
    await expect(key).toHaveAttribute('aria-pressed', 'false');
    await key.click();
    await expect(player(page).locator('[data-pip-hold]')).toBeVisible();
    await expect(key).toHaveAttribute('aria-pressed', 'true');
    await player(page).locator('[data-pip-return]').click();
    await expect(player(page).locator('[data-pip-hold]')).toHaveCount(0);
    expect(await page.evaluate(() => (window as unknown as { __pip: string[] }).__pip)).toEqual(['request', 'exit']);
  });

  test('a browser without picture-in-picture draws no floating-window key', async ({ page }) => {
    await setup(page);
    await page.addInitScript(() => {
      Object.defineProperty(Document.prototype, 'pictureInPictureEnabled', { configurable: true, get: () => false });
    });
    await openCamera(page);
    await expect(cam(page).locator('[data-zoom-group]')).toBeVisible();
    await expect(cam(page).locator('[data-pip-button]')).toHaveCount(0);
  });

  test('a camera with stills only: the refreshing-picture badge with its countdown and bar, the zoom works on the still', async ({ page }, info) => {
    await setup(page);
    await openCamera(page, 'c2');
    const tile = cam(page).locator('sw-camera-tile[data-live-still]');
    const badge = tile.locator('[data-arrival="still"]');
    await expect(badge.locator('[data-arrival-words]')).toHaveText('תמונה מתרעננת');
    await expect(badge.locator('[data-arrival-countdown]')).toContainText(/עוד \d+ שנ׳/);
    await expect(tile.locator('[data-still-bar]')).toBeAttached();
    await cam(page).locator('[data-zoom-in]').click();
    await expect(zoomValue(page)).toHaveText('1.5×');
    await expect(tile.locator('[data-minimap]')).toHaveClass(/show/);
    await badge.click();
    await expect(tile.locator('sw-arrival-panel [data-arrival-action="refresh"]')).toBeVisible();
    await page.screenshot({ path: info.outputPath(`still-panel-${info.project.name}.png`) });
  });

  test('the camera wall: a short badge per live tile, the refreshing still, the offline tile without a badge; a badge press does not open the camera', async ({ page }, info) => {
    // CAMWALL-REDESIGN-2630 (owner decision 11): the badge on every tile is the "always" form of ui.wall_arrival_badge
    await setup(page, { arrival: 'always' });
    await page.goto('/?design=a#/live/wall');
    await page.waitForSelector('live-wall');
    const tile = (id: string) => page.locator(`live-wall sw-camera-tile[data-cam="${id}"]`);
    await expect(tile('c1').locator('sw-live-player .vbadge.arr')).toHaveAttribute('data-arrival', 'direct', { timeout: 20_000 });
    const words = tile('c1').locator('sw-live-player [data-arrival-words]');
    if (info.project.name === 'mobile') await expect(words).toBeHidden(); // a narrow tile: the dot and the glyph only
    else await expect(words).toHaveText('ישיר');
    await expect(tile('c2').locator('[data-arrival="still"] [data-arrival-words]')).toHaveText('תמונה מתרעננת');
    await expect(tile('c2').locator('[data-still-bar]')).toBeAttached();
    await expect(tile('c3')).toHaveAttribute('state', 'offline');
    await expect(tile('c3').locator('[data-arrival]')).toHaveCount(0);
    await page.screenshot({ path: info.outputPath(`wall-${info.project.name}.png`) });
    await tile('c1').locator('sw-live-player .vbadge.arr').click();
    await expect(tile('c1').locator('sw-live-player [data-arrival-pop] .pop')).toBeVisible();
    await expect(page).toHaveURL(/#\/live\/wall/);
    await page.screenshot({ path: info.outputPath(`wall-panel-${info.project.name}.png`) });
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/#\/live\/wall/);
  });

  test('the camera wall by default (CAMWALL-REDESIGN-2630, owner decision 11): no badge on a plain live tile, the still keeps its badge', async ({ page }) => {
    await setup(page);
    await page.goto('/?design=a#/live/wall');
    await page.waitForSelector('live-wall');
    const tile = (id: string) => page.locator(`live-wall sw-camera-tile[data-cam="${id}"]`);
    await expect(tile('c1').locator('sw-live-player')).toBeAttached({ timeout: 20_000 });
    await expect(tile('c2').locator('[data-arrival="still"] [data-arrival-words]')).toHaveText('תמונה מתרעננת');
    // the "always" form above shows c1's direct badge within seconds; the default form never draws it
    await page.waitForTimeout(4_000);
    await expect(tile('c1').locator('sw-live-player .vbadge.arr')).toHaveCount(0);
  });

  test('the demo camera has no dead PTZ zoom keys: its zoom group zooms the scene', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'one size is enough');
    await page.goto('/?design=a#/live/cameras/cam-1');
    await page.waitForSelector('live-camera');
    await expect(cam(page).locator('[aria-label="זום פנימה"], [aria-label="זום החוצה"]')).toHaveCount(0);
    await cam(page).locator('[data-zoom-in]').click();
    await expect(zoomValue(page)).toHaveText('1.5×');
    await expect(cam(page).locator('sw-zoom-surface[data-demo-zoom] [data-zoom-box]')).toHaveAttribute('data-zoom', '1.50');
  });
});

// PLAYER-MINIMAP-2600 (owner follow-up of the row): a press in any corner of the mini-map is the mini-map's. The rounded clip used to sit
// on the press area, so a press in a corner (outside the 12 px curve) went to what lay under it - the <video> of the live player, the time
// stamp of the demo. A locator click fails, naming the element, if anything else would take the press.
test.describe('PLAYER-MINIMAP-2600: the mini-map takes a press in each of its four corners', () => {
  test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');

  /** Zoom twice with the group's plus (x2.25), then press the four corners (3 px inside): the frame goes to that corner each time. */
  async function pressCorners(page: Page, surface: Locator) {
    await cam(page).locator('[data-zoom-in]').click();
    await cam(page).locator('[data-zoom-in]').click();
    await expect(surface.locator('[data-zoom-box]')).toHaveAttribute('data-zoom', '2.25');
    const map = surface.locator('[data-minimap]');
    await expect(map).toHaveClass(/show/);
    const view = surface.locator('[data-minimap-view]');
    const frame = () => view.evaluate((el) => [Math.round(parseFloat((el as HTMLElement).style.left)), Math.round(parseFloat((el as HTMLElement).style.top))]);
    const end = Math.round(100 - 100 / 2.25);
    const b = (await map.boundingBox())!;
    // geometry is never mirrored: "right" is the picture's right in every page direction
    const corners: [string, boolean, boolean][] = [['bottom-right', true, true], ['top-left', false, false], ['top-right', true, false], ['bottom-left', false, true]];
    for (const [name, right, bottom] of corners) {
      await map.click({ position: { x: right ? b.width - 3 : 3, y: bottom ? b.height - 3 : 3 }, timeout: 5_000 });
      await expect.poll(frame, { message: `the ${name} corner`, timeout: 3_000 }).toEqual([right ? end : 0, bottom ? end : 0]);
    }
    return map;
  }

  test('the live player', async ({ page }) => {
    await setup(page);
    await openCamera(page);
    await pressCorners(page, player(page).locator('sw-zoom-surface'));
  });

  test('the demo camera: and its time stamp never lies under or over the mini-map', async ({ page }, info) => {
    await page.goto('/?design=a#/live/cameras/cam-1');
    await page.waitForSelector('live-camera');
    const surface = cam(page).locator('sw-zoom-surface[data-demo-zoom]');
    const map = await pressCorners(page, surface);
    await page.waitForTimeout(300); // the corner label's step up (180 ms)
    const m = (await map.boundingBox())!;
    for (const sel of ['.stamp', '.quality']) {
      const l = (await cam(page).locator(`.video ${sel}`).boundingBox())!;
      const overlap = l.x < m.x + m.width && m.x < l.x + l.width && l.y < m.y + m.height && m.y < l.y + l.height;
      expect(overlap, `${sel} ${JSON.stringify(l)} against the mini-map ${JSON.stringify(m)}`).toBe(false);
    }
    await page.screenshot({ path: info.outputPath(`demo-minimap-${info.project.name}.png`) });
  });

  test('the demo camera has no dead PTZ joystick and no dead PTZ mode chips (a PTZ camera of the demo)', async ({ page }) => {
    await page.goto('/?design=a#/live/cameras/cam-4');
    await page.waitForSelector('live-camera');
    await expect(cam(page).locator('[data-zoom-group]')).toBeVisible();
    // the joystick: four arrows that moved nothing
    await expect(cam(page).locator('[data-camera-bar] .joy, [data-camera-bar] .ptz')).toHaveCount(0);
    await expect(cam(page).locator('[role="group"][aria-label="בקרת PTZ"]')).toHaveCount(0);
    for (const name of ['למעלה', 'למטה', 'שמאלה', 'ימינה']) await expect(cam(page).locator(`[data-camera-bar] button[aria-label="${name}"]`)).toHaveCount(0);
    // the mode chips (saved positions, auto tracking, patrol): they only changed which chip was lit
    await expect(cam(page).locator('.modes')).toHaveCount(0);
    await expect(cam(page).locator('sw-chip[icon="bookmark"], sw-chip[icon="target"], sw-chip[icon="route"]')).toHaveCount(0);
    for (const words of ['מיקומים שמורים', 'מעקב אוטומטי', 'סיור']) await expect(cam(page).locator('.stage-main sw-chip', { hasText: words })).toHaveCount(0);
  });
});

// The before / after captures of the compare page (private/planning/player_ha2612_compare_2026-11-28.html). Only with SW_SHOTS=1; the
// same block runs on the train base (copied there), so every step that needs the new player is optional:
//   SW_SHOTS=1 SW_SHOTS_PHASE=before|after SW_SHOTS_DIR=<dir> npx playwright test tests/evidence-player-ha2612-2590.spec.ts -g "compare captures"
test.describe('PLAYER-HA2612-2590 compare captures', () => {
  const DIR = process.env.SW_SHOTS_DIR ?? 'test-results/player-ha2612-2590-shots';
  const PHASE = process.env.SW_SHOTS_PHASE ?? 'after';
  test.beforeEach(async ({ page }, info) => {
    test.skip(process.env.SW_SHOTS !== '1', 'captures only on request');
    test.skip(info.project.name === 'tablet', 'desktop and phone only');
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });
  const shot = async (page: Page, name: string, scheme: string) => {
    await settlePage(page, { timeout: 6_000 }).catch(() => undefined); // live video and a countdown never settle: best effort
    await page.waitForTimeout(400);
    fs.mkdirSync(DIR, { recursive: true });
    await page.screenshot({ path: path.join(DIR, `${PHASE}-${name}-${test.info().project.name}-${scheme}.png`) });
  };
  const playing = (page: Page) => expect.poll(() => player(page).evaluate((p) => (p as unknown as { status: string }).status), { timeout: 20_000 }).toBe('playing');
  for (const scheme of ['light', 'dark'] as const) {
    test(`camera screen ${scheme}`, async ({ page }) => {
      await setup(page);
      await page.goto(`/?design=a&scheme=${scheme}#/live/cameras/c1`);
      await page.waitForSelector('sw-app');
      await playing(page);
      await page.mouse.move(0, 0);
      await shot(page, 'camera', scheme);
      const plus = cam(page).locator('[data-zoom-in]');
      if ((await plus.count()) && (await plus.isVisible())) {
        for (let i = 0; i < 3; i++) await plus.click();
        await page.mouse.move(0, 0);
        await shot(page, 'camera-zoom', scheme);
        await zoomValue(page).click();
      }
      const badge = player(page).locator('.vbadge.arr');
      if (await badge.count()) {
        await badge.click();
        await shot(page, 'camera-panel', scheme);
        await page.keyboard.press('Escape');
      }
    });

    test(`still camera ${scheme}`, async ({ page }) => {
      await setup(page);
      await page.goto(`/?design=a&scheme=${scheme}#/live/cameras/c2`);
      await page.waitForSelector('live-camera');
      await page.waitForTimeout(1_500);
      await page.mouse.move(0, 0);
      await shot(page, 'camera-still', scheme);
    });

    test(`camera wall ${scheme}`, async ({ page }) => {
      await setup(page);
      await page.goto(`/?design=a&scheme=${scheme}#/live/wall`);
      await page.waitForSelector('live-wall');
      await expect.poll(() => page.locator('live-wall sw-camera-tile[data-cam="c1"] sw-live-player').evaluate((p) => (p as unknown as { status: string }).status), { timeout: 20_000 }).toBe('playing');
      await page.mouse.move(0, 0);
      await shot(page, 'wall', scheme);
    });
  }
});
