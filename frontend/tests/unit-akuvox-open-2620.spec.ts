import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { SkippedStation } from '../src/api/bulk-people';
import { skippedText } from '../src/access-control/bulk-people-logic';
import { BT_KEYS, BT_TABLES, bt } from '../src/i18n/bulk-people';
import { DAT_TABLES, datCode } from '../src/i18n/door-automation';

// AKUVOX-OPEN-2620 (docs/changes/AKUVOX-OPEN-2620.md): the words of the Akuvox read-only open items. Pure logic and source checks:
//   npx playwright test -c playwright.unit.config.ts tests/unit-akuvox-open-2620.spec.ts
// The backend side: smplwise_vms/backend/tests/test_akuvox_open_*2620.py.

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const src = (f: string) => readFileSync(path.join(ROOT, 'frontend/src', f), 'utf8');

const RO: SkippedStation = { station_id: 'st-k', name: 'לובי', reason: 'station_read_only', rows: [2, 5] };
const NOT_READ: SkippedStation = { station_id: 'st-new', name: null, reason: 'capabilities_not_read', rows: [3] };

test.describe('item 4: the bulk dry run names the stations it skips, with the reason, in Hebrew and English', () => {
  test('one line per station: its name (else its id), the reason and the rows', () => {
    expect(skippedText(RO, 'he')).toBe('לובי: העמדה מחוברת לקריאה בלבד בגרסה הזו · שורות: 2, 5');
    expect(skippedText(RO, 'en')).toBe('לובי: The station is connected read only in this version · Rows: 2, 5');
    expect(skippedText(NOT_READ, 'he')).toBe('st-new: יכולות העמדה עוד לא נקראו - הריצו שוב את התצוגה המקדימה בעוד כמה דקות · שורות: 3');
    expect(skippedText(NOT_READ, 'en')).toBe("st-new: The station's capabilities have not been read yet - run the preview again in a few minutes · Rows: 3");
  });

  test('the title, both reasons and the row code exist in all four languages', () => {
    const keys = ['skip_title', 'skip_reason_station_read_only', 'skip_reason_capabilities_not_read', 'skip_rows', 'code_capabilities_not_read'] as const;
    for (const lang of ['he', 'en', 'ar', 'ru'] as const) {
      for (const k of keys) {
        expect(BT_KEYS).toContain(k);
        expect(BT_TABLES[lang][k]?.trim().length, `${lang}.${k}`).toBeGreaterThan(0);
      }
    }
    expect(bt('skip_title', undefined, 'he')).toBe('עמדות שהשורות שלהן לא יישלחו');
    expect(bt('skip_title', undefined, 'en')).toBe('Stations whose rows will not be sent');
  });

  test('wiring: the dry run reply carries `skipped_stations` and the preview draws them', () => {
    expect(src('api/generated/wire-bulk-people.ts')).toMatch(/rows: BulkPeopleDryRunRow\[\];\s*skipped_stations: BulkPeopleDryRunSkippedStation\[\];/);
    expect(src('api/generated/wire-bulk-people.ts')).toMatch(/reason: "capabilities_not_read" \| "station_read_only";/);
    const screen = src('screens/wiskey-bulk-people.ts');
    expect(screen).toContain('this.skipped = out.skipped_stations ?? [];');
    expect(screen).toMatch(/data-bulk-skipped-station=\$\{st\.station_id\}/);
  });
});

test.describe('item 1: a station whose capabilities were not read yet', () => {
  test('the door automation reasons have words in all four languages (not the neutral fallback)', () => {
    for (const lang of ['he', 'en', 'ar', 'ru'] as const) {
      for (const code of ['station_read_only', 'capabilities_not_read']) {
        expect(DAT_TABLES[lang][`r_${code}` as keyof (typeof DAT_TABLES)['he']], `${lang}.r_${code}`).toBeTruthy();
      }
    }
    expect(datCode('r', 'capabilities_not_read', 'he')).toBe('יכולות העמדה עוד לא נקראו - לא נשלח');
    expect(datCode('r', 'capabilities_not_read', 'en')).toBe("The station's capabilities have not been read yet - not sent");
    expect(datCode('r', 'station_read_only', 'en')).toBe('The station is connected read only - not sent');
  });

  test('the acceptance page says why a station not read yet has no pulse, in Hebrew and English', () => {
    const he = 'יכולות העמדה עוד לא נקראו, ולכן אין עדיין פתיחת דלת עם עד. נסו שוב בעוד כמה דקות.';
    expect(src('screens/system-wiskey-validation.ts')).toContain(`if (s.capabilities_not_read) return html\`<p class="muted" data-lv-pulse-not-read>\${tr('${he}')}</p>\`;`);
    expect(src('i18n/lang/en/i18n/msg/system-b.ts')).toContain(`'${he}': 'The station\\'s capabilities have not been read yet, so there is no witnessed door opening yet. Try again in a few minutes.',`);
    expect(src('api/generated/wire-wiskey-validation.ts')).toMatch(/read_only: boolean;\s*capabilities_not_read: boolean;/);
  });
});
