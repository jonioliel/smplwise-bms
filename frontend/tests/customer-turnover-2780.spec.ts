import { expect, test, type Page } from '@playwright/test';
import { gotoApp } from './helpers/app-ready';
import { codesOf } from './customer-turnover-contract';
import { TURNOVER, TODAY, installTurnoverMock, turnoverFrom, type TurnoverMock } from './customer-turnover-mock';
import { at } from './page-access-mock';
import type { TurnoverSaveAsk } from '../src/api/customer-turnover';
import type { DemoState } from '../src/customer-card/turnover-demo';
import type { Turnover, TurnoverIssue, TurnoverPreview } from '../src/api/generated/wire-customer-turnover';

// CUSTOMER-TURNOVER-UI-2780: the turnover dialog against the server's contract - every code, every state, three sizes (invented customers only).
//   npx playwright test tests/customer-turnover-2780.spec.ts --workers=2

const stage = (page: Page, name: string) => page.locator(`[data-stage=${name}]`);
const approve = (page: Page) => page.locator('[data-approve]');

async function open(page: Page, state: DemoState = 'preview', more: { set?: (m: TurnoverMock) => void; lang?: 'he' | 'en'; phase?: string; address?: string; person?: Parameters<typeof installTurnoverMock>[2] } = {}) {
  const mock = await installTurnoverMock(page, state, { lang: more.lang ?? 'he', ...more.person });
  more.set?.(mock);
  await page.addInitScript(() => {
    (window as unknown as { made: unknown[] }).made = [];
    window.addEventListener('done', (e) => (window as unknown as { made: unknown[] }).made.push((e as CustomEvent).detail));
  });
  await gotoApp(page, at(more.address ?? TURNOVER));
  if (more.phase !== '') await expect(stage(page, more.phase ?? 'choose')).toBeVisible({ timeout: 20_000 });
  return mock;
}
async function fill(page: Page) {
  await page.locator('[data-field=ends]').fill('2026-12-15');
  await page.locator('[data-field=starts]').fill('2026-12-18');
  await page.locator('[data-resident=p9]').click();
}
async function look(page: Page) {
  await page.locator('[data-look]').click();
  await expect(stage(page, 'preview')).toBeVisible();
}
/** Every preview of the mock, changed. */
const with_ = (change: (v: TurnoverPreview) => Partial<TurnoverPreview>) => (m: TurnoverMock) => {
  const real = m.source.preview.bind(m.source);
  m.source.preview = async (id, ask) => {
    const v = await real(id, ask);
    return { ...v, ...change(v) };
  };
};
const issue = (code: string, more: Partial<TurnoverIssue> = {}): TurnoverIssue => ({ code, text: `משפט השרת על ${code}`, ...more });
const calls = (m: TurnoverMock, call: string) => m.sent.filter((s) => s.call === call);
const lastBody = <T>(m: TurnoverMock, call: string) => calls(m, call).at(-1)?.body as T;

test.describe('CUSTOMERS-2790 who moves on, and who sees the bills', () => {
  test('a card that is with who leaves today: said beside its name and in a sentence, and nothing is asked', async ({ page }) => {
    await open(page, 'preview', { set: with_((v) => ({
      people: v.people.map((p) => (p.side === 'entering' ? { ...p, passes: 'moves' as const } : p)), notes: [issue('contact_moves', { card_id: 'p9' }), issue('bills_until', { card_id: 'p3' })],
    })) });
    await fill(page);
    await look(page);
    await expect(page.locator('[data-person=p9]')).toContainText('עובר מהלקוח היוצא');
    await expect(page.locator('[data-notes]')).toContainText('משפט השרת על contact_moves');
    await expect(page.locator('[data-notes]')).toContainText('משפט השרת על bills_until');
    await expect(page.locator('[data-accept]'), 'nothing has to be confirmed').toHaveCount(0);
    await expect(approve(page)).toBeEnabled();
  });

  test('a card that stays with both of them says so', async ({ page }) => {
    await open(page, 'preview', { set: with_((v) => ({ people: v.people.map((p) => (p.side === 'entering' ? { ...p, passes: 'both' as const } : p)) })) });
    await fill(page);
    await look(page);
    await expect(page.locator('[data-person=p9]')).toContainText('נשאר אצל שניהם');
    await expect(page.locator('[data-notes]')).toHaveCount(0);
  });
});

test.describe('CUSTOMERS-2790 an account that is there already', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'what is shown does not depend on the size'));
  /** The next customer has an account on the electricity meter already, and the water account was paused by a person. */
  const there = with_((v) => ({
    accounts: v.accounts.map((a) => (a.medium === 'energy'
      ? { ...a, opens: null, continues: { account_id: 'a-his', name: 'חשמל של עומר', first_period_start: '2026-12-18', auto_mode: 'draft' as const } } : { ...a, paused: true, final: null, opens: null })),
    missing: [
      issue('account_continues', { medium: 'energy', account_id: 'a-his' }), issue('account_paused', { medium: 'water', account_id: 'a-w412' }),
      issue('draft_waits', { medium: 'energy', account_id: 'a-e412', bill_id: 'b-old', days: { from: '2026-11-01', to: '2026-11-30', days: 30 } }),
    ],
  }));
  const lack = async (page: Page, code: string) => {
    const row = page.locator('[data-missing]', { hasText: `משפט השרת על ${code}` });
    for (let i = 0; i < 3 && !(await row.count()); i += 1) await page.locator('[data-pager=lacks]').getByRole('button').last().click();
    return row;
  };

  test('it goes on and no second one is opened; a paused one is closed without a bill', async ({ page }) => {
    await open(page, 'preview', { set: there });
    await fill(page);
    await look(page);
    const his = page.locator('[data-continues=a-his]');
    await expect(his).toContainText('חשמל של עומר');
    await expect(his).toContainText('ממשיך עם קבוצת המונים הקיימת');
    await expect(his).toContainText('18.12.2026');
    await expect(page.locator('[data-opens]')).toHaveCount(0);
    await expect(page.locator('section', { has: his })).not.toContainText('קבוצות מונים חדשות');
    await expect(page.locator('[data-final=a-w412]')).toContainText('מושהית. נסגרת בלי חשבון סופי');
    await expect(page.locator('customer-turnover-dialog sw-dialog [slot=footer]'), 'what the approval makes').not.toContainText('קבוצת מוני חשמל');
  });

  test('each of them can be opened from its sentence, and checked again', async ({ page }) => {
    const m = await open(page, 'preview', { set: there });
    await fill(page);
    await look(page);
    await expect((await lack(page, 'account_continues')).locator('a')).toHaveAttribute('href', '#/infra/electricity/accounts/a-his');
    await expect((await lack(page, 'account_paused')).locator('a')).toHaveAttribute('href', '#/infra/water/accounts/a-w412');
    const draft = await lack(page, 'draft_waits');
    await expect(draft.locator('a')).toHaveAttribute('href', '#/infra/electricity/bills/b-old');
    await expect(draft.locator('a')).toHaveText('לטיוטה');
    await draft.locator('[data-again]').click();
    await expect.poll(() => calls(m, 'preview').length).toBe(2);
  });

  for (const code of ['account_in_the_way', 'counted_twice']) {
    test(`${code}: the account is opened from here, and the same choices are checked again`, async ({ page }) => {
      await open(page, 'preview', { set: with_(() => ({ blockers: [issue(code, { medium: 'water', account_id: 'a-his' })] })) });
      await fill(page);
      await look(page);
      const row = page.locator(`[data-blocker=${code}]`);
      await expect(row.locator('a')).toHaveAttribute('href', '#/infra/water/accounts/a-his');
      await expect(row.locator('[data-again]')).toBeVisible();
      await expect(approve(page)).toBeDisabled();
    });
  }
});

