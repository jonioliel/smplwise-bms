import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { COMBOS, installInstallationMock, type Combo, type HaState } from './nn1-p2-mocks';
import { inPageCheck, type Finding } from './layout-guard';
import { quiet, watchRequests } from './helpers/quiet';
import { SKINS_UNDER_TEST as SKIN_IDS, drawnSkin } from './helpers/frozen-skins';

// NN1 P2 (docs/architecture/CAPABILITIES.md section 4): the shell reacts to the installation's capabilities. Mocked backend
// (tests/nn1-p2-mocks.ts), no device, no NVR, no media server, no Home Assistant. Four installations:
//   A no NVR / no media server   B media server only   C NVR without a media server (unsupported)   D both
// and the Home Assistant states (connected, down, not configured).
//   1. the walk: every shell route per installation is either its screen or the neutral panel (no_nvr / no_media), never an error
//   2. navigation per installation (rail on desktop / tablet, bottom bar on a phone) - identical whatever Home Assistant does
//   3. an older backend without the capability block (read through `mode`)
//   4. the wizard, the health tab and the connections page in installation C (unsupported), the wizard in A and D
//   5. leftover NVR cameras are not offered or drawn without an NVR (camera picker, camera card); a live player opens no socket without live video
//   6. every skin, light and dark, mobile layout guard, operator wording (no infrastructure branding)
// Evidence (fake data only) -> docs/design/evidence/nn1-p2/. Works on the dist preview or the Vite dev server:
//   SW_BASE_URL=http://127.0.0.1:4173/ npx playwright test tests/evidence-nn1-p2.spec.ts --project=desktop --project=tablet --project=mobile
// SW_EVIDENCE_DIR: a run on the shared runner writes outside the worktree (its runner script restores docs/ after a run)
const EVIDENCE = process.env.SW_EVIDENCE_DIR || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/design/evidence/nn1-p2');
const RAIL = 'sw-app nav.rail';
const BOTTOM = 'sw-app nav.bottom';
const PANEL = 'sw-app sw-state-panel[data-capability-panel]';

type Outcome = 'ok' | 'no_nvr' | 'no_media';
/** [hash, the screen's tag when it opens, outcome in A, B, C, D] - written by hand from CAPABILITIES.md section 4 */
const WALK: [string, string, Outcome, Outcome, Outcome, Outcome][] = [
  ['/live', 'live-overview', 'no_nvr', 'no_nvr', 'no_media', 'ok'],
  ['/live/wall', 'live-wall', 'no_nvr', 'no_nvr', 'no_media', 'ok'],
  ['/live/views', 'live-views', 'no_nvr', 'no_nvr', 'no_media', 'ok'],
  ['/kiosk', 'kiosk-wall', 'no_nvr', 'no_nvr', 'no_media', 'ok'],
  ['/live/cameras/cam-1', 'live-camera', 'no_nvr', 'no_nvr', 'ok', 'ok'],
  ['/investigate/events', 'investigate-events', 'ok', 'ok', 'ok', 'ok'], // NVRLESS-295: A / B (no recorder, Home Assistant configured) get the sensor events list
  ['/investigate/events/ev-1', 'investigate-event-detail', 'no_nvr', 'no_nvr', 'ok', 'ok'],
  ['/investigate/reviews', 'investigate-events', 'no_nvr', 'no_nvr', 'ok', 'ok'],
  ['/investigate/search', 'investigate-search', 'no_nvr', 'no_nvr', 'ok', 'ok'],
  ['/investigate/cases', 'investigate-cases', 'no_nvr', 'no_nvr', 'ok', 'ok'],
  ['/investigate/rules', 'investigate-rules', 'no_nvr', 'no_nvr', 'ok', 'ok'],
  ['/investigate/exports', 'investigate-exports', 'no_nvr', 'no_nvr', 'ok', 'ok'],
  ['/investigate/playback', 'investigate-playback', 'no_nvr', 'no_nvr', 'no_media', 'ok'],
  ['/investigate/playback/sync', 'investigate-sync', 'no_nvr', 'no_nvr', 'no_media', 'ok'],
  ['/investigate/floors/f0/history', 'investigate-history-map', 'no_nvr', 'no_nvr', 'no_media', 'ok'],
  ['/investigate/health', 'system-devices', 'no_nvr', 'no_nvr', 'ok', 'ok'],
  ['/system/devices', 'system-devices', 'no_nvr', 'no_nvr', 'ok', 'ok'],
  ['/system/security/cameras', 'system-security', 'no_nvr', 'no_nvr', 'ok', 'ok'],
  ['/system/security/nvr', 'system-security', 'ok', 'ok', 'ok', 'ok'],
  ['/system/storage', 'system-storage', 'ok', 'ok', 'ok', 'ok'],
  ['/system/setup', 'system-setup', 'ok', 'ok', 'ok', 'ok'],
  ['/system/wizard', 'system-wizard', 'ok', 'ok', 'ok', 'ok'],
  ['/system/diagnostics', 'system-diagnostics', 'ok', 'ok', 'ok', 'ok'],
  ['/explore/sites', 'explore-sites', 'ok', 'ok', 'ok', 'ok'],
  ['/devices/building', 'devices-building', 'ok', 'ok', 'ok', 'ok'],
  ['/multimedia/screens', '', 'ok', 'ok', 'ok', 'ok'],
  ['/wiskey/overview', '', 'ok', 'ok', 'ok', 'ok'],
];
const COL: Record<Combo, number> = { A: 2, B: 3, C: 4, D: 5 };

