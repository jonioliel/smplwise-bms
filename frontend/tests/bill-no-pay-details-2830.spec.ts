import { test, expect, type Page, type TestInfo } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { settle } from './helpers/settle';
import { EL, noOverflow, open, screen, watchErrors, type Ctl } from './electricity-ui';
import { installWaterMock, waterUrl } from './wkwater-mocks';
// Needs the Vite DEV server (the electricity harness page), as electricity-bills.spec.ts. Every project: desktop, tablet, mobile.
//   --project=desktop --project=tablet --project=mobile

// BILL-NO-PAY-DETAILS-2830: nobody wrote how to pay, so the tenant does not see it on the bill. The issue dialog says so, with a key to the settings for whoever
// may write it. It stops nothing.
const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'design', 'evidence', 'BILL-NO-PAY-DETAILS-2830');
const SAYS = 'הדייר לא יראה איך לשלם, כי פרטי התשלום עוד לא מולאו.';
const SAYS_EN = 'The tenant will not see how to pay: details not filled in yet.';
const shot = async (page: Page, info: TestInfo, name: string) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(DIR, `${name}-${info.project.name}.png`) });
};
/** The dialog does not scroll, could be 24 pixels longer before it does (the letters of another phone are wider), and nothing sticks out of the page. */
const ROOM = 24;
const roomOf = (page: Page) => page.locator('[data-dialog="issue"]').evaluate((d) => {
  const sheet = d.shadowRoot?.querySelector('sw-sheet')?.shadowRoot?.querySelector<HTMLElement>('.sheet');
  const body = sheet?.querySelector('.body');
  return sheet && body ? parseFloat(getComputedStyle(sheet).maxHeight) - sheet.offsetHeight - (body.scrollHeight - body.clientHeight) : NaN;
});
const fits = async (page: Page) => {
  await settle(page);
  const over = await page.locator('[data-dialog="issue"]').evaluate((d) => {
    const boxes = Array.from(d.shadowRoot?.querySelectorAll('*') ?? []).flatMap((e) => [e, ...Array.from(e.shadowRoot?.querySelectorAll('*') ?? [])]);
    return boxes.filter((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight - e.clientHeight > 1).map((e) => `${e.localName}.${e.className} +${e.scrollHeight - e.clientHeight}`);
  });
  expect(over).toEqual([]);
  const room = await roomOf(page);
  test.info().annotations.push({ type: 'room', description: `${Math.round(room)}` });
  expect(room, 'pixels to spare before the dialog scrolls').toBeGreaterThanOrEqual(ROOM);
  await noOverflow(page);
};
const elecDialog = async (page: Page, ctl: Ctl, scheme?: 'dark') => {
  await open(page, `${EL}/bills/b101`, { ctl, ...(scheme ? { scheme } : {}) });
  await screen(page, 'bill');
  await page.locator('[data-act="issue"]').click();
  return page.locator('[data-dialog="issue"]');
};

/** A phone of 667 pixels: the longest case may scroll there, and the buttons stay on the screen all the same. */
const LOW = { width: 375, height: 667 };
const buttonsStay = async (page: Page) => {
  await settle(page);
  const room = await roomOf(page);
  test.info().annotations.push({ type: 'room', description: `${Math.round(room)}` });
  const d = page.locator('[data-dialog="issue"]');
  const buttons = d.locator('sw-button[slot="actions"]');
  expect(await buttons.count()).toBeGreaterThan(1);
  for (const b of await buttons.all()) {
    await expect(b).toBeInViewport({ ratio: 1 });
    // nothing lies over it: whatever is hit in its middle is the button itself
    expect(await b.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return (el.getRootNode() as Document | ShadowRoot).elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === el;
    })).toBe(true);
  }
  await noOverflow(page);
};

/** The line of another bill, as it is read on the screen: who, the number of the bill, and the days, one after the other. */
const inOrder = async (page: Page, words: string[]) => {
  const read = await page.locator('[data-dialog="issue"] [data-same-days-row]').first().evaluate((row, list) => {
    const rtl = getComputedStyle(row).direction === 'rtl';
    const nodes: Text[] = [];
    const walk = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) nodes.push(walk.currentNode as Text);
    let after = 0; // in the text itself they stand in this order; each is looked for after the one before it
    const all = nodes.map((n) => n.data).join('');
    const at = list.map((word) => {
      const start = all.indexOf(word, after);
      if (start < 0) return { word, y: NaN, half: 0, x: NaN };
      after = start + word.length;
      let left = start;
      const node = nodes.find((n) => (left < n.length ? true : ((left -= n.length), false))) as Text;
      const range = document.createRange();
      range.setStart(node, left);
      range.setEnd(node, Math.min(node.length, left + word.length));
      const r = range.getClientRects()[0];
      return { word, y: (r.top + r.bottom) / 2, half: r.height / 2, x: rtl ? -r.right : r.left };
    });
    return at.every((a) => Number.isFinite(a.x)) ? [...at].sort((a, b) => (Math.abs(a.y - b.y) > a.half ? a.y - b.y : a.x - b.x)).map((a) => a.word) : at.map((a) => `${a.word}: ${a.x}`);
  }, words);
  expect(read).toEqual(words);
};

