import { test, expect } from '@playwright/test';
import { errorsFileName } from '../src/tenants/structure-logic';
import { tw, type TsKey } from '../src/i18n/tenants-structure';
import { en } from '../src/i18n/lang/en/i18n/tenants-structure';

// TENANTS-IMPORT-TEMPLATE-2740 (docs/changes/TENANTS-IMPORT-TEMPLATE-2740.md): the import screen offers its template (Excel and CSV,
// built by the server from the importer's own column names - tests/test_tenants_import_template_2740.py). Here, in Node: the guidance
// line points to the template in Hebrew and English, the two download buttons have their words in both languages, and the saved file
// is named by the screen's word and the building with the format's extension.

const NEW_KEYS = ['imp.template', 'imp.templateCsv', 'templateFile'] as const;

test('the guidance line points to the template, in Hebrew and in English', () => {
  for (const kind of ['residential', 'commercial'] as const) {
    expect(tw('imp.empty', kind, undefined, 'he')).toContain('תבנית');
    expect(tw('imp.empty', kind, undefined, 'en')).toContain('template');
  }
  expect(tw('imp.empty', 'residential', undefined, 'he')).toContain('שורת דוגמה');
  expect(tw('imp.empty', 'residential', undefined, 'en')).toContain('sample row');
});

test('the download buttons and the file name have their words in both languages', () => {
  for (const key of NEW_KEYS) {
    const he = tw(key as TsKey, 'residential', undefined, 'he');
    expect(he, key).not.toBe(key);
    expect(/[֐-׿]/.test(he), key).toBe(true);
    expect(en[key as keyof typeof en], key).toBeTruthy();
    expect(/[֐-׿]/.test(String(en[key as keyof typeof en])), key).toBe(false);
  }
  expect(tw('imp.template' as TsKey, 'residential', undefined, 'he')).toContain('תבנית');
  expect(tw('imp.templateCsv' as TsKey, 'residential', undefined, 'en')).toContain('CSV');
});

test('the template file is named by the screen word and the building, with the extension of its format', () => {
  expect(errorsFileName('תבנית-ייבוא', 'מבנה א/ראשי', 'xlsx')).toBe('תבנית-ייבוא-מבנה-א-ראשי.xlsx');
  expect(errorsFileName('import-template', 'Tower A', 'csv')).toBe('import-template-Tower-A.csv');
  expect(errorsFileName('שגיאות-ייבוא', 'מבנה א')).toBe('שגיאות-ייבוא-מבנה-א.csv'); // the rows-with-errors file keeps its name
});
