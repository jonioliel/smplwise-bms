import { expect, test } from '@playwright/test';
import { registeredCatalogues } from '../src/i18n/core';
import { tr } from '../src/i18n/msg/schedule-targets';
import { tr as other } from '../src/i18n/msg/automation';
import { en } from '../src/i18n/lang/en/i18n/msg/schedule-targets';
import { ar } from '../src/i18n/lang/ar/i18n/msg/schedule-targets';
import { ru } from '../src/i18n/lang/ru/i18n/msg/schedule-targets';
import { countNow, onNow } from '../src/screens/schedule-target-logic';
import { leavesNoGlobals } from './helpers/page-globals';

// SCHEDULE-AREA-CLIMATE: the texts of a schedule on a whole area in Arabic and in Russian. Node only:
//   npx playwright test -c playwright.unit.config.ts tests/unit-schedule-target-langs-2870.spec.ts --workers=1
const LANGS: [string, Record<string, string>, RegExp][] = [['ar', ar, /[؀-ۿ]/], ['ru', ru, /[Ѐ-ӿ]/]];

test.afterEach(() => {
  delete (globalThis as { document?: unknown }).document;
});
const page = (lang: string) => {
  (globalThis as { document?: unknown }).document = { documentElement: { lang } };
};

for (const [lang, table, letters] of LANGS) {
  test(`${lang}: every text has its words, in its own letters`, () => {
    expect(Object.keys(table)).toEqual(Object.keys(en));
    for (const [he, words] of Object.entries(table)) {
      expect(words, he).not.toMatch(/[֐-׿]/);
      if (/[a-z]/i.test(en[he as keyof typeof en].replace(/\{\w+\}/g, ''))) expect(words, he).toMatch(letters);
    }
  });

  test(`${lang}: the page reads them, and a table without the language stays as it was`, () => {
    page(lang);
    expect(tr('מצב המזגנים')).toBe(table['מצב המזגנים']);
    expect(tr('מאוורר {speed}', { speed: 3 })).toBe(table['מאוורר {speed}'].replace('{speed}', '3'));
    expect(other('ביטול')).toBe('ביטול');
  });

  test(`${lang}: a count of one, of two and of many reads as it is written in the table`, () => {
    page(lang);
    expect(countNow(1)).toBe(table['התקן אחד נכלל עכשיו']);
    for (const n of [2, 5, 21]) {
      expect(countNow(n)).toBe(table['{n} התקנים נכללים עכשיו'].replace('{n}', String(n)));
      expect(onNow(2, n)).toBe(table['{n} מהם דולקים'].replace('{n}', '2'));
    }
  });
}

test('both are registered as an initial translation that nobody reviewed', () => {
  expect(registeredCatalogues().find((c) => c.name === 'msg/schedule-targets')?.devMarked).toEqual(['ar', 'ru']);
});

leavesNoGlobals();
