import { test, expect, type Locator, type Page } from '@playwright/test';
import { installElectricityMock, PERMS, url as elecUrl } from './electricity-mocks';
import { open, screen } from './electricity-ui';
import { installTicketsMock, url as ticketsUrl } from './tickets-mocks';
import { installS4Mock } from './tickets-s4-mocks';
import { installWaterMock, waterUrl } from './wkwater-mocks';
import { settle } from './helpers/settle';

// LOST-EDITS-2820, three forms: the business of the bills, the place of a meter, a contact of the handlers. Two people have the same form open. The second
// save changes only what that person changed; what both changed shows the two values, and the saved one stays until somebody chooses.
// Needs the Vite DEV server (the electricity harness). Invented data only.

const taken = (root: Locator, field: string, whose: 'mine' | 'now') => root.locator(`[data-conflict="${field}"] [data-take="${whose}"]`);
/** Three sizes: what is said and what is chosen fits its form, and the page has no sideways scroll. */
const SIZES = [[1440, 900], [820, 1180], [390, 844]] as const;
async function fits(page: Page, box: Locator, name: string) {
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await settle(page);
    const over = await box.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const inner = [...(el.shadowRoot ?? el).querySelectorAll('button, p')].filter((x) => x.scrollWidth > x.clientWidth + 1 || x.getBoundingClientRect().left < r.left - 1 || x.getBoundingClientRect().right > r.right + 1).length;
      return { inner, page: document.documentElement.scrollWidth - innerWidth };
    });
    expect(over, `${name} ${width}`).toEqual({ inner: 0, page: 0 });
    if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/lost-edits-${name}-${width}.png` });
  }
  await page.setViewportSize({ width: SIZES[0][0], height: SIZES[0][1] });
}

test.describe('somebody else saved the same form meanwhile', () => {
  test.beforeEach(async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'one project; the sizes are set here');
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  // ---------------------------------------------------------------- the business
  type Saved = { revision: number; business: Record<string, string>; payment_terms: { mode: string; days: number }; auto: { delay_hours: number }; how_to_pay: Record<string, string> };
  type Elec = { elec(): { getSettings(): Promise<Saved>; saveSettings(revision: number, body: object): Promise<Saved> } };
  /** The other person: the same store, the revision that is there now. */
  const saveByOther = (page: Page, body: { business?: object; payment_terms?: object; auto?: object; how_to_pay?: object }) =>
    page.evaluate(async (b) => {
      const back = ((await import('/src/api/electricity-billing.ts' as string)) as Elec).elec();
      const s = await back.getSettings();
      const whole = { ...(b.business ? { business: { ...s.business, ...b.business } } : {}), ...(b.payment_terms ? { payment_terms: { ...s.payment_terms, ...b.payment_terms } } : {}), ...(b.auto ? { auto: b.auto } : {}) };
      await back.saveSettings(s.revision, whole);
    }, body);
  const saved = (page: Page) => page.evaluate(async () => ((await import('/src/api/electricity-billing.ts' as string)) as Elec).elec().getSettings());
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const business = async (page: Page, latency = 0) => {
    await open(page, '/system/infra/business', { ctl: { latency } });
    return screen(page, 'settings-business');
  };
  const pressSave = async (root: Locator) => {
    await root.locator('[data-save]').click();
    await expect(root.locator('[data-save] button')).toBeEnabled();
  };

  test('business: a new logo does not bring back the old phone, terms and delay', async ({ page }) => {
    const root = await business(page);
    await saveByOther(page, { business: { phone: '03-000-0001' }, payment_terms: { mode: 'net_days', days: 45 }, auto: { delay_hours: 20 } });
    await root.locator('#b-address').fill('רחוב חדש 5');
    await root.locator('[data-logo-input]').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: PNG });
    await expect(root.locator('[data-logo] img')).toBeVisible();
    await expect(root.locator('#b-address'), 'what was typed stays').toHaveValue('רחוב חדש 5');
    await pressSave(root);
    const s = await saved(page);
    expect([s.business.address, s.business.phone, s.payment_terms.days, s.auto.delay_hours]).toEqual(['רחוב חדש 5', '03-000-0001', 45, 20]);
    await expect(root.locator('#b-phone')).toHaveValue('03-000-0001');
  });

  test('business: the same when the logo is removed', async ({ page }) => {
    const root = await business(page);
    await root.locator('[data-logo-input]').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: PNG });
    await expect(root.locator('[data-logo] img')).toBeVisible();
    await saveByOther(page, { auto: { delay_hours: 20 }, business: { email: 'new@example.test' } });
    await root.locator('[data-logo-remove]').click();
    await expect(root.locator('[data-logo] img')).toHaveCount(0);
    await root.locator('#b-address').fill('רחוב חדש 5');
    await pressSave(root);
    const s = await saved(page);
    expect([s.business.address, s.business.email, s.auto.delay_hours]).toEqual(['רחוב חדש 5', 'new@example.test', 20]);
  });

  test('business: refused, told what changed, and the second press keeps both', async ({ page }) => {
    const root = await business(page);
    await saveByOther(page, { business: { phone: '03-000-0001' }, auto: { delay_hours: 20 } });
    await root.locator('#b-address').fill('רחוב חדש 5');
    await pressSave(root);
    await expect(root.locator('[data-changed-by-other]')).toContainText('03-000-0001');
    await expect(root.locator('#b-address')).toHaveValue('רחוב חדש 5');
    await pressSave(root);
    const s = await saved(page);
    expect([s.business.address, s.business.phone, s.auto.delay_hours]).toEqual(['רחוב חדש 5', '03-000-0001', 20]);
  });

  for (const whose of ['now', 'mine'] as const) {
    test(`business: both changed the phone, and ${whose === 'mine' ? 'the new one' : 'the saved one'} is chosen`, async ({ page }) => {
      const root = await business(page);
      await saveByOther(page, { business: { phone: '03-000-0001' } });
      await root.locator('#b-phone').fill('03-000-0002');
      await root.locator('#b-address').fill('רחוב חדש 5');
      await root.locator('[data-save]').click();
      await expect(taken(root, 'phone', 'now')).toContainText('03-000-0001');
      await expect(taken(root, 'phone', 'mine')).toContainText('03-000-0002');
      await expect(root.locator('[data-save] button'), 'no second press before a choice').toBeDisabled();
      expect((await saved(page)).business.phone).toBe('03-000-0001');
      if (whose === 'now') await fits(page, root.locator('sw-edit-conflict'), 'business');
      await taken(root, 'phone', whose).click();
      await pressSave(root);
      const s = await saved(page);
      expect([s.business.phone, s.business.address]).toEqual([whose === 'mine' ? '03-000-0002' : '03-000-0001', 'רחוב חדש 5']);
      await expect(root.locator('[data-conflict]')).toHaveCount(0);
    });
  }

  test('business: what is typed while a save is on its way stays, and nothing is asked about it', async ({ page }) => {
    const root = await business(page, 700);
    await root.locator('#b-address').fill('רחוב חדש');
    await root.locator('[data-save]').click();
    await root.locator('#b-address').fill('רחוב חדש 5');
    await expect(root.locator('[data-save] button')).toBeEnabled();
    await expect(root.locator('#b-address')).toHaveValue('רחוב חדש 5');
    await expect(root.locator('[data-conflict], [data-changed-by-other]')).toHaveCount(0);
    expect((await saved(page)).business.address).toBe('רחוב חדש');
    await pressSave(root);
    expect((await saved(page)).business.address).toBe('רחוב חדש 5');
  });

  // ---------------------------------------------------------------- the place of a meter
  const CARD = 'sw-app elec-meters-page elec-meter-card';
  const DIALOG = `${CARD} [data-meter-place-dialog]`;
  /** The other person saves through the same mock server. */
  const patchByOther = (page: Page, path: string, body: object) =>
    page.evaluate(async ([p, b]) => {
      const now = (await (await fetch(p as string)).json()) as { revision: number };
      const r = await fetch(p as string, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...(b as object), revision: now.revision }) });
      if (!r.ok) throw new Error(`${r.status}`);
    }, [path, body] as const);
  const place = async (page: Page) => {
    const st = await installElectricityMock(page, { perms: PERMS.admin });
    await page.goto(elecUrl('/infra/electricity/meters?meter=m1'));
    await page.locator(`${CARD} [data-meter-place]`).click();
    const dlg = page.locator(DIALOG);
    await expect(dlg.locator('[data-place-select] option').nth(3)).toBeAttached();
    const keys = await dlg.locator('[data-place-select] option').evaluateAll((o) => (o as HTMLOptionElement[]).map((x) => x.value).filter((v) => v.startsWith('f:')));
    const meter = () => st.meters.find((m) => m.id === 'm1')!;
    return { dlg, keys, meter };
  };

  test('meter: marking it as main does not bring back the place it had', async ({ page }) => {
    const { dlg, keys, meter } = await place(page);
    await patchByOther(page, '/api/v1/energy/meters/m1', { floor_id: keys[1].slice(2), unit_id: null });
    await dlg.locator('[data-place-main]').click();
    await dlg.locator('[data-place-save]').click();
    await expect(dlg.locator('[data-changed-by-other]')).toBeVisible();
    await dlg.locator('[data-place-save]').click();
    await expect(dlg.locator('[data-place-select]')).toBeHidden();
    expect([meter().place?.floor_id, meter().main]).toEqual([keys[1].slice(2), true]);
  });

  test('meter: after a refusal it says to press again, and after a failure of the network it does not', async ({ page }) => {
    const { dlg, keys } = await place(page);
    await patchByOther(page, '/api/v1/energy/meters/m1', { floor_id: keys[1].slice(2), unit_id: null });
    await dlg.locator('[data-place-main]').click();
    await dlg.locator('[data-place-save]').click();
    await expect(dlg.locator('[data-save-again]')).toBeVisible();
    await page.route(/energy\/meters\/m1$/, (r) => (r.request().method() === 'PATCH' ? r.abort() : r.fallback()));
    await dlg.locator('[data-place-save]').click();
    await expect(dlg.locator('[data-save-again]')).toHaveCount(0);
    await expect(dlg.locator('[data-place-error]'), 'and it says that it failed').toBeVisible();
    await expect(dlg.locator('[data-place-save] button')).toBeEnabled();
  });

  test('meter: a new place does not take off the mark that somebody else gave it', async ({ page }) => {
    const { dlg, keys, meter } = await place(page);
    await patchByOther(page, '/api/v1/energy/meters/m1', { main: true });
    await dlg.locator('[data-place-select]').selectOption(keys[0]);
    await dlg.locator('[data-place-save]').click();
    await expect(dlg.locator('[data-changed-by-other]')).toBeVisible();
    await dlg.locator('[data-place-save]').click();
    await expect(dlg.locator('[data-place-select]')).toBeHidden();
    expect([meter().place?.floor_id, meter().main]).toEqual([keys[0].slice(2), true]);
  });

  for (const whose of ['now', 'mine'] as const) {
    test(`meter: both moved it, and ${whose === 'mine' ? 'the new place' : 'the saved place'} is chosen`, async ({ page }) => {
      const { dlg, keys, meter } = await place(page);
      await patchByOther(page, '/api/v1/energy/meters/m1', { floor_id: keys[1].slice(2), unit_id: null });
      await dlg.locator('[data-place-select]').selectOption(keys[0]);
      await dlg.locator('[data-place-save]').click();
      await expect(taken(dlg, 'place', 'now')).toBeVisible();
      await expect(taken(dlg, 'place', 'mine')).toBeVisible();
      await expect(dlg.locator('[data-place-save] button')).toBeDisabled();
      if (whose === 'now') await fits(page, dlg.locator('sw-edit-conflict'), 'meter');
      await taken(dlg, 'place', whose).click();
      if (whose === 'mine') await dlg.locator('[data-place-save]').click();
      await expect(dlg.locator('[data-conflict]')).toHaveCount(0);
      expect(meter().place?.floor_id).toBe(keys[whose === 'mine' ? 0 : 1].slice(2));
    });
  }

  // ---------------------------------------------------------------- a water meter
  const WCARD = 'sw-app water-meter-card';
  const WMETER = '/api/v1/infra/water/meters/w2';
  const wfloor = (id: string, name: string) => ({ id, name, building_id: 'b1', building_name: 'מבנה 1' });
  const water = async (page: Page, opener: string, dialog: string) => {
    await installWaterMock(page, { placeList: { floors: [wfloor('fl0', 'קומת קרקע'), wfloor('fl1', 'קומה 1')], units: [] } });
    await page.goto(waterUrl('/infra/water/meters?meter=w2'));
    await page.locator(`${WCARD} [data-meter-spot]`).waitFor({ timeout: 25_000 });
    await page.locator(`${WCARD} ${opener}`).evaluate((el) => (el as HTMLElement).click());
    const dlg = page.locator(`${WCARD} ${dialog}`);
    await expect(dlg.locator('select')).toBeEnabled();
    return dlg;
  };
  const waterMeter = (page: Page) => page.evaluate(async (p) => (await (await fetch(p)).json()) as { display_name: string; kind: string; place: { floor_id: string } | null }, WMETER);

  test('water meter: a new kind does not bring back the name it had', async ({ page }) => {
    const dlg = await water(page, '[data-meter-rename]', '[data-meter-rename-dialog]');
    await patchByOther(page, WMETER, { display_name: 'מטבח חדש' });
    await dlg.locator('#wkd').selectOption('irrigation');
    await dlg.locator('[data-dialog-save]').click();
    await expect(dlg.locator('[data-changed-by-other]')).toContainText('מטבח חדש');
    await expect(dlg.locator('#wrn')).toHaveValue('מטבח חדש');
    await dlg.locator('[data-dialog-save]').click();
    await expect.poll(async () => (await waterMeter(page)).kind).toBe('irrigation');
    expect((await waterMeter(page)).display_name).toBe('מטבח חדש');
  });

  for (const whose of ['now', 'mine'] as const) {
    test(`water meter: both renamed it, and ${whose === 'mine' ? 'the new name' : 'the saved name'} is chosen`, async ({ page }) => {
      const dlg = await water(page, '[data-meter-rename]', '[data-meter-rename-dialog]');
      await patchByOther(page, WMETER, { display_name: 'מטבח שלהם' });
      await dlg.locator('#wrn').fill('מטבח שלי');
      await dlg.locator('[data-dialog-save]').click();
      await expect(taken(dlg, 'name', 'now')).toContainText('מטבח שלהם');
      await expect(taken(dlg, 'name', 'mine')).toContainText('מטבח שלי');
      await expect(dlg.locator('[data-dialog-save] button')).toBeDisabled();
      if (whose === 'now') await fits(page, dlg.locator('sw-edit-conflict'), 'water-meter');
      await taken(dlg, 'name', whose).click();
      await dlg.locator('[data-dialog-save]').click();
      await expect(dlg.locator('#wrn')).toBeHidden();
      expect((await waterMeter(page)).display_name).toBe(whose === 'mine' ? 'מטבח שלי' : 'מטבח שלהם');
    });

    test(`water meter: both moved it, and ${whose === 'mine' ? 'the new place' : 'the saved place'} is chosen`, async ({ page }) => {
      const dlg = await water(page, '[data-meter-place]', '[data-meter-place-dialog]');
      await patchByOther(page, WMETER, { floor_id: 'fl1', unit_id: null });
      await dlg.locator('[data-place-select]').selectOption('f:fl0');
      await dlg.locator('[data-place-save]').click();
      await expect(taken(dlg, 'place', 'now')).toContainText('קומה 1');
      await expect(taken(dlg, 'place', 'mine')).toContainText('קומת קרקע');
      await expect(dlg.locator('[data-place-save] button')).toBeDisabled();
      await taken(dlg, 'place', whose).click();
      await dlg.locator('[data-place-save]').click();
      await expect(dlg.locator('[data-place-select]')).toBeHidden();
      expect((await waterMeter(page)).place?.floor_id).toBe(whose === 'mine' ? 'fl0' : 'fl1');
    });
  }

  // ---------------------------------------------------------------- a contact
  const LIST = 'sw-app tickets-handlers tickets-contacts[kind="vendor"]';
  const V = 'c000000000000v01';
  const contact = async (page: Page) => {
    await installTicketsMock(page, { persona: 'admin', name: { one: 'בקשת שירות', many: 'בקשות שירות', gender: 'f' } });
    await installS4Mock(page, {});
    await page.goto(ticketsUrl('/tickets/handlers?seg=vendors', 'classic', 'light'));
    await page.locator(`${LIST} [data-contact-item="${V}"]`).click();
    const card = page.locator(`${LIST} [data-card="contact-editor"]`);
    await expect(card).toBeVisible();
    return card;
  };
  const PATH = `/api/v1/tickets/contacts/${V}`;
  const stored = (page: Page) => page.evaluate(async (p) => (await (await fetch(p)).json()) as Record<string, unknown>, PATH);
  const save = (card: Locator) => card.locator('[data-contact-save]').click();

  test('contact: the second press sends the note, and not the old phone, code, departments and state', async ({ page }) => {
    const card = await contact(page);
    await patchByOther(page, PATH, { phone: '050-000-0099', require_code: true, departments: ['dept-maintenance', 'dept-cleaning'], preferred_channel: 'email', active: false });
    await card.locator('[data-field="notes"]').fill('הערה חדשה');
    await save(card);
    await expect(card.locator('[data-changed-by-other]')).toContainText('050-000-0099');
    await expect(card.locator('[data-field="notes"]')).toHaveValue('הערה חדשה');
    await expect(card.locator('[data-field="phone"]')).toHaveValue('050-000-0099');
    await save(card);
    await expect.poll(async () => (await stored(page)).notes).toBe('הערה חדשה');
    const c = await stored(page);
    expect([c.phone, c.require_code, c.departments, c.preferred_channel, c.active]).toEqual(['050-000-0099', true, ['dept-maintenance', 'dept-cleaning'], 'email', false]);
  });

  test('contact: a row that left the list with the other change stays open, with what was typed', async ({ page }) => {
    const card = await contact(page);
    await patchByOther(page, PATH, { phone: '050-000-0099' });
    await page.route(/\/tickets\/contacts\?/, async (r) => {
      await r.fulfill({ json: { contacts: [], can_edit: true } });
    });
    await card.locator('[data-field="notes"]').fill('הערה חדשה');
    await save(card);
    await expect(card.locator('[data-changed-by-other]')).toContainText('050-000-0099');
    await expect(card.locator('[data-field="notes"]')).toHaveValue('הערה חדשה');
    await save(card);
    await expect.poll(async () => (await stored(page)).notes).toBe('הערה חדשה');
    expect((await stored(page)).phone).toBe('050-000-0099');
  });

  test('contact: each added a department, and the two choices are shown', async ({ page }) => {
    const card = await contact(page);
    const own = card.locator('[data-field="departments"] [data-dept][aria-pressed="false"]');
    const ids = await own.evaluateAll((b) => b.map((x) => x.getAttribute('data-dept')!));
    await patchByOther(page, PATH, { departments: ['dept-maintenance', ids[0]] });
    await card.locator(`[data-dept="${ids[1]}"]`).click();
    const names = await Promise.all(ids.map((id) => card.locator(`[data-dept="${id}"]`).innerText()));
    await save(card);
    await expect(taken(card, 'departments', 'now')).toContainText(names[0].trim());
    await expect(taken(card, 'departments', 'mine')).toContainText(names[1].trim());
    await taken(card, 'departments', 'mine').click();
    await save(card);
    await expect.poll(async () => [...((await stored(page)).departments as string[])].sort()).toEqual(['dept-maintenance', ids[1]].sort());
  });

  test('contact: what is typed while a save is on its way stays, and nothing is asked about it', async ({ page }) => {
    const card = await contact(page);
    let go = () => {};
    const held = new Promise<void>((ok) => (go = ok));
    await page.route(`**${PATH}`, async (r) => { if (r.request().method() === 'PATCH') await held; await r.fallback(); });
    const notes = card.locator('[data-field="notes"]');
    await notes.fill('א');
    const sent = page.waitForRequest((r) => r.method() === 'PATCH');
    await save(card);
    await sent;
    await notes.fill('אב');
    go();
    await expect(card.locator('[data-contact-save] button')).toBeEnabled();
    await expect.poll(async () => (await stored(page)).notes).toBe('א');
    await expect(notes).toHaveValue('אב');
    await expect(card.locator('[data-conflict], [data-changed-by-other]')).toHaveCount(0);
    await save(card);
    await expect.poll(async () => (await stored(page)).notes).toBe('אב');
  });

  for (const whose of ['now', 'mine'] as const) {
    test(`contact: both changed the phone, and ${whose === 'mine' ? 'the new one' : 'the saved one'} is chosen`, async ({ page }) => {
      const card = await contact(page);
      await patchByOther(page, PATH, { phone: '050-000-0099' });
      await card.locator('[data-field="phone"]').fill('050-000-0088');
      await card.locator('[data-field="notes"]').fill('הערה חדשה');
      await save(card);
      await expect(taken(card, 'phone', 'now')).toContainText('050-000-0099');
      await expect(taken(card, 'phone', 'mine')).toContainText('050-000-0088');
      await expect(card.locator('[data-contact-save] button')).toBeDisabled();
      expect((await stored(page)).phone).toBe('050-000-0099');
      if (whose === 'now') await fits(page, card.locator('sw-edit-conflict'), 'contact');
      await taken(card, 'phone', whose).click();
      await save(card);
      await expect.poll(async () => (await stored(page)).notes).toBe('הערה חדשה');
      expect((await stored(page)).phone).toBe(whose === 'mine' ? '050-000-0088' : '050-000-0099');
    });
  }
});