test.describe('electricity', () => {
  test('the sentence, the key to the payment details, and the bill is issued as always', async ({ page }, info) => {
    const errs = watchErrors(page);
    const d = await elecDialog(page, { payMissing: true });
    await expect(d.locator('[data-pay-missing]')).toContainText(SAYS);
    await expect(d.locator('[data-pay-missing]')).toHaveCount(1);
    await expect(d.locator('[data-pay-missing-go]')).toHaveText('לפרטי התשלום');
    await expect(d.locator('[data-confirm]')).toHaveText('הנפקה');
    await expect(d.locator('[data-confirm]')).not.toHaveAttribute('disabled', '');
    await shot(page, info, 'elec');
    await fits(page);
    await d.locator('[data-confirm]').click();
    await expect(page.locator('[data-elec="bill"]')).toHaveAttribute('data-bill-state', 'issued');
    errs.expectNone();
  });

  test('the key opens the payment details in the billing settings, and issues nothing', async ({ page }) => {
    const d = await elecDialog(page, { payMissing: true });
    await d.locator('[data-pay-missing-go]').click();
    await screen(page, 'settings-business');
    expect(new URL(page.url()).hash).toBe('#/system/infra/business');
    await expect(page.locator('#h-account')).toBeEditable();
    await page.goBack();
    await expect(page.locator('[data-elec="bill"]')).toHaveAttribute('data-bill-state', 'draft');
  });

  test('whoever may not change the settings reads the sentence without the key', async ({ page }, info) => {
    const d = await elecDialog(page, { payMissing: true, persona: 'bills_only' });
    await expect(d.locator('[data-pay-missing]')).toContainText(SAYS);
    await expect(d.locator('[data-pay-missing-go]')).toHaveCount(0);
    await expect(d.locator('[data-confirm]')).not.toHaveAttribute('disabled', '');
    await shot(page, info, 'elec-no-key');
    await fits(page);
  });

  test('beside the longest list of other bills and readings it still fits', async ({ page }, info) => {
    const d = await elecDialog(page, { payMissing: true, sameDays: 'both' });
    await expect(d.locator('[data-pay-missing]')).toBeVisible();
    await expect(d.locator('[data-same-days]')).toBeVisible();
    await inOrder(page, ['גל-טק פתרונות בע״מ', '2026-09-0002', '16', 'עד', '30']);
    await shot(page, info, 'elec-both');
    await fits(page);
  });

  test('it stays after the server refused the issue for another reason', async ({ page }) => {
    const d = await elecDialog(page, { payMissing: true, sameDays: 'race' });
    await expect(d.locator('[data-same-days]')).toHaveCount(0);
    await d.locator('[data-confirm]').click();
    await expect(d.locator('[data-same-days]')).toBeVisible();
    await expect(d.locator('[data-pay-missing]')).toContainText(SAYS);
  });

  test('with payment details nothing is said', async ({ page }) => {
    const d = await elecDialog(page, {});
    await expect(d.locator('[data-confirm]')).toHaveText('הנפקה');
    await expect(d.locator('[data-pay-missing]')).toHaveCount(0);
  });

  test('English, and the dark look', async ({ page }, info) => {
    await page.addInitScript(() => localStorage.setItem('sw.ui.lang', 'en'));
    const d = await elecDialog(page, { payMissing: true }, 'dark');
    await expect(d.locator('[data-pay-missing]')).toContainText(SAYS_EN);
    await expect(d.locator('[data-pay-missing-go]')).toHaveText('Payment details');
    await shot(page, info, 'elec-en-dark');
    await fits(page);
  });

  test('English, beside the longest list of other bills and readings it still fits', async ({ page }, info) => {
    await page.addInitScript(() => localStorage.setItem('sw.ui.lang', 'en'));
    const d = await elecDialog(page, { payMissing: true, sameDays: 'both' });
    await expect(d.locator('[data-pay-missing]')).toContainText(SAYS_EN);
    await expect(d.locator('[data-same-days]')).toBeVisible();
    await inOrder(page, ['גל-טק פתרונות בע״מ', '2026-09-0002', '16', 'to', '30']);
    await shot(page, info, 'elec-en-both');
    await fits(page);
  });

  for (const lang of ['he', 'en'] as const) {
    test(`${lang}: on a low phone the buttons stay on the screen in the longest case`, async ({ page }, info) => {
      test.skip(info.project.name !== 'mobile', 'the height of a phone');
      await page.setViewportSize(LOW);
      await page.addInitScript((l) => localStorage.setItem('sw.ui.lang', l), lang);
      const d = await elecDialog(page, { payMissing: true, sameDays: 'both' });
      await expect(d.locator('[data-pay-missing]')).toContainText(lang === 'en' ? SAYS_EN : SAYS);
      await expect(d.locator('[data-same-days]')).toBeVisible();
      await shot(page, info, `elec-${lang}-low`);
      await buttonsStay(page);
    });
  }
});

