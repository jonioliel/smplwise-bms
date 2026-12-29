// HOME-V3-P2-2431: what the family and building screens read and write. The phase-2 routes of the home interface (/home/family,
// /home/presence, /home/buses, /home/weather, /home/tickets, /home/schedules, /home/notify - routers/home_family.py) and the modules'
// own routes for the calendar, shared-room booking, the notice board and a new scene (allowlisted for a home-only person).
import { get, post, put } from '../api/client';
import { httpAutomations, type SceneMember } from '../api/automations';
import type { BuildingFilterMeta } from '../components/building-filter-logic';

export interface Features {
  presence: { on: boolean; can: boolean };
  calendar: { on: boolean; view: boolean; book: boolean };
  notices: { on: boolean; can: boolean };
  transit: { on: boolean };
  tickets: { on: boolean; create: boolean; view: boolean };
  schedules: { on: boolean; view: boolean; manage: boolean };
  scenes: { capture: boolean };
  weather: boolean;
  notif: { phones: number };
}
export interface FamilyInfo { features: Features; modules: string[] | null; kiosk: boolean }
export const getFamily = () => get<FamilyInfo>('home/family');

// ---------------------------------------------------------------- who is home
/** FIX-MH5-2573 (MH5-10): `home` null = no fresh report and no recorded exit (unknown); `seen_at` = the phone's last report (absent from an older server). */
export interface Person { user_id: string; name: string; me: boolean; home: boolean | null; at: string | null; seen_at?: string | null }
export interface PresenceHome { enabled: boolean; me_hidden: boolean; people: Person[]; home_count?: number; unknown_count?: number }
export const getPresence = () => get<PresenceHome>('home/presence');
export const setHidden = (hidden: boolean) => put<{ hidden: boolean }>('home/presence/me', { hidden });

// ---------------------------------------------------------------- calendar and shared rooms
export interface Calendar { id: string; name: string; type: 'room' | 'team' | 'maintenance' | 'event'; my_role: string | null; archived?: boolean; open_hours?: unknown }
export interface Occurrence {
  occurrence_id: string; event_id: string; calendar_id: string; room_calendar_ids: string[]; start: string; end: string; state: string; kind: string;
  title: string | null; organizer: { id: string; name: string } | null; revision: string; all_day: boolean;
  /** SCR-04: one date of a series (every date is its own row with the SAME event_id) and that date's key, the LOCAL start in the
   * calendar's zone (`YYYY-MM-DDTHH:MM`) - what the server's occurrence cancel expects (services/calendar/events.py `_scope`) */
  recurring?: boolean; local_start?: string;
}
export interface RoomDay {
  calendar_id: string; name: string; capacity: number | null; open: { from: string; to: string }[]; entries: Occurrence[];
  /** MULTI-BUILDING-FILTER-2520: the buildings the room serves (only when the answer carries `building_filter`) */
  buildings?: string[] | null;
}
export const listCalendars = () => get<{ calendars: Calendar[] }>('calendar/calendars');
export const occurrences = (from: string, to: string, cals: string[]) =>
  get<{ occurrences: Occurrence[] }>(`calendar/occurrences?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}${cals.length ? '&calendars=' + cals.map(encodeURIComponent).join(',') : ''}`);
export const roomsDay = (date: string) => get<{ rooms: RoomDay[]; building_filter?: BuildingFilterMeta }>(`calendar/rooms/day?date=${date}`);
/** A booking request still waiting for approval (`GET /me/calendar` `pending`). SCREENS-FIX-B2-2520: `revision` is what its withdrawal
 * sends (absent from an older server - the withdrawal then sends none and the server answers "stale", as before). */
