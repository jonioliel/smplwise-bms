/**
 * TENANTS-COMMITTEE-SCHEDULES-UI-2750: the committee's schedule values on the residents' page - a part of its own, loaded by committee
 * mode with a dynamic import only when a member who may change schedules opens it (design docs/changes/CR-TENANTS-1B-2740.md section
 * 5.5; the gate routes: services/tenants/gate_committee_items.py under `api/c/items`).
 *  - one exposed value to a screen (a pager between them): its name, its value now, the bound and the step, a stepper that stays inside
 *    the bound and on the step, how many changes are left today, and the last request in four words - pending, done, failed, unknown -
 *    with its reason;
 *  - a preview before sending: from, to, whether it happens now or waits for the management, the undo window, the changes left today;
 *  - withdrawing a request nothing carried out yet, and undoing the last applied change while the gate offers it.
 * Every screen fits 360 x 640 without scrolling. Nothing is saved on the phone: every answer is read again from the gate when the screen
 * opens, and while a request is being carried out the gate is asked again every few seconds. A 404 means the seat or the phone may not
 * change schedules (the setting, the membership or the approval changed, or the building lets only the residents' app change them): the
 * page asks for `me` again. The part brings its few rules as a constructed sheet (an imported .css would merge into the main bundle's
 * stylesheet) and imports only modules of the entry, so it stays one chunk of its own.
 * TENANTS-COMMITTEE-ITEMS-PICKED-BUILDING-2760: the values are those of the building the member picked (committee-mode.ts hands it over):
 * every request names it (`X-Gate-Committee`), another building starts with nothing of the previous one, and a 404 is weighed by that
 * building's own seat in `me`.
 */
import type { Failure, Result } from './api';
import { h, icon, ICONS } from './dom';
import { requestId } from './inquiries-logic';
import type { SectionCtx } from './registry';
import { dateText, fill, type Lang, type Words } from './text';

