/**
 * SHIFT-SCREENS-2820: the shift area (now, board, team, its settings and the alert of a whole shift) against the add-on backend.
 * The contract: docs/changes/SHIFT-AREA-2820.md. The generated families `shift-roster`, `shift-events` and `shift-alert` have the same fields;
 * the types here are narrower (the alert kinds are a closed list).
 */
import { apiBlob, del, get, path, post, put, query, upload } from './client';
import type { ShiftHandoverDetail } from './generated/wire-shift-handover';

type ShiftTabId = 'now' | 'board' | 'team';
export interface ShiftAccess {
  enabled: boolean; show: boolean; tabs: ShiftTabId[]; can_create_team: boolean; can_configure: boolean; teams: number; on_shift: boolean;
  open_alerts: number; waiting_swaps: number; whatsapp_waiting: boolean;
}
/** `unlinked`: came with a restored backup and has no account here. */
export interface Person { user_id: string; name: string; me: boolean; active: boolean; unlinked: boolean }
export interface SlotPerson extends Person { via: 'rotation' | 'change' | 'swap' | 'absence'; rest_hours: number | null; rest_short: boolean }
export interface SlotRef { team_id: string; day: string; part: string }
export interface Slot extends SlotRef {
  part_name: string; start: string; end: string; from: string; to: string; state: 'past' | 'now' | 'future';
  need: number; need_changed: boolean; have: number; missing: number; version: string; people: SlotPerson[];
}
export type AlertKind = 'break_in' | 'doors' | 'cameras' | 'smoke_gas' | 'leaks' | 'elevators' | 'generator' | 'temperature' | 'recorders' | 'devices';
interface TeamHead { id: string; name: string; kinds: AlertKind[]; manage: boolean }
export type EventState = 'open' | 'done';
export interface ShiftPlace { type: 'installation' | 'building' | 'floor'; id: string; name: string | null }
export interface ShiftEvent {
  id: string; title: string; place: ShiftPlace | null; at: string; team_id: string; day: string | null; part: string | null; handler: Person | null; state: EventState;
  from_earlier_shift: boolean; photo: boolean; ticket_id: string | null; revision: number; created_by: Person; created_at: string;
  closed_by: Person | null; closed_at: string | null; updated_by: Person | null; updated_at: string | null; can_edit: boolean; can_close: boolean;
}
interface MyShift { team_id: string; role: 'shift' | 'backup'; part_name: string; start: string; end: string; from: string; to: string; remaining_min: number; next_people: string[] }
/** What the last shift of a team left for the next one; who reads the team reads it, without the right to the summary. */
export interface TeamHandover { id: string; team_id: string; day: string; part: string; part_name: string; by: Person | null; at: string; notes: string; open_events: { id: string; title: string; state: EventState }[] }
/** `also`: with overlapping hours, the other parts that run at this moment. */
export interface TeamNow { team: TeamHead; slot: Slot | null; also: Slot[]; next: Slot | null; backup: Person | null; can_end?: boolean; can_record?: boolean;
  /** all of the last two shifts that were ended, newest first */
  handovers?: TeamHandover[] }
/** A round or a preventive task of the maintenance. `at` and `by_name` once it began or was done. `time`: the hour it is planned for, null = by the day.
 * `team`: whoever of it is on shift is responsible, `unassigned`: nobody is. `link` null: seen as a person of the team, with the checklist in `steps`, and not through the maintenance.
 * `by_shift`: the reader does it here, through /shift/tasks, because of being on that shift now. */
export interface PlannedTask {
  id: string; kind: 'round' | 'preventive'; title: string; place_name: string | null; due_day: string | null; points: number; state: 'planned' | 'started' | 'done';
  by_name: string | null; at: string | null; can_do: boolean; link: string | null; time: string | null; overdue: boolean; team: { id: string; name: string | null; known: boolean } | null; unassigned: boolean; steps: string[]; by_shift: boolean;
  /** Told to the manager of the team only: somebody of it may not see the maintenance, and so gets no reminder. */
  no_reminder?: boolean;
}
/** `can_end`: the reader may end a shift that runs now, with or without the right to the summary. */
export interface ShiftNow { zone: string; at: string; can_end?: boolean; teams: TeamNow[]; mine: MyShift | null; events: { open: number; can_record: boolean; items: ShiftEvent[] }; planned?: { available: boolean; can_add: boolean; more: number; items: PlannedTask[] } }

