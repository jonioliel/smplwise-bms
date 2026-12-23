import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page, type Route, type TestInfo } from '@playwright/test';
import { installGeneratorMock, url } from './generator-mocks';

// NAV-SHIFT-FONT-2800 (invented data only). 1: the tab row marks the page that is open - the shift page, the announcements page and the map at its
// short address used to mark the first tab of their row. 2: the residents' app and the public request page draw every Hebrew word in the device's own sans: no text is
// heavier than bold, the heaviest weight whose Hebrew letters every device has (Windows drew the titles in a serif).
// Part 1 runs on any build. Part 2 reads the two pages from their sources, so it needs the dev server:
//   SW_EVIDENCE=1 SW_BASE_URL=http://127.0.0.1:<vite port>/ npx playwright test tests/evidence-nav-shift-font-2800.spec.ts --workers=1
const EVIDENCE = process.env.SW_EVIDENCE === '1';
const OUT = process.env.SW_SHOTS || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/design/evidence/NAV-SHIFT-FONT-2800');
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const NOW = '2026-12-22T14:05:00+02:00';

async function picture(page: Page, info: TestInfo, name: string): Promise<void> {
  if (!EVIDENCE) return;
  mkdirSync(OUT, { recursive: true });
  await page.waitForTimeout(2500); // the entrance of the page is over
  await page.screenshot({ animations: 'disabled', path: path.join(OUT, `${name}-${info.project.name}.png`) });
}

// ---------------------------------------------------------------- 1. the marked tab

const window12 = { from: '2026-12-21T17:00:00Z', to: '2026-12-22T05:00:00Z', minutes: 720 };
const latest = {
  id: 'h2', created_at: window12.to, window: window12, author: { name: 'רותם לביא', me: false }, notes: 'הדלת האחורית בחניון נתקעת, דווח לאחזקה.',
  items: ['לוודא שהטכנאי הגיע לדלת החניון'], closed: [], previous_id: 'h1', reads: [], state: 'waiting', read_by_me: false, can_read: true, summary_available: true,
};

async function shell(page: Page): Promise<void> {
  await installGeneratorMock(page, {
    perms: ['reports.shift', 'video.live', 'events.read', 'devices.read', 'schedule.view', 'media.announce', 'map.read'], count: 0,
    modules: { tickets: false, shift: true, announce: true } as unknown as { tickets: boolean },
  });
  await page.route('**/api/v1/reports/shift**', (r) => json(r, {
    v: 1, lang: 'he', quiet: true, truncated: false, text: '', sections: [],
    window: { ...window12, ends_now: true, zone: 'Asia/Jerusalem', start_label: '21.12 19:00', end_label: '22.12 07:00', duration_text: '12 שעות' },
  }));
  await page.route('**/api/v1/shift-handovers**', (r) => {
    const p = new URL(r.request().url()).pathname;
    if (p.endsWith('/pending')) return json(r, { enabled: true, pending: true, latest_id: 'h2' });
    if (p.endsWith('/current')) {
      return json(r, { zone: 'Asia/Jerusalem', access: 'site', previous: { ...window12, summary_available: true }, latest, pending: true,
        draft: { from: window12.to, source: 'last_handover', default_hours: 12, items: latest.items, previous_id: 'h2' } });
    }
    return json(r, { zone: 'Asia/Jerusalem', handovers: [latest], total: 1, page: 1, pages: 1, size: 8 });
  });
  await page.route(/\/api\/v1\/announcements\/areas/, (r) => json(r, {
    enabled: true, max_text: 200, areas: [{ area_id: 'lobby', name: 'לובי', floor_name: null, devices: [{ key: 'sp-1', name: 'רמקול' }] }], templates: [],
    languages: ['he', 'en'], default_language: 'he', emergency_languages: ['he'], quiet_mode: 'suppress', screens_enabled: false, translate_enabled: false, translate_targets: [],
  }));
}

