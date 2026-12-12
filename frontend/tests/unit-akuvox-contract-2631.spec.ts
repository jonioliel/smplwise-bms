import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { doorLevel, doorSuccess, type DoorLevel } from '../src/api/door-result';
import { doorStepOutcome } from '../src/screens/automation-device-test-logic';
import { en } from '../src/i18n/lang/en/i18n/msg/api-devices';
import { enStationsText, heStationsText } from '../src/i18n/wiskey-stations';
import { releaseLevel, releaseText } from '../src/screens/wiskey-stations-actions';

// AKUVOX-CONTRACT-2631: the browser's reading of WisKey's Akuvox door-release answer, aligned with WisKey's contract of 12.12
// (docs/AKUVOX_DOOR_RELEASE_WIRE.md of its delivery dec12-regression-6ca5cbe5, read only). Node only, synthetic data. The rule: an Akuvox
// success is green only when it is `completed` with both relay samples known and equal; a missing sample (`relay_returned_to_initial_state`
// null), WisKey's own `accepted` (verification inconclusive) and `completed` beside a missing sample are the neutral "received" - never the
// success colour; samples known and different are amber. A Hikvision `{accepted: true}` is unchanged (green "the station accepted").

const HERE = path.dirname(fileURLToPath(import.meta.url));
interface Answer { status: number; level?: DoorLevel; body: { release?: unknown } }
const FIXTURE = JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures', 'akuvox_unlock_2621.json'), 'utf-8')) as { answers: Record<string, Answer> };

const facts = (before: number | null, after: number | null, returned: boolean | null) =>
  ({ station_acknowledged: true, relay_state_before: before, relay_state_after: after, relay_returned_to_initial_state: returned });
const akuvox = (outcome: string, before: number | null, after: number | null, returned: boolean | null) =>
  ({ accepted: true, outcome, verification: facts(before, after, returned) });

const RECEIVED = 'פתיחה נשלחה · הפקודה התקבלה';
const ACCEPTED = 'פתיחה נשלחה · הפקודה התקבלה בעמדה';
const COMPLETED = 'פתיחה נשלחה · הפקודה התקבלה בעמדה והושלמה: הממסר נקרא שוב במצבו ההתחלתי';
const NOT_AT_REST = 'פתיחה נשלחה · הפקודה התקבלה בעמדה, אך הממסר לא נקרא שוב במצב מנוחה · בדקו שהדלת נעולה';

const CASES: [string, unknown, DoorLevel, string, string][] = [
  ['completed, at rest 0', akuvox('completed', 0, 0, true), 'completed', 'ok', COMPLETED],
  ['completed, at rest 1', akuvox('completed', 1, 1, true), 'completed', 'ok', COMPLETED],
  ['accepted, read-back missing', akuvox('accepted', 0, null, null), 'received', 'info', RECEIVED],
  ['accepted, preparation read missing', akuvox('accepted', null, 1, null), 'received', 'info', RECEIVED],
  ['accepted, no sample', akuvox('accepted', null, null, null), 'received', 'info', RECEIVED],
  ['accepted although the samples agree', akuvox('accepted', 0, 0, true), 'received', 'info', RECEIVED],
  ['accepted, samples differ', akuvox('accepted', 0, 1, false), 'relay_not_restored', 'warn', NOT_AT_REST],
  ['completed beside a missing read-back', akuvox('completed', 0, null, true), 'received', 'info', RECEIVED],
  ['completed beside a missing preparation read', akuvox('completed', null, 0, null), 'received', 'info', RECEIVED],
  ['completed without samples', akuvox('completed', null, null, null), 'received', 'info', RECEIVED],
  ['Hikvision', { accepted: true }, 'accepted', 'ok', ACCEPTED],
];

