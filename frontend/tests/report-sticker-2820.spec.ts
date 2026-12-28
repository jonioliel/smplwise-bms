import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { gotoApp } from './helpers/app-ready';
import { inLang, knowsEnglish } from './helpers/page-lang';
import { settle } from './helpers/settle';
import { CODE, CODE_2, installIntake, installIntakeSettings, installSticker, installStickers } from './report-sticker-mocks';

// REPORT-STICKER-2820: the sticker screens in a browser, against the contract's answers. The public page is a source page, so the run needs the
// dev server; the pictures are written only when asked:
//   SW_STICKERS=1 [SW_SHOTS=<folder>] SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/report-sticker-2820.spec.ts --workers=1
test.skip(process.env.SW_STICKERS !== '1', 'needs the dev server (the public page is not in the app build)');
test.use({ launchOptions: { args: ['--disable-gpu', '--disable-gpu-rasterization', '--disable-partial-raster'] } });
const OUT = process.env.SW_SHOTS ?? '';
const phoneOnly = (info: TestInfo) => test.skip(info.project.name !== 'mobile', 'a phone page');

const save = async (page: Page, info: TestInfo, name: string) => {
  if (!OUT) return;
  mkdirSync(OUT, { recursive: true });
  await page.waitForTimeout(1200);
  await page.screenshot({ animations: 'disabled', path: path.join(OUT, `${name}-${info.project.name}.png`) });
};
const open = async (page: Page, lang = 'he', code = CODE) => {
  await page.addInitScript((l) => Object.defineProperty(navigator, 'languages', { get: () => [l] }), lang);
  await page.goto(`/public-ticket.html#s.${code}`);
  await page.locator('.page').waitFor();
};
const problem = (page: Page, key: string) => page.locator(`[data-problem="${key}"]`);
const send = (page: Page) => page.locator('[data-report-send]');
const view = (page: Page, name: string) => page.locator(`[data-view="${name}"]`);
const wide = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

/** Boxes whose content is larger than they are, through every shadow root of the named element: a control screen never scrolls. */
const cut = (page: Page, tag: string) => page.evaluate((name) => {
  const out: string[] = [];
  const walk = (root: ParentNode) => {
    for (const el of root.querySelectorAll<HTMLElement>('*')) {
      if (el.shadowRoot) walk(el.shadowRoot);
      if (!el.matches('.card, .fit, .body')) continue;
      if (el.clientHeight && el.scrollHeight > el.clientHeight + 2) out.push(`${el.className}: ${el.scrollHeight - el.clientHeight}px too tall`);
      if (el.clientWidth && el.scrollWidth > el.clientWidth + 2) out.push(`${el.className}: ${el.scrollWidth - el.clientWidth}px too wide`);
    }
  };
  const find = (root: ParentNode): Element | null => { for (const el of root.querySelectorAll('*')) { if (el.localName === name) return el; const x = el.shadowRoot && find(el.shadowRoot); if (x) return x; } return null; };
  const host = find(document);
  if (host?.shadowRoot) walk(host.shadowRoot); else out.push(`no ${name}`);
  return out;
}, tag);

// ---------------------------------------------------------------- the public page

for (const lang of ['he', 'en', 'ar', 'ru']) {
  test(`the report in ${lang}: the bell first, the direction, nothing wider than the phone`, async ({ page }, info) => {
    phoneOnly(info);
    await installSticker(page);
    await open(page, lang);
    await problem(page, 'between').waitFor();
    expect(await page.evaluate(() => [document.documentElement.lang, document.documentElement.dir])).toEqual([lang, lang === 'he' || lang === 'ar' ? 'rtl' : 'ltr']);
    // in an elevator the instruction to press the bell is the first thing of the page's body
    expect(await page.locator('main > *').first().getAttribute('data-urgent')).not.toBeNull();
    expect(await wide(page)).toBeLessThanOrEqual(0);
    await save(page, info, `report-${lang}`);
    await problem(page, 'between').click();
    await expect(problem(page, 'between')).toHaveAttribute('aria-pressed', 'true');
    await save(page, info, `report-filled-${lang}`);
    expect(await wide(page)).toBeLessThanOrEqual(0);
  });
}

test('the code leaves the address and travels only in the header; nothing is asked of another site', async ({ page }, info) => {
  phoneOnly(info);
  const site = await installSticker(page);
  const outside: string[] = [];
  page.on('request', (r) => { if (new URL(r.url()).origin !== new URL(page.url() === 'about:blank' ? r.url() : page.url()).origin) outside.push(r.url()); });
  await open(page);
  await problem(page, 'door').click();
  await page.locator('#r-details').fill('בקומה 3');
  await page.locator('#r-phone').fill('050-123 4567');
  await send(page).click();
  await view(page, 'sent').waitFor();
  expect(page.url()).not.toContain(CODE);
  expect(site.calls.map((c) => c.route)).toEqual(['sticker', 'sticker/check', 'sticker/report']);
  expect(site.calls.every((c) => c.token === CODE && !c.url.includes(CODE))).toBe(true);
  expect(site.calls[2].fields).toMatchObject({ problem: 'door', mode: 'join', details: 'בקומה 3', phone: '050-123 4567', lang: 'he', website: '' });
  expect(site.calls[2].fields.client_request_id).toMatch(/^[0-9a-f-]{36}$/);
  expect(outside).toEqual([]);
  await save(page, info, 'report-sent');
});

