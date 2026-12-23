import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { gotoApp } from './helpers/app-ready';
import { demo, installIntake, installMaint, installResident, installShell, installShift, installTenants, LINK, signIn } from './mockup-2820-mocks';
import type { Lang } from './page-access-fixtures';

// MOCKUP-2820: the pictures for the owner (invented data only) and, on the way, the rule of a control screen: nothing is cut, nothing scrolls.
//   SW_EVIDENCE=1 SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-mockup-2820.spec.ts --workers=1
const OUT = process.env.SW_SHOTS || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'design', 'evidence', 'MOCKUP-2820');
test.skip(process.env.SW_EVIDENCE !== '1', 'pictures only on request');
const LANGS = (process.env.SW_LANGS ?? 'he').split(',') as Lang[];

/** Boxes whose content is taller or wider than they are, through every shadow root of the named element. */
const cut = (page: Page, tag: string) => page.evaluate((name) => {
  const out: string[] = [];
  const walk = (root: ParentNode) => {
    for (const el of root.querySelectorAll<HTMLElement>('*')) {
      if (el.shadowRoot) walk(el.shadowRoot);
      if (!el.matches('.card, .fit, .col, .body, .pair, .week, .panel, .cols, .room')) continue;
      if (el.clientHeight && el.scrollHeight > el.clientHeight + 2) out.push(`${el.className}: ${el.scrollHeight - el.clientHeight}px too tall`);
      if (el.clientWidth && el.scrollWidth > el.clientWidth + 2) out.push(`${el.className}: ${el.scrollWidth - el.clientWidth}px too wide`);
    }
  };
  const find = (root: ParentNode): Element | null => { for (const el of root.querySelectorAll('*')) { if (el.localName === name) return el; const x = el.shadowRoot && find(el.shadowRoot); if (x) return x; } return null; };
  const host = find(document);
  if (host?.shadowRoot) walk(host.shadowRoot); else out.push(`no ${name}`);
  return out;
}, tag);

