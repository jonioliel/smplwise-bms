import { expect, type Page } from '@playwright/test';
import { settle } from './helpers/settle';
import { mockHome, overview, type HomeMock } from './home-simple-mocks';

// SHADES-HOME-2590: the mocked backend of the shades screen - the mockup's eight shades (mockup_player_shades_2026-12-08) placed in the
// demo house's rooms, the favourite positions route, and the page opened on #/home/shades. Shared by shades-home-2590.spec.ts and
// pixel-shades-home-2590.spec.ts. `before` waits only for the home interface (the base tree has no shade cards: compare "before" pictures).

export type Fav = { v: number; n?: string };
const shade = (id: string, name: string, pos: number | null, o: { kind?: string; tilt?: number | null; hasPos?: boolean; favs?: Fav[]; can?: boolean; ok?: boolean; state?: string } = {}) => ({
  entity_id: `cover.${id}`, name, domain: 'cover', state: o.state ?? ((pos ?? 0) > 0 ? 'open' : 'closed'), available: o.ok ?? true, active: (pos ?? 0) > 0,
  can_control: o.can ?? true, position: o.hasPos === false ? null : pos, moving: false, tilt: o.tilt ?? null, kind: o.kind ?? 'roller',
  has_position: o.hasPos ?? true, has_tilt: o.tilt != null, favourites: o.favs ?? [],
});

/** The mockup's eight shades, placed in the demo house's rooms. */
export function shadesOverview(can = true) {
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

export async function openShades(page: Page, o: { can?: boolean; scheme?: 'light' | 'dark'; lang?: 'en'; before?: boolean; now?: number; route?: string; ready?: string; favourites?: Record<string, unknown[]> } = {}): Promise<HomeMock & { favs: { id: string; body: unknown }[] }> {
  const m = await mockHome(page, { layout: o.scheme ? { scheme: o.scheme } : {}, ...(o.now ? { now: o.now } : {}), ...(o.favourites ? { favourites: o.favourites } : {}) });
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
  await page.goto(`/#/home/${o.route ?? 'shades'}`);
  await page.locator('sw-home').waitFor();
  const ready = o.before ? '.hs.v2' : o.ready ?? '.hs.v2 .lcard.shd';
  await expect.poll(() => page.evaluate((sel) => !!document.querySelector('sw-app')?.shadowRoot?.querySelector('sw-home')?.shadowRoot?.querySelector(sel), ready)).toBe(true);
  await settle(page);
  return Object.assign(m, { favs });
}