export interface PartHours { key: string; name: string; start: string; end: string; need: number }
export interface MissingSlot extends SlotRef { team_name: string; part_name: string; start: string; have: number; need: number }
export interface Swap extends SlotRef {
  id: string; team_name: string; part_name: string; start: string; from_user: Person; to_user: Person; asked_by: Person;
  note: string | null; state: 'waiting' | 'agreed' | 'declined' | 'cancelled' | 'expired'; can_answer: boolean; can_cancel: boolean; created_at: string; answered_at: string | null;
  /** for whoever is asked: little rest, or another shift at those hours */
  warnings?: PlanWarning[] }
export interface BoardTeam { team: TeamHead; revision: number; parts: PartHours[]; backup: Person | null; slots: Slot[] }
export interface ShiftBoard { zone: string; from: string; days: number; at: string; teams: BoardTeam[]; missing: MissingSlot[]; swaps: Swap[] }

export type Reach = 'app_whatsapp' | 'app' | 'whatsapp' | 'none';
export interface Candidate { user_id: string; name: string; state: 'free' | 'no_rest' | 'busy' | 'absent'; rest_hours: number | null; backup: boolean;
  /** null: the reader does not manage the team, and is told a name, free or busy, and the hours of rest */
  reach: Reach | null }
export interface PlanWarning { code: 'missing' | 'rest' | 'overlap' | 'not_reached' | 'no_backup'; user_id: string | null; name: string | null; team_id: string | null; day: string | null; part: string | null; hours: number | null; count: number | null }
export interface SlotDetail { slot: Slot; manage: boolean; can_join: Candidate[]; warnings?: PlanWarning[];
  /** who is added or taken off is told (the site's setting) */
  tells?: boolean }

export interface Pattern<P> { from_day: string; days: number[]; rotate_days: 1 | 2 | 7; parts: PartHours[]; order: P[] }
export type PatternIn = Pattern<string | null>;
/** Before a team is saved: whom the alerts of its kinds stop waking, whom they start to wake, and who may not see them at all. */
export type ImpactPerson = Person & { kinds: AlertKind[] };
/** An alert, or one alert rule, that goes on waking everybody it wakes today. */
export interface MarkedAlert { key: string; name: string; kind: AlertKind; rule: boolean }
export interface AlertChoice extends MarkedAlert { severity: string | null; on: boolean }
export interface AlertImpact { marked: MarkedAlert[]; severities: 'alert' | 'critical'; total: number; stop: ImpactPerson[]; start: ImpactPerson[]; unseen: ImpactPerson[] }
export interface ShiftPlan { slots: Slot[]; counts: { user_id: string; name: string; shifts: number; reach: Reach }[]; total: number; full: number; min_rest_hours: number | null; warnings: PlanWarning[] }
interface PlanIn { team_id: string | null; pattern: PatternIn; days: number }
export interface ShiftTeam {
  id: string; name: string; place: ShiftPlace; kinds: AlertKind[]; manager: Person | null; backup: Person | null; take_minutes: number | null; take_minutes_effective: number;
  revision: number; manage: boolean; administer: boolean; pattern: Pattern<Person | null> | null; next_pattern: Pattern<Person | null> | null; members: Person[];
  /** false: nobody of the team is an active user here, so its alerts go to whoever receives them without a team */
  covers: boolean;
  /** after a save: how many people were told of a change in their shifts */
  told?: number;
}
export interface TeamIn { name: string; place: { type: string; id: string }; kinds: AlertKind[]; manager_user_id: string | null; backup_user_id: string | null; take_minutes: number | null }

