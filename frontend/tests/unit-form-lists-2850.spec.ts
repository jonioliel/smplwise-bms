import { expect, test, type Locator, type Page } from '@playwright/test';
import { mount, openForms, type Answer, type Sent } from './helpers/form-page';
import { installTicketsMock } from './tickets-mocks';

// FORM-LISTS-2850: a list whose options or whose row change while the form is open shows the value of the form, and that value is what is sent.
// An option somebody picked by hand no longer follows its `selected` attribute, and options and rows are drawn again by their position.
// Real components on a mocked page (no backend; nothing is saved anywhere).
//   npx playwright test -c playwright.unit.config.ts tests/unit-form-lists-2850.spec.ts
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem', viewport: { width: 1440, height: 900 } });

const NO: Answer = { status: 422, body: { code: 'x', user_message: 'x', retryable: false, correlation_id: 'c', details: {} } };
const pickAll = async (list: Locator, values: string[]) => { for (const v of values) await list.selectOption(v); };

test.describe('requests', () => {
  test('ticket-create: the category', async ({ page }) => {
    await openForms(page, ["import '../tickets/ticket-create';"], () => undefined);
    const st = await installTicketsMock(page, { persona: 'admin' });
    const meta: unknown = await page.evaluate(async () => (await fetch('api/v1/tickets/meta')).json());
    await mount(page, 'ticket-create', { meta, open: true });
    const category = page.locator('[data-create-category]');
    await page.locator('[data-create-department]').selectOption('dept-cleaning');
    await pickAll(category, ['cat-lobby', '', 'cat-lobby']);
    await page.locator('[data-create-department]').selectOption('dept-maintenance');
    await expect(category.locator('option')).toHaveCount(4);
    const shown = await category.inputValue();
    await page.locator('[data-create-title]').fill('a leak');
    await page.locator('[data-create-submit]').click();
    const created = () => st.calls.find((c) => c.method === 'POST' && c.path === 'tickets')?.body as { category_id: string | null } | undefined;
    await expect.poll(() => !!created()).toBe(true);
    expect({ shown, sent: created()!.category_id ?? '' }).toEqual({ shown: '', sent: '' });
  });

  test('ticket-detail, edit: the category', async ({ page }) => {
    const id = '0000000000000a04'; // a request of the cleaning department without a category
    await openForms(page, ["import '../tickets/ticket-detail';"], () => undefined);
    const st = await installTicketsMock(page, { persona: 'admin' });
    await mount(page, 'ticket-detail', { ticketId: id, open: true });
    await expect(page.locator('[data-ticket-detail]')).toBeVisible();
    await page.locator('ticket-detail').evaluate((el) => (el as unknown as { openDialog(d: unknown): void }).openDialog({ kind: 'edit' }));
    const category = page.locator('[data-edit-category]');
    await pickAll(category, ['cat-lobby', '', 'cat-lobby']);
    await page.locator('[data-edit-department]').selectOption('dept-maintenance');
    await expect(category.locator('option')).toHaveCount(4);
    const shown = await category.inputValue();
    await page.locator('[data-dialog="edit"] [data-dialog-ok]').click();
    const saved = () => st.calls.find((c) => c.method === 'PATCH' && c.path === `tickets/${id}`)?.body as { category_id?: string | null } | undefined;
    await expect.poll(() => !!saved()).toBe(true);
    expect({ shown, sent: saved()!.category_id ?? '' }).toEqual({ shown: '', sent: '' });
  });

  test('tickets-handlers-members: the person', async ({ page }) => {
    await openForms(page, ["import '../tickets/handlers-members';"], () => undefined);
    await installTicketsMock(page, { persona: 'admin' });
    await mount(page, 'tickets-handlers-members', { adding: true });
    const person = page.locator('[data-member-pick]');
    await expect.poll(() => person.locator('option').count()).toBeGreaterThan(1);
    const first = (await person.locator('option').nth(1).getAttribute('value'))!;
    await pickAll(person, [first, '', first]);
    await expect(page.locator('[data-member-add]')).toBeEnabled();
    const depts = page.locator('[data-member-dept-pick]');
    const other = await depts.evaluate((el: HTMLSelectElement) => [...el.options].map((o) => o.value).find((v) => v !== el.value)!);
    await depts.selectOption(other);
    await expect(page.locator('[data-member-add]')).toBeDisabled(); // nobody is chosen
    await expect(person).toHaveValue('');
  });
});

