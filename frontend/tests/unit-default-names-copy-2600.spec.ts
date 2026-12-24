import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installLangPack } from '../src/i18n/lang-packs';
import { PACK as EN_PACK } from '../src/i18n/lang/en';
import { tr } from '../src/i18n/msg/system-b';
import { leavesNoGlobals } from './helpers/page-globals';

// I18N-NAMES-KEYWORDS-2600 (owner Q15 = translate at creation): the name the look editor's "save as" stores for a copied colour set
// (src/screens/system-palette-editor.ts saveAs) is made in the creating person's interface language - "<name> (עותק)" in Hebrew,
// "<name> (copy)" in English - like the automation copy (`tr('{name} (עותק)')` of msg/automation). A set already saved keeps its name.
// Node only:
//   npx playwright test -c playwright.unit.config.ts tests/unit-default-names-copy-2600.spec.ts --workers=1

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EDITOR = path.join(HERE, '..', 'src', 'screens', 'system-palette-editor.ts');

type G = { document?: { documentElement: { lang: string; dir: string } } };
const g = globalThis as unknown as G;
const page = (lang: 'he' | 'en') => {
  g.document = { documentElement: { lang, dir: lang === 'he' ? 'rtl' : 'ltr' } };
};

test.beforeAll(() => installLangPack('en', EN_PACK));
test.afterAll(() => {
  delete g.document;
});

test('the copy suffix of a saved colour set is made in the interface language', () => {
  page('en');
  expect(tr('{name} (עותק)', { name: 'Night shift' })).toBe('Night shift (copy)');
  page('he');
  expect(tr('{name} (עותק)', { name: 'משמרת לילה' })).toBe('משמרת לילה (עותק)'); // Hebrew byte-identical to before
});

test('the look editor makes the copy name through the catalogue, not a fixed Hebrew suffix', () => {
  const src = readFileSync(EDITOR, 'utf8');
  const saveAs = src.slice(src.indexOf('private async saveAs()'), src.indexOf('private rebase('));
  expect(saveAs, 'saveAs() found').toContain('newCustomId()');
  expect(saveAs).toContain("tr('{name} (עותק)'");
  expect(saveAs).not.toMatch(/`[^`]*\(עותק\)[^`]*`/); // the old template literal that ignored the interface language
});

leavesNoGlobals();
