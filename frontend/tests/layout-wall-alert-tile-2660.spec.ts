import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// WALL-FOLLOWUPS-2660 (docs/changes/WALL-FOLLOWUPS-2660.md): the alert tile and the critical alert of the wall display, with the alert's
// camera in them, at the display sizes in use (a landscape and a portrait tablet, a small tablet, a desk monitor, a wall monitor) and with
// one, four and six cameras. The camera's picture stays inside its own place: it does not lie over the foot (the "ראיתי" key, the
// "אישור · החזק" key, the note that stands instead of it), it is not cut, it keeps 16:9, and every key is what a finger on it meets.
// What it does not prove: a real tablet's own zoom and system bars.

const EVIDENCE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/evidence/WALL-FOLLOWUPS-2660');

type Dev = { w: number; h: number };
const SIZES: Dev[] = [{ w: 1280, h: 800 }, { w: 1024, h: 768 }, { w: 800, h: 1280 }, { w: 820, h: 1180 }, { w: 1440, h: 900 }, { w: 1920, h: 1080 }];

async function asTablet(page: Page, d: Dev) {
  await page.setViewportSize({ width: d.w, height: d.h });
  await page.addInitScript((dev) => {
    Object.defineProperty(window.screen, 'width', { get: () => dev.w });
    Object.defineProperty(window.screen, 'height', { get: () => dev.h });
    Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 });
    Object.defineProperty(navigator, 'userAgentData', { get: () => ({ mobile: false }) });
    const mm = window.matchMedia.bind(window);
    window.matchMedia = (q: string) => (/pointer:\s*coarse|hover:\s*none/.test(q) ? ({ ...mm('all'), matches: true, media: q } as MediaQueryList) : mm(q));
  }, d);
}

interface Case {
  cams: number;
  severity: 'alert' | 'critical';
  ack: boolean;
}

async function install(page: Page, c: Case) {
  const cams = Array.from({ length: c.cams }, (_, i) => ({ id: `cam-${i + 1}`, name: `מצלמה ${i + 1}` }));
  const now = new Date().toISOString();
  await page.routeWebSocket(/\/api\/v1\/wall\/ws/, (ws) => ws.send(JSON.stringify({ version: 1, type: 'hello', payload: { version: 1, state: 'ok' } })));
  await page.routeWebSocket(/\/api\/v1\/(me|ha)\/ws/, () => {});
  await page.routeWebSocket(/\/api\/v1\/media\/live\//, () => {}); // a camera that never answers: the tile draws its own size all the same
  await page.route('**/api/v1/**', (route: Route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === 'me') {
      return json({
        channel: 'local', remote: null, user: { id: 'u-wall', username: 'reception', display_name: 'קבלה', source: 'ingress' }, active: true,
        bindings: [{ id: 'b1', role_id: 'kiosk', role_name: 'x', scope_type: 'floor', scope_id: 'f1', scope_name: 'x', effect: 'allow' }],
        permissions_installation: [], permissions_any: ['map.read', 'video.live', 'wall.view'], has_access: true, permission_revision: 1, permissions_fingerprint: 'fp',
        permissions_changed: false, bootstrap_state: 'done', mode: 'full', wall: { enabled: true, profile_version: 1 },
      });
    }
    if (p === 'me/prefs') return json({ prefs: {}, stored: [], updated_at: null });
    if (p === 'settings') return json({ settings: { 'ui.design': 'a', 'ui.start_route': 'devices', 'ui.tabs': {}, 'media.transport_default': 'mse' }, can_edit: false });
    if (p === 'health/summary') return json({ status: 'ok', items: [], checked_at: now, version: 'test' });
    if (p === 'wall/config') {
      return json({
        title: 'קבלה', area_id: null, floor_id: null, version: 1, cameras: cams, server_time: now, zone: 'Asia/Jerusalem',
        config: {
          cameras: cams.map((x) => x.id), scope: 'cameras', layout: 'auto', grid: 'auto', rotate_s: 0, stream: 'sub', strip: ['clock', 'date', 'health'], state_entities: [], show_map: false, theme: 'dark',
          alerts: { enabled: true, categories: ['safety'], min_severity: 'alert', ack_allowed: c.ack, takeover_timeout_s: 600, sound: false },
          frame: { enabled: false, folder: null, idle_min: 1, interval_s: 5, fit: 'contain', clock: true, motion: 'none' },
          burn_in: { shift: false, dim_after_min: 0, dim_to: 0.6, shuffle_h: 0 }, schedule: { windows: [], wake_on_alert_severity: 'critical', wake_on_touch: true },
          offline: { show_last_frame_s: 60, then: 'clock' },
        },
        alerts: [{ id: 'a1', source: 's', category: 'safety', severity: c.severity, title: 'דלת מחסן פתוחה', place: 'מחסן', body: '', count: 1, first_at: now, last_at: now, camera_id: 'cam-1' }],
      });
    }
    if (p.startsWith('wall/states')) return json({ states: [] });
    if (p === 'cameras') return json({ cameras: cams.map((x, i) => ({ ...x, recorder_id: 'r', channel: i + 1, name_source: x.name, alias: null, enabled: true, sort_order: i })), recorder: null, can_sync: false });
    return json({}, 200);
  });
}