test('a dead sticker: one screen for a guess, a replaced one and a damaged one - no telephone, no name', async ({ page }, info) => {
  phoneOnly(info);
  await installSticker(page, { card_status: 404 });
  await open(page);
  await view(page, 'off').waitFor();
  const words = await page.locator('#app').innerText();
  expect(words).not.toMatch(/\d{3}|מעלית|מגדלי/);
  await expect(page.locator('[data-call]')).toHaveCount(0);
  await save(page, info, 'report-off');
  await page.goto('about:blank');
  await open(page, 'he', `${CODE}x`);
  await view(page, 'off').waitFor();
  expect(await page.locator('#app').innerText()).toBe(words);
});

test('a sticker that dies while the form is open shows the same screen', async ({ page }, info) => {
  phoneOnly(info);
  await installSticker(page, { report: [{ status: 404, body: { code: 'link_unavailable' } }] });
  await open(page);
  await problem(page, 'other').click();
  await send(page).click();
  await view(page, 'off').waitFor();
  expect(await page.locator('#app').innerText()).not.toMatch(/\d{3}|מעלית|מגדלי/);
});

test('already reported: "same for me" joins, "a different fault" goes back and then reports separately', async ({ page }, info) => {
  phoneOnly(info);
  const site = await installSticker(page, { first_at: '2026-12-22T11:40:00Z' });
  await open(page);
  await problem(page, 'between').click();
  await send(page).click();
  await view(page, 'known').waitFor();
  await expect(page.locator('.msg-body').first()).toHaveText('הדיווח הראשון הגיע היום ב־13:40.');
  await expect(page.locator('main [data-urgent]'), 'whoever is in danger is told whom to call here too').toContainText('כפתור הפעמון');
  await save(page, info, 'report-known');
  await page.locator('[data-k="different"]').click();
  await problem(page, 'between').click();
  await send(page).click();
  await view(page, 'sent').waitFor();
  expect(site.calls.filter((c) => c.route === 'sticker/check')).toHaveLength(1);
  expect(site.calls.at(-1)?.fields.mode).toBe('separate');
  await page.locator('[data-k="sentAgain"]').click();
  await problem(page, 'door').click();
  await send(page).click();
  await page.locator('[data-k="me"]').click();
  await view(page, 'sent').waitFor();
  expect(site.calls.at(-1)?.fields).toMatchObject({ mode: 'join', problem: 'door' });
});

// ---------------------------------------------------------------- STICKER-DANGER-ASK-2830: "is a person in danger now?"

const ASK = { ask_danger: ['between'] };
const danger = (page: Page, v: string) => page.locator(`[data-danger="${v}"]`);
const reports = (site: { calls: { route: string; fields: Record<string, string> }[] }) => site.calls.filter((c) => c.route === 'sticker/report').map((c) => c.fields);

for (const lang of ['he', 'en', 'ar', 'ru']) {
  test(`the danger question in ${lang}: only after a problem the server named, seen without scrolling, nothing wider than the phone`, async ({ page }, info) => {
    phoneOnly(info);
    await installSticker(page, { card: ASK });
    await open(page, lang);
    await problem(page, 'door').click();
    await expect(page.locator('[data-ask-danger]')).toHaveCount(0);
    await problem(page, 'between').click();
    await danger(page, 'yes').waitFor();
    await settle(page);
    const box = await danger(page, 'yes').boundingBox();
    const bar = await page.locator('.bar').boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    expect(box!.y + box!.height).toBeLessThanOrEqual(bar!.y); // not under the bar with the send button
    expect(await wide(page)).toBeLessThanOrEqual(0);
    await save(page, info, `danger-${lang}`);
    await danger(page, 'yes').click();
    await expect(danger(page, 'yes')).toHaveAttribute('aria-pressed', 'true');
    await expect(danger(page, 'yes')).toBeFocused();
    await save(page, info, `danger-yes-${lang}`);
  });
}

test('danger: no answer holds nothing back and sends no field; another problem forgets the answer', async ({ page }, info) => {
  phoneOnly(info);
  const site = await installSticker(page, { card: ASK });
  await open(page);
  await problem(page, 'between').click();
  await send(page).click();
  await view(page, 'sent').waitFor();
  expect(reports(site)[0]).not.toHaveProperty('in_danger');
  await expect(page.locator('main [data-urgent]')).toHaveCount(0);
  await page.locator('[data-k="sentAgain"]').click();
  await problem(page, 'between').click();
  await danger(page, 'yes').click();
  await problem(page, 'door').click();
  await problem(page, 'between').click();
  await expect(danger(page, 'yes')).toHaveAttribute('aria-pressed', 'false');
  await danger(page, 'no').click();
  await send(page).click();
  await view(page, 'sent').waitFor();
  expect(reports(site)[1]).toMatchObject({ problem: 'between', in_danger: 'no' });
});

test('danger: a "yes" goes at once, also when the fault was already reported, and the bell stays on the last screen', async ({ page }, info) => {
  phoneOnly(info);
  const site = await installSticker(page, { card: ASK, first_at: '2026-12-22T11:40:00Z' });
  await open(page);
  await problem(page, 'between').click();
  await danger(page, 'yes').click();
  await send(page).click();
  await view(page, 'sent').waitFor();
  expect(site.calls.map((c) => c.route)).toEqual(['sticker', 'sticker/report']);
  expect(reports(site)[0]).toMatchObject({ mode: 'join', in_danger: 'yes' });
  await expect(page.locator('main [data-urgent]')).toContainText('כפתור הפעמון');
  await save(page, info, 'danger-sent');
});

