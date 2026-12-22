import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// RESIDENT-SAME-PERSON-2780 evidence: the residents' page from its BUILT bundle (npm run build:resident -> frontend/dist-resident, or
// SW_RESIDENT_BUNDLE), served by route interception on an invented https origin with the public listener's headers, and a small in-memory
// gate. Another person signed in to the same browser after the page was opened: what the first person presses is not sent, the page says
// so in its own language with nobody's data on it, and one press goes on as the person who is signed in now. Hebrew, English, Arabic and
// Russian. Invented data.
//   npm run build:resident && npx playwright test -c playwright.resident-same-person.config.ts --workers=1
const HERE = path.dirname(fileURLToPath(import.meta.url));
const BUNDLE = [process.env.SW_RESIDENT_BUNDLE, path.resolve(HERE, '../dist-resident'), path.resolve(HERE, '../../smplwise_vms/www-resident')]
  .find((d) => d && fs.existsSync(path.join(d, 'index.html')));
const OUT = path.resolve(HERE, '../test-results/same-person-2780');
const ORIGIN = 'https://res-same-person.arx.example.test';
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob:; connect-src 'self'; form-action 'none'; "
  + "frame-ancestors 'none'; base-uri 'none'; manifest-src 'none'";
const HEADERS = { 'content-security-policy': CSP, 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' };
const TYPES: Record<string, string> = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };

test.skip(!BUNDLE, 'the residents\' page is not built here (npm run build:resident)');

const LANGS = ['he', 'en', 'ar', 'ru'] as const;
type Lang = (typeof LANGS)[number];
const TITLE: Record<Lang, string> = {
  he: 'נכנסו לכאן מחדש', en: 'Someone signed in here again', ar: 'تم تسجيل الدخول هنا من جديد', ru: 'Здесь выполнен новый вход',
};
const GO: Record<Lang, string> = { he: 'להמשיך', en: 'Continue', ar: 'المتابعة', ru: 'Продолжить' };
interface Person { id: string; name: string; building: string; unit: string }
const FIRST: Person = { id: 'd1', name: 'Dana Levi', building: 'Oak Tower', unit: '23' };
const SECOND: Person = { id: 'd2', name: 'Noam Bar', building: 'Cedar House', unit: '7' };

interface Gate { holds: Person; live: Map<string, Person>; writes: Array<{ route: string; as: string }> }
const json = (route: Route, status: number, body: unknown) =>
  route.fulfill({ status, headers: { ...HEADERS, 'content-type': 'application/json' }, body: JSON.stringify(body) });

async function serve(page: Page, gate: Gate): Promise<void> {
  let n = 0;
  await page.route(`${ORIGIN}/**`, async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname;
    if (p === '/home/') return route.fulfill({ status: 200, headers: { ...HEADERS, 'content-type': 'text/html; charset=utf-8' }, body: fs.readFileSync(path.join(BUNDLE!, 'index.html')) });
    const asset = /^\/home\/assets\/([^/]+)$/.exec(p);
    if (asset) {
      const file = path.join(BUNDLE!, 'assets', asset[1]);
      if (!fs.existsSync(file)) return json(route, 404, { code: 'not_found' });
      return route.fulfill({ status: 200, headers: { ...HEADERS, 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }, body: fs.readFileSync(file) });
    }
    const name = `${req.method()} ${p.replace('/home/api', '')}`;
    if (name === 'POST /session') {
      n += 1;
      gate.live.set(`s${n}`, gate.holds);
      return json(route, 200, { session: `s${n}`, expires_in: 900, device_id: gate.holds.id });
    }
    const who = gate.live.get(req.headers()['x-gate-session'] ?? '');
    if (!who) return json(route, 401, { code: 'session_required' });
    if (req.method() !== 'GET') gate.writes.push({ route: name, as: who.id });
    if (name === 'GET /me') {
      return json(route, 200, {
        device: { id: who.id, kind: 'browser', label: 'Android · Chrome', paired_at: '2026-12-15T09:00:00Z' },
        cards: [{ id: `c-${who.id}`, name: who.name, role: 'tenant', building: who.building, unit: who.unit, lang: 'he' }],
        consent: { asked: false, answer: 'yes' }, consent_editable: true, new_devices: 0, features: ['messages', 'inquiries', 'payments'],
      });
    }
    if (name === 'GET /messages') return json(route, 200, { messages: [], next: null });
    return json(route, name.startsWith('GET') ? 404 : 200, name.startsWith('GET') ? { code: 'not_found' } : { ok: true });
  });
}

for (const lang of LANGS) {
  test(`${lang}: a new sign-in here - nothing sent, the page says so, one press goes on`, async ({ page }, info) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const gate: Gate = { holds: FIRST, live: new Map(), writes: [] };
    await serve(page, gate);
    await page.addInitScript((l) => {
      if (!localStorage.getItem('arx-resident:state.v1')) localStorage.setItem('arx-resident:state.v1', JSON.stringify({ lang: l }));
    }, lang);
    await page.goto(`${ORIGIN}/home/`);
    await expect(page.locator('header h1')).toHaveText(FIRST.building);
    await page.locator('nav [data-tab="settings"]').click();
    gate.live.clear();
    gate.holds = SECOND;
    await page.locator('[data-action="consent-switch"]').click();

    const screen = page.locator('[data-screen="changed"]');
    await expect(screen).toBeVisible();
    await expect(screen.locator('h1')).toHaveText(TITLE[lang]);
    await expect(screen.locator('h1')).toBeFocused(); // a screen reader hears the new screen at once
    await expect(page.locator('html')).toHaveAttribute('dir', lang === 'he' || lang === 'ar' ? 'rtl' : 'ltr');
    const go = screen.getByRole('button', { name: GO[lang] });
    await expect(go).toBeInViewport({ ratio: 1 });
    expect((await go.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    for (const w of [FIRST.name, FIRST.building, SECOND.name, SECOND.building]) await expect(page.locator('body')).not.toContainText(w);
    expect(await page.evaluate(() => {
      const d = document.documentElement;
      return [d.scrollWidth - d.clientWidth, d.scrollHeight - d.clientHeight];
    }), 'no scrolling either way').toEqual([0, 0]);
    expect(gate.writes, 'the press reached the gate as nobody').toEqual([]);
    fs.mkdirSync(OUT, { recursive: true });
    await page.screenshot({ path: path.join(OUT, `changed-${lang}-${info.project.name}.png`) });

    await go.press('Enter');
    await expect(page.locator('header h1')).toHaveText(SECOND.building);
    await expect(page.locator('body')).not.toContainText(FIRST.building);
    expect(gate.writes).toEqual([]);
    if (lang === 'he') await page.screenshot({ path: path.join(OUT, `after-${lang}-${info.project.name}.png`) });
    expect(errors).toEqual([]);
  });
}
