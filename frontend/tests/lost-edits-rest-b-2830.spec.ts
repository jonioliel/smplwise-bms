import { test, expect, type Locator, type Page } from '@playwright/test';
import { PERMS, installCastMock } from './cast-mocks';
import { installGeneratorMock, url } from './generator-mocks';
import { settle } from './helpers/settle';
import { groupDoc, serveShared, type Doc, type SharedForm } from './shared-rows-mock';
import { installViewing } from './shift-auto-2670-mocks';

// LOST-EDITS-REST-B-2830: settings pages that two administrators have open at once, against a mocked backend that answers `PATCH { changes, was }` as the server
// does (tests/shared-rows-mock.ts): the phone app (general, places, thresholds), the message templates, the news sources, the insights and the logo page. What
// the other one saved comes into the page and is said, and only what both changed waits for a choice.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/lost-edits-rest-b-2830.spec.ts --workers=2
const ADMIN = ['devices.read', 'map.read', 'system.configure', 'presence.report', 'presence.view', 'presence.building.view', 'notices.view', 'notices.manage', 'notices.boards', 'notices.delete'];

interface Opened { at: Locator; save: Locator; form: SharedForm; path: string }
interface Case {
  open: (page: Page) => Promise<Opened>;
  /** This person's edit of the field that the other one changes too, and of one that only he changes. */
  mine: (o: Opened) => Promise<void>;
  more: (o: Opened) => Promise<void>;
  /** The other one's save: the same field, and another one. */
  other: (now: Doc) => Doc;
  field: string;
  /** What the page says that the other one changed. */
  said: string;
  /** The field that both changed, and both of the others, as they are saved. */
  value: (now: Doc) => unknown;
  want: { mine: unknown; now: unknown };
  kept: (now: Doc) => void;
}

const POLICY = { enabled: false, sensors: [], apply_to_web: false, max_stale_hours: 48, roles: [], users: [], exempt_users: [], hardware_required: [] };
const PEOPLE = { stale_minutes: 30, beacon_max_age_minutes: 10, wifi_max_age_minutes: 15, min_proximity: 'near', show_names: true, refresh_seconds: 30 };
const PHONE = { enabled: true, mode: 'continuous', interval_s: 60, distance_filter_m: 50, notice_text: 'הודעה', notice_version: 2, sensors_allowed: ['location', 'battery'], intervals_s: {}, retention_days: 30,
  wifi_match_mode: 'phone', value_check: 'off', break_glass: { until: null, reason: '', by: null }, people_opt_out_count: 0 };
const SITES = [{ id: 'site_main', name: 'המשרד', lat: 32.08, lon: 34.78, radius_m: 150 }, { id: 'site_old', name: 'המחסן', lat: 32.1, lon: 34.8, radius_m: 100 }];

async function openPhone(page: Page, tab: string, at: string, save: string): Promise<Opened> {
  await installGeneratorMock(page, { perms: ADMIN, count: 0 });
  const dotted = (group: string, o: Doc): Doc => Object.fromEntries(Object.entries(o).map(([k, v]) => [`${group}.${k}`, v]));
  const form = await serveShared(page, 'presence/settings', {
    now: { ...PHONE, sites: structuredClone(SITES), beacons: [], wifi_sites: [], ...dotted('required_sensors', POLICY), ...dotted('people', PEOPLE) },
    rows: { sites: 'id', beacons: 'id', wifi_sites: 'id' }, lists: ['sensors_allowed', 'required_sensors.sensors', 'required_sensors.hardware_required'],
    view: (now) => ({ settings: groupDoc({ required_sensors: {}, people: {} }, now), sensors: [], devices: 1 }),
  });
  await page.goto(url(`/system/diagnostics?tab=mobile${tab}`));
  const root = page.locator(`sw-app system-presence ${at}`).first();
  await expect(root).toBeVisible({ timeout: 30_000 });
  return { at: root, save: page.locator(`sw-app system-presence ${save}`), form, path: 'presence/settings' };
}
const rename = async (o: Opened, id: string, name: string) => {
  await o.at.locator(`[data-presence-edit="${id}"]`).click();
  await o.at.locator('[data-presence-form="site"] [data-presence-f="name"]').fill(name);
  await o.at.locator('[data-presence-done]').click();
};

