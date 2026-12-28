import { test, expect, type Locator, type Page, type Route } from '@playwright/test';
import { mount, openForms } from './helpers/form-page';

// SELECT-SAVED-REST-2850: three lists that showed a value which is not the saved one. The special days of the electricity (a save that was refused), the place of
// a presence beacon or network whose site was taken off, and the company of a contact that the list of companies does not hold.
//   npx playwright test -c playwright.unit.config.ts tests/unit-select-saved-rest-2850.spec.ts --workers=1

test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
test.describe.configure({ timeout: 90_000 }); // the first case of a run also builds the page, which takes most of the usual 30 s on a busy workstation

const SIZES = [
  ['desktop', { viewport: { width: 1280, height: 900 }, isMobile: false, hasTouch: false }],
  ['tablet', { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true }],
  ['phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }],
] as const;

const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const no = (route: Route, code: string, user_message: string, status = 409) => json(route, { code, user_message, retryable: false, correlation_id: 'c', details: {} }, status);
const same = { timeout: 1000 };

// ---------------------------------------------------------------- the special days
type Kind = 'holiday' | 'holiday_eve' | 'regular';
const KIND_HE: Record<Kind, string> = { holiday: 'חג', holiday_eve: 'ערב חג', regular: 'יום רגיל' };
const WHY = 'השרת לא קיבל את השינוי.';
const MEANWHILE = 'הימים המיוחדים שונו בינתיים. יש לרענן ולנסות שוב.';

/** The rules of services/energy_calendar.py: a save names the revision it was read from. `days` is what is saved, and what a bill reads. */
class Calendar {
  days: Record<string, Kind> = { '2026-03-10': 'holiday', '2026-05-20': 'holiday_eve' };
  revision = 1;
  refuse = false;
  readonly sent: { method: string; day: string; kind?: Kind; revision: number }[] = [];
  private view = () => ({
    year: 2026, revision: this.revision, generator: 'none', note_he: '-', drafts_to_recalculate: 0,
    days: Object.entries(this.days).sort().map(([date, kind]) => ({ date, kind, kind_he: KIND_HE[kind], name_he: `day ${date}`, source: 'manual', generated: null })),
  });
  /** The other manager. */
  other(day: string, kind: Kind) {
    this.days = { ...this.days, [day]: kind };
    this.revision += 1;
  }
  readonly answer = async (route: Route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (req.method() === 'GET') return json(route, this.view());
    const body = req.postData() ? (req.postDataJSON() as { kind: Kind; base_revision: number }) : null;
    const [day, revision] = [url.pathname.split('/').pop() ?? '', Number(body?.base_revision ?? url.searchParams.get('base_revision'))];
    this.sent.push({ method: req.method(), day, kind: body?.kind, revision });
    if (this.refuse) return no(route, 'refused_here', WHY);
    if (revision !== this.revision) return no(route, 'revision_conflict', MEANWHILE);
    const { [day]: _was, ...rest } = this.days;
    this.days = body ? { ...rest, [day]: body.kind } : rest;
    this.revision += 1;
    return json(route, this.view());
  };
}

async function openCalendar(page: Page, server: Calendar): Promise<{ list: (day: string) => Locator; shown: () => Promise<Record<string, string>>; choose: (day: string, to: Kind) => Promise<void> }> {
  await page.clock.setFixedTime(new Date('2026-06-01T09:00:00Z'));
  await openForms(page, ["import '../electricity/elec-settings-calendar';"], () => undefined);
  await page.route('**/api/v1/energy/calendar**', server.answer);
  await page.route('**/api/v1/energy/calendar/**', server.answer);
  await mount(page, 'elec-settings-calendar', {});
  const list = (day: string) => page.locator(`[data-kind-select="${day}"]`);
  await expect(list('2026-03-10')).toHaveValue('holiday');
  return {
    list,
    shown: async () => Object.fromEntries(await page.locator('[data-kind-select]').evaluateAll((all) => all.map((x) => [x.getAttribute('data-kind-select'), (x as HTMLSelectElement).value]))),
    choose: async (day, to) => {
      const before = server.sent.length;
      await list(day).selectOption(to);
      await expect.poll(() => server.sent.length).toBe(before + 1);
      await expect(list(day)).toBeEnabled();
      await page.waitForLoadState('networkidle');
    },
  };
}

// ---------------------------------------------------------------- the places of the presence
const UUID = '11111111-2222-3333-4444-555555555555';
const SETTINGS = {
  enabled: true, mode: 'continuous', interval_s: 60, distance_filter_m: 10, notice_text: '', notice_version: 1, sensors_allowed: [], intervals_s: {}, wifi_match_mode: 'phone', retention_days: 30,
  required_sensors: {}, break_glass: { until: null, reason: '', by: null },
  sites: ['s1', 's2'].map((id) => ({ id, name: `site ${id}`, lat: 1, lon: 1, radius_m: 100 })),
  beacons: [{ id: 'b1', name: 'beacon', uuid: UUID, major: 1, minor: 1, site_id: 's1', floor_id: null, zone_id: null }],
  wifi_sites: [{ id: 'w1', name: 'network', site_id: 's1', floor_id: null, ssid_hash_salt: 'x', ssid_hashes: ['h'], add_ssids: [] }],
};

// ---------------------------------------------------------------- the company of a contact
const contact = (id: string, kind: string, extra: Record<string, unknown> = {}) => ({
  id, kind, vendor_id: null, vendor_name: null, user_linked: false, display_name: id, company: '', phone: null, phone_full: true, has_phone: false, email: null, preferred_channel: 'manual', require_code: false,
  share_history: null, lang: 'he', notes: '', active: true, erased: false, departments: ['d1'], open_tickets: 0, last_assigned_at: null, revision: 1, live_links: 0, manager_editable: true, ...extra,
});
const PERSON = contact('p1', 'person', { vendor_id: 'v1' });

/** Who edits: the office, whose list of companies did not come, or the manager of a department, for whom it is not asked. */
async function openPerson(page: Page, who: 'office' | 'manager', companies: 'none' | 'other' | 'all' = 'none', name: string | null = 'company one'): Promise<{ form: Locator; sent: Record<string, unknown>[] }> {
  const sent: Record<string, unknown>[] = [];
  let row = PERSON; // as services/tickets/contacts.py: the list of the persons does not carry the name of the company, the one row does
  await openForms(page, ["import '../tickets/contacts-directory';"], () => undefined);
  await page.route('**/api/v1/tickets/**', (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (req.method() === 'PATCH') {
      const body = req.postDataJSON() as Record<string, unknown>;
      sent.push(body);
      // as services/tickets/contacts.py: only a field that was sent is changed
      row = { ...row, ...body, revision: row.revision + 1 };
      return json(route, row);
    }
    if (url.pathname.endsWith('/tickets/contacts/p1')) return name ? json(route, { ...row, vendor_name: name }) : no(route, 'unavailable', 'x', 503);
    if (!url.pathname.endsWith('/tickets/contacts')) return no(route, 'not_found', 'x', 404);
    if (url.searchParams.get('kind') !== 'vendor') return json(route, { contacts: [row], can_edit: who === 'office', handler_departments: who === 'office' ? [] : ['d1'] });
    if (companies === 'none') return no(route, 'unavailable', 'x', 503);
    return json(route, { contacts: [...(companies === 'all' ? [contact('v1', 'vendor')] : []), contact('v2', 'vendor')], can_edit: true });
  });
  await mount(page, 'tickets-contacts', { kind: 'person' });
  await page.locator('[data-contact-item="p1"]').click();
  const form = page.locator('[data-card="contact-editor"]');
  await expect(form).toBeVisible();
  return { form, sent };
}

for (const [size, use] of SIZES) {
  test.describe(size, () => {
    test.use(use);

    test('a special day: a refused choice, and then a day that is added and one that is taken off', async ({ page }) => {
      const server = new Calendar();
      const { list, shown, choose } = await openCalendar(page, server);
      expect(await page.evaluate(() => innerWidth), 'the page has the width of the device').toBe(use.viewport.width);
      server.refuse = true;
      await choose('2026-03-10', 'regular');
      await expect(page.getByText(WHY)).toBeVisible();
      expect(server.days['2026-03-10'], 'what is saved, and what a bill reads').toBe('holiday');
      await expect.soft(list('2026-03-10'), 'after a refusal').toHaveValue('holiday', same);
      server.refuse = false;
      await page.locator('[data-add-date]').fill('2026-01-05');
      await page.locator('[data-add-day]').click();
      await expect(list('2026-01-05')).toBeVisible();
      expect.soft(await shown(), 'after a day was added before it').toEqual(server.days);
      await page.locator('[data-restore="2026-01-05"]').click();
      await expect(list('2026-01-05')).toHaveCount(0);
      expect.soft(await shown(), 'after that day was taken off').toEqual(server.days);
    });

    test('a special day that somebody else changed meanwhile: what is saved now is shown, and the next choice is saved', async ({ page }) => {
      const server = new Calendar();
      const { list, shown, choose } = await openCalendar(page, server);
      server.other('2026-03-10', 'holiday_eve');
      server.other('2026-07-07', 'holiday');
      await choose('2026-03-10', 'regular');
      await expect(page.getByText(MEANWHILE)).toBeVisible();
      expect(server.days['2026-03-10'], 'the choice was not saved').toBe('holiday_eve');
      await expect.soft(list('2026-07-07'), 'the day of the other manager').toHaveCount(1, same);
      expect.soft(await shown()).toEqual(server.days);
      await choose('2026-03-10', 'regular');
      expect.soft(server.sent.at(-1)?.revision, 'the second choice is made on what is saved now').toBe(3);
      expect.soft(server.days['2026-03-10']).toBe('regular');
      await expect.soft(page.getByText(MEANWHILE)).toHaveCount(0, same);
    });

    test('a beacon and a network whose site was taken off show no site, and another one can be chosen', async ({ page }) => {
      const saved: Record<string, unknown>[] = [];
      await openForms(page, ["import '../screens/system-presence-places';"], (s) => {
        if (s.method !== 'PATCH' || s.path !== 'presence/settings') return undefined;
        saved.push((s.body as { changes: Record<string, unknown> }).changes);
        return { body: { settings: { ...SETTINGS, ...(saved[0] as object) }, sensors: [], devices: 0 } };
      });
      await mount(page, 'system-presence-places', { settings: SETTINGS, editable: true });
      const save = page.locator('[data-presence-places-save] button');
      await page.locator('[data-presence-remove="s1"]').click();
      for (const [id, kind] of [['b1', 'beacon'], ['w1', 'wifi']]) {
        await expect(page.locator(`[data-presence-place="${kind}:${id}"] [data-presence-place-problem]`)).toBeVisible();
        await page.locator(`[data-presence-edit="${id}"]`).click();
        const site = page.locator(`[data-presence-form="${kind}"] [data-presence-f="site"]`);
        await expect.soft(site, `${kind}: the site that is left is not the one it is on`).toHaveValue('', same);
        await expect(save).toBeDisabled();
        await site.selectOption('s2');
        await expect(site).toHaveValue('s2');
        await expect.soft(site.locator('option'), `${kind}: "none" is not offered`).toHaveCount(1, same);
        await expect(page.locator(`[data-presence-place="${kind}:${id}"] [data-presence-place-problem]`)).toHaveCount(0);
      }
      await save.click();
      await expect.poll(() => saved.length).toBe(1);
      const sent = saved[0] as { beacons: { site_id: string }[]; wifi_sites: { site_id: string }[] };
      expect([sent.beacons[0].site_id, sent.wifi_sites[0].site_id]).toEqual(['s2', 's2']);
    });

    for (const who of ['office', 'manager'] as const) {
      test(`a contact whose company is not in the list, edited by the ${who}: the company is shown and stays`, async ({ page }) => {
        const { form, sent } = await openPerson(page, who);
        const company = form.locator('[data-field="vendor_id"]');
        await form.locator('[data-field="display_name"]').fill('new name');
        await form.locator('[data-contact-save]').click();
        await expect.poll(() => sent.length).toBe(1);
        expect(sent[0], 'another field is saved: the company is not sent').toEqual({ display_name: 'new name', revision: 1 });
        await expect(form.locator('[data-contact-save] button')).toBeEnabled();
        await expect.soft(company).toHaveValue('v1', same);
        await expect.soft(company.locator('option:checked')).toHaveText('company one', same);
      });
    }

    test('a contact whose company is not in the list, and its name did not come', async ({ page }) => {
      const { form } = await openPerson(page, 'manager', 'none', null);
      const company = form.locator('[data-field="vendor_id"]');
      await expect(company).toHaveValue('v1');
      await expect(company.locator('option:checked')).toHaveText('לא ברשימה');
    });

    test('a contact: the company that is saved can be chosen again after another one, and is offered once', async ({ page }) => {
      const { form, sent } = await openPerson(page, 'office', 'other');
      const company = form.locator('[data-field="vendor_id"]');
      await expect(company.locator('option[value="v2"]')).toHaveCount(1);
      await expect.soft(company).toHaveValue('v1', same);
      await company.selectOption('v2');
      await expect.soft(company.locator('option[value="v1"]')).toHaveCount(1, same);
      await form.locator('[data-contact-save]').click();
      await expect.poll(() => sent.length).toBe(1);
      expect(sent[0]).toEqual({ vendor_id: 'v2', revision: 1 });
    });

    test('a contact whose company is in the list', async ({ page }) => {
      const { form } = await openPerson(page, 'office', 'all');
      const company = form.locator('[data-field="vendor_id"]');
      await expect(company.locator('option[value="v2"]')).toHaveCount(1);
      await expect(company).toHaveValue('v1');
      await expect(company.locator('option[value="v1"]')).toHaveCount(1);
    });
  });
}
