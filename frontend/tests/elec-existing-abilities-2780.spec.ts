import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { stripVTControlCharacters } from 'node:util';
import { test as base, expect as plain, type Locator, type Page, type Route } from '@playwright/test';
import { fixtureMeters } from '../src/electricity/fixtures';
import { INFRA_ELECTRICITY_PAGES, INFRA_WATER_PAGES, TAB_SECTIONS } from '../src/shell/nav';
import { ABILITIES, ELECTRICITY, WATER, type Ability } from './helpers/elec-abilities-2780';
import { installElectricityMock, PERMS, type MockOptions } from './electricity-mocks';
import { anotherCustomer, installCustomersOn } from './helpers/elec-customers-on-2780';
import { wizardTo } from './electricity-wizard-helpers';
import { installWaterMock, type WaterMockOptions } from './wkwater-mocks';
import { appBoots } from './helpers/app-ready';

// ELEC-ONE-PLACE-2780 (the owner, 22.12): everything new in the electricity screens joins what is there - no ability of today disappears and nothing
// is built a second time. This spec is the ledger of that promise:
//   1. every row of tests/helpers/elec-abilities-2780.ts is claimed once, at a desktop, a tablet and a phone;
//   2. the same number, the same word for a state, one page of a meter and one card of a customer everywhere, every tab row in the tab settings.
// A lost ability is reported by its row (id, screen, words) and the rest of the ledger still runs. An ability that MOVED is registered in the row
// (`moved`), never here: `reach` looks for it on its old screen first and then follows the registered control of that same screen.
//
// Electricity runs on the demo building of the static preview (src/electricity/fixtures.ts, src/api/electricity-billing-mock.ts), water on
// tests/wkwater-mocks.ts: invented names and numbers only.
//   npm run build; SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/elec-existing-abilities-2780.spec.ts --workers=1
// LEDGER_OUT=<file> adds a line for every claim that was really asked (project, row, held or lost, state of the product): a claim after a time
// limit has no line, so the file says how many of the abilities a run checked.

type Ctl = { persona?: 'full' | 'view' | 'bills_only'; tou?: boolean; opening?: boolean; pdf_failed?: boolean };
const expect = plain.configure({ timeout: 20_000 });
const EL = '/infra/electricity';
const WT = '/infra/water';
const MONEY = /₪/;
/** 2.78 gives a meter a place (METERS-EASY-CONNECT-2780): the claims about an area hold before a meter has one and after. */
const PLACES = existsSync(new URL('../src/electricity/connect-wizard.ts', import.meta.url));

/** The customer card (CUSTOMER-CARD-2780) has a switch, `customers.enabled`: the customers are claimed with it off (as in 2.77) and on. */
const CARD = existsSync(new URL('../src/customer-card/card-page.ts', import.meta.url));

const byId = (id: string): Ability => {
  const a = ABILITIES.find((x) => x.id === id);
  if (!a) throw new Error(`no row ${id} in tests/helpers/elec-abilities-2780.ts`);
  return a;
};

class Ledger {
  readonly lost: string[] = [];
  constructor(readonly page: Page, readonly phone: boolean, private readonly size: string) {}

  /** One claim: the row's ability is here. A failure is kept with the row's words and the next claims go on. */
  async can(id: string, claim: () => Promise<void>, where = ''): Promise<void> {
    const a = byId(id);
    let held = 'held';
    await base.step(`${id} ${a.ability}`, async () => {
      try {
        await claim();
      } catch (e) {
        const why = stripVTControlCharacters(String((e as Error).message ?? e)).split('\n').filter((l) => l.trim()).slice(0, 5).join(' | ');
        this.lost.push(`${id} [${a.screen}] ${a.ability}: ${why}${where ? ` (${where})` : ''}`);
        held = 'lost';
      }
      if (process.env.LEDGER_OUT) appendFileSync(process.env.LEDGER_OUT, `${[this.size, id, held, where].join('\t')}\n`);
    });
  }

  /** The same ability once more, in another state of the product. */
  async still(id: string, where: string, claim: () => Promise<void>): Promise<void> {
    await this.can(id, claim, where);
  }

  see(selector: string): Locator {
    return this.page.locator(selector).filter({ visible: true }).first();
  }

  all(selector: string): Locator {
    return this.page.locator(selector).filter({ visible: true });
  }

  /** The electricity screens on the demo building. A fresh page each time: what one claim changed is gone for the next. */
  async open(route: string, ctl: Ctl = {}): Promise<void> {
    await this.page.unrouteAll({ behavior: 'ignoreErrors' });
    await this.page.addInitScript((c) => {
      try {
        localStorage.setItem('sw.demo.electricity', JSON.stringify(c));
      } catch {
        /* storage unavailable */
      }
    }, ctl);
    await this.go(route);
  }

  /** The water screens on the mocked answers of the server. */
  async water(route: string, o: WaterMockOptions = {}, more?: (page: Page) => Promise<unknown>): Promise<void> {
    await this.page.unrouteAll({ behavior: 'ignoreErrors' });
    await installWaterMock(this.page, o);
    await more?.(this.page);
    await this.go(route);
  }

  async go(route: string): Promise<void> {
    await this.page.goto('about:blank');
    await this.page.goto(`/?design=a&skin=classic&scheme=light#${route}`);
    await appBoots(this.page);
  }

  async ready(name: string, state = 'ready', module: 'elec' | 'water' = 'elec'): Promise<Locator> {
    const root = this.page.locator(`[data-${module}="${name}"][data-state="${state}"]`).first();
    await expect(root).toBeAttached({ timeout: 25_000 });
    return root;
  }

  /** The control of an ability: on the screen it was on, or behind the control of that screen its row names (`moved.via`). */
  async reach(id: string, target: Locator): Promise<void> {
    const { moved } = byId(id);
    if (moved) {
      const via = this.see(moved.via);
      await expect(target.or(via).first()).toBeVisible();
      if (!(await target.isVisible())) await via.click();
    }
    await expect(target).toBeVisible();
  }

  meters(): Locator {
    return this.all('[data-meters-table] tbody [data-meter], [data-meters-rows] [data-meter], [data-meters-cards] [data-meter]');
  }

  meterRow(id: string): Locator {
    return this.see(`[data-meters-table] tbody [data-meter="${id}"], [data-meters-rows] [data-meter="${id}"], [data-meters-cards] [data-meter="${id}"]`);
  }

  async card(id: string, ctl: Ctl = {}): Promise<Locator> {
    await this.open(`${EL}/meters?meter=${id}`, ctl);
    const card = this.see(`[data-meter-card="${id}"]`);
    await expect(card).toBeVisible({ timeout: 25_000 });
    return card;
  }
}

const test = base.extend<{ led: Ledger }>({
  led: async ({ page }, use, info) => {
    const led = new Ledger(page, info.project.name === 'mobile', info.project.name);
    await use(led);
    plain(led.lost, 'every ability of the ledger is still there').toEqual([]);
  },
});

test.describe.configure({ timeout: 300_000 });
test.use({ actionTimeout: 40_000 }); // long, for a server that runs three gates at once: a claim that cannot press its key fails alone, and the claims after it are still asked
test.skip(process.env.SW_LIVE === '1', 'the demo building and mocked answers only');

/** A control inside a drawer that may be below its fold: pressed as its own click, as the readings spec does. */
const press = (l: Locator) => l.evaluate((el) => (el as HTMLElement).click());

const json = (route: Route, body: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });

// ---------------------------------------------------------------------------------------------------------------- the ledger itself

