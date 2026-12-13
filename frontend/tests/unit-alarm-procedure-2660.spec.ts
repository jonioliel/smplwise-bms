import { test, expect } from '@playwright/test';
import {
  CLASSIFICATIONS, DEFAULT_BOUNDS, DEFAULT_SETTINGS, INCIDENT_TYPES, assignIncident, closeIncident, getIncident, incidentAssignees, listProcedures,
  removeProcedure, setIncidentProcedure, tickStep, updateProcedure, type IncidentSummary,
} from '../src/api/incidents';
import { CLS_KEY, IT_KEYS, IT_TABLES, PROC_CONTACT_KEY, PROC_TYPE_KEY, it as itText, procStepKey } from '../src/i18n/incidents';
import { draftProblem, toDraft } from '../src/incidents/procedure-logic';
import { shouldJump } from '../src/incidents/store';

// ALARM-PROCEDURE-2660 (node-only): the operator's procedure on the page side - the words, the editor's rules, the station's automatic
// jump, and the static demo's procedure flow (no backend). Fake data only.
//   npx playwright test -c playwright.unit.config.ts tests/unit-alarm-procedure-2660.spec.ts

const sum = (over: Partial<IncidentSummary> = {}): IncidentSummary => ({ enabled: true, open: 1, latest_id: 'i2', red_dot: 'active', ...over });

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
  expect(itText('stepAssigned', { name: 'דנה', who: 'יוסי' }, 'en')).toBe('Assigned to דנה · יוסי');
});

test('the station jumps only to a NEW incident, only when switched on, never from an incident page or while typing', () => {
  const known = new Set(['i1']);
  expect(shouldJump(known, sum(), true, '#/live', false)).toBe(true);
  expect(shouldJump(null, sum(), true, '#/live', false)).toBe(false); // the first answer since loading: those were open already
  expect(shouldJump(known, sum(), false, '#/live', false)).toBe(false); // the station switch is off (the default)
  expect(shouldJump(known, sum({ latest_id: 'i1' }), true, '#/live', false)).toBe(false); // seen already
  expect(shouldJump(known, sum({ enabled: false }), true, '#/live', false)).toBe(false);
  expect(shouldJump(known, sum({ open: 0, latest_id: null }), true, '#/live', false)).toBe(false);
  expect(shouldJump(known, sum(), true, '#/investigate/incidents/i1', false)).toBe(false); // busy with another incident
  expect(shouldJump(known, sum(), true, '#/investigate/incidents', false)).toBe(true); // the list is not an incident
  expect(shouldJump(known, sum(), true, '#/system/security/incidents', true)).toBe(false); // typing: never thrown away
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
