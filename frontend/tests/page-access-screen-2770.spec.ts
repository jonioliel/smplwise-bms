import { expect, test, type Page } from '@playwright/test';
import { gotoApp } from './helpers/app-ready';
import { RECORDINGS, VIEWER, pageDoc } from './page-access-fixtures';
import { at, installPageAccessMock, type PageAccessMock } from './page-access-mock';

// PAGE-ACCESS-2770: the page access screen (#/system/access/pages/<user|role>/<id>) against a made-up server that follows the contract:
// it loads, saves and gives back a choice, and nothing an administrator ticked is lost on the way.
//   npx playwright test tests/page-access-screen-2770.spec.ts --project=desktop --workers=1

test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');

const screen = (page: Page) => page.locator('page-access-screen');
const phone = () => test.info().project.name === 'mobile';

async function open(page: Page, key: string, tab = ''): Promise<PageAccessMock> {
  const mock = await installPageAccessMock(page);
  await gotoApp(page, at(`/system/access/pages/${key}${tab}`));
  await expect(screen(page).locator('[data-card]')).toBeVisible();
  return mock;
}
/** A page's row; a phone opens the area first. */
async function row(page: Page, href: string, area = 'security') {
  const s = screen(page);
  const there = s.locator(`[data-page="${href}"]`);
  await expect(there.or(s.locator('[data-area]').first()).first()).toBeVisible();
  if (!(await there.isVisible())) await s.locator(`[data-area="${area}"]${phone() ? '' : ' > button'}`).click();
  await expect(there).toBeVisible();
  return there.locator('sw-checkbox');
}
const save = (page: Page) => screen(page).locator('[data-save]');
const mode = (page: Page, i: number) => screen(page).locator('[data-mode] button').nth(i);

test('a user opens by address, a page is closed and saved, and the answer of the server is what stays on the screen', async ({ page }) => {
  const mock = await open(page, 'user/dana');
  const s = screen(page);
  await expect(mode(page, 1)).toHaveAttribute('aria-pressed', 'true');
  await expect(save(page)).toHaveAttribute('disabled', '');
  await (await row(page, '#/live')).click();
  await expect(save(page)).not.toHaveAttribute('disabled', '');
  await save(page).click();
  await expect(s.locator('[data-saved]')).toBeVisible();
  expect(mock.puts).toHaveLength(1);
  expect(mock.puts[0]).toMatchObject({ revision: 41, access: { mode: 'only', home: '#/live/wall', open: ['#/devices/notices', '#/explore/floors/f0', '#/investigate/events', '#/investigate/playback', '#/live/views', '#/live/wall'] } });
  expect(mock.puts[0]?.recorders.each.parking).toEqual({ live: true, rec: false, exp: false });
  await expect(save(page)).toHaveAttribute('disabled', '');
  // the next save carries the new revision
  await (await row(page, '#/live')).click();
  await save(page).click();
  await expect.poll(() => mock.puts.length).toBe(2);
  expect(mock.puts[1]?.revision).toBe(203);
});

test('everything but recordings, in one press: the recording pages close and the recorders say so', async ({ page }) => {
  const mock = await open(page, 'user/noa');
  const s = screen(page);
  if (phone()) await s.locator('[data-templates]').selectOption('norec');
  else await s.locator('[data-templates] button').nth(2).click();
  await expect(mode(page, 2)).toHaveAttribute('aria-pressed', 'true');
  await s.locator('[data-tabs] button').nth(1).click();
  await expect(s.locator('[data-rec-shut]')).toBeVisible();
  await save(page).click();
  await expect.poll(() => mock.puts.length).toBe(1);
  expect(mock.puts[0]).toMatchObject({ revision: 0, access: { mode: 'except', closed: [...RECORDINGS].sort(), views: [] } });
});

test('nothing chosen is not a choice: it cannot be saved, and the reason is said', async ({ page }) => {
  await open(page, 'user/noa');
  await mode(page, 1).click();
  await expect(screen(page).locator('[data-note="empty"]')).toBeVisible();
  await expect(save(page)).toHaveAttribute('disabled', '');
  await (await row(page, '#/live/wall')).click();
  await expect(save(page)).not.toHaveAttribute('disabled', '');
});