/** The words of the part, Hebrew and English side by side (exported for the unit spec). */
export const SCHEDULE_WORDS = {
  title: { he: 'שינוי תזמונים', en: 'Schedule changes' },
  back: { he: 'חזרה', en: 'Back' },
  loading: { he: 'טוען…', en: 'Loading…' },
  failed: { he: 'הנתונים לא נטענו. נסו שוב.', en: 'The data did not load. Try again.' },
  retry: { he: 'לנסות שוב', en: 'Try again' },
  none: { he: 'אין כרגע ערכים שהוועד יכול לשנות', en: 'There is nothing the committee can change now' },
  noneHint: { he: 'ההנהלה קובעת מה אפשר לשנות ובאילו גבולות.', en: 'The management decides what can be changed, and within which bounds.' },
  appOnly: { he: 'שינוי תזמונים אפשרי רק מאפליקציית הדיירים בטלפון.', en: 'Schedules can be changed only from the residents\' app on a phone.' },
  notHere: { he: 'שינוי תזמונים לא זמין כרגע בטלפון הזה.', en: 'Schedule changes are not available on this phone now.' },
  'f.start': { he: 'שעת התחלה', en: 'Start time' },
  'f.stop': { he: 'שעת סיום', en: 'End time' },
  'f.duration': { he: 'משך', en: 'Duration' },
  bound: { he: 'בין {min} ל־{max}, בקפיצות של {step} דקות', en: 'Between {min} and {max}, in steps of {step} minutes' },
  left: { he: 'נשארו היום {n} שינויים', en: '{n} changes left today' },
  leftNone: { he: 'לא נשארו היום שינויים לערך הזה', en: 'No changes left today for this value' },
  less: { he: 'פחות', en: 'Less' },
  more: { he: 'יותר', en: 'More' },
  check: { he: 'לראות לפני שליחה', en: 'Review before sending' },
  review: { he: 'לפני שליחה', en: 'Before sending' },
  fromTo: { he: 'מ־{from} ל־{to}', en: 'From {from} to {to}' },
  waits: { he: 'השינוי ימתין לאישור ההנהלה, ורק אז יבוצע.', en: 'The change waits for the management\'s approval before it happens.' },
  now: { he: 'השינוי יבוצע מיד בתזמון.', en: 'The change is made in the schedule right away.' },
  undoFor: { he: 'אחרי שיבוצע, אפשר להחזיר אותו בתוך {n} שעות.', en: 'Once made, it can be undone within {n} hours.' },
  leftOf: { he: 'נשארו היום {n} מתוך {per}', en: '{n} of {per} left today' },
  send: { he: 'לשלוח', en: 'Send' },
  edit: { he: 'לשנות', en: 'Change' },
  last: { he: 'הבקשה האחרונה', en: 'The last request' },
  'g.pending': { he: 'ממתינה', en: 'Pending' },
  'g.done': { he: 'בוצעה', en: 'Done' },
  'g.failed': { he: 'לא בוצעה', en: 'Not done' },
  'g.unknown': { he: 'לא ידוע', en: 'Unknown' },
  'st.queued': { he: 'בתור לביצוע', en: 'Queued' },
  'st.waiting_approval': { he: 'ממתינה לאישור ההנהלה', en: 'Waiting for the management' },
  'st.applying': { he: 'מתבצעת עכשיו', en: 'Being made now' },
  'st.applied': { he: 'בוצעה', en: 'Made' },
  'st.undone': { he: 'בוצעה והוחזרה', en: 'Made, then undone' },
  'st.declined': { he: 'ההנהלה לא אישרה', en: 'The management did not approve' },
  'st.failed': { he: 'לא בוצעה', en: 'Not made' },
  'st.expired': { he: 'פג תוקף', en: 'Expired' },
  'st.withdrawn': { he: 'בוטלה', en: 'Withdrawn' },
  'st.unknown': { he: 'לא ידוע אם בוצעה. בודקים שוב…', en: 'Not known whether it was made. Checking again…' },
  // the polling reached its cap (review R3): the screen no longer checks by itself
  'st.unknownStill': { he: 'לא ידוע אם בוצעה. אפשר לרענן.', en: 'Not known whether it was made. You can refresh.' },
  'wait.sensitive': { he: 'ערך רגיש: כל שינוי ממתין להנהלה', en: 'A sensitive value: every change waits for the management' },
  'wait.approval_mode': { he: 'בבניין הזה כל שינוי ממתין להנהלה', en: 'In this building every change waits for the management' },
  'wait.step_up': { he: 'ממתינה לאישור של מנהל', en: 'Waiting for a manager to confirm' },
  'wait.disabled': { he: 'התזמון כבוי: כל שינוי ממתין להנהלה', en: 'The schedule is off: every change waits for the management' },
  'fail.seat_lost': { he: 'הטלפון או החברות בוועד כבר לא מאושרים', en: 'The phone or the committee membership is no longer approved' },
  'fail.item_paused': { he: 'ההנהלה השהתה את השינויים', en: 'The management paused changes' },
  'fail.item_gone': { he: 'הערך כבר לא פתוח לשינוי', en: 'The value is no longer open to change' },
  'fail.needs_exposure': { he: 'הערך נעצר. ההנהלה תבדוק אותו.', en: 'The value stopped. The management will check it.' },
  // review R7: what changed on the management's side is the management's to read; the phone says only that it will be checked
  'fail.authority_lost': { he: 'ההנהלה תבדוק את זה.', en: 'The management will check it.' },
  'fail.changed_outside': { he: 'ההנהלה תבדוק את זה.', en: 'The management will check it.' },
  'fail.value_moved': { he: 'הערך השתנה בינתיים', en: 'The value changed meanwhile' },
  'fail.out_of_bound': { he: 'מחוץ לגבולות', en: 'Outside the bounds' },
  'fail.off_step': { he: 'לא בקפיצות שנקבעו', en: 'Not on the set steps' },
  'fail.limited': { he: 'נגמרו השינויים של היום', en: 'Today\'s changes are used up' },
  'fail.refused': { he: 'מערכת התזמונים סירבה', en: 'The schedule system refused' },
  'fail.unavailable': { he: 'מערכת התזמונים לא זמינה כרגע', en: 'The schedule system is not available now' },
  'fail.not_applied': { he: 'השינוי לא נקלט בתזמון', en: 'The change did not take' },
  'fail.invalid': { he: 'הבקשה לא תקינה', en: 'The request is not valid' },
  // row TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750: the executor stopped a change that left a disabled schedule on. RELEASE-2750-TRAIN
  // (the chain review's I3): the schedule's state is the management's to read, like R7's two reasons - the phone says it will be checked
  // (the board keeps "the change stopped: the schedule was left on", tenants/committee-items-words.ts)
  'fail.left_enabled': { he: 'ההנהלה תבדוק את זה.', en: 'The management will check it.' },
  'decline.not_now': { he: 'סיבה: לא עכשיו', en: 'Reason: not now' },
  'decline.out_of_policy': { he: 'סיבה: לא לפי המדיניות', en: 'Reason: against the policy' },
  'decline.safety': { he: 'סיבה: בטיחות', en: 'Reason: safety' },
  'decline.other': { he: 'סיבה: אחרת', en: 'Reason: other' },
  'expired.not_approved': { he: 'לא אושרה בתוך 24 שעות', en: 'Not approved within 24 hours' },
  'expired.needs_exposure': { he: 'הערך נעצר לפני הביצוע', en: 'The value stopped before it was made' },
  'withdrawn.by_member': { he: 'הוועד ביטל את הבקשה', en: 'The committee withdrew the request' },
  'withdrawn.item_withdrawn': { he: 'הערך הוסר', en: 'The value was removed' },
  paused: { he: 'ההנהלה השהתה זמנית את השינויים בערך הזה.', en: 'The management has paused changes to this value for now.' },
  stopped: { he: 'הערך נעצר כי התזמון השתנה. ההנהלה תבדוק אותו.', en: 'The value stopped because the schedule changed. The management will check it.' },
  withdraw: { he: 'לבטל את הבקשה', en: 'Withdraw the request' },
  withdrawYes: { he: 'כן, לבטל', en: 'Yes, withdraw' },
  cancel: { he: 'לא', en: 'No' },
  undo: { he: 'להחזיר ל־{to}', en: 'Undo to {to}' },
  undoUntil: { he: 'אפשר להחזיר עד {until}', en: 'Can be undone until {until}' },
  'r.item_paused': { he: 'ההנהלה השהתה את השינויים בערך הזה.', en: 'The management paused changes to this value.' },
  'r.item_stopped': { he: 'הערך נעצר. ההנהלה תבדוק אותו.', en: 'The value stopped. The management will check it.' },
  'r.change_pending': { he: 'כבר יש בקשה פתוחה לערך הזה.', en: 'There is already an open request for this value.' },
  'r.value_moved': { he: 'הערך השתנה בינתיים. הנתונים נטענו מחדש.', en: 'The value changed meanwhile. The data was reloaded.' },
  'r.limited': { he: 'נגמרו השינויים של היום לערך הזה.', en: 'Today\'s changes for this value are used up.' },
  'r.no_undo': { he: 'אי אפשר להחזיר את השינוי הזה עכשיו.', en: 'This change cannot be undone now.' },
  'r.bound': { he: 'הערך מחוץ לגבולות שנקבעו.', en: 'The value is outside the set bounds.' },
  error: { he: 'הפעולה לא הצליחה. נסו שוב.', en: 'That did not work. Try again.' },
  refresh: { he: 'לרענן', en: 'Refresh' },
  unavailable: { he: 'לא זמין', en: 'Not available' },
  page: { he: '{n} מתוך {of}', en: '{n} of {of}' },
  prev: { he: 'הקודם', en: 'Previous' },
  next: { he: 'הבא', en: 'Next' },
  hours: { he: '{h}:{m} שעות', en: '{h}:{m} hours' },
  minutes: { he: '{m} דקות', en: '{m} minutes' },
} satisfies Record<string, Words>;
const W = SCHEDULE_WORDS;
type Key = keyof typeof W;
/** the stepper's two drawn icons (24 x 24 outline, the page's own icon style; kept here, out of the entry's icon table) */
const PLUS = 'M12 5v14M5 12h14';
const MINUS = 'M5 12h14';

