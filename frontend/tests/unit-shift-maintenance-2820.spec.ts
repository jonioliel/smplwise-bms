import { expect, test } from '@playwright/test';
import type { OwnerTeam, Task, TaskDetail } from '../src/api/maintenance';
import { badgeText, bodyOf, draftOf, newDraft, teamFits, teamText } from '../src/maintenance/model';

// SHIFT-MAINTENANCE-2820: the hour and the team of a task in the form's body and in the texts.
//   npx playwright test -c playwright.unit.config.ts tests/unit-shift-maintenance-2820.spec.ts --workers=1
const task = (extra: Partial<Task> = {}): Task => ({
  id: 't1', kind: 'round', title: 'סיור', category: 'other', place: null, place_path: [], checklist_count: 0, entity_id: null, elevator_id: null, generator_id: null, vendor_id: null, doc_type: null,
  owner_user_id: null, interval: { unit: 'day', count: 1 }, anchor_date: '2026-12-29', due_date: '2026-12-29', lead_days: 0, state: 'due_soon', days_left: 0, active: true, auto_ticket: false,
  department_id: null, ticket_id: null, last_done_at: null, revision: 1, ...extra,
});
const detail = (extra: Partial<TaskDetail> = {}): TaskDetail => ({ ...task(), notes: '', checklist: [], ticket_error: null, open_run_id: null, can: { edit: true, complete: false, start_round: true, open_request: false }, ...extra }) as TaskDetail;
const GUARDS = { id: 'g', name: 'אבטחה' };

test('a new task without an hour and a team sends neither: a server before this version takes it', () => {
  const body = bodyOf({ ...newDraft('round'), title: 'סיור' });
  expect(body).not.toHaveProperty('due_time');
  expect(body).not.toHaveProperty('owner_team_id');
});

test('a new task sends the hour and the team; a certificate never', () => {
  expect(bodyOf({ ...newDraft('round'), title: 'סיור', due_time: '14:30', owner_team_id: 'g' })).toMatchObject({ due_time: '14:30', owner_team_id: 'g' });
  const paper = bodyOf({ ...newDraft('certificate'), title: 'אישור', due_time: '14:30', owner_team_id: 'g' });
  expect(paper).not.toHaveProperty('due_time');
  expect(paper).not.toHaveProperty('owner_team_id');
});

test('a change sends only what changed, and an emptied hour is sent as none', () => {
  const was = detail({ due_time: '14:30', owner_team_id: 'g', owner_team: GUARDS });
  const d = draftOf(was);
  expect([d.due_time, d.owner_team_id]).toEqual(['14:30', 'g']);
  const title = bodyOf({ ...d, title: 'אחר' }, was);
  expect(title).toMatchObject({ title: 'אחר' });
  expect(title).not.toHaveProperty('due_time');
  expect(title).not.toHaveProperty('owner_team_id');
  expect(bodyOf({ ...d, due_time: '' }, was)).toMatchObject({ due_time: null });
  expect(bodyOf({ ...d, owner_team_id: '', owner_user_id: 'u1' }, was)).toMatchObject({ owner_team_id: null, owner_user_id: 'u1' });
});

test('late on its own day says late and not a number of days', () => {
  expect(badgeText(task({ state: 'overdue', days_left: 0 }))).toBe('באיחור');
  expect(badgeText(task({ kind: 'preventive', state: 'overdue', days_left: -3 }))).toBe('עבר ב־3 ימים');
});

test('who is responsible: the shift, nobody, a team that is gone, or it is too early to say', () => {
  expect(teamText(task())).toBe('');
  expect(teamText(task({ owner_team: GUARDS, on_shift: ['שי כרמל', 'רותם לביא'] }))).toBe('אבטחה: שי כרמל, רותם לביא');
  expect(teamText(task({ owner_team: GUARDS, on_shift: [], unassigned: true }))).toBe('אבטחה: אין אף אחד במשמרת');
  expect(teamText(task({ owner_team: GUARDS, on_shift: [] }))).toBe('אבטחה, מי שבמשמרת');
  expect(teamText(task({ owner_team: { id: 'x', name: null }, on_shift: [], unassigned: true }))).toContain('צוות שכבר לא קיים');
  expect(teamText(task({ owner_team: { id: 'x', name: null, known: true }, on_shift: [] }))).toBe('צוות של מקום אחר, מי שבמשמרת');
});

test('a team of a building fits its building and the floors of it', () => {
  const places = [{ kind: 'building' as const, id: 'b1', name: 'א', parent_id: 's' }, { kind: 'floor' as const, id: 'f1', name: 'גג', parent_id: 'b1' }];
  const t: OwnerTeam = { ...GUARDS, building_id: 'b1' };
  expect(['', 'building:b1', 'building:b2', 'floor:f1', 'floor:f9'].map((p) => teamFits(t, p, places))).toEqual([false, true, false, true, false]);
  expect(teamFits({ ...t, building_id: null }, '', places)).toBe(true);
});
