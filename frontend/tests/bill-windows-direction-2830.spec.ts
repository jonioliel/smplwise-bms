import { expect, test, type Locator, type Page } from '@playwright/test';
import { EL, open, screen, type Ctl } from './electricity-ui';
// Needs the Vite DEV server (the electricity harness page), as bill-catch-up-hold-2820.spec.ts. Every project: desktop, tablet, mobile.
//   --project=desktop --project=tablet --project=mobile

// BILL-WINDOWS-DIRECTION-2830: the windows of a bill in English. A Hebrew name does not turn round what is written after it, and the arrow of a change goes from what was to what will be.
type Lang = 'he' | 'en';
const speak = (page: Page, lang: Lang) => page.addInitScript((l) => { if (location.protocol.startsWith('http')) localStorage.setItem('sw.ui.lang', l); }, lang); // an empty page keeps nothing
const issueDialog = async (page: Page, sameDays: Ctl['sameDays']) => {
  await open(page, `${EL}/bills/b101`, { ctl: { sameDays } });
  await screen(page, 'bill');
  await page.locator('[data-act="issue"]').click();
  return page.locator('[data-dialog="issue"]');
};
/** The pieces in the order the eye meets them: line by line, and in a line from the side where the page begins. */
const seen = (row: Locator, pieces: string[]) => row.evaluate((el, list) => {
  const rtl = getComputedStyle(el).direction === 'rtl';
  const nodes: Text[] = [];
  for (const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); w.nextNode(); ) nodes.push(w.currentNode as Text);
  const found = list.map((piece) => {
    const node = nodes.find((t) => t.data.includes(piece));
    if (!node) throw new Error(`not in one text: ${piece}`);
    const r = document.createRange();
    r.setStart(node, node.data.indexOf(piece));
    r.setEnd(node, node.data.indexOf(piece) + piece.length);
    const b = r.getClientRects()[0];
    return { piece, line: Math.round((b.top + b.bottom) / 2), x: rtl ? -b.right : b.left };
  });
  return found.sort((a, b) => (Math.abs(a.line - b.line) > 8 ? a.line - b.line : a.x - b.x)).map((f) => f.piece);
}, pieces);

for (const [lang, last] of [['en', '30 September'], ['he', '30 בספטמבר']] as const) {
  test(`${lang}: another bill of the same days reads name, number, days`, async ({ page }) => {
    await speak(page, lang);
    const row = (await issueDialog(page, 'many')).locator('[data-same-days-row]').first();
    await expect(row).toContainText('2026-09-0002');
    const order = ['גל-טק', '2026-09-0002', '16', last.slice(0, 2)];
    expect(await seen(row, order)).toEqual(order);
  });
}

for (const [lang, arrow] of [['en', '→'], ['he', '←']] as const) {
  test(`${lang}: a jump that is taken off, the arrow goes from the bill as it is to the bill as it will be`, async ({ page }) => {
    await speak(page, lang);
    await (await issueDialog(page, 'readings')).locator('[data-take-off]').first().click();
    const after = page.locator('[data-dialog="jump"] [data-jump-after] dd');
    await expect(after).toHaveCount(2);
    await expect(after.first().locator('[data-after]')).not.toHaveText('…');
    for (const i of [0, 1]) await expect(after.nth(i)).toHaveText(new RegExp(`^\\S.*\\d.* ${arrow} .*\\d`));
  });

  test(`${lang}: a corrected price, the arrow goes from the old one to the new one`, async ({ page }) => {
    await speak(page, lang);
    await open(page, '/system/infra/prices');
    await screen(page, 'settings-prices');
    await page.locator('[data-tariff-row="t1"]').click();
    const d = page.locator('[data-dialog="tariff"]');
    await d.locator('[data-tariff-price]').fill('0.5500');
    await d.locator('[data-tariff-from]').fill('2026-07-01');
    await d.locator('[data-save]').click();
    await expect(d.locator('.alert.warn')).toContainText(new RegExp(`\\d\\.\\d{4}\\s₪ .* ${arrow} 0\\.5500\\s₪`));
  });
}