// ---------------------------------------------------------------- the gate's answers (gate_committee_items.py)

type State = 'queued' | 'waiting_approval' | 'applying' | 'applied' | 'declined' | 'failed' | 'undone' | 'expired' | 'withdrawn' | 'unknown';
interface Change { id: string; kind: 'change' | 'undo'; state: State; from: number; to: number; requested_at: string; by_committee: boolean; reason?: string; wait_reason?: string }
interface Item {
  id: string; name_he: string; name_en: string; field: string; kind: 'time' | 'duration'; value: number; min: number; max: number;
  step: number; state: string; needs_approval: boolean; left_today: number; change: Change | null; undo: { change_id: string; to: number; until: string | null } | null;
}
interface Answer { items: Item[]; per_day: number; undo_hours: number }

/** A request nothing has finished yet: no new one may be asked for. */
const OPEN: readonly string[] = ['queued', 'waiting_approval', 'applying', 'unknown'];
/** Being carried out: the screen asks the gate again (a manager's decision is not polled). */
const MOVING: readonly string[] = ['queued', 'applying', 'unknown'];

interface Stepping { value: number; min: number; max: number; step: number }
/** The next value up or down the bound's grid (min, min + step, ... max) from `at`; null past an end. */
export function nextValue(b: Stepping, at: number, dir: 1 | -1): number | null {
  const k = (at - b.min) / b.step;
  const v = b.min + (dir > 0 ? Math.floor(k) + 1 : Math.ceil(k) - 1) * b.step;
  return v < b.min || v > b.max ? null : v;
}

