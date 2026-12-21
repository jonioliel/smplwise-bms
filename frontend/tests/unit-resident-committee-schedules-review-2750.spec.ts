import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  POLL_CAP, POLL_MS, SCHEDULE_WORDS, fieldKnown, mayAsk, nextPoll,
} from '../src/resident/committee-schedules';

// TENANTS-COMMITTEE-SCHEDULES-UI-2750, the row's security review of 2026-12-20 (docs/changes/TENANTS-COMMITTEE-SCHEDULES-UI-2750.md,
// section "Security review"): the phone part's polling decision (R3: the 45-read cap, never while the screen is hidden, a failed read
// tried again later and counted), an unknown field drawn as "not available" (R4), the reasons the phone folds into "the management will
// check it" (R7), the new failure word left_enabled, and the stepper's own bound and step check (R9). Node only.
//   npx playwright test -c playwright.unit.config.ts tests/unit-resident-committee-schedules-review-2750.spec.ts
// Invented sample data only.

const HERE = path.dirname(fileURLToPath(import.meta.url));
const code = readFileSync(path.resolve(HERE, '../src/resident/committee-schedules.ts'), 'utf8');

const moving = { moving: true, shown: true, reads: 0, fails: 0 };

test.describe('TENANTS-COMMITTEE-SCHEDULES-UI-2750 review: the phone part', () => {
  test('polling: every four seconds while a request moves and the screen is shown; at most 45 reads, then a refresh control', () => {
    expect(POLL_CAP).toBe(45);
    expect(POLL_MS).toBe(4000);
    expect(nextPoll(moving)).toBe(4000);
    expect(nextPoll({ ...moving, reads: 44 })).toBe(4000);
    expect(nextPoll({ ...moving, reads: 45 })).toBe('cap');
    expect(nextPoll({ ...moving, reads: 4500 })).toBe('cap');
    expect(nextPoll({ ...moving, moving: false })).toBe('idle');
    // a chain of reads, each counted: exactly 45, then the cap
    let reads = 0;
    for (let d = nextPoll({ ...moving, reads }); typeof d === 'number' && reads < 10_000; d = nextPoll({ ...moving, reads })) reads++;
    expect(reads).toBe(45);
  });

  test('polling stops while the screen is not shown (another tab, the page hidden) and starts again only by a read', () => {
    expect(nextPoll({ ...moving, shown: false })).toBe('hidden');
    expect(nextPoll({ ...moving, shown: false, reads: 3, fails: 2 })).toBe('hidden');
    let reads = 0;
    for (let d = nextPoll({ ...moving, shown: false, reads }); typeof d === 'number' && reads < 100; d = nextPoll({ ...moving, shown: false, reads })) reads++;
    expect(reads).toBe(0);
    // the timer asks the decision with the screen's real state when it fires (not a constant)
    expect(code).toMatch(/nextPoll\(\{[^}]*shown:\s*shownNow\(\)/);
  });

  test('a failed read is tried again later, slower each time (at most 30 s), and counts against the same cap', () => {
    expect(nextPoll({ ...moving, fails: 1 })).toBe(8000);
    expect(nextPoll({ ...moving, fails: 2 })).toBe(16_000);
    expect(nextPoll({ ...moving, fails: 3 })).toBe(30_000);
    expect(nextPoll({ ...moving, fails: 9 })).toBe(30_000);
    expect(nextPoll({ ...moving, fails: 2, reads: 45 })).toBe('cap');
  });

  test('a field the part does not know is drawn as "not available", without a stepper', () => {
    for (const f of ['start', 'stop', 'duration']) expect(fieldKnown(f), f).toBe(true);
    for (const f of ['weird', '', 'constructor', '__proto__']) expect(fieldKnown(f), f).toBe(false);
    expect(SCHEDULE_WORDS.unavailable).toEqual({ he: 'לא זמין', en: 'Not available' });
  });

  test('the rights over the schedule changed, and the schedule changed elsewhere, read "the management will check it"', () => {
    const a = SCHEDULE_WORDS['fail.authority_lost'];
    const b = SCHEDULE_WORDS['fail.changed_outside'];
    expect(a).toEqual(b);
    expect(a.he).toMatch(/ההנהלה תבדוק/);
    expect(a.en).toMatch(/management will check/);
    expect(`${a.he} ${a.en}`).not.toMatch(/הרשא|rights|elsewhere|במקום אחר/);
  });

  test('the new failure word: a change that left a disabled schedule on reads "the management will check it" too (chain review I3)', () => {
    // RELEASE-2750-TRAIN: folded like R7's two reasons; the board (tenants/committee-items-words.ts) keeps the sentence about the schedule
    expect(SCHEDULE_WORDS['fail.left_enabled']).toEqual(SCHEDULE_WORDS['fail.authority_lost']);
    expect(SCHEDULE_WORDS['fail.left_enabled']).toEqual({ he: 'ההנהלה תבדוק את זה.', en: 'The management will check it.' });
    const w = SCHEDULE_WORDS['fail.left_enabled'];
    expect(`${w.he} ${w.en}`).not.toMatch(/פעיל|left on|schedule/);
  });

  test('the refresh control has its words', () => {
    expect(SCHEDULE_WORDS.refresh.he.trim()).not.toBe('');
    expect(SCHEDULE_WORDS.refresh.en.trim()).not.toBe('');
  });

  test('the stepper asks only for a value inside the bound and on the step (the gate refuses any other)', () => {
    const it = { value: 450, min: 420, max: 540, step: 15, state: 'active', left_today: 2, change: null };
    expect(mayAsk(it, 465)).toBe(true);
    expect(mayAsk(it, 460)).toBe(false); // off the step
    expect(mayAsk(it, 405)).toBe(false); // under the bound, on the step
    expect(mayAsk(it, 555)).toBe(false); // over the bound, on the step
    expect(mayAsk({ ...it, value: 455, min: 425 }, 470)).toBe(true); // the step counts from the bound's start
    expect(mayAsk({ ...it, value: 455, min: 425 }, 465)).toBe(false);
  });
});
