import { test, expect } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SCHEDULE_WORDS, mayAsk, nextValue, phoneGroup, polling, valueText,
} from '../src/resident/committee-schedules';

// TENANTS-COMMITTEE-SCHEDULES-UI-2750 (docs/changes/TENANTS-COMMITTEE-SCHEDULES-UI-2750.md): the committee's schedule values on the
// residents' page - a part of its own (src/resident/committee-schedules.ts) that committee mode loads by a dynamic import only when a
// member who may change schedules opens it. Node only: the stepper keeps a value inside its bound and on its step, a request reads in
// four words (pending, done, failed, unknown), every closed reason of the gate has its words, and the source guards that keep the part
// out of the entry, off the phone's storage and on the committee routes only.
//   npx playwright test -c playwright.unit.config.ts tests/unit-resident-committee-schedules-2750.spec.ts
// Invented sample data only.

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RES = path.resolve(HERE, '../src/resident');
const REPO = path.resolve(HERE, '../..');
const src = (name: string): string => readFileSync(path.join(RES, name), 'utf8');
/** A source without its comments (the guards read the code, not the words that explain it). */
const code = (name: string): string => src(name).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
const py = readFileSync(path.join(REPO, 'smplwise_vms/backend/smplwise/services/tenants/committee_items.py'), 'utf8');
const pyTuple = (name: string): string[] => {
  const m = new RegExp(`^${name}[^=]*=\\s*\\(([^)]*)\\)`, 'm').exec(py);
  expect(m, name).toBeTruthy();
  return [...m![1].matchAll(/"([a-z_]+)"/g)].map((x) => x[1]);
};

const ITEM = { value: 450, min: 420, max: 540, step: 15, state: 'active', left_today: 2, change: null } as const;