export interface NextShift extends SlotRef { part_name: string; start: string; end: string; from: string; to: string; now: boolean }
export interface Absence { id: string; from_day: string; to_day: string; reason: AbsenceReason | null }
/** `app`, `whatsapp`, `reach`: null for a reader who is not told how alerts reach this person. */
export interface TeamPerson extends Person {
  teams: string[]; roles: ('member' | 'manager' | 'backup')[]; app: boolean | null; whatsapp: 'connected' | 'waiting' | 'none' | 'off' | null; whatsapp_masked: string | null; reach: Reach | null;
  shifts_14_days: number; next: NextShift | null; absence: Absence | null; manage: boolean; can_call: boolean;
}
export interface PersonDetail extends TeamPerson { next_shifts: NextShift[]; absences: Absence[] }
export interface ShiftPeople { total: number; whatsapp_connected: number | null; teams: { id: string; name: string }[]; people: TeamPerson[] }
export interface ShiftUser extends Person { reach: Reach }

export type AbsenceReason = 'vacation' | 'sick' | 'reserve' | 'other';
export interface SlotToFill extends SlotRef { team_name: string; part_name: string; start: string; version: string; suggested_user_id: string | null; options: Candidate[] }
/** A shift that runs now with the person on it; `alone`: no other active person is on it. */
export interface RunningShift { slot: SlotRef; to: string; alone: boolean }
/** `running`: a person who leaves a team today and is on a shift now; after a save, the shift that was kept. Empty for days off. */
export interface Changes { id: string | null; saved: boolean; slots: SlotToFill[]; warnings: PlanWarning[]; running?: RunningShift[]; tells?: boolean; told?: number }
export interface Replacement extends SlotRef { version: string; user_id: string | null }

interface EventIn { title: string; place: { type: string; id: string } | null; at: string; team_id?: string; handler_user_id: string | null; state: EventState; client_request_id?: string }
export interface ShiftEnd {
  zone: string; from: string; source: string; default_hours: number; previous_id: string | null; items: string[];
  events: { id: string; title: string; place_name: string | null; at: string; revision: number; ticket_id: string | null; from_earlier_shift: boolean; can_close?: boolean }[]; next_people: string[];
  /** the team whose shift ends (null: the handover of the whole site alone), and the teams there is a choice between */
  team?: { id: string; name: string } | null; teams?: { id: string; name: string }[];
  /** false: only the team's handover is written - notes and events, no items and no start */
  site?: boolean;
  /** the shift that ends; `over`: its hours have passed, and it is still to be handed over */
  slot?: { day: string; part: string; part_name: string; start: string; end: string; over: boolean } | null;
}

export type EndBy = 'on_shift' | 'manager';
export type WhoMay = Record<'on_shift' | 'manager' | 'backup' | 'members', boolean>;
export interface ShiftAreaSettings {
  enabled: boolean; events: { record: WhoMay; close: WhoMay }; rest: { warn: boolean; hours: number };
  /** the steps themselves are read and changed through `steps` / `saveSteps` */
  /** `tell_nobody`: the manager of a team is told when nobody is on shift at the hour of a task of the maintenance */
  tasks?: { tell_nobody: boolean };
  alerts: { severities: 'alert' | 'critical'; ring_everyone: string[] }; tell_changes: boolean; revision: number;
  /** who may end a shift: everybody on it, or its team's manager */
  end_by?: EndBy;
  ranges: { rest_hours: [number, number]; take_minutes?: [number, number] }; short_rest_next_14_days: number; alert_choices: AlertChoice[];
}

export type AlertTo = 'shift' | 'backup' | 'managers' | 'users';
/** A step as it would go out now: `after` and `at` with the steps that are skipped taken off; `off`: the steps after the first are switched off. */
export interface AlertStep { to: AlertTo; after: number; at: string; people: (Person & { reach: Reach })[]; skipped: boolean; off: boolean }
/** The three steps of an alert, and for each team who is called now. `covers` false: the team receives no alerts; `everyone`: nobody of the
 * first two steps can be reached, so it goes at once to whoever receives it without teams. */