/** Where the alert's picture, its place and the foot really are, and what a finger on each key meets. */
const measure = (page: Page, root: string) =>
  page.locator('sw-wall').evaluate((wall, sel) => {
    const box = wall.shadowRoot!.querySelector(sel)!;
    const rect = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
    };
    const tile = box.querySelector('.media sw-camera-tile')!;
    const deep = (x: number, y: number): Element | null => {
      let el = document.elementFromPoint(x, y);
      while (el?.shadowRoot) {
        const inner = el.shadowRoot.elementFromPoint(x, y);
        if (!inner || inner === el) break;
        el = inner;
      }
      return el;
    };
    const parts = [...box.querySelectorAll<HTMLElement>('.foot [data-wall-seen], .foot [data-wall-ack], .foot [data-wall-ack-off]')];
    const covered: string[] = [];
    for (const el of parts) {
      const r = el.getBoundingClientRect();
      for (const [fx, fy] of [[0.5, 0.1], [0.5, 0.5], [0.1, 0.5], [0.9, 0.5], [0.5, 0.9]]) {
        const hit = deep(r.left + r.width * fx, r.top + r.height * fy);
        // sw-icon inside a key has a shadow root of its own: climb out of it
        let n: Node | null = hit;
        while (n && n !== el) n = n.parentNode ?? (n as ShadowRoot).host ?? null;
        if (!n) covered.push(`${el.textContent!.trim()} at ${fx},${fy}: ${hit?.tagName}.${hit?.className}`);
      }
    }
    const foots = [...box.querySelectorAll('.foot')].map(rect);
    return { box: rect(box), media: rect(box.querySelector('.media')!), picture: rect(tile), foots, parts: parts.length, covered };
  }, root);

for (const severity of ['alert', 'critical'] as const) {
  const root = severity === 'alert' ? '[data-wall-alert-tile]' : '[data-wall-takeover]';
  for (const size of SIZES) {
    test(`${severity}: the camera's picture leaves the foot alone on ${size.w}x${size.h}`, async ({ page }, info) => {
      test.skip(info.project.name !== 'desktop', 'the spec sets the display itself; one project is enough');
      test.slow();
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await asTablet(page, size);
      const wrong: string[] = [];
      for (const cams of [1, 4, 6]) {
        for (const ack of [true, false]) {
          const ctx = `${cams} cameras, ${ack ? 'the ack key' : 'the note'}`;
          await page.unrouteAll({ behavior: 'ignoreErrors' });
          await install(page, { cams, severity, ack });
          await page.goto('about:blank');
          await page.goto('/?design=a#/');
          await expect(page.locator(`sw-wall ${root} .media sw-camera-tile`)).toBeVisible();
          await page.evaluate(() => document.fonts.ready);
          await expect.poll(async () => JSON.stringify(await measure(page, root)) === JSON.stringify(await measure(page, root))).toBe(true); // laid out
          const m = await measure(page, root);
          const slack = 1; // rounding
          expect(m.parts).toBe(2);
          for (const f of m.foots) {
            if (m.picture.bottom > f.top + slack) wrong.push(`${ctx}: the picture ends ${Math.round(m.picture.bottom - f.top)} px under the top of the foot`);
            if (f.bottom > m.box.bottom + slack) wrong.push(`${ctx}: the foot runs out of the tile`);
          }
          if (m.picture.top < m.media.top - slack || m.picture.bottom > m.media.bottom + slack || m.picture.left < m.media.left - slack || m.picture.right > m.media.right + slack) {
            wrong.push(`${ctx}: the picture ${Math.round(m.picture.width)}x${Math.round(m.picture.height)} is out of its place ${Math.round(m.media.width)}x${Math.round(m.media.height)}`);
          }
          if (Math.abs(m.picture.width / m.picture.height - 16 / 9) > 0.03) wrong.push(`${ctx}: the picture is ${Math.round(m.picture.width)}x${Math.round(m.picture.height)}, not 16:9`);
          // it uses the room there is: as wide or as high as its place
          if (m.picture.width < m.media.width - 2 && m.picture.height < m.media.height - 2) wrong.push(`${ctx}: the picture is smaller than its place`);
          for (const c of m.covered) wrong.push(`${ctx}: covered - ${c}`);
          if (cams === 4 && !ack && (size.w === 1280 || size.w === 800 || size.w === 1920)) {
            fs.mkdirSync(EVIDENCE, { recursive: true });
            await page.screenshot({ path: path.join(EVIDENCE, `wall-${severity}-${size.w}x${size.h}${process.env.SW_SHOT_TAG ?? ''}.png`) });
          }
        }
      }
      expect(wrong).toEqual([]);
    });
  }
}