test('each contract case reads at its level, tone and words on every door surface', () => {
  for (const [name, release, level, tone, text] of CASES) {
    expect(doorLevel(release), name).toBe(level);
    expect(doorSuccess({ release }), name).toMatchObject({ outcome: level, tone, text, holdMs: 0 });
    // the stations screen reads the same level (REVIEW-FIXES-2631: releaseLevel is doorLevel)
    expect(releaseLevel({ release }), name).toBe(level);
  }
  expect((en as Readonly<Record<string, string>>)[RECEIVED]).toBe('Open sent · the command was received');
  expect((en as Readonly<Record<string, string>>)[ACCEPTED]).toBe('Open sent · the station accepted the command');
});

test('a missing relay sample is never green, whatever the outcome says', () => {
  const samples: (number | null)[] = [0, 1, null];
  for (const outcome of ['accepted', 'completed']) {
    for (const before of samples) {
      for (const after of samples) {
        if (before !== null && after !== null) continue;
        for (const returned of [null, true]) {
          const release = akuvox(outcome, before, after, returned);
          const r = doorSuccess({ release });
          expect(r.outcome, JSON.stringify(release)).toBe('received');
          expect(r.tone, JSON.stringify(release)).not.toBe('ok');
          // the device test: a neutral step, never the success check
          expect(doorStepOutcome(r.outcome), JSON.stringify(release)).toBe('sent');
        }
      }
    }
  }
});

test('the stations screen words a neutral answer "the command was received", in Hebrew and English', () => {
  const release = akuvox('accepted', 0, null, null);
  expect(releaseText({ release }, '08:21', heStationsText)).toBe('פתיחה נשלחה · הפקודה התקבלה · 08:21');
  expect(releaseText({ release }, '08:21', enStationsText)).toBe('Open sent · the command was received · 08:21');
  // Hikvision's plain answer is unchanged
  expect(releaseText({ release: { accepted: true } }, '08:21', heStationsText)).toBe('פתיחה נשלחה · הפקודה התקבלה בעמדה · 08:21');
});

test('the backend\'s contract vectors (generated fixture) read neutral in the browser too', () => {
  const names = Object.keys(FIXTURE.answers).filter((n) => n.startsWith('akuvox_contract_'));
  expect(names.length).toBeGreaterThanOrEqual(5);
  for (const n of names) {
    const a = FIXTURE.answers[n]!;
    expect(a.level, n).toBe('received');
    expect(doorSuccess(a.body), n).toMatchObject({ outcome: 'received', tone: 'info', text: RECEIVED });
  }
  for (const n of ['akuvox_success_accepted_inconclusive', 'akuvox_success_relay_facts_of_the_wrong_type']) {
    expect(FIXTURE.answers[n]?.level, n).toBe('received');
    expect(doorSuccess(FIXTURE.answers[n]!.body).tone, n).toBe('info');
  }
  expect(doorSuccess(FIXTURE.answers.hikvision_success!.body)).toMatchObject({ outcome: 'accepted', tone: 'ok', text: ACCEPTED });
});

test('lead, 12.12 - never green without facts: an Akuvox `{accepted: true}` marked `unverified` reads "received"; Hikvision unchanged', () => {
  const marked = { accepted: true, unverified: true };
  expect(doorLevel(marked)).toBe('received');
  expect(doorSuccess({ release: marked })).toMatchObject({ outcome: 'received', tone: 'info', text: RECEIVED });
  expect(releaseText({ release: marked }, '08:21', heStationsText)).toBe('פתיחה נשלחה · הפקודה התקבלה · 08:21');
  expect(doorStepOutcome(doorSuccess({ release: marked }).outcome)).toBe('sent');
  // nothing on the answer upgrades the marker
  expect(doorLevel({ ...marked, outcome: 'completed', verification: facts(0, 0, true) })).toBe('received');
  // the plain answer (a Hikvision station) stays green
  expect(doorSuccess({ release: { accepted: true } })).toMatchObject({ outcome: 'accepted', tone: 'ok', text: ACCEPTED });
  expect(doorLevel({ accepted: true, unverified: false })).toBe('accepted');
});