test.describe('maint-task-form', () => {
  const OPTIONS = {
    places: [{ kind: 'site', id: 's1', name: 'site', parent_id: null }, { kind: 'building', id: 'b1', name: 'one', parent_id: 's1' }, { kind: 'building', id: 'b2', name: 'two', parent_id: 's1' }],
    elevators: [], generators: [], placeless: true, vendors: [], departments: [], people: [{ id: 'p1', name: 'Noa' }], categories: [], doc_types: [], tickets_on: false,
    teams: [{ id: 't1', name: 'team 1', building_id: 'b1' }, { id: 't2', name: 'team 2', building_id: null }, { id: 't3', name: 'team 3', building_id: null }],
    defaults: { lead_days: { certificate: 30, preventive: 7, round: 1, vendor_document: 30 }, tag_base_url: '' },
  };
  async function round(page: Page): Promise<Sent[]> {
    const sent: Sent[] = [];
    await openForms(page, ["import '../maintenance/task-form';"], (s) => {
      if (s.path === 'maintenance/options') return { body: OPTIONS };
      if (s.method === 'GET') return undefined;
      sent.push(s);
      return NO;
    });
    await mount(page, 'maint-task-form', { kind: 'round' });
    await page.locator('[data-maint-field="title"]').fill('round');
    await page.locator('[data-maint-field="anchor_date"]').fill('2026-12-30');
    await page.locator('[data-maint-item="0"] input[maxlength="120"]').fill('first');
    return sent;
  }

  for (const picks of [['t:t3'], ['t:t2', 't:t3']])
    test(`the owner, ${picks.length === 1 ? 'one pick' : 'two picks'}`, async ({ page }) => {
      const sent = await round(page);
      const owner = page.locator('[data-maint-field="owner"]');
      await page.locator('[data-maint-field="place"]').selectOption('building:b1');
      await expect(owner.locator('option')).toHaveCount(5);
      await pickAll(owner, picks);
      await page.locator('[data-maint-field="place"]').selectOption('building:b2');
      await expect(owner.locator('option')).toHaveCount(4);
      const shown = await owner.inputValue();
      await page.locator('[data-maint-save]').click();
      await expect.poll(() => sent.length).toBe(1);
      expect({ shown, sent: `t:${String(sent[0]!.body?.owner_team_id)}` }).toEqual({ shown: 't:t3', sent: 't:t3' });
    });

  test('the kind of a checked item, after the row before it was removed', async ({ page }) => {
    const sent = await round(page);
    await page.locator('[data-maint-add-item]').click();
    await page.locator('[data-maint-item="1"] input[maxlength="120"]').fill('second');
    await page.locator('[data-maint-item="1"] select').selectOption('number');
    await pickAll(page.locator('[data-maint-item="0"] select'), ['number', 'text']);
    await page.locator('[data-maint-item="0"] button.ghost').click();
    await expect(page.locator('[data-maint-item]')).toHaveCount(1);
    const shown = await page.locator('[data-maint-item="0"] select').inputValue();
    await page.locator('[data-maint-save]').click();
    await expect.poll(() => sent.length).toBe(1);
    const items = sent[0]!.body?.checklist as { label: string; kind?: string }[];
    expect({ shown, sent: items.map((i) => [i.label, i.kind]) }).toEqual({ shown: 'number', sent: [['second', 'number']] });
  });
});

// The drawing of the rules is the product's own; what holds them here is a stand-in for the assistant around it.
test('mapping-rules: the building of a rule, after the rule before it was removed', async ({ page }) => {
  await openForms(page, [
    "import { render as draw } from 'lit';",
    "import { renderRules } from '../screens/mapping-rules';",
    `const box = document.body.appendChild(document.createElement('div'));
     const h = { data: { mapItems: [], buildings: [{ id: 'b1', name: 'one' }, { id: 'b2', name: 'two' }] }, refs: [], dragRule: -1,
       st: { spec: { position: 'prefix' }, rules: [{ id: 'r1', kind: 'contains', value: 'a', to: null, on: true }, { id: 'r2', kind: 'contains', value: 'b', to: { t: 'b', id: 'b2' }, on: true }] },
       model: () => ({ rows: [], sum: { unassigned: { floors: 0, areas: 0 } } }), parseTarget: (v) => (v.startsWith('b:') ? { t: 'b', id: v.slice(2) } : v === 'none' ? { t: 'none' } : null),
       setState(st) { h.st = st; show(); } };
     const show = () => draw(renderRules(h), box);
     show();
     Object.assign(window, { rules: () => h.st.rules });`,
  ], () => undefined);
  await pickAll(page.locator('[data-ma-rule="r1"] [data-ma-rule-to]'), ['b:b2', 'b:b1']);
  await page.locator('[data-ma-rule="r1"] [data-ma-rule-delete]').click();
  await expect(page.locator('[data-ma-rule]')).toHaveCount(1);
  const kept = await page.evaluate(() => (window as unknown as { rules(): { id: string; to: { id: string } }[] }).rules().map((r) => [r.id, r.to.id]));
  expect({ shown: await page.locator('[data-ma-rule="r2"] [data-ma-rule-to]').inputValue(), kept }).toEqual({ shown: 'b:b2', kept: [['r2', 'b2']] });
});