test.describe('CUSTOMERS-2790 where the reader is', () => {
  test('a refusal is brought to the reader, wherever the pressed key was', async ({ page }) => {
    await open(page, 'preview', { set: (m) => { m.fail['preview'] = { status: 503, code: 'busy', user_message: 'השרת עסוק' }; } });
    await fill(page);
    await page.locator('[data-look]').click();
    await expect(page.locator('[data-refusal]')).toBeFocused();
    await expect(page.locator('[data-refusal]')).toBeInViewport({ ratio: 1 });
  });

  test('a key that is gone with its press leaves the reader in the step, not at the top of the page', async ({ page }) => {
    await open(page);
    await fill(page);
    await look(page);
    await approve(page).click();
    await expect(stage(page, 'saved')).toBeVisible();
    const inside = () => page.evaluate(() => {
      let a: Element | null = document.activeElement;
      for (; a?.shadowRoot?.activeElement; a = a.shadowRoot.activeElement);
      return !!a && a !== document.body;
    });
    await page.locator('[data-undo]').click();
    await expect(page.locator('[data-undo-ask]')).toBeVisible();
    await expect.poll(inside, 'the question took the place of the key').toBe(true);
    await page.locator('[data-undo-no]').click();
    await expect(page.locator('[data-undo]')).toBeVisible();
    await expect.poll(inside).toBe(true);
  });
});