const NEWS = [{ id: 'ynet', name: 'ynet', url: 'https://feeds.example.com/one', enabled: true }, { id: 'globes', name: 'גלובס', url: 'https://feeds.example.com/two', enabled: true }];
const TEMPLATES = [{ id: 'water', kind: 'routine', name: { he: 'הפסקת מים' }, text: { he: 'תהיה הפסקת מים' } }, { id: 'drill', kind: 'routine', name: { he: 'תרגיל' }, text: { he: 'תרגיל פינוי' } }];
const DOORS = [{ sensor_entity_id: 'binary_sensor.back', lock_entity_id: null, rex_entity_ids: [], invert: false }];
const INSIGHTS = { 'doors.before_s': 30, 'doors.after_s': 10, 'doors.min_open_s': 2, 'waste.empty_after_min': 20, 'waste.min_waste_min': 30, 'waste.night_min_min': 60, 'waste.energy_factor': 1.5, 'waste.energy_min_kwh': 1,
  'waste.baseline_weeks': 4, 'waste.baseline_min_coverage': 0.8, 'waste.domains': ['light', 'climate'], 'waste.night_from': '22:00', 'waste.night_to': '06:00', 'generator.min_run_s': 60,
  'report.sections': ['summary', 'tickets'], 'report.generator_runs': 'report_readers' };
const BRAND = { logo_size: 'm', logo_side: 'end', company_logo_size: 'same', dark_mode: 'plate', company_name: 'נווה הירדן', company_kind: 'management', project_name: 'מגדל א', title_prefix: 'Smplwise Arx', title_mode: 'both' };
const byId = (rows: unknown, id: string): Doc | undefined => (rows as Doc[]).find((r) => r.id === id);
const withRow = (rows: unknown, id: string, change: Doc): Doc[] => (rows as Doc[]).map((r) => (r.id === id ? { ...r, ...change } : r));