test('danger: "same for me" is asked too', async ({ page }, info) => {
  phoneOnly(info);
  const site = await installSticker(page, { card: ASK, first_at: '2026-12-22T11:40:00Z' });
  await open(page);
  await problem(page, 'between').click();
  await send(page).click();
  await view(page, 'known').waitFor();
  await danger(page, 'yes').click();
  await save(page, info, 'danger-known');
  await page.locator('[data-k="me"]').click();
  await view(page, 'sent').waitFor();
  expect(reports(site)[0]).toMatchObject({ mode: 'join', in_danger: 'yes' });
});

test('danger: an answer given while the report waits for the network goes with it, without another press', async ({ page }, info) => {
  phoneOnly(info);
  const site = await installSticker(page, { card: ASK, report: 'offline' });
  await open(page);
  await problem(page, 'between').click();
  await send(page).click();
  await page.locator('[data-note="offline"]').waitFor();
  site.report = [{ status: 200, body: { state: 'received' } }];
  await danger(page, 'yes').click();
  await view(page, 'sent').waitFor();
  const [first, second] = reports(site);
  expect(second.in_danger).toBe('yes');
  expect(second.client_request_id).not.toBe(first.client_request_id); // another answer is another report
});

test('two quick presses send one report', async ({ page }, info) => {
  phoneOnly(info);
  const site = await installSticker(page, { delay: 300 });
  await open(page);
  await problem(page, 'other').click();
  await page.evaluate(() => { const b = document.querySelector<HTMLButtonElement>('[data-report-send]'); b?.click(); b?.click(); document.querySelector<HTMLButtonElement>('[data-report-send]')?.click(); });
  await view(page, 'sent').waitFor();
  expect(site.calls.filter((c) => c.route === 'sticker/report')).toHaveLength(1);
});

test('no network: a clear word, the words are kept, and it goes by itself as the SAME report when the network is back', async ({ page }, info) => {
  phoneOnly(info);
  const site = await installSticker(page, { report: 'offline' });
  await open(page);
  await problem(page, 'other').click();
  await page.locator('#r-details').fill('רעש חזק');
  await page.locator('#r-phone').fill('0501234567');
  await send(page).click();
  await page.locator('[data-note="offline"]').waitFor();
  await expect(page.locator('#r-details')).toHaveValue('רעש חזק');
  await expect(page.locator('#r-phone')).toHaveValue('0501234567'); // a failed report keeps the number for another try
  await save(page, info, 'report-offline');
  site.report = [{ status: 200, body: { state: 'received' } }];
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await view(page, 'sent').waitFor();
  const sent = site.calls.filter((c) => c.route === 'sticker/report');
  expect(sent).toHaveLength(2);
  expect(sent[0].fields.client_request_id).toBe(sent[1].fields.client_request_id);
  await expect(page.locator('.msg')).toContainText('נעדכן בהודעה');
  await page.locator('[data-k="sentAgain"]').click();
  await expect(page.locator('#r-phone')).toHaveValue('');
});

test('no answer while the phone has a network: tried again by the clock as the same report; an edit takes the promise away', async ({ page }, info) => {
  phoneOnly(info);
  const site = await installSticker(page, { report: 'offline' });
  await open(page);
  await problem(page, 'other').click();
  await send(page).click();
  await page.locator('[data-note="offline"]').waitFor();
  await page.locator('#r-details').fill('x'); // a changed report does not go by itself, so the page stops saying it will
  await expect(page.locator('[data-note]')).toHaveCount(0);
  await send(page).click();
  await page.locator('[data-note="offline"]').waitFor();
  site.report = [{ status: 200, body: { state: 'received' } }];
  await view(page, 'sent').waitFor({ timeout: 30_000 }); // no "online" event and no press
  const ids = site.calls.filter((c) => c.route === 'sticker/report').map((c) => c.fields.client_request_id);
  expect(ids).toHaveLength(3);
  expect(ids[2]).toBe(ids[1]);
});

for (const [name, status] of [['many', 429], ['unreached', 0]] as const) {
  test(`a scan that got no card (${name}) still says what a person in danger does`, async ({ page }, info) => {
    phoneOnly(info);
    await installSticker(page, { card_status: status });
    await open(page);
    await view(page, name).waitFor();
    await expect(page.locator('main [data-urgent]')).toContainText('כפתור הפעמון');
    await expect(page.locator('[data-call]')).toHaveCount(0);
    await save(page, info, `report-${name}-no-card`);
  });
}

test('a first scan refused for its rate: the bell and the number of this sticker', async ({ page }, info) => {
  phoneOnly(info);
  await installSticker(page, { card_status: 429, help: { kind: 'elevator', emergency_phone: '03-555-0100' } });
  await open(page);
  await view(page, 'many').waitFor();
  await expect(page.locator('main [data-urgent]')).toContainText('כפתור הפעמון');
  await expect(page.locator('main [data-urgent] [data-call]')).toBeVisible();
  await save(page, info, 'report-many-help');
});

test('the question "was it reported already" is refused for its rate: the report itself is still sent', async ({ page }, info) => {
  phoneOnly(info);
  const site = await installSticker(page, { check_status: 429 });
  await open(page);
  await problem(page, 'between').click();
  await send(page).click();
  await view(page, 'sent').waitFor();
  expect(site.calls.map((c) => c.route)).toEqual(['sticker', 'sticker/check', 'sticker/report']);
});

test('the page itself without a network offers another try', async ({ page }, info) => {
  phoneOnly(info);
  const site = await installSticker(page, { card_status: 0 });
  await open(page);
  await view(page, 'unreached').waitFor();
  await save(page, info, 'report-unreached');
  site.card_status = 200;
  await page.locator('[data-k="retry"]').click();
  await problem(page, 'door').waitFor();
});