export interface PendingRequest { event_id: string; title: string; start: string; end: string; calendar_id: string; revision?: number }
export const myCalendar = (from: string, to: string) => get<{ occurrences: Occurrence[]; pending: PendingRequest[] }>(`me/calendar?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
/** FIX-MH5-2573 (MH5-11): `client_request_id` - the same id again answers the first event instead of adding a second one. */
export const createEvent = (body: { calendar_id: string; kind: 'event' | 'booking'; title: string; start: string; end: string; client_request_id?: string }) =>
  post<{ event: { id: string }; state: string }>('calendar/events', body);
export const cancelEvent = (id: string, state: string, revision?: string | number, occurrenceStart?: string | null, series = false) =>
  post<unknown>(`calendar/events/${encodeURIComponent(id)}/${state === 'pending' ? 'withdraw' : 'cancel'}`, cancelBody(state, revision, occurrenceStart, series));

/** SCR-04: the cancel body - one date of a series names its local key (scope "occurrence", as the full interface sends it); the whole
 * series is named too (CALENDAR-REST-2850: a date that was moved has an entry of its own). A withdrawal is the request. */
export function cancelBody(state: string, revision?: string | number, occurrenceStart?: string | null, series = false): Record<string, unknown> {
  const body: Record<string, unknown> = revision !== undefined && revision !== null && revision !== '' ? { revision } : {};
  if (state !== 'pending' && occurrenceStart) Object.assign(body, { scope: 'occurrence', occurrence_start: occurrenceStart });
  else if (state !== 'pending' && series) body.scope = 'series';
  return body;
}

/** SCR-04: the key of one date of a series this row may cancel alone, or null (a single booking, or no usable key). */
export const occurrenceKey = (o: Pick<Occurrence, 'recurring' | 'local_start'>): string | null =>
  o.recurring && o.local_start && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(o.local_start) ? o.local_start : null;
/** SCR-34: how one row of "my bookings" reads. /me/calendar also returns a booking that maintenance DISPLACED (the room is taken: it is not
 * approved any more) and one that ended; any other state reads as unknown - never "approved" by default. */
export type BookingLook = 'confirmed' | 'pending' | 'displaced' | 'done' | 'unknown';
export function bookingLook(state: string | null | undefined): { look: BookingLook; tone: 'ok' | 'warn' | 'danger' | 'neutral' } {
  if (state === 'confirmed') return { look: 'confirmed', tone: 'ok' };
  if (state === 'pending') return { look: 'pending', tone: 'warn' };
  if (state === 'displaced') return { look: 'displaced', tone: 'danger' };
  if (state === 'done') return { look: 'done', tone: 'neutral' };
  return { look: 'unknown', tone: 'neutral' };
}

// ---------------------------------------------------------------- notice board and buses
export interface Notice {
  id: string; title: string; body: string; severity: 'info' | 'important' | 'urgent' | string; read: boolean; pinned: boolean;
  starts_at: string | null; ends_at: string | null; published_at: string | null; when_text: string | null;
  /** MULTI-BUILDING-FILTER-2520: the buildings the notice's audience serves (only when the answer carries `building_filter`) */
  buildings?: string[] | null;
}
export const listNotices = () => get<{ notices: Notice[]; building_filter?: BuildingFilterMeta }>('notices');
export const readNotice = (id: string) => post<{ read: boolean }>(`notices/${encodeURIComponent(id)}/read`);
interface BusRow { line: string; dest: string; hm: string; mins: number; quality?: string }
export interface Buses { state: 'off' | 'fresh' | 'cached' | 'expired'; items?: BusRow[]; updated_hm?: string | null }
export const getBuses = () => get<Buses>('home/buses');

// ---------------------------------------------------------------- weather
export interface Weather {
  now: { t: number; condition: string; text: string; feels: number | null; wind: number | null; wind_unit: string | null; humidity: number | null; rain: number | null };
  hours: { at: string; t: number; condition: string }[];
  days?: { date: string; t: number; lo?: number; condition: string }[];
}
export const getWeather = () => get<{ weather: Weather | null }>('home/weather');

// ---------------------------------------------------------------- service requests (only the caller's own)
export interface Ticket {
  id: string; number: number | string; title: string; excerpt: string; status: string; step: 0 | 1 | 2; category: { id: string; name: string } | null;
  place_text: string; created_at: string; last_activity_at: string; eta_at: string | null; waiting_on: string | null; closed_at: string | null; department: string | null;
}
export interface TicketCat { department_id: string; category_id: string | null; name: string }
export const myTickets = (state: 'open' | 'all') => get<{ items: Ticket[]; categories: TicketCat[]; can_create: boolean; can_view: boolean }>(`home/tickets?state=${state}`);
export const newTicket = (body: { department_id: string; category_id: string | null; title: string; where: string; text: string; client_request_id: string }) =>
  post<{ id: string }>('home/tickets', body);
/** STALE-ANSWERS-2540 (SCR-39): `client_request_id` makes the note idempotent on the server (the same id again adds no second note). */
export const ticketNote = (id: string, text: string, clientRequestId: string) =>
  post<{ ticket: Ticket }>(`home/tickets/${encodeURIComponent(id)}/notes`, { text, client_request_id: clientRequestId });
/** FIX-TICKETS-2560 (TK-03): the same key with an edited text is 409 `request_body_changed` - the edited note is a new request: it goes again under a fresh key. */
export const sendNote = async (id: string, text: string, clientRequestId: string, newKey: () => string = rid): Promise<{ ticket: Ticket }> => {
  try {
    return await ticketNote(id, text, clientRequestId);
  } catch (e) {
    if ((e as { code?: string } | null)?.code !== 'request_body_changed') throw e;
    return ticketNote(id, text, newKey());
  }
};

// ---------------------------------------------------------------- scene schedules
export interface SceneSchedule {
  id: string; name: string; enabled: boolean; scene: string; days: { kind?: string; days?: string[] | null; tokens?: string[] } | string[] | null;
  slots: { start: { kind: string; time?: string; event?: string; offset_min?: number } }[]; next_run: { at?: string } | null; can: Record<string, boolean>;
}
export const sceneSchedules = () => get<{ items: SceneSchedule[]; can_create: boolean }>('home/schedules');
export const newSceneSchedule = (body: { name: string; scene: string; at: string; days: string[]; client_request_id: string }) => post<unknown>('home/schedules', body);
export const sceneScheduleOp = (id: string, op: 'enable' | 'disable' | 'run', confirm = false) =>
  post<unknown>(`home/schedules/${encodeURIComponent(id)}/${op}`, { client_request_id: rid(), confirm });

// ---------------------------------------------------------------- my notifications
interface NotifyCat { id: string; name: string; critical: boolean; on: boolean; partly: boolean }
export interface NotifyMe { phones: number; categories: NotifyCat[]; dnd: { enabled: boolean; start: string; end: string }; dnd_pass: string[] }
export const getNotify = () => get<NotifyMe>('home/notify');
export const putNotify = (body: { muted?: string[]; dnd?: { enabled?: boolean; start?: string; end?: string } }) => put<NotifyMe>('home/notify', body);

// ---------------------------------------------------------------- a new scene from the current state
export const captureScene = (ids: string[]) => httpAutomations.capture({ entity_ids: ids });
export const createScene = (name: string, members: SceneMember[]) =>
  post<unknown>('automations/scene', { draft: { name, icon: null, members }, client_request_id: rid() });

export function rid(): string {
  const a = new Uint8Array(12);
  crypto.getRandomValues(a);
  return 'h' + Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
}
