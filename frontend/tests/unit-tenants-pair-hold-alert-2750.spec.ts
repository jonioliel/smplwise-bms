import { test, expect } from '@playwright/test';
import { en as SCREENS_EN } from '../src/i18n/lang/en/i18n/tenants-screens';
import { en as FILE_EN } from '../src/i18n/lang/en/i18n/msg/tenants-file';
import { tsHas } from '../src/i18n/tenants-screens';
import { ACTION_TEXT } from '../src/tenants/file-words';
import { groupOf } from '../src/tenants/logic';

// TENANTS-GATE-PAIR-HOLD-ALERT-2750 (docs/changes/TENANTS-GATE-PAIR-HOLD-ALERT-2750.md): the words the operator interface needs for
// repeated pairing holds - the two system settings of the health warning (how many holds, in how many hours) in the pairing group of
// the module's settings, and the activity log's new row "pairing paused" in the resident file. Node only:
//   npx playwright test -c playwright.unit.config.ts tests/unit-tenants-pair-hold-alert-2750.spec.ts

const KEYS = ['pairing.hold_alert_times', 'pairing.hold_alert_hours'] as const;

test('the two settings of the warning have a label, a unit and an explanation in Hebrew and English, in the pairing group', () => {
  const en = SCREENS_EN as Record<string, string>;
  for (const key of KEYS) {
    expect(groupOf(key)).toBe('pairing');
    for (const part of ['k', 'h', 'x']) {
      expect(tsHas(`${part}.${key}`), `${part}.${key}`).toBe(true);
      expect(en[`${part}.${key}`], `${part}.${key} (en)`).toBeTruthy();
    }
  }
});

test('the activity log names the new row in both languages', () => {
  expect(ACTION_TEXT()['pair.held']).toBe('הצימוד הושהה');
  expect((FILE_EN as Record<string, string>)['הצימוד הושהה']).toBe('Pairing paused');
});