for (const [name, address, tag, label] of [['shift', '/live/shift', 'live-shift', 'משמרת'], ['announce', '/devices/announce', 'devices-announce', 'הכרזות'],
  ['map', '/explore', 'explore-floor-map', 'מפת קומה']] as const) {
  test(`the ${name} page marks its own tab`, async ({ page }, info) => {
    await shell(page);
    await page.goto(url(address));
    await expect(page.locator(`sw-app ${tag}`)).toHaveCount(1, { timeout: 30_000 });
    const row = page.locator('sw-app sw-tabs[data-area-tabs]');
    await expect(row).toBeVisible();
    await picture(page, info, name);
    // the property the row marks by: the same in the tabs form and in the menu form (a phone)
    const marked = await row.evaluate((el) => {
      const t = el as unknown as { items: Array<{ id: string; label: string }>; active: string };
      return t.items.find((x) => x.id === t.active)?.label ?? null;
    });
    expect(marked).toBe(label);
  });
}

// ---------------------------------------------------------------- 2. the letters of the residents' app and the public page

const LINK = 'AbCdEfGhIjKlMnOpQrStUvWxYz012345';

/** A source page under the address the gate gives it (its assets come from the dev server). */
async function under(page: Page, at: RegExp, file: string): Promise<void> {
  await page.route(at, async (r) => {
    const res = await r.fetch({ url: new URL(file, r.request().url()).href });
    await r.fulfill({ response: res, body: (await res.text()).replaceAll('./src/', '/src/') });
  });
}