test('too many reports: when to try again, the bell\'s call, and the way back with the words kept', async ({ page }, info) => {
  phoneOnly(info);
  await installSticker(page, { report: [{ status: 429, body: { code: 'rate_limited', retry_after_s: 1190 } }] });
  await open(page);
  await problem(page, 'other').click();
  await page.locator('#r-details').fill('x');
  await send(page).click();
  await view(page, 'many').waitFor();
  await expect(page.locator('.msg-body').first()).toContainText('20');
  await expect(page.locator('[data-call]')).toBeVisible();
  await expect(page.locator('main [data-urgent]')).toContainText('כפתור הפעמון');
  await save(page, info, 'report-many');
  await page.locator('[data-k="back"]').click();
  await expect(page.locator('#r-details')).toHaveValue('x');
});

test('a large photo is made small before it travels; a file that is no photo is refused with a clear word', async ({ page }, info) => {
  phoneOnly(info);
  const site = await installSticker(page);
  await open(page);
  await problem(page, 'other').click();
  const big = await page.evaluate(async () => {
    const c = document.createElement('canvas');
    c.width = 4000; c.height = 3000;
    const x = c.getContext('2d')!;
    for (let i = 0; i < 4000; i += 8) for (let j = 0; j < 3000; j += 8) { x.fillStyle = `rgb(${(i * 7 + j * 13) % 256},${(i * j) % 256},${(i + j * 3) % 256})`; x.fillRect(i, j, 8, 8); }
    const b = await new Promise<Blob>((done) => c.toBlob((v) => done(v!), 'image/png'));
    let s = '';
    const u = new Uint8Array(await b.arrayBuffer());
    for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192));
    return btoa(s);
  });
  await page.locator('[data-k="photo"]').setInputFiles({ name: 'IMG.png', mimeType: 'image/png', buffer: Buffer.from(big, 'base64') });
  await page.locator('[data-photo-on]').waitFor();
  await save(page, info, 'report-photo');
  await page.locator('[data-k="photo"]').setInputFiles({ name: 'a.heic', mimeType: 'image/heic', buffer: Buffer.from('not a picture') });
  await page.locator('[data-note="photoType"]').waitFor();
  await send(page).click();
  await view(page, 'sent').waitFor();
  expect(site.calls.at(-1)?.photo).toBeGreaterThan(1000);
  expect(site.calls.at(-1)?.photo).toBeLessThan(2_000_000);
});

test('a bad telephone is said at the field; a photo that was not kept is said after the report', async ({ page }, info) => {
  phoneOnly(info);
  await installSticker(page, { report: [{ status: 422, body: { code: 'invalid', fields: [{ field: 'phone', code: 'format' }] } }, { status: 200, body: { state: 'received', photo_saved: false } }] });
  await open(page);
  await problem(page, 'other').click();
  await page.locator('#r-phone').fill('12');
  await send(page).click();
  await page.locator('[data-note="phoneBad"]').waitFor();
  await expect(page.locator('#r-phone')).toBeFocused();
  await expect(page.locator('#r-phone')).toHaveAttribute('aria-invalid', 'true');
  await page.locator('#r-phone').fill('0501234567');
  await send(page).click();
  await view(page, 'sent').waitFor();
  await expect(page.locator('.msg')).toContainText('התמונה לא נשמרה');
});

test('another sticker scanned in the same tab opens it; a gate without a desk number has no urgent strip', async ({ page }, info) => {
  phoneOnly(info);
  const site = await installSticker(page);
  await open(page);
  await problem(page, 'between').click();
  Object.assign(site.card, { name: 'שער החניון', kind: 'gate', problems: ['no_open', 'other'], emergency_phone: '' });
  await page.evaluate((c) => { window.location.hash = `#s.${c}`; }, CODE_2);
  await problem(page, 'no_open').waitFor();
  expect(site.calls.at(-1)?.token).toBe(CODE_2);
  await expect(page.locator('[data-urgent]')).toHaveCount(0);
  await expect(page.locator('[aria-pressed="true"]')).toHaveCount(0);
  await save(page, info, 'report-gate');
});

test('dark', async ({ page }, info) => {
  phoneOnly(info);
  await installSticker(page, { card: { theme: 'dark' } });
  await open(page);
  await problem(page, 'between').click();
  await save(page, info, 'report-dark');
});

// ---------------------------------------------------------------- the management page

const TAGS = '/tickets/maintenance/tags';
const app = async (page: Page, lang: string, hash: string, scheme = 'light') => {
  test.setTimeout(240_000); // the dev server compiles the whole application for the first page of each worker
  await page.route('**/api/v1/me/prefs', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ prefs: lang === 'en' ? { 'ui.lang': 'en' } : {}, stored: lang === 'en' ? ['ui.lang'] : [] }) }));
  if (lang === 'en') await knowsEnglish(page);
  await gotoApp(page, `/?design=a&skin=classic&scheme=${scheme}#${hash}`);
  await inLang(page, lang);
};
const PAGE = 'maint-stickers-page';

for (const [name, mode, lang, scheme] of [['stickers', 'demo', 'he', 'light'], ['stickers-en', 'demo', 'en', 'light'], ['stickers-dark', 'demo', 'he', 'dark'], ['stickers-worst', 'worst', 'he', 'light'], ['stickers-stopped', 'stopped', 'he', 'light'], ['stickers-empty', 'empty', 'he', 'light']] as const) {
  test(`${name}: nothing is cut and nothing scrolls`, async ({ page }, info) => {
    await installStickers(page, mode);
    await app(page, lang, TAGS, scheme);
    await page.locator(PAGE).waitFor();
    if (mode !== 'empty') {
      await page.locator('[data-sticker="a2"]').waitFor();
      for (const id of ['a1', 'a2', 'g1']) await page.locator(`[data-sticker="${id}"] [role="checkbox"]`).check();
      await expect(page.locator('[data-sticker="a1"] [role="checkbox"]')).toBeChecked();
    }
    await save(page, info, name);
    expect(await cut(page, PAGE)).toEqual([]);
  });
}