test('somebody else saved in between: his version is shown, the choice made here is one press away, and saving it replaces his', async ({ page }) => {
  const mock = await open(page, 'user/dana');
  const s = screen(page);
  await (await row(page, '#/live')).click(); // closed here
  mock.elsewhere('user/dana', (d) => { d.access.open = ['#/live', '#/live/wall']; });
  await save(page).click();
  const note = s.locator('[data-note="conflict"]');
  await expect(note).toBeVisible();
  await expect(note).toContainText('נועה שחר');
  if (phone()) await s.locator('page-access-tree sw-button').first().click(); // back to the areas
  await expect(s.locator('[data-area="security"]')).toContainText('2/15');
  await note.locator('sw-button').click();
  await expect(s.locator('[data-area="security"]')).toContainText('4/15');
  await expect(note).toContainText('תחליף');
  await save(page).click();
  await expect.poll(() => mock.puts.length).toBe(1);
  expect(mock.puts[0]?.revision).toBe(203);
  expect(mock.puts[0]?.access.open).not.toContain('#/live');
  await expect(note).toHaveCount(0);
});

test('a refusal keeps the choice on the screen and says why, in the words of the server', async ({ page }) => {
  const mock = await open(page, 'user/dana');
  await (await row(page, '#/live')).click();
  mock.failNext['PUT access/page-access'] = { status: 422, code: 'validation', user_message: 'דף הבית חייב להיות פתוח', details: { fields: { 'access.home': 'closed' } } };
  await save(page).click();
  await expect(screen(page).locator('[data-error]')).toContainText('דף הבית חייב להיות פתוח');
  await expect(save(page)).not.toHaveAttribute('disabled', '');
  await save(page).click();
  await expect.poll(() => mock.puts.length).toBe(1);
  await expect(screen(page).locator('[data-error]')).toHaveCount(0);
});

test('no answer, no right and no such person each have a state of their own', async ({ page }) => {
  const mock = await installPageAccessMock(page);
  mock.failNext['GET access/page-access/user/dana'] = { status: 500, code: 'internal', user_message: 'השרת לא ענה' };
  await gotoApp(page, at('/system/access/pages/user/dana'));
  const s = screen(page);
  await expect(s.locator('sw-state-panel[state="error"]')).toContainText('השרת לא ענה');
  await s.locator('sw-state-panel[state="error"]').getByRole('button').click();
  await expect(s.locator('[data-card]')).toBeVisible();
  mock.failNext['GET access/page-access/user/noa'] = { status: 403, code: 'forbidden', user_message: 'אין הרשאה' };
  await page.evaluate(() => { location.hash = '#/system/access/pages/user/noa'; });
  await expect(s.locator('sw-state-panel[state="forbidden"]')).toBeVisible();
  await page.evaluate(() => { location.hash = '#/system/access/pages/user/nobody'; });
  await expect(s.locator('[data-not-found]')).toBeVisible();
});

