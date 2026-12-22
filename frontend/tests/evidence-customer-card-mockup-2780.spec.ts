import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import { gotoApp } from './helpers/app-ready';
import { at, installPageAccessMock } from './page-access-mock';

// CUSTOMER-CARD-2780 (mockup): the pictures for the owner (invented customers only) and, on the way, the rule of a control screen:
// nothing is cut and nothing scrolls. Off unless asked for:
//   SW_EVIDENCE=1 npx playwright test tests/evidence-customer-card-mockup-2780.spec.ts --workers=1
// SW_SHOTS: another folder (the full set in both languages and themes stays outside the repository).
const OUT = process.env.SW_SHOTS || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'design', 'evidence', 'CUSTOMER-CARD-2780');
test.skip(process.env.SW_EVIDENCE !== '1', 'pictures only on request');

const SHOTS: readonly [name: string, address: string][] = [
  ['01-card', 'card'],
  ['02-card-apartment', 'card?who=c2'],
  ['03-place', 'place'],
  ['04-place-free', 'place?unit=u407'],
  ['05-accounts', 'accounts'],
  ['06-new-from-bills', 'accounts?dlg=bills'],
  ['07-new-whole-floor', 'accounts?dlg=bills&where=floor'],
  ['07b-new-some-units', 'accounts?dlg=bills&where=some'],
  ['08-new-no-unit', 'accounts?dlg=bills&where=none'],
  ['09-new-from-residents', 'place?unit=u407&dlg=people'],
  ['10-second-person', 'place?dlg=people'],
  ['11-same-customer', 'accounts?dlg=same'],
  ['12-matching', 'match'],
  ['13-app', 'app'],
];
const PHONE_ONLY: readonly [string, string][] = [
  ['01b-card-bills', 'card?part=bills'], ['01c-card-use', 'card?part=use'], ['06b-new-from-bills-where', 'accounts?dlg=bills&step=2'], ['06c-new-from-bills-meter', 'accounts?dlg=bills&step=3'], ['13b-app-bill', 'app?page=bill'], ['13c-app-receipt', 'app?page=receipt'],
];
const HARD: readonly [string, string][] = [
  ['w1-card', 'card?data=worst'], ['w2-place', 'place?data=worst'], ['w3-accounts', 'accounts?data=worst'], ['w4-new', 'accounts?data=worst&dlg=bills&where=some'], ['w5-second-person', 'place?data=worst&dlg=people&unit=u401'], ['w6-matching', 'match?data=worst'], ['w7-app', 'app?data=worst'],
  ['e1-card', 'card?data=empty'], ['e2-accounts', 'accounts?data=empty'], ['e3-matching', 'match?data=empty'], ['e4-app', 'app?data=empty'],
];

/** Boxes whose content is taller or wider than they are (through every shadow root of the mockup), by class. */
const cut = (page: Page) => page.evaluate(() => {
  const out: string[] = [];
  const walk = (root: ParentNode) => {
    for (const el of root.querySelectorAll<HTMLElement>('*')) {
      if (el.shadowRoot) walk(el.shadowRoot);
      if (!el.matches('.panel, .fit, .room, .cols, .board, .split, .content, .device, .body, .frame, .box, .owner, .side')) continue;
      const name = `${el.tagName.toLowerCase()}.${el.className}`;
      const first = el.matches('.fit') ? (el.firstElementChild as HTMLElement | null) : null;
      if (first && el.clientHeight < first.offsetHeight) out.push(`${name}: a list with no room for one row`);
      if (el.clientHeight && el.scrollHeight > el.clientHeight + 2) out.push(`${name}: ${el.scrollHeight - el.clientHeight}px too tall`);
      if (el.clientWidth && el.scrollWidth > el.clientWidth + 2) out.push(`${name}: ${el.scrollWidth - el.clientWidth}px too wide`);
    }
  };
  const host = document.querySelector('sw-app')?.shadowRoot?.querySelector('customer-card-mockup');
  if (host?.shadowRoot) walk(host.shadowRoot);
  return out;
});

for (const [lang, scheme] of [['he', 'light'], ['en', 'light'], ['he', 'dark']] as const) {
  for (const [name, address] of [...SHOTS, ...PHONE_ONLY, ...HARD]) {
    test(`${name}, ${lang} ${scheme}`, async ({ page }, info) => {
      const phone = info.project.name === 'mobile';
      test.skip(!phone && PHONE_ONLY.some(([n]) => n === name), 'the wide screens show it beside the rest');
      test.skip(scheme === 'dark' && /^[we]\d/.test(name), 'the hard data is looked at in the light');
      mkdirSync(OUT, { recursive: true });
      await installPageAccessMock(page, { lang });
      // a phone asks where the customer is in the form's second step
      await gotoApp(page, at(`/mockup/customer-card/${address}${phone && /^0[78]/.test(name) ? '&step=2' : ''}`, scheme));
      await expect(page.locator('customer-card-mockup')).toBeVisible();
      await page.waitForTimeout(500);
      await expect(page.locator('[data-perf-probe]'), 'the drawing speed is measured once after the page opens').toHaveCount(0);
      await page.screenshot({ path: path.join(OUT, `${name}-${info.project.name}${lang === 'he' ? '' : `-${lang}`}${scheme === 'light' ? '' : '-dark'}.png`) });
      expect(await cut(page)).toEqual([]);
    });
  }
}