test('the setting is off: the tags page is the one of today', async ({ page }) => {
  await installStickers(page, 'off');
  await app(page, 'he', TAGS);
  await page.locator('[data-maint-stickers]').waitFor();
  await expect(page.locator(PAGE)).toHaveCount(0);
});

test('a new sticker, its code replaced, turned off and on, and removed', async ({ page }, info) => {
  const site = await installStickers(page);
  await app(page, 'he', TAGS);
  await page.locator('[data-sticker-add]').click();
  await page.locator('[data-sticker-create]').click();
  await expect(page.locator('[data-sticker-new] [role="alert"]')).toBeVisible();
  expect(site.calls.filter((c) => c.method === 'POST')).toHaveLength(0);
  await page.locator('input[data-sticker-field="name"]').fill('מעלית 4');
  await page.locator('input[data-sticker-field="place"]').fill('בניין ג׳');
  await page.locator('sw-dropdown[data-sticker-field="department"]').click();
  await page.getByRole('option', { name: 'אחזקה' }).click();
  await save(page, info, 'stickers-new');
  await page.locator('[data-sticker-create]').click();
  await expect(page.locator('[data-sticker="n1"] [role="checkbox"]')).toBeChecked(); // ready to be printed
  expect(site.calls.find((c) => c.method === 'POST')?.body).toEqual({ name: 'מעלית 4', place: 'בניין ג׳', kind: 'elevator', department_id: 'dept-maint' });

  const more = (id: string) => page.locator(`[data-sticker="${id}"] sw-button`).click();
  await more('a2');
  await save(page, info, 'stickers-one');
  await page.locator('[data-sticker-replace]').click();
  await save(page, info, 'stickers-replace');
  await page.locator('[data-sticker-yes]').click();
  await expect(page.locator('[data-sticker-ask]')).toHaveCount(0);
  await more('a2');
  await page.locator('[data-sticker-switch]').click();
  await expect(page.locator('[data-sticker="a2"] [data-off]')).toBeVisible();
  await expect(page.locator('[data-sticker="a2"] [role="checkbox"]')).toBeDisabled(); // a dead label is not printed
  await more('a2');
  await page.locator('[data-sticker-remove]').click();
  await page.locator('[data-sticker-yes]').click();
  await expect(page.locator('[data-sticker="a2"]')).toHaveCount(0);
  expect(site.calls.filter((c) => c.method !== 'GET').map((c) => `${c.method} ${c.path}`)).toEqual(['POST ', 'POST a2/replace', 'POST a2/state', 'DELETE a2']);
});

test('a new code whose list was not read again is not said to be there, and the dead one is not marked for printing', async ({ page }) => {
  const site = await installStickers(page);
  await app(page, 'he', TAGS);
  const mark = page.locator('[data-sticker="a2"] [role="checkbox"]');
  await mark.click();
  await expect(mark).toBeChecked();
  let broken = true;
  await page.route('**/api/v1/maintenance/stickers', (r) => (broken && r.request().method() === 'GET' ? r.fulfill({ status: 500, json: {} }) : r.fallback()));
  await page.locator('[data-sticker="a2"] sw-button').click();
  await page.locator('[data-sticker-replace]').click();
  await page.locator('[data-sticker-yes]').click();
  const note = page.locator('[data-unverified]');
  await expect(note).toBeVisible();
  await expect(page.locator(`${PAGE} .toast`)).toHaveCount(0);
  await expect(mark).not.toBeChecked();
  broken = false;
  await note.getByRole('button').click();
  await expect(page.locator(`${PAGE} .toast`)).toContainText('נוצר קוד חדש');
  await expect(note).toHaveCount(0);
  await expect(mark).toBeChecked();
  expect(site.calls.filter((c) => c.method === 'POST')).toHaveLength(1); // reading again never sends the action again
});