test('leaving with something unsaved asks first; staying keeps it, leaving drops it', async ({ page }) => {
  await open(page, 'user/dana');
  const s = screen(page);
  await (await row(page, '#/live')).click();
  await s.locator('[data-page-back]').click();
  const ask = page.locator('sw-confirm-dialog');
  await expect(ask).toContainText('דנה לוי');
  await ask.getByRole('button', { name: 'הישארות' }).click();
  await expect(page).toHaveURL(/pages\/user\/dana/);
  await expect(save(page)).not.toHaveAttribute('disabled', '');
  // another person in the picker is a way out too
  await s.locator('[data-who]').selectOption('user/yossi');
  await ask.getByRole('button', { name: 'יציאה בלי לשמור' }).click();
  await expect(page).toHaveURL(/pages\/user\/yossi/);
  await expect(save(page)).toHaveAttribute('disabled', '');
  // the menu of the product is a way out as well
  await mode(page, 1).click();
  await page.locator('sw-app [data-nav="explore"]:visible').click();
  await ask.getByRole('button', { name: 'יציאה בלי לשמור' }).click();
  await expect(page).toHaveURL(/#\/explore/);
});

test('back to the permissions: asked first, and then nothing is chosen any more', async ({ page }) => {
  const mock = await open(page, 'user/dana');
  const s = screen(page);
  await s.locator('[data-clear]').click();
  const ask = page.locator('sw-confirm-dialog');
  await expect(ask, 'what "add permission" gave goes with the choice').toContainText('גם הרשאות שנוספו מכאן יוסרו');
  await ask.getByRole('button', { name: 'להשאיר' }).click();
  expect(mock.log.filter((l) => l.startsWith('DELETE'))).toHaveLength(0);
  await s.locator('[data-clear]').click();
  await ask.getByRole('button', { name: 'לבטל את הבחירה' }).click();
  await expect(mode(page, 0)).toHaveAttribute('aria-pressed', 'true');
  expect(mock.log).toContain('DELETE access/page-access/user/dana');
  await expect(s.locator('[data-clear]')).toHaveCount(0);
});

test('a role keeps the permissions that were added to it: its question does not promise otherwise', async ({ page }) => {
  await open(page, 'role/night');
  await screen(page).locator('[data-clear]').click();
  const ask = page.locator('sw-confirm-dialog');
  await expect(ask).toContainText('כל הדפים שההרשאות מתירות ייפתחו');
  await expect(ask).not.toContainText('יוסרו');
});

test('a missing permission is added only when asked for, after what is on the screen was saved', async ({ page }) => {
  const mock = await open(page, 'user/dana');
  const s = screen(page);
  await (await row(page, '#/live')).click();
  if (phone()) await s.locator('page-access-tree sw-button').first().click();
  await s.locator('[data-need-add]').click();
  const dlg = s.locator('[data-need-dialog]');
  await expect(dlg).toContainText('מרכז אירועים');
  await expect(dlg.locator('[data-need-save]')).toBeVisible();
  await dlg.locator('[data-need-go]').click();
  await expect(s.locator('[data-note="need"]')).toHaveCount(0);
  expect(mock.puts).toHaveLength(1);
  expect(mock.added).toEqual([['#/investigate/events', '#/investigate/playback']]);
  await expect(dlg).toBeHidden();
});

test('a permission that cannot be added stays unadded, with the reason of the server in the dialog', async ({ page }) => {
  const mock = await open(page, 'user/dana');
  const s = screen(page);
  mock.failNext['POST access/page-access'] = { status: 409, code: 'whole_installation_needed', user_message: 'הדף דורש הרשאה בכל ההתקנה' };
  await s.locator('[data-need-add]').click();
  const dlg = s.locator('[data-need-dialog]');
  await expect(dlg.locator('[data-need-save]'), 'nothing is waiting to be saved').toHaveCount(0);
  await dlg.locator('[data-need-go]').click();
  await expect(dlg.locator('[role="alert"]')).toContainText('הדף דורש הרשאה בכל ההתקנה');
  expect(mock.added).toHaveLength(0);
});

for (const [code, text] of [['place_unclear', 'למשתמש יש תפקידים במקומות שונים, ולא ברור איפה להוסיף את ההרשאה.'], ['local_user_one_binding', 'משתמש מקומי מחזיק תפקיד אחד בלבד.']] as const)
  test(`the refusal ${code} is said in the words of the server, and nothing is lost`, async ({ page }) => {
    const mock = await open(page, 'user/dana');
    const s = screen(page);
    mock.failNext['POST access/page-access'] = { status: 409, code, user_message: text };
    await s.locator('[data-need-add]').click();
    const dlg = s.locator('[data-need-dialog]');
    await dlg.locator('[data-need-go]').click();
    await expect(dlg.locator('[role="alert"]')).toHaveText(text);
    await dlg.locator('[slot="footer"]').first().click();
    await expect(dlg).toBeHidden();
    await expect(s.locator('[data-note="need"]'), 'the pages still wait for their permission').toBeVisible();
    await expect(mode(page, 1)).toHaveAttribute('aria-pressed', 'true');
  });

test('a local user holds one role: no permission is added here, and the way on is said', async ({ page }) => {
  const mock = await installPageAccessMock(page);
  mock.docs['user/l_gal'] = pageDoc('user', 'l_gal', 'viewer', VIEWER, 'all', { access: { mode: 'only', open: ['#/live/wall', '#/investigate/events'], home: '#/live/wall' } });
  await gotoApp(page, at('/system/access/pages/user/l_gal'));
  const s = screen(page);
  await s.locator('[data-need-add]').click();
  const dlg = s.locator('[data-need-dialog]');
  await expect(dlg).toContainText('משתמש Arx מחזיק תפקיד אחד');
  await expect(dlg).toContainText('תפקיד שכולל את ההרשאה');
  await expect(dlg).not.toContainText('תפקיד מובנה');
  await expect(dlg.locator('[data-need-go]')).toHaveCount(0);
});

test('the saved views are the choice of the administrator, from the list of the server', async ({ page }) => {
  const mock = await open(page, 'user/michal');
  const s = screen(page);
  if (phone()) await s.locator('[data-templates]').selectOption('view'); // the template opens the list by itself
  else await s.locator('[data-views-edit]').click();
  const dlg = s.locator('[data-views-dialog]');
  await expect(dlg.locator('[data-view]')).toHaveCount(4);
  await dlg.locator('[data-view="v_parking"] sw-checkbox').click();
  await dlg.locator('[data-views-apply]').click();
  await save(page).click();
  await expect.poll(() => mock.puts.length).toBe(1);
  expect(mock.puts[0]?.access.views).toEqual(['v_lobby', 'v_parking']);
});

test('recorders: a line each, and an export brings the recordings with it', async ({ page }) => {
  const mock = await open(page, 'user/dana', '?tab=recorders');
  const s = screen(page);
  await expect(s.locator('[data-recorder]')).toHaveCount(5);
  await expect(s.locator('[data-recorder="other"]')).toContainText('מצלמות שאינן ממקליט');
  await s.locator('[data-right="parking:exp"]').click();
  await save(page).click();
  await expect.poll(() => mock.puts.length).toBe(1);
  expect(mock.puts[0]?.recorders.each.parking).toEqual({ live: true, rec: true, exp: true });
});

test('who may not be changed: an administrator, and one who may only look', async ({ page }) => {
  const mock = await open(page, 'user/uri');
  const s = screen(page);
  await expect(s.locator('[data-note="admin"]')).toBeVisible();
  await expect(save(page)).toHaveAttribute('disabled', '');
  (mock.docs['user/noa'] as { can_edit: boolean }).can_edit = false;
  await page.evaluate(() => { location.hash = '#/system/access/pages/user/noa'; });
  await expect(s.locator('[data-note="readonly"]')).toBeVisible();
  await expect(save(page)).toHaveAttribute('disabled', '');
  await expect(s.locator('[data-mode] button').first()).toBeDisabled();
});

test('a person whose role decides: what the role opens is shown, and a personal choice starts from it', async ({ page }) => {
  const mock = await installPageAccessMock(page);
  const noa = mock.docs['user/noa'] as (typeof mock.docs)[string];
  noa.subject.roles = [{ id: 'night', name: 'שומר לילה', scope_name: 'כל ההתקנה', choice: true }];
  await gotoApp(page, at('/system/access/pages/user/noa'));
  const s = screen(page);
  const note = s.locator('[data-note="role"]');
  await expect(note).toContainText('שומר לילה');
  await expect(await row(page, '#/live/wall')).toHaveAttribute('checked', '');
  await expect(await row(page, '#/live')).not.toHaveAttribute('checked', '');
  if (phone()) await s.locator('page-access-tree sw-button').first().click();
  await note.locator('sw-button').click();
  await save(page).click();
  await expect.poll(() => mock.puts.length).toBe(1);
  expect(mock.puts[0]?.access).toMatchObject({ mode: 'only', open: ['#/live/wall'] });
});

test('the marks on the cards, and the way from a card to the screen', async ({ page }) => {
  await installPageAccessMock(page);
  await gotoApp(page, at('/system/access'));
  const list = page.locator('system-access');
  await expect(list.locator('[data-page-mark="yossi"]')).toContainText('הכול חוץ מהקלטות');
  await expect(list.locator('[data-page-mark="dana"]')).toContainText('7 דפים');
  await expect(list.locator('[data-page-mark="noa"]')).toHaveCount(0);
  await list.getByText('דנה לוי').first().click();
  await list.locator('[data-user-drawer] [data-page-access]').click();
  await expect(page).toHaveURL(/#\/system\/access\/pages\/user\/dana$/);
  await expect(screen(page).locator('[data-card]')).toBeVisible();
  await screen(page).locator('[data-page-back]').click();
  await expect(page).toHaveURL(/#\/system\/access/);
  await gotoApp(page, at('/system/access?tab=roles'));
  const night = list.locator('[data-role-card="night"]');
  await expect(night.locator('[data-page-mark]')).toContainText('דף אחד');
  await night.locator('[data-page-access]').click();
  await expect(page).toHaveURL(/#\/system\/access\/pages\/role\/night$/);
});

test('it is a control screen: nothing on it scrolls, with the notices and in every tab', async ({ page }) => {
  await open(page, 'user/dana');
  const s = screen(page);
  const over = () => page.evaluate(() => {
    const app = document.querySelector('sw-app') as HTMLElement;
    const main = app.shadowRoot?.querySelector('main') as HTMLElement;
    const own = main.querySelector('page-access-screen') as HTMLElement;
    const parts = [main, own, ...(own.shadowRoot?.querySelectorAll<HTMLElement>('.main, .grid, .pv') ?? [])];
    return parts.map((e) => [e.className || e.localName, e.scrollHeight - e.clientHeight, getComputedStyle(e).overflowX === 'visible' ? 0 : e.scrollWidth - e.clientWidth] as const).filter(([, h, w]) => h > 1 || w > 1);
  });
  for (const i of (await s.locator('[data-tabs] button').count()) === 3 ? [0, 1, 2] : [0, 1]) {
    await s.locator('[data-tabs] button').nth(i).click();
    await expect.poll(over, { message: `tab ${i}` }).toEqual([]);
  }
});

test('who is limited cannot hand out access: the page of the users and roles says so, and no permission is offered for it', async ({ page }) => {
  const mock = await installPageAccessMock(page);
  const dana = mock.docs['user/dana'];
  if (!dana) throw new Error('no sample');
  dana.access = { ...dana.access, mode: 'only', open: ['#/live/wall', '#/system/access'], home: '#/live/wall' };
  await gotoApp(page, at('/system/access/pages/user/dana'));
  const s = screen(page);
  await expect(s.locator('[data-note="grant"]')).toContainText('מי שמוגבל לא יכול לחלק גישה לאחרים');
  await expect(s.locator('[data-note="need"]')).toHaveCount(0);
  await expect(s.locator('[data-need-add]')).toHaveCount(0);
  const line = s.locator('page-access-tree [data-page="#/system/access"]');
  await s.locator('[data-search] input').fill('משתמשים והרשאות');
  await expect(line.getByRole('img', { name: 'מי שמוגבל לא יכול לחלק גישה לאחרים' })).toBeVisible();
  // he holds the permission, and it is the same: the choice takes it away
  mock.elsewhere('user/dana', (d) => { d.permissions_any.push('rbac.assign'); d.permissions_installation.push('rbac.assign'); });
  await page.reload();
  await expect(s.locator('[data-note="grant"]')).toBeVisible();
  await expect(s.locator('[data-note="need"]')).toHaveCount(0);
});

test('the tab is in the address: a link to it works while the screen is open, and so does "back"', async ({ page }) => {
  await open(page, 'user/dana');
  const s = screen(page);
  await page.evaluate(() => (window.location.hash = '#/system/access/pages/user/dana?tab=recorders'));
  await expect(s.locator('page-access-recorders')).toBeVisible();
  await page.goBack();
  await expect(s.locator('page-access-tree')).toBeVisible();
  await expect(s.locator('page-access-recorders')).toHaveCount(0);
});

test('every area is on the screen, whole, in both languages', async ({ page }) => {
  for (const lang of ['he', 'en'] as const) {
    await installPageAccessMock(page, { lang });
    await gotoApp(page, at('/system/access/pages/user/dana'));
    await page.reload();
    const areas = screen(page).locator('[data-area]');
    await expect(areas.last()).toBeVisible();
    await page.waitForTimeout(300);
    const cut = await areas.evaluateAll((els) => {
      const room = els[0]!.parentElement!.getBoundingClientRect();
      return els.filter((e) => e.getBoundingClientRect().bottom > room.bottom + 1).map((e) => e.getAttribute('data-area'));
    });
    expect(cut, lang).toEqual([]);
  }
});

test('SHIFT-SCREENS-2820: a new page that the upgrade left closed is drawn closed and new, until somebody decides', async ({ page }) => {
  const mock = await installPageAccessMock(page, { modules: { shift: true } }); // while the part is off nobody has the page, and there is nothing to decide
  const his = mock.docs['user/yossi'];
  if (!his) throw new Error('no such person');
  his.access.closed = [...his.access.closed, '#/shift/now'];
  await gotoApp(page, at('/system/access/pages/user/yossi'));
  await expect(screen(page).locator('[data-card]')).toBeVisible();
  await expect(screen(page).locator('[data-note="new"]')).toContainText('חסום עד שתחליטו');
  const box = await row(page, '#/shift/now', 'shift');
  await expect(box).toHaveJSProperty('checked', false);
  await expect(screen(page).locator('[data-page="#/shift/now"]')).toContainText('חדש');
});

test('SHIFT-AREA-SWITCH-2850: the pages of the shift follow the switch of the installation', async ({ page }) => {
  const access = { enabled: true, show: false, tabs: [], can_create_team: false, can_configure: false, teams: 1, on_shift: false, open_alerts: 0, waiting_swaps: 0, whatsapp_waiting: false };
  const mock = await installPageAccessMock(page);
  let answer = () => undefined as void;
  const drawn = new Promise<void>((done) => (answer = done));
  await page.route('**/api/v1/shift/access', async (route) => {
    await drawn; // the answer comes after the page was drawn
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(access) });
  });
  const his = mock.docs['user/yossi'];
  if (!his) throw new Error('no such person');
  his.access.closed = [...his.access.closed, '#/shift/now'];
  const now = screen(page).locator('[data-page="#/shift/now"]');
  await gotoApp(page, at('/system/access/pages/user/yossi'));
  await expect(screen(page).locator('[data-card]')).toBeVisible();
  await expect(screen(page).locator('[data-note="new"]')).toHaveCount(0);
  answer();
  await expect(screen(page).locator('[data-note="new"]')).toContainText('חסום עד שתחליטו');
  await row(page, '#/shift/now', 'shift');
  await expect(now).toContainText('חדש');
  await expect(now).not.toContainText('מודול כבוי');
  await expect(page.locator('sw-app a[href^="#/shift/"]')).toHaveCount(0);
  access.enabled = false;
  await page.reload();
  await row(page, '#/shift/now', 'shift');
  await expect(now).toContainText('מודול כבוי');
  await expect(screen(page).locator('[data-note="new"]')).toHaveCount(0);
});

test('ALARM-PAGES-2830: with both alarm pages closed the screen says what that takes away, and the setting changes it for everybody', async ({ page }) => {
  const mock = await installPageAccessMock(page);
  const his = mock.docs['user/yossi'];
  if (!his) throw new Error('no such person');
  his.new_pages = [];
  his.access.closed = [...his.access.closed, '#/security/alarm'];
  const note = screen(page).locator('[data-note="alarm"]');
  await gotoApp(page, at('/system/access/pages/user/yossi'));
  await expect(screen(page).locator('[data-card]')).toBeVisible();
  await expect(note).toHaveCount(0); // one of the two is open
  mock.elsewhere('user/yossi', (d) => (d.access.closed = [...d.access.closed, '#/system/security/alarm']));
  await page.reload();
  await expect(note).toContainText('האזעקה לא תוצג בשום מסך');
  await expect(note).toContainText('התראות אזעקה ימשיכו להגיע');
  const over = () => page.evaluate(() => {
    const main = document.querySelector('sw-app')?.shadowRoot?.querySelector('main') as HTMLElement;
    return main.scrollHeight - main.clientHeight;
  });
  await expect.poll(over).toBeLessThanOrEqual(1);
  const puts = () => mock.log.filter((l) => l === 'PUT access/page-access/settings').length;
  await note.locator('sw-button').click();
  await page.locator('sw-confirm-dialog [data-confirm-cancel]').click();
  expect(puts()).toBe(0);
  await note.locator('sw-button').click();
  await page.locator('sw-confirm-dialog [data-confirm-ok]').click();
  await expect(note).toContainText('עדיין מוצגת בדפים');
  expect(puts()).toBe(1);
  expect(mock.puts).toHaveLength(0); // the choice of the person was not saved with it
});