interface Askable extends Stepping { state: string; left_today: number; change: { state: string } | null }
/** A value may be asked for only on an active item, with no request open, a change left today, a new value on the grid. */
export function mayAsk(it: Askable, to: number): boolean {
  return it.state === 'active' && !(it.change && OPEN.includes(it.change.state)) && it.left_today > 0 && to !== it.value
    && to >= it.min && to <= it.max && (to - it.min) % it.step === 0;
}

export type Group = 'pending' | 'done' | 'failed' | 'unknown';
export function phoneGroup(s: string): Group {
  if (s === 'queued' || s === 'waiting_approval' || s === 'applying') return 'pending';
  if (s === 'applied' || s === 'undone') return 'done';
  return s === 'unknown' ? 'unknown' : 'failed';
}

export const polling = (items: readonly { change: { state: string } | null }[]): boolean =>
  items.some((i) => !!i.change && MOVING.includes(i.change.state));

/** The reads after the one a screen starts with (45 x 4 s: three minutes, the gate's own hold for an unclear outcome). */
export const POLL_CAP = 45;
export const POLL_MS = 4000;
const POLL_SLOWEST = 30_000;
interface PollState { moving: boolean; shown: boolean; reads: number; fails: number }
/** Review R3: whether, and in how long, the gate is asked again - only while a request is being carried out and the screen is shown, at
 * most POLL_CAP reads (a failed one counts: it is tried again later, twice as late each time, at most 30 s), then a refresh control. */
export function nextPoll(s: PollState): number | 'idle' | 'hidden' | 'cap' {
  if (!s.moving) return 'idle';
  if (!s.shown) return 'hidden';
  if (s.reads >= POLL_CAP) return 'cap';
  return Math.min(POLL_MS * 2 ** s.fails, POLL_SLOWEST);
}

const FIELDS: readonly string[] = ['start', 'stop', 'duration'];
/** Review R4: a field this part has words and a stepper for; any other (a newer server's) reads "not available", without a stepper. */
export const fieldKnown = (f: string): boolean => FIELDS.includes(f);

/** A value as people read it: a 24 h clock (the end of the day 24:00), or a duration in hours and minutes. */
export function valueText(kind: 'time' | 'duration', v: number, lang: Lang): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const hh = Math.floor(v / 60);
  if (kind === 'time') return `${pad(hh)}:${pad(v % 60)}`;
  const w = hh ? W.hours : W.minutes;
  return fill(lang === 'en' ? w.en : w.he, { h: hh, m: hh ? pad(v % 60) : v });
}

// ---------------------------------------------------------------- the part's own state (never saved)

const CSS = `.cs-value{display:flex;align-items:center;justify-content:space-between;gap:.75rem}
.cs-value b{font-size:2.25rem;font-weight:800;font-variant-numeric:tabular-nums;letter-spacing:.01em}
.cs-pm{inline-size:3.25rem;min-block-size:3.25rem;padding:0}
.cs-req{display:flex;flex-direction:column;gap:.25rem;padding:.5rem .75rem;border-radius:var(--sw-r-md);background:var(--sw-surface-3);font-size:.875rem}
.cs-req .cs-line{display:flex;align-items:center;justify-content:space-between;gap:.5rem}
.cs-req .num,.cs-big{font-variant-numeric:tabular-nums}.cs-big{font-size:1.5rem;font-weight:800}
.tag[data-group=done]{background:var(--sw-success-soft);color:var(--sw-success)}.tag[data-group=pending]{background:var(--sw-warning-soft);color:var(--sw-warning)}
.tag[data-group=failed]{background:var(--sw-danger-soft);color:var(--sw-danger)}
.cs-meta{display:flex;flex-direction:column;gap:.125rem}
@media (max-height:44em){.card[data-item]{gap:.5rem;padding:.75rem 1rem}.cs-pm{inline-size:2.75rem;min-block-size:2.75rem}.cs-value b{font-size:1.875rem}}`;
let sheet: CSSStyleSheet | null = null;
function adopt(): void {
  try {
    if (!sheet) { sheet = new CSSStyleSheet(); sheet.replaceSync(CSS); }
    if (!document.adoptedStyleSheets.includes(sheet)) document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  } catch {
    // an older engine draws the part with the page's own rules only
  }
}

let owner = '';
/** the building every request names: the picked one; none for an older gate that lists no buildings */
let where: string | undefined;
let data: Answer | null = null;
let loading = false;
let failed = false;
let blocked = false;
let busy = false;
let at = 0;
let screen: 'item' | 'review' = 'item';
let draft: number | null = null;
let confirmWithdraw = false;
let notice: { key: Key; ok: boolean } | null = null;
/** reads since the screen's own read; failed reads in a row; the cap was reached while a request still moves */
let reads = 0;
let fails = 0;
let capped = false;
let timer: ReturnType<typeof setTimeout> | undefined;
let epoch = 0;
/** a 404 is being checked: `me` still says the seat may change schedules, so the next 404 is this phone's (the building's rule) */
let probing = false;
let goHome: (() => void) | null = null;

