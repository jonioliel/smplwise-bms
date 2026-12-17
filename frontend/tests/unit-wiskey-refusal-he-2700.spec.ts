import { test, expect } from '@playwright/test';
import { ApiError, describeError } from '../src/api/client';
import { wiskeyRefusalText, wiskeyRefusalTechnical, wiskeyReasonText, KNOWN_REFUSAL_CODES } from '../src/api/wiskey-refusal';
import { doorFailure } from '../src/api/door-result';
import { reasonText as stationReason } from '../src/api/station-ops';
import { reasonText as doorTechReason } from '../src/api/door-tech';
import { reasonOf } from '../src/i18n/schedule-editor';
import { sot } from '../src/i18n/wiskey-station-ops';
import { dtt } from '../src/i18n/wiskey-door-tech';

// WISKEY-REFUSAL-HE (2.70): a WisKey refusal code is never shown raw. Node only:
//   npx playwright test -c playwright.unit.config.ts tests/unit-wiskey-refusal-he-2700.spec.ts

const err = (status: number, code: string, user_message: string, details: Record<string, unknown> = {}) =>
  new ApiError(status, { code, user_message, retryable: false, correlation_id: '', details });
const LATIN_CODE = /[a-z]+_[a-z_]+/;
const HEBREW = /[א-ת]/;

test('an unknown refusal code reads as a general Hebrew sentence, the code is only a technical detail', () => {
  const e = err(502, 'intercom_action_refused', 'WisKey דחה את הפקודה (brand_new_refusal). לפי WisKey היא לא בוצעה.', { outcome: 'refused', wiskey_code: 'brand_new_refusal' });
  const text = describeError(e);
  expect(text).not.toContain('brand_new_refusal');
  expect(text).toMatch(HEBREW);
  expect(wiskeyRefusalTechnical(e)).toBe('brand_new_refusal');
});

test('a known refusal code reads as its own Hebrew and English sentence', () => {
  const he = wiskeyRefusalText('rate_limited', 'he');
  const en = wiskeyRefusalText('rate_limited', 'en');
  expect(he).toMatch(HEBREW);
  expect(he).not.toContain('rate_limited');
  expect(en).not.toMatch(HEBREW);
  expect(en).not.toContain('rate_limited');
  expect(en).not.toBe(he);
  const e = err(502, 'intercom_action_refused', 'WisKey דחה את הפקודה (rate_limited). לפי WisKey היא לא בוצעה.', { wiskey_code: 'rate_limited' });
  expect(describeError(e)).toBe(he);
});

test('every known code has Hebrew and English words and neither shows a code', () => {
  expect(KNOWN_REFUSAL_CODES.length).toBeGreaterThan(30);
  for (const c of KNOWN_REFUSAL_CODES) {
    const he = wiskeyRefusalText(c, 'he');
    const en = wiskeyRefusalText(c, 'en');
    expect(he, c).toMatch(HEBREW);
    expect(en, c).not.toMatch(HEBREW);
    expect(he, c).not.toContain(c);
    expect(en, c).not.toContain(c);
    expect(wiskeyReasonText(c, 'he'), c).not.toMatch(LATIN_CODE);
  }
});

test('an answer that carries no code keeps the server own sentence', () => {
  const msg = 'קושחת העמדה ישנה מדי לפתיחת דלת מ־Arx. הפקודה לא נשלחה לעמדה.';
  expect(describeError(err(409, 'intercom_firmware_too_old', msg, { outcome: 'refused', wiskey_code: 'firmware_below_unified_api_threshold' }))).toBe(msg);
  expect(wiskeyRefusalTechnical(err(409, 'x', msg))).toBeNull();
});

test('a refused door shows Hebrew with no code', () => {
  const e = err(502, 'intercom_action_refused', 'WisKey דחה את הפקודה (door_exotic_code). לפי WisKey היא לא בוצעה.', { outcome: 'refused', wiskey_code: 'door_exotic_code' });
  const f = doorFailure(e);
  expect(f.outcome).toBe('refused');
  expect(f.text).not.toContain('door_exotic_code');
  expect(f.text).toMatch(HEBREW);
  expect(f.technical).toBe('door_exotic_code');
});

test('the per-screen reason lines never fall back to the raw code', () => {
  expect(stationReason('some_future_code', sot())).not.toContain('some_future_code');
  expect(doorTechReason('some_future_code', dtt())).not.toContain('some_future_code');
  expect(reasonOf('some_future_code')).not.toContain('some_future_code');
  // the screens' own known words are untouched
  expect(stationReason('device_busy', sot())).toBe(sot().reasons.device_busy);
  expect(reasonOf('revision_conflict')).toBe('מישהו אחר שינה את הרשומה בינתיים');
  expect(stationReason(null, sot())).toBe('');
  expect(reasonOf(null)).toBe('');
});

// RELEASE-2700-TRAIN (gate tr2700r1, evidence-wiskey-capture.spec.ts:297): an unknown outcome (sent, no clear answer - it may have
// happened) whose sentence names WisKey's code read as "WisKey refused the action ... The action was not done": a false "nothing
// happened" on a physical action. It reads as the server's own sentence (what may have happened, what to check) without the code.
test('an unknown outcome is never "refused, not done": the server sentence stays, only the code goes', () => {
  const said = 'WisKey לא אישר שהפקודה בוצעה (capture_start_unconfirmed). ייתכן שהקורא בעמדה נכנס למצב קריאת כרטיס וממתין לכרטיס עד שתי דקות (עד שהזמן של WisKey יפוג) - שום כרטיס לא יתווסף לאדם בלי אישורכם.';
  const capture = err(504, 'intercom_outcome_unknown', said, { outcome: 'unknown', wiskey_code: 'capture_start_unconfirmed' });
  expect(describeError(capture)).toBe(said.replace(' (capture_start_unconfirmed)', ''));
  expect(wiskeyRefusalTechnical(capture)).toBe('capture_start_unconfirmed');
  // a code the catalogue has words for is still not a refusal when the outcome is unknown
  const known = err(504, 'intercom_outcome_unknown', 'WisKey לא אישר שהפקודה בוצעה (storage_or_internal_error). ייתכן שהשינוי נשמר וייתכן שלא - טענו מחדש את הרשומה ובדקו את הגרסה שלה לפני שמנסים שוב.',
    { outcome: 'unknown', wiskey_code: 'storage_or_internal_error' });
  // a sentence that is nothing but the code: the general "not confirmed" sentence
  const bare = err(504, 'intercom_outcome_unknown', 'release_unconfirmed', { outcome: 'unknown', wiskey_code: 'release_unconfirmed' });
  for (const e of [capture, known, bare]) {
    const text = describeError(e);
    expect(text).toMatch(HEBREW);
    expect(text).not.toMatch(LATIN_CODE);
    expect(text).not.toContain('לא בוצעה');
    expect(text).not.toContain('דחה');
    expect(text).toContain('ייתכן');
  }
});
