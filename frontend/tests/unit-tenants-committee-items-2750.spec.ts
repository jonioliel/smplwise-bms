import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { en as COMMITTEE_EN } from '../src/i18n/lang/en/i18n/msg/tenants-committee';
import {
  DECLINE_REASONS, STEPS, WARNINGS, boundProblem, clock, defaultBound, fieldsOf, groupOf, inputClock, itemRowsFor, mayDecide, mayUndo,
  needsRelayConfirm, openCandidates, orderedWarnings, parseClock, toneOf, valuesOf, waitingCount,
} from '../src/tenants/committee-items-logic';
import {
  BROKEN_WORDS, FAIL_WORDS, WAIT_WORDS, approvedText, declineText, warningText,
} from '../src/tenants/committee-items-words';
import { committeePanels, resetCommitteePanels } from '../src/tenants/committee-panels';
import type { TenantCommitteeCandidate, TenantCommitteeChange, TenantCommitteeItem } from '../src/api/generated/wire-tenants-committee-items';

// TENANTS-COMMITTEE-SCHEDULES-UI-2750 (docs/changes/TENANTS-COMMITTEE-SCHEDULES-UI-2750.md): the pure logic of the management board's
// schedule-values panel - the third column of the "committee and permissions" tab. Clocks and bounds as the server judges them, the
// state of an item and of a request in the words the screen says, the paging that keeps the column from scrolling, the preview's
// warnings, every closed word of the server worded in both languages, and the panel's registration. Node only:
//   npx playwright test -c playwright.unit.config.ts tests/unit-tenants-committee-items-2750.spec.ts
// Invented data only.

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '../..');
const pySource = fs.readFileSync(path.join(REPO, 'smplwise_vms/backend/smplwise/services/tenants/committee_items.py'), 'utf8');
const pyExecutor = fs.readFileSync(path.join(REPO, 'smplwise_vms/backend/smplwise/services/committee_schedules.py'), 'utf8');
/** The words of a closed tuple of the server (`NAME: tuple[str, ...] = ("a", "b")`). */
const pyTuple = (src: string, name: string): string[] => {
  const m = new RegExp(`^${name}[^=]*=\\s*\\(([^)]*)\\)`, 'm').exec(src);
  expect(m, name).toBeTruthy();
  return [...m![1].matchAll(/"([a-z_]+)"/g)].map((x) => x[1]);
};

const change = (o: Partial<TenantCommitteeChange> = {}): TenantCommitteeChange => ({
  id: 'ch1', item_id: 'it1', building_id: 'b1', kind: 'change', by_kind: 'member', from: 480, to: 510, state: 'applied',
  requested_at: '2026-12-19T08:00:00Z', ...o,
});
const item = (o: Partial<TenantCommitteeItem> = {}): TenantCommitteeItem => ({
  id: 'it1', building_id: 'b1', schedule_id: 's1', schedule_name: 'Lobby', slot_index: 0, field: 'start', kind: 'time', value: 510, min: 420,
  max: 540, step: 15, name_he: 'תאורת הלובי', name_en: 'Lobby lights', sensitive: false, lowering: false, state: 'active', exposed_by: 'u1',
  exposed_at: '2026-12-18T08:00:00Z', updated_at: '2026-12-18T08:00:00Z', revision: 1, change: null, ...o,
});