function reset(): void {
  epoch++;
  clearTimeout(timer);
  data = null;
  loading = failed = blocked = busy = confirmWithdraw = probing = capped = false;
  at = reads = fails = 0;
  screen = 'item';
  draft = null;
  notice = null;
}

const say = (ctx: SectionCtx, key: Key, vars: Record<string, string | number> = {}): string => fill(ctx.t(W[key]), vars);
const has = (key: string): key is Key => Object.prototype.hasOwnProperty.call(W, key);

/** A read of the items. A screen's own read (not `quiet`: opening it, coming back to it, the refresh control, after a request) starts
 * the polling count again; a quiet one is the polling's. */
function fetchItems(ctx: SectionCtx, quiet = false): void {
  if (loading) return;
  loading = true;
  if (!quiet) { failed = capped = false; reads = fails = 0; }
  const e = epoch;
  void ctx.api.get<Answer>('c/items', where).then((r) => {
    if (e !== epoch) return;
    loading = false;
    if (r.ok) {
      probing = false;
      fails = 0;
      // the value on the screen is known by its id: one opened or removed meanwhile moves the places (REVIEW-FIX-2760, finding 7)
      const was = data?.items[at]?.id;
      data = r.value;
      const i = data.items.findIndex((x) => x.id === was);
      if (was && i < 0) { draft = null; confirmWithdraw = false; screen = 'item'; }
      at = i < 0 ? Math.min(at, Math.max(0, data.items.length - 1)) : i;
      const it = data.items[at];
      if (it && draft !== null && !mayAsk(it, draft) && screen === 'item') draft = null;
      poll(ctx);
    } else if (!lost(ctx, r.failure)) {
      if (!quiet) failed = true;
      fails++; // the connection dropped for a moment, say: the polling goes on, later (review R3)
      poll(ctx);
    }
    ctx.rerender();
  });
}

const moving = (): boolean => !!data && polling(data.items);
/** The schedules screen is what the person sees now: the page is not hidden and the committee tab shows it. */
const shownNow = (): boolean => !document.hidden && !!document.querySelector('[data-screen="committee"][data-view="items"]');

/** While a request is being carried out, the gate is asked again (nextPoll: every four seconds, at most POLL_CAP reads), and only while
 * the screen is shown - checked when the timer fires; coming back to the screen or to the page reads again (renderSchedules, watch). */
function poll(ctx: SectionCtx): void {
  clearTimeout(timer);
  const wait = nextPoll({ moving: moving(), shown: true, reads, fails });
  capped = wait === 'cap';
  if (typeof wait !== 'number') return;
  const e = epoch;
  timer = setTimeout(() => {
    if (e !== epoch) return;
    if (typeof nextPoll({ moving: moving(), shown: shownNow(), reads, fails }) !== 'number') return;
    reads++;
    fetchItems(ctx, true);
  }, wait);
}

let live: SectionCtx | null = null;
let watching = false;
/** TENANTS-COMMITTEE-SCHEDULES-RESET-2750 (review R10): committee mode's own reset calls this one function, so after a sign-out, an ended
 * device or another building nothing of the previous person stays here - no list, no draft, no polling timer, no page context. */
export function resetSchedules(): void {
  owner = '';
  where = undefined;
  live = null;
  goHome = null;
  reset();
}
/** The page shown again (the phone unlocked, the app brought back): the schedules screen, if it is the one shown, reads the gate again. */
function watch(ctx: SectionCtx): void {
  live = ctx;
  if (watching) return;
  watching = true;
  document.addEventListener('visibilitychange', () => {
    if (live && data && !loading && !blocked && shownNow()) fetchItems(live);
  });
}

/** A 404: the seat or this phone may not change schedules now - ask for `me` again; a seat that still may is a phone the building does
 * not let change schedules (only the residents' app, say). */
function lost(ctx: SectionCtx, f: Failure): boolean {
  if (f.status !== 404) return false;
  if (probing) { probing = false; blocked = true; return true; }
  const e = epoch;
  void ctx.refreshMe().finally(() => {
    if (e !== epoch) return;
    const me = ctx.me.committee;
    const seat = where ? me?.buildings?.find((b) => b.id === where) : me; // the picked building's seat, never another one's powers
    if (seat && seat.state === 'on' && seat.can.schedules) { probing = true; fetchItems(ctx); } // an item gone, or this phone: ask once more
    else goHome?.(); // the seat may no longer change schedules: committee mode draws what `me` says now
    ctx.rerender();
  });
  return true;
}

