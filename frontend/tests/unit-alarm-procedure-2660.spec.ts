import { test, expect } from '@playwright/test';
import {
  CLASSIFICATIONS, DEFAULT_BOUNDS, DEFAULT_SETTINGS, INCIDENT_TYPES, assignIncident, closeIncident, getIncident, incidentAssignees, listProcedures,
  removeProcedure, setIncidentProcedure, tickStep, updateProcedure, type IncidentSummary,
} from '../src/api/incidents';
import { CLS_KEY, IT_KEYS, IT_TABLES, PROC_CONTACT_KEY, PROC_TYPE_KEY, it as itText, itn, procStepKey } from '../src/i18n/incidents';
import { PROC_PAGE, draftProblem, procedurePage, telHref, toDraft } from '../src/incidents/procedure-logic';
import { JUMP_RETRY_MS, JUMP_SETTLE_MS, JUMP_START, decideJump, isFormControl, noteSummary, type JumpState } from '../src/incidents/store';
import { callScreenUp, onCallScreenChange, setCallScreenUp } from '../src/components/call-presence';

// ALARM-PROCEDURE-2660 (node-only): the operator's procedure on the page side - the words, the editor's rules, the station's automatic
// jump, and the static demo's procedure flow (no backend). Fake data only.
//   npx playwright test -c playwright.unit.config.ts tests/unit-alarm-procedure-2660.spec.ts

const sum = (ids: string[], over: Partial<IncidentSummary> = {}): IncidentSummary =>
  ({ enabled: true, open: ids.length, latest_id: ids[0] ?? null, open_ids: ids, red_dot: 'active', ...over });

test('the setting is OFF by default and has its bound', () => {
  expect(DEFAULT_SETTINGS['incident.procedures.enabled']).toBe(false);
  expect(DEFAULT_BOUNDS['incident.procedures.enabled']).toEqual({ kind: 'bool', default: false });
});

test('words: every type, contact, class and built-in step has Hebrew and English', () => {
  for (const t of INCIDENT_TYPES) {
    expect(IT_KEYS).toContain(PROC_TYPE_KEY[t]);
    expect(IT_TABLES.en[PROC_TYPE_KEY[t]]).toBeTruthy();
  }
  for (const c of CLASSIFICATIONS) expect(IT_TABLES.en[CLS_KEY[c]]).toBeTruthy();
  for (const k of Object.values(PROC_CONTACT_KEY)) expect(IT_TABLES.en[k]).toBeTruthy();
  expect(itText(CLS_KEY.false_alarm, undefined, 'he')).toBe('אזעקת שווא');
  expect(itText(CLS_KEY.false_alarm, undefined, 'en')).toBe('False alarm');
  expect(procStepKey('fire', 'call')).toBe('psFireCall');
  expect(procStepKey('door_forced', 'police')).toBe('psIntrusionPolice');
  expect(procStepKey('panic', 'note')).toBe('psNote');
  expect(itText('procLeft', { n: 2 }, 'he')).toBe('נותרו 2 צעדי חובה');
  // review L11: the singular forms
  expect(itn('procLeft', 1)).toBe('נותר צעד חובה אחד');
  expect(itn('procLeft', 3)).toBe('נותרו 3 צעדי חובה');
  expect(itn('closeOpenReq', 1)).toBe('צעד חובה אחד לא סומן');
  expect(itn('peSteps', 1)).toBe('צעד אחד');
  expect(itn('peReq', 1)).toBe('צעד חובה אחד');
  expect(itn('procReqElsewhere', 2)).toBe('2 צעדי חובה בעמודים אחרים');
  for (const k of ['procLeftOne', 'closeOpenReqOne', 'peStepsOne', 'peReqOne', 'procReqElsewhereOne', 'procPage', 'procStepOpen', 'assigneeGone', 'stepTypeRaised',
    'procChangeReason', 'procSearch', 'procPageOf', 'procNoteMore'] as const) expect(IT_TABLES.en[k], k).toBeTruthy();
  expect(itText('procLeftOne', undefined, 'en')).toBe('1 required step left');
  expect(itText('stepAssigned', { name: 'דנה', who: 'יוסי' }, 'en')).toBe('Assigned to דנה · יוסי');
});