const CASES: Record<string, Case> = {
  'the phone app': {
    open: (page) => openPhone(page, '', '[data-presence-card]', '[data-presence-save]'),
    mine: (o) => o.at.locator('[data-presence-retention]').selectOption('90').then(() => undefined),
    more: (o) => o.at.locator('[data-presence-sensor="battery"]').uncheck(),
    other: () => ({ retention_days: 60, notice_text: 'הודעה חדשה' }),
    field: 'retention_days', said: 'הודעה חדשה', value: (n) => n.retention_days, want: { mine: 90, now: 60 },
    kept: (n) => expect(n).toMatchObject({ notice_text: 'הודעה חדשה', sensors_allowed: ['location'] }),
  },
  'the places': {
    open: (page) => openPhone(page, '&page=places', 'system-presence-places', 'system-presence-places [data-presence-places-save]'),
    mine: (o) => rename(o, 'site_main', 'המשרד הראשי'),
    more: async (o) => {
      await o.at.locator('[data-presence-place="site:site_old"]').locator('[data-presence-remove]').click();
    },
    other: (n) => ({ sites: [...withRow(n.sites, 'site_main', { name: 'המטה' }), { id: 'site_new', name: 'החניון', lat: 32.2, lon: 34.9, radius_m: 80 }] }),
    field: 'sites:site_main', said: 'החניון', value: (n) => byId(n.sites, 'site_main')?.name, want: { mine: 'המשרד הראשי', now: 'המטה' },
    kept: (n) => expect((n.sites as Doc[]).map((s) => s.id).sort()).toEqual(['site_main', 'site_new']),
  },
  'who is in the building': {
    open: (page) => openPhone(page, '&page=screen', 'system-presence-screen', 'system-presence-screen [data-presence-screen-save]'),
    mine: (o) => o.at.locator('[data-presence-people="stale_minutes"]').fill('45'),
    more: (o) => o.at.locator('[data-presence-people="show_names"]').click(),
    other: () => ({ 'people.stale_minutes': 90, 'people.refresh_seconds': 60 }),
    field: 'stale_minutes', said: '60', value: (n) => n['people.stale_minutes'], want: { mine: 45, now: 90 },
    kept: (n) => expect(n).toMatchObject({ 'people.refresh_seconds': 60, 'people.show_names': false }),
  },
  'the message templates': {
    open: async (page) => {
      await installCastMock(page, { perms: [...PERMS.admin, 'media.announce'] });
      const config = { enabled: true, engine: '', engine_kind: 'local', cloud_enabled: false, cloud_key_set: false, emergency_languages: ['he'], language: 'he', devices: [], max_per_minute: 6, max_text: 200, cooldown_s: 5, volume: null,
        pause_music: false, quiet: { enabled: false, from: '22:00', to: '07:00', days: [], mode: 'suppress', night_volume: null }, notify: { enabled: false, scope: 'area', ref: '', categories: [], min_severity: 'alert' } };
      const templates = structuredClone(TEMPLATES);
      await page.route(/\/api\/v1\/announcements(\/|\?|$)/, (r) => {
        const p = new URL(r.request().url()).pathname;
        return r.fulfill({ json: p.endsWith('/config') ? { config, speakers: [], engines: [], history: [], templates } : p.endsWith('/areas') ? { areas: [] } : {} });
      });
      const form = await serveShared(page, 'announcements/templates', { now: { templates }, rows: { templates: 'id' }, view: (now) => now });
      await page.goto('/?design=a#/system/multimedia?tab=announce');
      const at = page.locator('sw-app system-multimedia system-announcements system-announce-templates');
      await expect(at.locator('[data-announce-template="water"]')).toBeVisible({ timeout: 30_000 });
      return { at, save: at.locator('[data-announce-template-save]'), form, path: 'announcements/templates' };
    },
    mine: async (o) => {
      await o.at.locator('[data-announce-template="water"] summary').click();
      await o.at.locator('[data-announce-template="water"] [data-announce-template-text="he"]').fill('אין מים עד הצהריים');
    },
    more: async (o) => {
      await o.at.locator('[data-announce-template-add]').click();
      const fresh = o.at.locator('[data-announce-template]').last();
      await fresh.locator('summary').click();
      await fresh.locator('[data-announce-template-name="he"]').fill('שלי');
      await fresh.locator('[data-announce-template-text="he"]').fill('הודעה שלי');
    },
    // he took the drill off: the page names it, though it is in no list any more
    other: (n) => ({ templates: withRow(n.templates, 'water', { text: { he: 'אין מים היום' } }).filter((t) => t.id !== 'drill') }),
    field: 'templates:water', said: 'תרגיל', value: (n) => (byId(n.templates, 'water')?.text as Doc).he, want: { mine: 'אין מים עד הצהריים', now: 'אין מים היום' },
    kept: (n) => expect((n.templates as { name: Doc }[]).map((t) => t.name.he).sort()).toEqual(['הפסקת מים', 'שלי']),
  },
  'the news sources': {
    open: async (page) => {
      await installGeneratorMock(page, { perms: ADMIN, count: 0, modules: { tickets: false, notices: true } as { tickets: boolean } });
      const can = { view: true, manage: true, manage_all: true, push: true, boards: true, configure: true, delete: true };
      const shown = (now: Doc) => (now.sources as Doc[]).map((s) => ({ ...s, has_logo: false, logo_url: '', custom: false, last_ok_at: null, last_error: null }));
      const settings = { enabled: true, default_days: 7, default_severity: 'info', push_default: 'by_severity', reads_names: true, retention_days: 365, home_empty: 'hide', show_places_tree: true, boards_remote: false, boards_max: 10,
        weather_entity: '', weather_fallback: false, news_custom: false, building_name: '', boards_origin: '', news_sources: shown({ sources: NEWS }) };
      await page.route('**/api/v1/notices**', (r) => {
        const p = new URL(r.request().url()).pathname.replace(/^.*\/api\/v1\/notices\/?/, '');
        const answers: Record<string, unknown> = { '': { notices: [], can, now: '2026-11-24T06:12:00Z', defaults: {} }, module: { enabled: true, can }, boards: { boards: [], full: true, max: 10, remote: false },
          settings: { settings, can, weather_entities: [], company_logo: false, listener: false, building_fallback: '' }, 'audience/options': { floors: [], areas: [], groups: [], roles: [] } };
        return p in answers ? r.fulfill({ json: answers[p] }) : r.fulfill({ status: 404, json: { code: 'not_found', user_message: 'x' } });
      });
      const form = await serveShared(page, 'notices/news-sources', { now: { sources: structuredClone(NEWS) }, rows: { sources: 'id' }, view: (now) => ({ sources: shown(now), max: 12, name_max: 40 }) });
      await page.goto(url('/system/notices'));
      const at = page.locator('sw-app notice-news-sources');
      await expect(at.locator('[data-ns-row="ynet"]')).toBeVisible({ timeout: 30_000 });
      return { at, save: at.locator('[data-ns-save]'), form, path: 'notices/news-sources' };
    },
    mine: (o) => o.at.locator('[data-ns-row="ynet"] [data-ns-name]').fill('שלי'),
    more: async (o) => {
      await o.at.locator('[data-ns-add]').click();
      await o.at.locator('[data-ns-row="new"] [data-ns-name]').fill('חדש');
      await o.at.locator('[data-ns-row="new"] [data-ns-url]').fill('https://feeds.example.com/three');
    },
    other: (n) => ({ sources: withRow(n.sources, 'ynet', { name: 'שלו' }).filter((s) => s.id !== 'globes') }),
    field: 'sources:ynet', said: 'גלובס', value: (n) => byId(n.sources, 'ynet')?.name, want: { mine: 'שלי', now: 'שלו' },
    kept: (n) => expect((n.sources as Doc[]).map((s) => s.url)).toEqual(['https://feeds.example.com/one', 'https://feeds.example.com/three']),
  },
  'the insights': {
    open: async (page) => {
      await installViewing(page);
      const form = await serveShared(page, 'insights/settings', {
        now: { ...INSIGHTS, 'doors.pairs': structuredClone(DOORS) }, rows: { 'doors.pairs': 'sensor_entity_id' }, lists: ['waste.domains', 'report.sections'],
        view: (now) => ({ settings: groupDoc({ doors: {}, waste: {}, generator: {}, report: {} }, now), switches: { 'insights.doors.enabled': true, 'insights.waste.enabled': true, 'reports.building.enabled': true }, can_switch: true,
          sections: ['summary', 'tickets'], domains: ['light', 'climate', 'fan', 'switch'] }),
      });
      await page.goto(url('/system/infra/insights'));
      const at = page.locator('sw-app insights-settings-page, sw-app insights-settings').first();
      await expect(page.locator('[data-field="min_open_s"]')).toBeVisible({ timeout: 30_000 });
      return { at, save: page.locator('[data-save]'), form, path: 'insights/settings' };
    },
    mine: (o) => o.save.page().locator('[data-field="min_open_s"]').fill('9'),
    more: (o) => o.save.page().locator('[data-pair-remove]').first().click(),
    other: () => ({ 'doors.min_open_s': 5, 'waste.night_from': '23:15' }),
    field: 'doors.min_open_s', said: '23:15', value: (n) => n['doors.min_open_s'], want: { mine: 9, now: 5 },
    kept: (n) => expect(n).toMatchObject({ 'waste.night_from': '23:15', 'doors.pairs': [] }),
  },
  'the logo page': {
    open: async (page) => {
      await installGeneratorMock(page, { perms: ADMIN, count: 0 });
      const files = { light: null, dark: null };
      const form = await serveShared(page, 'brand', { now: { ...BRAND }, view: (n) => ({ company: { name: n.company_name, kind: n.company_kind, logo: files, logo_file: files }, size: n.logo_size, logo_side: n.logo_side,
        company_logo_size: n.company_logo_size, dark_mode: n.dark_mode, title: { prefix: n.title_prefix, mode: n.title_mode }, project: { name: n.project_name }, files }) });
      await page.goto(url('/system/diagnostics'));
      const at = page.locator('sw-app system-brand-logos');
      await at.locator('[data-logo-tab="title"]').click({ timeout: 30_000 });
      await expect(at.locator('[data-brand-name]')).toHaveValue('נווה הירדן');
      return { at, save: at.locator('[data-logo-save]'), form, path: 'brand' };
    },
    mine: (o) => o.at.locator('[data-brand-name]').fill('מגדלי הגרניט'),
    more: (o) => o.at.locator('[data-title-mode="project"]').click(),
    other: () => ({ company_name: 'גרניט', project_name: 'הרובע הצפוני' }),
    field: 'companyName', said: 'הרובע הצפוני', value: (n) => n.company_name, want: { mine: 'מגדלי הגרניט', now: 'גרניט' },
    kept: (n) => expect(n).toMatchObject({ project_name: 'הרובע הצפוני', title_mode: 'project' }),
  },
};