/** A request to the gate; its answer is read again from the gate (the request block says its state: a status region). */
async function write(ctx: SectionCtx, item: Item, action: 'value' | 'undo' | 'withdraw', body: Record<string, unknown> = {}): Promise<void> {
  if (busy) return;
  busy = true;
  notice = null;
  ctx.rerender();
  const e = epoch;
  const r: Result<unknown> = await ctx.api.send('POST', `c/items/${item.id}/${action}`, { client_request_id: requestId(), ...body }, where);
  if (e !== epoch) return;
  busy = false;
  confirmWithdraw = false;
  if (r.ok) {
    draft = null;
    screen = 'item';
    fetchItems(ctx); // read again: the request's state comes from the gate
  } else if (!lost(ctx, r.failure)) {
    const c = r.failure.code;
    const key = `r.${c}`;
    notice = { key: has(key) ? key : c === 'out_of_bound' || c === 'off_step' || c === 'no_change' ? 'r.bound' : 'error', ok: false };
    if (c === 'value_moved' || c === 'change_pending' || c === 'item_paused' || c === 'item_stopped') { draft = null; screen = 'item'; }
    fetchItems(ctx);
  }
  ctx.rerender();
}

// ---------------------------------------------------------------- the screens

function bar(ctx: SectionCtx, title: string, back: () => void): HTMLElement {
  return h('div', { class: 'cm-bar' }, h('h2', { class: 'cm-one grow', attrs: { tabindex: -1 } }, title),
    h('button', { class: 'btn back soft', attrs: { type: 'button', 'data-action': 'back' }, on: { click: back } }, icon(ICONS.back, 'ic flip'), say(ctx, 'back')));
}

function shown(ctx: SectionCtx): HTMLElement | null {
  return notice ? h('p', { class: notice.ok ? 'note' : 'refusal', attrs: { role: 'status' } }, say(ctx, notice.key)) : null;
}

/** The request's reason in words: why it waits, why it was declined, expired, withdrawn or failed (nothing for the other states). A
 * request that waited for a manager ends `expired` also when something changed before the approval: the words of a failed one. */
function reasonOf(ctx: SectionCtx, ch: Change): string {
  const pre = ({ waiting_approval: 'wait', declined: 'decline', expired: 'expired', withdrawn: 'withdrawn', failed: 'fail' } as Record<string, string>)[ch.state];
  const word = (ch.state === 'waiting_approval' ? ch.wait_reason : ch.reason) ?? '';
  const key = pre ? [`${pre}.${word}`, ...(pre === 'expired' ? [`fail.${word}`] : [])].find(has) : undefined;
  return key ? say(ctx, key) : '';
}

function requestBlock(ctx: SectionCtx, it: Item): HTMLElement | null {
  const ch = it.change;
  if (!ch) return null;
  const g = phoneGroup(ch.state);
  const why = reasonOf(ctx, ch);
  const st = capped && ch.state === 'unknown' ? 'st.unknownStill' : `st.${ch.state}`;
  const word = say(ctx, `g.${g}` as Key);
  const exact = has(st) ? say(ctx, st) : word; // a state the part has no words for: the group's word only (review R4)
  return h('div', { class: 'cs-req', attrs: { 'data-request': ch.state, 'data-group': g, role: 'status', 'aria-label': say(ctx, 'last') } },
    h('div', { class: 'cs-line' }, h('b', { class: 'num' }, say(ctx, 'fromTo', { from: valueText(it.kind, ch.from, ctx.lang), to: valueText(it.kind, ch.to, ctx.lang) })),
      h('span', { class: 'tag', attrs: { 'data-group': g } }, word)),
    exact !== word ? h('small', null, exact) : null,
    why ? h('small', null, why) : null);
}