test('the paper: real millimetres on an A4, one page after another', async ({ page }, info) => {
  test.skip(info.project.name === 'tablet', 'the same paper');
  await installStickers(page, 'worst');
  await page.addInitScript(() => { // keep the printed frame instead of opening the print window
    const add = Node.prototype.appendChild;
    Node.prototype.appendChild = function <T extends Node>(this: Node, n: T): T {
      const out = add.call(this, n) as T;
      if (n instanceof HTMLIFrameElement && n.hasAttribute('data-sw-print')) n.addEventListener('load', () => { (window as unknown as { paper: string }).paper = n.contentDocument?.documentElement.outerHTML ?? ''; }, { capture: true });
      return out;
    };
  });
  await app(page, 'he', TAGS);
  await page.locator('[data-sticker="a1"]').waitFor();
  await page.locator('[data-sticker-all] [role="checkbox"]').check();
  if (info.project.name === 'mobile') {
    await page.locator('[data-sticker-print-open]').click();
    await save(page, info, 'stickers-print');
  }
  const { SIZES, STICKER_CSS } = await import('../src/maintenance/stickers-model');
  const sheet = await page.context().newPage();
  let paper = '';
  for (const z of SIZES) {
    if (info.project.name === 'mobile' && z.id !== 's') await page.locator('[data-sticker-print-open]').click();
    await page.locator('sw-dropdown[data-sticker-size]').click();
    await page.getByRole('option', { name: `${z.w}×${z.h}` }).click();
    await page.evaluate(() => { (window as unknown as { paper: string }).paper = ''; });
    await page.locator('[data-sticker-print-go]').click();
    await page.waitForFunction(() => !!(window as unknown as { paper: string }).paper);
    paper = await page.evaluate(() => (window as unknown as { paper: string }).paper);
    await sheet.setContent(paper);
    await sheet.evaluate((css) => { const s = new CSSStyleSheet(); s.replaceSync(css.replace(/@page[^}]*}/, '')); document.adoptedStyleSheets = [s]; }, STICKER_CSS);
    const box = await sheet.evaluate(() => { const mm = 25.4 / 96; const r = document.querySelector('.label')!.getBoundingClientRect(); const a = document.querySelector('.a4')!.getBoundingClientRect(); return [r.width * mm, r.height * mm, a.width * mm, a.height * mm]; });
    for (const [i, want] of [z.w, z.h, 210, 297].entries()) expect(Math.abs(box[i] - want), `${z.id} ${i}`).toBeLessThan(0.3);
    const spill = await sheet.evaluate(() => [...document.querySelectorAll<HTMLElement>('.a4')].filter((a) => [...a.children].some((c) => c.getBoundingClientRect().bottom > a.getBoundingClientRect().bottom || c.getBoundingClientRect().left < a.getBoundingClientRect().left)).length);
    expect(spill, z.id).toBe(0);
    const inside = await sheet.evaluate(() => [...document.querySelectorAll<HTMLElement>('.label')].filter((l) => [...l.querySelectorAll('svg, .a')].some((c) => { const b = c.getBoundingClientRect(); const o = l.getBoundingClientRect(); return b.bottom > o.bottom + 0.5 || b.top < o.top - 0.5 || b.left < o.left - 0.5 || b.right > o.right + 0.5; })).length);
    expect(inside, `${z.id}: a code or a call cut by its label`).toBe(0);
    if (OUT && info.project.name === 'desktop') {
      await sheet.setViewportSize({ width: 794, height: 1123 });
      await sheet.screenshot({ path: path.join(OUT, `paper-${z.id}.png`) });
    }
  }
  // the browser's own paper: as many A4 pages as sheets, none empty between them
  await sheet.setContent(paper);
  await sheet.evaluate((css) => { const s = new CSSStyleSheet(); s.replaceSync(css); document.adoptedStyleSheets = [s]; }, STICKER_CSS);
  const want = await sheet.locator('.a4').count();
  const pdf = (await sheet.pdf({ preferCSSPageSize: true })).toString('latin1');
  expect(pdf.match(/\/Type \/Page\b/g)?.length).toBe(want);
  const [, w, h] = /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(pdf) ?? [];
  expect(Math.abs(Number(w) - 595.28)).toBeLessThan(1.5);
  expect(Math.abs(Number(h) - 841.89)).toBeLessThan(1.5);
});

// ---------------------------------------------------------------- the approval queue

for (const lang of ['he', 'en']) {
  test(`a sticker's report in the queue, ${lang}`, async ({ page }, info) => {
    await installIntake(page);
    await app(page, lang, '/tickets');
    await page.locator('[data-intake-chip]').click();
    await expect(page.locator('[data-intake-from="sticker"]')).toHaveCount(2);
    await save(page, info, `queue-list-${lang}`);
    await page.locator('[data-intake-row="i1"]').click();
    // the report that speaks of danger is first, although it came second
    await expect(page.locator('[data-sticker-one="r2"][data-danger]')).toContainText('<b>twice</b>'); // words, never markup
    await expect(page.locator('[data-sticker-other]')).toHaveText(lang === 'en' ? 'Noise or shaking' : 'רעש או רעידות'); // its own problem, not the draft's
    await expect(page.locator('[data-sticker-danger-more]')).toContainText('2');
    await save(page, info, `queue-danger-${lang}`);
    await page.locator('[data-intake-reject]').click();
    await expect(page.locator('[data-intake-block]')).toHaveCount(0); // a number typed at a wall is never blocked
    await page.locator('tickets-sticker-report sw-pager').getByRole('button').last().click();
    await page.locator('[data-sticker-photo] img').waitFor();
    await expect(page.locator('[data-sticker-one="r1"]')).toContainText('•••• 0041');
    await expect(page.locator('[data-sticker-other]')).toHaveCount(0);
    await page.locator('[data-intake-reject]').click();
    await save(page, info, `queue-${lang}`);
    await page.locator('[data-intake-back]').click();
    await page.locator('[data-intake-row="i3"]').click();
    await expect(page.locator('tickets-sticker-report')).toHaveCount(0);
    await page.locator('[data-intake-reject]').click();
    await expect(page.locator('[data-intake-block]')).toHaveCount(1);
  });
}

for (const lang of ['he', 'en']) {
  test(`the answer about danger in the queue, ${lang}`, async ({ page }, info) => {
    await installIntake(page, { all: 'yes', r1: 'yes', r2: 'unanswered', answers: { yes: 1, no: 0, unanswered: 2 } });
    await app(page, lang, '/tickets');
    await page.locator('[data-intake-chip]').click();
    await expect(page.locator('[data-intake-danger]')).toHaveCount(1); // the gate was not asked about
    await expect(page.locator('[data-intake-row="i1"] [data-intake-danger="yes"]')).toBeVisible();
    expect(await cut(page, 'tickets-intake-chip')).toEqual([]);
    await save(page, info, `danger-list-${lang}`);
    await page.locator('[data-intake-row="i1"]').click();
    await expect(page.locator('[data-sticker-answer]')).toHaveAttribute('data-answer', 'yes');
    await expect(page.locator('[data-sticker-answers]')).toHaveText(lang === 'en' ? 'Yes: 1 · No: 0 · No answer: 2' : 'כן: 1 · לא: 0 · לא ענו: 2');
    await expect(page.locator('[data-sticker-one="r1"][data-danger] [data-sticker-said="yes"]')).toBeVisible();
    await save(page, info, `danger-draft-${lang}`);
  });
}