test('the ledger: each ability is claimed once and has its row in the change note', ({}, info) => {
  test.skip(info.project.name !== 'desktop', 'reads files, one project is enough');
  const ids = ABILITIES.map((a) => a.id);
  expect(new Set(ids).size, 'an id stands for one ability').toBe(ids.length);
  const spec = readFileSync(new URL('./elec-existing-abilities-2780.spec.ts', import.meta.url), 'utf8');
  const claimed = [...spec.matchAll(/led\.can\('([A-Z]{2}-\d{2})'/g)].map((m) => m[1]);
  expect(claimed.slice().sort()).toEqual(ids.slice().sort());
  const note = readFileSync(new URL('../../docs/changes/ELEC-ONE-PLACE-2780.md', import.meta.url), 'utf8');
  expect(ids.filter((id) => !note.includes(`| ${id} |`)), 'rows missing from the change note').toEqual([]);
  const moved = ABILITIES.filter((a) => a.moved);
  expect(moved.filter((a) => !a.moved?.reason || !note.includes(a.moved.to)), 'a move is written in the change note with its reason').toEqual([]);
  expect(ELECTRICITY.length + WATER.length).toBe(ids.length);
});

// ---------------------------------------------------------------------------------------------------------------- electricity: the frame

test('electricity: the frame', async ({ page, led }) => {
  await led.can('EN-01', async () => {
    await led.open('/devices/building');
    await led.see('[data-nav="infra"]').click();
    await led.ready('meters');
    await expect(page).toHaveURL(/#\/infra\/electricity/);
  });
  await led.can('EN-02', async () => {
    await led.open(`${EL}/meters`);
    await led.ready('meters');
    const four = ['meters', 'accounts', 'bills', 'customers'];
    const row = page.locator('[data-infra-page="electricity"] [data-infra-pages]').first();
    for (const id of four) await expect(row).toContainText(INFRA_ELECTRICITY_PAGES.find((p) => p.id === id)?.label ?? `no page ${id}`);
    const section = TAB_SECTIONS.find((s) => s.id === 'infra.electricity');
    const offered = section?.tabs().map((t) => t.id) ?? [];
    expect(four.filter((id) => !offered.includes(id)), 'pages missing from the tab settings').toEqual([]);
  });
  await led.can('EN-03', async () => {
    await led.open(`${EL}/meters`, { persona: 'view' });
    await led.ready('meters');
    const row = page.locator('[data-infra-page="electricity"] [data-infra-pages]').first();
    await expect(row).toContainText(INFRA_ELECTRICITY_PAGES.find((p) => p.id === 'accounts')?.label ?? '?');
    for (const id of ['bills', 'customers']) {
      await expect(row).not.toContainText(INFRA_ELECTRICITY_PAGES.find((p) => p.id === id)?.label ?? '?');
      await led.open(`${EL}/${id}`, { persona: 'view' });
      await expect(led.see('[data-infra-page="electricity"] [data-state="forbidden"]')).toBeVisible();
    }
  });
  await led.can('EN-04', async () => {
    for (const [route, sel] of [[`${EL}/meters?meter=m2`, '[data-meter-card="m2"]'], [`${EL}/accounts/a1`, '[data-elec="account"][data-state="ready"]'], [`${EL}/bills/b102`, '[data-elec="bill"][data-state="ready"]'],
      [`${EL}/customers/c2`, '[data-customer-card] [data-customer-accounts]'], [`${EL}/accounts/new`, '[data-elec="wizard"]']] as const) {
      await led.open(route);
      await expect(led.see(sel), route).toBeVisible({ timeout: 25_000 });
    }
  });
});

// ---------------------------------------------------------------------------------------------------------------- meters

test('electricity: the list of the meters', async ({ page, led }) => {
  const { phone } = led;
  const size = page.viewportSize();
  await led.can('EM-01', async () => {
    await led.open(`${EL}/meters`);
    await led.ready('meters');
    const tiles = led.see('[data-tiles]');
    await expect(tiles).toContainText('היום');
    await expect(tiles.locator('.num').first()).toHaveText(/^[\d,]+$/);
    await expect(page.locator('[data-month]').first()).toHaveText(/^[\d,]+$/);
    await expect(page.locator('[data-count="reporting"]').first()).toHaveText('10');
    await expect(page.locator('[data-count="stale"]').first()).toHaveText('1');
  });
  await led.can('EM-02', async () => {
    await expect(led.meters()).toHaveCount(12);
    if (!phone) for (const col of ['שם', 'אזור', 'קריאה נוכחית', 'היום', 'מתחילת החודש', 'מצב']) await expect(led.see('[data-meters-table] thead')).toContainText(col);
    if (!phone && (page.viewportSize()?.width ?? 0) >= 1100) await expect(led.see('[data-meters-table] thead')).toContainText('בקבוצות');
    for (const text of ['לוח סטודיו', 'סטודיו אורן', '13,264.20', '24.60', 'מדווח']) await expect(led.meterRow('m2')).toContainText(text);
  });
  await led.can('EM-03', async () => {
    if (phone) {
      await expect(page.locator('[data-view="cards"]').filter({ visible: true })).toHaveCount(0); // a phone has one list, nothing to choose
      return;
    }
    const look = await led.see('[data-view="table"]').evaluate((el) => ({ line: getComputedStyle(el).borderTopWidth, round: parseFloat(getComputedStyle(el).borderTopLeftRadius) }));
    expect(look.line, 'the switch has the look of the module, not of a bare button').toBe('0px');
    expect(look.round).toBeGreaterThan(8);
    await led.see('[data-view="cards"]').click();
    await expect(led.all('[data-meters-cards] [data-meter]')).toHaveCount(12);
    await led.go(`${EL}/meters`);
    await led.ready('meters');
    await expect(led.all('[data-meters-cards] [data-meter]')).toHaveCount(12);
    await led.see('[data-view="table"]').click();
    await expect(led.all('[data-meters-table] tbody [data-meter]')).toHaveCount(12);
  });
  await led.can('EM-04', async () => {
    if (!phone) await page.setViewportSize({ width: 390, height: 844 });
    await led.open(`${EL}/meters`);
    await led.ready('meters');
    await expect(led.all('[data-meters-rows] [data-meter]')).toHaveCount(12);
    for (const text of ['לוח סטודיו', '13,264.20', '24.60', 'מדווח']) await expect(led.see('[data-meters-rows] [data-meter="m2"]')).toContainText(text);
  });
  if (size) await page.setViewportSize(size);
  await led.can('EM-05', async () => {
    await led.open(`${EL}/meters`);
    await led.ready('meters');
    const search = led.see('[data-meters-search]');
    await search.fill('מאפייה');
    await expect(led.meters()).toHaveCount(3);
    await search.fill('חניון'); // an area: its two meters, one of them without the word in its name
    await expect(led.meters()).toHaveCount(2);
    await search.fill('אין כזה');
    await expect(led.see('[data-no-results]')).toBeVisible();
    await search.fill('');
    await expect(led.meters()).toHaveCount(12);
    if (!PLACES) return;
    await search.fill('חניון');
    const id = 'm11'; // its name does not say the area
    await led.meterRow(id).click();
    await press(led.see(`[data-meter-card="${id}"]`).locator('[data-meter-place]'));
    const places = led.see('[data-place-select]');
    await expect(places.locator('option[value^="u:"]').first()).toBeAttached();
    await places.selectOption((await places.locator('option[value^="u:"]').first().getAttribute('value')) ?? '');
    await led.see('[data-place-save]').click();
    await expect(led.see(`[data-meter-card="${id}"]`), 'the card still names the area of a placed meter').toContainText('חניון');
    await page.keyboard.press('Escape');
    await expect(led.meters(), 'a placed meter is still found by its area').toHaveCount(2);
    await expect(led.meterRow(id)).toBeVisible();
    await search.fill('');
  });
  await led.can('EM-06', async () => {
    if (await led.see('[data-area-tree]').isVisible()) {
      await led.see('[data-area-tree] [data-place-pick="a-bakery"]').click();
      await expect(led.meters()).toHaveCount(3);
      await led.see('[data-area-tree] [data-place-pick="all"]').click();
    } else {
      await led.see('[data-area-select]').selectOption('a-bakery');
      await expect(led.meters()).toHaveCount(3);
    }
  });
  await led.can('EM-08', async () => {
    await led.open(`${EL}/meters`);
    await led.ready('meters');
    await led.meterRow('m2').click();
    await expect(led.see('[data-meter-card="m2"]')).toBeVisible();
    await expect(page).toHaveURL(/meter=m2/);
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-meter-card]')).toHaveCount(0);
    await led.meterRow('m3').focus();
    await page.keyboard.press('Enter');
    await expect(led.see('[data-meter-card="m3"]')).toBeVisible();
  });
  await led.can('EM-09', async () => {
    await led.open(`${EL}/meters`);
    await led.ready('meters');
    await expect(led.meterRow('m8')).toContainText('לא מדווח');
    if (!phone) await expect(led.meterRow('m8')).toContainText('18:40');
    await led.meterRow('m8').click();
    await expect(led.see('[data-meter-card="m8"]')).toContainText('18:40');
  });
  await led.can('EM-14', async () => {
    await led.open(`${EL}/meters`, { persona: 'view' });
    await led.ready('meters');
    await expect(led.meters()).toHaveCount(12);
    await expect(page.locator('[data-add-meter]')).toHaveCount(0);
    await led.open(`${EL}/meters?add=1`, { persona: 'view' });
    await led.ready('meters');
    await expect(led.all('[data-picker-search]')).toHaveCount(0);
  });
});

test('electricity: the building filter and the states of the list', async ({ page, led }) => {
  await led.can('EM-07', async () => {
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await installElectricityMock(page, { perms: PERMS.bills });
    const serves = [['bA'], ['bB'], ['bA', 'bB', 'bP']];
    const items = fixtureMeters().map((m, i) => ({
      id: m.id, display_name: m.name, device_id: null, device_name: null, entity_name: m.name, source_ref: `sensor.${m.id}_energy`, unit: 'kWh', area_id: m.area_id, area_name: m.area_name,
      status: m.status === 'paused' ? 'paused' : 'active', status_reason: null, revision: 1, state: m.status === 'stale' ? 'not_reporting' : m.status, last_report_at: m.last_report_at, value_kwh: m.reading_kwh,
      today_kwh: m.today_kwh, month_kwh: m.month_kwh, floor_id: m.floor_id, floor_name: m.floor_name, accounts_count: m.accounts.length, buildings: serves[i % 3],
    }));
    const filter = { buildings: [{ id: 'bA', name: 'מגדל א', is_shared: false }, { id: 'bB', name: 'מגדל ב', is_shared: false }, { id: 'bP', name: 'חניון', is_shared: true }], building: null };
    await page.route('**/api/v1/energy/meters', (r) => json(r, { items, stale_after_minutes: 30, building_filter: filter }));
    await led.go(`${EL}/meters`);
    await expect(led.meters()).toHaveCount(12, { timeout: 25_000 });
    await led.see('sw-building-filter [data-building="bB"]').click();
    await expect(led.meters()).toHaveCount(8); // its own four and the four that serve every building
  });
  await led.can('EM-15', async () => {
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await installElectricityMock(page, { perms: PERMS.bills, meters: 'empty' });
    await led.go(`${EL}/meters`);
    await led.ready('meters', 'empty');
    await expect(led.see('[data-add-meter]')).toBeVisible();
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    // TEST-LOAD-SENSITIVE-2820: one server that recovers. A second one was put in its place under the open page, while other reads of the page could
    // still be on their way, and "try again" joins a read that is on its way.
    const server: MockOptions = { perms: PERMS.bills, meters: 'error' };
    await installElectricityMock(page, server);
    await led.go(`${EL}/meters`);
    const failed = await led.ready('meters', 'error');
    await expect(failed).toContainText('לא ניתן לטעון את המונים');
    server.meters = 'ready';
    await failed.locator('button').first().click();
    await led.ready('meters');
    await expect(led.meters()).toHaveCount(12);
  });
});

test('electricity: adding meters by hand', async ({ page, led }) => {
  const dialog = page.locator('[data-add-dialog]');
  const start = async (id: string) => {
    await led.open(`${EL}/meters`);
    await led.ready('meters');
    await led.see('[data-add-meter]').click();
    await led.reach(id, led.see('[data-picker-search]'));
  };
  const pick = async (name: string, sensor: string) => {
    await led.see('[data-picker-search]').fill(name);
    await led.see(`[data-picker-item="${sensor}"]`).click();
  };
  await led.can('EM-11', async () => {
    await start('EM-11');
    await led.see('[data-picker-search]').fill('הספק');
    await expect(led.all('[data-picker-list] [data-picker-item]')).toHaveCount(2);
    await led.see('[data-picker-search]').fill('');
    await expect(led.see('[data-picker-area]')).toBeVisible();
  });
  await led.can('EM-12', async () => {
    await start('EM-12');
    await led.see('[data-picker-search]').fill('הספק');
    await expect(led.all('[data-picker-list] [data-picker-item]')).toHaveCount(2);
    await press(page.locator('[data-picker-item="sensor.main_power"]').first()); // a refused row answers a click with its reason
    await expect(led.see('[data-picker-reject]')).toContainText('הספק רגעי');
    await expect(dialog.locator('[data-add-confirm]')).toHaveAttribute('disabled', '');
  });
  await led.can('EM-13', async () => {
    await start('EM-13');
    await pick('חדר כושר', 'sensor.gym_energy');
    await pick('משרד אחורי', 'sensor.back_office_energy');
    const names = led.all('[data-add-name]');
    await expect(names).toHaveCount(2);
    await names.first().fill('מעלית'); // taken
    await expect(led.see('[data-add-name-error]')).toBeVisible();
    await names.first().fill('מונה הכושר');
    await expect(led.all('[data-add-name-error]')).toHaveCount(0);
    await dialog.locator('[data-add-confirm]').click();
    await expect(led.meters()).toHaveCount(14);
    await expect(led.see('[data-notice]')).toBeVisible();
  });
  await led.can('EM-10', async () => {
    const row = led.meters().filter({ hasText: 'מונה הכושר' }).first();
    await expect(row.locator('[data-meter-entity]')).toContainText('לוח חדר כושר');
    await led.see('[data-meters-search]').fill('לוח חדר כושר'); // the search knows the sensor too
    await expect(led.meters()).toHaveCount(1);
  });
});

// ---------------------------------------------------------------------------------------------------------------- the card of a meter

test('electricity: what the card of a meter shows', async ({ page, led }) => {
  await led.can('EC-01', async () => {
    const card = await led.card('m2');
    await expect(card.locator('[data-meter-status="reporting"]')).toHaveText('מדווח');
    for (const text of ['סטודיו אורן', 'קומה 1', '13,264.20', 'קוט״ש', 'דיווח אחרון', 'סטודיו אורן - קומה 1']) await expect(card).toContainText(text);
  });
  await led.can('EC-02', async () => {
    const card = led.see('[data-meter-card="m2"]');
    for (const [range, bars] of [['hours', 24], ['days', 30], ['months', 12]] as const) {
      await card.locator(`[data-range="${range}"]`).click();
      await expect.poll(async () => Math.abs((await card.locator('[data-chart] rect').count()) - bars), { message: `${range}: about ${bars} bars` }).toBeLessThanOrEqual(1);
    }
  });
  await led.can('EC-03', async () => {
    const lives = led.see('[data-meter-card="m2"] [data-epochs]');
    await expect(lives).toContainText('קריאת התחלה');
    await expect(lives).toContainText('פעיל');
  });
  await led.can('EC-04', async () => {
    const card = await led.card('m1');
    await expect(card.locator('[data-reading-list] [data-reading]')).toHaveCount(2);
    await expect(card.locator('[data-reading-list] [data-effect]').first()).toBeVisible();
    await expect(card.locator('[data-cal-list] [data-cal]').first()).toContainText('בתוקף');
  });
  await led.can('EC-12', async () => {
    const card = await led.card('m1', { persona: 'view' });
    await expect(card.locator('[data-chart]')).toBeVisible();
    await expect(card.locator('[data-reading-list] [data-reading]')).toHaveCount(2);
    for (const sel of ['rename', 'replace', 'pause', 'remove']) await expect(page.locator(`[data-meter-${sel}]`)).toHaveCount(0);
    for (const sel of ['reading-add', 'calibrate', 'reading-undo', 'cal-undo']) await expect(page.locator(`[data-${sel}]`)).toHaveCount(0);
  });
});

test('electricity: what can be done to a meter', async ({ page, led }) => {
  await led.can('EC-05', async () => {
    const card = await led.card('m1');
    await expect(card.locator('[data-reading-list] [data-reading]')).toHaveCount(2);
    await press(card.locator('[data-reading-add]').first());
    await led.see('[data-reading-value]').fill('248950.5');
    await led.see('[data-reading-note]').fill('קריאה בלוח');
    await expect(led.see('[data-reading-when]')).toBeVisible();
    await expect(led.see('[data-reading-preview]')).toBeVisible();
    await press(page.locator('[data-reading-save]').first());
    await expect(led.see('[data-meter-card="m1"]').locator('[data-reading-list] [data-reading]')).toHaveCount(3);
  });
  await led.can('EC-06', async () => {
    await press(page.locator('[data-reading-undo]').first());
    await press(page.locator('[data-undo-confirm]').first());
    await expect(page.locator('[data-reading-list]').first()).toContainText('בוטלה');
  });
  await led.can('EC-07', async () => {
    const card = await led.card('m1');
    await expect(card.locator('[data-cal-list] [data-cal]')).toHaveCount(1); // the one of the demo building; the log comes after the card
    await press(card.locator('[data-calibrate]').first());
    await led.see('[data-cal-factor]').fill('1.01');
    await led.see('[data-cal-date]').fill('2026-10-06');
    await press(page.locator('[data-cal-mode="offset"]').first());
    await led.see('[data-cal-offset]').fill('0');
    await expect(led.see('[data-cal-preview]:not([data-cal-preview="error"])')).toBeVisible();
    await press(page.locator('[data-cal-save]').first());
    await expect(led.see('[data-meter-card="m1"]').locator('[data-cal-list] [data-cal]')).toHaveCount(2);
  });
  await led.can('EC-08', async () => {
    const card = await led.card('m3');
    await expect(card.locator('[data-epochs] .li')).toHaveCount(1);
    await press(card.locator('[data-meter-replace]'));
    await led.see('[data-replace-final]').fill('4600.5');
    await led.see('[data-replace-start]').fill('0');
    await led.see('[data-replace-note]').fill('הוחלף בלוח');
    await page.locator('[data-replace-save]').click(); // the first press says what will happen
    await expect(led.see('[data-replace-preview]')).toBeVisible();
    await page.locator('[data-replace-save]').click();
    await expect(led.see('[data-meter-card="m3"]').locator('[data-epochs] .li')).toHaveCount(2);
  });
  await led.can('EC-09', async () => {
    const card = await led.card('m2');
    await press(card.locator('[data-meter-pause]'));
    await expect(card.locator('[data-meter-status="paused"]')).toHaveText('מושהה');
    await press(card.locator('[data-meter-pause]'));
    await expect(card.locator('[data-meter-status="reporting"]')).toBeVisible();
  });
  await led.can('EC-10', async () => {
    const card = await led.card('m2');
    await press(card.locator('[data-meter-rename]'));
    await led.see('[data-rename-input]').fill('מעלית'); // taken
    await expect(led.see('[data-rename-dup]')).toBeVisible();
    await expect(page.locator('[data-rename-save]')).toHaveAttribute('disabled', '');
    await led.see('[data-rename-input]').fill('לוח הסטודיו החדש');
    await page.locator('[data-rename-save]').click();
    await expect(page.locator('[data-rename-input]').filter({ visible: true })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(led.meterRow('m2')).toContainText('לוח הסטודיו החדש');
  });
  await led.can('EC-11', async () => {
    const card = await led.card('m12');
    await press(card.locator('[data-meter-remove]'));
    await page.locator('[data-meter-remove-confirm]').click();
    await expect(page.locator('[data-meter-card="m12"]')).toHaveCount(0);
    await expect(led.meters()).toHaveCount(11);
  });
});

// ---------------------------------------------------------------------------------------------------------------- accounts

// A calibration or a reading that is saved twice would change the use of a meter and the bill of its customer. The answer of the server is held here, the
// key is pressed again while it is on its way, and the requests are counted.
test('electricity: one press is one request, for a reading and for a calibration', async ({ page, led }) => {
  const saves = [
    { id: 'EC-05', path: 'manual-readings', list: '[data-reading-list] [data-reading]', from: 2, open: '[data-reading-add]', key: '[data-reading-save]', fill: async () => {
      await led.see('[data-reading-value]').fill('248950.5');
      await expect(led.see('[data-reading-preview]')).toBeVisible();
    } },
    { id: 'EC-07', path: 'calibrations', list: '[data-cal-list] [data-cal]', from: 1, open: '[data-calibrate]', key: '[data-cal-save]', fill: async () => {
      await led.see('[data-cal-factor]').fill('1.01');
      await led.see('[data-cal-date]').fill('2026-10-06');
      await press(page.locator('[data-cal-mode="offset"]').first());
      await led.see('[data-cal-offset]').fill('0');
      await expect(led.see('[data-cal-preview]:not([data-cal-preview="error"])')).toBeVisible();
    } },
  ];
  for (const s of saves) {
    await led.still(s.id, 'one press, one request', async () => {
      await page.unrouteAll({ behavior: 'ignoreErrors' });
      await installElectricityMock(page, { perms: PERMS.bills });
      let sent = 0;
      let answer = (): void => undefined;
      const held = new Promise<void>((resolve) => (answer = resolve));
      await page.route(new RegExp(`/energy/meters/m1/${s.path}$`), async (route) => {
        const body = route.request().method() === 'POST' ? (route.request().postDataJSON() as { dry_run?: boolean }) : null;
        if (body && !body.dry_run) {
          sent += 1;
          await held;
        }
        await route.fallback();
      });
      await led.go(`${EL}/meters?meter=m1`);
      const list = led.see('[data-meter-card="m1"]').locator(s.list);
      await expect(list).toHaveCount(s.from);
      await press(led.see('[data-meter-card="m1"]').locator(s.open).first());
      await s.fill();
      const key = page.locator(s.key).first();
      await key.evaluate((el) => {
        (el as HTMLElement).click();
        (el as HTMLElement).click();
      });
      await expect.poll(() => sent).toBe(1);
      await expect(key.locator('button').first(), 'locked while it is being saved').toBeDisabled();
      await press(key);
      await page.waitForTimeout(500);
      answer();
      await expect(list).toHaveCount(s.from + 1);
      await expect(page.locator(s.key)).toHaveCount(0);
      expect(sent, 'requests of one save').toBe(1);
    });
  }
});

test('electricity: the list of the accounts', async ({ page, led }) => {
  const { phone } = led;
  const list = page.locator('[data-elec="accounts"]').first();
  await led.can('EA-01', async () => {
    await led.open(`${EL}/accounts`);
    await led.ready('accounts');
    await expect(led.all('[data-account-row]')).toHaveCount(5);
    const row = led.see('[data-account-row="a1"]');
    for (const text of ['סטודיו אורן - קומה 1', 'סטודיו אורן לעיצוב', '110.46', 'תקין']) await expect(row).toContainText(text);
    if (!phone) for (const col of ['קבוצת מונים', 'לקוח', 'תקופה', 'צריכה בתקופה', 'מצב']) await expect(list.locator('thead')).toContainText(col);
    if ((page.viewportSize()?.width ?? 0) > 1100) await expect(row).toContainText('לוח סטודיו + 30% × תאורת לובי');
  });
  await led.can('EA-02', async () => {
    await expect(led.see('[data-account-row="a1"]')).toContainText('70.78');
    if (!phone) await expect(list.locator('thead')).toContainText('חשבון אחרון');
    await led.open(`${EL}/accounts`, { persona: 'view' });
    await led.ready('accounts');
    await expect(led.all('[data-account-row]')).toHaveCount(5);
    expect(await allWords(list)).not.toMatch(MONEY);
    await expect(list).not.toContainText('סכום עד כה');
  });
  await led.can('EA-03', async () => {
    await led.open(`${EL}/accounts`);
    await led.ready('accounts');
    await led.see('[data-search]').fill('גל-טק');
    await expect(led.all('[data-account-row]')).toHaveCount(2);
    await led.see('[data-search]').fill('אין כזה');
    await expect(list.locator('[data-elec-state="empty"]')).toBeVisible();
    await led.see('[data-search]').fill('');
  });
  await led.can('EA-04', async () => {
    if (phone) return void (await expect(led.all('[data-view="cards"]')).toHaveCount(0)); // a phone has one list
    await led.see('[data-view="cards"]').click();
    await expect(led.all('.grid-cards [data-account-row]')).toHaveCount(5);
    await led.see('[data-view="table"]').click();
    await expect(led.all('tbody [data-account-row]')).toHaveCount(5);
  });
  await led.can('EA-05', async () => expect(led.see('[data-account-row="a3"]')).toContainText('מונה לא מדווח'));
  await led.can('EA-06', async () => {
    await led.see('[data-new-account]').click();
    await led.ready('wizard');
    await led.open(`${EL}/accounts`, { persona: 'view' });
    await led.ready('accounts');
    await expect(page.locator('[data-new-account]')).toHaveCount(0);
  });
  await led.can('EA-07', async () => {
    await led.open(`${EL}/accounts`);
    await led.ready('accounts');
    await led.see('[data-account-row="a1"]').click();
    await led.ready('account');
    await expect(led.see('[data-account-name]')).toHaveText('סטודיו אורן - קומה 1');
  });
});

test('electricity: one account', async ({ page, led }) => {
  const account = page.locator('[data-elec="account"]').first();
  await led.can('EP-01', async () => {
    await led.open(`${EL}/accounts/a1`);
    await led.ready('account');
    for (const [id, sel] of [['history', '[data-elec-history]'], ['bills', '[data-elec-bills]'], ['status', '[data-elec-tiles]']] as const) {
      await led.see(`[data-tab="${id}"]`).click();
      await expect(led.see(sel)).toBeVisible();
    }
  });
  await led.can('EP-02', async () => {
    const tiles = led.see('[data-elec-tiles]');
    for (const text of ['110.46', 'יום 4 מתוך 31', 'צפי']) await expect(tiles).toContainText(text);
    await expect(led.see('[data-tile="amount"]')).toContainText('70.78');
  });
  await led.can('EP-03', async () => {
    for (const text of ['לוח סטודיו', 'תאורת לובי', '13,264.20', '30%']) await expect(account).toContainText(text);
    if (!led.phone) {
      await expect(account.locator('[data-elec-meters] tbody tr')).toHaveCount(2);
      await expect(account.locator('[data-elec-meters] tfoot')).toContainText('110.46');
    }
  });
  await led.can('EP-05', async () => {
    await expect(account.locator('a[href$="/customers/c1"]').first()).toContainText('סטודיו אורן לעיצוב');
    await account.locator('a[href$="/customers/c1"]').first().click();
    await expect(led.see('[data-customer-card]').or(led.see('[data-customer-accounts]')).first()).toBeVisible();
  });
  await led.can('EP-06', async () => {
    await led.open(`${EL}/accounts/a1`);
    await led.ready('account');
    for (const price of ['0.5430', '0.6407']) await expect(led.see('[data-card="price"]')).toContainText(price);
  });
  await led.can('EP-07', async () => expect(led.see('[data-card="next"]')).toContainText('01.10.2026'));
  await led.can('EP-10', async () => {
    await led.see('[data-create-bill]').click();
    const box = page.locator('[data-bill-create]').first();
    for (const id of ['last', 'current', 'range']) await expect(box.locator(`[data-period="${id}"]`)).toBeAttached();
    await expect(box.locator('.alert.err')).toContainText('כבר קיים חשבון'); // the last period is billed: said before the press
    await press(box.locator('[data-period="range"]'));
    await expect(box.locator('[data-range-from]')).toBeVisible();
    await expect(box.locator('[data-range-to]')).toBeVisible();
    await press(box.locator('[data-period="current"]'));
    await expect(box.locator('[data-create]')).not.toHaveAttribute('disabled', '');
    await box.locator('[data-create]').click();
    await led.ready('bill');
    await expect(page.locator('[data-elec="bill"]').first()).toHaveAttribute('data-bill-state', 'draft');
  });
  await led.can('EP-04', async () => {
    await led.open(`${EL}/accounts/a3`);
    await led.ready('account');
    await expect(account.locator('.alert.warn').first()).toContainText('לוח מאפייה - פאזה 3 לא מדווח');
  });
  await led.can('EP-08', async () => {
    await led.open(`${EL}/accounts/a1/history`);
    await led.ready('account');
    await expect(led.see('[data-elec-chart]')).toBeVisible();
    await expect(led.all('[data-history-row]')).toHaveCount(12);
    await expect(led.all('[data-history-row]').first()).toContainText(led.phone ? 'ספט' : '2026-09');
    await led.see('[data-months="24"]').click();
    await expect(led.see('[data-months="24"]')).toHaveAttribute('aria-pressed', 'true');
    if (!led.phone) await expect(led.see('[data-elec-history-table] tbody tr')).toContainText('2026-09-0001');
  });
  await led.can('EP-09', async () => {
    await led.open(`${EL}/accounts/a1/bills`);
    await led.ready('account');
    await expect(led.all('[data-bill-row]')).toHaveCount(4);
  });
  await led.can('EP-11', async () => {
    await led.open(`${EL}/accounts/a1`);
    await led.ready('account');
    await led.see('[data-edit-account]').click();
    await led.ready('wizard');
  });
  await led.can('EP-12', async () => {
    await led.open(`${EL}/accounts/a1`, { persona: 'view' });
    await led.ready('account');
    await expect(led.see('[data-elec-tiles]')).toContainText('110.46');
    for (const sel of ['[data-tab="bills"]', '[data-create-bill]', '[data-card="price"]', '[data-tile="amount"]']) await expect(page.locator(sel)).toHaveCount(0);
    expect(await allWords(account)).not.toMatch(/₪|0\.5430/);
  });
});

test('electricity: the wizard of an account', async ({ page, led }) => {
  const wizard = page.locator('[data-elec="wizard"]').first();
  const at = async (step: number) => {
    await led.open(`${EL}/accounts/new`);
    await led.ready('wizard');
    await wizardTo(page, step);
  };
  await led.can('EW-01', async () => {
    await at(6); // wizardTo claims each step on its way
    await expect(wizard).toHaveAttribute('data-step', '6');
    await led.see('[data-prev]').click();
    await expect(wizard).toHaveAttribute('data-step', '5');
  });
  await led.can('EW-02', async () => {
    await at(1);
    const items = led.all('[data-elec="wizard"] [data-picker-item]:not([data-sensor])');
    await expect(items).toHaveCount(12);
    await led.see('[data-picker-search]').fill('לוח סטודיו');
    await expect(items).toHaveCount(1);
    await items.first().click();
    await expect(led.see('[data-chosen]')).toContainText('נבחרו 1 מונה');
  });
  await led.can('EW-03', async () => {
    await at(2);
    for (const id of ['sum', 'mainsub', 'pct', 'custom']) await expect(page.locator(`[data-preset-btn="${id}"], [data-preset="${id}"]`).first()).toBeAttached();
    await led.see('[data-preset-btn="custom"]').click();
    for (let i = 0; i < 4; i++) await led.see('[data-backspace]').click();
    await led.see('[data-add-meter]').click();
    await led.see('[data-meter-option="m2"]').click();
    await led.see('[data-op="+"]').click();
    await led.see('[data-number-btn]').click();
    await led.see('[data-number-input]').fill('30');
    await led.see('[data-number-ok]').click();
    await led.see('[data-op="*"]').click();
    await led.see('[data-add-meter]').click();
    await led.see('[data-meter-option="m3"]').click();
    await expect(led.see('[data-sentence]')).toHaveText('לוח סטודיו + 30% × תאורת לובי');
    await expect(led.see('[data-formula-result]')).toHaveText('776.20');
    await led.see('[data-mode="text"]').click();
    await expect(led.see('[data-text]')).toBeVisible();
  });
  await led.can('EW-04', async () => {
    await at(3);
    await led.see('[data-tariff-row="t1"]').click();
    await expect(led.see('[data-price-card]')).toContainText('0.5430');
    await led.see('[data-new-tariff]').click();
    await expect(led.see('[data-tariff-dialog] input')).toBeVisible();
  });
  await led.can('EW-05', async () => {
    await at(4);
    for (const sel of ['[data-months="1"]', '[data-months="2"]', '[data-anchor-day]', '[data-first-start]']) await expect(led.see(sel), sel).toBeVisible();
    await expect(led.all('[data-periods] tbody tr')).toHaveCount(3);
    await led.see('[data-months="2"]').click();
    await expect(led.see('[data-anchor-month]')).toBeVisible();
  });
  await led.can('EW-06', async () => {
    await at(5);
    await expect(led.see('#c-name')).toBeVisible();
    await led.see('[data-cust-mode="existing"]').click();
    await led.see('[data-cust-search]').fill('גל');
    await expect(led.all('[data-cust-row]')).toHaveCount(1);
    await led.see('[data-cust-row="c2"]').click();
  });
  await led.can('EW-07', async () => {
    await at(6);
    await expect(led.see('[data-summary]')).toContainText('חשבון בדיקה');
    await expect(led.see('[data-payment]')).toContainText('ימים');
    for (const opt of ['draft', 'issue', 'off']) await expect(page.locator(`[data-opt="${opt}"]`).first()).toBeAttached();
    await led.see('[data-save]').click();
    await led.ready('account');
    await expect(led.see('[data-account-name]')).toHaveText('חשבון בדיקה');
  });
  await led.can('EW-08', async () => {
    await led.open(`${EL}/accounts/a1/edit`);
    await led.ready('wizard');
    if (led.phone) await led.see('[data-next]').click();
    else await led.see('[data-step-btn="2"]').click();
    await expect(led.see('[data-sentence]')).toHaveText('לוח סטודיו + 30% × תאורת לובי');
  });
});

// ---------------------------------------------------------------------------------------------------------------- bills

test('electricity: the list of the bills', async ({ page, led }) => {
  const rows = () => led.all('[data-bill-row]');
  await led.can('EB-01', async () => {
    await led.open(`${EL}/bills`);
    await led.ready('bills');
    const sent = led.see('[data-bill-row="b102"]');
    await expect(sent).toBeVisible();
    const onPage = await rows().count(); // a page holds what the window has room for, and the pager has the rest
    if (onPage < 12) {
      await led.see('[data-bill-pager] [data-pager-next]').click();
      await expect(rows()).toHaveCount(12 - onPage);
      await led.see('[data-bill-pager] [data-pager-prev]').click();
    }
    await expect(rows()).toHaveCount(onPage);
    await expect(sent).toContainText(/2026-\d\d-\d{4}/);
    await expect(sent).toContainText(/\d\d\.\d\d\.2026/);
    await expect(sent).toContainText('נשלח');
    await expect(sent).toContainText(MONEY);
  });
  await led.can('EB-02', async () => {
    await expect(led.see('[data-filter=""]')).toContainText('12');
    for (const [state, word] of [['draft', 'טיוטה'], ['issued', 'הונפק'], ['sent', 'נשלח'], ['paid', 'שולם'], ['void', 'בוטל']] as const) await expect(led.see(`[data-filter="${state}"]`)).toContainText(word);
    await led.see('[data-filter="void"]').click();
    await expect(rows()).toHaveCount(1);
    await led.see('[data-filter=""]').click();
  });
  await led.can('EB-03', async () => {
    await led.see('[data-month]').selectOption('2026-07');
    await expect(rows()).toHaveCount(2);
    await led.see('[data-month]').selectOption('');
  });
  await led.can('EB-04', async () => {
    await led.see('[data-search]').fill('09-0002/2');
    await expect(rows()).toHaveCount(1);
    await led.see('[data-search]').fill('אין כזה');
    await expect(led.see('[data-elec-state="empty"]')).toBeVisible();
    await led.see('[data-search]').fill('גל-טק');
    await expect(rows().first()).toBeVisible();
  });
  await led.can('EB-05', async () => {
    await rows().first().click();
    await led.ready('bill');
    await expect(page).toHaveURL(/#\/infra\/electricity\/bills\/b\d+/);
  });
});

test('electricity: one bill', async ({ page, led }) => {
  const bill = page.locator('[data-elec="bill"]').first();
  const open = async (id: string, ctl: Ctl = {}) => {
    await led.open(`${EL}/bills/${id}`, ctl);
    await led.ready('bill');
  };
  const act = (name: string) => led.see(`[data-act="${name}"]`);
  const box = (name: string) => page.locator(`[data-dialog="${name}"]`);
  await led.can('ED-01', async () => {
    await open('b102');
    const paper = led.see('[data-elec-paper]');
    for (const text of [/2026-\d\d-\d{4}/, 'לכבוד', /מתאריך \d\d\.\d\d\.2026 עד תאריך \d\d\.\d\d\.2026/, MONEY]) await expect(paper).toContainText(text);
    await expect(paper.locator('[data-meter]').first()).toContainText(/\d[\d,]*\.\d\d/);
  });
  await led.can('ED-03', async () => {
    await open('b101');
    await expect(bill).toHaveAttribute('data-bill-state', 'draft');
    await act('recalculate').click();
    await expect(led.see('[data-bill-log]')).toContainText('חושב מחדש');
  });
  await led.can('ED-02', async () => {
    await act('issue').click();
    await box('issue').locator('[data-confirm]').click();
    await expect(bill).toHaveAttribute('data-bill-state', 'issued');
    await expect(led.see('[data-bill-number]')).toHaveText(/2026-09-\d{4}/);
  });
  await led.can('ED-04', async () => {
    await open('b101');
    await act('delete').click();
    await box('delete').locator('[data-confirm]').click();
    await led.ready('bills');
    await expect(led.see('[data-filter="draft"]')).toContainText('0');
  });
  await led.can('ED-05', async () => {
    await open('b101', { opening: true });
    await led.see('[data-card="opening"] [data-opening-enter]').click();
    await led.see('[data-opening-value]').fill('1234.5');
    await expect(box('opening').locator('[data-confirm]')).not.toHaveAttribute('disabled', '');
    await open('b101', { opening: true, persona: 'bills_only' });
    await expect(page.locator('[data-card="opening"]')).toHaveCount(0);
  });
  await led.can('ED-06', async () => {
    await open('b104');
    await act('sent').click();
    await box('sent').locator('[data-how="hand"]').click();
    await box('sent').locator('[data-date]').fill('2026-10-03');
    await box('sent').locator('[data-confirm]').click();
    await expect(bill).toHaveAttribute('data-bill-state', 'sent');
    await expect(bill).toContainText('מסירה ידנית');
  });
  await led.can('ED-07', async () => {
    await act('paid').click();
    await expect(box('paid').locator('[data-date]')).toBeVisible();
    await box('paid').locator('[data-reference]').fill('A-1234');
    await box('paid').locator('[data-confirm]').click();
    await expect(bill).toHaveAttribute('data-bill-state', 'paid');
    await expect(bill).toContainText('A-1234');
  });
  await led.can('ED-08', async () => {
    await open('b103');
    await act('correct').click();
    await box('correct').locator('[data-confirm]').click();
    await expect(bill).toHaveAttribute('data-bill-state', 'draft');
    await expect(bill).toContainText('מחליף את');
  });
  await led.can('ED-09', async () => {
    await open('b104');
    await act('void').click();
    await expect(box('void').locator('[data-confirm]')).toHaveAttribute('disabled', '');
    await box('void').locator('[data-reason]').fill('נשלח ללקוח הלא נכון');
    await box('void').locator('[data-confirm]').click();
    await expect(bill).toHaveAttribute('data-bill-state', 'void');
    await expect(bill).toContainText('נשלח ללקוח הלא נכון');
  });
  await led.can('ED-10', async () => {
    await open('b104', { pdf_failed: true });
    await expect(act('pdf')).toBeVisible();
    await expect(led.see('[data-pdf-error]')).toContainText('נכשלה');
    const file = page.waitForEvent('download');
    await led.see('[data-pdf-retry]').click();
    expect((await file).suggestedFilename()).toMatch(/\.pdf$/);
  });
  await led.can('ED-11', async () => {
    await open('b102');
    await expect(led.see('[data-bill-log]')).toContainText('הונפק');
    await led.see('[data-bill-details] a[href*="/accounts/"]').click();
    await led.ready('account');
  });
  await led.can('ED-12', async () => {
    await open('b101', { tou: true });
    await expect(led.all('[data-card="tou"] [data-band]')).toHaveCount(2);
    await led.see('[data-card="tou"] [data-tou-daily]').click();
    await expect(page.locator('[data-tou-daily-table] [data-day]')).toHaveCount(30);
  });
});

// ---------------------------------------------------------------------------------------------------------------- customers

test('electricity: the customers', async ({ page, led }) => {
  const field = (name: string) => led.see(`[data-customer-card] [name="${name}"], [data-customer-card] #f-${name}`);
  const card = page.locator('[data-customer-card]').first();
  await led.can('EK-01', async () => {
    await led.open(`${EL}/customers`);
    await led.ready('customers');
    await expect(led.all('[data-customer-row]')).toHaveCount(4);
    for (const text of ['גל-טק פתרונות בע״מ', '0002', '050-0000002', 'office@example.co.il', 'קבוצות מונים']) await expect(led.see('[data-customer-row="c2"]')).toContainText(text);
  });
  await led.can('EK-02', async () => {
    await led.see('[data-search]').fill('גל');
    await expect(led.all('[data-customer-row]')).toHaveCount(1);
    await led.see('[data-search]').fill('אין כזה');
    await expect(led.see('[data-elec-state="empty"]')).toBeVisible();
  });
  await led.can('EK-04', async () => {
    await led.open(`${EL}/customers`);
    await led.ready('customers');
    await led.see('[data-customer-row="c2"] a').click();
    await led.reach('EK-04', field('name'));
    await expect(field('name')).toHaveValue('גל-טק פתרונות בע״מ');
    for (const f of ['customer_number', 'tax_id', 'address', 'phone', 'email', 'notes']) await expect(field(f), f).toBeVisible();
  });
  await led.can('EK-06', async () => {
    await expect(card.locator('[data-customer-accounts] a')).toHaveCount(2);
    await expect(card.locator('[data-bill-row]').first()).toBeVisible();
    await card.locator('[data-customer-accounts] a').first().click();
    await led.ready('account');
  });
  await led.can('EK-05', async () => {
    await led.open(`${EL}/customers/c2`);
    await led.reach('EK-05', field('phone'));
    await field('name').fill('');
    await field('email').fill('x@y');
    await led.see('[data-customer-card] [data-save]').click();
    await expect(led.see('[data-field-error="name"]')).toBeVisible();
    await expect(led.see('[data-field-error="email"]')).toBeVisible();
    await field('name').fill('גל-טק פתרונות בע״מ');
    await field('email').fill('office@example.co.il');
    await field('phone').fill('050-1111111');
    await led.see('[data-customer-card] [data-save]').click();
    await expect(led.all('[data-field-error]')).toHaveCount(0);
    await expect(page.locator('[data-customer-row="c2"]').first()).toContainText('050-1111111');
  });
  await led.can('EK-03', async () => {
    await led.open(`${EL}/customers`);
    await led.ready('customers');
    await led.see('[data-new-customer]').click();
    await led.reach('EK-03', field('name'));
    await expect(field('customer_number')).toHaveValue('0005'); // the next number is offered
    await field('name').fill('לקוח חדש');
    await led.see('[data-customer-card] [data-save]').click();
    await expect(page.locator('[data-customer-row]')).toHaveCount(5);
  });
  await led.can('EK-07', async () => {
    await expect(led.see('[data-customer-card] [data-delete]')).toBeVisible();
    await led.see('[data-customer-card] [data-delete]').click();
    await page.locator('[data-dialog="delete-customer"] [data-confirm]').click();
    await expect(page.locator('[data-customer-row]')).toHaveCount(4);
  });
  await led.can('EK-08', async () => {
    await led.open(`${EL}/customers/c2`, { persona: 'bills_only' });
    await led.reach('EK-08', field('name'));
    await expect(field('name')).not.toBeEditable();
    for (const sel of ['[data-new-customer]', '[data-customer-card] [data-save]', '[data-customer-card] [data-delete]']) await expect(page.locator(sel)).toHaveCount(0);
  });
});

// The customers of the demo building again, on a server where the customer card is switched on: c2 is matched to a unit, the others are not yet.
const ON = 'the customer card is on';
function cardOn(page: Page, led: Ledger) {
  const own: Record<string, string> = { c2: 'k2' };
  const field = (name: string) => led.see(`[data-customer-card] [name="${name}"], [data-customer-card] #f-${name}`);
  return {
    own,
    field,
    form: page.locator('[data-customer-card]'),
    rows: page.locator('[data-customer-row]'),
    start: async (route: string, perms = PERMS.bills) => {
      await page.unrouteAll({ behavior: 'ignoreErrors' });
      await installCustomersOn(page, perms, own);
      await led.go(route);
      await led.ready('customers');
    },
    edit: async () => {
      await led.see('customer-card-view [data-edit]').click();
      await expect(field('name')).toBeVisible();
    },
  };
}
if (CARD) {
  test('electricity: the customers, with the customer card on: the list and the card', async ({ page, led }) => {
    const { field, form, start, edit } = cardOn(page, led);
    await led.still('EK-01', ON, async () => {
      await start(`${EL}/customers`);
      await expect(led.all('[data-customer-row]')).toHaveCount(4);
      for (const text of ['גל-טק פתרונות בע״מ', '0002', '050-0000002', 'office@example.co.il', 'קבוצות מונים']) await expect(led.see('[data-customer-row="c2"]')).toContainText(text, { timeout: 3000 });
    });
    await led.still('EK-02', ON, async () => {
      await led.see('[data-search]').fill('גל');
      await expect(led.all('[data-customer-row]')).toHaveCount(1);
      await led.see('[data-search]').fill('0003');
      await expect(led.all('[data-customer-row]')).toHaveCount(1);
      await led.see('[data-search]').fill('אין כזה');
      await expect(led.all('[data-customer-row]')).toHaveCount(0);
      await expect(led.see('customer-list-view .none')).toBeVisible();
    });
    await led.still('EK-04', ON, async () => {
      await start(`${EL}/customers`);
      await led.see('[data-customer-row="c2"] a').click();
      await expect(led.see('customer-card-view [data-customer="k2"]')).toBeVisible();
      await expect(form).toHaveCount(0);
      await edit(); // the form of today, one click from the card
      await expect(field('name')).toHaveValue('גל-טק פתרונות בע״מ');
      for (const f of ['customer_number', 'tax_id', 'address', 'phone', 'email', 'notes']) await expect(field(f), f).toBeVisible();
    });
    await led.still('EK-06', ON, async () => {
      await expect(form.locator('[data-customer-accounts] a')).toHaveCount(2);
      await expect(form.locator('[data-bill-row]').first()).toBeVisible();
      await form.locator('[data-customer-accounts] a').first().click();
      await expect(page).toHaveURL(/#\/infra\/electricity\/accounts\/[\w-]+/);
    });
    await led.still('EK-04', `${ON}, a customer who is not matched yet`, async () => {
      await start(`${EL}/customers`);
      await led.see('[data-customer-row="c3"] a').click();
      await expect(field('name')).toHaveValue('מאפיית השקד');
      await expect(page.locator('customer-card-view')).toHaveCount(0);
    });
  });

  test('electricity: the customers, with the customer card on: change, make, remove', async ({ page, led }) => {
    const { own, field, form, rows, start, edit } = cardOn(page, led);
    await led.still('EK-05', ON, async () => {
      await start(`${EL}/customers/c2`);
      await edit();
      await field('name').fill('');
      await field('email').fill('x@y');
      await led.see('[data-customer-card] [data-save]').click();
      await expect(led.see('[data-field-error="name"]')).toBeVisible();
      await expect(led.see('[data-field-error="email"]')).toBeVisible();
      await field('name').fill('גל-טק פתרונות ובניו');
      await field('email').fill('office@example.co.il');
      await led.see('[data-customer-card] [data-save]').click();
      await expect(led.all('[data-field-error]')).toHaveCount(0);
      await expect(led.see('customer-card-view [data-customer="k2"]'), 'the card says what was just saved').toContainText('גל-טק פתרונות ובניו');
    });
    await led.still('EK-03', ON, async () => {
      await start(`${EL}/customers`);
      await led.see('[data-new-customer]').click();
      const made = page.locator('[data-new-customer-form]'); // the form of the two doors, in the place of the form of today
      const part = (name: string) => made.locator(`[data-f="${name}"]`);
      for (const f of ['name', 'phone', 'tax_id', 'email']) await expect(part(f), f).toBeVisible();
      await made.locator('[data-more]').click();
      await expect(part('customer_number'), 'the next number is offered').toHaveValue('0005');
      for (const f of ['address', 'notes']) await expect(part(f), f).toBeVisible();
      await part('name').fill('לקוח חדש');
      while (await made.locator('[data-next]').isVisible()) await made.locator('[data-next]').click(); // a phone asks in steps
      await made.locator('[data-save]').click();
      await expect(rows).toHaveCount(5);
    });
    await led.still('EK-07', ON, async () => {
      await led.see('[data-customer-card] [data-delete]').click();
      await page.locator('[data-dialog="delete-customer"] [data-confirm]').click();
      await expect(rows).toHaveCount(4);
      await expect(form).toHaveCount(0);
    });
    await led.still('EK-07', `${ON}, from the card`, async () => {
      const id = await anotherCustomer('לקוח בלי חשבון');
      own[id] = 'k9';
      await start(`${EL}/customers/${id}`);
      await edit();
      await led.see('[data-customer-card] [data-delete]').click();
      await page.locator('[data-dialog="delete-customer"] [data-confirm]').click();
      await expect(rows, 'back on the list').toHaveCount(4);
      await expect(form).toHaveCount(0);
    });
  });

  test('electricity: the customers, with the customer card on: rights, and the page of a meter', async ({ page, led }) => {
    const { field, start, edit } = cardOn(page, led);
    await led.still('EK-08', ON, async () => {
      await start(`${EL}/customers/c2`, ['energy.view', 'energy.bills']);
      await edit();
      await expect(field('name')).not.toBeEditable();
      for (const sel of ['[data-customer-card] [data-save]', '[data-customer-card] [data-delete]']) await expect(page.locator(sel)).toHaveCount(0);
      await start(`${EL}/customers`, ['energy.view', 'energy.bills']);
      for (const sel of ['[data-new-customer]', '[data-open-match]']) await expect(page.locator(sel)).toHaveCount(0);
    });
    await led.still('EN-04', `${ON}: from the card to the page of a meter, and back`, async () => {
      await start(`${EL}/customers/c2`);
      await expect(led.see('customer-card-view [data-customer="k2"]')).toBeVisible();
      // a wide card shows the power use at once, a phone behind a row and a tablet behind the second tab; they come with the second answer
      const meter = led.see('customer-meter-use a[data-meter]');
      if (test.info().project.name === 'tablet') await page.locator('customer-card-view').getByRole('tab', { name: 'חשבונות וצריכה' }).click();
      await expect(led.see('customer-meter-use a[data-meter], customer-card-view [data-open="use"]')).toBeVisible();
      if (!(await meter.isVisible())) await led.see('customer-card-view [data-open="use"]').click();
      await meter.click();
      await expect(page).toHaveURL(/electricity\/control\?meter=m5&from=customer%3Ac2/);
    });
  });
}

// ---------------------------------------------------------------------------------------------------------------- settings

test('electricity: the settings', async ({ page, led }) => {
  const tariff = page.locator('[data-dialog="tariff"]');
  await led.can('ES-01', async () => {
    await led.open('/system/infra/prices');
    await led.ready('settings-prices');
    await expect(led.all('[data-tariff-row]')).toHaveCount(2);
    await expect(led.see('[data-new-tariff]')).toBeVisible();
    await led.see('[data-tariff-row="t1"]').click();
    await expect(tariff.locator('[data-tariff-versions] .ver')).toHaveCount(3);
    await tariff.locator('[data-tariff-price]').fill('0.5500');
    await tariff.locator('[data-tariff-from]').fill('2026-10-01');
    await tariff.locator('[data-save]').click();
    await expect(led.see('[data-tariff-row="t1"]')).toContainText('0.5500');
  });
  await led.can('ES-02', async () => {
    await led.see('[data-new-tariff]').click();
    await tariff.locator('[data-tariff-kind="tou"]').click();
    await expect(tariff.locator('elec-tou-editor [data-tou-price]')).toHaveCount(6);
  });
  await led.can('ES-03', async () => {
    await led.open('/system/infra/prices');
    await led.ready('settings-prices');
    await expect(led.see('[data-vat-rate]')).toContainText('18%');
    await expect(led.see('[data-card="vat"]')).toContainText('17%');
    await led.see('[data-new-vat]').click();
    await led.see('[data-vat-input]').fill('17.5');
    await led.see('[data-vat-from]').fill('2027-01-01');
    await page.locator('[data-dialog="vat"] [data-save]').click();
    await expect(led.see('[data-vat-scheduled]')).toContainText('17.5%');
  });
  await led.can('ES-04', async () => {
    await press(page.locator('[data-default-mode="inc_vat"]').first());
    await expect(page.locator('[data-default-mode="inc_vat"]').first()).toBeChecked();
  });
  await led.can('ES-05', async () => {
    await led.open('/system/infra/calendar');
    await led.ready('settings-calendar');
    const day = led.see('[data-day="2026-04-22"]');
    await led.see('[data-kind-select="2026-04-22"]').selectOption('regular');
    await expect(day).toHaveAttribute('data-kind', 'regular');
    await led.see('[data-restore="2026-04-22"]').click();
    await expect(day).toHaveAttribute('data-kind', 'holiday');
    await led.see('[data-add-date]').fill('2026-11-10');
    await led.see('[data-add-name]').fill('יום מנוחה מקומי');
    await led.see('[data-add-day]').click();
    await expect(led.see('[data-day="2026-11-10"]')).toContainText('יום מנוחה מקומי');
    await led.see('[data-year-next]').click();
    await expect(led.see('[data-year]')).toHaveText('2027');
  });
  await led.can('ES-06', async () => {
    await led.open('/system/infra/business');
    await led.ready('settings-business');
    await led.see('#b-name').fill('עסק חדש בע״מ');
    await expect(page.locator('[data-preview]').first()).toContainText('עסק חדש בע״מ');
    for (const sel of ['[data-logo]', '[data-accent]', '[data-numbering]', '[data-terms="net_days"]', '[data-terms="day_of_month"]']) await expect(page.locator(sel).first(), sel).toBeAttached();
    await led.see('[data-save]').click();
    await expect(led.see('[data-elec="settings-business"] .alert.ok')).toContainText('נשמרו');
  });
  await led.can('ES-07', async () => {
    await led.open('/system/infra/retention');
    await led.ready('retention');
    for (const key of ['raw_retention_days', 'interval_retention_months', 'bill_retention_years', 'draft_retention_days']) await expect(led.see(`[data-retention-input="${key}"]`)).toBeVisible();
    await expect(led.see('[data-retention="raw_retention_days"] [data-usage]')).toHaveText('212 MB');
    await led.see('[data-retention-input="raw_retention_days"]').fill('120');
    await expect(led.see('[data-retention="raw_retention_days"] [data-estimate]')).toBeVisible();
    await led.see('[data-retention-save]').click();
    await expect(led.see('[data-saved]')).toBeVisible();
  });
});

// ---------------------------------------------------------------------------------------------------------------- water

const waterLabel = (id: string): string => INFRA_WATER_PAGES.find((p) => p.id === id)?.label ?? `no page ${id}`;

test('water: the frame, the meters and the card of a meter', async ({ page, led }) => {
  const { phone } = led;
  const row = page.locator('[data-infra-page="water"] [data-infra-pages]').first();
  await led.can('WN-01', async () => {
    await led.water(`${WT}/meters`);
    await led.ready('meters', 'ready', 'water');
    const pages = ['meters', 'usage', 'alerts', 'accounts', 'bills', 'customers', 'settings'];
    for (const id of pages) await expect(row).toContainText(waterLabel(id));
    const offered = TAB_SECTIONS.find((s) => s.id === 'infra.water')?.tabs().map((t) => t.id) ?? [];
    expect(pages.filter((id) => !offered.includes(id)), 'pages missing from the tab settings').toEqual([]);
  });
  await led.can('WN-03', async () => {
    const tab = row.locator('a, button, [role="tab"]').filter({ hasText: waterLabel('alerts') }).first();
    await expect(tab).toContainText(/\d/);
  });
  await led.can('WM-01', async () => {
    for (const [tile, text] of [['today', /\d/], ['month', /\d/], ['reporting', '4'], ['leaks', '1']] as const) await expect(page.locator(`[data-t="${tile}"]`).first(), tile).toHaveText(text);
  });
  await led.can('WM-02', async () => {
    await expect(led.meters()).toHaveCount(6);
    await expect(led.meterRow('w2')).toContainText('מסעדה - מים קרים');
    await expect(led.meterRow('w2')).toContainText(/\d[\d,]*\.\d/);
    if (phone) return;
    await led.see('[data-view="cards"]').click();
    await expect(led.all('[data-meters-cards] [data-meter]')).toHaveCount(6);
    await led.see('[data-view="table"]').click();
  });
  await led.can('WM-03', async () => {
    await led.see('[data-meters-search]').fill('משרדים');
    await expect(led.meters()).toHaveCount(2);
    await led.see('[data-meters-search]').fill('');
    if (await led.see('[data-area-tree]').isVisible()) await led.see('[data-area-tree] [data-place-pick="a-lobby"]').click();
    else await led.see('[data-area-select]').selectOption('a-lobby');
    await expect(led.meters()).toHaveCount(2);
  });
  await led.can('WM-04', async () => {
    const one = { ref: 'sensor.new_water', name: 'מונה חדש', device_name: null, area_id: 'a-lobby', area_name: 'לובי', floor_id: 'f0', floor_name: 'קומת קרקע', unit: 'L', device_class: 'water', state_class: 'total_increasing',
      state: '12', verdict: 'ok', code: 'ok', message: '', already_meter_id: null };
    await led.water(`${WT}/meters`, {}, (p) => p.route('**/api/v1/infra/water/candidates**', (r) => json(r, { items: [one] })));
    await led.ready('meters', 'ready', 'water');
    await led.see('[data-add-meter]').click();
    await expect(led.see('[data-cand-search]')).toBeVisible();
    await led.see('[data-candidates] .li').click();
    await expect(led.see('[data-add-name]')).toBeVisible();
    await expect(led.see('[data-add-kind]')).toBeVisible();
    await expect(page.locator('[data-add-confirm]')).not.toHaveAttribute('disabled', '');
  });
  await led.can('WC-01', async () => {
    await led.water(`${WT}/meters?meter=w2`);
    const card = led.see('[data-meter-card="w2"]');
    await expect(card).toBeVisible({ timeout: 25_000 });
    for (const text of ['מטבח מסעדה', '12,904.1', 'מדווח']) await expect(card).toContainText(text);
    await expect(card.locator('[data-meter-rules]')).toBeAttached();
  });
  await led.can('WC-02', async () => {
    for (const range of ['hours', 'days', 'months']) {
      await led.see(`[data-meter-card="w2"] [data-range="${range}"]`).click();
      await expect(led.see('[data-meter-card="w2"] svg rect')).toBeAttached();
    }
  });
  await led.can('WC-03', async () => {
    const alert = led.see('[data-meter-card="w2"] [data-open-alerts] [data-alert="e1"]');
    await expect(alert.locator('water-snooze')).toBeAttached();
    const sent = page.waitForRequest((r) => r.method() === 'POST' && r.url().includes('/events/e1/ack'));
    await press(alert.locator('[data-ack]'));
    await sent;
  });
  await led.can('WC-04', async () => {
    const reading = { id: 'mr1', read_at: new Date().toISOString(), litres: 12_904_000, typed_value: '12904', typed_unit: 'm3', effect: 'record', effect_reason: 'manual', note: null, created_at: new Date().toISOString(), voided_at: null };
    await led.water(`${WT}/meters?meter=w2`, {}, (p) => p.route('**/api/v1/infra/water/meters/w2/manual-readings', (r) => json(r, { meter_id: 'w2', items: [reading] })));
    const card = led.see('[data-meter-card="w2"]');
    await expect(card.locator('[data-epochs] .li')).toHaveCount(1, { timeout: 25_000 });
    await expect(card.locator('[data-readings] .li')).toHaveCount(1);
    await expect(card.locator('[data-undo-reading]')).toHaveCount(1);
    await press(card.locator('[data-reading]').first());
    await expect(led.see('[data-meter-reading-dialog] input')).toBeVisible();
  });
  await led.can('WC-05', async () => {
    for (const what of ['rename', 'replace', 'remove']) {
      await led.water(`${WT}/meters?meter=w3`);
      const card = led.see('[data-meter-card="w3"]');
      await expect(card.locator('[data-meter-pause]')).toBeAttached({ timeout: 25_000 });
      await press(card.locator(`[data-meter-${what}]`));
      await expect(led.see(`[data-meter-${what}-dialog] [data-dialog-save]`)).toBeVisible();
    }
  });
  await led.can('WC-06', async () => {
    await led.water(`${WT}/meters?meter=w2`, { rights: { can_manage: false } });
    await expect(led.see('[data-meter-card="w2"]')).toBeVisible({ timeout: 25_000 });
    for (const sel of ['[data-meter-rename]', '[data-meter-replace]', '[data-meter-pause]', '[data-meter-remove]', '[data-meter-card] [data-reading]', '[data-undo-reading]']) await expect(page.locator(sel)).toHaveCount(0);
  });
  await led.can('WM-05', async () => {
    await led.water(`${WT}/meters?add=1`, { rights: { can_manage: false } });
    await led.ready('meters', 'ready', 'water');
    await expect(page.locator('[data-add-meter]')).toHaveCount(0);
    await expect(led.all('[data-cand-search]')).toHaveCount(0);
  });
  await led.can('WN-02', async () => {
    await led.water(`${WT}/meters`, { rights: { can_manage: false, can_configure: false, can_bills: false } });
    await led.ready('meters', 'ready', 'water');
    await expect(row).toContainText(waterLabel('usage'));
    for (const id of ['bills', 'customers', 'settings']) await expect(row).not.toContainText(waterLabel(id));
  });
});

test('water: consumption and alerts', async ({ page, led }) => {
  const file = async () => {
    const saved = page.waitForEvent('download', { timeout: 15_000 });
    await led.see('[data-csv]').click();
    expect((await saved).suggestedFilename()).toMatch(/\.csv$/);
  };
  await led.can('WU-01', async () => {
    await led.water(`${WT}/usage`);
    await led.ready('usage', 'ready', 'water');
    for (const range of ['today', '7d', 'prev', '30d']) {
      await led.see(`[data-range="${range}"]`).click();
      await led.ready('usage', 'ready', 'water');
      for (const t of ['total', 'vs', 'avg', 'night']) await expect(page.locator(`[data-t="${t}"]`).first(), `${range} ${t}`).toHaveText(/\S/);
    }
  });
  await led.can('WU-02', async () => {
    await expect(page.locator('[data-usage-chart] rect').first()).toBeAttached();
    await expect(led.all('[data-usage-table] tbody [data-meter], [data-usage-rows] .li')).toHaveCount(6);
  });
  await led.can('WU-03', async () => {
    await page.route('**/api/v1/infra/water/consumption.csv*', (route) =>
      route.fulfill({ status: 200, contentType: 'text/csv; charset=utf-8', headers: { 'Content-Disposition': 'attachment; filename="water-consumption.csv"' }, body: 'meter,m3\r\n' }));
    await file();
  });
  await led.can('WL-01', async () => {
    await led.water(`${WT}/alerts`);
    await led.ready('alerts', 'ready', 'water');
    const rows = led.all('[data-alerts-table] tbody [data-alert], [data-alerts-rows] .li');
    await expect(rows).toHaveCount(2);
    for (const t of ['open', 'closed', 'snz', 'rule']) await expect(page.locator(`[data-t-${t}]`).first(), t).toHaveText(/\S/);
    await led.see('[data-f="all"]').click();
    await expect(rows).toHaveCount(4);
    await led.see('[data-f="open"]').click();
  });
  await led.can('WL-02', async () => {
    const sent = page.waitForRequest((r) => r.method() === 'POST' && r.url().includes('/events/e1/ack'));
    await led.see('[data-alerts-table] [data-ack], [data-alerts-rows] [data-ack]').click();
    await sent;
  });
  await led.can('WL-04', file);
  await led.can('WL-03', async () => {
    await led.water(`${WT}/alerts`);
    await led.ready('alerts', 'ready', 'water');
    await led.see('[data-alerts-table] tbody [data-alert="e1"], [data-alerts-rows] .li').click();
    await expect(led.see('[data-meter-card="w2"]')).toBeVisible();
  });
});

test('water: accounts, bills, customers and settings', async ({ page, led }) => {
  await led.can('WA-01', async () => {
    await led.water(`${WT}/accounts`);
    await led.ready('accounts', 'ready', 'water');
    await expect(led.all('[data-account-row]')).toHaveCount(4);
    await led.see('[data-acc-search]').fill('פחת');
    await expect(led.all('[data-account-row]')).toHaveCount(1);
  });
  await led.can('WA-02', async () => {
    await led.water(`${WT}/accounts/ac1`);
    await led.ready('account', 'ready', 'water');
    await expect(led.see('[data-acc-meters]')).toContainText('מסעדה - מים קרים');
    await led.go(`${WT}/accounts/ac1/history`);
    await expect(led.see('[data-acc-history]')).toBeVisible({ timeout: 25_000 });
    await led.go(`${WT}/accounts/ac1/bills`);
    await expect(led.all('[data-bill-row]').first()).toBeVisible({ timeout: 25_000 });
    for (const part of ['מצב', 'היסטוריה', 'חשבונות']) await expect(led.see('[data-acc-tabs], [data-tab-row="infra.water.account"]')).toContainText(part);
  });
  await led.can('WA-03', async () => {
    await led.water(`${WT}/accounts/ac1`);
    await led.ready('account', 'ready', 'water');
    const sent = page.waitForRequest((r) => r.method() === 'POST' && r.url().includes('/infra/water/'));
    await led.see('[data-create-bill]').click();
    await sent;
  });
  await led.can('WA-04', async () => {
    await led.water(`${WT}/accounts`);
    await led.ready('accounts', 'ready', 'water');
    await led.see('[data-new-account]').click();
    await expect(led.see('[data-account-form] [data-formula-terms]')).toBeAttached();
    const terms = page.locator('[data-account-form] [data-term]');
    const before = await terms.count();
    await led.see('[data-add-plus]').click();
    await led.see('[data-add-minus]').click();
    await expect(terms).toHaveCount(before + 2);
    await expect(led.see('[data-loss-preset]')).toBeVisible();
    await led.water(`${WT}/accounts/ac4/edit`);
    await expect(led.see('[data-account-form]:not([data-form-loading]) [data-save], [data-account-form] [data-delete]')).toBeVisible({ timeout: 25_000 });
  });
  await led.can('WB-01', async () => {
    await led.water(`${WT}/bills`);
    await led.ready('bills', 'ready', 'water');
    await expect(led.all('[data-bill-row]')).toHaveCount(5);
    for (const t of ['draft', 'open', 'paid', 'late']) await expect(page.locator(`[data-bt="${t}"]`).first(), t).toHaveText(/\d/);
    await led.see('[data-filter="paid"]').click();
    await expect(led.all('[data-bill-row]')).toHaveCount(1);
    await led.see('[data-filter=""]').click();
    await led.see('[data-bill-search]').fill('0031');
    await expect(led.all('[data-bill-row]')).toHaveCount(1);
    await led.see('[data-bill-search]').fill('');
  });
  await led.can('WB-02', async () => {
    const saved = page.waitForEvent('download', { timeout: 15_000 });
    await led.see('[data-csv]').click();
    expect((await saved).suggestedFilename()).toMatch(/\.csv$/);
  });
  await led.can('WB-03', async () => {
    await led.water(`${WT}/bills/b1`);
    await led.ready('bill', 'ready', 'water');
    await expect(led.see('[data-bill-paper] [data-total]')).toHaveText(/\d/);
    for (const a of ['sent', 'paid', 'correct', 'void']) await expect(led.see(`[data-act="${a}"]`), a).toBeVisible();
    await expect(led.see('[data-bill-log]')).toBeVisible();
    await led.water(`${WT}/bills/b4`);
    await led.ready('bill', 'ready', 'water');
    for (const a of ['recalculate', 'issue', 'delete']) await expect(led.see(`[data-act="${a}"]`), a).toBeVisible();
  });
  await led.can('WK-01', async () => {
    await led.water(`${WT}/customers`);
    await led.ready('customers', 'ready', 'water');
    await expect(led.all('[data-customer-row]')).toHaveCount(3);
    await led.see('[data-cust-search]').fill('אורן');
    await expect(led.all('[data-customer-row]')).toHaveCount(1);
    await led.see('[data-new-customer]').click();
    await expect(led.see('[data-customer-card] input')).toBeVisible();
  });
  await led.can('WK-02', async () => {
    await led.water(`${WT}/customers/c1`);
    await expect(led.see('[data-customer-card] [data-customer-accounts] a')).toBeVisible({ timeout: 25_000 });
    await expect(led.see('[data-customer-card] [data-save]')).toBeVisible();
    await expect(led.see('[data-customer-card] [data-delete]')).toBeVisible();
  });
  await led.can('WS-01', async () => {
    await led.water(`${WT}/settings?set=prices`);
    await expect(led.see('[data-tariff="t1"]')).toContainText('תעריף עסקי 2026', { timeout: 25_000 });
    await expect(led.all('[data-tariff="t1"] [data-version]')).toHaveCount(2);
    await led.see('[data-new-version]').click();
    await expect(led.see('[data-dialog="version"] [data-water-price]')).toBeVisible();
    await expect(led.see('[data-dialog="version"] [data-sewage-price]')).toBeVisible();
  });
  await led.can('WS-02', async () => {
    await led.water(`${WT}/settings?set=alerts`);
    await expect(led.see('[data-card="rules"]')).toBeVisible({ timeout: 25_000 });
    await expect(led.all('[data-card="snooze"] [data-duration]')).toHaveCount(4);
    for (const sel of ['[data-sn-add]', '[data-sn-def]', '[data-sn-max]', '[data-sn-save]']) await expect(page.locator(sel).first(), sel).toBeAttached();
  });
  await led.can('WS-03', async () => {
    await expect(led.see('[data-card="alert-log"] [data-log-keep]')).toHaveValue('730');
    await expect(page.locator('[data-log-keep-save]').first()).toBeAttached();
  });
});

// ---------------------------------------------------------------------------------------------------------------- one place, not two

const figure = (text: string | null): number => Number((text ?? '').replace(/[^\d.-]/g, ''));
const figures = async (cells: Locator): Promise<number[]> => (await cells.allInnerTexts()).map(figure);
const sum = (list: number[]): number => Math.round(list.reduce((a, b) => a + b, 0) * 100) / 100;

test('one number: a meter, an account and a bill say the same on every screen', async ({ page, led }) => {
  // the reading and the state of a meter: its row and its card
  for (const id of ['m1', 'm2', 'm8', 'm10']) {
    await led.open(`${EL}/meters`);
    await led.ready('meters');
    const row = led.meterRow(id);
    const inRow = await row.innerText();
    const word = await row.locator('[data-status]').first().innerText();
    await row.click();
    const card = led.see(`[data-meter-card="${id}"]`);
    await expect(card, id).toBeVisible();
    const reading = await card.locator('dt', { hasText: 'קריאה נוכחית' }).locator('xpath=following-sibling::dd[1]').locator('.num').innerText();
    expect(reading, `${id}: a reading on the card`).toMatch(/\d/);
    expect.soft(inRow, `${id}: the reading of the card`).toContain(reading);
    await expect.soft(page.locator('[data-meter-status]').first(), `${id}: the state of the list`).toHaveText(word);
    for (const fig of await page.locator('[data-fig]').filter({ visible: true }).allInnerTexts()) expect.soft(inRow, `${id}: a figure of the meter page`).toContain(fig);
  }
  // the totals over the list: the sum of its rows; a main meter measures the others again, so it is not in the sum
  if (!led.phone) {
    await led.open(`${EL}/meters`);
    await led.ready('meters');
    // a dash until the answer about the tree came
    for (const total of ['[data-today]', '[data-month]']) await expect(led.all(total).first(), total).toHaveText(/\d/);
    const rows = led.all('[data-meters-table] tbody [data-meter]').filter({ hasNot: page.locator('[data-main]') });
    expect.soft(await figures(led.all('[data-tiles] .tile .num').first()), 'today').toEqual([Math.round(sum(await figures(rows.locator('td[data-label="היום"]'))))]);
    expect.soft(await figures(led.all('[data-month]').first()), 'the month').toEqual([Math.round(sum(await figures(rows.locator('td[data-label="מתחילת החודש"]'))))]);
  }
  // the consumption and the amount of an account: the list and the account
  await led.open(`${EL}/accounts`);
  await led.ready('accounts');
  const accountRow = await led.see('[data-account-row="a1"]').innerText();
  await led.see('[data-account-row="a1"]').click();
  await led.ready('account');
  for (const cell of [led.see('[data-elec-tiles] .tile .num'), led.see('[data-tile="amount"] .num')]) expect.soft(accountRow, 'the account in the list').toContain(await cell.innerText());
  // a bill: the list, the bill, its account and its customer
  await led.open(`${EL}/bills`);
  await led.ready('bills');
  const billRow = led.see('[data-bill-row="b102"]');
  const total = /[\d,]+\.\d\d(?=\s*₪)|(?<=₪\s*)[\d,]+\.\d\d/.exec(await billRow.innerText())?.[0] ?? 'no amount in the row';
  const no = /2026-\d\d-\d{4}[^\s·]*/.exec(await billRow.innerText())?.[0] ?? 'no number in the row';
  await billRow.click();
  await led.ready('bill');
  await expect.soft(led.see('[data-bill-number]')).toHaveText(no);
  await expect.soft(led.see('[data-elec-paper]')).toContainText(total);
  await expect.soft(page.locator('[data-elec="bill"]').first()).toContainText('נשלח');
  const account = await led.see('[data-bill-details] a[href*="/accounts/"]').getAttribute('href');
  await led.go(`${(account ?? '').slice(1)}/bills`);
  await led.ready('account');
  const customer = await page.locator('[data-elec="account"] a[href*="/customers/"]').first().getAttribute('href');
  for (const route of [`${(account ?? '').slice(1)}/bills`, (customer ?? '').slice(1)]) {
    await led.go(route);
    for (const text of [no, total, 'נשלח']) await expect.soft(page.locator('[data-bill-row="b102"]').first(), route).toContainText(text, { timeout: 25_000 });
  }
});

/** Everything a screen says, the shared parts it is made of included (a table, a tab row: each has a tree of its own). */
const allWords = (screen: Locator): Promise<string> =>
  screen.evaluate((root) => {
    const out: string[] = [];
    const walk = (node: Node): void => {
      if (node.nodeType === Node.TEXT_NODE) out.push(node.textContent ?? '');
      else if (!/^(style|script)$/i.test(node.nodeName)) {
        (node as Element).shadowRoot?.childNodes.forEach(walk);
        node.childNodes.forEach(walk);
      }
    };
    walk(root);
    return out.join(' ').replace(/\s+/g, ' ');
  });

test('one word for a state, on every electricity screen', async ({ page, led }) => {
  await led.open(`${EL}/meters`);
  await led.ready('meters');
  const words = async (selector: string, attribute: string): Promise<[string, string][]> =>
    page.locator(selector).filter({ visible: true }).evaluateAll((els, a) => els.map((e) => [e.getAttribute(a) ?? '', (e.textContent ?? '').trim()] as [string, string]), attribute);
  const seen = new Set((await words('[data-status]', 'data-status')).map((w) => w.join(' = ')));
  for (const id of ['m2', 'm8', 'm10']) {
    await led.card(id);
    for (const w of await words('[data-meter-status]', 'data-meter-status')) seen.add(w.join(' = '));
  }
  expect([...seen].sort()).toEqual(['paused = מושהה', 'reporting = מדווח', 'stale = לא מדווח']);
  for (const [route, name] of [['meters', 'meters'], ['accounts', 'accounts'], ['accounts/a3', 'account'], ['bills', 'bills'], ['customers', 'customers']] as const) {
    await led.open(`${EL}/${route}`);
    const screen = await led.ready(name);
    if (route.startsWith('accounts')) await expect.soft(screen.getByText('לא מדווח').first(), route).toBeAttached();
    const text = await allWords(screen);
    expect.soft(text, `${route}: another word for a state, or for an alert`).not.toMatch(/מנותק|לא מתקשר|אין תקשורת|לא מחובר|חריגות/);
  }
});

test('one page of a meter and one card of a customer, from every screen that names them', async ({ page, led }) => {
  const control = INFRA_ELECTRICITY_PAGES.some((p) => p.id === 'control');
  const hrefs = async (part: string) => page.locator(`a[href*="${part}"]`).evaluateAll((els) => [...new Set(els.map((e) => e.getAttribute('href') ?? ''))]);
  for (const [route, wait, from] of [[`${EL}/meters?meter=m2`, '[data-meter-card="m2"]', 'meters'], [`${EL}/accounts/a1`, '[data-elec="account"][data-state="ready"]', 'account:a1'],
    [`${EL}/customers/c2`, '[data-customer-accounts]', 'customer:c2']] as const) {
    await led.open(route);
    await expect(led.see(wait), route).toBeVisible({ timeout: 25_000 });
    const customers = (await hrefs('customers/')).filter((h) => !/\/customers\/new$/.test(h));
    expect.soft(customers.filter((h) => !/^#\/infra\/electricity\/customers\/[\w-]+$/.test(h)), `${route}: a customer opens at one address`).toEqual([]);
    // what the meters say now is read after the page, and its links come with it
    if (control) await expect.poll(async () => (await hrefs('meter=')).length, { timeout: 25_000 }).toBeGreaterThan(0).catch(() => undefined);
    const meters = await hrefs('meter=');
    if (!control) {
      expect.soft(meters.filter((h) => !h.startsWith('#/infra/electricity/meters?')), `${route}: a meter opens at one address`).toEqual([]);
      continue;
    }
    expect.soft(meters.length, `${route}: a way to the page of a meter`).toBeGreaterThan(0);
    expect.soft(meters.filter((h) => !h.startsWith('#/infra/electricity/control?') || new URLSearchParams(h.split('?')[1]).get('from') !== from), `${route}: one address, with the way back`).toEqual([]);
    if (!meters.length) continue;
    await led.see(`a[href*="meter="]`).click();
    await expect(led.see('[data-meter-back]')).toBeVisible();
    await led.see('[data-meter-back]').click();
    await expect.soft(page, `${route}: back where the person came from`).toHaveURL((u) => u.hash.split('?')[0] === `#${route.split('?')[0]}`);
  }
});

test('every row of tabs is a section of the tab settings', async ({ page, led }) => {
  const rows = () =>
    page.evaluate(() => {
      const out: { hook: string; ids: string[] }[] = [];
      const walk = (root: Document | ShadowRoot, inside: boolean): void => {
        for (const el of Array.from(root.querySelectorAll('*'))) {
          const here = inside || /^(infra-electricity|infra-water|system-infra)$/.test(el.localName);
          const row = here && (el.localName === 'sw-tabs' || el.matches('[data-acc-tabs], [data-set-nav]') || (el.getAttribute('role') === 'tablist' && !/^sw-/.test((el.getRootNode() as ShadowRoot).host?.localName ?? '')));
          if (row) {
            const list = (el as unknown as { items?: { id: string }[]; options?: { value: string }[] });
            const ids = list.items?.map((i) => i.id) ?? list.options?.map((o) => o.value) ?? Array.from(el.querySelectorAll('[data-tab]')).map((b) => b.getAttribute('data-tab') ?? '');
            const hook = Array.from(el.attributes).map((a) => a.name).find((n) => n.startsWith('data-') && !/variant|style|skin/.test(n)) ?? (el.querySelector('[data-tab]') ? 'data-tab' : el.localName);
            out.push({ hook, ids });
          }
          if (el.shadowRoot) walk(el.shadowRoot, here);
        }
      };
      walk(document, false);
      return out;
    });
  const sections = TAB_SECTIONS.filter((s) => s.id.startsWith('infra') || s.id.startsWith('system')).map((s) => ({ id: s.id, ids: s.tabs().map((t) => t.id) }));
  const missing: string[] = [];
  const read = async (route: string) => {
    for (const { hook, ids } of await rows()) {
      if (!sections.some((s) => ids.length && ids.every((id) => s.ids.includes(id)))) missing.push(`${route}: ${hook} (${ids.join(', ')})`);
    }
  };
  for (const [route, wait] of [['meters', '[data-elec="meters"][data-state="ready"]'], ...(INFRA_ELECTRICITY_PAGES.some((p) => p.id === 'control') ? [['control', '[data-infra-page="electricity"] .body > *']] : []),
    ['accounts', '[data-elec="accounts"][data-state="ready"]'], ['accounts/a1', '[data-elec="account"][data-state="ready"]'], ['bills', '[data-elec="bills"][data-state="ready"]'], ['customers', '[data-elec="customers"][data-state="ready"]']]) {
    await led.open(`${EL}/${route}`);
    await expect(page.locator(wait).first(), route).toBeAttached({ timeout: 25_000 });
    await read(route);
  }
  await led.open('/system/infra/prices');
  await led.ready('settings-prices');
  await read('settings');
  for (const [route, wait] of [['meters', 'meters'], ['accounts/ac1', 'account'], ['settings', 'settings']] as const) {
    await led.water(`${WT}/${route}`);
    await led.ready(wait, 'ready', 'water');
    await read(`water ${route}`);
  }
  expect(missing, 'rows of tabs that the tab settings do not know').toEqual([]);
});