test.describe('the action', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'what is sent does not depend on the size'));

  test('choose, look, approve: what is sent, what is told, and the one undo', async ({ page }) => {
    const m = await open(page);
    await expect(page.locator('[data-field=ends]')).toHaveValue('2026-12-21');
    await page.locator('[data-field=ends]').fill('2026-12-15');
    await expect(page.locator('[data-field=starts]'), 'the first day follows until it is chosen').toHaveValue('2026-12-16');
    await fill(page);
    await expect(page.locator('[data-field=name]'), 'the resident who enters names the new customer').toHaveValue('עומר דגן');
    await expect(page.locator('[data-gap]')).toContainText('יומיים ריקים');
    await page.locator('[data-field=phone]').fill('050-555-0186');
    await look(page);
    const ask = { holding_id: 'h412', ends_on: '2026-12-15', starts_on: '2026-12-18', next: { name: 'עומר דגן', kind: 'person', phone: '050-555-0186', contacts: ['p9'], resident: {} } };
    expect(lastBody(m, 'preview')).toEqual(ask);
    await expect(page.locator('[data-over] .gap')).toHaveAttribute('data-days', '2');
    await expect(page.locator('[data-final=a-e412]')).toContainText('206.30');
    await expect(page.locator('[data-final=a-e412] .tag')).toHaveText('טיוטה');
    await expect(page.locator('[data-permanent]')).toContainText('ינותקו מהאפליקציה');
    await expect(page.locator('[data-person=p9]')).toHaveAttribute('data-action', 'start');
    await approve(page).click();
    await expect(stage(page, 'saved')).toBeVisible();
    const { plan, accept_missing: accepted, client_request_id: id, ...rest } = lastBody<TurnoverSaveAsk>(m, 'save');
    expect(rest).toEqual(ask);
    expect([plan.length, accepted, /^[\w-]{8,80}$/.test(id)]).toEqual([64, false, true]);
    await expect(page.locator('[data-bill=new-a-e412] a')).toHaveAttribute('href', '#/infra/electricity/bills/new-a-e412');
    await expect(page.locator('[data-bill=new-a-w412] a')).toHaveAttribute('href', '#/infra/water/bills/new-a-w412');
    await page.locator('[data-undo]').click();
    expect(calls(m, 'undo'), 'one more press is asked for').toHaveLength(0);
    await expect(page.locator('[data-undo-ask]')).toContainText('ינותקו מהאפליקציה');
    await page.locator('[data-undo-yes]').click();
    await expect(page.locator('[data-undone]')).toContainText('נועה ברקת');
    const made = await page.evaluate(() => (window as unknown as { made: { kind: string }[] }).made.map((x) => x.kind));
    expect(made).toEqual(['saved', 'undone']);
  });

  test('what another form typed is there, is sent, and goes back untouched when nothing was saved', async ({ page }) => {
    const m = await open(page, 'preview', { address: turnoverFrom({ name: 'עומר דגן', phone: '050-555-0186', starts: '2026-12-18' }) });
    await expect(page.locator('[data-field=name]')).toHaveValue('עומר דגן');
    await expect(page.locator('[data-field=phone]')).toHaveValue('050-555-0186');
    await expect(page.locator('[data-field=starts]')).toHaveValue('2026-12-18');
    await expect(page.locator('[data-field=ends]'), 'the day before').toHaveValue('2026-12-17');
    await page.locator('[data-field=ends]').fill('2026-12-15');
    await expect(page.locator('[data-field=starts]'), 'a day that was typed does not follow').toHaveValue('2026-12-18');
    await look(page);
    expect(lastBody(m, 'preview')).toEqual({ holding_id: 'h412', ends_on: '2026-12-15', starts_on: '2026-12-18', next: { name: 'עומר דגן', kind: 'person', phone: '050-555-0186', contacts: [], resident: {} } });
    await page.locator('[data-back]').click();
    await page.locator('[data-shut]').click();
    await expect(page.locator('customer-turnover-dialog sw-dialog[data-phase]')).toHaveCount(0);
    expect(await page.evaluate(() => (window as unknown as { made: unknown[] }).made), 'closing tells of nothing done').toEqual([]);
  });

  test('a double press on the preview key approves nothing', async ({ page }) => {
    const m = await open(page);
    await fill(page);
    await page.locator('[data-look]').dblclick();
    await expect(stage(page, 'preview')).toBeVisible();
    await page.waitForTimeout(300);
    expect(calls(m, 'save')).toHaveLength(0);
  });

  test('a place that stays empty: no next customer is sent', async ({ page }) => {
    const m = await open(page);
    await page.getByRole('button', { name: 'היחידה נשארת ריקה' }).click();
    await expect(page.locator('[data-empty]')).toBeVisible();
    await expect(page.locator('[data-field=starts]')).toHaveCount(0);
    await look(page);
    expect(lastBody(m, 'preview')).toEqual({ holding_id: 'h412', ends_on: '2026-12-21' });
    await expect(approve(page)).toContainText('אישור העזיבה');
    await expect(page.locator('[data-opens]')).toHaveCount(0);
  });

  test('CUSTOMERS-2790 a place without accounts: nothing is called a draft, and nothing is said to be opened', async ({ page }) => {
    await open(page, 'preview', { set: with_(() => ({ accounts: [] })) });
    await fill(page);
    await look(page);
    await expect(stage(page, 'preview')).toContainText('אין ללקוח קבוצות מונים במקום הזה.');
    await expect(stage(page, 'preview').locator('.hd', { hasText: 'חשבון סופי' }).locator('.tag')).toHaveCount(0);
    await approve(page).click();
    await expect(stage(page, 'saved')).toContainText('לא נפתחת קבוצת מונים חדשה.');
    await expect(stage(page, 'saved')).not.toContainText('קבוצות המונים שנפתחו');
  });

  test('a customer that exists is found and chosen; who leaves is not offered', async ({ page }) => {
    const m = await open(page);
    await page.getByRole('button', { name: 'לקוח קיים' }).click();
    await expect(page.locator('[data-customer=c5]')).toBeVisible();
    await expect(page.locator('.choice[data-customer=c2]')).toHaveCount(0);
    await page.locator('[data-look]').click();
    await expect(page.locator('customer-turnover-dialog .err')).toHaveText('בחרו לקוח מהרשימה.');
    await expect(page.locator('customer-turnover-dialog [data-find] input'), 'and the reader stands where it is mended').toBeFocused();
    await page.locator('[data-find] input').fill('1091');
    await expect(page.locator('.choice[data-customer]')).toHaveCount(1);
    await page.locator('[data-customer=c9]').click();
    await look(page);
    expect(lastBody<{ next: unknown }>(m, 'preview').next).toEqual({ customer_id: 'c9', contacts: [], resident: {} });
    expect(calls(m, 'customers'), 'the search never leaves the screen').toHaveLength(1);
  });

  test('what is not filled in is said at its field, and nothing is asked', async ({ page }) => {
    const m = await open(page);
    await page.locator('[data-field=starts]').fill('2026-12-20');
    await page.locator('[data-look]').click();
    await expect(page.locator('customer-turnover-dialog .err')).toHaveText(['היום הראשון חייב להיות אחרי היום האחרון.', 'חובה למלא שם.']);
    await expect(page.locator('[data-field=starts]'), 'the first of them has the focus').toBeFocused();
    await expect(page.locator('[data-field=starts]')).toHaveAccessibleDescription('היום הראשון חייב להיות אחרי היום האחרון.');
    await expect(page.locator('[data-field=name]')).toHaveAccessibleDescription('חובה למלא שם.');
    expect(calls(m, 'preview')).toHaveLength(0);
  });

  test('somebody of the leaving side can stay, and an account can stay behind', async ({ page }) => {
    const m = await open(page);
    await fill(page);
    await look(page);
    await page.locator('[data-person-flip=p2]').click();
    await expect.poll(() => lastBody<{ leaving?: string[] }>(m, 'preview').leaving).toEqual(['p1']);
    await page.locator('[data-account=a-w412]').click();
    await expect.poll(() => lastBody<{ accounts?: unknown }>(m, 'preview').accounts).toEqual([{ medium: 'energy', id: 'a-e412' }]);
    await expect(page.locator('[data-final=a-w412]')).toContainText('נשאר אצל הלקוח היוצא');
  });

  test('the same customer is asked about: one of them, or another person', async ({ page }) => {
    const same = [{ id: 'c5', energy_customer_id: 'e-c5', name: 'אופק מזור', reasons: ['phone'] }];
    const m = await open(page, 'preview', { set: with_((v) => (v.next?.id || v.next?.name === 'נבדק' ? {} : { same, blockers: [issue('customer_same')] })) });
    await fill(page);
    await look(page);
    await expect(page.locator('[data-same-question]')).toBeVisible();
    await page.locator('[data-other]').click();
    await expect.poll(() => lastBody<{ next: { not_same?: string[] } }>(m, 'preview').next.not_same).toEqual(['c5']);
    await expect(page.locator('[data-same-question]')).toBeVisible();
    await page.locator('customer-same-dialog button[data-same]').click();
    await expect.poll(() => lastBody<{ next: unknown }>(m, 'preview').next).toEqual({ customer_id: 'c5', contacts: ['p9'], resident: {} });
    await expect(approve(page)).toBeEnabled();
  });

  test('who left before: only who enters is open, and the leaving can be undone', async ({ page }) => {
    const m = await open(page, 'preview', { set: (x) => {
      const card = x.source.card.bind(x.source);
      x.source.card = async (id) => { const c = await card(id); return { ...c, holdings: c.holdings.map((h) => ({ ...h, running: false, ends_on: '2026-12-10' })) }; };
      x.source.list = async () => [{ ...(await x.source.save('c2', { holding_id: 'h412', ends_on: '2026-12-10', plan: '', accept_missing: false, client_request_id: 'x' })), starts_on: null }];
    } });
    await expect(page.locator('[data-field=ends]')).toBeDisabled();
    await expect(page.getByRole('button', { name: 'היחידה נשארת ריקה' })).toHaveCount(0);
    await page.locator('[data-made]').click();
    await expect(page.locator('[data-undo]')).toBeVisible();
    await page.locator('button[data-enter]').click();
    await page.locator('[data-field=name]').fill('עומר דגן');
    await look(page);
    expect(lastBody(m, 'preview')).toEqual({ holding_id: 'h412', starts_on: TODAY, next: { name: 'עומר דגן', kind: 'person', contacts: [], resident: {} } });
  });
});