/** The other administrator saves the same form from his own page. */
async function saveByOther(page: Page, o: Opened, changes: Doc): Promise<void> {
  const was = Object.fromEntries(Object.keys(changes).map((k) => [k, o.form.now[k]]));
  const status = await page.evaluate(async (r) => (await fetch(`/api/v1/${r.path}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ changes: r.changes, was: r.was }) })).status, { path: o.path, changes, was });
  expect(status).toBe(200);
}

for (const [name, c] of Object.entries(CASES)) {
  for (const whose of ['mine', 'now'] as const) {
    test(`${name}: what both changed waits for a choice, and nothing else is lost (${whose})`, async ({ page }) => {
      const o = await c.open(page);
      await c.mine(o);
      await c.more(o);
      await saveByOther(page, o, c.other(o.form.now));
      await o.save.click();
      const ask = page.locator(`[data-conflict="${c.field}"]`);
      await expect(ask).toBeVisible();
      await expect(page.locator('[data-changed-by-other]')).toContainText(c.said);
      expect(o.form.saves, 'nothing of mine is saved before the choice').toHaveLength(1);
      expect(c.value(o.form.now)).toEqual(c.want.now);
      await expect(o.save).toHaveAttribute('disabled', '');
      await settle(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'no scrolling to the side').toBeLessThanOrEqual(0);
      await ask.locator(`[data-take="${whose}"]`).click();
      await expect(ask).toHaveCount(0);
      await o.save.click();
      await expect.poll(() => o.form.saves.length).toBe(2);
      expect(c.value(o.form.now)).toEqual(c.want[whose]);
      c.kept(o.form.now);
    });
  }

  test(`${name}: a save beside another one's asks nothing and keeps both`, async ({ page }) => {
    const o = await c.open(page);
    await c.more(o);
    await saveByOther(page, o, c.other(o.form.now));
    await o.save.click();
    await expect.poll(() => o.form.saves.length).toBe(2);
    expect(c.value(o.form.now)).toEqual(c.want.now);
    c.kept(o.form.now);
    await expect(page.locator('[data-conflict]')).toHaveCount(0);
    await expect(page.locator('[data-changed-by-other]')).toContainText(c.said);
  });
}

// what the other one saved can be the reason for a refusal, so the list is read again after it too, and what is typed stays
for (const name of ['the phone app', 'the message templates', 'the news sources'] as const) {
  test(`${name}: a save that is "not valid" shows what somebody else saved meanwhile`, async ({ page }) => {
    const c = CASES[name]!;
    const o = await c.open(page);
    await c.more(o);
    await saveByOther(page, o, c.other(o.form.now));
    await page.route(`**/api/v1/${o.path}`, (r) => (r.request().method() === 'PATCH'
      ? r.fulfill({ status: 422, json: { code: 'validation', user_message: 'x', retryable: false, correlation_id: 'mock', details: {} } }) : r.fallback()));
    await o.save.click();
    await expect(page.locator('[data-changed-by-other]')).toContainText(c.said);
    await page.unroute(`**/api/v1/${o.path}`);
    await o.save.click();
    await expect.poll(() => o.form.saves.length).toBe(2);
    c.kept(o.form.now);
  });
}

test('the building\'s presence sensors: one tick sends one sensor, never the whole list', async ({ page }) => {
  await installGeneratorMock(page, { perms: ADMIN, count: 0 });
  const sensors = ['hall', 'lobby'].map((n) => ({ entity_id: `binary_sensor.${n}`, name: n, device_class: 'occupancy', area_id: null, area_name: null, tagged: false, state: 'clear', available: true }));
  const settings = { enabled: true, hold_seconds: 60, empty_minutes: 10, retention_days: 30, home_display: 'chip', map_tint: true };
  const sent: unknown[] = [];
  await page.route('**/api/v1/presence/building**', (r) => {
    const p = new URL(r.request().url()).pathname;
    if (r.request().method() === 'PATCH') {
      sent.push(r.request().postDataJSON());
      sensors[0]!.tagged = sensors[1]!.tagged = true; // the other manager ticked the lobby meanwhile
    }
    return r.fulfill({ json: p.endsWith('/history') ? { rows: 0, oldest: null, retention_days: 30, enabled: true } : p.endsWith('/building') ? { configured: false, settings } : { sensors, rooms: [], settings } });
  });
  await serveShared(page, 'presence/settings', { now: { ...PHONE }, view: (now) => ({ settings: { ...now, sites: [], beacons: [], wifi_sites: [], required_sensors: POLICY, people: PEOPLE }, sensors: [], devices: 1 }) });
  await page.goto(url('/system/diagnostics?tab=mobile&page=building'));
  const row = (n: string) => page.locator(`sw-app system-building-presence [data-building-sensor="binary_sensor.${n}"]`);
  await row('hall').locator('input[type="checkbox"]').click({ timeout: 30_000 });
  await expect(row('lobby')).toHaveAttribute('data-tagged', 'true');
  expect(sent).toEqual([{ add: ['binary_sensor.hall'] }]);
});