test.describe('TENANTS-COMMITTEE-SCHEDULES-UI-2750 the committee\'s schedule values on the residents\' page', () => {
  test('the stepper stays inside the bound and on the step', () => {
    expect(nextValue(ITEM, 450, 1)).toBe(465);
    expect(nextValue(ITEM, 450, -1)).toBe(435);
    expect(nextValue(ITEM, 420, -1)).toBeNull(); // the bottom of the bound
    expect(nextValue(ITEM, 540, 1)).toBeNull(); // the top
    expect(nextValue({ ...ITEM, value: 425 }, 425, 1)).toBe(435); // a value the schedule left off the step comes back onto it
    expect(nextValue({ ...ITEM, value: 425 }, 425, -1)).toBe(420);
  });

  test('a value may be asked for only on an active item, with no request open, a change left today and a new value', () => {
    expect(mayAsk(ITEM, 465)).toBe(true);
    expect(mayAsk(ITEM, 450)).toBe(false); // the same value
    expect(mayAsk({ ...ITEM, state: 'paused' }, 465)).toBe(false);
    expect(mayAsk({ ...ITEM, state: 'needs_exposure' }, 465)).toBe(false);
    expect(mayAsk({ ...ITEM, left_today: 0 }, 465)).toBe(false);
    for (const s of ['queued', 'waiting_approval', 'applying', 'unknown'] as const) expect(mayAsk({ ...ITEM, change: { state: s } }, 465), s).toBe(false);
    for (const s of ['applied', 'failed', 'declined', 'expired', 'withdrawn', 'undone'] as const) expect(mayAsk({ ...ITEM, change: { state: s } }, 465), s).toBe(true);
  });

  test('a request reads in four words; the screen asks the gate again only while one is being carried out', () => {
    expect(Object.fromEntries(pyTuple('CHANGE_STATES').map((s) => [s, phoneGroup(s)]))).toEqual({
      queued: 'pending', waiting_approval: 'pending', applying: 'pending', applied: 'done', undone: 'done', unknown: 'unknown',
      declined: 'failed', failed: 'failed', expired: 'failed', withdrawn: 'failed',
    });
    expect(polling([{ change: { state: 'queued' } }])).toBe(true);
    expect(polling([{ change: { state: 'applying' } }, { change: null }])).toBe(true);
    expect(polling([{ change: { state: 'unknown' } }])).toBe(true);
    expect(polling([{ change: { state: 'waiting_approval' } }])).toBe(false); // a manager decides: no reason to ask every few seconds
    expect(polling([{ change: { state: 'applied' } }, { change: null }])).toBe(false);
  });

  test('a time reads as a 24 h clock (the end of the day 24:00), a duration in hours and minutes, both languages', () => {
    expect(valueText('time', 450, 'he')).toBe('07:30');
    expect(valueText('time', 1440, 'en')).toBe('24:00');
    expect(valueText('duration', 90, 'he')).toBe('1:30 שעות');
    expect(valueText('duration', 45, 'he')).toBe('45 דקות');
    expect(valueText('duration', 90, 'en')).toBe('1:30 hours');
    expect(valueText('duration', 45, 'en')).toBe('45 minutes');
    expect(valueText('duration', 120, 'en')).toBe('2:00 hours');
  });

  test('every closed reason of the gate has its words: why a request waits, failed, was declined, expired or was withdrawn', () => {
    const keys = new Set(Object.keys(SCHEDULE_WORDS));
    const need = [
      ...pyTuple('WAIT_REASONS').map((r) => `wait.${r}`), ...pyTuple('FAIL_REASONS').map((r) => `fail.${r}`),
      ...pyTuple('DECLINE_REASONS').map((r) => `decline.${r}`), 'expired.not_approved', 'expired.needs_exposure',
      'withdrawn.by_member', 'withdrawn.item_withdrawn',
      ...pyTuple('CHANGE_STATES').map((s) => `st.${s}`),
    ];
    expect(need.filter((k) => !keys.has(k))).toEqual([]);
  });

  test('every word has Hebrew and English, and no word holds a long number', () => {
    for (const [k, w] of Object.entries(SCHEDULE_WORDS)) {
      expect(w.he.trim(), k).not.toBe('');
      expect(w.en.trim(), k).not.toBe('');
      expect(w.en, k).not.toMatch(/[֐-׿]/);
      expect(`${w.he} ${w.en}`, k).not.toMatch(/\d{7,}/);
    }
  });

  test('the part is loaded only by committee mode\'s dynamic import, and only for a member who may change schedules', () => {
    const mode = code('committee-mode.ts');
    expect(mode).toMatch(/import\(\s*'\.\/committee-schedules'\s*\)/);
    expect(mode).not.toMatch(/^\s*import\s[^(]*['"]\.\/committee-schedules['"]/m);
    expect(mode).toMatch(/home\.can\.schedules/);
    for (const f of readdirSync(RES).filter((n) => n.endsWith('.ts') && n !== 'committee-mode.ts' && n !== 'committee-schedules.ts')) {
      expect(code(f), f).not.toMatch(/committee-schedules/);
    }
  });

  test('the part keeps nothing offline, calls only the committee item routes, brings no style file and imports only the entry\'s own modules', () => {
    const c = code('committee-schedules.ts');
    expect(c).not.toMatch(/\bctx\.saved\b|\.saved\.(?:read|write)|localStorage|sessionStorage|indexedDB|writePart|outbox/);
    expect(c).not.toMatch(/\.css['"]/);
    expect(c).not.toMatch(/innerHTML|insertAdjacentHTML|outerHTML|style=|\.style\./);
    expect(c).not.toMatch(/committee-mode/);
    const calls = [...c.matchAll(/ctx\.api\.(?:get|send)(?:<[^>]*>)?\(([^)]*)\)/g)].map((m) => m[1]);
    expect(calls.length).toBeGreaterThanOrEqual(2);
    for (const a of calls) expect(a, a).toMatch(/^(?:'POST',\s*)?[`']c\/items/);
    // a module of the entry only (no other part's module): the part stays one chunk of its own
    const imports = [...c.matchAll(/^import\s+(?!type\b)[^'"]*['"]([^'"]+)['"]/gm)].map((m) => m[1]);
    for (const m of imports) expect(['./dom', './text', './inquiries-logic'], m).toContain(m);
  });
});
