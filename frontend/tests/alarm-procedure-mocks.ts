import type { Page, Route } from '@playwright/test';
import { installGeneratorMock } from './generator-mocks';

// ALARM-PROCEDURE-2660: the shared fake server of the procedure's evidence and layout specs - the REAL build against the wire contract
// of routers/incident_procedures.py and the close rules of routers/incidents.py (fake data only, no backend). The generator mock layer
// serves the session (me = u1 "דנה"); the incident and the procedure routes are layered on top.
export const AT = (s: number) => new Date(Date.now() - s * 1000).toISOString().replace(/\.\d{3}Z$/, 'Z');
// The server renders the procedure in the reader's language (backend test test_english_reader_sees_the_builtins_in_english); for the
// English evidence the fake answers carry English words too (longest phrase first).
const EN: [string, string][] = [
  ['לבדוק במצלמות את האזור ולהבין מה קרה', 'Check the area on the cameras and understand what happened'],
  ['לשלוח שומר או אחראי לבדוק במקום', 'Send a guard or the person in charge to check on site'],
  ['להתקשר למשטרה אם יש חשד לפריצה', 'Call the police if a break-in is suspected'],
  ['לעדכן את מנהל האבטחה', 'Update the security manager'], ['לכתוב בהערה מה נמצא ומה נעשה', 'Write in the note what was found and what was done'],
  ['אזעקת פריצה · חניון', 'Burglary alarm · Car park'], ['פריצה · חניון מזרח', 'Intrusion · East car park'], ['אזעקת פריצה', 'Burglary alarm'],
  ['חניון מזרח', 'East car park'], ['שער כניסה', 'Entrance gate'], ['דלת חניון', 'Car park door'], ['אותו חדר', 'Same room'], ['בקרבת מקום', 'Nearby'],
  ['בניין א', 'Building A'], ['קומה -1', 'Floor -1'], ['חניון', 'Car park'], ['פריצה', 'Intrusion'], ['משטרה', 'Police'], ['המערכת', 'System'],
  ['דנה', 'Dana'], ['יוסי', 'Yossi'], ['מיכל', 'Michal'],
];
let english = false;
const words = (text: string) => (english ? EN.reduce((t, [he, en]) => t.split(he).join(en), text) : text);
export const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: words(JSON.stringify(body)) });
export const err = (route: Route, status: number, code: string, details: Record<string, unknown> = {}, message = 'הפעולה לא הצליחה.') =>
  json(route, { code, user_message: message, retryable: status >= 500, correlation_id: 'mock', details }, status);

export const SETTINGS = {
  'incident.enabled': true, 'incident.auto_open.alarm': false, 'incident.merge_window_s': 300, 'incident.max_live': 4, 'incident.max_live_phone': 1,
  'incident.snapshot_refresh_s': 10, 'incident.refresh_s': 60, 'incident.hidden_stop_s': 30, 'incident.door_window_s': 600, 'incident.near_radius_pct': 20,
  'incident.red_dot': 'active', 'incident.header_clock': true, 'incidents.retention_days': 365, 'incident.procedures.enabled': true,
};

export type Step = { id: string; kind: 'check' | 'call'; required: boolean; text: string; hint: string; contact: { name: string; phone: string } | null; done: boolean; done_at: string | null; done_by: string | null };
export const STEPS = (): Step[] => [
  { id: 'look', kind: 'check', required: true, text: 'לבדוק במצלמות את האזור ולהבין מה קרה', hint: '', contact: null, done: true, done_at: AT(180), done_by: 'דנה' },
  { id: 'send', kind: 'check', required: true, text: 'לשלוח שומר או אחראי לבדוק במקום', hint: '', contact: null, done: false, done_at: null, done_by: null },
  { id: 'police', kind: 'call', required: false, text: 'להתקשר למשטרה אם יש חשד לפריצה', hint: '', contact: { name: 'משטרה', phone: '100' }, done: false, done_at: null, done_by: null },
  { id: 'manager', kind: 'check', required: false, text: 'לעדכן את מנהל האבטחה', hint: '', contact: null, done: false, done_at: null, done_by: null },
  { id: 'note', kind: 'check', required: true, text: 'לכתוב בהערה מה נמצא ומה נעשה', hint: '', contact: null, done: false, done_at: null, done_by: null },
];