test.describe('water', () => {
  const TOLD = { revision: null, unchecked_until: null, billed: [], small: [], readings: [], removed: [], unbilled_hours: [], reason_required: false, also: [], pay_missing: true };
  // the longest: six other bills, a jump that can be taken off, a reading that is held, and the reason
  const METER = { id: 'w2', name: 'משרדים צפון' };
  const step = (o: object) => ({ meter: METER, kind: 'jump', at: '2026-10-05T05:00:00Z', day: '2026-10-05', last_day: '2026-10-05', amount: '3.050', count: 1, pace: null, take_off: null, partly: false, subtracted: false, ...o });
  const NAMES = ['דנה כהן', 'משרד עורכי דין לוי ושות׳', 'מרפאת שיניים הדר', 'יוסי מזרחי', 'חברת הייטק בע״מ', 'סטודיו לעיצוב נועה'];
  const LONGEST = {
    ...TOLD, revision: 'w-9', reason_required: true,
    billed: NAMES.map((name, i) => ({ bill_id: `x${i}`, account_id: 'ac2', account_name: name, customer: { id: `cx${i}`, customer_number: 1040 + i, name }, number: `2026-10-${1040 + i}`, meters: [METER], from: '2026-10-16', to: '2026-10-31', multiplied: false })),
    readings: [step({ take_off: '3.000' }), step({ kind: 'held', at: '2026-10-31T15:00:00Z', day: '2026-10-31', last_day: '2026-10-31', amount: '1.200' })],
  };
  const water = async (page: Page, o: Parameters<typeof installWaterMock>[1] = {}, told: object = TOLD, lang: 'he' | 'en' = 'he') => {
    await installWaterMock(page, o);
    if (lang === 'en') await page.route(/me\/prefs$/, (r) => r.fulfill({ json: { prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'] } }));
    await page.route(/infra\/water\/bills\/b4\/before-issue$/, (r) => r.fulfill({ json: told }));
    await page.goto('about:blank');
    await page.goto(waterUrl('/infra/water/bills/b4'));
    await page.locator('[data-act="issue"]').click();
    return page.locator('[data-dialog="issue"]');
  };

  test('whoever manages the electricity tariffs, where the details are written, gets the key', async ({ page }, info) => {
    const d = await water(page, { holds: ['energy.manage'] });
    await expect(d.locator('[data-pay-missing]')).toContainText(SAYS);
    await expect(d.locator('[data-pay-missing-go]')).toHaveText('לפרטי התשלום');
    await expect(d.locator('[data-confirm]')).not.toHaveAttribute('disabled', '');
    await shot(page, info, 'water');
    await fits(page);
  });

  for (const lang of ['he', 'en'] as const) {
    test(`${lang}: beside the longest list of other bills and readings it still fits`, async ({ page }, info) => {
      const d = await water(page, { holds: ['energy.manage'] }, LONGEST, lang);
      await expect(d.locator('[data-pay-missing]')).toContainText(lang === 'en' ? SAYS_EN : SAYS);
      await expect(d.locator('[data-same-days]')).toBeVisible();
      await expect(d.locator('[data-odd-row]').first()).toBeVisible();
      await expect(d.locator('[data-issue-reason]')).toBeVisible();
      await inOrder(page, ['דנה כהן', '2026-10-1040', '16', lang === 'en' ? 'to' : 'עד', '31']);
      await shot(page, info, `water-${lang}-longest`);
      await fits(page);
    });

    test(`${lang}: on a low phone the buttons stay on the screen in the longest case`, async ({ page }, info) => {
      test.skip(info.project.name !== 'mobile', 'the height of a phone');
      await page.setViewportSize(LOW);
      const d = await water(page, { holds: ['energy.manage'] }, LONGEST, lang);
      await expect(d.locator('[data-pay-missing]')).toContainText(lang === 'en' ? SAYS_EN : SAYS);
      await expect(d.locator('[data-issue-reason]')).toBeAttached();
      await shot(page, info, `water-${lang}-low`);
      await buttonsStay(page);
      // the field of the reason is under the edge: the press without it goes there (the whole of it: unit-issue-reason-2850.spec.ts)
      await d.locator('[data-confirm]').click();
      await expect(d.locator('[data-issue-reason]')).toBeFocused();
      await expect(d.locator('[data-issue-reason]')).toBeInViewport({ ratio: 1 });
      await expect(d.locator('[data-issue-reason-error]')).toBeInViewport({ ratio: 1 });
      await shot(page, info, `water-${lang}-low-asked`);
      await buttonsStay(page);
    });
  }

  test('the bills of water alone: the sentence without the key', async ({ page }) => {
    const d = await water(page);
    await expect(d.locator('[data-pay-missing]')).toContainText(SAYS);
    await expect(d.locator('[data-pay-missing-go]')).toHaveCount(0);
  });
});