export interface AlertSteps {
  zone: string; at: string; escalate: boolean; severities: 'alert' | 'critical'; steps: { after: number; to: AlertTo; users: Person[] }[]; revision: number;
  ranges: { second: [number, number]; third: [number, number] }; now: { team: { id: string; name: string }; covers: boolean; everyone: boolean; steps: AlertStep[] }[];
}
export interface AlertPerson { user_id: string; name: string; me: boolean; step: AlertTo; status: 'sent' | 'read' | 'taken' | 'not_reached'; at: string | null }
export interface ShiftAlert {
  notification_id: string; title: string; place_name: string | null; severity: string; kind: AlertKind; first_at: string; link: string | null; state: 'waiting' | 'taken' | 'done' | 'ended';
  teams: { id: string; name: string }[]; people: AlertPerson[]; taken_by: Person | null; taken_at: string | null;
  next_step: { step: AlertTo; at: string; names: string[] } | null; backup_told_at: string | null; done_by: Person | null; done_at: string | null;
  /** passed to `taken_by`, who has not opened it: after this time the steps begin again */
  open_by: string | null; can_take: boolean; can_pass: boolean; can_done: boolean; pass_to: Person[];
}
interface TakeAnswer { outcome: 'taken' | 'already_mine' | 'taken_by_other' | 'closed'; alert: ShiftAlert }

const slotPath = (s: SlotRef) => path`shift/teams/${s.team_id}/slots/${s.day}/${s.part}`;

/** What is live says soon that it has no answer; the last one stays drawn with its time. */
const LIVE = { timeoutMs: 10_000 };

export const shiftArea = {
  access: () => get<ShiftAccess>('shift/access'),
  now: () => get<ShiftNow>('shift/now', LIVE),
  board: (from: string | null, days = 7) => get<ShiftBoard>(`shift/board${query({ from, days })}`),
  people: (team_id: string | null) => get<ShiftPeople>(`shift/people${query({ team_id })}`),
  person: (id: string) => get<PersonDetail>(path`shift/people/${id}`),
  call: (id: string) => post<{ tel: string }>(path`shift/people/${id}/call`),
  whatsapp: (id: string, phone: string | null) => post<TeamPerson>(path`shift/people/${id}/whatsapp`, phone ? { phone } : {}),
  users: (q: string) => get<{ total: number; users: ShiftUser[] }>(`shift/users${query({ q })}`),
  /** `team`: a team may be made there. */
  places: () => get<{ places: (ShiftPlace & { team: boolean })[] }>('shift/places'),
  plan: (body: PlanIn) => post<ShiftPlan>('shift/plan', body),
  team: (id: string) => get<ShiftTeam>(path`shift/teams/${id}`),
  addTeam: (body: TeamIn & { pattern: PatternIn }) => post<ShiftTeam>('shift/teams', body),
  saveTeam: (id: string, body: Partial<TeamIn> & { revision: number }) => put<ShiftTeam>(path`shift/teams/${id}`, body),
  savePattern: (id: string, body: { revision: number; pattern: PatternIn }) => put<ShiftTeam>(path`shift/teams/${id}/pattern`, body),
  closeTeam: (id: string, revision: number) => del(path`shift/teams/${id}` + query({ revision })),
  addMembers: (id: string, body: { revision: number; user_ids: string[]; in_order: boolean }) => post<ShiftTeam>(path`shift/teams/${id}/members`, body),
  leave: (id: string, user: string, body: { revision: number; from_day: string; mode: 'share' | 'replace' | 'empty'; replace_with: string | null; replacements: Replacement[] | null; from_running?: boolean; dry_run: boolean }) =>
    post<Changes>(path`shift/teams/${id}/members/${user}/leave`, body),
  slot: (s: SlotRef) => get<SlotDetail>(slotPath(s)),
  saveSlot: (s: SlotRef, body: { version: string; people: string[]; need: number; apply: 'once' | 'onward' }) => put<SlotDetail>(slotPath(s), body),
  absence: (body: { user_id: string; from_day: string; to_day: string; reason: AbsenceReason; from_running?: boolean; dry_run: boolean; replacements: Replacement[] | null }) => post<Changes>('shift/absences', body),
  cancelAbsence: (id: string) => del(path`shift/absences/${id}`),
  /** `from_user_id` null: the caller's own slot. */
  askSwap: (body: SlotRef & { from_user_id: string | null; to_user_id: string; note: string }) => post<Swap>('shift/swaps', body),
  answerSwap: (id: string, agree: boolean) => post<Swap>(path`shift/swaps/${id}/answer`, { agree }),
  cancelSwap: (id: string) => del(path`shift/swaps/${id}`),
  events: (o: { state?: EventState; before?: string; limit?: number } = {}) => get<{ items: ShiftEvent[] }>(`shift/events${query({ state: o.state, before: o.before, limit: o.limit })}`),
  event: (id: string) => get<ShiftEvent>(path`shift/events/${id}`),
  addEvent: (body: EventIn) => post<ShiftEvent>('shift/events', body),
  saveEvent: (id: string, body: Partial<EventIn> & { revision: number; ticket_id?: string }) => put<ShiftEvent>(path`shift/events/${id}`, body),
  addPhoto: (id: string, file: File, revision: number) => {
    const form = new FormData();
    form.append('file', file);
    return upload<ShiftEvent>(`${path`shift/events/${id}/photo`}${query({ revision })}`, form);
  },
  /** An object address for an <img>; the caller revokes it. */
  photo: async (id: string) => URL.createObjectURL((await apiBlob(path`shift/events/${id}/photo`)).blob),
  end: (team_id: string | null = null) => get<ShiftEnd>(`shift/end${query({ team_id })}`),
  settings: () => get<ShiftAreaSettings>('shift/settings'),
  saveSettings: (body: { revision: number; enabled?: boolean; events?: Partial<ShiftAreaSettings['events']>; rest?: Partial<ShiftAreaSettings['rest']>; alerts?: Partial<ShiftAreaSettings['alerts']>; tasks?: Partial<ShiftAreaSettings['tasks']>; tell_changes?: boolean; end_by?: EndBy }) => put<ShiftAreaSettings>('shift/settings', body),
  impact: (body: { team_id: string | null; place: { type: string; id: string }; kinds: AlertKind[]; people: string[] }) => post<AlertImpact>('shift/alerts/impact', body),
  steps: () => get<AlertSteps>('shift/alerts/steps'),
  saveSteps: (body: { revision: number; escalate?: boolean; severities?: AlertSteps['severities']; steps?: { after: number; to: AlertTo; users: string[] }[] }) => put<AlertSteps>('shift/alerts/steps', body),
  alerts: () => get<{ items: ShiftAlert[] }>('shift/alerts?state=open', LIVE),
  take: (id: string) => post<TakeAnswer>(path`shift/alerts/${id}/take`),
  pass: (id: string, to_user_id: string) => post<ShiftAlert>(path`shift/alerts/${id}/pass`, { to_user_id }),
  done: (id: string) => post<ShiftAlert>(path`shift/alerts/${id}/done`),
};

