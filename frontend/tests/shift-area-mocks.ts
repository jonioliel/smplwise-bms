import type { Page, Route } from '@playwright/test';
import { installGeneratorMock } from './generator-mocks';
import type {
  AlertKind, AlertPerson, AlertStep, AlertSteps, BoardTeam, Candidate, PartHours, PatternIn, Person, PlannedTask, Reach, RunningShift, ShiftAlert, ShiftAreaSettings, ShiftBoard, ShiftEvent, ShiftNow, ShiftPlan, ShiftTeam, Slot, SlotPerson, SlotToFill, Swap, TeamHandover, TeamPerson,
} from '../src/api/shift-area';
import { resetNotifyMock } from '../src/api/notifications-mock';

// SHIFT-SCREENS-2820: the wire contract of the shift area (docs/changes/SHIFT-AREA-2820.md) with fake people, for the screens' tests. It
// keeps what was saved: a slot, a swap, an event, an alert and the settings change here as the contract says, with its 409 answers.
export const NOW = '2026-12-29T12:05:00Z';
const ZONE = 'Asia/Jerusalem';
/** SHIFT-MAINTENANCE-2820: a task as it was before it could have an hour or a team. */
export const NO_HOUR = { time: null, overdue: false, team: null, unassigned: false, steps: [] as string[], by_shift: false };
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const err = (route: Route, status: number, code: string) => json(route, { code, user_message: code, retryable: false, correlation_id: 'mock', details: {} }, status);

const NAMES: Record<string, string> = {
  'u-david': 'דוד אזולאי', 'u-shay': 'שי כרמל', 'u-rotem': 'רותם אדרי', 'u-omer': 'עומר שלו', 'u-noa': 'נועה פרידמן', 'u-yael': 'יעל ברגר', 'u-oren': 'אורן דקל', 'u-tamar': 'תמר גל', 'u-ido': 'עידו רז',
  'u-lior': 'ליאור חן', 'u-noam': 'נועם ברק', 'u-maya': 'מאיה לוין', 'u-dana': 'דנה פרץ', 'u-gil': 'גיל סער', 'u-ron': 'רון אשל', 'u-adi': 'עדי מור',
};
const LONG: Record<string, string> = { 'u-david': 'אלכסנדרה וישנייבסקה־קובלצ׳יק מונטגומרי', 'u-shay': 'Bartholomew Fitzgerald-Montgomery III', 'u-rotem': 'גו' };
const REACH: Record<string, Reach> = { 'u-tamar': 'app', 'u-ido': 'none', 'u-noa': 'app' };
const PARTS: PartHours[] = [{ key: 'morning', name: 'בוקר', start: '07:00', end: '15:00', need: 3 }, { key: 'evening', name: 'ערב', start: '15:00', end: '23:00', need: 2 }, { key: 'night', name: 'לילה', start: '23:00', end: '07:00', need: 1 }];
const DAY: PartHours[] = [{ key: 'day', name: 'יממה', start: '08:00', end: '08:00', need: 1 }];
interface Team { id: string; name: string; kinds: AlertKind[]; parts: PartHours[]; order: (string | null)[]; every: number; backup: string | null; manager: string; revision: number; take?: number | null }
const TEAMS: Team[] = [
  { id: 't-security', name: 'אבטחה', kinds: ['break_in', 'doors', 'cameras', 'smoke_gas'], parts: PARTS, order: ['u-david', 'u-shay', 'u-rotem', 'u-omer', 'u-noa', 'u-yael', 'u-oren', 'u-tamar', 'u-ido'], every: 2, backup: 'u-lior', manager: 'u-lior', revision: 4 },
  { id: 't-care', name: 'אחזקה', kinds: ['leaks', 'elevators', 'generator'], parts: DAY, order: ['u-noam', 'u-gil', 'u-ron'], every: 1, backup: null, manager: 'u-lior', revision: 1 },
  { id: 't-systems', name: 'מערכות', kinds: ['recorders', 'devices'], parts: DAY, order: ['u-maya', 'u-adi'], every: 7, backup: 'u-lior', manager: 'u-lior', revision: 2 },
];

export interface AreaOpts {
  /** who looks: a manager of the teams, a worker of the security team, or the owner of the settings (default) */
  /** `operator`: a role with `shift.view`, on no team; `reader`: an operator who also has the summary of a shift */
  as?: 'admin' | 'manager' | 'worker' | 'operator' | 'reader';
  teams?: number; en?: boolean; dark?: boolean; names?: 'long'; events?: 'none'; alert?: 'waiting' | 'taken' | 'backup' | 'passed' | 'mine';
  /** a worker who confirmed the number and is not among the people chosen to receive alerts in WhatsApp */
  notChosen?: string;
  /** two more alerts wait behind the first */
  moreAlerts?: boolean;
  /** the moment of the page, instead of NOW */
  at?: string;
  /** the steps of an alert: nobody of the shift and the backup can be reached; or twelve people on the shift */
  steps?: 'nobody' | 'many' | 'none';
  /** every slot is more than a year ahead (a wrong year); the worker has as many open requests to swap as the setting lets */
  far?: boolean; swapLimit?: boolean;
  /** the setting that tells people of a change is off */
  quiet?: boolean;
  /** the shift ended a while ago and is still to be handed over */
  grace?: boolean;
  /** somebody else saves first: the next save of a slot, a team or the settings answers 409 */
  race?: boolean;
  /** the worst case: twelve teams, a shift of thirty */
  worst?: boolean;
  /** a restored backup: the backup of the security team has no account here, and its members neither */
  unlinked?: boolean;
  /** two parts of the security team run at this moment */
  overlap?: boolean;
  /** sixty more users: the server gives fifty and says how many there are */
  many?: boolean;
  /** the reader is on the shift of two teams, and may end either */
  twoTeams?: boolean;
  /** reads that fail from the first one on */
  fail?: readonly ('now' | 'alerts')[];
  /** the steps of an alert may not be read, or every save of them fails; the reader sees no team; the summary of a shift is off */
  stepsShut?: boolean;
  stepsLost?: boolean;
  blind?: boolean;
  /** the board is not among the reader's pages */
  noBoard?: boolean;
  /** the answer to the first new event is lost on its way, after the server wrote it */
  lostAnswer?: boolean;
  noSummary?: boolean;
  /** the last handover of the site waits for this reader to acknowledge it */
  due?: boolean;
  /** a handover too long for one page */
  longNotes?: boolean;
  /** the person may not be called by the reader */
  noCall?: boolean;
  /** one alert already goes on waking everybody */
  marked?: boolean;
  /** the maintenance module is on: what it planned for the shift */
  planned?: boolean | PlannedTask[];
  /** the shift ended for the reader after this many saved answers */
  endsAfter?: number;
  /** alerts that the server knows and the page of the notifications has no controls for */
  sources?: readonly { key: string; label: string; category: string; severity: string; kind: string }[];
  noAlerts?: boolean; old?: boolean; tickets?: boolean; full?: boolean;
}
/** `over`: the time to end the shift has gone by. `more`: alerts that came after the first; `teams`: what the server holds, for a save by somebody else. */
export interface AreaMock { over: boolean; more: ShiftAlert[]; teams: Team[]; fail: Set<string>; calls: { method: string; path: string; body: Record<string, unknown> }[]; slots: Map<string, { people: string[]; need: number; rev: number }>; events: ShiftEvent[]; alert: ShiftAlert | null; swaps: Swap[]; settings: ShiftAreaSettings }