test('who left before has his final bill already: the end does not say that none was made', async ({ page }) => {
  const m = await open(page, 'preview', { set: (x) => {
    const [preview, save] = [x.source.preview.bind(x.source), x.source.save.bind(x.source)];
    x.source.preview = async (id, ask) => { const v = await preview(id, ask); return { ...v, accounts: v.accounts.map((a) => ({ ...a, final: a.final && { ...a.final, bill_id: `b-${a.id}` } })) }; };
    x.source.save = async (id, ask) => ({ ...(await save(id, ask)), finals: [] });
  } });
  await fill(page);
  await look(page);
  await approve(page).click();
  const end = page.locator('[data-stage=saved]');
  await expect(end).toContainText('החשבון הסופי כבר קיים.');
  await expect(end).not.toContainText('לא נוצר חשבון סופי');
  expect(calls(m, 'save')).toHaveLength(1);
});

test.describe('while the server is asked to write, nothing in the window can be pressed: it could leave the window, or ask for something else', () => {
  /** What can be pressed now, by its words. Turning a page of a list changes nothing, and a link that opens beside the window leaves it as it is. */
  const pressable = (page: Page) => page.locator('customer-turnover-dialog').locator('[data-stage] button:enabled, [data-stage] a[href]:not([target]), .foot button:enabled, .foot a[href]:not([target])')
    .evaluateAll((all) => all.filter((e) => !e.matches('[data-pager-next], [data-pager-prev]')).map((e) => e.getAttribute('aria-label') ?? e.textContent?.trim() ?? ''));
  const held = () => {
    let answer = () => {};
    return { wait: new Promise<void>((done) => (answer = done)), answer: () => answer() };
  };

  test('a save, with a reading that is missing', async ({ page }) => {
    const m = await open(page, 'missing');
    await fill(page);
    await look(page);
    await page.locator('[data-accept]').click();
    await expect(page.locator('[data-manual]').first()).toBeVisible();
    const { wait, answer } = held();
    m.hold.save = wait;
    await approve(page).click();
    await expect(approve(page)).toContainText('שומרים...');
    expect(await pressable(page)).toEqual([]);
    answer();
    await expect(stage(page, 'saved')).toBeVisible();
  });

  test('an undo, from a place that stayed empty', async ({ page }) => {
    const m = await open(page);
    await page.getByRole('button', { name: 'היחידה נשארת ריקה' }).click();
    await look(page);
    await approve(page).click();
    await page.locator('[data-undo]').click();
    await expect(page.locator('button[data-enter]')).toBeEnabled();
    await expect(page.locator('[data-bill] a').first()).toBeVisible();
    const { wait, answer } = held();
    m.hold.undo = wait;
    await page.locator('[data-undo-yes]').click();
    await expect(page.locator('[data-undo-yes]')).toBeDisabled();
    expect(await pressable(page)).toEqual([]);
    answer();
    await expect(page.locator('[data-undone]')).toBeVisible();
  });
});

test.describe('TURNOVER-HOUR-AND-CARD-2800 the resident card of who enters', () => {
  const next = (m: TurnoverMock) => lastBody<{ next: { resident?: unknown } }>(m, 'preview').next.resident;
  const enter = async (page: Page, phone = '050-555-0186', name = 'גל לדוגמה') => {
    await page.locator('[data-field=ends]').fill('2026-12-15');
    await page.locator('[data-field=starts]').fill('2026-12-18');
    await page.locator('[data-field=name]').fill(name);
    await page.locator('[data-field=phone]').fill(phone);
    await look(page);
  };
  const box = (page: Page) => page.locator('[data-card]').getByRole('checkbox');

  test('it is proposed and said, with the day the phone opens; one press says no, another says yes', async ({ page }) => {
    const m = await open(page);
    await enter(page);
    const row = page.locator('[data-card]');
    await expect(row).toHaveAttribute('data-card', 'make');
    await expect(row).toContainText('גל לדוגמה');
    await expect(row.locator('.said')).toHaveText('אפשר להתחבר לאפליקציה עם הטלפון הזה מ־18.12.2026');
    await expect(box(page)).toBeChecked();
    await expect(page.locator('.foot .sum')).toContainText('כרטיס דייר');
    await expect(page.locator('[data-accept]'), 'nothing has to be confirmed').toHaveCount(0);
    await box(page).click();
    await expect.poll(() => next(m)).toEqual({ make: false });
    await expect(row).toHaveAttribute('data-card', 'none');
    await expect(page.locator('.foot .sum')).not.toContainText('כרטיס דייר');
    await expect(approve(page)).toBeEnabled();
    await box(page).click();
    await expect.poll(() => next(m)).toEqual({});
    await expect(row).toHaveAttribute('data-card', 'make');
    await approve(page).click();
    await expect(stage(page, 'saved')).toBeVisible();
    expect(lastBody<{ next: { resident: unknown } }>(m, 'save').next.resident).toEqual({});
  });

  test('without a telephone it says that there is no app', async ({ page }) => {
    await open(page);
    await enter(page, '');
    await expect(page.locator('[data-card] .said')).toHaveText('בלי טלפון, ולכן בלי אפליקציה');
  });

  test('a card that is there already: the same person, back again, or no card', async ({ page }) => {
    const m = await open(page);
    await enter(page, '050-555-0199');
    const row = page.locator('[data-missing=same-p7]');
    await expect(row).toContainText('רוני שדה');
    await expect(row, 'and where they live').toContainText('דירה 305');
    await expect(page.locator('[data-card]')).toHaveCount(0);
    await expect(approve(page)).toBeDisabled();
    await row.locator('[data-same-card]').click();
    await expect.poll(() => next(m)).toEqual({ card_id: 'p7' });
    await expect(page.locator('[data-person=p7]')).toContainText('היחידה נוספת לכרטיס ב־18.12.2026');
    await expect(row).toHaveCount(0);
    await expect(approve(page)).toBeEnabled();
    await page.locator('[data-unlink=p7]').click();
    await expect.poll(() => next(m)).toEqual({});
    await row.locator('[data-no-card]').click();
    await expect.poll(() => next(m)).toEqual({ make: false });
    await expect(row).toHaveCount(0);
    await expect(approve(page)).toBeEnabled();
  });

  test('a card that was recognised is forgotten when somebody else enters', async ({ page }) => {
    const m = await open(page);
    await enter(page, '050-555-0199');
    await page.locator('[data-same-card]').click();
    await expect.poll(() => next(m)).toEqual({ card_id: 'p7' });
    await page.locator('[data-back]').click();
    await page.locator('[data-field=phone]').fill('050-555-0186');
    await look(page);
    expect(next(m)).toEqual({});
  });

  test('a business gets a card only for the contact person that was typed', async ({ page }) => {
    const m = await open(page);
    await page.locator('customer-turnover-dialog').getByRole('button', { name: 'עסק', exact: true }).click();
    await expect(page.locator('[data-field=contact]')).toBeVisible();
    await enter(page, '050-555-0186', 'חנות לדוגמה');
    await expect(page.locator('[data-card]')).toHaveCount(0);
    expect(next(m)).toEqual({});
    await page.locator('[data-back]').click();
    await page.locator('[data-field=contact]').fill('טל לדוגמה');
    await look(page);
    expect(next(m)).toEqual({ name: 'טל לדוגמה' });
    await expect(page.locator('[data-card=make]')).toContainText('טל לדוגמה');
  });

  test('a resident who was chosen is the person himself: no second card', async ({ page }) => {
    await open(page);
    await fill(page);
    await look(page);
    await expect(page.locator('[data-person=p9]')).toBeVisible();
    await expect(page.locator('[data-card]')).toHaveCount(0);
  });
});