for (const act of ['approve', 'reject']) {
  test(`a danger that joined while the request was open is read before the ${act}`, async ({ page }, info) => {
    const lang = act === 'approve' ? 'he' : 'en';
    await installIntake(page);
    let first: { reports: unknown[] } | null = null;
    const sent: number[] = [];
    await page.route('**/api/v1/tickets/intake/drafts/i1**', (r) => {
      if (r.request().method() === 'POST') {
        sent.push((r.request().postDataJSON() as { revision: number }).revision);
        return sent.length === 1 ? r.fulfill({ status: 409, json: { code: 'draft_changed', user_message: '', retryable: false } }) : r.fulfill({ json: act === 'approve' ? { ticket_id: 't1', number: 77, reply_queued: false } : { ok: true, blocked: false } });
      }
      if (!sent.length) return r.fallback();
      const joined = { id: 'r9', at: '2026-12-22T11:58:00Z', details: 'יש אדם לכוד', lang: 'he', phone_masked: null, has_photo: false, danger: true, problem: 'between' };
      return r.fulfill({ json: { ...first, revision: 2, urgency: 'urgent', flags: ['safety'], report_count: 4, reports: [...(first?.reports ?? []), joined] } });
    });
    await app(page, lang, '/tickets');
    await page.locator('[data-intake-chip]').click();
    const read = page.waitForResponse('**/tickets/intake/drafts/i1');
    await page.locator('[data-intake-row="i1"]').click();
    first = (await (await read).json()) as { reports: unknown[] };
    const decide = async () => {
      if (act === 'reject') await page.locator('[data-intake-reject]').click();
      await page.locator(act === 'reject' ? '[data-intake-reason="spam"]' : '[data-intake-approve]').click();
    };
    await decide();
    await expect(page.locator('[data-intake-error]')).toHaveText(lang === 'en' ? 'A report of danger joined. Read it before you decide.' : 'הצטרף דיווח על סכנה. קראו אותו לפני ההחלטה.');
    await expect(page.locator('[data-sticker-one="r9"][data-danger]')).toContainText('יש אדם לכוד'); // the new one, although another danger came before it
    await expect(page.locator('[data-intake-reason]')).toHaveCount(0);
    await save(page, info, `queue-joined-${lang}`);
    await decide();
    await expect(page.locator('[data-intake-ok]')).toBeVisible();
    await expect(page.locator('[data-intake-error]')).toHaveCount(0);
    expect(sent).toEqual([1, 2]);
  });
}

for (const other of [false, true]) {
  test(`the queue: what an approval opens is what the fields show, ${other ? 'the title of somebody else' : 'the title that was typed'}`, async ({ page }) => {
    await installIntake(page);
    const MINE = 'תקיעה בקומה 3';
    const HIS = 'המעלית תקועה';
    let first: Record<string, unknown> = {};
    let saved: Record<string, unknown> = {};
    const sent: string[] = [];
    await page.route('**/api/v1/tickets/intake/drafts/i1**', (r) => {
      const how = r.request().method();
      if (how === 'GET') return sent.length ? r.fulfill({ json: saved }) : r.fallback();
      const b = r.request().postDataJSON() as { revision: number; values?: { title: string } };
      sent.push(`${how} ${b.revision}`);
      if (how === 'POST') return r.fulfill({ json: { ticket_id: 't1', number: 77, reply_queued: false } });
      if (sent.length === 1) {
        saved = { ...first, revision: 2, edited: other ? { title: HIS } : {} };
        return r.fulfill({ status: 409, json: { code: 'draft_changed', user_message: '', retryable: false } });
      }
      saved = { ...saved, revision: b.revision + 1, edited: b.values };
      return r.fulfill({ json: saved });
    });
    await app(page, 'he', '/tickets');
    await page.locator('[data-intake-chip]').click();
    const read = page.waitForResponse('**/tickets/intake/drafts/i1');
    await page.locator('[data-intake-row="i1"]').click();
    first = (await (await read).json()) as Record<string, unknown>;
    const title = page.locator('[data-intake-field="title"]');
    await title.fill(MINE);
    await title.blur();
    await expect(page.locator('[data-intake-error]')).toHaveText('הפנייה השתנתה. נטען מחדש.');
    await expect(title).toHaveValue(other ? HIS : MINE);
    await expect(page.locator('[data-intake-approve]')).toBeEnabled();
    await page.locator('[data-intake-approve]').click();
    await expect(page.locator('[data-intake-ok]')).toBeVisible();
    expect(sent).toEqual(other ? ['PUT 1', 'POST 2'] : ['PUT 1', 'PUT 2', 'POST 3']);
    expect((saved.edited as { title?: string }).title).toBe(other ? HIS : MINE);
  });
}