function actions(ctx: SectionCtx, it: Item): HTMLElement | null {
  const ch = it.change;
  const target = draft ?? it.value;
  // the polling reached its cap while this request is still being carried out: the person asks for the next read (review R3)
  const refresh = capped && ch && MOVING.includes(ch.state)
    ? h('button', { class: 'btn soft', attrs: { type: 'button', 'data-action': 'refresh', disabled: loading }, on: { click: () => fetchItems(ctx) } }, say(ctx, 'refresh'))
    : null;
  if (it.state === 'active' && ch && ch.by_committee && (ch.state === 'queued' || ch.state === 'waiting_approval')) {
    return h('div', { class: 'two-step' }, confirmWithdraw ? null : refresh, ...(confirmWithdraw
      ? [h('button', { class: 'btn small danger', attrs: { type: 'button', 'data-action': 'withdraw-confirm', disabled: busy }, on: { click: () => void write(ctx, it, 'withdraw') } }, say(ctx, 'withdrawYes')),
        h('button', { class: 'btn small soft', attrs: { type: 'button', 'data-action': 'withdraw-cancel' }, on: { click: () => { confirmWithdraw = false; ctx.rerender(); } } }, say(ctx, 'cancel'))]
      : [h('button', { class: 'btn small soft', attrs: { type: 'button', 'data-action': 'withdraw' }, on: { click: () => { confirmWithdraw = true; ctx.rerender(); } } }, say(ctx, 'withdraw'))]));
  }
  if (refresh) return refresh;
  const ask = h('button', { class: 'btn', attrs: { type: 'button', 'data-action': 'check', disabled: busy || !mayAsk(it, target) }, on: { click: () => { screen = 'review'; notice = null; ctx.rerender(); } } }, say(ctx, 'check'));
  if (it.undo && draft === null) {
    return h('button', { class: 'btn soft', attrs: { type: 'button', 'data-action': 'undo', disabled: busy },
      on: { click: () => void write(ctx, it, 'undo') } }, say(ctx, 'undo', { to: valueText(it.kind, it.undo.to, ctx.lang) }));
  }
  return ask;
}

function stepper(ctx: SectionCtx, it: Item): HTMLElement {
  const target = draft ?? it.value;
  const open = it.state === 'active' && !(it.change && OPEN.includes(it.change.state)) && it.left_today > 0;
  const move = (dir: 1 | -1) => (): void => {
    const v = nextValue(it, target, dir);
    if (v === null) return;
    draft = v === it.value ? null : v;
    notice = null;
    ctx.rerender();
  };
  const pm = (dir: 1 | -1) => h('button', {
    class: 'btn soft cs-pm', attrs: { type: 'button', 'data-action': dir > 0 ? 'more' : 'less', 'aria-label': say(ctx, dir > 0 ? 'more' : 'less'),
      disabled: busy || !open || nextValue(it, target, dir) === null }, on: { click: move(dir) },
  }, icon(dir > 0 ? PLUS : MINUS));
  return h('div', { class: 'cs-value' }, pm(-1), h('b', { attrs: { 'data-value': String(target), 'aria-live': 'polite' } }, valueText(it.kind, target, ctx.lang)), pm(1));
}

function itemScreen(ctx: SectionCtx, home: () => void): (Node | null)[] {
  const top = bar(ctx, say(ctx, 'title'), home);
  if (!data) return [top, failed ? h('div', { class: 'stack' }, h('p', { class: 'refusal' }, say(ctx, 'failed')),
    h('button', { class: 'btn soft', attrs: { type: 'button', 'data-action': 'retry' }, on: { click: () => fetchItems(ctx) } }, say(ctx, 'retry')))
    : h('p', { class: 'hint' }, say(ctx, 'loading'))];
  if (!data.items.length) return [top, h('div', { class: 'empty' }, icon(ICONS.clock, 'ic big'), h('h2', null, say(ctx, 'none')), h('p', null, say(ctx, 'noneHint')))];
  const it = data.items[at];
  const name = ctx.lang === 'en' && it.name_en ? it.name_en : it.name_he;
  const pages = data.items.length;
  const turn = (n: number) => (): void => { at = n; draft = null; confirmWithdraw = false; notice = null; ctx.rerender(); };
  const pager = pages > 1 ? h('div', { class: 'cm-bar' },
    h('button', { class: 'btn small soft', attrs: { type: 'button', 'data-action': 'prev', disabled: at === 0 }, on: { click: turn(at - 1) } }, say(ctx, 'prev')),
    h('small', null, say(ctx, 'page', { n: at + 1, of: pages })),
    h('button', { class: 'btn small soft', attrs: { type: 'button', 'data-action': 'next', disabled: at >= pages - 1 }, on: { click: turn(at + 1) } }, say(ctx, 'next'))) : null;
  if (!fieldKnown(it.field) || (it.kind !== 'time' && it.kind !== 'duration')) {
    // a value of a newer server's kind (review R4): its name and "not available" - no stepper, no request, nothing to press
    return [top, h('div', { class: 'card', attrs: { 'data-item': it.id, 'data-state': it.state, 'data-key': it.id } },
      h('div', { class: 'card-head' }, icon(ICONS.clock), h('span', { class: 'grow' }, h('b', { class: 'cm-one' }, name))),
      h('p', { class: 'hint', attrs: { 'data-value': '' } }, say(ctx, 'unavailable'))), pager];
  }
  const note = it.state === 'paused' ? say(ctx, 'paused') : it.state !== 'active' ? say(ctx, 'stopped') : '';
  const left = it.left_today > 0 ? say(ctx, 'left', { n: it.left_today }) : say(ctx, 'leftNone');
  const card = h('div', { class: 'card', attrs: { 'data-item': it.id, 'data-state': it.state, 'data-key': it.id } },
    h('div', { class: 'card-head' }, icon(ICONS.clock), h('span', { class: 'grow' }, h('b', { class: 'cm-one' }, name), h('small', { class: 'cm-one' }, say(ctx, `f.${it.field}` as Key)))),
    stepper(ctx, it),
    h('div', { class: 'cs-meta' },
      h('small', { class: 'num' }, say(ctx, 'bound', { min: valueText(it.kind, it.min, ctx.lang), max: valueText(it.kind, it.max, ctx.lang), step: it.step })),
      note ? h('p', { class: 'note' }, note) : h('small', null, it.undo?.until && draft === null ? say(ctx, 'undoUntil', { until: dateText(ctx.lang, it.undo.until, true) }) : left)));
  return [top, card, shown(ctx) ?? requestBlock(ctx, it), it.state === 'active' ? actions(ctx, it) : null, pager];
}

