import { test, expect, type Locator, type Page } from '@playwright/test';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { url } from './generator-mocks';
import { expectNoSidewaysScroll } from './helpers/no-sideways-scroll';
import { settle } from './helpers/settle';
import { DEFAULT_ROWS, installDocuments, people, row, type DocsMock, type DocsMockOptions, type Row } from './tenant-documents-mocks';

// DOCUMENTS-OFFICE-2820: the documents screen of Tenant Relations on the REAL build against a mocked server of the contract
// (tests/tenant-documents-mocks.ts; invented names). The list and who did not read, the reminder, a new document with its refusals, a new
// version, the deletion and its undo, a document deleted while it is open, the states, long names, English and dark. Nothing scrolls.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-tenants-documents-2820.spec.ts --workers=2
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../test-results/tenants-documents-2820');
const PDF = { name: 'garden_rules-v3.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 test') };
const phone = () => test.info().project.name === 'mobile';
const S = 'sw-app tenants-documents';

async function start(page: Page, o: DocsMockOptions = {}, scheme: 'light' | 'dark' = 'light') {
  const m = await installDocuments(page, o);
  await page.goto(url('/tenants/documents', 'classic', scheme));
  // the first page of a browser on a busy machine takes longer than an assertion waits: the screen's own first answer is waited for here
  await expect(page.locator(S)).toBeAttached({ timeout: 30_000 });
  await expect(page.locator(`${S} sw-state-panel[state="loading"]`)).toHaveCount(0, { timeout: 30_000 });
  return { m, s: page.locator(S) };
}
async function open(s: Locator, id: string) {
  await s.locator(`button.doc[data-doc="${id}"]`).click();
  await expect(s.locator('[data-doc-detail] h2')).toBeVisible();
}
/** The page does not scroll, no list is cut in the middle of a row, and nothing sticks out of its panel. */
async function fits(page: Page, what: string) {
  await settle(page);
  await expectNoSidewaysScroll(page, what);
  expect(await page.evaluate(() => document.scrollingElement!.scrollHeight - document.scrollingElement!.clientHeight), `${what}: no scroll`).toBeLessThanOrEqual(1);
  const cut = await page.locator(S).evaluate((el) => {
    const out: string[] = [];
    for (const box of el.shadowRoot!.querySelectorAll<HTMLElement>('.panel, .fit')) if (box.scrollHeight > box.clientHeight + 1) out.push(`${box.className} ${box.scrollHeight}>${box.clientHeight}`);
    return out;
  });
  expect(cut, `${what}: every row fits`).toEqual([]);
}
const shot = async (page: Page, name: string) => { await settle(page); await page.screenshot({ path: path.join(OUT, `${name}-${test.info().project.name}.png`) }); };
async function axe(page: Page, what: string) {
  await page.addScriptTag({ path: createRequire(import.meta.url).resolve('axe-core/axe.min.js') });
  const bad = await page.evaluate(async () => {
    const run = (window as unknown as { axe: { run: (c: unknown, o: unknown) => Promise<{ violations: { id: string; nodes: { target: unknown }[] }[] }> } }).axe;
    return (await run.run(document, { runOnly: ['wcag2a', 'wcag2aa'] })).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`)).filter((x) => x.includes('tenants-document'));
  });
  expect(bad, `${what}: accessibility`).toEqual([]);
}

test.describe('Tenant Relations - documents for residents', () => {
  test.beforeAll(() => fs.mkdirSync(OUT, { recursive: true }));

  test('the list, who did not read, and the reminder that goes only to them', async ({ page }) => {
    const { m, s } = await start(page);
    await expect(s.locator('button.doc')).toHaveCount(5);
    await expect(s.locator('button.doc[data-doc="d4"]')).toContainText('מוסתר');
    if (phone()) { await fits(page, 'list'); await shot(page, 'list'); await axe(page, 'list'); }
    await open(s, 'd1');
    const d = s.locator('[data-doc-detail]');
    await expect(d.locator('[data-done="41"]')).toContainText('מתוך 52 קראו');
    await expect(d.locator('.person').first()).toContainText('נועה לדוגמה');
    await expect(d.locator('.person').first()).toContainText('דירה 1');
    await expect(d.locator('[data-version]')).toHaveCount(2);
    await fits(page, 'detail');
    await shot(page, 'detail');
    await axe(page, 'detail');
    await d.locator('[data-remind]').click();
    const dlg = s.locator('[data-remind-dialog]');
    await expect(dlg.locator('[data-remind-line]')).toContainText('7');
    await shot(page, 'remind');
    expect(m.calls.some((c) => c.path === 'tenants/documents/d1/remind')).toBe(false);
    await dlg.locator('[data-remind-send]').click();
    await expect(s.locator('[data-toast]')).toContainText('התזכורת נשלחה');
    expect(m.calls.find((c) => c.path === 'tenants/documents/d1/remind')!.body).toEqual({ revision: 3, token: 't1' });
    // nobody is told more than the setting allows
    if (phone()) await d.locator('[data-back]').click();
    await open(s, 'd5');
    await expect(d.locator('[data-receipts="small"]')).toBeVisible();
    await expect(d.locator('[data-remind], .person, [data-done]')).toHaveCount(0);
  });

  test('a new document: a refused file, the upload, who sees it, the publication with the token', async ({ page }) => {
    const { m, s } = await start(page);
    await s.locator('[data-new]').click();
    const f = s.locator('tenants-document-form');
    await expect(f.locator('[data-file="none"]')).toBeVisible();
    await expect(f.locator('[data-save]')).toHaveAttribute('disabled', '');
    m.refuse.set('POST tenants/documents/files', { status: 422, code: 'pdf_refused' });
    await f.locator('input[type="file"]').setInputFiles(PDF);
    await expect(f.locator('[data-file-why]')).toContainText('נעול או מכיל תוכן פעיל');
    await shot(page, 'new-refused');
    await f.locator('input[type="file"]').setInputFiles({ name: 'letter.docx', mimeType: 'application/msword', buffer: Buffer.from('x') });
    await expect(f.locator('[data-file-why]')).toContainText('אפשר להעלות קובץ PDF או תמונה מסוג JPEG או PNG.');
    expect(m.calls.filter((c) => c.path.startsWith('tenants/documents/files'))).toHaveLength(1); // the wrong type was never sent
    m.refuse.set('POST tenants/documents/files', 'hang');
    await f.locator('input[type="file"]').setInputFiles(PDF);
    await expect(f.locator('[data-file="sending"]')).toContainText('ממירים');
    await shot(page, 'new-sending');
    await f.locator('[data-file-stop]').click();
    m.refuse.clear();
    await f.locator('input[type="file"]').setInputFiles(PDF);
    await expect(f.locator('[data-file="ready"]')).toContainText('14 עמודים');
    await expect(f.locator('input[data-title]')).toHaveValue('garden rules v3');
    await f.locator('input[data-title]').fill('תקנון הגינה');
    await f.locator('[data-floor="f7"]').click();
    await expect(f.locator('[data-sees="52"]')).toContainText('44');
    await expect(f.locator('[data-save]')).toContainText('פרסום ל־52 דיירים');
    await expect(f.locator('[data-save]')).not.toHaveAttribute('disabled', '');
    await shot(page, 'new-ready');
    await axe(page, 'new');
    // closed by mistake: the draft waits
    await page.keyboard.press('Escape');
    await expect(f).toHaveCount(0);
    await s.locator('[data-new]').click();
    await expect(f.locator('input[data-title]')).toHaveValue('תקנון הגינה');
    await expect(f.locator('[data-save]')).not.toHaveAttribute('disabled', '');
    m.refuse.set('POST tenants/documents', { status: 409, code: 'tenants_preview_changed', details: { preview: { building_id: 'b1', people: 53, units: 37, in_app: 45, message: null, token: 't-new' } } });
    await f.locator('[data-save]').click();
    await expect(f.locator('[data-form-error]')).toContainText('השתנה');
    await expect(f.locator('[data-sees="53"]')).toBeVisible();
    const sent = m.calls.filter((c) => c.method === 'POST' && c.path === 'tenants/documents');
    expect(sent).toHaveLength(1);
    expect(sent[0].body).toMatchObject({ building_id: 'b1', title: 'תקנון הגינה', kind: 'rules', audience: { rule: 'all', floors: ['f7'], units: [] }, ask_read: true, notify: true });
    await f.locator('[data-toggle="notify"] button').click(); // counts again, with a new token
    await expect(f.locator('[data-tells]')).toHaveCount(0);
    await expect(f.locator('[data-save]')).not.toHaveAttribute('disabled', '');
    await f.locator('input[data-title]').fill('תקנון הגינה והחצר'); // a new name without a message is counted too, or "publish" would stay off
    await expect(f.locator('[data-save]')).not.toHaveAttribute('disabled', '');
    await f.locator('[data-save]').click();
    await expect(s.locator('[data-toast]')).toContainText('המסמך פורסם');
    await expect(f).toHaveCount(0);
    await expect(s.locator('[data-doc-detail] h2')).toHaveText('תקנון הגינה והחצר');
  });

  test('a new version says what changed and may ask everybody again', async ({ page }) => {
    const { m, s } = await start(page);
    await open(s, 'd1');
    await s.locator('[data-new-version]').click();
    const f = s.locator('tenants-document-form');
    await f.locator('input[type="file"]').setInputFiles(PDF);
    await expect(f.locator('[data-file="ready"]')).toBeVisible();
    await expect(f.locator('[data-save]')).toHaveAttribute('disabled', ''); // what changed is required
    await f.locator('[data-what-changed]').fill('נוספו כללים לגינה');
    await expect(f.locator('[data-save]')).not.toHaveAttribute('disabled', '');
    await shot(page, 'version');
    await f.locator('[data-save]').click();
    await expect(s.locator('[data-toast]')).toContainText('הקודמת נשמרה');
    expect(m.calls.find((c) => c.method === 'POST' && c.path === 'tenants/documents/d1/versions')!.body).toMatchObject({ revision: 3, what_changed: 'נוספו כללים לגינה', ask_again: true, notify: true });
    await expect(s.locator('[data-version="3"]')).toContainText('נוספו כללים לגינה');
    await expect(s.locator('[data-done="0"]')).toBeVisible();
  });

  test('moving to another building that does not answer is said and tried again; nothing of the first building is offered meanwhile', async ({ page }) => {
    const { m, s } = await start(page);
    await expect(s.locator('button.doc')).not.toHaveCount(0);
    const move = async () => {
      const c = s.locator('[data-building-chooser]').first();
      if (await c.evaluate((e) => e.tagName === 'SELECT')) await c.evaluate((e: HTMLSelectElement) => { e.value = 'b2'; e.dispatchEvent(new Event('change', { bubbles: true })); });
      else await c.getByText('בניין התמר').click();
    };
    m.refuse.set('GET tenants/documents/compose', { status: 502, code: 'bad_gateway' });
    await move();
    const again = s.locator('sw-state-panel').getByRole('button', { name: 'ניסיון חוזר' });
    await expect(again).toBeVisible();
    await expect(s.locator('[data-new], [data-bin], [data-kinds]')).toHaveCount(0);
    await shot(page, 'building-failed');
    m.refuse.clear();
    await again.click();
    await expect(s.locator('[data-new]')).toBeVisible();
    expect(m.calls.filter((c) => c.path === 'tenants/documents/compose?building_id=b2')).toHaveLength(2);
  });

  test('deleting, the undo that puts it back as it was, and the deleted list', async ({ page }) => {
    const { m, s } = await start(page);
    await open(s, 'd1');
    const ask = async () => { await s.locator('[data-delete]').click(); await expect(page.locator('sw-dialog[open]')).toContainText('שמושכים אותה'); await expect(page.locator('sw-dialog[open]')).toContainText('בגיבויים שנעשו לפני המחיקה'); await page.locator('sw-dialog[open]').getByRole('button', { name: 'מחיקה', exact: true }).click(); };
    await ask();
    await expect(s.locator('button.doc[data-doc="d1"]')).toHaveCount(0);
    await shot(page, 'deleted-toast');
    await s.locator('[data-undo]').click();
    await expect(s.locator('[data-toast]')).toContainText('הדיירים רואים אותו');
    expect(m.rows.find((x) => x.doc.id === 'd1')!.doc.state).toBe('published');
    await ask();
    await expect(s.locator('[data-undo]')).toBeVisible();
    await s.locator('[data-bin]').click();
    await open(s, 'd1');
    await expect(s.locator('[data-purge]')).toContainText('23.1.2027');
    await shot(page, 'bin');
    await s.locator('[data-restore]').click();
    await expect(s.locator('[data-toast]')).toContainText('מוסתר');
    expect(m.rows.find((x) => x.doc.id === 'd1')!.doc.state).toBe('hidden');
  });

  // what another manager saved meanwhile
  const other = (m: DocsMock, id: string, part: Partial<Row['doc']>) => { const x = m.rows.find((y) => y.doc.id === id)!; x.doc = { ...x.doc, ...part, revision: x.doc.revision + 1 }; };
  const OWNERS = { audience: { rule: 'owners', floors: [], units: [], roles: [] }, people: 18, done: 9, read: 9 };
  const patches = (m: DocsMock) => m.calls.filter((c) => c.method === 'PATCH').map((c) => c.body!);

  test('two managers: a corrected name never brings back an audience that the other one narrowed', async ({ page }) => {
    const { m, s } = await start(page);
    await open(s, 'd1');
    await s.locator('[data-edit]').click();
    const f = s.locator('tenants-document-form');
    await f.locator('input[data-title]').fill('תקנון הבית');
    other(m, 'd1', OWNERS);
    await f.locator('[data-save]').click();
    await expect(f.locator('[data-changed-by-other]')).toContainText('בעלים');
    await expect(f.locator('[data-rule="owners"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(f.locator('input[data-title]')).toHaveValue('תקנון הבית');
    await shot(page, 'edit-changed-by-other');
    await f.locator('[data-save]').click();
    await expect(f).toHaveCount(0);
    expect(patches(m).at(-1)).toEqual({ revision: 4, title: 'תקנון הבית' }); // only what this person changed
    expect(m.rows.find((x) => x.doc.id === 'd1')!.doc.audience.rule).toBe('owners');
  });

  test('two managers changed who sees it: nothing is saved until one of the two is chosen', async ({ page }) => {
    const { m, s } = await start(page);
    await open(s, 'd1');
    await s.locator('[data-edit]').click();
    const f = s.locator('tenants-document-form');
    await f.locator('[data-rule="tenants"]').click();
    await expect(f.locator('[data-audience-change]')).toContainText('34');
    other(m, 'd1', OWNERS);
    await f.locator('[data-save]').click();
    await expect(f.locator('[data-conflict="audience"]')).toBeVisible();
    await expect(f.locator('[data-rule="owners"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(f.locator('[data-save]')).toHaveAttribute('disabled', '');
    await expect(f.locator('[data-form-error]')).toHaveCount(0); // said once, in the box that asks
    await fits(page, 'conflict');
    await shot(page, 'edit-conflict');
    await axe(page, 'conflict');
    await f.locator('[data-conflict="audience"] [data-take="mine"]').click();
    await expect(f.locator('[data-audience-change]')).toContainText('18');
    await expect(f.locator('[data-audience-change]')).toContainText('34');
    await f.locator('[data-save]').click();
    await expect(f).toHaveCount(0);
    expect(patches(m).at(-1)).toEqual({ revision: 4, audience: { rule: 'tenants', floors: [], units: [], roles: [] } });
  });

  test('a wider audience is said before it is saved', async ({ page }) => {
    const { m, s } = await start(page, { rows: [row('d1', { ...OWNERS })] });
    await open(s, 'd1');
    await s.locator('[data-edit]').click();
    const f = s.locator('tenants-document-form');
    await expect(f.locator('[data-audience-change]')).toHaveCount(0);
    await f.locator('[data-rule="all"]').click();
    const said = f.locator('[data-audience-change="wider"]');
    await expect(said).toContainText('בעלים');
    await expect(said).toContainText('18');
    await expect(said).toContainText('כל הדיירים');
    await expect(said).toContainText('52');
    await shot(page, 'edit-wider');
    await f.locator('[data-save]').click();
    await expect(f).toHaveCount(0);
    expect(patches(m)).toHaveLength(1);
  });

  test('a floor that is gone from the building: kept and said, and the whole building only after a question', async ({ page }) => {
    const gone = { audience: { rule: 'all', floors: ['gone1'], units: [], roles: [] }, audience_gone: 1, people: 0, done: 0, read: 0, opened: 0 };
    const { m, s } = await start(page, { rows: [row('d1', gone)] });
    await open(s, 'd1');
    await expect(s.locator('[data-doc-detail]')).not.toContainText('כל הדיירים');
    await s.locator('[data-edit]').click();
    const f = s.locator('tenants-document-form');
    await f.locator('input[data-title]').fill('תקנון הגג');
    await f.locator('[data-save]').click();
    await expect(f).toHaveCount(0);
    expect(patches(m)).toEqual([{ revision: 1, title: 'תקנון הגג' }]);
    await s.locator('[data-edit]').click();
    await shot(page, 'edit-floor-gone');
    await f.locator('[data-gone-clear]').click();
    await expect(f.locator('[data-audience-change="wider"]')).toContainText('52');
    await f.locator('[data-save]').click();
    await expect(page.getByRole('button', { name: 'לפתוח לכל הבניין', exact: true })).toBeVisible(); // until the question opens, the last dialog is the form, whose own Cancel is locked
    await page.locator('sw-dialog[open]').last().getByRole('button', { name: 'ביטול', exact: true }).click();
    expect(m.rows[0]!.doc.audience.floors).toEqual(['gone1']); // refused by the server, and not agreed to here
    expect(patches(m).some((b) => 'whole_building' in b)).toBe(false);
    await f.locator('[data-save]').click();
    await page.getByRole('button', { name: 'לפתוח לכל הבניין', exact: true }).click();
    await expect(f).toHaveCount(0);
    expect(patches(m).at(-1)).toMatchObject({ whole_building: true, audience: { rule: 'all', floors: [], units: [] } });
  });

  test('a document deleted by somebody else while its form is open: the form closes and says so', async ({ page }) => {
    const { m, s } = await start(page);
    await open(s, 'd1');
    await s.locator('[data-edit]').click();
    const f = s.locator('tenants-document-form');
    await f.locator('input[data-title]').fill('תקנון הבית');
    other(m, 'd1', { state: 'deleted', deleted_at: '2026-12-24T08:00:00Z', purge_at: '2027-01-23T08:00:00Z' });
    await f.locator('[data-save]').click();
    await expect(f).toHaveCount(0);
    await expect(s.locator('[data-toast]')).toContainText('נמחק בינתיים');
    await expect(s.locator('button.doc[data-doc="d1"]')).toHaveCount(0);
  });

  test('a new version: a dialog closed by mistake keeps the file and what changed; a busy server is waited for', async ({ page }) => {
    const { m, s } = await start(page);
    await open(s, 'd2'); // asks for no confirmation
    await s.locator('[data-new-version]').click();
    const f = s.locator('tenants-document-form');
    await expect(f.locator('[data-counts-anew]')).toContainText('מתחילה מחדש');
    m.refuse.set('POST tenants/documents/files', { status: 429, code: 'busy' });
    await f.locator('input[type="file"]').setInputFiles(PDF);
    await expect(f.locator('[data-file="sending"]')).toContainText('קובץ אחר');
    await expect(f.locator('[data-file="ready"]')).toBeVisible({ timeout: 15_000 }); // by itself
    await f.locator('[data-what-changed]').fill('נוספו הערות');
    await page.keyboard.press('Escape');
    await expect(f).toHaveCount(0);
    await s.locator('[data-new-version]').click();
    await expect(f.locator('[data-file="ready"]')).toBeVisible();
    await expect(f.locator('[data-what-changed]')).toHaveValue('נוספו הערות');
    await f.locator('[data-save]').click();
    await expect(f).toHaveCount(0);
    await expect(s.locator('[data-done="0"]')).toBeVisible();
    await expect(s.locator('[data-counted-from]')).toContainText('גרסה 2');
    expect(m.calls.find((c) => c.method === 'POST' && c.path === 'tenants/documents/d2/versions')!.body).toMatchObject({ ask_again: false });
    await s.locator('[data-new-version]').click(); // published: nothing of it is offered again
    await expect(f.locator('[data-file="none"]')).toBeVisible();
  });

  test('confirmations of an earlier version say which version they are of', async ({ page }) => {
    const { s } = await start(page, { rows: [row('d1', { version: 3, counted_from: 2, opened: 4 })] });
    await open(s, 'd1');
    await expect(s.locator('[data-counted-from]')).toContainText('גרסה 2');
    await fits(page, 'counted from');
    await shot(page, 'counted-from');
  });

  test('an earlier version is opened and downloaded beside the current one; one that was deleted is not', async ({ page }) => {
    const rows = DEFAULT_ROWS();
    rows[0] = row('d1', { version: 3, revision: 3 }, { versions: [{}, {}, { deleted_at: '2026-12-23T08:00:00Z', purge_at: '2027-01-22T08:00:00Z' }] });
    const { m, s } = await start(page, { rows });
    await open(s, 'd1');
    await expect(s.locator('[data-version-open]')).toHaveCount(2);
    await expect(s.locator('[data-version="1"] [data-version-open]')).toHaveCount(0);
    await fits(page, 'versions');
    await s.locator('[data-version="2"] [data-version-open]').click();
    const v = s.locator('tenants-document-viewer');
    await expect(v.locator('img[data-page="1"]')).toBeVisible();
    await expect(v).toContainText('גרסה 2');
    expect(m.calls.some((c) => c.path === 'tenants/documents/d1/versions/2/pages/1')).toBe(true);
    await shot(page, 'version-earlier');
    const file = page.waitForEvent('download');
    await v.locator('[data-download]').click();
    await file;
    expect(m.calls.some((c) => /^tenants\/documents\/d1\/versions\/2(\/file|\/download|\/original)?$/.test(c.path))).toBe(true);
  });

  test('a new version of a hidden document: nobody is told, and the form says so', async ({ page }) => {
    const { m, s } = await start(page);
    await open(s, 'd4');
    await s.locator('[data-new-version]').click();
    const f = s.locator('tenants-document-form');
    await expect(f.locator('[data-unseen]')).toContainText('מוסתר');
    await expect(f.locator('[data-toggle="notify"], [data-sees]')).toHaveCount(0);
    await f.locator('input[type="file"]').setInputFiles(PDF);
    await f.locator('[data-what-changed]').fill('שעות חדשות');
    await expect(f.locator('[data-save]')).not.toHaveAttribute('disabled', '');
    await shot(page, 'version-hidden');
    await f.locator('[data-save]').click();
    await expect(f).toHaveCount(0);
    expect(m.calls.find((c) => c.method === 'POST' && c.path === 'tenants/documents/d4/versions')!.body).toMatchObject({ notify: false });
  });

  test('one earlier version: asked twice, deleted, brought back; the committee has no such button', async ({ page }) => {
    const { m, s } = await start(page);
    await open(s, 'd1');
    const d = s.locator('[data-doc-detail]');
    await expect(d.locator('[data-version-delete]')).toHaveCount(1); // never the version the residents see
    await d.locator('[data-version="1"] [data-version-delete]').click();
    const yes = page.getByRole('button', { name: 'המשך', exact: true });
    await expect(page.locator('sw-dialog[open]').last()).toContainText('rules.pdf');
    await yes.click();
    expect(m.calls.some((c) => c.method === 'DELETE')).toBe(false);
    await expect(page.locator('sw-dialog[open]').last()).toContainText('בגיבויים שנעשו לפני המחיקה');
    await shot(page, 'version-delete');
    await page.getByRole('button', { name: 'מחיקת גרסה 1' }).last().click();
    await expect(s.locator('[data-toast]')).toContainText('גרסה 1 נמחקה');
    expect(m.calls.find((c) => c.method === 'DELETE')!.path).toBe('tenants/documents/d1/versions/1?revision=3&confirm=1');
    await expect(d.locator('[data-version="1"]')).toContainText('אפשר להחזיר עד');
    // until when it can come back is never cut, on a phone too
    await settle(page);
    expect(await d.locator('[data-version="1"] .cut').evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1);
    await fits(page, 'version deleted');
    await shot(page, 'version-deleted');
    await d.locator('[data-version-back]').click();
    await expect(d.locator('[data-version-delete]')).toHaveCount(1);
  });

  test('the setting "only the whole document": no version can be deleted, one that was can still come back', async ({ page }) => {
    const rows = DEFAULT_ROWS();
    rows[0] = row('d1', { version: 3, revision: 3 }, { versions: [{}, {}, { deleted_at: '2026-12-23T08:00:00Z', purge_at: '2027-01-22T08:00:00Z' }] });
    const { s } = await start(page, { wholeOnly: true, rows });
    await open(s, 'd1');
    await expect(s.locator('[data-version]')).toHaveCount(3);
    await expect(s.locator('[data-version-delete]')).toHaveCount(0);
    await expect(s.locator('[data-version="1"] [data-version-back]')).toHaveCount(1);
  });

  test('a committee member deletes documents, never a single version', async ({ page }) => {
    const { s } = await start(page, { author: 'committee' });
    await open(s, 'd1');
    await expect(s.locator('[data-delete]')).toHaveCount(1);
    await expect(s.locator('[data-version-delete]')).toHaveCount(0);
  });

  test('opened page by page; deleted by somebody else while it is open; changed by somebody else', async ({ page }) => {
    const { m, s } = await start(page);
    await open(s, 'd1');
    await s.locator('[data-open]').click();
    const v = s.locator('tenants-document-viewer');
    await expect(v.locator('img[data-page="1"]')).toBeVisible();
    await shot(page, 'viewer');
    m.refuse.set('GET tenants/documents/d1/versions/2/pages/2', { status: 409, code: 'document_preparing' });
    await v.locator('[data-pager-next]').click();
    await expect(v).toContainText('העמודים עוד לא מוכנים');
    await v.getByRole('button', { name: 'ניסיון חוזר' }).click();
    await expect(v.locator('img[data-page="2"]')).toBeVisible();
    m.rows = m.rows.filter((x) => x.doc.id !== 'd1');
    await v.locator('[data-pager-next]').click();
    await expect(s.locator('[data-toast]')).toContainText('המסמך כבר לא קיים');
    await expect(v).toHaveCount(0);
    await expect(s.locator('button.doc[data-doc="d1"]')).toHaveCount(0);
    // changed meanwhile: said, and read again
    await open(s, 'd3');
    m.rows.find((x) => x.doc.id === 'd3')!.doc.revision = 9;
    await s.locator('[data-hide]').click();
    await expect(s.locator('[data-toast]')).toContainText('השתנה בינתיים');
    await s.locator('[data-hide]').click();
    await expect(s.locator('[data-toast]')).toContainText('כבר לא רואים');
  });

  test('the states: empty, off, no connection, a reader who may not publish', async ({ page }) => {
    const { m, s } = await start(page, { rows: [] });
    await expect(s.locator('[data-documents-state="empty"]')).toContainText('עוד אין מסמכים');
    await shot(page, 'empty');
    m.refuse.set('GET tenants/documents', 'offline');
    await page.reload();
    await expect(s).toContainText('אין חיבור לשרת');
    await shot(page, 'offline');
    m.refuse.clear();
    m.rows = DEFAULT_ROWS();
    await s.getByRole('button', { name: 'ניסיון חוזר' }).click();
    await expect(s.locator('button.doc')).toHaveCount(5);
  });

  test('off, and a reader who may not publish', async ({ page }) => {
    await start(page, { off: true });
    await expect(page.locator(`${S} [data-documents-state="off"]`)).toBeVisible();
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await installDocuments(page, { mayPublish: false, perms: ['tenants.view', 'tenants.receipts'], rows: [row('d1', { may_change: false })] });
    await page.reload();
    const s = page.locator(S);
    await open(s, 'd1');
    await expect(s.locator('[data-open]')).toBeVisible();
    await expect(s.locator('[data-new], [data-bin], [data-new-version], [data-hide], [data-delete], [data-edit], [data-remind]')).toHaveCount(0);
  });

  test('worst case: long names, 120 documents in parts, 900 people, dark', async ({ page }) => {
    const long = 'תקנון מפורט מאוד לשימוש בשטחים המשותפים, בחניון התת־קרקעי ובגינה המשותפת כולל נספחים והבהרות';
    const missing = people(120).map((p, i) => (i ? p : { ...p, name: 'Maximiliana-Konstantinopolska Featherstonehaugh-Cholmondeley the Third' }));
    const rows = [row('d1', { title: long, people: 1900, done: 1780, floor_names: ['0', '1', '2', '3', '4', '5', '6', '7', '8'], audience: { rule: 'owners', floors: ['f0'], units: [], roles: [] }, version: 7, audience_gone: 2 }, { missing }),
      row('d2', { title: 'Supercalifragilisticexpialidocious_document_without_any_space_2026_final_v2_signed' }), ...Array.from({ length: 118 }, (_, i) => row(`x${i}`, { title: `מסמך ${i + 3}` }))];
    const { m, s } = await start(page, { rows }, 'dark');
    await expect(s.locator('button.doc').first()).toBeVisible();
    await fits(page, 'long list');
    await shot(page, 'worst-list-dark');
    const next = s.locator('[data-doc-list] sw-pager').locator('[data-pager-next]');
    for (let i = 0; i < 40 && (await next.isEnabled()); i++) await next.click();
    await expect(s.locator('button.doc').last()).toContainText('מסמך 120');
    expect(m.calls.filter((c) => c.method === 'GET' && c.path.startsWith('tenants/documents?')).length).toBeLessThanOrEqual(4);
    await page.reload();
    await open(s, 'd1');
    await expect(s.locator('.person').first()).toBeVisible();
    await fits(page, 'long detail');
    await shot(page, 'worst-detail-dark');
  });

  test('English, left to right', async ({ page }) => {
    const { s } = await start(page, { lang: 'en' });
    await open(s, 'd1');
    await expect(s.locator('[data-doc-detail]')).toContainText('of 52 read it');
    await fits(page, 'English');
    await shot(page, 'detail-en');
    if (phone()) await s.locator('[data-back]').click();
    await s.locator('[data-new]').click();
    await expect(s.locator('tenants-document-form')).toContainText('Who sees it');
    await expect(s.locator('[data-sees]')).toBeVisible();
    await shot(page, 'new-en');
  });
});