interface Shot { name: string; hash: string; tag: string; only?: string[]; set?: (page: Page, lang: Lang) => Promise<void>; ready?: (page: Page) => Promise<void> }
const shell = (page: Page, lang: Lang) => installShell(page, { lang });
const maint = (tickets: boolean) => (page: Page, lang: Lang) => installMaint(page, lang, tickets);
const ONCALL = 'live-on-call';
const STICKERS = 'maint-stickers-page';
const DOCS = 'tenants-documents';
const APP: readonly Shot[] = [
  { name: 'oncall-now', hash: '/mockup/live/on-call', tag: ONCALL },
  { name: 'oncall-today', hash: '/live/shift', tag: 'live-shift', only: ['desktop'], set: installShift, ready: (page) => page.locator('sw-app live-shift .hand').first().waitFor() },
  { name: 'oncall-week', hash: '/mockup/live/on-call?view=week', tag: ONCALL, only: ['mobile'] },
  { name: 'oncall-swaps', hash: '/mockup/live/on-call?view=swaps&me=shai', tag: ONCALL, only: ['mobile', 'tablet'] },
  { name: 'oncall-swap', hash: '/mockup/live/on-call?dlg=swap&taker=rotem', tag: ONCALL },
  { name: 'oncall-worst', hash: '/mockup/live/on-call?data=worst', tag: ONCALL },
  { name: 'oncall-empty', hash: '/mockup/live/on-call?data=empty', tag: ONCALL },
  { name: 'stickers', hash: '/mockup/tickets/maintenance/tags', tag: STICKERS, set: maint(true) },
  { name: 'stickers-new', hash: '/mockup/tickets/maintenance/tags?dlg=new', tag: STICKERS, set: maint(true) },
  { name: 'stickers-tag', hash: '/mockup/tickets/maintenance/tags?dlg=tag', tag: STICKERS, set: maint(true) },
  { name: 'stickers-worst', hash: '/mockup/tickets/maintenance/tags?data=worst', tag: STICKERS, set: maint(true) },
  { name: 'stickers-empty', hash: '/mockup/tickets/maintenance/tags?data=empty', tag: STICKERS, set: maint(true) },
  { name: 'stickers-off', hash: '/mockup/tickets/maintenance/tags', tag: STICKERS, set: maint(false), only: ['desktop'] }, // requests off: no sticker for everybody
  { name: 'stickers-today', hash: '/tickets/maintenance/tags', tag: 'maint-tags-page', set: maint(true) },
  { name: 'docs', hash: '/mockup/tenants/documents', tag: DOCS, set: installTenants },
  { name: 'docs-one', hash: '/mockup/tenants/documents?doc=d1', tag: DOCS, set: installTenants, only: ['mobile'] },
  { name: 'docs-new', hash: '/mockup/tenants/documents?dlg=new', tag: DOCS, set: installTenants },
  { name: 'docs-version', hash: '/mockup/tenants/documents?doc=d1&dlg=version', tag: DOCS, set: installTenants },
  { name: 'docs-worst', hash: '/mockup/tenants/documents?data=worst&doc=d1', tag: DOCS, set: installTenants },
  { name: 'docs-empty', hash: '/mockup/tenants/documents?data=empty', tag: DOCS, set: installTenants },
  { name: 'docs-today', hash: '/tenants/messages', tag: 'tenants-messages', set: installTenants, ready: (page) => page.locator('sw-app tenants-messages :is(input, textarea, [data-steps])').first().waitFor() },
];
const save = async (page: Page, info: TestInfo, name: string, lang: Lang) => {
  mkdirSync(OUT, { recursive: true });
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, `${name}-${info.project.name}${lang === 'he' ? '' : '-en'}.png`) });
};
for (const lang of LANGS) {
  for (const s of APP) {
    test(`${s.name} ${lang}`, async ({ page }, info) => {
      test.skip(!!s.only && !s.only.includes(info.project.name), 'another size shows it beside the rest');
      await (s.set ?? shell)(page, lang);
      await gotoApp(page, `/?design=a&skin=classic&scheme=light#${s.hash}`);
      await s.ready?.(page);
      await save(page, info, s.name, lang);
      if (s.hash.startsWith('/mockup')) expect.soft(await cut(page, s.tag)).toEqual([]);
    });
  }

  // the settings' escalation and an open alert, on the notifications' own in-memory data (no server: the static demo)
  for (const [name, hash] of [['esc', '/mockup/system/notifications?section=esc'], ['esc-today', '/system/notifications?section=esc']] as const) {
    test(`${name} ${lang}`, async ({ page }, info) => {
      await demo(page, lang);
      await gotoApp(page, `/?design=a&skin=classic&scheme=light#${hash}`);
      await page.locator('[data-set-section="esc"]').first().scrollIntoViewIfNeeded();
      await save(page, info, name, lang);
    });
  }
  for (const [name, hash] of [['alert', '/mockup/devices/building'], ['alert-today', '/devices/building']] as const) {
    test(`${name} ${lang}`, async ({ page }, info) => {
      await demo(page, lang);
      await gotoApp(page, `/?design=a&skin=classic&scheme=light#${hash}`);
      await (info.project.name === 'mobile' ? page.locator('sw-app [data-nav-me]') : page.locator('sw-app [data-profile-menu]')).click();
      await page.locator('sw-app sw-user-menu [data-menu-alerts]').click();
      await page.locator('sw-app notify-center notify-row [data-notify-row="ntf-001"] [data-row-open]').click();
      await page.locator('[data-detail-timeline]').scrollIntoViewIfNeeded();
      await save(page, info, name, lang);
    });
  }

  // a report in the queue: from a message today, from a sticker after
  for (const sticker of [false, true]) {
    const name = sticker ? 'intake' : 'intake-today';
    test(`${name} ${lang}`, async ({ page }, info) => {
      await installIntake(page, sticker);
      await gotoApp(page, `/?design=a&skin=classic&scheme=light#${sticker ? '/mockup' : ''}/tickets`);
      await page.locator('[data-intake-chip]').click();
      await save(page, info, `${name}-list`, lang);
      await page.locator('[data-intake-row]').first().click();
      await save(page, info, name, lang);
    });
  }

  // the page a phone opens from a sticker
  for (const [name, query] of [['report', ''], ['report-filled', 'fault=between&photo=1'], ['report-known', 'view=known'], ['report-sent', 'view=sent'], ['report-many', 'view=many'], ['report-off', 'view=off'], ['report-gate', 'what=gate']] as const) {
    test(`${name} ${lang}`, async ({ page }, info) => {
      await page.goto(`/public-ticket.html?lang=${lang}&${query}#s.${'Q7mZr2LkT9vXc4NbW8sHd3FjQ7mZr2Lk'}`);
      await page.locator('.page').waitFor();
      await save(page, info, name, lang);
      expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    });
  }

  // the residents' app: home today, home after, the list, a document before and after "I have read it"
  test(`resident ${lang}`, async ({ page }, info) => {
    await installResident(page, lang, []);
    await page.goto(`/home/#${LINK}`);
    await signIn(page);
    await save(page, info, 'resident-today', lang);
  });
  test(`resident docs ${lang}`, async ({ page }, info) => {
    await installResident(page, lang, ['documents']);
    await page.goto(`/home/#${LINK}`);
    await signIn(page);
    await save(page, info, 'resident-home', lang);
    await page.locator('[data-action="docs-all"]').click();
    await save(page, info, 'resident-all', lang);
    await page.locator('[data-action="doc-d1"]').click();
    await save(page, info, 'resident-doc', lang);
    await page.locator('[data-action="doc-read"]').click();
    await save(page, info, 'resident-read', lang);
  });
}
