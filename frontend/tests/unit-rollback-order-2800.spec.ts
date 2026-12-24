import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rollbackSteps } from '../src/api/system-update-runs';
import { en } from '../src/i18n/lang/en/i18n/msg/api-system';
import { en as enScreens } from '../src/i18n/lang/en/i18n/msg/system-a';

// ROLLBACK-ORDER-2800 (docs/changes/ROLLBACK-ORDER-2800.md): the way back to the previous version says the safe order. The copy from before the
// update is restored in the version that runs now, and only then the previous version is installed: after the ratio of a meter was corrected the
// previous version counts wrongly on the newer data, and what it counted stays after a restore. Node only:
//   npx playwright test -c playwright.unit.config.ts tests/unit-rollback-order-2800.spec.ts

const STATES = ['confirmed', 'requested', 'not_requested', null, undefined] as const;
const PLATFORM = /Home Assistant|Supervisor|Ingress|\bHA\b|HACS/i;

test('the restore stands before the previous version is installed, whatever is known about the backup', () => {
  for (const state of STATES) {
    const text = rollbackSteps(state).steps.join('\n');
    const restore = text.indexOf('לפני שמחליפים גרסה, שחזרו ב-Arx');
    const install = text.indexOf('רק אחרי שהשחזור הסתיים, התקינו את הגרסה הקודמת');
    expect(restore, String(state)).toBeGreaterThanOrEqual(0);
    expect(install, String(state)).toBeGreaterThan(restore);
    expect(text, String(state)).toContain('before upgrade <הגרסה הקודמת> -> <הגרסה שממנה חוזרים>');
    expect(text).not.toMatch(PLATFORM);
  }
});

test('a full backup that was confirmed comes first, and is not named when it was not', () => {
  const { steps, note } = rollbackSteps('confirmed');
  expect([steps.length, note]).toEqual([3, null]);
  expect(steps[0]).toContain('השחזור מחזיר יחד את הגרסה והנתונים');
  for (const state of ['requested', 'not_requested'] as const) {
    const r = rollbackSteps(state);
    expect(r.steps).toHaveLength(3);
    expect(r.steps.join(' ')).not.toContain('לפני העדכון');
    // the version that runs now does not start at all: nothing can be restored in it, so the previous one restores, at once
    expect(r.steps[2]).toContain('ושחזרו בה מיד את אותו הקובץ, לפי ההערה ולא את האחרון');
  }
});

test('every sentence has its English, in the same order', () => {
  const src = fs.readFileSync(fileURLToPath(new URL('../src/api/system-update-runs.ts', import.meta.url)), 'utf8');
  const keys = [...src.slice(src.indexOf('const GUIDE_PLATFORM_BACKUP')).matchAll(/tr\('([^']+)'/g)].map((m) => m[1]);
  expect(keys.length).toBeGreaterThan(6);
  const pack = en as Record<string, string>;
  expect(keys.filter((k) => !pack[k])).toEqual([]);
  expect(keys.map((k) => pack[k]).join(' ')).not.toMatch(PLATFORM);
  const both = pack['אם אי אפשר לשחזר את הגיבוי הזה: {GUIDE_COPY_FIRST} {GUIDE_THEN_INSTALL}'];
  expect(both.indexOf('{GUIDE_COPY_FIRST}')).toBeGreaterThan(0);
  expect(both.indexOf('{GUIDE_THEN_INSTALL}')).toBeGreaterThan(both.indexOf('{GUIDE_COPY_FIRST}'));
});

test('the page of the backups says the same order', () => {
  const line = 'קודם משחזרים כאן את הגיבוי "לפני עדכון" (החלפה), ורק אחר כך מתקינים את הגרסה הקודמת';
  const src = fs.readFileSync(fileURLToPath(new URL('../src/screens/system-diagnostics-backup-view.ts', import.meta.url)), 'utf8');
  expect(src).toContain(`tr('${line}')`);
  expect((enScreens as Record<string, string>)[line]).toMatch(/^First restore .* only then install the previous version$/);
});