/** The text of the page including shadow roots (innerText stops at the first one). `skipTags` leaves out whole subtrees
 * (by tag name) - only the settings navigation column, whose list names the settings pages (settings screens are exempt
 * from the no-infrastructure-branding rule). */
async function deepText(page: Page, selector = 'sw-app', skipTags: string[] = []): Promise<string> {
  return page.evaluate(([sel, skip]) => {
    const out: string[] = [];
    const walk = (n: Node) => {
      if (n instanceof Element && skip.includes(n.localName)) return;
      if (n.nodeType === Node.TEXT_NODE) out.push(n.textContent ?? '');
      if (n instanceof Element) {
        for (const a of ['heading', 'subheading', 'hint', 'label', 'actionLabel', 'title', 'aria-label']) out.push(n.getAttribute(a) ?? '');
        if (n.shadowRoot) n.shadowRoot.childNodes.forEach(walk);
      }
      n.childNodes.forEach(walk);
    };
    const root = document.querySelector(sel);
    if (root) walk(root);
    return out.join(' ');
  }, [selector, skipTags] as const);
}

const BRAND = /Home Assistant|Ingress|Companion|\bHA\b|הום אסיסטנט/;

async function open(page: Page, hash: string, query = '') {
  watchRequests(page);
  await page.goto('about:blank');
  await page.goto(`/?design=a${query}#${hash}`);
  await page.waitForSelector('sw-app');
  // GATE-SHORTER-2780: the first load is over, every answer is in and the page is at rest, not 700 ms
  await quiet(page, { cap: 700, still: 200, ready: 'sw-app[data-shell-ready]' });
}

async function shot(page: Page, name: string, project: string) {
  fs.mkdirSync(EVIDENCE, { recursive: true });
  await page.screenshot({ path: path.join(EVIDENCE, `${name}-${project}.png`) });
}

const noOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

async function navHrefs(page: Page, sel: string): Promise<string[]> {
  return page.locator(`${sel} a`).evaluateAll((els) => els.map((e) => e.getAttribute('href') ?? '').filter((h) => h !== '#/screens' && h !== '#/styleguide'));
}