test.describe('every code of the contract', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'the codes do not depend on the size'));

  for (const code of [...codesOf('blockers'), 'something_of_next_year']) {
    test(`blocker ${code}: the approval is locked, the sentence and what to do are there`, async ({ page }) => {
      await open(page, 'preview', { set: with_(() => ({ blockers: [issue(code, { medium: 'water', bill_id: 'b-1', account_id: 'a-w412' })] })) });
      await fill(page);
      await look(page);
      const row = page.locator(`[data-blocker=${code}]`);
      await expect(row).toContainText(`משפט השרת על ${code}`);
      await expect(row.locator('.do')).not.toBeEmpty();
      await expect(approve(page)).toBeDisabled();
      const links = await row.locator('a').evaluateAll((all) => all.map((a) => a.getAttribute('href')));
      expect(links, 'only a bill that can be cancelled, or an account that can be corrected, is opened from here').toEqual(/^(billed|draft|correction)_after$/.test(code) ? ['#/infra/water/bills/b-1'] : /^((account|bill)_failed|account_in_the_way|counted_twice)$/.test(code) ? ['#/infra/water/accounts/a-w412'] : []);
      if (code === 'choose_accounts') await expect(page.locator('[data-account]')).toHaveCount(2);
      if (code === 'something_of_next_year') {
        await row.getByRole('button').click();
        await expect(stage(page, 'choose')).toBeVisible();
      }
    });
  }

  test('after an issued bill was cancelled the same choices are checked again', async ({ page }) => {
    let there = true;
    const m = await open(page, 'preview', { set: with_(() => (there ? { blockers: [issue('billed_after', { medium: 'energy', bill_id: 'b-1', days: { from: '2026-12-01', to: '2026-12-31', days: 31 } })] } : {})) });
    await fill(page);
    await look(page);
    await expect(approve(page)).toBeDisabled();
    there = false;
    await page.locator('[data-again]').click();
    await expect(page.locator('[data-blocker]')).toHaveCount(0);
    await expect(approve(page)).toBeEnabled();
    expect(calls(m, 'preview')[1]?.body).toEqual(calls(m, 'preview')[0]?.body);
  });

  test('a draft over the last day is opened from its sentence, deleted there, and checked again', async ({ page }) => {
    let there = true;
    await open(page, 'preview', { set: with_(() => (there ? { blockers: [issue('correction_after', { medium: 'energy', account_id: 'a-e412', bill_id: 'b-fix', days: { from: '2026-12-01', to: '2026-12-31', days: 31 } })] } : {})) });
    await fill(page);
    await look(page);
    const row = page.locator('[data-blocker=correction_after]');
    await expect(row.locator('.do')).toHaveText('מחקו את הטיוטה ובדקו שוב, או בחרו יום אחר.');
    await expect(row.getByRole('link', { name: 'לטיוטה' })).toHaveAttribute('href', '#/infra/electricity/bills/b-fix');
    await expect(approve(page)).toBeDisabled();
    there = false;
    await row.locator('[data-again]').click();
    await expect(page.locator('[data-blocker]')).toHaveCount(0);
    await expect(approve(page)).toBeEnabled();
  });

  test('a bill that was paid: another day is the only way', async ({ page }) => {
    await open(page, 'preview', { set: with_((v) => (v.ends_on < '2026-12-20' ? { blockers: [issue('paid_after', { medium: 'energy', account_id: 'a-e412', bill_id: 'b-1' })] } : {})) });
    await fill(page);
    await look(page);
    const row = page.locator('[data-blocker=paid_after]');
    await expect(row.locator('a, button')).toHaveCount(1);
    await row.locator('[data-fix=dates]').click();
    await expect(page.locator('[data-field=name]'), 'the rest of the choices stay').toHaveValue('עומר דגן');
    await page.locator('[data-field=ends]').fill('2026-12-20');
    await page.locator('[data-field=starts]').fill('2026-12-21');
    await look(page);
    await expect(approve(page)).toBeEnabled();
  });

  for (const code of [...codesOf('missing'), 'something_of_next_year']) {
    test(`missing ${code}: it waits for its own confirmation`, async ({ page }) => {
      const m = await open(page, 'preview', { set: with_(() => ({ missing: [issue(code, code === 'resident_unlinked' ? { card_id: 'p8' } : { medium: 'energy', account_id: 'a-e412' })] })) });
      await fill(page);
      await look(page);
      await expect(page.locator('[data-missing]')).toContainText(`משפט השרת על ${code}`);
      await expect(approve(page)).toBeDisabled();
      await page.locator('[data-accept]').click();
      await approve(page).click();
      await expect(stage(page, 'saved')).toBeVisible();
      expect(lastBody<TurnoverSaveAsk>(m, 'save').accept_missing).toBe(true);
    });
  }

  for (const code of [...codesOf('permanent'), 'something_of_next_year']) {
    test(`permanent ${code}: it is said before the approval`, async ({ page }) => {
      await open(page, 'preview', { set: with_(() => ({ permanent: [issue(code)] })) });
      await fill(page);
      await look(page);
      await expect(page.locator('[data-permanent]')).toContainText(`משפט השרת על ${code}`);
      await expect(approve(page)).toBeEnabled();
    });
  }

  for (const code of ['bill_issued', 'changed_since', 'not_allowed', 'other_card', 'something_of_next_year']) {
    test(`undo.why ${code}: no undo is offered, and why is said`, async ({ page }) => {
      const m = await open(page);
      const save = m.source.save.bind(m.source);
      m.source.save = async (id, ask): Promise<Turnover> => ({ ...(await save(id, ask)), undo: { possible: false, why: [issue(code)], permanent: [] } });
      await fill(page);
      await look(page);
      await approve(page).click();
      await expect(page.locator('[data-kept]')).toContainText(`משפט השרת על ${code}`);
      await expect(page.locator('[data-undo]')).toHaveCount(0);
    });
  }

  for (const code of ['turnover_changed', 'turnover_blocked', 'turnover_missing', 'customer_same', 'request_reused']) {
    test(`the save answers ${code}: the reason, and a new preview with a new request`, async ({ page }) => {
      const m = await open(page, 'missing');
      await fill(page);
      await look(page);
      await page.locator('[data-accept]').click();
      m.fail.save = { status: 409, code, user_message: `נדחה: ${code}`, details: { blockers: [], missing: [], same: [] } };
      await approve(page).click();
      await expect(page.locator('[data-refusal]')).toContainText(`נדחה: ${code}`);
      await expect.poll(() => calls(m, 'preview').length).toBe(2);
      await expect(approve(page), 'what was accepted belonged to the preview before').toBeDisabled();
      await page.locator('[data-accept]').click();
      await approve(page).click();
      await expect(stage(page, 'saved')).toBeVisible();
      const ids = calls(m, 'save').map((s) => (s.body as TurnoverSaveAsk).client_request_id);
      expect(new Set(ids).size).toBe(2);
    });
  }

  test('a rule of a resident card refuses: its text is shown and the choices stay', async ({ page }) => {
    const m = await open(page);
    await fill(page);
    await look(page);
    m.fail.save = { status: 409, code: 'tenants_last_manager', user_message: 'כלל של כרטיס הדייר' };
    await approve(page).click();
    await expect(page.locator('[data-refusal]')).toContainText('כלל של כרטיס הדייר');
    expect(calls(m, 'preview')).toHaveLength(1);
    await page.locator('[data-back]').click();
    await expect(page.locator('[data-field=name]')).toHaveValue('עומר דגן');
    await expect(page.locator('[data-field=starts]')).toHaveValue('2026-12-18');
  });

  test('a save without an answer is sent again as the same request', async ({ page }) => {
    const m = await open(page);
    await fill(page);
    await look(page);
    m.fail.save = { status: 503, code: 'busy', user_message: 'השרת עסוק' };
    await approve(page).click();
    await expect(page.locator('[data-refusal]')).toContainText('השרת עסוק');
    await approve(page).click();
    await expect(stage(page, 'saved')).toBeVisible();
    const ids = calls(m, 'save').map((s) => (s.body as TurnoverSaveAsk).client_request_id);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(1);
  });

  test('the undo is refused: what stands in the way', async ({ page }) => {
    const m = await open(page);
    await fill(page);
    await look(page);
    await approve(page).click();
    m.fail.undo = { status: 409, code: 'turnover_kept', user_message: 'אי אפשר לבטל', details: { why: [issue('bill_issued')] } };
    await page.locator('[data-undo]').click();
    await page.locator('[data-undo-yes]').click();
    await expect(page.locator('[data-kept]')).toContainText('משפט השרת על bill_issued');
  });
});

