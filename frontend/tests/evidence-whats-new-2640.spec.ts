import { test, expect, type Locator, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ADMIN_PERMS, freshMock, mockBackend, openUpdate as open, type UpdateMock } from './update-run-mocks';

// WHATS-NEW-2640: the "What's new" card of הגדרות › עדכונים, filled from the add-on's bundled CHANGELOG (services/whats_new.py).
// Against a MOCKED backend (page.route on api/v1; `npm run build` first, the preview serves dist/), desktop and phone. The card shows the
// running version's own entry (always) and, while an update is offered, the newer entries the bundle carries or the line saying their
// details come with the update. Reader's language first (Hebrew, right to left), the other language rather than nothing (left to
// right); a long list folds behind "עוד" - the card never scrolls on its own; no internal codes. SW_SHOTS=1 writes the evidence
// screenshots to docs/evidence/WHATS-NEW-2640.
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/evidence/WHATS-NEW-2640');


const isPhone = () => test.info().project.name === 'mobile';
const root = (page: Page) => page.locator('system-update');
const notesCard = (page: Page) => root(page).locator('[data-update-notes]');
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

async function shot(page: Page, name: string, target?: Locator) {
  if (!process.env.SW_SHOTS) return;
  fs.mkdirSync(OUT, { recursive: true });
  const file = path.join(OUT, `${name}-${test.info().project.name}.png`);
  if (target) await target.screenshot({ path: file });
  else await page.screenshot({ path: file });
}

const item = (kind: string, he: string | null, en: string | null) => ({ kind, label: null, he, en });

/** The running version's entry, in the shape the server sends (seven lines: it folds after four). */
const OWN = {
  version: '0.1.156',
  date: '2026-12-19',
  installed: true,
  platform_restart: false,
  summary: {
    he: 'הוכחת הקלטה לכל מצלמה בכל לילה, סיכום ומסירת משמרת, דוח צפייה במצלמות, וכרטיס "מה חדש" שמתמלא מהערות הגרסה.',
    en: 'A nightly recording proof for every camera, a shift summary and hand-over, a camera viewing report, and a "What\'s new" card filled from the release notes.',
  },
  items: [
    item('new', 'הוכחת הקלטה: בדיקה לילית לכל מצלמה - חורים בהקלטה וימים שנשמרו מול היעד, והתראה בבוקר כשמשהו חסר.',
      'Recording proof: a nightly check per camera - gaps in the recording and the days kept against the target, with a morning alert when something is missing.'),
    item('new', 'סיכום משמרת: ספירות של 8 / 12 / 24 שעות ומסירה עם הערה חופשית ואישור קריאה.',
      'Shift summary: counts for 8 / 12 / 24 hours and a hand-over with a free note and a read receipt.'),
    item('improved', 'מה חדש: הכרטיס בעמוד העדכונים מציג את הערות הגרסה המותקנת, בשפת הממשק.',
      'What\'s new: the card on the updates page shows the installed version\'s notes, in the interface language.'),
    item('improved', null, 'Camera viewing report: who watched which camera, per period, as a table and a PDF.'),
    item('fixed', 'וידאו חי: חיבור שנפל מתחבר שוב לבד, בלי לרענן את הדף.', 'Live video: a dropped connection reconnects by itself, without reloading the page.'),
    item('fixed', 'קיר המצלמות: אריח שהמצלמה שלו הוסרה נעלם מיד.', 'Camera wall: a tile whose camera was removed disappears at once.'),
    item('fixed', 'הגדרות: שמירה שנדחתה אומרת למה.', 'Settings: a refused save says why.'),
  ],
  more: 0,
};

const NEWER = {
  ...OWN,
  version: '0.1.157',
  date: '2026-12-26',
  installed: false,
  summary: { he: 'גרסת תיקונים קטנה.', en: 'A small fix release.' },
  items: [item('fixed', 'מסך העדכונים: הכפתור "עדכן" נשאר במקומו בטלפון.', 'Updates screen: the "Update" button stays in place on a phone.')],
};

function current(): UpdateMock {
  const m = freshMock();
  m.state = { ...m.state, notes: [OWN] };
  return m;
}

function offered(notes: unknown[]): UpdateMock {
  const m = freshMock();
  m.state = { ...m.state, latest: '0.1.157', update_available: true, check_result: 'available', notes };
  return m;
}

