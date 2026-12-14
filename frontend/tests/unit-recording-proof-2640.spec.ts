import { expect, test } from '@playwright/test';
import { daysOf, hoursOf, minutesOf, previousMonth, reasonWord, sortCameras, stateTone, stateWord, type ProofCamera } from '../src/api/recording-proof-logic';

// RECORDING-PROOF-2640 (Node only): the words, tone and order of the recording proof card - a gap, a day without any recording, below the
// target, unknown (with its reason, never a raw code and never "fine"), excluded and off; the number formats and the certificate month.
//   npx playwright test -c playwright.unit.config.ts tests/unit-recording-proof-2640.spec.ts --workers=1

const cam = (over: Partial<ProofCamera> = {}): ProofCamera => ({
  id: 'c1', name: 'לובי', recorder_id: 'nvr', state: 'ok', target_days: 14, day: '2026-12-11', expect: 'continuous', gap_state: 'ok', retention_state: 'ok',
  coverage: 'complete', day_s: 86400, recorded_s: 86400, gap_s: 0, longest_gap_s: 0, gaps: [], days_kept: 20.2, days_source: 'oldest_recording', oldest_at: null,
  error: null, weaker: false, checked_at: '2026-12-12T02:00:15Z', ...over,
});

test('the state words: a gap, nothing recorded, below the target, both, fine', () => {
  expect(stateWord(cam())).toBe('stateOk');
  expect(stateWord(cam({ state: 'warn', gap_state: 'gap', recorded_s: 75600 }))).toBe('stateGap');
  expect(stateWord(cam({ state: 'warn', gap_state: 'gap', recorded_s: 0, expect: 'events' }))).toBe('stateNothing');
  expect(stateWord(cam({ state: 'warn', retention_state: 'below' }))).toBe('stateBelow');
  expect(stateWord(cam({ state: 'warn', gap_state: 'gap', retention_state: 'below' }))).toBe('stateGapBelow');
});

test('unknown is never fine: the word says unknown and the reason is a sentence key, never the raw code', () => {
  const busy = cam({ state: 'unknown', gap_state: 'unknown', retention_state: 'unknown', error: 'nvr_busy' });
  expect(stateWord(busy)).toBe('stateUnknown');
  expect(reasonWord(busy)).toBe('rBusy');
  expect(stateTone(busy)).toBe('unknown');
  expect(reasonWord(cam({ state: 'unknown', gap_state: 'unknown', error: 'source_timeout' }))).toBe('rNoAnswer');
  expect(reasonWord(cam({ state: 'unknown', gap_state: 'unknown', error: 'recorder_unavailable' }))).toBe('rNotConnected');
  expect(reasonWord(cam({ state: 'unknown', gap_state: 'unknown', error: 'vendor_not_supported' }))).toBe('rNotSupported');
  expect(reasonWord(cam({ state: 'unknown', gap_state: 'unknown', error: 'something_new' }))).toBe('rOther');
  expect(reasonWord(cam({ state: 'unknown', gap_state: 'unknown', coverage: 'partial' }))).toBe('partial');
  expect(reasonWord(cam())).toBeNull();
  // the retention part known, the gap part unknown: still a reason
  expect(reasonWord(cam({ state: 'unknown', gap_state: 'unknown', retention_state: 'ok', coverage: 'partial' }))).toBe('partial');
});

test('a camera not checked yet, excluded or switched off', () => {
  expect(stateWord(cam({ state: 'unknown', day: null, gap_state: null, retention_state: null }))).toBe('stateNotYet');
  expect(stateTone(cam({ state: 'unknown', day: null }))).toBe('neutral');
  expect(reasonWord(cam({ state: 'unknown', day: null, error: 'nvr_busy' }))).toBeNull();
  expect(stateWord(cam({ state: 'excluded' }))).toBe('stateExcluded');
  expect(stateWord(cam({ state: 'off' }))).toBe('stateOff');
  expect(stateTone(cam({ state: 'off' }))).toBe('neutral');
});

test('tones: fine green, a problem orange (a warning, never the error red)', () => {
  expect(stateTone(cam())).toBe('recorded');
  expect(stateTone(cam({ state: 'warn', gap_state: 'gap' }))).toBe('stale');
});

test('PROOF-FIX-2641: a recorder still filling has its own word, neutral - neither a warning nor "fine"; with a gap the gap leads', () => {
  const young = cam({ state: 'filling', retention_state: 'filling', days_kept: 5 });
  expect(stateWord(young)).toBe('stateFilling');
  expect(stateTone(young)).toBe('neutral');
  expect(reasonWord(young)).toBeNull();
  expect(stateWord(cam({ state: 'warn', gap_state: 'gap', retention_state: 'filling', recorded_s: 75600 }))).toBe('stateGap');
  expect(stateWord(cam({ state: 'unknown', gap_state: 'unknown', retention_state: 'filling', coverage: 'partial' }))).toBe('stateUnknown');
});

test('PROOF-FIX-2641: a partly checked night has its own word, neutral - never "fine"; a problem, unknown and filling lead', () => {
  const part = cam({ state: 'weaker', expect: 'events', weaker: true });
  expect(stateWord(part)).toBe('stateWeaker');
  expect(stateTone(part)).toBe('neutral');
  expect(reasonWord(part)).toBeNull();
  expect(stateWord(cam({ state: 'warn', retention_state: 'below', weaker: true }))).toBe('stateBelow');
  expect(stateWord(cam({ state: 'filling', retention_state: 'filling', weaker: true }))).toBe('stateFilling');
});

test('numbers: hours and days with one decimal, unknown as a dash, minutes whole', () => {
  expect(hoursOf(86400)).toBe('24');
  expect(hoursOf(75600 + 1800)).toBe('21.5');
  expect(hoursOf(null)).toBe('—');
  expect(daysOf(20.24)).toBe('20.2');
  expect(daysOf(14)).toBe('14');
  expect(daysOf(0)).toBe('0');
  expect(daysOf(undefined)).toBe('—');
  expect(minutesOf(8100)).toBe(135);
  expect(minutesOf(null)).toBe(0);
});

test('the list order: problems first, then unknown, still filling, partly checked, fine, excluded, off; by name within each', () => {
  const list = [
    cam({ id: 'a', name: 'ב', state: 'ok' }),
    cam({ id: 'b', name: 'א', state: 'off' }),
    cam({ id: 'c', name: 'ג', state: 'warn' }),
    cam({ id: 'd', name: 'א', state: 'ok' }),
    cam({ id: 'e', name: 'ד', state: 'unknown' }),
    cam({ id: 'f', name: 'ה', state: 'excluded' }),
    cam({ id: 'g', name: 'ת', state: 'filling' }),
    cam({ id: 'h', name: 'א', state: 'weaker' }),
  ];
  expect(sortCameras(list).map((c) => c.id)).toEqual(['c', 'e', 'g', 'h', 'd', 'a', 'f', 'b']);
  expect(list[0].id).toBe('a'); // the input is not changed
});

test('the certificate month defaults to the previous month, across the year boundary', () => {
  expect(previousMonth(new Date(2026, 11, 12))).toBe('2026-11');
  expect(previousMonth(new Date(2027, 0, 3))).toBe('2026-12');
  expect(previousMonth(new Date(2026, 2, 31))).toBe('2026-02');
});