test('the station jumps only to an unseen incident, only when switched on, never from an incident page or while busy (review M1)', () => {
  let st: JumpState = noteSummary(JUMP_START, sum(['i1']), true);
  expect(st.pending).toEqual([]); // the first answer since loading: those were open already
  expect(decideJump(st, '#/live', false).to).toBeNull();
  st = noteSummary(st, sum(['i2', 'i1']), true);
  expect(st.pending).toEqual(['i2']);
  let r = decideJump(st, '#/live', false);
  expect(r.to).toBe('i2');
  expect(r.state.pending).toEqual([]);
  expect(noteSummary(r.state, sum(['i2', 'i1']), true).pending).toEqual([]); // seen already: never again
  expect(noteSummary(st, sum(['i2', 'i1']), false).pending).toEqual([]); // the station switch is off (the default)
  expect(noteSummary(st, sum([], { enabled: false }), true)).toEqual(JUMP_START); // the module off: the next answer only learns again
  // the newest UNSEEN open one, never an old one: the newest open incident was already seen
  st = noteSummary(noteSummary(JUMP_START, sum(['a']), true), sum(['b', 'a']), true); // b opened while the operator was busy, then c
  st = noteSummary(st, sum(['c', 'b', 'a']), true);
  expect(st.pending).toEqual(['c', 'b']);
  expect(decideJump(st, '#/live', false).to).toBe('c');
  // a jump held back while busy or on another incident page stays pending and fires when that ends - unless it closed meanwhile
  st = noteSummary(noteSummary(JUMP_START, sum(['a']), true), sum(['n', 'a']), true);
  r = decideJump(st, '#/system/settings', true);
  expect(r.to).toBeNull();
  expect(r.state.pending).toEqual(['n']);
  r = decideJump(r.state, '#/investigate/incidents/a', false);
  expect(r.to).toBeNull();
  expect(r.state.pending).toEqual(['n']);
  expect(decideJump(r.state, '#/investigate/incidents', false).to).toBe('n'); // the list is not an incident page
  expect(noteSummary(r.state, sum(['a']), true).pending).toEqual([]); // n closed meanwhile: no jump to a closed incident
  // on the page of the pending incident itself: seen
  expect(decideJump(r.state, `#/investigate/incidents/${encodeURIComponent('n')}`, false).state.pending).toEqual([]);
  // an older summary shape (no open_ids) still works by the newest id
  st = noteSummary(noteSummary(JUMP_START, { enabled: true, open: 1, latest_id: 'x', red_dot: 'active' }, true), { enabled: true, open: 2, latest_id: 'y', red_dot: 'active' }, true);
  expect(st.pending).toEqual(['y']);
});

test('an older incident that comes into the capped list is learnt, never jumped to (re-review RL11)', () => {
  let st: JumpState = noteSummary(JUMP_START, sum(['b', 'a']), true);
  st = noteSummary(st, sum(['b', 'a', 'z']), true); // one above the cap closed: z (older than a) is in the list now
  expect(st.pending).toEqual([]);
  expect(st.known?.has('z')).toBe(true);
  st = noteSummary(st, sum(['n', 'b', 'a', 'z']), true); // a new one is newest: pending
  expect(st.pending).toEqual(['n']);
  st = noteSummary(noteSummary(JUMP_START, sum(['a']), true), sum(['y']), true); // nothing known left in the list: the new one counts
  expect(st.pending).toEqual(['y']);
});

test('the call screen signal tells its watchers once per change (re-review RM3)', () => {
  let n = 0;
  const stop = onCallScreenChange(() => (n += 1));
  expect(callScreenUp()).toBe(false);
  setCallScreenUp(true);
  setCallScreenUp(true);
  expect(callScreenUp()).toBe(true);
  setCallScreenUp(false);
  expect(n).toBe(2);
  stop();
  setCallScreenUp(true);
  setCallScreenUp(false);
  expect(n).toBe(2);
  expect(JUMP_SETTLE_MS).toBeLessThan(JUMP_RETRY_MS); // a blocker that ends is followed by a jump within a second
  expect(itText('jumpPill')).toBe('אירוע חדש · מעבר');
});

test('the station is busy while focus is in any form control (review M2)', () => {
  const el = (tag: string, extra: Record<string, unknown> = {}) => ({ tagName: tag.toUpperCase(), isContentEditable: false, parentNode: null, ...extra }) as unknown as Element;
  expect(isFormControl(null)).toBe(false);
  for (const t of ['textarea', 'select']) expect(isFormControl(el(t))).toBe(true);
  expect(isFormControl(el('input', { type: 'text' }))).toBe(true);
  expect(isFormControl(el('input', { type: 'checkbox' }))).toBe(true);
  expect(isFormControl(el('input', { type: 'hidden' }))).toBe(false);
  expect(isFormControl(el('div', { isContentEditable: true }))).toBe(true);
  expect(isFormControl(el('div'))).toBe(false);
  expect(isFormControl(el('button'))).toBe(false); // a button on its own (a nav button) is not a form
  const form = el('form');
  expect(isFormControl(el('button', { parentNode: el('div', { parentNode: form }) }))).toBe(true);
  const shadow = { parentNode: null, host: el('div', { parentNode: form }) };
  expect(isFormControl(el('button', { parentNode: shadow }))).toBe(true); // through a shadow root
});

test('the call chip: only dialable characters, # encoded, no chip without a digit (review L4)', () => {
  expect(telHref('050-1234567')).toBe('tel:0501234567');
  expect(telHref('*72#')).toBe('tel:*72%23');
  expect(telHref('+972 (3) 123')).toBe('tel:+9723123');
  expect(telHref('( ) -')).toBeNull();
  expect(telHref('#')).toBeNull();
  expect(telHref('')).toBeNull();
});

