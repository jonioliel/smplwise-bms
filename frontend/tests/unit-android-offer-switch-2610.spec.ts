import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadAndroidOffer, offerSwitchOn, parseOffer, supersededNotice } from '../src/arx/android-download';

// ANDROID-OFFER-SWITCH-2610 (owner 09.12): "הצג הורדת אפליקציה בדף הכניסה" / "Offer the app download on the sign-in page", default on.
// Off: GET auth/app-download answers {"android": null} and the sign-in page offers nothing. Pure logic in node, plus source checks of
// the Settings › Remote access row (system-diagnostics.ts loads Lit decorators):
//   npx playwright test -c playwright.unit.config.ts tests/unit-android-offer-switch-2610.spec.ts

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const src = (f: string) => readFileSync(path.join(ROOT, 'frontend/src', f), 'utf8');
const ANDROID_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';

test('the switch: default on; only "false" turns it off (a missing or corrupt value reads as on, as on the server)', () => {
  expect(offerSwitchOn(undefined)).toBe(true);
  expect(offerSwitchOn(null)).toBe(true);
  expect(offerSwitchOn('true')).toBe(true);
  expect(offerSwitchOn('garbage')).toBe(true);
  expect(offerSwitchOn('')).toBe(true);
  expect(offerSwitchOn('false')).toBe(false);
});

test('switched off: the answer {"android": null} offers nothing on an Android device', async () => {
  expect(parseOffer({ android: null })).toBeNull();
  let calls = 0;
  const off = (async () => {
    calls++;
    return { ok: true, json: async () => ({ android: null }) } as Response;
  }) as typeof fetch;
  expect(await loadAndroidOffer(ANDROID_UA, false, off)).toBeNull();
  expect(calls).toBe(1);
});

test('switched off: the server reports source "off" and no superseded line', () => {
  expect(supersededNotice({ superseded: false, saved_version: '9.0.0', offered_version: '' })).toBeNull();
});

test('the Settings row: shared sw-toggle in the Android download card, before the address; the texts in Hebrew and English', () => {
  const diag = src('screens/system-diagnostics-remote-view.ts'); // SETTINGS-SPLIT-2640: the remote-access tab's rows
  const card = diag.slice(diag.indexOf('data-card="remote.android-download"'), diag.indexOf('</sw-card>', diag.indexOf('data-card="remote.android-download"')));
  expect(card).toContain('data-android-offer-row');
  expect(card.indexOf('data-android-offer-row')).toBeLessThan(card.indexOf("data-set-remote=\"app.android_url\""));
  expect(card).toMatch(/<sw-toggle data-set-remote="app\.android_offer" \?disabled=\$\{ro\} \.checked=\$\{offerOn\} [^>]*labelHidden/);
  expect(card).toContain("h.set('app.android_offer', toggled(e) ? 'true' : 'false')");
  expect(card).toContain("tr('הצג הורדת אפליקציה בדף הכניסה')");
  expect(card).toContain("tr('כבוי: דף הכניסה לא מציע את האפליקציה')");
  // the "older version" line shows only while the switch is on
  expect(card).toContain('${offerOn ? androidDownloadNote(h.androidDownload) : nothing}');
  expect(diag).toContain("const offerOn = offerSwitchOn(h.value('app.android_offer'));");
  // the key is part of the card's save set
  expect(diag).toMatch(/'remote\.wall_profile', 'app\.android_offer', 'app\.android_url'/);
  const en = src('i18n/lang/en/i18n/msg/system-a.ts');
  expect(en).toContain("'הצג הורדת אפליקציה בדף הכניסה': 'Offer the app download on the sign-in page'");
  expect(en).toContain("'כבוי: דף הכניסה לא מציע את האפליקציה': 'Off: the sign-in page does not offer the app'");
});

test('the settings types know the key and the "off" source', () => {
  const media = src('api/media.ts');
  expect(media).toContain("'app.android_offer'?: 'true' | 'false';");
  expect(media).toMatch(/source: 'setting' \| 'bundled' \| 'builtin' \| 'none' \| 'off'/);
  const wire = src('api/generated/wire-settings.ts');
  expect(wire).toContain('source: "builtin" | "bundled" | "none" | "off" | "setting";');
});