test.describe('the days of who entered that no automatic run makes', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'what is sent does not depend on the size'));
  const DAYS = { from: '2026-10-18', to: '2026-11-30', days: 44 };
  const told = (m: TurnoverMock, more: { id?: string } = {}) => {
    with_(() => ({ missing: [issue('first_bill_by_hand', { medium: 'water', account_id: 'a-w412', days: DAYS })] }))(m);
    const [list, holders] = [m.source.list.bind(m.source), m.source.holders.bind(m.source)];
    m.source.holders = async (unit) => [...(await holders(unit)), { id: 'c-new', kind: 'person', name: 'עומר דגן', revision: 1, billing: null }];
    m.source.list = async (id) => (id !== 'c-new' ? list(id) : (await list('c2')).map((t): Turnover => ({
      ...t, id: more.id ?? t.id, side: 'entering', finals: [],
      opened: [{ medium: 'water', account_id: 'w-new', name: 'מים - 412', first_period_start: '2026-10-18', existing: false, by_hand: DAYS }, { medium: 'energy', account_id: 'e-new', name: 'חשמל - 412', first_period_start: '2026-10-18', existing: false, by_hand: null }],
    })));
  };
  const save = async (page: Page) => {
    await fill(page);
    await look(page);
    await page.locator('[data-accept]').click();
    await approve(page).click();
    await expect(stage(page, 'saved')).toBeVisible();
  };

  test('a draft for exactly these days, of this account, and the way to it', async ({ page }) => {
    const m = await open(page, 'preview', { set: told });
    await save(page);
    const row = page.locator('[data-by-hand]');
    await expect(row).toHaveCount(1);
    await expect(row).toContainText('18.10.2026 עד 30.11.2026');
    const asked = page.waitForRequest(/\/infra\/water\/accounts\/w-new\/bills$/);
    await row.locator('[data-make-bill]').click();
    expect(((await asked).postDataJSON() as { period: unknown }).period).toEqual({ from: DAYS.from, to: DAYS.to });
    await expect(row.locator('[data-hand-bill]')).toHaveAttribute('href', '#/infra/water/bills/hand-w-new');
    expect(calls(m, 'bill')).toHaveLength(1);
  });

  const said = (page: Page) => page.evaluate(() => (window as unknown as { made: { kind: string; turnover?: Turnover }[] }).made.map((x) => [x.kind, x.turnover?.next ?? null]));

  test('whoever opened the dialog is told once, with the customer who entered', async ({ page }) => {
    await open(page, 'preview', { set: told });
    await save(page);
    await expect.poll(() => said(page)).toEqual([['saved', { id: 'c-new', name: 'עומר דגן' }]]);
    await page.locator('[data-shut]').click();
    expect(await said(page)).toHaveLength(1);
  });

  test('closed before it is known who entered: the save is still told, once', async ({ page }) => {
    await open(page, 'preview', { set: (m) => { told(m); m.source.holders = () => new Promise(() => undefined); } });
    await save(page);
    expect(await said(page)).toEqual([]);
    await page.locator('[data-shut]').click();
    expect(await said(page)).toEqual([['saved', null]]);
  });

  test('a refusal of the draft is said, and it can be tried again', async ({ page }) => {
    const m = await open(page, 'preview', { set: told });
    await save(page);
    m.fail.bill = { status: 409, code: 'draft_exists', user_message: 'כבר יש טיוטה' };
    await page.locator('[data-make-bill]').click();
    await expect(page.locator('[data-refusal]')).toContainText('כבר יש טיוטה');
    await expect(page.locator('[data-make-bill]')).toBeEnabled();
  });

  test('the days of another turnover are not shown; what the server said before the save stays', async ({ page }) => {
    await open(page, 'preview', { set: (m) => told(m, { id: 't-other' }) });
    await save(page);
    await expect(page.locator('[data-by-hand-said]')).toContainText('משפט השרת על first_bill_by_hand');
    await expect(page.locator('[data-by-hand]')).toHaveCount(0);
  });
});