/** No element inside the card scrolls on its own (owner rule: no scrolling inside control screens; long lists fold). */
async function noInnerScroll(card: Locator) {
  const scrolling = await card.evaluate((host) => {
    const out: string[] = [];
    const walk = (n: Element) => {
      const cs = getComputedStyle(n);
      if (/(auto|scroll)/.test(cs.overflowY + cs.overflowX) && (n.scrollHeight > n.clientHeight + 1 || n.scrollWidth > n.clientWidth + 1)) out.push(n.tagName);
      for (const c of Array.from(n.children)) walk(c);
      if (n.shadowRoot) for (const c of Array.from(n.shadowRoot.children)) walk(c);
    };
    walk(host);
    return out;
  });
  expect(scrolling).toEqual([]);
}

test.describe('WHATS-NEW-2640: the "What\'s new" card', () => {
  test.beforeEach(({}, info) => {
    test.skip(info.project.name === 'tablet', 'desktop and phone evidence');
  });

  test('current version: its own entry, folded after four lines, "עוד" opens and closes it', async ({ page }) => {
    await mockBackend(page, ADMIN_PERMS, current());
    await open(page, '/system/update');
    const card = notesCard(page);
    await expect(card).toBeVisible({ timeout: 15000 });
    await expect(card).toHaveAttribute('data-update-notes-mode', 'installed');
    await expect(card).toHaveAttribute('heading', 'מה חדש בגרסה הזו');
    const note = card.locator('[data-update-note][data-installed="true"]');
    await expect(note.locator('h4')).toHaveText('0.1.156');
    await expect(note.locator('[data-update-note-installed]')).toHaveAttribute('label', 'מותקנת');
    await expect(note.locator('[data-update-note-date]')).toHaveText('19.12.2026');
    await expect(note.locator('[data-update-note-summary]')).toHaveText(OWN.summary.he);
    await expect(note.locator('[data-update-note-summary] [lang="he"]')).toHaveAttribute('dir', 'rtl');
    await expect(note.locator('[data-update-note-item]')).toHaveCount(4);
    await expect(note.locator('[data-update-note-group] h5')).toHaveText(['חדש', 'שופר']);
    await expect(note.locator('[data-update-note-item]').first()).toContainText('הוכחת הקלטה:');
    // the English-only line stands in for the missing Hebrew: its text reads left to right, isolated inside a line that keeps the
    // page's direction - the bullet and the edge stay on the right like its neighbours'
    const fallback = note.locator('[data-update-note-item][data-lang="en"]');
    await expect(fallback).toHaveText('Camera viewing report: who watched which camera, per period, as a table and a PDF.');
    await expect(fallback.locator('[lang="en"]')).toHaveAttribute('dir', 'ltr');
    expect(await fallback.locator('[lang="en"]').evaluate((e) => getComputedStyle(e).direction)).toBe('ltr');
    expect(await fallback.evaluate((e) => getComputedStyle(e).direction)).toBe('rtl');
    const [enBox, heBox] = await Promise.all([fallback.locator('[lang="en"]').boundingBox(), note.locator('[data-update-note-item][data-lang="he"] > span').first().boundingBox()]);
    expect(enBox && heBox && Math.abs(enBox.x + enBox.width - (heBox.x + heBox.width)) <= 2).toBeTruthy();
    const toggle = note.locator('[data-update-note-toggle]');
    await expect(toggle).toHaveText('עוד (3)');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(card.locator('[data-update-apply]')).toHaveCount(0);
    await expect(card.locator('[data-update-notes-empty]')).toHaveCount(0);
    expect(await card.innerText()).not.toMatch(/\b[A-Z]{2,}[A-Z0-9]*-\d{3,}\b/);
    await noInnerScroll(card);
    await noOverflow(page);
    await shot(page, 'installed-folded', card);
    await shot(page, 'page-installed');

    await toggle.click();
    await expect(note.locator('[data-update-note-item]')).toHaveCount(7);
    await expect(note.locator('[data-update-note-group] h5')).toHaveText(['חדש', 'שופר', 'תוקן']);
    await expect(toggle).toHaveText('פחות');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await noInnerScroll(card);
    await noOverflow(page);
    await shot(page, 'installed-open', card);
    if (isPhone()) {
      const box = await toggle.boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    }
    await toggle.click();
    await expect(note.locator('[data-update-note-item]')).toHaveCount(4);
  });

  test('update offered: the newer details come with the update, "עדכן", then the running version', async ({ page }) => {
    await mockBackend(page, ADMIN_PERMS, offered([OWN]));
    await open(page, '/system/update');
    const card = notesCard(page);
    await expect(card).toHaveAttribute('data-update-notes-mode', 'update', { timeout: 15000 });
    await expect(card).toHaveAttribute('heading', 'מה חדש');
    await expect(card.locator('[data-update-notes-empty]')).toHaveText('הפירוט של גרסה 0.1.157 יוצג כאן אחרי העדכון.');
    await expect(card.locator('[data-update-apply]')).toBeVisible();
    await expect(card.locator('[data-update-note]')).toHaveCount(1);
    await expect(card.locator('[data-update-note]')).toHaveAttribute('data-installed', 'true');
    // the order: the line, the button, the running version's entry
    const [line, button, own] = await Promise.all([
      card.locator('[data-update-notes-empty]').boundingBox(), card.locator('[data-update-apply]').boundingBox(), card.locator('[data-update-note]').boundingBox(),
    ]);
    expect(line && button && own && line.y < button.y && button.y < own.y).toBeTruthy();
    await noInnerScroll(card);
    await noOverflow(page);
    await shot(page, 'update-offered', card);
  });

  test('update offered with a bundled newer entry: it comes first, no "after the update" line', async ({ page }) => {
    await mockBackend(page, ADMIN_PERMS, offered([NEWER, OWN]));
    await open(page, '/system/update');
    const card = notesCard(page);
    await expect(card.locator('[data-update-note]')).toHaveCount(2, { timeout: 15000 });
    await expect(card.locator('[data-update-note]').first()).toHaveAttribute('data-version', '0.1.157');
    await expect(card.locator('[data-update-note]').first().locator('[data-update-note-installed]')).toHaveCount(0);
    await expect(card.locator('[data-update-notes-empty]')).toHaveCount(0);
    await expect(card.locator('[data-update-note]').first()).toContainText('גרסת תיקונים קטנה.');
    await noOverflow(page);
    await shot(page, 'update-bundled-newer', card);
  });

  test('English page: English text, Hebrew only where a line has no English, each in its own direction', async ({ page }) => {
    const mock = current();
    mock.state = {
      ...mock.state,
      notes: [{ ...OWN, items: [...OWN.items.slice(0, 2), item('fixed', 'שורה שנכתבה רק בעברית.', null)] }],
    };
    await page.addInitScript(() => { try { localStorage.setItem('sw.ui.lang', 'en'); } catch { /* about:blank has no storage */ } });
    await mockBackend(page, ADMIN_PERMS, mock);
    await page.route('**/api/v1/me/prefs', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ prefs: { 'ui.lang': 'en', 'nav.order': ['devices', 'security', 'explore', 'wiskey'] }, stored: ['ui.lang'], updated_at: null }) }));
    await open(page, '/system/update');
    const card = notesCard(page);
    await expect(card).toHaveAttribute('heading', "What's new in this version", { timeout: 15000 });
    expect(await page.evaluate(() => document.documentElement.dir)).toBe('ltr');
    const note = card.locator('[data-update-note]');
    await expect(note.locator('[data-update-note-installed]')).toHaveAttribute('label', 'Installed');
    await expect(note.locator('[data-update-note-date]')).toHaveText('19/12/2026');
    await expect(note.locator('[data-update-note-summary]')).toHaveText(OWN.summary.en);
    await expect(note.locator('[data-update-note-group] h5')).toHaveText(['New', 'Fixed']);
    const he = note.locator('[data-update-note-item][data-lang="he"]');
    await expect(he).toHaveText('שורה שנכתבה רק בעברית.');
    expect(await he.locator('[lang="he"]').evaluate((e) => getComputedStyle(e).direction)).toBe('rtl');
    expect(await he.evaluate((e) => getComputedStyle(e).direction)).toBe('ltr');
    await expect(note.locator('[data-update-note-toggle]')).toHaveCount(0);
    await noOverflow(page);
    await shot(page, 'installed-en', card);
  });

  test('RTL: the page runs right to left, the version and the date read left to right, the card text starts at the right edge', async ({ page }) => {
    await mockBackend(page, ADMIN_PERMS, current());
    await open(page, '/system/update');
    const card = notesCard(page);
    await expect(card).toBeVisible({ timeout: 15000 });
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).direction)).toBe('rtl');
    const ver = card.locator('[data-update-note] h4');
    expect(await ver.evaluate((e) => getComputedStyle(e).direction)).toBe('ltr');
    const [cardBox, sumBox] = await Promise.all([card.boundingBox(), card.locator('[data-update-note-summary]').boundingBox()]);
    expect(cardBox && sumBox && cardBox.x + cardBox.width - (sumBox.x + sumBox.width) < 48).toBeTruthy();
  });

  test('no entry and no update: no card (an image without a changelog section)', async ({ page }) => {
    await mockBackend(page, ADMIN_PERMS, freshMock());
    await open(page, '/system/update');
    await expect(root(page).locator('[data-update-installed]')).toHaveText('0.1.156', { timeout: 15000 });
    await expect(notesCard(page)).toHaveCount(0);
  });
});