test('the queue: a field that is left while another is being saved is saved too', async ({ page }) => {
  await installIntake(page);
  const sent: unknown[] = [];
  let first: Record<string, unknown> = {};
  let edited: Record<string, unknown> = {};
  await page.route('**/api/v1/tickets/intake/drafts/i1', async (r) => {
    if (r.request().method() !== 'PUT') return r.fallback();
    const b = r.request().postDataJSON() as { revision: number; values: Record<string, unknown> };
    sent.push(b);
    edited = { ...edited, ...b.values };
    await new Promise((done) => setTimeout(done, 1000));
    return r.fulfill({ json: { ...first, revision: b.revision + 1, edited } });
  });
  await app(page, 'he', '/tickets');
  await page.locator('[data-intake-chip]').click();
  const read = page.waitForResponse('**/tickets/intake/drafts/i1');
  await page.locator('[data-intake-row="i1"]').click();
  first = (await (await read).json()) as Record<string, unknown>;
  await page.locator('[data-intake-field="title"]').fill('תקיעה בקומה 3');
  await page.locator('[data-intake-field="title"]').press('Tab'); // the field is saved when it is left, as by a person
  await expect.poll(() => sent.length).toBe(1);
  await page.locator('[data-intake-field="priority_key"]').selectOption('low');
  await expect.poll(() => sent).toEqual([{ revision: 1, values: { title: 'תקיעה בקומה 3' } }, { revision: 2, values: { priority_key: 'low' } }]);
  await expect(page.locator('[data-intake-field="title"]')).toHaveValue('תקיעה בקומה 3');
  await expect(page.locator('[data-intake-field="priority_key"]')).toHaveValue('low');
});

test('the queue: a request that somebody else decided meanwhile goes back to the list', async ({ page }) => {
  await installIntake(page);
  await page.route('**/api/v1/tickets/intake/drafts/i1/approve', (r) => r.fulfill({ status: 409, json: { code: 'draft_changed', user_message: '', retryable: false } }));
  await app(page, 'he', '/tickets');
  await page.locator('[data-intake-chip]').click();
  await page.locator('[data-intake-row="i1"]').click();
  await page.locator('[data-intake-detail]').waitFor();
  await page.route('**/api/v1/tickets/intake/drafts/i1', (r) => r.fulfill({ status: 404, json: { code: 'not_found', user_message: '', retryable: false } }));
  await page.locator('[data-intake-approve]').click();
  await expect(page.locator('[data-intake-error]')).toHaveText('הפנייה השתנתה. נטען מחדש.');
  await expect(page.locator('[data-intake-list]')).toBeVisible();
});

test('the queue: "not asked" and an older server say nothing about danger; one answer is said once', async ({ page }) => {
  await installIntake(page, { all: null });
  await app(page, 'he', '/tickets');
  await page.locator('[data-intake-chip]').click();
  await page.locator('[data-intake-row="i1"]').click();
  await page.locator('tickets-sticker-report .from').waitFor();
  await expect(page.locator('[data-sticker-answer], [data-sticker-said], [data-intake-danger]')).toHaveCount(0);
});

// ---------------------------------------------------------------- the settings

for (const lang of ['he', 'en']) {
  test(`who gets the approval message, ${lang}: three numbers by default, the risk beside "everyone", a refused save goes back`, async ({ page }, info) => {
    const site = await installIntakeSettings(page, { stickers: true });
    await app(page, lang, '/system/tickets?tab=channel');
    const box = page.locator('[data-intake="sticker_reply_to"]');
    const all = box.locator('input[value="all"]');
    await box.scrollIntoViewIfNeeded();
    await expect(box.locator('input[value="first3"]')).toBeChecked();
    await expect(all).toHaveAccessibleDescription(lang === 'en' ? /may reach a stranger, also at night/ : /עלולה להגיע לאדם זר, וגם בלילה/);
    await save(page, info, `settings-${lang}`);
    site.refuse = true;
    await all.click();
    await expect(box.locator('input[value="first3"]')).toBeChecked();
    expect(site.saved).toEqual([]);
    site.refuse = false;
    await all.click();
    await expect.poll(() => site.saved).toEqual([{ sticker_reply_to: 'all' }]);
    await expect(all).toBeChecked();
    expect(await wide(page)).toBeLessThanOrEqual(0);
  });
}

test('the settings: closed while the stickers are off, absent on an older server', async ({ page }) => {
  await installIntakeSettings(page, { stickers: false });
  await app(page, 'he', '/system/tickets?tab=channel');
  await expect(page.locator('[data-intake="sticker_reply_to"] input[value="all"]')).toBeDisabled();
  await expect(page.locator('[data-intake="sticker_night_ring"] input[value="never"]')).toBeDisabled();
  await installIntakeSettings(page, { stickers: false, older: true });
  await page.reload();
  await page.locator('[data-card="intake-settings"]').waitFor();
  await expect(page.locator('[data-intake="sticker_reply_to"]')).toHaveCount(0);
  await expect(page.locator('[data-intake="stickers"], [data-intake="sticker_night_ring"]')).toHaveCount(0);
});

for (const lang of ['he', 'en']) {
  test(`what rings at night, ${lang}: the question by default, each choice saved alone, a refused save goes back`, async ({ page }, info) => {
    const site = await installIntakeSettings(page, { stickers: true });
    await app(page, lang, '/system/tickets?tab=channel');
    const box = page.locator('[data-intake="sticker_night_ring"]');
    await box.scrollIntoViewIfNeeded();
    await expect(box.locator('input[value="ask"]')).toBeChecked();
    await expect(box.locator('input[value="never"]')).toHaveAccessibleDescription(lang === 'en' ? /wake nobody at night/ : /לא יעיר אף אחד בלילה/);
    await save(page, info, `danger-settings-${lang}`);
    site.refuse = true;
    await box.locator('input[value="never"]').click();
    await expect(box.locator('input[value="ask"]')).toBeChecked();
    site.refuse = false;
    await box.locator('input[value="always"]').click();
    await expect.poll(() => site.saved).toEqual([{ sticker_night_ring: 'always' }]);
    await expect(box.locator('input[value="always"]')).toBeChecked();
    expect(await wide(page)).toBeLessThanOrEqual(0);
  });
}
