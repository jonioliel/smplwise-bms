import { readFileSync, readdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { INFRA_ELECTRICITY_PAGES, INFRA_WATER_PAGES } from '../src/shell/nav';
import { wt } from '../src/water/i18n';

// BILL-ONE-WORD-2810: on the pages of the electricity, the water and the customers the document is "חשבון", as the resident and the paper call it, and the
// meters that are billed together are "קבוצת מונים". "חיוב" stays only for how much is charged.
//   npx playwright test -c playwright.unit.config.ts tests/unit-bill-one-word-2810.spec.ts --workers=1
const at = (file: string) => new URL(`../src/${file}`, import.meta.url);
const read = (file: string) => readFileSync(at(file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/ \/\/ .*$/gm, '');
const sources = (dir: string) => readdirSync(at(dir)).filter((f) => f.endsWith('.ts')).map((f) => `${dir}/${f}`);
const WORD = /(?<![א-ת])[בהולמכש]{0,2}חיוב(ים)?(?![א-ת])/;
/** how much of the usage is charged, and not which document */
const AMOUNT = ['סה״כ לחיוב', 'לחיוב (קוט״ש)', 'לחיוב ('];

test('the other word is not said about the document', () => {
  const files = [...sources('electricity'), ...sources('customer-card'), ...sources('screens/water'), ...sources('screens/electricity'), 'water/i18n.ts', 'shell/nav.ts', 'i18n/nav-labels.ts', 'api/electricity-billing.ts', 'api/electricity-billing-mock.ts'];
  const bad = files.flatMap((f) => read(f).split('\n').map((line) => AMOUNT.reduce((s, x) => s.replaceAll(x, ''), line)).filter((line) => WORD.test(line)).map((line) => `${f}: ${WORD.exec(line)![0]} | ${line.trim().slice(0, 90)}`));
  expect(bad).toEqual([]);
});

test('the tabs: the meters, their groups, the bills', () => {
  for (const pages of [INFRA_ELECTRICITY_PAGES, INFRA_WATER_PAGES]) {
    const name = (id: string) => pages.find((p) => p.id === id)!;
    expect([name('accounts').label, name('bills').label]).toEqual(['קבוצות מונים', 'חשבונות']);
    expect(name('bills').href).toMatch(/\/bills$/); // the address and the id stay
    expect(name('accounts').href).toMatch(/\/accounts$/);
  }
});

test('the water says the same words', () => {
  expect([wt('accounts'), wt('bills'), wt('billDraft'), wt('newAccount')]).toEqual(['קבוצות מונים', 'חשבונות', 'טיוטת חשבון', 'קבוצת מונים חדשה']);
});