/** SHIFT-MAINTENANCE-2820: a round of the team while a person of the shift does it. */
export interface ShiftTaskRun {
  id: string; task_id: string; title: string; status: 'open' | 'done' | 'cancelled'; started_by_name: string; started_at: string; revision: number;
  checklist: { key: string; label: string; kind: 'check' | 'number' | 'text'; required: boolean; min: number | null; max: number | null }[];
  answers: Record<string, { ok: boolean | null; value: number | string | null; note: string; at: string | null }>;
}
export const shiftTasks = {
  /** start the round, or go on with the one that is open */
  run: (task: string) => post<ShiftTaskRun>(`shift/tasks/${encodeURIComponent(task)}/run`, {}),
  /** `due`: the turn that is on the screen; the server answers `task_moved` when somebody marked it meanwhile. */
  done: (task: string, due: string | null) => post<{ ok: boolean }>(`shift/tasks/${encodeURIComponent(task)}/done`, due ? { due_day: due } : {}),
  answers: (run: string, revision: number, answers: Record<string, unknown>) => put<ShiftTaskRun>(`shift/runs/${encodeURIComponent(run)}/answers`, { answers, revision }),
  finish: (run: string, note?: string) => post<ShiftTaskRun>(`shift/runs/${encodeURIComponent(run)}/finish`, note ? { note } : {}),
};
/** The end of a shift: the body of the handover, and the events that are closed with it. */
export const endShift = (body: { team_id?: string; slot?: { day: string; part: string }; start?: string; notes: string; items: string[]; closed: string[]; previous_id: string | null; closed_events: { id: string; revision: number }[] }) => post<{ handover: ShiftHandoverDetail['handover'] | null; team_handover?: TeamHandover | null }>('shift/end', body);