export interface World {
  steps: Step[]; assignee: { user_id: string; name: string; at: string; is_me: boolean; available?: boolean | null } | null; status: 'open' | 'closed';
  classification: string | null; override: string | null; calls: string[]; procId: string; procName: string; note: string; reason: string | null;
}

function procedure(w: World) {
  const done = w.steps.filter((s) => s.done).length;
  return { id: w.procId, name: w.procName, builtin: w.procId.startsWith('builtin:'), note: w.note, steps: w.steps, done, total: w.steps.length,
    required_open: w.steps.filter((s) => s.required && !s.done).length };
}

function detail(w: World, over: Record<string, unknown> = {}) {
  return {
    id: 'i1', status: w.status, source: 'alarm', source_ref: 'alarm_control_panel.demo', source_label: 'אזעקת פריצה', title: 'פריצה · חניון מזרח', building_id: 'b1', building_name: 'בניין א',
    floor_id: 'f1', floor_name: 'קומה -1', anchor_id: null, x: 0.3, y: 0.3, zone: 'חניון', opened_at: AT(260), opened_by: 'system', opened_by_name: 'המערכת', acked_at: AT(200),
    acked_by: 'דנה', closed_at: w.status === 'closed' ? AT(5) : null, closed_by: w.status === 'closed' ? 'דנה' : null, close_note: w.status === 'closed' ? 'הרוח הזיזה את השער' : null, event_label: 'אזעקת פריצה',
    incident_type: 'intrusion', type_label: 'פריצה', assignee: w.assignee, classification: w.classification, override_reason: w.override,
    steps: [
      { at: AT(262), kind: 'opened', actor: null, actor_kind: 'system', ref_type: 'alarm', ref_id: null, text: 'אזעקת פריצה · חניון' },
      { at: AT(200), kind: 'acked', actor: 'דנה', actor_kind: 'user', ref_type: null, ref_id: null, text: 'first' },
      { at: AT(195), kind: 'assigned', actor: 'דנה', actor_kind: 'user', ref_type: 'user', ref_id: 'u1', text: 'דנה' },
      { at: AT(180), kind: 'step_done', actor: 'דנה', actor_kind: 'user', ref_type: 'procedure', ref_id: 'look', text: 'לבדוק במצלמות את האזור ולהבין מה קרה' },
      ...(w.reason ? [{ at: AT(2), kind: 'procedure_set', actor: 'דנה', actor_kind: 'user', ref_type: 'procedure', ref_id: w.procId, text: w.procName, reason: w.reason }] : []),
      ...(w.status === 'closed' ? [{ at: AT(5), kind: 'closed', actor: 'דנה', actor_kind: 'user', ref_type: null, ref_id: null, text: 'הרוח הזיזה את השער', classification: w.classification }] : []),
    ],
    pending: [], can_ack: true, can_case: false, can_audit: true, can_configure: true, settings: SETTINGS, policy: 'x', procedures_on: true, procedure: procedure(w), ...over,
  };
}

const handling = (w: World, changed = true) => ({ id: 'i1', status: w.status, incident_type: 'intrusion', type_label: 'פריצה', procedure: procedure(w), assignee: w.assignee, changed });

/** Review 13.12 (H1): the worst case of the checklist - 8 steps (the server's limit), every text near its 120 characters, long contact
 *  names on the call steps, in Hebrew or in English (the server answers in the reader's language). */
