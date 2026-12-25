import { expect, test } from '@playwright/test';
import { UT_KEYS, UT_TABLES, utx } from '../src/i18n/urgent-types';

// DANGER-SETTINGS-2820: the words of the kinds of danger, in the four languages.
//   npx playwright test -c playwright.unit.config.ts tests/unit-urgent-types-2820.spec.ts

test('every word is there in every language, and the warning names the kinds', () => {
  for (const lang of ['he', 'en', 'ar', 'ru'] as const) {
    for (const key of UT_KEYS) expect(UT_TABLES[lang][key], `${lang} ${key}`).toBeTruthy();
    expect(utx('warn', { list: 'XYZ' }, lang)).toContain('XYZ');
  }
});
