import { test, expect, type Page } from '@playwright/test';
import { installMessagingMock, waUrl } from './messaging-mocks';

// LOST-EDITS-REST-2830: Settings › the message channel, open by two administrators at once (the MOCKED backend checks the revision as the server
// does). What the other one saved comes into the draft, what both changed waits for a choice, and neither a second press nor "refresh" writes over him.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/lost-edits-rest-2830.spec.ts --workers=2
const S = 'sw-app system-messaging-accounts';
const [OFFICE, INTERCOM, SPARE] = ['entry:01JFAKEOFFICE', 'entry:01JFAKEINTERC', 'entry:01JFAKESPARE0'];
const USE = 'tickets.messages';
type Doc = { revision: number; mapping: Record<string, string | null>; accounts: { key: string; label: string; label_set: boolean; shared_outside: boolean }[] };

const saved = (page: Page): Promise<Doc> => page.evaluate(async () => (await fetch('/api/v1/messaging/whatsapp')).json());

/** Another administrator saves, from his own screen. */
const saveByOther = (page: Page, change: { uses?: Record<string, string | null>; shared?: string }) => page.evaluate(async (c) => {
  const url = '/api/v1/messaging/whatsapp';
  const v = await (await fetch(url)).json();
  const accounts = v.accounts.filter((a: { stored: boolean; key: string }) => a.stored || a.key === c.shared).map((a: Record<string, unknown>) => ({
    key: a.key, kind: a.kind, label: a.label_set ? a.label : '', shared_outside: a.key === c.shared ? true : a.shared_outside, pacing: a.pacing }));
  const r = await fetch(url, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ revision: v.revision, accounts, uses: { ...v.mapping, ...c.uses } }) });
  if (!r.ok) throw new Error(`the other administrator was refused: ${r.status}`);
}, change);

async function open(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const st = await installMessagingMock(page, {});
  await page.goto(waUrl('/system/messaging-accounts'));
  const screen = page.locator(S);
  await expect(screen.locator(`[data-use-pick="${USE}"]`)).toHaveValue(OFFICE);
  return { screen, puts: () => st.calls.filter((c) => c.method === 'PUT').length };
}

test('what the other one saved comes into the draft, and my own change is not lost', async ({ page }) => {
  const { screen } = await open(page);
  await screen.locator(`[data-use-pick="${USE}"]`).selectOption(SPARE);
  await saveByOther(page, { shared: OFFICE });
  await screen.locator('[data-save]').click();
  await expect(screen.locator('[data-changed-by-other]')).toContainText('משמש גם מחוץ למערכת: כן');
  await expect(screen.locator(`[data-use-pick="${USE}"]`)).toHaveValue(SPARE);
  await screen.locator('[data-save]').click();
  await expect(screen.locator('[data-ok]')).toBeVisible();
  const now = await saved(page);
  expect(now.mapping[USE]).toBe(SPARE);
  expect(now.accounts.find((a) => a.key === OFFICE)?.shared_outside).toBe(true);
});

for (const whose of ['mine', 'now'] as const) {
  test(`a use that both changed waits for a choice, and a second press does not write over it (${whose})`, async ({ page }) => {
    const { screen, puts } = await open(page);
    await screen.locator(`[data-use-pick="${USE}"]`).selectOption(SPARE);
    await saveByOther(page, { uses: { [USE]: INTERCOM } });
    await screen.locator('[data-save]').click();
    const ask = screen.locator(`[data-conflict="use|${USE}"]`);
    await expect(ask).toBeVisible();
    await expect(screen.locator('[data-save]')).toHaveAttribute('disabled', '');
    const before = puts();
    await screen.locator('[data-save]').click({ force: true });
    expect(puts()).toBe(before);
    expect((await saved(page)).mapping[USE]).toBe(INTERCOM);
    await ask.locator(`[data-take="${whose}"]`).click();
    await expect(ask).toHaveCount(0);
    await expect(screen.locator(`[data-use-pick="${USE}"]`)).toHaveValue(whose === 'mine' ? SPARE : INTERCOM);
    if (whose === 'mine') {
      await screen.locator('[data-save]').click();
      await expect(screen.locator('[data-ok]')).toBeVisible();
    }
    expect((await saved(page)).mapping[USE]).toBe(whose === 'mine' ? SPARE : INTERCOM);
  });
}

test('"refresh" with something typed does not make the next save write over the other one', async ({ page }) => {
  const { screen } = await open(page);
  await screen.locator(`[data-use-pick="${USE}"]`).selectOption(SPARE);
  await saveByOther(page, { shared: OFFICE });
  await screen.locator('[data-refresh]').click();
  await expect(screen.locator('[data-changed-by-other]')).toBeVisible();
  await screen.locator('[data-save]').click();
  await expect(screen.locator('[data-changed-by-other]')).toHaveCount(0);
  const now = await saved(page);
  expect(now.mapping[USE]).toBe(SPARE);
  expect(now.accounts.find((a) => a.key === OFFICE)?.shared_outside).toBe(true);
});