export function worstSteps(lang: 'he' | 'en'): Step[] {
  const he = [
    'לבדוק במצלמות של החניון התת־קרקעי, של הכניסה הראשית ושל חדר המדרגות הצפוני אם יש מישהו באזור ולתעד מה רואים',
    'לשלוח את השומר התורן או את האחראי על המשמרת לבדוק את הדלתות, החלונות והשערים בכל הקומות התחתונות של הבניין',
    'להתקשר למשטרה ולמסור את הכתובת המלאה, את מספר הקומה ואת תיאור האנשים שנראו במצלמות אם יש חשד ממשי לפריצה',
    'להתקשר למוקד החירום של המועצה ולעדכן אותו בכל פרט שנמצא, כולל השעה המדויקת שבה התחילה האזעקה בלוח',
    'לעדכן את מנהל האבטחה ואת מנהל הבניין בהודעה קצרה, ולבקש מהם אישור לפני שמנטרלים את האזעקה באזור הזה',
    'לבדוק ביומן הכניסות אם הייתה פתיחה מורשית של הדלת בדקות שלפני האזעקה ומי היה האדם שפתח אותה בפועל',
    'להעביר את התמונות והסרטונים הרלוונטיים לתיק האירוע כדי שאפשר יהיה להעביר אותם למשטרה או לחברת הביטוח',
    'לכתוב בהערה מה נמצא בשטח, מה נעשה, מי עודכן ומתי, ואם צריך לחזור ולבדוק את המקום שוב במהלך הלילה',
  ];
  const en = [
    'Check the cameras of the underground car park, the main entrance and the north stairwell for anyone in the area',
    'Send the guard on duty or the shift supervisor to check the doors, windows and gates on every lower floor',
    'Call the police and give the full address, the floor and a description of anyone seen if a break-in is suspected',
    'Call the council emergency desk and report every detail found, including the exact time the alarm started',
    'Update the security manager and the building manager and ask them to approve before the zone is disarmed',
    'Check the entry log for an authorised opening of the door in the minutes before the alarm and who opened it',
    'Move the relevant pictures and recordings into the case so they can be handed to the police or the insurer',
    'Write in the note what was found, what was done, who was told and when, and whether to check again tonight',
  ];
  const texts = lang === 'en' ? en : he;
  const contact = (i: number) => (i === 2 ? { name: lang === 'en' ? 'Police (national emergency line)' : 'משטרה (מוקד החירום הארצי)', phone: '100' }
    : i === 3 ? { name: lang === 'en' ? 'Regional council emergency desk' : 'מוקד החירום של המועצה האזורית', phone: '+972-3-123-4567' } : null);
  return texts.map((text, i) => ({ id: `s${i + 1}`, kind: contact(i) ? 'call' : 'check', required: i !== 3 && i !== 5, text, hint: '', contact: contact(i),
    done: i === 0, done_at: i === 0 ? AT(180) : null, done_by: i === 0 ? (lang === 'en' ? 'Dana' : 'דנה') : null }));
}

/** A procedure note AT its 300 characters (the server's NOTE_MAX; review M6: shown above the steps, 2 lines, the rest on "עוד").
 *  2640r1: it was 231 characters, which a tablet's one-part board (an 809 px wide note) shows whole in 2 lines - no "עוד" there. */
export const LONG_NOTE = 'בשעות הלילה יש לפעול לפי נוהל לילה: לא לשלוח שומר לבד לחניון התת־קרקעי, לוודא שיש קשר רציף בטלפון עם השומר בכל רגע, '
  + 'ולעדכן את מנהל האבטחה גם כשמתברר שזו אזעקת שווא. אם האזעקה חוזרת שלוש פעמים באותו לילה יש לפתוח קריאת שירות לטכנאי.'
  + ' בסוף המשמרת לרשום ביומן מה נבדק, מי עודכן ומה נשאר פתוח למשמרת הבאה.';

export interface Opts {
  lang?: 'he' | 'en'; procedureNone?: boolean; detailMode?: 'ok' | 'slow' | 'error'; steps?: Step[]; note?: string; manyProcedures?: boolean; assigneeGone?: boolean;
}