test.describe('what is missing can be filled', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'what is sent does not depend on the size'));

  test('a resident who is nobody\'s stands beside the confirmation and is linked to who leaves', async ({ page }) => {
    const m = await open(page, 'missing');
    await fill(page);
    await look(page);
    const row = page.locator('[data-missing=p8]');
    await expect(row).toContainText('ליאור שחף');
    expect(await page.locator('[data-missing]').last().getAttribute('data-missing')).toBe('p8');
    await row.locator('[data-link=leaving]').click();
    await expect.poll(() => lastBody(m, 'link')).toEqual({ card_id: 'p8' });
    await expect(row).toHaveCount(0);
    await expect(page.locator('[data-missing]')).toHaveCount(1);
  });

  test('or enters with the next customer: nothing is saved before the approval', async ({ page }) => {
    const m = await open(page, 'missing');
    await fill(page);
    await look(page);
    await page.locator('[data-missing=p8] [data-link=entering]').click();
    await expect.poll(() => lastBody<{ next: { contacts: string[] } }>(m, 'preview').next.contacts).toEqual(['p9', 'p8']);
    await expect(page.locator('[data-missing=p8]')).toHaveCount(0);
    expect(calls(m, 'link')).toHaveLength(0);
  });

  test('a manual reading goes through the existing form, at the moment the server asked for, and the preview is asked again', async ({ page }) => {
    const m = await open(page, 'missing');
    await fill(page);
    await look(page);
    await page.route(/\/energy\/meters\/m-e412\/manual-readings/, (r) => {
      const dry = (r.request().postDataJSON() as { dry_run?: boolean }).dry_run;
      const reading = { id: 'r-1', read_at: '2026-12-18T00:00:00+02:00', value: '84212', unit: 'kWh', effect: 'none', effect_reason: 'no_system_value', message: 'נשמר', system_kwh: null, deviation_kwh: null, voided_at: null };
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(dry ? { reading } : { reading, log: { items: [reading], calibrations: [] } }) });
    });
    await page.locator('[data-manual=m-e412]').click();
    await expect(page.locator('[data-reading-when]')).toHaveValue('2026-12-18T00:00');
    await expect(page.locator('customer-turnover-dialog sw-dialog[data-phase]'), 'one dialog at a time').toHaveCount(0);
    await page.locator('[data-reading-value]').fill('84212');
    await page.locator('[data-reading-save]').click();
    await expect(stage(page, 'preview')).toBeVisible();
    await expect.poll(() => calls(m, 'preview').length).toBe(2);
    expect(lastBody<{ next: { name: string } }>(m, 'preview').next.name, 'the choices stayed').toBe('עומר דגן');
  });
});

test('on a phone each step starts at its top, and the way to what is missing stands beside the locked key', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile', 'a wide screen shows it all');
  await open(page, 'missing');
  await fill(page);
  await look(page);
  await expect(page.locator('[data-over]'), 'the first thing of the step').toBeInViewport({ ratio: 1 });
  await expect(page.locator('[data-accept]')).not.toBeInViewport();
  const way = page.locator('[data-waits]');
  await expect(way).toContainText('חסרים 2 דברים');
  await way.click();
  await expect(page.locator('[data-accept]')).toBeInViewport({ ratio: 1 });
  await page.locator('[data-accept]').click();
  await expect(way).toHaveCount(0);
  await expect(approve(page)).toBeEnabled();
});