test('the change sheet pages 8 options with a search, the built-ins first (review M7)', () => {
  const tpl = (i: number, builtin = false) => ({ id: `p${i}`, name: builtin ? `מובנה ${i}` : `חניון ${i}`, incident_type: null, builtin, customized: false, active: true,
    note: '', revision: 1, updated_at: null, updated_by: null, steps: [] });
  const all = [...Array.from({ length: 30 }, (_, i) => tpl(i)), ...Array.from({ length: 7 }, (_, i) => tpl(100 + i, true))];
  const p0 = procedurePage(all, '', 0);
  expect(PROC_PAGE).toBe(8);
  expect(p0.items).toHaveLength(8);
  expect(p0.total).toBe(37);
  expect(p0.pages).toBe(5);
  expect(p0.items.slice(0, 7).every((t) => t.builtin)).toBe(true);
  expect(procedurePage(all, '', 4).items).toHaveLength(5);
  expect(procedurePage(all, '', 99).page).toBe(4); // clamped
  const hit = procedurePage(all, ' חניון 2', 0);
  expect(hit.items.map((t) => t.id)).toEqual(['p2', 'p20', 'p21', 'p22', 'p23', 'p24', 'p25', 'p26']);
  expect(hit.total).toBe(11);
  expect(procedurePage(all, 'אין כזה', 0)).toEqual({ items: [], total: 0, page: 0, pages: 1 });
});

test('the editor: a draft is saved only when complete; a template is copied, never changed in place', () => {
  const ok = { name: 'נוהל', note: '', active: true, steps: [{ kind: 'check' as const, required: true, text: 'לבדוק', hint: '', contact: null }] };
  expect(draftProblem(ok, 8)).toBe('');
  expect(draftProblem({ ...ok, name: '  ' }, 8)).not.toBe('');
  expect(draftProblem({ ...ok, steps: [] }, 8)).not.toBe('');
  expect(draftProblem({ ...ok, steps: Array(9).fill(ok.steps[0]) }, 8)).not.toBe('');
  expect(draftProblem({ ...ok, steps: [{ ...ok.steps[0], text: ' ' }] }, 8)).not.toBe('');
  const call = { kind: 'call' as const, required: false, text: 'להתקשר', hint: '', contact: { name: '', phone: '', ref: null } };
  expect(draftProblem({ ...ok, steps: [call] }, 8)).not.toBe('');
  expect(draftProblem({ ...ok, steps: [{ ...call, contact: { name: '', phone: '100', ref: null } }] }, 8)).toBe('');
  expect(draftProblem({ ...ok, steps: [{ ...call, contact: { name: 'שומר', phone: 'abc', ref: null } }] }, 8)).not.toBe('');
  const tpl = { id: 'builtin:fire', name: 'אש', incident_type: 'fire' as const, builtin: true, customized: false, active: true, note: '', revision: 0,
    updated_at: null, updated_by: null, steps: [{ id: 'call', kind: 'call' as const, required: true, text: 'x', hint: '', contact: { name: 'כבאות', phone: '102', ref: null } }] };
  const d = toDraft(tpl);
  d.steps[0].contact!.phone = '999';
  expect(tpl.steps[0].contact.phone).toBe('102');
});

test('the static demo: tick, hand over, change the procedure, close with a class', async () => {
  let d = await getIncident('demo-incident');
  expect(d.procedures_on).toBe(true);
  expect(d.procedure?.id).toBe('builtin:intrusion');
  expect(d.procedure?.steps.map((s) => s.id)).toEqual(['look', 'send', 'police', 'manager', 'note']);
  expect(d.procedure?.required_open).toBe(1);
  const h = await tickStep(d.id, 'note', true);
  expect(h.changed).toBe(true);
  expect(h.procedure?.required_open).toBe(0);
  expect((await tickStep(d.id, 'note', true)).changed).toBe(false);
  const people = await incidentAssignees(d.id);
  expect(people.assignees.some((a) => a.is_me)).toBe(true);
  expect((await assignIncident(d.id, 'demo-me')).assignee?.is_me).toBe(true);
  expect((await assignIncident(d.id, null)).assignee).toBeNull();
  const fire = await setIncidentProcedure(d.id, 'builtin:fire');
  expect(fire.incident_type).toBe('fire');
  expect(fire.procedure?.done).toBe(0);
  expect(fire.procedure?.steps.find((s) => s.id === 'call')?.contact?.phone).toBe('102');
  const list = await listProcedures();
  expect(list.procedures.map((p) => p.id)).toEqual(INCIDENT_TYPES.map((t) => `builtin:${t}`));
  const edited = await updateProcedure('builtin:fire', { ...toDraft(list.procedures[1]), name: 'אש בחניון' }, 0);
  expect(edited.procedure.customized).toBe(true);
  expect((await removeProcedure('builtin:fire', edited.procedure.revision)).reset).toBe(true);
  d = await closeIncident(d.id, { note: ' נבדק ', classification: 'false_alarm' });
  expect(d.status).toBe('closed');
  expect(d.classification).toBe('false_alarm');
  expect(d.close_note).toBe('נבדק');
});
