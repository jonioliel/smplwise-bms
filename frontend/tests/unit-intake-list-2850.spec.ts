import { expect, test, type Page } from '@playwright/test';
import { mount, openForms, type Answer, type Sent } from './helpers/form-page';

// INTAKE-LIST-2850: the category that a waiting request shows is the one that is saved on it, because that is what an approval opens.
// The real component on a mocked page (no backend; the drafts live in the test).
//   npx playwright test -c playwright.unit.config.ts tests/unit-intake-list-2850.spec.ts
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem', viewport: { width: 1440, height: 900 } });

const dept = (id: string, cats: string[]) => ({
  id, key: id, name: id, can_create: true, can_manage: true, priorities: [],
  categories: cats.map((c) => ({ id: c, name: c, parent_id: null, default_priority_id: null })),
});
const META = { departments: [dept('north', ['n1', 'n2']), dept('south', ['s1', 's2'])], can: {} };

type Draft = { id: string; revision: number; state: string; edited: Record<string, string | null>; [k: string]: unknown };
const draft = (id: string, category: string | null): Draft => ({
  id, state: 'open', revision: 1, received_at: '2026-12-28T08:00:00Z', last_message_at: '2026-12-28T08:00:00Z', message_count: 1, urgency: 'normal', flags: [],
  first_line: id, ticket_id: null, reject_reason: null, requester: null, department_id: 'north', category_id: category, text: id, edited: {},
  suggestion: {
    department_id: 'north', category: { value: category, confidence: 'low', evidence: [], candidates: [] }, location: { value: null, confidence: 'none', evidence: [] },
    place: { text: '', confidence: 'none', evidence: [] }, urgency: { value: 'normal', confidence: 'low', evidence: [] }, title: id, flags: [],
  },
  duplicates: { drafts: [], ticket_numbers: [] },
});
const savedCategory = (d: Draft): string => ('category_id' in d.edited ? d.edited.category_id : (d.category_id as string | null)) ?? '';

/** The queue with two waiting requests; what was saved on each is in the returned drafts. */
async function queue(page: Page, category: string | null = null): Promise<{ first: Draft; second: Draft }> {
  const first = draft('first', category);
  const second = draft('second', null);
  const waiting = () => [first, second].filter((d) => d.state === 'open');
  await openForms(page, ["import '../tickets/intake-queue';"], (s: Sent): Answer | undefined => {
    if (s.path === 'tickets/meta') return { body: META };
    if (s.path === 'tickets/intake/summary') return { body: { open: waiting().length, can: true, enabled: true } };
    if (s.path === 'tickets/intake/drafts') return { body: { drafts: waiting(), total: waiting().length, enabled: true } };
    const m = /^tickets\/intake\/drafts\/(first|second)(\/approve)?$/.exec(s.path);
    if (!m) return undefined;
    const d = m[1] === 'first' ? first : second;
    if (m[2]) {
      d.state = 'approved';
      return { body: { ticket_id: 't1', number: 7, reply_queued: false } };
    }
    if (s.method === 'PUT') {
      Object.assign(d.edited, s.body?.values);
      d.revision += 1;
    }
    return { body: d };
  });
  await mount(page, 'tickets-intake-chip', {});
  await page.locator('[data-intake-chip]').click();
  await page.locator('[data-intake-row="first"]').click();
  await expect(page.locator('[data-intake-field="category_id"] option')).toHaveCount(3);
  return { first, second };
}
const category = (page: Page) => page.locator('[data-intake-field="category_id"]');

for (const [name, suggested, pick] of [['after a pick', null, 'n1'], ['of the suggestion', 'n1', null]] as const)
  test(`another department: the category ${name}`, async ({ page }) => {
    const { first } = await queue(page, suggested);
    if (pick) await category(page).selectOption(pick);
    await expect.poll(() => savedCategory(first)).toBe('n1');
    await page.locator('[data-intake-field="department_id"]').selectOption('south');
    await expect.poll(() => first.edited.department_id).toBe('south');
    await expect(category(page).locator('option[value="s1"]')).toHaveCount(1); // the categories of the other department are drawn
    expect({ shown: await category(page).inputValue(), saved: savedCategory(first) }).toEqual({ shown: '', saved: '' });
  });

for (const way of ['back', 'approve'] as const)
  test(`the next request, after ${way}`, async ({ page }) => {
    const { first, second } = await queue(page);
    await category(page).selectOption('n2');
    await expect.poll(() => savedCategory(first)).toBe('n2');
    await page.locator(`[data-intake-${way}]`).click();
    await page.locator('[data-intake-row="second"]').click();
    await expect(page.locator('[data-intake-field="title"]')).toHaveValue('second');
    expect({ shown: await category(page).inputValue(), saved: savedCategory(second) }).toEqual({ shown: '', saved: '' });
  });
