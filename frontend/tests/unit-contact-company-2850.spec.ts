import { test, expect, type Page, type Route } from '@playwright/test';
import { mount, openForms } from './helpers/form-page';

// CONTACT-COMPANY-2850: the manager of a department chooses the company of a person among the companies the server gives him, and the row of a person names it.
//   npx playwright test -c playwright.unit.config.ts tests/unit-contact-company-2850.spec.ts --workers=1

test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
test.describe.configure({ timeout: 90_000 }); // the first case of a run also builds the page

const SIZES = [
  ['desktop', { viewport: { width: 1280, height: 900 }, isMobile: false, hasTouch: false }],
  ['tablet', { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true }],
  ['phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }],
] as const;

type Row = Record<string, unknown> & { id: string; kind: string; vendor_id: string | null };
const contact = (id: string, kind: string, extra: Record<string, unknown> = {}): Row => ({
  id, kind, vendor_id: null, vendor_name: null, user_linked: false, display_name: id, company: '', phone: null, phone_full: true, has_phone: false, email: null, preferred_channel: 'manual', require_code: false,
  share_history: null, lang: 'he', notes: '', active: true, erased: false, departments: ['d1'], open_tickets: 0, last_assigned_at: null, revision: 1, live_links: 0, manager_editable: true, ...extra,
});
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

/** The directory as the server answers it: `can_edit` for the office, `handler_departments` for the manager, the companies he reads. */
async function directory(page: Page, who: 'office' | 'manager') {
  const sent: { method: string; path: string; body: Record<string, unknown> }[] = [];
  const asked: string[] = [];
  let people = [contact('p1', 'person', { vendor_id: 'v1' })];
  const named = (r: Row) => ({ ...r, vendor_name: r.vendor_id ? `company ${r.vendor_id}` : null });
  await openForms(page, ["import '../tickets/contacts-directory';"], () => undefined);
  await page.route('**/api/v1/tickets/**', (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname.split('/api/v1/')[1];
    if (req.method() !== 'GET') {
      const body = req.postDataJSON() as Record<string, unknown>;
      sent.push({ method: req.method(), path, body });
      const { revision: _seen, ...fields } = body;
      const row = req.method() === 'POST' ? contact('p2', 'person', fields) : { ...people[0], ...fields, revision: 2 } as Row;
      people = req.method() === 'POST' ? [...people, row] : [row];
      return json(route, named(row), req.method() === 'POST' ? 201 : 200);
    }
    if (path !== 'tickets/contacts') return json(route, named(people.find((p) => path.endsWith(p.id)) ?? people[0]));
    const kind = url.searchParams.get('kind') ?? '';
    asked.push(kind);
    const rows = kind === 'vendor' ? ['v1', 'v2'].map((id) => contact(id, 'vendor', { display_name: `company ${id}` })) : people.map(named);
    return json(route, { contacts: rows, can_edit: who === 'office', handler_departments: who === 'office' ? [] : ['d1'] });
  });
  await mount(page, 'tickets-contacts', { kind: 'person' });
  await expect(page.locator('[data-contact-item="p1"]')).toBeVisible();
  return { sent, asked };
}

for (const [size, use] of SIZES) {
  test.describe(size, () => {
    test.use(use);

    for (const who of ['office', 'manager'] as const) {
      test(`the ${who} chooses another company, and the row names it`, async ({ page }) => {
        const { sent, asked } = await directory(page, who);
        const row = page.locator('[data-contact-item="p1"]');
        await expect(row).toContainText('company v1');
        await row.click();
        const form = page.locator('[data-card="contact-editor"]');
        const company = form.locator('[data-field="vendor_id"]');
        await expect(company).toHaveValue('v1');
        await expect(company.locator('option')).toHaveText(['ללא', 'company v1', 'company v2']);
        await company.selectOption('v2');
        await form.locator('[data-contact-save]').click();
        await expect.poll(() => sent.length).toBe(1);
        expect(sent[0]).toEqual({ method: 'PATCH', path: who === 'office' ? 'tickets/contacts/p1' : 'tickets/dept-handlers/d1/contacts/p1', body: { vendor_id: 'v2', revision: 1 } });
        await expect(company).toHaveValue('v2');
        await expect(row).toContainText('company v2');
        expect(asked.filter((k) => k === 'vendor'), 'the companies are asked once').toHaveLength(1);
      });
    }

    test('the manager gives a new person a company', async ({ page }) => {
      const { sent } = await directory(page, 'manager');
      await page.evaluate(() => (document.querySelector('tickets-contacts') as unknown as { startNew(): void }).startNew());
      const form = page.locator('[data-contact="new"]');
      await form.locator('[data-field="display_name"]').fill('new person');
      await expect(form.locator('[data-field="vendor_id"] option')).toHaveCount(3);
      await form.locator('[data-field="vendor_id"]').selectOption('v2');
      await form.locator('[data-contact-save]').click();
      await expect.poll(() => sent.length).toBe(1);
      expect(sent[0].path).toBe('tickets/dept-handlers/d1/contacts');
      expect(sent[0].body).toMatchObject({ kind: 'person', display_name: 'new person', vendor_id: 'v2' });
    });
  });
}