function reviewScreen(ctx: SectionCtx, whereLine: Node | null): (Node | null)[] {
  const it = data?.items[at];
  const back = (): void => { screen = 'item'; notice = null; ctx.rerender(); };
  if (!it || draft === null) { screen = 'item'; return [bar(ctx, say(ctx, 'review'), back), h('p', { class: 'hint' }, say(ctx, 'loading'))]; }
  const to = draft;
  const name = ctx.lang === 'en' && it.name_en ? it.name_en : it.name_he;
  const card = h('div', { class: 'card', attrs: { 'data-review': it.id } },
    h('div', { class: 'card-head' }, icon(ICONS.clock), h('b', { class: 'cm-one' }, name)), whereLine,
    h('p', { class: 'cs-big', attrs: { 'data-from-to': `${it.value}-${to}` } }, say(ctx, 'fromTo', { from: valueText(it.kind, it.value, ctx.lang), to: valueText(it.kind, to, ctx.lang) })),
    h('p', { attrs: { 'data-approval': it.needs_approval ? 'waits' : 'now' } }, say(ctx, it.needs_approval ? 'waits' : 'now')),
    data && data.undo_hours ? h('p', null, say(ctx, 'undoFor', { n: data.undo_hours })) : null,
    h('small', null, say(ctx, 'leftOf', { n: it.left_today, per: data?.per_day ?? it.left_today })));
  return [bar(ctx, say(ctx, 'review'), back), card, shown(ctx), h('div', { class: 'two-step' },
    h('button', { class: 'btn', attrs: { type: 'button', 'data-action': 'send', disabled: busy }, on: { click: () => void write(ctx, it, 'value', { from: it.value, to }) } }, say(ctx, 'send')),
    h('button', { class: 'btn soft', attrs: { type: 'button', 'data-action': 'edit' }, on: { click: back } }, say(ctx, 'edit')))];
}

/** The part's screens inside the committee tab (committee mode draws the section around them; `home` returns to the committee home;
 * `building`: the picked building; `whereLine`: its line for the review, as on the committee's other reviews - null for a member of one
 * building). Another person or another building starts anew. */
export function renderSchedules(ctx: SectionCtx, home: () => void, building?: string, whereLine: Node | null = null): (Node | null)[] {
  adopt();
  const id = `${ctx.generation}:${ctx.me.device.id}:${building ?? ''}`;
  if (id !== owner) { owner = id; where = building; reset(); }
  const leave = (): void => { reset(); home(); };
  goHome = leave;
  if (blocked) {
    return [bar(ctx, say(ctx, 'title'), leave), h('p', { class: 'note', attrs: { 'data-schedules-blocked': ctx.me.device.kind } },
      icon(ICONS.shield), say(ctx, ctx.me.device.kind === 'browser' ? 'appOnly' : 'notHere'))];
  }
  watch(ctx);
  if (!data && !loading && !failed) fetchItems(ctx);
  // coming back to the screen (from another tab of the page, or back online): the old screen is still in the document while
  // the new one is drawn, so a screen that is not there yet is one being entered - read again (review R3)
  else if (data && !loading && !document.querySelector('[data-screen="committee"][data-view="items"]')) fetchItems(ctx);
  return screen === 'review' ? reviewScreen(ctx, whereLine) : itemScreen(ctx, leave);
}