/** The incident i1 and the procedure routes over the generator mock layer (fake data only). */
export async function install(page: Page, o: Opts = {}): Promise<World> {
  english = o.lang === 'en';
  const w: World = { steps: o.steps ?? STEPS(), assignee: { user_id: 'u1', name: 'דנה', at: AT(195), is_me: true }, status: 'open', classification: null, override: null,
    calls: [], procId: 'builtin:intrusion', procName: 'פריצה', note: o.note ?? '', reason: null };
  if (o.assigneeGone) w.assignee = { user_id: 'u3', name: 'מיכל', at: AT(195), is_me: false, available: false };
  await installGeneratorMock(page, { perms: ['events.read', 'events.ack', 'video.live', 'system.configure', 'audit.read'], modules: { tickets: false, incidents: true } as unknown as { tickets: boolean } });
  if (o.lang === 'en') {
    // the interface language as the English evidence of I18N-2520 sets it: the stored choice and the server's prefs
    await page.addInitScript(() => { try { localStorage.setItem('sw.ui.lang', 'en'); } catch { /* about:blank has no storage */ } });
    await page.route('**/api/v1/me/prefs', (route) => json(route, { prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'], updated_at: null }));
  }
  await page.route('**/api/v1/incident-procedures**', (route) => json(route, {
    procedures: [
      { id: 'builtin:intrusion', name: 'פריצה', incident_type: 'intrusion', builtin: true, customized: false, active: true, note: '', revision: 0, updated_at: null, updated_by: null,
        steps: STEPS().map(({ done: _d, done_at: _a, done_by: _b, ...s }) => ({ ...s, contact: s.contact ? { ...s.contact, ref: null } : null })) },
      { id: 'builtin:fire', name: 'אש', incident_type: 'fire', builtin: true, customized: true, active: true, note: '', revision: 2, updated_at: AT(86400), updated_by: 'joni',
        steps: [{ id: 'look', kind: 'check', required: true, text: 'לבדוק במצלמות אם רואים עשן או אש', hint: '', contact: null },
          { id: 'call', kind: 'call', required: true, text: 'להתקשר לכבאות', hint: '', contact: { name: 'כבאות והצלה', phone: '102', ref: null } }] },
      { id: 'p-night', name: 'נוהל לילה · חניון', incident_type: null, builtin: false, customized: true, active: true, note: 'רק בין 22:00 ל-06:00', revision: 1, updated_at: AT(3600), updated_by: 'joni',
        steps: [{ id: 's1', kind: 'check', required: true, text: 'לבדוק את מצלמת השער', hint: '', contact: null }] },
      ...(o.manyProcedures ? Array.from({ length: 30 }, (_, i) => ({ id: `p-${i + 1}`, name: `נוהל ${['חניון', 'לובי', 'מחסן', 'גג', 'חדר שרתים'][i % 5]} ${i + 1}`, incident_type: null, builtin: false,
        customized: true, active: true, note: '', revision: 1, updated_at: AT(3600), updated_by: 'joni',
        steps: [{ id: 's1', kind: 'check', required: i % 2 === 0, text: 'לבדוק', hint: '', contact: null }, { id: 's2', kind: 'check', required: false, text: 'לעדכן', hint: '', contact: null }] })) : []),
    ],
    types: [{ key: 'intrusion', label: 'פריצה' }, { key: 'fire', label: 'אש' }], can_edit: true, enabled: true,
    limits: { max_steps: 8, max_custom: 30, name_max: 60, text_max: 120, hint_max: 200, note_max: 300, contact_name_max: 60, phone_max: 24 },
  }));
  await page.route('**/api/v1/incidents**', async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '');
    const body = req.postDataJSON?.() as Record<string, unknown> | null;
    w.calls.push(`${req.method()} ${p} ${body ? JSON.stringify(body) : ''}`.trim());
    if (p === 'incidents/summary') return json(route, { enabled: true, open: w.status === 'open' ? 1 : 0, latest_id: 'i1', latest_title: 'פריצה', open_ids: w.status === 'open' ? ['i1'] : [], red_dot: 'active' });
    if (p === 'incidents/settings') return json(route, { settings: SETTINGS, bounds: {}, can_edit: true });
    if (p === 'incidents') return json(route, { incidents: [detail(w)], retention_days: 365, can_open: true, can_configure: true, settings: SETTINGS });
    if (p === 'incidents/i1') {
      if (o.detailMode === 'error') return err(route, 503, 'unavailable', {}, 'השרת לא ענה. נסו שוב בעוד רגע.');
      if (o.detailMode === 'slow') await new Promise((r) => setTimeout(r, 60_000));
      return json(route, detail(w, o.procedureNone ? { procedure: null } : {}));
    }
    if (p === 'incidents/i1/cameras') return json(route, { cameras: [{ camera_id: 'c1', name: 'חניון מזרח', relation: 'same_zone', relation_label: 'אותו חדר', distance: 0 }, { camera_id: 'c2', name: 'שער כניסה', relation: 'nearby', relation_label: 'בקרבת מקום', distance: 0.2 }], withheld: false, max_live: 4, max_live_phone: 1, snapshot_refresh_s: 10 });
    if (p === 'incidents/i1/doors') return json(route, { doors: [{ entity_id: 'lock.p', name: 'דלת חניון', area_name: 'חניון', domain: 'lock', state: 'unlocked', open: true, since: AT(210), available: true }], state_visible: true, window: { from: AT(800), to: AT(0) }, window_s: 600 });
    const tick = p.match(/^incidents\/i1\/procedure\/steps\/([^/]+)$/);
    if (tick && req.method() === 'POST') {
      const s = w.steps.find((x) => x.id === tick[1]);
      if (!s) return err(route, 404, 'step_not_found');
      const want = !!body?.done;
      const changed = s.done !== want;
      Object.assign(s, want ? { done: true, done_at: AT(0), done_by: 'דנה' } : { done: false, done_at: null, done_by: null });
      return json(route, handling(w, changed));
    }
    if (p === 'incidents/i1/procedure' && req.method() === 'POST') {
      // review M3: while required steps are open the change needs a reason (409 procedure_incomplete otherwise)
      const open = w.steps.filter((s) => s.required && !s.done).map((s) => s.id);
      if (open.length && !String(body?.reason ?? '').trim()) return err(route, 409, 'procedure_incomplete', { open_steps: open }, 'יש צעדי חובה שלא סומנו. כדי להחליף נוהל יש לכתוב למה.');
      w.procId = String(body?.procedure_id);
      w.procName = w.procId === 'builtin:fire' ? 'אש' : 'נוהל לילה · חניון';
      w.reason = open.length ? String(body?.reason) : null;
      w.steps = [{ id: 'look', kind: 'check', required: true, text: 'לבדוק במצלמות אם רואים עשן או אש', hint: '', contact: null, done: false, done_at: null, done_by: null },
        { id: 'call', kind: 'call', required: true, text: 'להתקשר לכבאות', hint: '', contact: { name: 'כבאות והצלה', phone: '102' }, done: false, done_at: null, done_by: null }];
      return json(route, handling(w));
    }
    if (p === 'incidents/i1/assignees') return json(route, { assignees: [{ user_id: 'u1', name: 'דנה', is_me: true }, { user_id: 'u2', name: 'יוסי', is_me: false }, { user_id: 'u3', name: 'מיכל', is_me: false }], current: w.assignee?.user_id ?? null, can_assign: true });
    if (p === 'incidents/i1/assign' && req.method() === 'POST') {
      const uid = body?.user_id as string | null;
      w.assignee = uid ? { user_id: uid, name: ({ u1: 'דנה', u2: 'יוסי', u3: 'מיכל' } as Record<string, string>)[uid], at: AT(0), is_me: uid === 'u1' } : null;
      return json(route, handling(w));
    }
    if (p === 'incidents/i1/close' && req.method() === 'POST') {
      if (!body?.classification) return err(route, 422, 'validation', { fields: ['classification'] });
      const open = w.steps.filter((s) => s.required && !s.done).map((s) => s.id);
      if (open.length && !body.override_reason) return err(route, 409, 'procedure_incomplete', { open_steps: open });
      w.status = 'closed';
      w.classification = body.classification as string;
      w.override = open.length ? (body.override_reason as string) : null;
      return json(route, detail(w));
    }
    return err(route, 404, 'incident_not_found');
  });
  return w;
}


/** How many times the checklist re-measured (its `data-measuring` flipped) in `ms` after it settled - 0 when nothing loops (review H1:
 *  the paging measures the rows, and a measure must never trigger another one by itself). */
export async function remeasures(page: Page, ms = 1500): Promise<number> {
  return page.evaluate(async (wait) => {
    const scr = document.querySelector('sw-app')?.shadowRoot?.querySelector('investigate-incidents')?.shadowRoot;
    const proc = scr?.querySelector('incident-procedure')?.shadowRoot;
    if (!proc) return -1;
    let n = 0;
    const mo = new MutationObserver((ms) => { n += ms.length; });
    mo.observe(proc, { subtree: true, attributes: true, attributeFilter: ['data-measuring'] });
    await new Promise((r) => setTimeout(r, wait));
    mo.disconnect();
    return n;
  }, ms);
}