test.describe('NN1 P2: the shell follows the installation capabilities', () => {
  test.skip(process.env.SW_LIVE === '1', 'mocked spec');
  test.beforeEach(async ({ context }) => {
    await context.addInitScript(() => {
      try {
        localStorage.removeItem('sw.devices.layout');
      } catch {
        /* storage unavailable */
      }
    });
  });

  for (const combo of COMBOS) {
    test(`${combo}: every shell route is its screen or a neutral panel, never an error`, async ({ page }, info) => {
      test.setTimeout(6 * 60_000);
      await installInstallationMock(page, combo);
      const shot1 = new Set(['/live/wall', '/investigate/events', '/investigate/playback', '/system/security/cameras']);
      for (const row of WALK) {
        const [hash] = row;
        // NVRLESS-295: without recorder events the events list is the sensor events list (investigate-ha-events)
        const tag = hash === '/investigate/events' && (combo === 'A' || combo === 'B') ? 'investigate-ha-events' : row[1];
        const outcome = row[COL[combo]] as Outcome;
        await open(page, hash);
        if (outcome === 'ok') {
          await expect(page.locator(PANEL), `${combo} ${hash}`).toHaveCount(0);
          if (tag) await expect(page.locator(`sw-app ${tag}`), `${combo} ${hash} mounts ${tag}`).toHaveCount(1, { timeout: 15_000 });
        } else {
          const panel = page.locator(PANEL);
          await expect(panel, `${combo} ${hash}`).toHaveCount(1, { timeout: 15_000 });
          await expect(panel).toHaveAttribute('data-capability-panel', outcome);
          if (tag) await expect(page.locator(`sw-app ${tag}`), `${combo} ${hash} must not mount ${tag}`).toHaveCount(0);
          // 2.4.6: a settings route (/system/...) carries the settings navigation column, which lists every settings page
          // (the bridge page included); settings screens are exempt from the branding rule, so that one subtree is left
          // out - the neutral panel and the rest of the shell are still read in full
          const words = await deepText(page, 'sw-app', ['system-nav']);
          expect(words, `${combo} ${hash}: no infrastructure branding`).not.toMatch(BRAND);
          if (outcome === 'no_media') expect(words).toContain('שרת מדיה');
          if (outcome === 'no_nvr') expect(words).toContain('ללא NVR');
        }
        expect(await noOverflow(page), `${combo} ${hash}: no horizontal scroll at ${info.project.name}`).toBe(true);
        if (info.project.name !== 'tablet' && shot1.has(hash)) await shot(page, `${combo}-walk-${hash.replace(/\W+/g, '_').replace(/^_|_$/g, '')}`, info.project.name);
      }
    });
  }

  test('navigation per installation: the security area follows what the installation has', async ({ page }, info) => {
    const phone = info.project.name === 'mobile';
    const sel = phone ? BOTTOM : RAIL;
    const seen: Record<string, string[]> = {};
    for (const combo of COMBOS) {
      await installInstallationMock(page, combo);
      await open(page, '/devices/building');
      await expect(page.locator(`${sel} a[href="#/devices/building"]`)).toBeVisible({ timeout: 20_000 });
      await quiet(page, { cap: 500, still: 100 }); // the alarm presence answer ("no panel") arrives after the first paint
      const hrefs = await navHrefs(page, sel);
      seen[combo] = hrefs;
      // the security area (cameras, investigation) is in the bar only when some page of it exists in this installation; since NVRLESS-295
      // A and B (Home Assistant configured) keep the sensor events list, so the area stays
      expect(hrefs, `${combo}: ${hrefs.join(', ')}`).toContain('#/security');
      for (const h of ['#/devices/building', '#/explore/sites']) expect(hrefs, `${combo} keeps ${h}`).toContain(h);
      expect(await deepText(page), `${combo}: no infrastructure branding in the shell`).not.toMatch(BRAND);
      if (info.project.name !== 'tablet') await shot(page, `${combo}-nav`, info.project.name);
      if (combo === 'C' || combo === 'D') {
        // ... and it opens on its first page: C (no live video) on the events, D on the live overview (the section used last is remembered per browser)
        await page.evaluate(() => localStorage.removeItem('sw.security.section'));
        await page.locator(`${sel} a[href="#/security"]`).click();
        await expect.poll(() => page.evaluate(() => location.hash), { message: `${combo} lands` }).toMatch(combo === 'C' ? /^#\/investigate\/events/ : /^#\/live/);
      }
      await page.unroute('**/api/v1/**');
    }
    expect(seen.A).toEqual(seen.B); // media server alone changes nothing in the navigation (a sources list is a later design question)
  });

  test('Home Assistant states: connected and down never move the navigation; not configured only drops the sensor-only security area', async ({ page }, info) => {
    const sel = info.project.name === 'mobile' ? BOTTOM : RAIL;
    for (const combo of ['A', 'C', 'D'] as Combo[]) {
      const rows: Record<HaState, string[]> = { connected: [], down: [], none: [] };
      for (const ha of ['connected', 'down', 'none'] as HaState[]) {
        await installInstallationMock(page, combo, { ha });
        await open(page, '/devices/building');
        await expect(page.locator(`${sel} a[href="#/devices/building"]`)).toBeVisible({ timeout: 20_000 });
        await quiet(page, { cap: 400, still: 100 });
        rows[ha] = await navHrefs(page, sel);
        if (ha === 'down') await expect(page.locator('sw-app [data-sys-pill]')).toHaveAttribute('data-status', 'error', { timeout: 20_000 });
        await page.unroute('**/api/v1/**');
      }
      expect(rows.down, `${combo} down`).toEqual(rows.connected);
      // NVRLESS-295: without a recorder the security area lives on the sensor events list, which needs a configured Home Assistant
      if (combo === 'A') expect(rows.none, `${combo} none`).toEqual(rows.connected.filter((h) => h !== '#/security'));
      else expect(rows.none, `${combo} none`).toEqual(rows.connected);
    }
  });

  test('an older backend without the capability block is read through its mode', async ({ page }, info) => {
    const sel = info.project.name === 'mobile' ? BOTTOM : RAIL;
    await installInstallationMock(page, 'A', { legacy: true });
    await open(page, '/live/wall');
    await expect(page.locator(PANEL)).toHaveAttribute('data-capability-panel', 'no_nvr', { timeout: 15_000 });
    await page.unroute('**/api/v1/**');
    await installInstallationMock(page, 'D', { legacy: true });
    await open(page, '/devices/building');
    await expect(page.locator(`${sel} a[href="#/devices/building"]`)).toBeVisible({ timeout: 20_000 });
    await quiet(page, { cap: 400, still: 100 });
    const hrefs = await navHrefs(page, sel);
    expect(hrefs).toContain('#/security');
  });

  test('no request reaches a gated route while the shell is hidden from it (installation A)', async ({ page }) => {
    const log = await installInstallationMock(page, 'A');
    await open(page, '/live/wall');
    await expect(page.locator(PANEL)).toHaveCount(1, { timeout: 15_000 });
    await open(page, '/investigate/reviews'); // NVRLESS-295: the events LIST is open in A (sensor list); the reviews stay recorder-only
    await expect(page.locator(PANEL)).toHaveCount(1, { timeout: 15_000 });
    const hit = log.filter((l) => /(^| )(cameras|events|media\/|playback|recordings|cases|exports|nvr)/.test(l));
    expect(hit, `requests to NVR routes: ${hit.join(' | ')}`).toEqual([]);
  });

  test('installation C is unsupported: the wizard never reaches ready and says why, the health tab and the connections page say so', async ({ page }, info) => {
    await installInstallationMock(page, 'C');
    await open(page, '/system/wizard');
    const warn = page.locator('system-wizard [data-wizard-unsupported]');
    await expect(warn).toBeVisible({ timeout: 20_000 });
    await expect(warn).toContainText('אינה נתמכת');
    await expect(warn).toContainText('מה עושים');
    await expect(page.locator('system-wizard [data-wizard-ready]')).toHaveCount(0);
    await expect(page.locator('system-wizard section[data-step="go2rtc"]')).toHaveAttribute('data-status', 'failed');
    expect(await deepText(page, 'system-wizard [data-wizard-unsupported]')).not.toMatch(BRAND);
    expect(await noOverflow(page)).toBe(true);
    if (info.project.name !== 'tablet') await shot(page, 'C-wizard-unsupported', info.project.name);

    await open(page, '/system/diagnostics?tab=health');
    await expect(page.locator('system-diagnostics [data-health-unsupported]')).toBeVisible({ timeout: 20_000 });
    expect(await noOverflow(page)).toBe(true);
    if (info.project.name !== 'tablet') await shot(page, 'C-health-unsupported', info.project.name);

    await open(page, '/system/setup');
    await expect(page.locator('system-setup [data-go2rtc-required]')).toBeVisible({ timeout: 20_000 });
    if (info.project.name !== 'tablet') await shot(page, 'C-connections-go2rtc-required', info.project.name);

    // the pill carries the server's operator-language item
    await open(page, '/devices/building');
    await expect(page.locator('sw-app [data-sys-pill]')).toHaveAttribute('data-status', 'error', { timeout: 20_000 });
  });

  test('the wizard in A (HA only) and D (full) is ready and shows no unsupported notice; the health tab and connections page stay quiet', async ({ page }, info) => {
    for (const combo of ['A', 'D'] as Combo[]) {
      await installInstallationMock(page, combo);
      await open(page, '/system/wizard');
      await expect(page.locator('system-wizard [data-wizard-ready]'), combo).toBeVisible({ timeout: 20_000 });
      await expect(page.locator('system-wizard [data-wizard-unsupported]')).toHaveCount(0);
      if (info.project.name === 'desktop') await shot(page, `${combo}-wizard-ready`, info.project.name);
      await open(page, '/system/diagnostics?tab=health');
      await expect(page.locator('system-diagnostics [data-health-card="go2rtc"]')).toBeVisible({ timeout: 20_000 });
      await expect(page.locator('system-diagnostics [data-health-unsupported]')).toHaveCount(0);
      await open(page, '/system/setup');
      await expect(page.locator('system-setup [data-connections]')).toBeVisible({ timeout: 20_000 });
      await expect(page.locator('system-setup [data-go2rtc-required]')).toHaveCount(0);
      await page.unroute('**/api/v1/**');
    }
  });

  test('leftover NVR cameras: not offered by the camera picker, not drawn by the camera card, without an NVR (D5)', async ({ page }) => {
    for (const combo of COMBOS) {
      await installInstallationMock(page, combo);
      await open(page, '/devices/building');
      await page.evaluate(() => {
        const picker = document.createElement('devices-camera-picker');
        picker.id = 'nn1-picker';
        const nvr = document.createElement('devices-camera-card') as HTMLElement & { source: unknown };
        nvr.id = 'nn1-card-nvr';
        nvr.source = { kind: 'nvr', recorder_id: 'nvr-1', channel: 1 };
        const ha = document.createElement('devices-camera-card') as HTMLElement & { source: unknown };
        ha.id = 'nn1-card-ha';
        ha.source = { kind: 'ha', entity_id: 'camera.garden' };
        for (const el of [picker, nvr, ha]) {
          el.style.cssText = 'display:block;position:fixed;inset-block-start:0;inset-inline-start:0;inline-size:320px;block-size:200px;z-index:9';
          document.body.append(el);
        }
      });
      await expect(page.locator('#nn1-picker [data-camera-option="ha:camera.garden"]'), combo).toBeVisible({ timeout: 15_000 }); // the Home Assistant camera is always offered
      const nvrOptions = await page.locator('#nn1-picker [data-camera-option^="nvr:"]').count();
      expect(nvrOptions, `${combo}: NVR channels in the picker`).toBe(combo === 'C' || combo === 'D' ? 1 : 0);
      await expect(page.locator('#nn1-card-ha [data-camera-state]'), `${combo}: the Home Assistant camera card`).toHaveCount(1, { timeout: 15_000 });
      await page.waitForTimeout(500);
      const nvrCard = await page.locator('#nn1-card-nvr [data-camera-state]').count();
      expect(nvrCard, `${combo}: NVR camera card`).toBe(combo === 'C' || combo === 'D' ? 1 : 0);
      await page.unroute('**/api/v1/**');
    }
  });

  test('a live player opens no socket without live video (A, C); with it (D) it does', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __live: string[]; WebSocket: typeof WebSocket };
      w.__live = [];
      const Real = w.WebSocket;
      w.WebSocket = new Proxy(Real, { construct(t, a: ConstructorParameters<typeof WebSocket>) { if (String(a[0]).includes('/media/live/')) w.__live.push(String(a[0])); return Reflect.construct(t, a); } });
    });
    const sockets = async (combo: Combo) => {
      await installInstallationMock(page, combo);
      await open(page, '/devices/building');
      await page.evaluate(() => {
        const el = document.createElement('sw-live-player') as HTMLElement & { cameraId: string };
        el.id = 'nn1-player';
        el.cameraId = 'cam-1';
        el.style.cssText = 'display:block;inline-size:320px;block-size:200px';
        document.body.append(el);
      });
      await page.waitForTimeout(800);
      const n = await page.evaluate(() => (window as unknown as { __live: string[] }).__live.length);
      const status = await page.evaluate(() => (document.getElementById('nn1-player') as unknown as { status: string }).status);
      await page.unroute('**/api/v1/**');
      return { n, status };
    };
    for (const combo of ['A', 'C'] as Combo[]) {
      const r = await sockets(combo);
      expect(r.n, `${combo}: sockets`).toBe(0);
      expect(r.status, `${combo}: the player says so`).toBe('error');
    }
    expect((await sockets('D')).n, 'D: sockets').toBeGreaterThan(0);
  });

  test('layout guard on the new states (bubble skin, four widths, light and dark): panels, the unsupported notice, the health notice', async ({ page }) => {
    test.setTimeout(5 * 60_000);
    const found: Finding[] = [];
    const states: [Combo, string, string][] = [['A', '/live/wall', PANEL], ['C', '/live/wall', PANEL], ['C', '/system/wizard', 'system-wizard [data-wizard-unsupported]'], ['C', '/system/diagnostics?tab=health', 'system-diagnostics [data-health-unsupported]'], ['D', '/system/diagnostics?tab=health', 'system-diagnostics [data-health-card="go2rtc"]']];
    for (const [combo, hash, sel] of states) {
      await installInstallationMock(page, combo);
      for (const theme of ['light', 'dark']) {
        for (const w of [320, 390, 800, 1440]) {
          await page.setViewportSize({ width: w, height: w <= 480 ? 844 : 900 });
          await open(page, hash, `&skin=${drawnSkin('bubble')}&scheme=${theme}`); // BUBBLE-FREEZE-295: domus while frozen
          await expect(page.locator(sel).first()).toBeVisible({ timeout: 20_000 });
          await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
          found.push(...(await page.evaluate(inPageCheck, { ctx: `${combo} ${hash} ${theme} ${w}`, roots: ['main'] })));
        }
      }
      await page.unroute('**/api/v1/**');
    }
    // the shell's own known items are the guard's concern elsewhere (layout-bubble-screens); here only findings inside what this phase added
    // The health grid of the existing screen already overflows a 320 px column (control: the same cards in installation D); what this
    // phase added is the notice itself and the panels, so health findings count only when they touch the notice.
    const health = (f: Finding) => f.ctx.includes('tab=health');
    // Touch-target findings (< 44 px) belong to existing shell items (the degraded-state banner links, the wizard's step rail); not this phase's.
    const mine = found.filter((f) => f.cls !== 'target' && (health(f) ? /נתמכת/.test(`${f.el} ${f.detail}`) : true));
    if (found.length) console.log(`layout guard findings (${found.length}): ${JSON.stringify(found.slice(0, 30))}`);
    expect(mine.map((f) => `${f.cls} ${f.ctx} ${f.el} ${f.detail}`), `${found.length} findings in total`).toEqual([]);
  });

  for (const skin of SKIN_IDS) {
    for (const scheme of ['light', 'dark']) {
      test(`the neutral panels in the ${skin} skin, ${scheme}`, async ({ page }, info) => {
        for (const [combo, hash, kind] of [['A', '/live/wall', 'no_nvr'], ['C', '/live/wall', 'no_media']] as [Combo, string, Outcome][]) {
          await installInstallationMock(page, combo);
          await open(page, hash, `&skin=${skin}&scheme=${scheme}`);
          await expect(page.locator(PANEL)).toHaveAttribute('data-capability-panel', kind, { timeout: 15_000 });
          await expect(page.locator('html')).toHaveAttribute('data-theme', scheme);
          expect(await noOverflow(page), `${skin} ${scheme} ${combo}`).toBe(true);
          const box = await page.locator(PANEL).boundingBox();
          expect(box && box.width > 0 && box.height > 0, 'the panel is laid out').toBe(true);
          if (info.project.name === 'desktop' && (skin === 'classic' || scheme === 'dark')) await shot(page, `${combo}-panel-${skin}-${scheme}`, info.project.name);
          await page.unroute('**/api/v1/**');
        }
      });
    }
  }
});