const add = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const gap = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);
/** Winter time in the zone of the tests: two hours ahead. */
const utc = (day: string, time: string) => new Date(Date.parse(`${day}T${time}:00Z`) - 2 * 3600_000).toISOString().replace('.000Z', 'Z');

export async function installShiftArea(page: Page, o: AreaOpts = {}): Promise<AreaMock> {
  const as = o.as ?? 'admin';
  const at = o.at ?? NOW;
  const me = as === 'worker' ? 'u-shay' : as === 'manager' ? 'u-lior' : 'u-owner';
  const looks = as === 'operator' || as === 'reader';
  const manage = as !== 'worker' && !looks;
  const name = (id: string) => (o.names === 'long' ? LONG[id] : undefined) ?? NAMES[id] ?? (id === 'u-owner' ? 'מנהל המערכת' : id);
  const person = (id: string): Person => ({ user_id: id, name: name(id), me: id === me, active: !(o.unlinked && id === 'u-lior'), unlinked: !!o.unlinked && id === 'u-lior' });
  const teams: Team[] = o.worst
    ? Array.from({ length: 12 }, (_x, i) => ({ ...(TEAMS[i % 3] as Team), id: `t${i}`, name: `${TEAMS[i % 3]?.name} ${i + 1}`, parts: i === 0 ? PARTS.map((p) => ({ ...p, need: 30 })) : (TEAMS[i % 3] as Team).parts, order: i === 0 ? Array.from({ length: 60 }, (_y, k) => `עובד ${k + 1}`) : (TEAMS[i % 3] as Team).order }))
    : TEAMS.slice(0, o.teams ?? 3).map((t) => ({ ...t }));
  const today = '2026-12-29';
  const event = (id: string, over: Partial<ShiftEvent>): ShiftEvent => ({ id, title: 'דלת חניון נתקעה', place: { type: 'floor', id: 'f-1', name: 'חניון, מפלס 1' }, at: '2026-12-29T08:20:00Z', team_id: 't-security', day: today, part: 'morning', handler: person('u-noam'), state: 'open',
    from_earlier_shift: false, photo: false, ticket_id: null, revision: 1, created_by: person('u-shay'), created_at: NOW, closed_by: null, closed_at: null, updated_by: null, updated_at: null, can_edit: true, can_close: true, ...over });
  const alertPerson = (id: string, over: Partial<AlertPerson> = {}): AlertPerson => ({ user_id: id, name: name(id), me: id === me, step: 'shift', status: 'sent', at: '2026-12-29T12:02:00Z', ...over });
  const held = o.alert === 'taken' || o.alert === 'passed' || o.alert === 'mine';
  const st: AreaMock = {
    over: false, more: [], teams, fail: new Set(o.fail ?? []), calls: [], slots: new Map(), swaps: teams.length && !o.worst ? [
      { id: 'sw1', team_id: 't-security', team_name: 'אבטחה', day: '2027-01-01', part: 'evening', part_name: 'ערב', start: '15:00', from_user: person('u-omer'), to_user: person('u-shay'), asked_by: person('u-omer'), note: 'יש לי אירוע משפחתי', state: 'waiting', can_answer: as === 'worker', warnings: as === 'worker' ? [{ code: 'rest', user_id: 'u-shay', name: null, team_id: 't-security', day: '2027-01-01', part: 'evening', hours: 8, count: null }] : [], can_cancel: manage, created_at: NOW, answered_at: null },
      { id: 'sw2', team_id: 't-security', team_name: 'אבטחה', day: '2026-12-30', part: 'night', part_name: 'לילה', start: '23:00', from_user: person('u-yael'), to_user: person('u-oren'), asked_by: person('u-lior'), note: null, state: 'agreed', can_answer: false, can_cancel: false, created_at: NOW, answered_at: NOW },
    ] : [],
    events: o.events === 'none' ? [] : [event('e1', { title: 'נזילה מהתקרה ליד המעלית', at: '2026-12-29T11:40:00Z', photo: true }), event('e2', { title: 'אורח בלי אישור כניסה', place: { type: 'floor', id: 'f-2', name: 'לובי ראשי' }, state: 'done', handler: person('u-shay'), closed_by: person('u-shay'), closed_at: NOW, updated_by: person('u-lior'), updated_at: NOW, can_edit: manage }),
      event('e3', { title: 'תאורת הכניסה כבויה', place: { type: 'building', id: 'b-1', name: 'בניין צפוני' }, at: '2026-12-28T22:10:00Z', day: '2026-12-28', part: 'night', from_earlier_shift: true, handler: null }), event('e4', { title: 'רעש חריג בחדר המשאבות', at: '2026-12-29T06:15:00Z' })],
    alert: o.alert ? { notification_id: 'n1', title: 'דלת חירום נפתחה', place_name: 'חניון, מפלס 1', severity: 'critical', kind: 'doors', first_at: '2026-12-29T12:02:00Z', link: null, state: held ? 'taken' : 'waiting', teams: [{ id: 't-security', name: 'אבטחה' }],
      people: [alertPerson('u-shay'), alertPerson('u-david', { status: 'read', at: '2026-12-29T12:03:00Z' }), alertPerson('u-ido', { status: 'not_reached', at: null }), ...(o.alert === 'backup' ? [alertPerson('u-lior', { step: 'backup' as const, at: '2026-12-29T12:07:00Z' })] : [])],
      taken_by: o.alert === 'passed' || o.alert === 'mine' ? person('u-shay') : held ? person('u-david') : null, taken_at: held ? '2026-12-29T12:04:00Z' : null, next_step: o.alert === 'waiting' ? { step: 'backup', at: '2026-12-29T12:07:00Z', names: [name('u-lior')] } : null,
      backup_told_at: o.alert === 'backup' ? '2026-12-29T12:07:00Z' : null, done_by: null, done_at: null, can_take: o.alert !== 'taken' && o.alert !== 'mine' && as !== 'admin', open_by: o.alert === 'passed' ? '2026-12-29T12:09:00Z' : null, can_pass: held && (manage || o.alert === 'mine'), can_done: held && (manage || o.alert === 'mine'), pass_to: [person('u-shay'), person('u-lior')] } : null,
    settings: { enabled: true, tasks: { tell_nobody: true, remind_workers: true }, swaps: { max_open: 10 }, events: { record: { on_shift: true, manager: true, backup: false, members: false }, close: { on_shift: true, manager: true, backup: false, members: false } }, rest: { warn: true, hours: 11 }, alerts: { severities: 'critical', ring_everyone: o.marked ? ['door.emergency.started'] : [] }, tell_changes: true,
      end_by: 'on_shift', revision: 1, ranges: { rest_hours: [1, 24], swaps_open: [1, 100] }, short_rest_next_14_days: 2,
      alert_choices: [{ key: 'door.emergency.started', name: 'פתיחת חירום', kind: 'doors', severity: 'critical', rule: false, on: !!o.marked }, { key: 'rule:r1', name: 'תנועה בלילה בחניון', kind: 'cameras', severity: null, rule: true, on: false },
        { key: 'opening.left_open', name: 'דלת / חלון נשארו פתוחים', kind: 'doors', severity: 'alert', rule: false, on: false }] }, // one that the page of the notifications has a row for
  };
  for (const s of o.sources ?? []) {
    if (!st.settings.alert_choices.some((c) => c.key === s.key)) st.settings.alert_choices.push({ key: s.key, name: s.label, kind: s.kind as AlertKind, severity: s.severity as 'critical', rule: false, on: false });
  }
  let race = !!o.race;
  let losing = !!o.lostAnswer;
  const written = new Map<string, ShiftEvent>();
  const known = (s: unknown) => s === undefined || s === 'open' || s === 'done'; // what the server takes
  const lost = () => { const was = race; race = false; return was; };

  /** A plain rotation, enough to draw: every `every` days the parts move one place along the order. */
  const rota = (order: readonly (string | null)[], parts: readonly PartHours[], every: number, day: string, key: string): string[] => {
    const turn = Math.floor(gap('2026-12-27', day) / every);
    let at = 0;
    for (const p of parts) {
      if (p.key === key) return Array.from({ length: Math.min(p.need, Math.max(0, order.length - at)) }, (_x, i) => order[(((at + i - turn) % order.length) + order.length) % order.length]).filter((x): x is string => !!x);
      at += p.need;
    }
    return [];
  };
  const slotOf = (t: Team, day: string, p: PartHours, order = t.order, parts = t.parts, every = t.every): Slot => {
    const own = st.slots.get(`${t.id} ${day} ${p.key}`);
    const hole = t.id === 't-security' && !o.full && !own && ((day === '2026-12-31' && p.key === 'morning') || (day === '2027-01-01' && p.key === 'night'));
    const ids = own?.people ?? rota(order, parts, every, day, p.key).slice(hole ? 1 : 0);
    const need = own?.need ?? p.need;
    const [from, to] = [utc(day, p.start), utc(p.end > p.start ? day : add(day, 1), p.end)];
    const people = ids.map((id, i): SlotPerson => ({ ...person(id), via: own ? 'change' : 'rotation', rest_hours: 16, rest_short: i === 1 && day === '2026-12-30' }));
    return { team_id: t.id, day, part: p.key, part_name: p.name || p.key, start: p.start, end: p.end, from, to, state: to <= at ? 'past' : from <= at ? 'now' : 'future', need, need_changed: false, have: people.length, missing: Math.max(0, need - people.length), version: `v${own?.rev ?? 0}`, people };
  };
  const head = (t: Team) => ({ id: t.id, name: t.name, kinds: t.kinds, manage });
  const board = (from: string): ShiftBoard => {
    const list = teams.map((t): BoardTeam => ({ team: head(t), revision: t.revision, parts: t.parts, backup: t.backup ? person(t.backup) : null, slots: Array.from({ length: 7 }, (_x, i) => t.parts.map((p) => slotOf(t, add(from, i), p))).flat() }));
    return { zone: ZONE, from, days: 7, at, teams: list, swaps: st.swaps.filter((x) => (x.day >= from && x.day < add(from, 7)) || x.can_answer),
      missing: list.flatMap((t) => t.slots.filter((s) => s.missing && s.state !== 'past').map((s) => ({ team_id: t.team.id, team_name: t.team.name, day: s.day, part: s.part, part_name: s.part_name, start: s.start, have: s.have, need: s.need }))) };
  };
  /** The handovers of the last two shifts, newest first: two people ended the night, one ended the evening. */
  const handed = (t: Team): TeamHandover[] => (t.id === 't-security' ? [
    { id: 'th3', team_id: t.id, day: add(today, -1), part: 'night', part_name: 'לילה', by: person('u-tamar'), at: '2026-12-29T05:02:00Z', notes: '', open_events: [] },
    { id: 'th1', team_id: t.id, day: add(today, -1), part: 'night', part_name: 'לילה', by: person('u-rotem'), at: '2026-12-29T05:00:00Z', notes: `לילה שקט. השער הצפוני נסגר ביד.${o.longNotes ? `\n${'הקבלן חוזר בבוקר לבדוק את מנוע השער, ועד אז פותחים וסוגרים ביד. '.repeat(14)}\nהמפתח אצל הקבלה.` : ''}`, open_events: [{ id: 'e3', title: 'תאורת הכניסה כבויה', state: 'open' }] },
    { id: 'th0', team_id: t.id, day: add(today, -1), part: 'evening', part_name: 'ערב', by: null, at: '2026-12-28T21:00:00Z', notes: 'המעלית המזרחית נבדקה ועובדת.', open_events: [{ id: 'e9', title: 'דלת המחסן נשארה פתוחה', state: 'done' }] },
  ] : []);
  const now = (): ShiftNow => {
    const list = teams.map((t) => {
      const all = [add(today, -1), today, add(today, 1)].flatMap((d) => t.parts.map((p) => slotOf(t, d, p)));
      return { can_end: !looks && (as !== 'worker' || t.id === 't-security'), can_record: !looks && (as !== 'worker' || t.id === 't-security'), handovers: handed(t), team: head(t), slot: all.find((s) => s.state === 'now') ?? null, also: o.overlap && t.id === 't-security' ? [{ ...slotOf(t, today, t.parts[1] ?? PARTS[1] as PartHours), state: 'now' as const }] : [], next: all.filter((s) => s.state === 'future').sort((a, b) => a.from.localeCompare(b.from))[0] ?? null, backup: t.backup ? person(t.backup) : null };
    });
    const mine = list.find((t) => t.slot?.people.some((p) => p.me));
    return { zone: ZONE, at, can_end: !st.over && as !== 'operator', teams: list, events: { open: st.events.filter((e) => e.state === 'open').length, can_record: !looks, items: st.events },
      planned: o.planned ? { available: true, can_add: manage, more: 0, items: [
        { id: 'm1', kind: 'round', title: 'סיור בוקר', place_name: null, due_day: null, points: 4, state: 'done', by_name: name('u-shay'), at: '2026-12-29T06:35:00Z', can_do: false, link: '#/tickets/maintenance?task=m1', ...NO_HOUR },
        { id: 'm2', kind: 'round', title: 'סיור חניון', place_name: 'חניון', due_day: today, points: 6, state: 'planned', by_name: null, at: null, can_do: true, link: '#/tickets/maintenance?task=m2', ...NO_HOUR },
      ], ...(typeof o.planned === 'object' ? { items: o.planned } : {}) } : { available: false, can_add: false, more: 0, items: [] },
      mine: mine?.slot ? { team_id: mine.team.id, role: 'shift', part_name: mine.slot.part_name, start: mine.slot.start, end: mine.slot.end, from: mine.slot.from, to: mine.slot.to, remaining_min: 55, next_people: (mine.next?.people ?? []).map((p) => p.name) } : null };
  };
  const candidates = (skip: readonly string[]): Candidate[] => [['u-lior', 'free', null], ['u-yael', 'free', 24], ['u-oren', 'free', 16], ['u-noa', 'no_rest', 8], ['u-tamar', 'busy', 0], ['u-rotem', 'absent', null], ['u-omer', 'free', 13.5], ['u-ido', 'free', 12]]
    .filter(([id]) => !skip.includes(id as string)).map(([id, state, rest]) => ({ user_id: id as string, name: name(id as string), state: state as Candidate['state'], rest_hours: rest as number | null, backup: id === 'u-lior', reach: REACH[id as string] ?? 'app_whatsapp' }));
  /** What the server gives a worker about the others: a name, free or busy, the hours of rest - and only for a shift of their own. */
  const forWorker = (s: Slot, list: Candidate[]): Candidate[] => (s.people.some((p) => p.me) && s.state !== 'past' ? list.map((c) => ({ ...c, state: c.state === 'absent' ? 'busy' : c.state, rest_hours: c.state === 'absent' || c.state === 'busy' ? null : c.rest_hours, backup: false, reach: null })) : []);
  /** How alerts reach a person: told to who manages one of their teams, and to themselves. */
  const people = (): TeamPerson[] => everybody().map((p) => (manage || p.me ? p : { ...p, app: null, whatsapp: null, whatsapp_masked: null, reach: null }));
  const everybody = (): TeamPerson[] => [...new Set(teams.flatMap((t) => [...t.order, t.backup]))].filter((x): x is string => !!x).map((id): TeamPerson => {
    const left = id === o.notChosen;
    const reach = left ? 'app' : REACH[id] ?? 'app_whatsapp';
    const slot = teams.flatMap((t) => [today, add(today, 1), add(today, 2)].flatMap((d) => t.parts.map((p) => slotOf(t, d, p)))).find((s) => s.state !== 'past' && s.people.some((p) => p.user_id === id));
    return { ...person(id), teams: teams.filter((t) => t.order.includes(id) || t.manager === id).map((t) => t.id), roles: id === 'u-lior' ? ['manager', 'backup'] : ['member'], app: reach !== 'none', whatsapp: left ? 'not_chosen' : reach === 'app_whatsapp' ? 'connected' : id === 'u-tamar' ? 'waiting' : 'none', whatsapp_masked: manage && reach === 'app_whatsapp' ? '····54' : null,
      reach, shifts_14_days: 8, next: slot ? { team_id: slot.team_id, day: slot.day, part: slot.part, part_name: slot.part_name, start: slot.start, end: slot.end, from: slot.from, to: slot.to, now: slot.state === 'now' } : null,
      absence: id === 'u-rotem' ? { id: 'a1', from_day: '2026-12-31', to_day: '2027-01-01', reason: manage ? 'vacation' : null } : null, manage, can_call: true };
  });
  const teamDoc = (t: Team): ShiftTeam => ({ id: t.id, name: t.name, place: { type: 'installation', id: '*', name: null }, kinds: t.kinds, manager: person(t.manager), backup: t.backup ? person(t.backup) : null, take_minutes: t.take ?? null, take_minutes_effective: t.take ?? 5, revision: t.revision, manage, administer: as === 'admin',
    pattern: { from_day: '2026-12-27', days: [0, 1, 2, 3, 4, 5, 6], rotate_days: t.every as 1 | 2 | 7, parts: t.parts, order: t.order.map((x) => (x ? person(x) : null)) }, next_pattern: null, members: t.order.filter((x): x is string => !!x).map(person), covers: !o.unlinked });
  const runs = (t: Team, id: string): RunningShift[] => [add(today, -1), today].flatMap((d) => t.parts.map((p) => slotOf(t, d, p))).filter((s) => s.state === 'now' && s.people.some((p) => p.user_id === id))
    .map((s) => ({ slot: { team_id: t.id, day: s.day, part: s.part }, to: s.to, alone: !s.people.some((p) => p.user_id !== id && p.active) }));
  const fill = (skip: string): SlotToFill[] => [['2026-12-31', 'morning', 'בוקר'], ['2027-01-01', 'evening', 'ערב']].map(([day, part, part_name]) => ({ team_id: 't-security', team_name: 'אבטחה', day: day as string, part: part as string, part_name: part_name as string, start: '07:00', version: 'v0', suggested_user_id: 'u-yael', options: candidates([skip]) }));

  await page.clock.setFixedTime(new Date(at));
  await page.emulateMedia({ colorScheme: o.dark ? 'dark' : 'light', reducedMotion: 'reduce' });
  await page.addInitScript((en) => { if (en) localStorage.setItem('sw.ui.lang', 'en'); }, !!o.en);
  const perms = as === 'worker' ? ['video.live'] : looks ? ['video.live', 'shift.view', ...(as === 'reader' ? ['reports.shift'] : [])] : ['reports.shift', 'shift.view', 'shift.manage', 'video.live', 'events.read', 'devices.read', ...(as === 'admin' ? ['system.configure', 'rbac.assign', 'rules.manage', 'notify.manage'] : [])];
  await installGeneratorMock(page, { perms, count: 1, modules: { tickets: !!o.tickets, shift: !o.noSummary } as unknown as { tickets: boolean } });
  // the page of the notifications: its rows as the static demo has them
  const demo = resetNotifyMock();
  const policies = async () => {
    const own = await demo.policies();
    return [...own, ...(o.sources ?? []).filter((s) => !own.some((p) => p.source === s.key)).map((s) => ({ ...own[0], source: s.key, label: s.label, category: s.category, severity: s.severity }))];
  };
  await page.route('**/api/v1/notify/**', async (r) => {
    const p = new URL(r.request().url()).pathname.replace(/^.*\/notify\//, '');
    return p === 'settings' ? json(r, await demo.settings()) : p === 'policies' ? json(r, { policies: await policies() }) : err(r, 404, 'not_found');
  });
  await page.route('**/api/v1/me/prefs', (r) => json(r, { prefs: { 'nav.order': [], ...(o.en ? { 'ui.lang': 'en' } : {}) }, stored: [], updated_at: null }));
  await page.route('**/api/v1/shift-handovers/**', async (route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/shift-handovers\//, '');
    const latest = { id: 'h2', created_at: '2026-12-29T05:00:00Z', window: { from: '2026-12-28T21:00:00Z', to: '2026-12-29T05:00:00Z', minutes: 480 }, author: { name: name('u-rotem'), me: false }, notes: 'לילה שקט. תאורת הכניסה בשער הצפוני כבויה.', items: ['תאורת הכניסה כבויה'], closed: [], previous_id: 'h1',
      reads: [{ name: name('u-shay'), me: false, at: '2026-12-29T05:04:00Z' }], state: o.due ? 'waiting' : 'read', read_by_me: !o.due, can_read: !!o.due, summary_available: true };
    if (p === 'pending') return json(route, { enabled: true, pending: false, latest_id: 'h2' });
    if (p === 'current') return json(route, { zone: ZONE, access: 'site', previous: null, latest, pending: !!o.due, draft: { from: '2026-12-29T05:00:00Z', source: 'last_handover', default_hours: 12, items: ['תאורת הכניסה כבויה'], previous_id: 'h2' } });
    if (p === 'settings') return json(route, { values: { enabled: true, default_hours: 12, keep_days: 90 }, ranges: { hours: [8, 12, 24], keep_days: { min: 7, max: 365 } } });
    if (p === 'delivery') return json(route, { config: { enabled: false, when: 'handover', at: '07:00', unattended: false, email_users: [], whatsapp_users: [] }, problems: ['no_recipients'], email_ready: true, recipients: [], ineligible: 0, zone: ZONE, next_send: null, shift_hours: 12, last: null, last_test: null, me: { email: null, whatsapp: 'no_address' } });
    return err(route, 404, 'not_found');
  });
  const section = (key: string, title: string, counts: Record<string, number>, attention: number) => ({ key, title, lines: [], attention, truncated: false, counts });
  await page.route('**/api/v1/reports/shift**', (r) => json(r, { v: 1, lang: 'he', quiet: false, truncated: false, text: 'סיכום', window: { from: '2026-12-29T05:00:00Z', to: NOW, minutes: 425, ends_now: true, zone: ZONE, start_label: '29.12 07:00', end_label: '29.12 14:05', duration_text: '7 שעות' },
    sections: [section('alarms', 'אזעקות', { raised: 3, active: 1, safety: 0, safety_active: 0 }, 3), section('doors', 'דלתות', { emergency: 0, relock_unconfirmed: 0, window_not_started: 0, left_open: 2, rings: 4 }, 2), section('devices', 'התקנים', { dropped: 1, unavailable_now: 1 }, 1), section('elevators', 'מעליות', { affected: 0, down_minutes: 0, fire_service: 0, down_now: 0 }, 0)] }));

  const answers: Record<string, unknown> = {};
  const stepsRow = { escalate: true, severities: 'critical' as 'critical' | 'alert', revision: 1, steps: [{ after: 0, to: 'shift', users: [] }, { after: 5, to: 'backup', users: [] }, { after: 10, to: 'managers', users: [] }] as { after: number; to: AlertStep['to']; users: string[] }[] };
  /** Who would be called for an alert of this moment: a step nobody can be reached in brings the next one forward. */
  const stepsNow = (): AlertSteps => ({ zone: ZONE, at, ...stepsRow, steps: stepsRow.steps.map((s) => ({ ...s, users: s.users.map(person) })), ranges: { second: [1, 60], third: [2, 120] },
    now: o.steps === 'none' ? [] : teams.map((t) => {
      const who = (to: AlertStep['to'], users: string[]) => (to === 'managers' ? ['u-owner', 'u-dana'] : to === 'users' ? users : o.steps === 'nobody' && t.id === 't-security' ? [] : to === 'backup' ? (t.backup ? [t.backup] : [])
        : o.steps === 'many' ? Object.keys(NAMES).slice(0, 12) : t.parts.flatMap((x) => slotOf(t, today, x)).filter((s) => s.state === 'now').flatMap((s) => s.people.map((x) => x.user_id)));
      let back = 0;
      const steps = stepsRow.steps.map((s, i) => {
        const people = who(s.to, s.users).map((id) => ({ ...person(id), reach: REACH[id] ?? ('app_whatsapp' as const) }));
        const after = Math.max(0, s.after - back);
        const skipped = !people.length;
        if (skipped) back = (stepsRow.steps[i + 1]?.after ?? 0) - after;
        return { to: s.to, after, at: new Date(Date.parse(at) + after * 60_000).toISOString(), people, skipped, off: i > 0 && !stepsRow.escalate };
      });
      return { team: { id: t.id, name: t.name }, covers: true, everyone: !!steps[0]?.skipped && !!steps[1]?.skipped, steps };
    }) });
  await page.route('**/api/v1/shift/**', async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    const p = u.pathname.replace(/^.*\/api\/v1\/shift\//, '');
    const method = req.method();
    const body = (method === 'GET' || method === 'DELETE' ? {} : (() => { try { return (req.postDataJSON() ?? {}) as Record<string, unknown>; } catch { return {}; } })()) as Record<string, unknown>;
    if (method !== 'GET') st.calls.push({ method, path: p, body });
    if (o.old) return err(route, 404, 'not_found');
    // the server's rule: `shift.view` shows the area from the first team the reader may see; without one the summary alone stays, by its switch and its permission
    const read = o.blind ? 0 : teams.length;
    const area = perms.includes('shift.manage') || read > 0;
    const tabs = area ? ['now', ...(o.noBoard ? [] : ['board']), 'team'] : !o.noSummary && perms.includes('reports.shift') ? ['now'] : [];
    if (p === 'access') return json(route, { enabled: true, show: tabs.length > 0, tabs, can_create_team: as === 'admin', can_configure: as === 'admin', teams: read, on_shift: as === 'worker', open_alerts: st.alert && st.alert.state !== 'done' ? 1 : 0, waiting_swaps: st.swaps.filter((s) => s.can_answer && s.state === 'waiting').length, whatsapp_waiting: false });
    if (method === 'GET' && st.fail.has(p)) return err(route, 500, 'internal_error');
    if (p === 'now') return json(route, now());
    if (p === 'board') return json(route, board(u.searchParams.get('from') || '2026-12-27'));
    if (p === 'places') return json(route, { places: [{ type: 'installation', id: '*', name: null, team: true }, { type: 'building', id: 'b-1', name: 'בניין צפוני', team: true }, { type: 'floor', id: 'f-1', name: 'חניון, מפלס 1', team: false }, { type: 'floor', id: 'f-2', name: 'לובי ראשי', team: false }] });
    if (p === 'users') {
      const q = u.searchParams.get('q') ?? '';
      const all = [...Object.keys(NAMES), ...(o.many ? Array.from({ length: 60 }, (_x, i) => `תמיר ${String(i + 1).padStart(2, '0')}`) : [])].filter((id) => name(id).includes(q)).map((id) => ({ ...person(id), reach: REACH[id] ?? 'app_whatsapp' }));
      return json(route, { total: all.length, users: all.slice(0, 50) }); // the server gives a page
    }
    if (p === 'plan') {
      const pat = body.pattern as PatternIn;
      const fake: Team = { id: 'new', name: '', kinds: [], parts: pat.parts, order: pat.order, every: pat.rotate_days, backup: null, manager: '', revision: 0 };
      const slots = Array.from({ length: 14 }, (_x, i) => add(pat.from_day, i)).filter((d) => pat.days.includes(new Date(`${d}T12:00:00Z`).getUTCDay())).flatMap((d) => pat.parts.map((x) => slotOf(fake, d, x)));
      const plan: ShiftPlan = { slots, total: slots.length, full: slots.filter((s) => !s.missing).length, min_rest_hours: 16, warnings: [], counts: pat.order.filter((x): x is string => !!x).map((id) => ({ user_id: id, name: name(id), reach: 'app_whatsapp', shifts: slots.filter((s) => s.people.some((x) => x.user_id === id)).length })) };
      return json(route, plan);
    }
    if (p === 'people') {
      const id = u.searchParams.get('team_id');
      const list = people().filter((x) => !id || x.teams.includes(id));
      return json(route, { total: list.length, whatsapp_connected: list.some((x) => x.reach === null) ? null : list.filter((x) => x.whatsapp === 'connected').length, teams: teams.map((t) => ({ id: t.id, name: t.name })), people: list });
    }
    const work = /^(tasks|runs)\/([^/]+)\/(run|done|answers|finish)$/.exec(p);
    if (work && Array.isArray(o.planned)) {
      const t = o.planned.find((x) => x.id === work[2]?.replace(/^run-/, ''));
      const saved = st.calls.filter((c) => c.path.endsWith('/answers')).length;
      if (!t?.by_shift || (o.endsAfter !== undefined && saved > o.endsAfter)) return err(route, 404, 'not_found');
      if (work[3] === 'answers') Object.assign(answers, Object.fromEntries(Object.entries(body.answers as Record<string, { ok?: boolean; value?: number; note?: string }>).map(([k, a]) => [k, { ok: a.ok ?? true, value: a.value ?? null, note: a.note ?? '', at: NOW }])));
      if (work[3] === 'done' || work[3] === 'finish') Object.assign(t, { state: 'done', can_do: false, by_shift: false, at: NOW, by_name: name('u-shay') });
      if (work[3] === 'done') return json(route, { ok: true });
      return json(route, { id: `run-${t.id}`, task_id: t.id, title: t.title, status: work[3] === 'finish' ? 'done' : 'open', started_by_name: name('u-shay'), started_at: NOW, revision: saved,
        checklist: t.steps.map((label, i) => ({ key: `k${i}`, label, kind: i === 1 ? 'number' : 'check', required: true, min: i === 1 ? 2 : null, max: i === 1 ? 6 : null })), answers });
    }
    const one = /^people\/([^/]+)(?:\/(\w+))?$/.exec(p);
    if (one) {
      const who = people().find((x) => x.user_id === decodeURIComponent(one[1] ?? ''));
      if (!who) return err(route, 404, 'not_found');
      if (one[2] === 'call') return o.noCall ? err(route, 403, 'forbidden') : err(route, 409, 'no_address');
      return json(route, one[2] ? who : { ...who, next_shifts: who.next ? [who.next] : [], absences: who.absence ? [who.absence] : [] });
    }
    if (p === 'teams' && method === 'POST') {
      if (!body.manager_user_id) return err(route, 422, 'validation_error');
      const pat = body.pattern as PatternIn;
      const t: Team = { id: 't-new', name: String(body.name), kinds: body.kinds as AlertKind[], parts: pat.parts, order: pat.order, every: pat.rotate_days, backup: null, manager: String(body.manager_user_id), revision: 1 };
      teams.push(t);
      return json(route, { ...teamDoc(t), told: o.quiet ? 0 : pat.order.length }, 201);
    }
    const slot = /^teams\/([^/]+)\/slots\/([^/]+)\/([^/]+)$/.exec(p);
    if (slot) {
      const t = teams.find((x) => x.id === slot[1]);
      const part = t?.parts.find((x) => x.key === slot[3]);
      if (!t || !part) return err(route, 404, 'not_found');
      const key = `${t.id} ${slot[2]} ${part.key}`;
      if (method === 'PUT') {
        if (lost()) { st.slots.set(key, { people: ['u-oren'], need: part.need, rev: 7 }); return err(route, 409, 'shift_slot_changed'); }
        const before = slotOf(t, slot[2] ?? '', part);
        if (body.version !== before.version) return err(route, 409, 'shift_slot_changed');
        st.slots.set(key, { people: body.people as string[], need: Number(body.need), rev: (st.slots.get(key)?.rev ?? 0) + 1 });
      }
      const s = slotOf(t, slot[2] ?? '', part);
      const far = o.far && manage ? [{ code: 'far_ahead', user_id: null, name: null, team_id: t.id, day: slot[2], part: part.key, hours: null, count: null }] : [];
      return json(route, { slot: s, manage, tells: !o.far, can_join: manage ? candidates(s.people.map((x) => x.user_id)) : forWorker(s, candidates(s.people.map((x) => x.user_id))), warnings: far });
    }
    const team = /^teams\/([^/]+)(?:\/(pattern|members)(?:\/([^/]+)\/leave)?)?$/.exec(p);
    if (team) {
      const t = teams.find((x) => x.id === team[1]);
      if (!t) return err(route, 404, 'not_found');
      if (team[3]) return json(route, { id: null, saved: !body.dry_run, slots: body.mode === 'share' ? fill(team[3]) : [], warnings: [], tells: !o.quiet, told: body.dry_run || o.quiet ? 0 : 3, running: body.from_running && !body.dry_run ? [] : runs(t, team[3]) });
      if (method === 'DELETE') { teams.splice(teams.indexOf(t), 1); return json(route, { ok: true }); }
      if (method !== 'GET') {
        if (lost()) { t.revision += 1; return err(route, 409, 'shift_team_changed'); }
        if (body.revision !== t.revision) return err(route, 409, 'shift_team_changed');
        t.revision += 1;
        if (typeof body.name === 'string') t.name = body.name;
        if ('take_minutes' in body) t.take = body.take_minutes as number | null;
        if (body.kinds) t.kinds = body.kinds as AlertKind[];
        if (body.user_ids) t.order = [...t.order, ...(body.user_ids as string[])];
        if (body.pattern) { const pat = body.pattern as PatternIn; t.parts = pat.parts; t.order = pat.order; t.every = pat.rotate_days; }
      }
      return json(route, { ...teamDoc(t), ...(method === 'PUT' || method === 'POST' ? { told: (body.pattern || body.user_ids) && !o.quiet ? 3 : 0 } : {}) });
    }
    if (p === 'absences') return json(route, { id: body.dry_run ? null : 'a2', saved: !body.dry_run, slots: fill(String(body.user_id)), warnings: [], tells: !o.quiet, told: body.dry_run || o.quiet ? 0 : 3, running: body.from_running && !body.dry_run ? [] : teams.flatMap((t) => runs(t, String(body.user_id))).filter((r) => r.slot.day < String(body.from_day)) }, body.dry_run ? 200 : 201);
    if (p.startsWith('absences/')) return json(route, { ok: true });
    if (p === 'swaps' && o.swapLimit) return err(route, 409, 'shift_swap_limit');
    if (p === 'swaps') return json(route, { ...(st.swaps[0] as Swap), id: 'sw3' }, 201);
    const swap = /^swaps\/([^/]+)(\/answer)?$/.exec(p);
    if (swap) {
      const s = st.swaps.find((x) => x.id === swap[1]);
      if (!s) return err(route, 404, 'not_found');
      if (s.state !== 'waiting') return err(route, 409, 'shift_swap_closed');
      Object.assign(s, { state: method === 'DELETE' ? 'cancelled' : body.agree ? 'agreed' : 'declined', can_answer: false, can_cancel: false });
      return json(route, method === 'DELETE' ? { ok: true } : s);
    }
    if (p === 'events' && method === 'GET') return json(route, { items: st.events });
    if (p.startsWith('events') && !known(body.state)) return err(route, 422, 'validation_error');
    if (p === 'events') {
      const key = String(body.client_request_id ?? '');
      const place = body.place as { type: string; id: string } | null;
      const by = String(body.handler_user_id ?? '');
      if (by && by !== me && !teams.find((t) => t.id === body.team_id)?.order.includes(by)) return err(route, 422, 'validation_error');
      const e = written.get(key) ?? event(`e${st.events.length + 1}`, { title: String(body.title), at: String(body.at), team_id: String(body.team_id), state: body.state as ShiftEvent['state'], place: place ? { ...place, name: place.id } as ShiftEvent['place'] : null, handler: by ? person(by) : null });
      if (!written.has(key)) st.events.unshift(e);
      if (key) written.set(key, e);
      if (losing) { losing = false; return route.abort('connectionreset'); }
      return json(route, e, 201);
    }
    const ev = /^events\/([^/]+)(\/photo)?$/.exec(p);
    if (ev) {
      const e = st.events.find((x) => x.id === ev[1]);
      if (!e) return err(route, 404, 'not_found');
      if (ev[2] && method === 'GET') return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="#9db4c8"/><path d="M400 160c70 100 110 160 110 220a110 110 0 0 1-220 0c0-60 40-120 110-220z" fill="#2f6db5"/></svg>' });
      if (ev[2] && u.searchParams.get('revision') !== String(e.revision)) return err(route, 409, 'shift_event_changed');
      if (ev[2]) e.photo = true;
      else if (method === 'PUT') {
        if (body.revision !== e.revision) return err(route, 409, 'shift_event_changed');
        if (body.at !== undefined && Date.parse(at) - Date.parse(String(body.at)) > 72 * 3600_000) return err(route, 422, 'validation_error');
        if (e.state === 'done' && body.state === undefined && !manage) return err(route, 409, 'shift_event_closed');
        if (body.at) e.at = String(body.at);
        if (body.state) e.state = body.state as ShiftEvent['state'];
        if (body.title) e.title = String(body.title);
        if (body.ticket_id) e.ticket_id = String(body.ticket_id);
      }
      if (method !== 'GET') e.revision += 1;
      return json(route, e);
    }
    if (p === 'end') {
      const site = as !== 'worker';
      const t = teams.find((x) => x.id === (method === 'POST' ? body.team_id : u.searchParams.get('team_id'))) ?? teams[0];
      if (method === 'POST') {
        if (t && !(body.slot as { day?: string } | undefined)?.day) return err(route, 422, 'validation_error');
        if (st.over) return err(route, 409, 'shift_not_running');
        if (!site && ((body.items as string[]).length || (body.closed as string[]).length)) return err(route, 422, 'validation_error'); // a team's handover has no items of its own
        return json(route, { handover: site ? { id: 'h3' } : null, team_handover: t ? { ...handed(t)[1], id: 'th2' } : null }, 201);
      }
      return json(route, { slot: t ? { day: today, part: 'morning', part_name: 'בוקר', start: '07:00', end: '15:00', over: !!o.grace } : null, site, team: t ? { id: t.id, name: t.name } : null, teams: o.twoTeams ? teams.slice(0, 2).map((x) => ({ id: x.id, name: x.name })) : [],
        zone: ZONE, from: '2026-12-29T05:00:00Z', source: site ? 'last_handover' : 'shift', default_hours: 12, previous_id: site ? 'h2' : null, items: site ? ['תאורת הכניסה כבויה'] : [], next_people: ['רותם אדרי', 'עומר שלו'],
        events: st.events.filter((e) => e.state === 'open').map((e) => ({ id: e.id, title: e.title, place_name: e.place?.name ?? null, at: e.at, revision: e.revision, ticket_id: null, from_earlier_shift: e.from_earlier_shift, can_close: !o.grace })) });
    }
    if (p === 'settings') {
      if (method === 'PUT') {
        if (lost()) { st.settings.revision += 1; return err(route, 412, 'settings_conflict'); }
        if (body.revision !== st.settings.revision) return err(route, 412, 'settings_conflict');
        st.settings = { ...st.settings, ...body, alerts: { ...st.settings.alerts, ...(body.alerts as object | undefined) }, tasks: { ...st.settings.tasks, ...(body.tasks as object | undefined) }, revision: st.settings.revision + 1 } as ShiftAreaSettings;
        for (const c of st.settings.alert_choices) c.on = st.settings.alerts.ring_everyone.includes(c.key);
      }
      return json(route, st.settings);
    }
    if (o.noAlerts) return err(route, 404, 'not_found');
    if (p === 'alerts/steps') {
      if (o.stepsShut) return err(route, 403, 'forbidden');
      if (o.stepsLost && method === 'PUT') return err(route, 500, 'internal_error');
      if (method === 'PUT') {
        if (lost()) { stepsRow.revision += 1; return err(route, 412, 'settings_conflict'); }
        if (body.revision !== stepsRow.revision) return err(route, 412, 'settings_conflict');
        const next = (body.steps ?? stepsRow.steps) as { after: number; to: string; users: string[] }[];
        const to = next.map((s) => s.to).filter((x) => x !== 'users');
        if (new Set(to).size !== to.length || next.some((s, i) => (i ? s.after <= (next[i - 1]?.after ?? 0) : s.after !== 0) || (s.to === 'users') !== !!s.users.length)) return err(route, 422, 'validation_error');
        Object.assign(stepsRow, { steps: next, revision: stepsRow.revision + 1, ...(body.escalate === undefined ? {} : { escalate: body.escalate }), ...(body.severities ? { severities: body.severities } : {}) });
      }
      return json(route, stepsNow());
    }
    if (p === 'alerts') return json(route, { items: [...(st.alert ? [st.alert] : []), ...(o.moreAlerts && st.alert ? ['אזעקת עשן בלובי', 'מצלמת השער לא משדרת'].map((title, i) => ({ ...(st.alert as ShiftAlert), notification_id: `n${i + 2}`, title, first_at: `2026-12-29T12:0${1 - i}:00Z`, state: 'waiting' as const, taken_by: null, can_take: false })) : []), ...st.more] });
    if (p === 'alerts/impact') {
      const kinds = body.kinds as AlertKind[];
      const who = (id: string) => ({ ...person(id), kinds });
      return json(route, { marked: st.settings.alert_choices.filter((c) => c.on && kinds.includes(c.kind)).map(({ key, name: label, kind, rule }) => ({ key, name: label, kind, rule })), severities: 'critical', total: 1, stop: [who('u-dana')], start: (body.people as string[]).map(who), unseen: (body.people as string[]).includes('u-ido') ? [who('u-ido')] : [] });
    }
    const al = /^alerts\/([^/]+)\/(take|pass|done)$/.exec(p);
    if (al && st.alert) {
      const a = st.more.find((x) => x.notification_id === al[1]) ?? st.alert;
      if (al[2] === 'take') {
        if (o.race) { Object.assign(a, { state: 'taken', taken_by: person('u-david'), taken_at: NOW, can_take: false, next_step: null }); return json(route, { outcome: 'taken_by_other', alert: a }); }
        Object.assign(a, { state: 'taken', taken_by: person(me), taken_at: NOW, can_take: false, open_by: null, can_pass: true, can_done: true, next_step: null });
        return json(route, { outcome: 'taken', alert: a });
      }
      if (al[2] === 'pass') Object.assign(a, { taken_by: person(String(body.to_user_id)), open_by: '2026-12-29T12:10:00Z', can_pass: manage, can_done: manage });
      else Object.assign(a, { state: 'done', done_by: person(me), done_at: NOW });
      return json(route, a);
    }
    return err(route, 404, 'not_found');
  });
  return st;
}