test.describe('TENANTS-COMMITTEE-SCHEDULES-UI-2750 the schedule-values panel: pure logic', () => {
  test('clocks: minutes after midnight in 24 h, the end of the day is 24:00, and a stop typed as 00:00 is the end of the day', () => {
    expect([clock(0), clock(450), clock(1439), clock(1440)]).toEqual(['00:00', '07:30', '23:59', '24:00']);
    expect(parseClock('07:30', 'start')).toBe(450);
    expect(parseClock('00:00', 'start')).toBe(0);
    expect(parseClock('00:00', 'stop')).toBe(1440);
    expect(parseClock('7:05', 'stop')).toBe(425);
    for (const bad of ['', '24:00', '12:60', 'x', '1230']) expect(parseClock(bad, 'start'), bad).toBeNull();
    expect(inputClock(1440)).toBe('00:00');
    expect(inputClock(1080)).toBe('18:00');
  });

  test('a bound is judged by the server\'s own closed rules before it is sent; the default is an hour each side on the value\'s step', () => {
    expect([...pySource.matchAll(/^STEPS[^=]*=\s*\(([^)]*)\)/gm)][0][1].split(',').map((x) => Number(x.trim()))).toEqual([...STEPS]);
    expect(boundProblem('start', 420, 540, 15, 480)).toBeNull();
    expect(boundProblem('start', 420, 540, 7, 480)).toBe('step'); // a step outside the closed list
    expect(boundProblem('start', 420, 545, 15, 480)).toBe('step'); // the top is off the step
    expect(boundProblem('start', 540, 420, 15, 480)).toBe('range');
    expect(boundProblem('start', 480, 480, 15, 480)).toBe('range');
    expect(boundProblem('start', 0, 1440, 60, 480)).toBe('range'); // a start ends at 23:59
    expect(boundProblem('stop', 0, 120, 60, 60)).toBe('range'); // a stop starts at 00:01
    expect(boundProblem('start', 420, 540, 15, 600)).toBe('current_outside');
    expect(boundProblem('start', 420, 540, 15, 485)).toBe('current_outside'); // the current value is off the step
    expect(defaultBound('start', 480)).toEqual({ min: 420, max: 540, step: 15 });
    expect(defaultBound('start', 5)).toEqual({ min: 0, max: 65, step: 5 });
    expect(defaultBound('stop', 1440)).toEqual({ min: 1380, max: 1440, step: 15 });
    expect(defaultBound('duration', 45)).toEqual({ min: 15, max: 105, step: 15 });
    for (const [f, v] of [['start', 480], ['start', 5], ['stop', 1440], ['duration', 45], ['duration', 7], ['start', 1439]] as const) {
      const b = defaultBound(f, v);
      expect(boundProblem(f, b.min, b.max, b.step, v), `${f} ${v}`).toBeNull();
    }
    expect(valuesOf({ min: 420, max: 540, step: 30 })).toEqual([420, 450, 480, 510, 540]);
    expect(valuesOf({ min: 10, max: 5, step: 5 })).toEqual([]);
  });

  test('an item says active, paused, stopped, waiting or busy; a request says pending, done, failed or unknown', () => {
    expect(toneOf(item())).toBe('active');
    expect(toneOf(item({ state: 'paused' }))).toBe('paused');
    expect(toneOf(item({ state: 'needs_exposure', change: change({ state: 'waiting_approval' }) }))).toBe('stopped');
    expect(toneOf(item({ change: change({ state: 'waiting_approval' }) }))).toBe('waiting');
    for (const s of ['queued', 'applying', 'unknown'] as const) expect(toneOf(item({ change: change({ state: s }) })), s).toBe('busy');
    for (const s of ['applied', 'failed', 'declined', 'expired', 'withdrawn', 'undone'] as const) expect(toneOf(item({ change: change({ state: s }) })), s).toBe('active');
    const groups = Object.fromEntries(pyTuple(pySource, 'CHANGE_STATES').map((s) => [s, groupOf(s as TenantCommitteeChange['state'])]));
    expect(groups).toEqual({
      queued: 'pending', waiting_approval: 'pending', applying: 'pending', applied: 'done', undone: 'done', unknown: 'unknown',
      declined: 'failed', failed: 'failed', expired: 'failed', withdrawn: 'failed',
    });
    expect(waitingCount([item(), item({ change: change({ state: 'waiting_approval' }) }), item({ change: change({ state: 'queued' }) })])).toBe(1);
  });

  test('a manager decides only a waiting request of an active item, and undoes only the last applied change while its value is current', () => {
    expect(mayDecide(item({ change: change({ state: 'waiting_approval' }) }))).toBe(true);
    expect(mayDecide(item({ state: 'paused', change: change({ state: 'waiting_approval' }) }))).toBe(false);
    expect(mayDecide(item({ change: change({ state: 'queued' }) }))).toBe(false);
    expect(mayUndo(item({ value: 510, change: change({ state: 'applied', to: 510 }) }))).toBe(true);
    expect(mayUndo(item({ value: 495, change: change({ state: 'applied', to: 510 }) }))).toBe(false); // the value moved since
    expect(mayUndo(item({ change: change({ state: 'undone' }) }))).toBe(false);
    expect(mayUndo(item({ value: 480, change: change({ state: 'applied', kind: 'undo', to: 480 }) }))).toBe(false); // never an undo of an undo
    expect(mayUndo(item({ state: 'needs_exposure', change: change({ state: 'applied' }) }))).toBe(false);
  });

  test('the column pages instead of scrolling: item rows by the window\'s height, the same sizes as the members column', () => {
    expect(itemRowsFor(900, false)).toBe(4);
    expect(itemRowsFor(768, false)).toBe(3);
    expect(itemRowsFor(844, true)).toBe(4);
    expect(itemRowsFor(740, true)).toBe(3);
    expect(itemRowsFor(640, true)).toBe(2);
  });

  test('candidates: a schedule already exposed is not offered again; a slot offers only the fields the server named', () => {
    const c = (id: string, taken: boolean): TenantCommitteeCandidate => ({
      schedule_id: id, name: id, revision: 'r', enabled: true, sensitive: false, taken,
      slots: [{ index: 0, values: { start: 480, stop: 1080, duration: 600 } }, { index: 1, values: { start: 1080 } }],
    });
    expect(openCandidates([c('a', false), c('b', true)]).map((x) => x.schedule_id)).toEqual(['a']);
    expect(fieldsOf(c('a', false), 0)).toEqual(['start', 'stop', 'duration']);
    expect(fieldsOf(c('a', false), 1)).toEqual(['start']);
    expect(fieldsOf(undefined, 0)).toEqual([]);
  });

  test('the preview\'s warnings: the server\'s order, an unknown word dropped, and a relay asks for an explicit confirmation', () => {
    expect([...WARNINGS]).toEqual(pyTuple(pyExecutor, 'PREVIEW_WARNINGS'));
    expect(orderedWarnings(['disabled', 'relay', 'something_new', 'protected'])).toEqual(['relay', 'protected', 'disabled']);
    expect(orderedWarnings(undefined)).toEqual([]);
    expect(needsRelayConfirm(['relay'])).toBe(true);
    expect(needsRelayConfirm(['protected', 'door'])).toBe(false);
    for (const w of WARNINGS) {
      const t = warningText(w);
      expect(t.title.trim(), w).not.toBe('');
      expect(t.body.trim(), w).not.toBe('');
    }
    // the indirect paths of the review's F2: a relay may drive a lock, a siren or a gate; a helper is never exposed for that reason
    expect(warningText('relay').body).toMatch(/מנעול/);
    expect(warningText('relay').body).toMatch(/משתנה עזר/);
    expect(warningText('protected').body).toMatch(/ימתין לאישור/);
    expect(warningText('disabled').body).toMatch(/ימתין לאישור/);
  });

  test('every closed word of the server has its words: why a request waits, failed, was declined, and why an item stopped', () => {
    expect(Object.keys(WAIT_WORDS).sort()).toEqual(pyTuple(pySource, 'WAIT_REASONS').sort());
    // left_enabled: the failure word row TENANTS-COMMITTEE-SCHEDULES-UNKNOWN-2750 adds to FAIL_REASONS (86bc24487); worded here before or
    // after that row merges (the review of 2026-12-20, row TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750)
    expect(Object.keys(FAIL_WORDS).sort()).toEqual([...new Set([...pyTuple(pySource, 'FAIL_REASONS'), 'left_enabled'])].sort());
    expect(FAIL_WORDS.left_enabled()).toBe('השינוי נעצר: התזמון נשאר פעיל');
    expect(Object.keys(BROKEN_WORDS).sort()).toEqual(pyTuple(pySource, 'BROKEN_REASONS').sort());
    expect([...DECLINE_REASONS]).toEqual(pyTuple(pySource, 'DECLINE_REASONS'));
    for (const r of DECLINE_REASONS) expect(declineText(r).trim(), r).not.toBe('');
  });

  test('every text of the panel has its English, and the English pack holds no Hebrew', () => {
    const files = ['committee-items-panel.ts', 'committee-items-words.ts'];
    const src = files.map((f) => fs.readFileSync(path.join(HERE, '../src/tenants', f), 'utf8')).join('\n');
    const keys = [...src.matchAll(/\btr\('((?:[^'\\]|\\.)*)'/g)].map((m) => m[1].replace(/\\'/g, "'"));
    expect(keys.length).toBeGreaterThan(60);
    const en = COMMITTEE_EN as Record<string, string>;
    expect(keys.filter((k) => !en[k])).toEqual([]);
    expect(Object.values(en).filter((v) => /[֐-׿]/.test(v))).toEqual([]);
  });

  // REVIEW-FIX-2760, finding 1: the approval itself finds what changed meanwhile, and its answer is the closed request
  test('an approval that carried nothing out says so and why, never "sent to be carried out"', () => {
    expect(approvedText(change({ state: 'applied' }))).toBe('הבקשה אושרה ונשלחה לביצוע.');
    expect(approvedText(change({ state: 'unknown' }))).toBe('הבקשה אושרה ונשלחה לביצוע.');
    expect(approvedText(change({ state: 'expired', reason: 'changed_outside' }))).toBe(`פג תוקף: ${FAIL_WORDS.changed_outside()}`);
    expect(approvedText(change({ state: 'failed', reason: 'refused' }))).toBe(`לא בוצע: ${FAIL_WORDS.refused()}`);
    expect(approvedText(change({ state: 'failed', reason: 'a_new_word' }))).toBe('לא בוצע');
  });

  test('the panel fills the third column through the registry, for a holder of expose or approve only', async () => {
    resetCommitteePanels();
    await import('../src/tenants/committee-items-register');
    const mine = committeePanels({ manage: false, expose: true, approve: false });
    expect(mine.map((p) => [p.id, p.tag])).toEqual([['schedules', 'tenants-committee-items']]);
    expect(committeePanels({ manage: false, expose: false, approve: true })).toHaveLength(1);
    expect(committeePanels({ manage: true, expose: false, approve: false })).toEqual([]); // the committee's manager alone sees no schedules
    // the screen loads the registration; the panel's own module is loaded only when the column is drawn
    const screenSrc = fs.readFileSync(path.join(HERE, '../src/tenants/tenants-committee.ts'), 'utf8');
    expect(screenSrc).toMatch(/import '\.\/committee-items-register';/);
    const reg = fs.readFileSync(path.join(HERE, '../src/tenants/committee-items-register.ts'), 'utf8');
    expect(reg).toMatch(/import\(\s*'\.\/committee-items-panel'\s*\)/);
    expect(reg).not.toMatch(/^\s*import\s[^(]*['"]\.\/committee-items-panel['"]/m);
  });
});