test.describe('the states', () => {
  test('loading, then a failure with one more try', async ({ page }) => {
    let go = () => {};
    const m = await open(page, 'preview', { phase: 'loading', set: (x) => { x.hold.card = new Promise<void>((r) => (go = r)); x.fail.card = { status: 500, code: 'internal', user_message: 'תקלה בשרת' }; } });
    await expect(page.locator('[data-loading]')).toBeVisible();
    go();
    await expect(stage(page, 'error')).toContainText('תקלה בשרת', { timeout: 20_000 });
    await page.getByRole('button', { name: 'לנסות שוב' }).click();
    await expect(stage(page, 'choose')).toBeVisible();
    expect(calls(m, 'card')).toHaveLength(2);
  });

  test('a stay the server does not let this person turn over: it is said, and no preview is asked', async ({ page }) => {
    const m = await open(page, 'preview', { phase: 'forbidden', set: (x) => {
      const card = x.source.card.bind(x.source);
      x.source.card = async (id) => { const c = await card(id); return { ...c, ...(c.may ? { may: { ...c.may, turns: [] } } : {}) }; };
    } });
    await expect(page.locator('[data-forbidden]')).toBeVisible();
    expect(calls(m, 'preview')).toHaveLength(0);
    expect(calls(m, 'save')).toHaveLength(0);
  });

  test('the server says no (another building)', async ({ page }) => {
    await open(page, 'preview', { phase: '', set: (x) => (x.fail.card = { status: 403, code: 'forbidden', user_message: 'אין לך הרשאה' }) });
    await expect(stage(page, 'forbidden')).toBeVisible();
  });

  test('two customers in one unit: which of them is replaced, and who stays', async ({ page }) => {
    await open(page, 'preview', { set: (x) => {
      const holders = x.source.holders.bind(x.source);
      x.source.holders = async (unit) => [{ id: 'c9', kind: 'person', name: 'רועי אשכול', revision: 1, billing: null }, ...(await holders(unit))];
    } });
    await expect(page.locator('[data-others]')).toHaveText('מתחלף כאן רק הלקוח \u2068נועה ברקת\u2069. ביחידה נשארים גם: \u2068רועי אשכול\u2069.');
  });

  test('one customer in the unit: nothing is said about others, also when they cannot be read', async ({ page }) => {
    const m = await open(page, 'preview', { set: (x) => (x.fail.holders = { status: 403, code: 'forbidden', user_message: 'אין לך הרשאה' }) });
    await expect.poll(() => calls(m, 'holders').length).toBe(1);
    await expect(page.locator('[data-others]')).toHaveCount(0);
    await expect(page.locator('[data-refusal]')).toHaveCount(0);
  });

  test('opened from a unit of a customer who holds the whole floor: it is said, and only the floor can be chosen', async ({ page }) => {
    const m = await open(page, 'preview', { phase: 'nowhere', set: (x) => {
      const card = x.source.card.bind(x.source);
      x.source.card = async (id) => { const c = await card(id); return { ...c, holdings: c.holdings.map((h) => ({ ...h, unit_id: null, label: null, kind: null, floor_id: 'f4' })) }; };
    } });
    await expect(stage(page, 'nowhere')).toContainText('ההחלפה אפשרית רק לכל הקומה');
    expect(calls(m, 'preview')).toHaveLength(0);
    await stage(page, 'nowhere').locator('sw-dropdown').click();
    await page.getByText('כל הקומה: קומה 4 · מגדל האלה').last().click();
    await expect(page.locator('[data-whole]')).toBeVisible();
    await expect(page.getByRole('button', { name: 'הקומה נשארת ריקה' })).toBeVisible();
  });

  test('the server says that the floor is held as one: its sentence is shown and the choices stay', async ({ page }) => {
    const m = await open(page);
    await fill(page);
    m.fail.preview = { status: 409, code: 'customer_holds_floor', user_message: 'הלקוח מחזיק בכל הקומה. החלפת לקוח אפשרית כרגע רק לכל הקומה.' };
    await page.locator('[data-look]').click();
    await expect(page.locator('[data-refusal]')).toContainText('הלקוח מחזיק בכל הקומה');
    await expect(stage(page, 'choose')).toBeVisible();
    await expect(page.locator('[data-field=name]')).toHaveValue('עומר דגן');
  });

  test('a customer who does not hold this unit: the places are offered, none is guessed', async ({ page }) => {
    await open(page, 'preview', { phase: 'nowhere', set: (x) => {
      const card = x.source.card.bind(x.source);
      x.source.card = async (id) => { const c = await card(id); return { ...c, holdings: c.holdings.map((h) => ({ ...h, unit_id: 'u-other' })) }; };
    } });
    await expect(stage(page, 'nowhere').locator('sw-dropdown')).toBeVisible();
    await expect(page.locator('button[data-look]')).toHaveCount(0);
  });
});

for (const lang of ['he', 'en'] as const) {
  for (const state of ['preview', 'missing', 'worst'] as const) {
    test(`${state}, ${lang}: nothing scrolls and nothing sticks out`, async ({ page }, info) => {
      await open(page, state, { lang });
      const check = async (where: string) => {
        const box = await page.evaluate(() => {
          const dialog = document.querySelector('sw-app')?.shadowRoot?.querySelector('customer-card-mockup')?.shadowRoot?.querySelector('customer-turnover-dialog')?.shadowRoot?.querySelector('sw-dialog');
          const body = dialog?.shadowRoot?.querySelector('.body');
          const stage = dialog?.querySelector('.stage');
          return body && stage ? { tall: body.scrollHeight - body.clientHeight, wide: Math.max(body.scrollWidth - body.clientWidth, stage.scrollWidth - stage.clientWidth) } : null;
        });
        expect(box, where).not.toBeNull();
        expect(box?.wide, `${where}: wide`).toBeLessThanOrEqual(0);
        if (info.project.name !== 'mobile') expect(box?.tall, `${where}: tall`).toBeLessThanOrEqual(0);
      };
      await check('choose');
      await fill(page);
      await check('choose, filled');
      await look(page);
      await check('preview');
      if (state === 'worst') {
        // a name in the other direction than the screen is shortened at its end, never at its beginning
        const starts = await page.locator('[data-over] b, [data-person] b').evaluateAll((all) => all.map((b) => {
          const text = [...b.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && n.textContent);
          if (!text) return true;
          const range = document.createRange();
          range.setStart(text, 0);
          range.setEnd(text, 1);
          const [at, box] = [range.getBoundingClientRect(), b.getBoundingClientRect()];
          return at.left >= box.left - 1 && at.right <= box.right + 1;
        }));
        expect(starts.length).toBeGreaterThan(2);
        expect(starts, 'the first letter of every name is on the screen').toEqual(starts.map(() => true));
        return;
      }
      const apart = await page.locator('[data-over] > .out, [data-over] > .in').evaluateAll((all) => all.map((part) => {
        const edges = [part.querySelector('small'), part.querySelector('b')].map((el) => {
          const range = document.createRange();
          range.selectNodeContents(el as Element);
          const at = range.getBoundingClientRect();
          return (getComputedStyle(part).direction === 'rtl') === part.classList.contains('out') ? at.right : at.left;
        }) as [number, number];
        return Math.round(Math.abs(edges[0] - edges[1]));
      }));
      expect(apart.length).toBe(2);
      expect(Math.max(...apart), 'a name stands under its title, also in the other direction').toBeLessThanOrEqual(2);
      if (state === 'missing') await page.locator('[data-accept]').click();
      await approve(page).click();
      await expect(stage(page, 'saved')).toBeVisible();
      await page.locator('[data-undo]').click();
      await check('saved, asking about the undo');
    });
  }
}