async function resident(page: Page): Promise<void> {
  await page.clock.setFixedTime(new Date(NOW));
  let session = false;
  await under(page, /\/home\/(?:$|#|\?)/, '/resident.html');
  await page.route('**/home/api/**', (r) => {
    const name = `${r.request().method()} ${new URL(r.request().url()).pathname.replace(/^.*\/home\/api/, '')}`;
    if (name === 'GET /building') return json(r, { building: 'מגדל האלה', organization: 'ניהול נכסים לדוגמה', kind: 'residential', lang: 'he' });
    if (name === 'POST /pair/start') return json(r, { attempt: 'a'.repeat(43), expires_in: 300, resend_in: 60 });
    if (name === 'POST /pair/verify') return json(r, { device_id: 'd1', state: 'active', kind: 'browser' });
    if (name === 'POST /session') {
      session = true;
      return json(r, { session: 's1', expires_in: 900, device_id: 'd1' });
    }
    if (!session) return json(r, { code: 'session_required' }, 401);
    if (name === 'GET /me') {
      return json(r, { device: { id: 'd1', kind: 'browser', label: 'Android', paired_at: '2026-12-15T09:00:00Z' },
        cards: [{ id: 'c1', name: 'דנה לוי', role: 'tenant', building: 'מגדל האלה', unit: '23', lang: 'he' }], consent: { asked: false, answer: 'yes' }, new_devices: 0, features: ['messages', 'inquiries'] });
    }
    if (name === 'GET /messages') {
      return json(r, { messages: [{ id: 'm1', title: 'הפסקת מים מחר', body: '', urgent: false, author: 'management', building: 'מגדל האלה', sent_at: '2026-12-21T15:00:00Z', read: true, read_at: '2026-12-21T16:00:00Z' }], next: null });
    }
    return json(r, { code: 'not_found' }, 404);
  });
}

async function publicTicket(page: Page): Promise<void> {
  await page.clock.setFixedTime(new Date(NOW));
  await under(page, /\/t\/(?:$|#|\?)/, '/public-ticket.html');
  await page.route('**/t/api/**', (r) => {
    if (!r.request().url().endsWith('/t/api/ticket')) return json(r, { code: 'not_found' }, 404);
    return json(r, {
      number: 2041, department: 'אחזקה', organization: 'ניהול נכסים לדוגמה', lang: 'he', dir: 'rtl', labels: { one: 'בקשת שירות', many: 'בקשות שירות', gender: 'f' }, time_zone: 'Asia/Jerusalem',
      code_required: false, code_ok: true, read_only: false, read_only_until: null, expires_at: '2027-01-03T12:00:00Z', theme: 'light', title: 'דליפת מים ממזגן בחדר הישיבות',
      description: 'מים על הרצפה ליד החלון. הונח דלי.', priority: { key: 'high', name: 'גבוהה' }, place_text: 'קומה 2 · חדר ישיבות גדול', device_name: 'מזגן 7', status: 'acknowledged', eta_at: null,
      assigned_by: 'דני כ.', assigned_at: '2026-12-21T16:00:00Z', created_at: '2026-12-21T10:00:00Z', actions: { statuses: ['in_progress', 'done'], note: true, eta: true, photo: true, return: true },
      timeline: [{ id: 11, at: '2026-12-21T16:00:00Z', kind: 'note', mine: false, name: 'דני כ.', from: null, to: null, body: 'הדלת למחסן פתוחה.' }], photos: [], history: null,
      limits: { note_max: 2000, reason_max: 500, photo_max_bytes: 10485760, photos_left: 9 },
    });
  });
}

/** The words of the page that hold Hebrew letters of their own: their weight as computed, and the faces the browser really drew them in. */
async function letters(page: Page): Promise<Array<{ text: string; weight: number; faces: string[] }>> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('DOM.enable');
  await cdp.send('CSS.enable');
  const words = await page.evaluate(() => {
    let n = 0;
    return [...document.querySelectorAll<HTMLElement>('body *')].flatMap((el) => {
      const own = [...el.childNodes].filter((x) => x.nodeType === 3).map((x) => x.textContent ?? '').join('').trim();
      if (!/[\u0590-\u05FF]/.test(own) || !el.getClientRects().length) return [];
      n += 1;
      el.dataset.letters = String(n);
      return [{ n, text: own.slice(0, 40), weight: Number(getComputedStyle(el).fontWeight) }];
    });
  });
  const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
  const out: Array<{ text: string; weight: number; faces: string[] }> = [];
  for (const w of words) {
    const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: `[data-letters="${w.n}"]` });
    const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
    out.push({ text: w.text, weight: w.weight, faces: fonts.map((f) => `${f.familyName} (${f.glyphCount})`) });
  }
  await cdp.detach();
  return out;
}

async function sameLetters(page: Page, info: TestInfo, name: string): Promise<void> {
  const all = await letters(page);
  if (process.env.SW_LETTERS) console.log(`${name} ${info.project.name}\n${all.map((w) => `  ${w.weight} ${w.faces.join(' + ')} | ${w.text}`).join('\n')}`);
  expect(all.length).toBeGreaterThan(1); // the page of a link that ended has two lines
  expect.soft(all.filter((w) => w.weight > 700), `${name}: nothing is heavier than bold`).toEqual([]);
  // Windows is the device whose heaviest face has no Hebrew; elsewhere the device's sans has another name
  if (process.platform === 'win32') expect.soft(all.filter((w) => w.faces.some((f) => !f.startsWith('Segoe UI'))), `${name}: one family draws every word`).toEqual([]);
}

test.describe('the letters', () => {
  test.skip(!EVIDENCE, 'reads the pages from their sources: the dev server only');

  test('the residents\' app: the way in, home, the settings', async ({ page }, info) => {
    await resident(page);
    await page.goto(`/home/#${LINK}`);
    const home = page.locator('[data-screen="home"]');
    const phone = page.locator('input[autocomplete="tel"]');
    await home.or(phone).first().waitFor();
    if (await phone.count()) {
      await picture(page, info, 'resident-way-in');
      await sameLetters(page, info, 'resident-way-in');
      await phone.fill('050-123-4567');
      await page.locator('[data-action="send-code"]').click();
      await page.locator('input[autocomplete="one-time-code"]').pressSequentially('482913');
    }
    await home.waitFor();
    await picture(page, info, 'resident-home');
    await sameLetters(page, info, 'resident-home');
    await page.locator('[data-tab="settings"]').click();
    await page.locator('.section-title').first().waitFor();
    await picture(page, info, 'resident-settings');
    await sameLetters(page, info, 'resident-settings');
  });

  test('the public page of a request, and a link that ended', async ({ page }, info) => {
    await publicTicket(page);
    await page.goto(`/t/#${LINK}`);
    await page.locator('[data-ticket]').first().waitFor();
    await picture(page, info, 'public-request');
    await sameLetters(page, info, 'public-request');
    await page.route('**/t/api/ticket', (r) => json(r, { code: 'link_unavailable' }, 404));
    await page.reload();
    await page.locator('[data-state-title]').first().waitFor();
    await picture(page, info, 'public-ended');
    await sameLetters(page, info, 'public-ended');
  });
});
