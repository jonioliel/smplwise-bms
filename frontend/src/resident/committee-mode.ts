/**
 * TENANTS-COMMITTEE-MODE-2740: committee mode on the residents' page - a part of its own, loaded by section-committee.ts with a dynamic
 * import only for a committee member's phone (design docs/changes/CR-TENANTS-1B-2740.md sections 5.2 and 8; the gate routes:
 * services/tenants/gate_committee.py under `api/c/`).
 *  - home: the building's new and open inquiries to the committee, "I paid" reports waiting, messages left today;
 *  - inquiries: five to a screen (the member's own unit's are marked and have no actions), one conversation two messages at a time,
 *    an answer (the resident reads "the committee", never the member's name), closing it;
 *  - payments: the open demands, a period's rows five to a screen (reported first), approving a report (how it was paid and a reference,
 *    as at the computer) or sending it back;
 *  - a message to the whole building: a title and a text, a preview of who gets it (counts only), then a second press. Never urgent,
 *    never to part of the building, within the building's daily cap.
 * Every screen fits 360 x 640 without scrolling: short lists with pages, clamped texts. Nothing here is saved on the phone (no
 * `ctx.saved`, no queued write): committee mode needs a connection, and a decision sent late would act on stale state. Every answer is
 * read again from the gate when a screen opens; a 404 means the seat closed (the membership, the approval or the setting changed), and
 * the page asks for `me` again, which takes the tab away. The part brings its own few rules as a constructed sheet: an imported .css
 * would merge into the main bundle's stylesheet (cssCodeSplit false).
 * TENANTS-COMMITTEE-MODE-REDRAW-2750: the tab draws into ONE section that it keeps. A gate answer, a notice or a pressed control draws
 * the screen again and patches that section (committee-patch.ts): only what changed in the data changes on the screen, the page's
 * frame is not drawn again, and a node that stays keeps the focus and the press under the finger. Another screen is drawn anew. A read
 * again after a refused write keeps the screen's data on it until the gate answers; an open confirm step is the part's state, not the
 * drawing's, so an answer that lands while it is open leaves it open.
 */
import type { Failure, Result } from './api';
import { patch } from './committee-patch';
import { h, icon, ICONS } from './dom';
import { requestId } from './inquiries-logic';
import type { SectionCtx } from './registry';
import { moneyOf, PAY_WORDS } from './section-payments';
import { dateText, fill, type Words } from './text';

/** The words of committee mode, Hebrew and English side by side (exported for the unit spec). */
export const COMMITTEE_WORDS = {
  title: { he: 'מצב ועד', en: 'Committee mode' },
  offline: { he: 'מצב ועד צריך חיבור. שום דבר ממנו לא נשמר בטלפון.', en: 'Committee mode needs a connection. Nothing of it is kept on this phone.' },
  ask: { he: 'הטלפון הזה עוד לא אושר למצב ועד', en: 'This phone is not approved for committee mode yet' },
  askBody: { he: 'ההנהלה מאשרת כל טלפון פעם אחת. אחרי האישור יופיעו כאן הפניות, הדיווחים וההודעות.', en: 'The management approves each phone once. After that, the inquiries, reports and messages appear here.' },
  askBtn: { he: 'לבקש אישור מההנהלה', en: 'Ask the management' },
  pending: { he: 'הבקשה נשלחה וממתינה לאישור ההנהלה', en: 'Your request is waiting for the management' },
  check: { he: 'לבדוק שוב', en: 'Check again' },
  gone: { he: 'מצב ועד לא זמין כרגע בטלפון הזה', en: 'Committee mode is not available on this phone now' },
  loading: { he: 'טוען…', en: 'Loading…' },
  failed: { he: 'הנתונים לא נטענו. נסו שוב.', en: 'The data did not load. Try again.' },
  retry: { he: 'לנסות שוב', en: 'Try again' },
  back: { he: 'חזרה', en: 'Back' },
  inquiries: { he: 'פניות לוועד', en: 'Inquiries to the committee' },
  inqLine: { he: '{new} חדשות · {open} פתוחות', en: '{new} new · {open} open' },
  reports: { he: 'דיווחי "שילמתי"', en: '"I paid" reports' },
  repLine: { he: '{n} ממתינים לאישור', en: '{n} waiting for approval' },
  message: { he: 'הודעה לכל הבניין', en: 'A message to the whole building' },
  msgLine: { he: 'נשארו היום {left} מתוך {per}', en: '{left} of {per} left today' },
  noInq: { he: 'אין פניות פתוחות לוועד', en: 'No open inquiries to the committee' },
  own: { he: 'שלכם', en: 'Yours' },
  ownInq: { he: 'זו פנייה של הדירה שלכם: חבר ועד אחר או ההנהלה יטפלו בה.', en: 'This is your own unit\'s inquiry: another member or the management will handle it.' },
  'st.new': { he: 'חדשה', en: 'New' },
  'st.open': { he: 'נקראה', en: 'Read' },
  'st.answered': { he: 'נענתה', en: 'Answered' },
  'st.closed': { he: 'סגורה', en: 'Closed' },
  unit: { he: 'דירה {unit}', en: 'Apt {unit}' },
  page: { he: '{n} מתוך {of}', en: '{n} of {of}' },
  prev: { he: 'הקודם', en: 'Previous' },
  next: { he: 'הבא', en: 'Next' },
  resident: { he: 'הדייר', en: 'Resident' },
  committee: { he: 'הוועד', en: 'The committee' },
  mine: { he: 'אתם', en: 'You' },
  reply: { he: 'לענות', en: 'Reply' },
  close: { he: 'לסגור את הפנייה', en: 'Close the inquiry' },
  closeYes: { he: 'כן, לסגור', en: 'Yes, close it' },
  cancel: { he: 'ביטול', en: 'Cancel' },
  answer: { he: 'התשובה שלכם', en: 'Your answer' },
  answerHint: { he: 'הדייר יראה "הוועד", בלי השם שלכם.', en: 'The resident sees "the committee", not your name.' },
  send: { he: 'שליחה', en: 'Send' },
  writeAnswer: { he: 'כתבו תשובה.', en: 'Write an answer.' },
  moved: { he: 'הפריט השתנה בינתיים. הנתונים נטענו מחדש.', en: 'It changed meanwhile. The data was reloaded.' },
  isClosed: { he: 'הפנייה סגורה.', en: 'The inquiry is closed.' },
  charges: { he: 'דרישות תשלום', en: 'Payment requests' },
  noCharges: { he: 'אין דרישות תשלום פתוחות', en: 'No open payment requests' },
  chargeLine: { he: '{reported} ממתינים · {paid} שולמו מתוך {total}', en: '{reported} waiting · {paid} of {total} paid' },
  reportedVia: { he: 'דווח: {means}', en: 'Reported: {means}' },
  approve: { he: 'לאשר את התשלום', en: 'Approve the payment' },
  sendBack: { he: 'להחזיר ל"לא שולם"', en: 'Send back to unpaid' },
  sendBackYes: { he: 'כן, להחזיר', en: 'Yes, send it back' },
  how: { he: 'איך שולם', en: 'How it was paid' },
  ref: { he: 'אסמכתא (מספר קבלה, תאריך העברה)', en: 'Reference (receipt number, transfer date)' },
  refHint: { he: 'בלי מספרי כרטיס או חשבון.', en: 'No card or account numbers.' },
  refMissing: { he: 'בחרו איך שולם וכתבו אסמכתא.', en: 'Choose how it was paid and write a reference.' },
  refRefused: { he: 'האסמכתא לא נשמרה: היא ארוכה מדי או נראית כמו מספר כרטיס או חשבון.', en: 'The reference was not saved: it is too long or looks like a card or account number.' },
  ownPay: { he: 'זו הדירה שלכם: גזבר אחר או ההנהלה יאשרו.', en: 'This is your own unit: another treasurer or the management will approve it.' },
  handled: { he: 'הדיווח כבר טופל.', en: 'This report was already handled.' },
  approved: { he: 'התשלום אושר.', en: 'The payment was approved.' },
  wasReset: { he: 'הדיווח הוחזר ל"לא שולם".', en: 'The report was sent back to unpaid.' },
  msgLead: { he: 'ההודעה תגיע לכל דיירי הבניין, בלי סימון דחוף.', en: 'The message reaches every resident of the building, never as urgent.' },
  msgTitle: { he: 'כותרת', en: 'Title' },
  msgBody: { he: 'תוכן (רשות)', en: 'Text (optional)' },
  writeTitle: { he: 'כתבו כותרת.', en: 'Write a title.' },
  preview: { he: 'לראות למי זה יגיע', en: 'See who gets it' },
  reach: { he: 'תגיע ל-{people} אנשים ב-{units} דירות', en: 'Reaches {people} people in {units} units' },
  channels: { he: 'באפליקציה {app} · בוואטסאפ {wa}', en: 'In the app {app} · By WhatsApp {wa}' },
  notReached: { he: 'לא יקבלו: {n}', en: 'Will not get it: {n}' },
  sendTo: { he: 'לשלוח ל-{people}', en: 'Send to {people}' },
  edit: { he: 'לערוך', en: 'Edit' },
  sent: { he: 'ההודעה נשלחה.', en: 'The message was sent.' },
  limit: { he: 'הגעתם למכסת ההודעות של היום.', en: 'Today\'s message limit was reached.' },
  changed: { he: 'מי שיקבל את ההודעה השתנה. בדקו שוב ושלחו.', en: 'Who gets it has changed. Check again and send.' },
  nobody: { he: 'אין בבניין אף אחד לשלוח אליו.', en: 'There is nobody in the building to send to.' },
  again: { he: 'צריך לבדוק שוב למי תגיע ההודעה. לחצו "לראות למי זה יגיע" ושלחו.', en: 'Check again who gets it: press "See who gets it", then send.' },
  links: { he: 'בבניין הזה אין קישורים בהודעה מהטלפון. הסירו את כתובת האינטרנט ונסו שוב.', en: 'This building keeps links out of a message from the phone. Remove the web address and try again.' },
  recent: { he: 'נשלחו לאחרונה', en: 'Sent recently' },
  photo: { he: 'צורפה תמונה', en: 'A photo is attached' },
  error: { he: 'הפעולה לא הצליחה. נסו שוב.', en: 'That did not work. Try again.' },
} satisfies Record<string, Words>;
const W = COMMITTEE_WORDS;
type Key = keyof typeof W;

const CSS = `.cm-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:.5rem}
.cm-row{display:flex;align-items:center;gap:.625rem;inline-size:100%;min-block-size:3.25rem;padding:.375rem .875rem;border-radius:var(--sw-r-lg);background:var(--sw-surface);border:var(--sw-hair) solid var(--sw-border);text-align:start;font-size:.9375rem}
.cm-row .grow{display:flex;flex-direction:column}.cm-row b{font-weight:650}
.cm-one{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cm-clamp{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;overflow-wrap:anywhere;white-space:pre-line}
.cm-msg{display:flex;flex-direction:column;gap:.125rem;inline-size:100%;padding:.5rem .75rem;border-radius:var(--sw-r-md);border:var(--sw-hair) solid var(--sw-border);background:var(--sw-surface-3);text-align:start;font-size:.9375rem}
.cm-msg.us{background:var(--sw-accent-soft)}.cm-msg.full .cm-clamp{-webkit-line-clamp:10}
.cm-bar{display:flex;align-items:center;justify-content:space-between;gap:.5rem;min-block-size:2.75rem}
.cm-bar h2{font-size:1.1875rem;font-weight:800}.cm-bar h2:focus{outline:none}
textarea.field,select.field{font-family:inherit;color:inherit}textarea.field{resize:none}
.cm-field{gap:.375rem}`; /* a label sits closer to its own control than to the one above */
let sheet: CSSStyleSheet | null = null;

function adopt(): void {
  try {
    if (!sheet) {
      sheet = new CSSStyleSheet();
      sheet.replaceSync(CSS);
    }
    if (!document.adoptedStyleSheets.includes(sheet)) document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  } catch {
    // an older engine draws committee mode with the page's own rules only
  }
}

// ---------------------------------------------------------------- the answers of the gate (gate_committee.py)

interface Can { inquiries: boolean; messages: boolean; payments: boolean; schedules: boolean }
interface Home { capacity: string; can: Can; inquiries: { new: number; open: number }; payments: { reported: number } | null; messages: { left: number; per_day: number } | null }
interface Item { id: string; subject: string; unit: string; name: string; state: string; own: boolean; updated_at: string; revision: number }
interface InqPage { page: number; pages: number; open: number; new: number; items: Item[] }
interface Msg { id: string; author: 'resident' | 'committee'; mine: boolean; text: string; at: string; photo: { id: string } | null }
interface Conversation { inquiry: Item; messages: Msg[] }
interface Counts { unpaid: number; late: number; reported: number; paid: number; exempt: number; total: number }
interface Charge { id: string; title: string; amount_minor: number; currency: string; period: string; counts: Counts }
interface Row { id: string; unit: string; state: string; means: string | null; reported_at: string | null; own: boolean; revision: number }
interface RowPage { charge: Charge; page: number; pages: number; rows: Row[] }
interface Preview { people: number; units: number; in_app: number; by_whatsapp: number; not_reached: { reason: string; n: number }[]; token: string; left: number; per_day: number }
interface Sent { id: string; title: string; people: number; at: string; mine: boolean }

type View =
  | { k: 'home' } | { k: 'inq'; page: number } | { k: 'conv'; id: string; page: number } | { k: 'reply'; id: string }
  | { k: 'charges'; page: number } | { k: 'rows'; id: string; page: number } | { k: 'row'; charge: string; page: number; id: string }
  | { k: 'compose' } | { k: 'preview' };

const PAGE = 5;
const MSGS = 2;
const MEANS = ['transfer', 'app', 'cash', 'cheque', 'other'] as const;
/** what a screen draws: nodes, and nothing where a part is absent */
type Parts = (Node | null)[];

let view: View = { k: 'home' };
let owner = '';
/** the current screen's answer; `again`: it is being read again and stays on the screen until the gate answers */
let cache: { key: string; value: unknown; again?: boolean } | null = null;
let loadingKey = '';
let failedKey = '';
let gone = false;
let busy = false;
let notice: { key: Key; ok: boolean } | null = null;
let draft = { title: '', body: '', reply: '', means: '', ref: '' };
let preview: Preview | null = null;
let openMsg = '';
/** the confirm step that is open (closing an inquiry, sending a report back): the part's state, so a drawing never closes it */
let confirming: '' | 'close' | 'reset' = '';
/** a new person or a new sign-in on this page load starts a new epoch: a late answer of the previous one is dropped */
let epoch = 0;
/** the section the tab draws into, kept from one drawing to the next; the screen it shows; the frame's latest context */
let host: HTMLElement | null = null;
let drawn = '';
let frame: SectionCtx | null = null;
/** the control to give the focus back to once the page's frame is drawn; the latest drawing decides which one */
let refocus: Element | null = null;

function reset(): void {
  epoch++;
  view = { k: 'home' };
  cache = null;
  loadingKey = failedKey = openMsg = confirming = drawn = '';
  gone = busy = false;
  notice = null;
  draft = { title: '', body: '', reply: '', means: '', ref: '' };
  preview = null;
  refocus = null;
  host = null; // the next person's tab is a new section: nothing drawn for the previous one is reused
}

function say(ctx: SectionCtx, key: Key, vars: Record<string, string | number> = {}): string {
  return fill(ctx.t(W[key]), vars);
}

/** Another screen: its answer is read again from the gate (turning the page of one conversation keeps the conversation). */
function go(ctx: SectionCtx, next: View, keep = false): void {
  if (keyOf(next) !== keyOf(view)) cache = null;
  view = next;
  confirming = '';
  if (!keep) notice = null;
  ctx.rerender();
  // the pressed control is gone with the old screen: the new screen's title takes the focus (a screen reader hears where it is)
  queueMicrotask(() => host?.querySelector<HTMLElement>('.cm-bar h2')?.focus());
}

function keyOf(v: View): string {
  return v.k === 'conv' ? `conv:${v.id}` : JSON.stringify(v);
}

/** The answer of the current screen, read from the gate when the screen opens (never from the phone's storage). While it is read again
 * the screen keeps the answer it shows; the new one patches only what changed. */
function load<T>(ctx: SectionCtx, path: string): T | null {
  const key = keyOf(view);
  const have = cache?.key === key ? cache : null;
  if (have && !have.again) return have.value as T;
  if (loadingKey !== key && failedKey !== key) {
    loadingKey = key;
    const e = epoch;
    void ctx.api.get<T>(path).then((r) => {
      if (e !== epoch || loadingKey !== key) return;
      loadingKey = '';
      if (r.ok) cache = { key, value: r.value };
      else if (!lost(ctx, r.failure)) failedKey = key;
      ctx.rerender();
    });
  }
  return have ? (have.value as T) : null;
}

/** A 404 from a committee route: the seat closed meanwhile - ask for `me` again (the tab goes away when the phone is no longer a member's). */
function lost(ctx: SectionCtx, f: Failure): boolean {
  if (f.status !== 404) return false;
  gone = true;
  const e = epoch;
  // the same answer for an item that is gone (another building's, deleted) and for a seat that closed: `me` tells which - a phone that is
  // still a member's starts again at the committee home, otherwise the tab is gone
  void ctx.refreshMe().finally(() => {
    if (e !== epoch) return;
    gone = false;
    view = { k: 'home' };
    cache = null;
    ctx.rerender();
  });
  return true;
}

async function write<T>(ctx: SectionCtx, path: string, body: Record<string, unknown>, done: (value: T) => void,
  refused: (f: Failure) => Key | null = () => null): Promise<void> {
  if (busy) return;
  busy = true;
  notice = null;
  ctx.rerender();
  const e = epoch;
  const r: Result<T> = await ctx.api.send<T>('POST', path, body);
  if (e !== epoch) return;
  busy = false;
  if (r.ok) done(r.value);
  else if (!lost(ctx, r.failure)) {
    const key = refused(r.failure) ?? (r.failure.code === 'inquiry_moved' || r.failure.code === 'row_moved' ? 'moved' : 'error');
    notice = { key, ok: false };
    // read again in place: the screen keeps what it shows until the gate answers, then only what changed is drawn
    if (key === 'moved') cache = cache && cache.key === keyOf(view) ? { ...cache, again: true } : null;
  }
  ctx.rerender();
}

// ---------------------------------------------------------------- small parts

function bar(ctx: SectionCtx, title: string, back: View | null): HTMLElement {
  return h('div', { class: 'cm-bar', attrs: { 'data-key': 'bar' } }, h('h2', { class: 'cm-one grow', attrs: { tabindex: -1 } }, title),
    back ? h('button', { class: 'btn back soft', attrs: { type: 'button', 'data-action': 'back' }, on: { click: () => go(ctx, back) } },
      icon(ICONS.back, 'ic flip'), say(ctx, 'back')) : null);
}

function waiting(ctx: SectionCtx): HTMLElement {
  return failedKey === keyOf(view)
    ? h('div', { class: 'stack', attrs: { 'data-key': 'wait' } }, h('p', { class: 'refusal' }, say(ctx, 'failed')),
      h('button', { class: 'btn soft', attrs: { type: 'button', 'data-action': 'retry' }, on: { click: () => { failedKey = ''; ctx.rerender(); } } }, say(ctx, 'retry')))
    : h('p', { class: 'hint', attrs: { 'data-key': 'wait' } }, say(ctx, 'loading'));
}

function shown(ctx: SectionCtx): HTMLElement | null {
  if (!notice) return null;
  return h('p', { class: notice.ok ? 'note' : 'refusal', attrs: { role: 'status', 'data-key': 'notice' } }, say(ctx, notice.key));
}

function pager(ctx: SectionCtx, page: number, pages: number, to: (n: number) => View): HTMLElement | null {
  if (pages <= 1) return null;
  const btn = (n: number, key: Key, action: string) => h('button', {
    class: 'btn small soft', attrs: { type: 'button', 'data-action': action, disabled: n < 0 || n >= pages }, on: { click: () => go(ctx, to(n)) },
  }, say(ctx, key));
  return h('div', { class: 'cm-bar', attrs: { 'data-key': 'pager' } }, btn(page - 1, 'prev', 'prev'), h('small', null, say(ctx, 'page', { n: page + 1, of: pages })), btn(page + 1, 'next', 'next'));
}

/** A row of a list, known by `key` (an item's id) from one drawing to the next. */
function row(action: string, main: string, sub: string, run: () => void, tag?: string, key = action): HTMLElement {
  return h('li', { attrs: { 'data-key': key } }, h('button', { class: 'cm-row', attrs: { type: 'button', 'data-action': action }, on: { click: run } },
    h('span', { class: 'grow' }, h('b', { class: 'cm-one' }, main), h('small', { class: 'cm-one' }, sub)),
    tag ? h('span', { class: 'tag' }, tag) : null));
}

/** A screen's list (one per screen). */
const list = (...items: (Node | null)[]): HTMLElement => h('ul', { class: 'cm-list', attrs: { 'data-key': 'list' } }, ...items);

function field(label: string, input: HTMLElement, hint?: string): HTMLElement {
  return h('label', { class: 'stack cm-field' }, h('span', { class: 'label' }, label), input, hint ? h('span', { class: 'hint' }, hint) : null);
}

// ---------------------------------------------------------------- the screens

function homeView(ctx: SectionCtx): Parts {
  const home = load<Home>(ctx, 'c/home');
  if (!home) return [bar(ctx, say(ctx, 'title'), null), waiting(ctx)];
  const rows = list(
    row('inquiries', say(ctx, 'inquiries'), say(ctx, 'inqLine', home.inquiries), () => go(ctx, { k: 'inq', page: 0 }),
      home.inquiries.new ? String(home.inquiries.new) : undefined),
    home.payments ? row('charges', say(ctx, 'reports'), say(ctx, 'repLine', { n: home.payments.reported }), () => go(ctx, { k: 'charges', page: 0 }),
      home.payments.reported ? String(home.payments.reported) : undefined) : null,
    home.messages ? row('message', say(ctx, 'message'), say(ctx, 'msgLine', { left: home.messages.left, per: home.messages.per_day }),
      () => go(ctx, { k: 'compose' })) : null);
  return [bar(ctx, say(ctx, 'title'), null), shown(ctx), rows];
}

function inquiriesView(ctx: SectionCtx, page: number): Parts {
  const data = load<InqPage>(ctx, page ? `c/inquiries/page/${page}` : 'c/inquiries');
  const top = bar(ctx, say(ctx, 'inquiries'), { k: 'home' });
  if (!data) return [top, waiting(ctx)];
  if (!data.items.length) return [top, h('div', { class: 'empty', attrs: { 'data-key': 'empty' } }, icon(ICONS.inbox, 'ic big'), h('h2', null, say(ctx, 'noInq')))];
  return [top, list(...data.items.map((i) => row('open', i.subject,
    [say(ctx, 'unit', { unit: i.unit }), i.name, say(ctx, `st.${i.state}` as Key)].filter(Boolean).join(' · '),
    () => go(ctx, { k: 'conv', id: i.id, page: -1 }), i.own ? say(ctx, 'own') : undefined, i.id))),
  pager(ctx, data.page, data.pages, (n) => ({ k: 'inq', page: n }))];
}

function conversationView(ctx: SectionCtx, id: string, page: number): Parts {
  const data = load<Conversation>(ctx, `c/inquiries/${id}`);
  const back: View = { k: 'inq', page: 0 };
  if (!data) return [bar(ctx, say(ctx, 'inquiries'), back), waiting(ctx)];
  const i = data.inquiry;
  const pages = Math.max(1, Math.ceil(data.messages.length / MSGS));
  const at = page < 0 || page >= pages ? pages - 1 : page; // it opens on the newest messages; the last page is always full
  const end = data.messages.length - (pages - 1 - at) * MSGS;
  const opened = data.messages.find((m) => m.id === openMsg);
  const msgs = (opened ? [opened] : data.messages.slice(Math.max(0, end - MSGS), end)).map((m) => h('button', {
    class: `cm-msg${m.author === 'committee' ? ' us' : ''}${openMsg === m.id ? ' full' : ''}`,
    attrs: { type: 'button', 'data-msg': m.author, 'aria-expanded': openMsg === m.id ? 'true' : 'false', 'data-key': m.id },
    on: { click: () => { openMsg = openMsg === m.id ? '' : m.id; ctx.rerender(); } },
  }, h('small', null, `${say(ctx, m.mine ? 'mine' : m.author)} · ${dateText(ctx.lang, m.at, true)}`), h('span', { class: 'cm-clamp' }, m.text),
  m.photo ? h('small', null, say(ctx, 'photo')) : null));
  let actions: Node;
  if (i.own) actions = h('p', { class: 'note', attrs: { 'data-key': 'acts' } }, say(ctx, 'ownInq'));
  else if (i.state === 'closed') actions = h('p', { class: 'note', attrs: { 'data-key': 'acts' } }, say(ctx, 'isClosed'));
  else {
    actions = h('div', { class: 'two-step', attrs: { 'data-key': 'acts' } },
      h('button', { class: 'btn', attrs: { type: 'button', 'data-action': 'reply' }, on: { click: () => go(ctx, { k: 'reply', id }) } }, say(ctx, 'reply')),
      closer(ctx, i));
  }
  // the screen fits 360 x 640: two short messages a page; a pressed message opens alone (ten lines); a notice takes the meta line's place
  return [bar(ctx, i.subject, back),
    shown(ctx) ?? h('small', { class: 'cm-one', attrs: { 'data-key': 'meta' } }, [say(ctx, 'unit', { unit: i.unit }), i.name, say(ctx, `st.${i.state}` as Key)].filter(Boolean).join(' · ')),
    h('div', { class: 'stack', attrs: { 'data-key': 'msgs' } }, ...msgs), opened ? null : pager(ctx, at, pages, (n) => ({ k: 'conv', id, page: n })), actions];
}

/** Closing an inquiry asks a second time; the open step is `confirming`, so an answer drawn meanwhile keeps it open. */
function closer(ctx: SectionCtx, i: Item): HTMLElement {
  const step = (to: typeof confirming) => (): void => { confirming = to; ctx.rerender(); };
  return h('div', { class: 'two-step' }, ...(confirming === 'close' ? [
    h('button', { class: 'btn danger', attrs: { type: 'button', 'data-action': 'close-confirm', disabled: busy }, on: { click: () => {
      confirming = '';
      void write<Conversation>(ctx, `c/inquiries/${i.id}/close`, { client_request_id: requestId(), revision: i.revision }, (v) => { cache = { key: keyOf(view), value: v }; });
    } } }, say(ctx, 'closeYes')),
    h('button', { class: 'btn soft', attrs: { type: 'button', 'data-action': 'close-cancel' }, on: { click: step('') } }, say(ctx, 'cancel')),
  ] : [h('button', { class: 'btn soft', attrs: { type: 'button', 'data-action': 'close' }, on: { click: step('close') } }, say(ctx, 'close'))]));
}

function replyView(ctx: SectionCtx, id: string): Parts {
  const data = load<Conversation>(ctx, `c/inquiries/${id}`);
  const back: View = { k: 'conv', id, page: -1 };
  if (!data) return [bar(ctx, say(ctx, 'reply'), back), waiting(ctx)];
  const text = h('textarea', { class: 'field', attrs: { rows: 5, maxlength: 2000, 'data-field': 'reply' },
    on: { input: (e) => { draft.reply = (e.target as HTMLTextAreaElement).value; } } }, draft.reply);
  const sendIt = (): void => {
    if (!draft.reply.trim()) { notice = { key: 'writeAnswer', ok: false }; ctx.rerender(); return; }
    void write<Conversation>(ctx, `c/inquiries/${id}/reply`, { client_request_id: requestId(), text: draft.reply, revision: data.inquiry.revision }, () => {
      draft.reply = '';
      go(ctx, back);
    }, (f) => (f.code === 'own_item' ? 'ownInq' : f.code === 'inquiry_closed' ? 'isClosed' : null));
  };
  return [bar(ctx, say(ctx, 'reply'), back), h('small', { class: 'cm-one' }, data.inquiry.subject), shown(ctx),
    field(say(ctx, 'answer'), text, say(ctx, 'answerHint')),
    h('button', { class: 'btn', attrs: { type: 'button', 'data-action': 'send', disabled: busy }, on: { click: sendIt } }, say(ctx, 'send'))];
}

function chargesView(ctx: SectionCtx, page: number): Parts {
  const data = load<{ charges: Charge[] }>(ctx, 'c/charges');
  const top = bar(ctx, say(ctx, 'charges'), { k: 'home' });
  if (!data) return [top, waiting(ctx)];
  if (!data.charges.length) return [top, h('div', { class: 'empty' }, h('h2', null, say(ctx, 'noCharges')))];
  const pages = Math.ceil(data.charges.length / PAGE);
  return [top, list(...data.charges.slice(page * PAGE, page * PAGE + PAGE).map((c) => row('charge',
    `${c.title} · ${moneyOf(c.amount_minor, c.currency, ctx.lang)}`, say(ctx, 'chargeLine', { reported: c.counts.reported, paid: c.counts.paid, total: c.counts.total }),
    () => go(ctx, { k: 'rows', id: c.id, page: 0 }), c.counts.reported ? String(c.counts.reported) : undefined, c.id))),
  pager(ctx, page, pages, (n) => ({ k: 'charges', page: n }))];
}

/** A word of the payments tab by the gate's state or means word (an unknown one reads as "other"). */
function payWord(key: string): Words {
  return (PAY_WORDS as Record<string, Words | undefined>)[key] ?? PAY_WORDS.other;
}

function payState(ctx: SectionCtx, r: Row): string {
  return r.state === 'reported' && r.means ? say(ctx, 'reportedVia', { means: ctx.t(payWord(r.means)) }) : ctx.t(payWord(r.state));
}

function rowsView(ctx: SectionCtx, id: string, page: number): Parts {
  const data = load<RowPage>(ctx, `c/charges/${id}/page/${page}`);
  const top = bar(ctx, data ? `${data.charge.title} · ${data.charge.period}` : say(ctx, 'charges'), { k: 'charges', page: 0 });
  if (!data) return [top, waiting(ctx)];
  return [top, shown(ctx), list(...data.rows.map((r) => row('row',
    say(ctx, 'unit', { unit: r.unit }), payState(ctx, r), () => { draft.means = r.means ?? ''; draft.ref = ''; go(ctx, { k: 'row', charge: id, page, id: r.id }); },
    r.own ? say(ctx, 'own') : undefined, r.id))),
  pager(ctx, data.page, data.pages, (n) => ({ k: 'rows', id, page: n }))];
}

function decisionView(ctx: SectionCtx, chargeId: string, page: number, id: string): Parts {
  const data = load<RowPage>(ctx, `c/charges/${chargeId}/page/${page}`);
  const back: View = { k: 'rows', id: chargeId, page };
  const r = data?.rows.find((x) => x.id === id);
  if (!data || !r) return [bar(ctx, say(ctx, 'reports'), back), data ? h('p', { class: 'note', attrs: { 'data-key': 'handled' } }, say(ctx, 'handled')) : waiting(ctx)];
  const top = [bar(ctx, say(ctx, 'unit', { unit: r.unit }), back), h('small', { attrs: { 'data-key': 'meta' } }, `${data.charge.title} · ${payState(ctx, r)}`)];
  if (r.own) return [...top, h('p', { class: 'note', attrs: { 'data-key': 'handled' } }, say(ctx, 'ownPay'))];
  if (r.state !== 'reported') return [...top, shown(ctx), h('p', { class: 'note', attrs: { 'data-key': 'handled' } }, say(ctx, 'handled'))];
  const refused = (f: Failure): Key | null => (f.code === 'own_item' ? 'ownPay' : f.code === 'not_reported' ? 'handled'
    : f.code === 'means_reference' ? 'refMissing' : f.code === 'invalid' ? 'refRefused' : null);
  const decide = (action: 'approve' | 'reset'): void => {
    if (action === 'approve' && (!draft.means || !draft.ref.trim())) { notice = { key: 'refMissing', ok: false }; ctx.rerender(); return; }
    const body = { client_request_id: requestId(), action, revision: r.revision, ...(action === 'approve' ? { means: draft.means, reference: draft.ref } : {}) };
    void write(ctx, `c/charges/rows/${id}`, body, () => { notice = { key: action === 'approve' ? 'approved' : 'wasReset', ok: true }; go(ctx, back, true); }, refused);
  };
  const select = h('select', { class: 'field', attrs: { 'data-field': 'means' }, on: { change: (e) => { draft.means = (e.target as HTMLSelectElement).value; } } },
    h('option', { attrs: { value: '', selected: !draft.means } }, '—'),
    ...MEANS.map((m) => h('option', { attrs: { value: m, selected: draft.means === m } }, ctx.t(PAY_WORDS[m]))));
  const ref = h('input', { class: 'field', attrs: { type: 'text', maxlength: 40, autocomplete: 'off', value: draft.ref, placeholder: say(ctx, 'refHint'), 'data-field': 'reference' },
    on: { input: (e) => { draft.ref = (e.target as HTMLInputElement).value; } } });
  // the screen keeps its height: the refusal of the reference goes while sending back is confirmed; the open step is `confirming`
  const asking = confirming === 'reset';
  const refusal = asking ? null : shown(ctx);
  const acts = h('div', { class: 'two-step', attrs: { 'data-key': 'acts' } }, ...(asking ? [
    h('button', { class: 'btn small danger', attrs: { type: 'button', 'data-action': 'reset-confirm' }, on: { click: () => { confirming = ''; decide('reset'); } } }, say(ctx, 'sendBackYes')),
    h('button', { class: 'btn small soft', attrs: { type: 'button', 'data-action': 'reset-cancel' }, on: { click: () => { confirming = ''; ctx.rerender(); } } }, say(ctx, 'cancel')),
  ] : [
    h('button', { class: 'btn small', attrs: { type: 'button', 'data-action': 'approve', disabled: busy }, on: { click: () => decide('approve') } }, say(ctx, 'approve')),
    h('button', { class: 'btn small soft', attrs: { type: 'button', 'data-action': 'reset' }, on: { click: () => {
      confirming = 'reset';
      ctx.rerender();
      host?.querySelector<HTMLElement>('[data-action="reset-confirm"]')?.focus();
    } } }, say(ctx, 'sendBack')),
  ]));
  return [...top, field(say(ctx, 'how'), select), field(say(ctx, 'ref'), ref), refusal, acts];
}

function composeView(ctx: SectionCtx): Parts {
  const top = bar(ctx, say(ctx, 'message'), { k: 'home' });
  const title = h('input', { class: 'field', attrs: { type: 'text', maxlength: 120, autocomplete: 'off', value: draft.title, 'data-field': 'title' },
    on: { input: (e) => { draft.title = (e.target as HTMLInputElement).value; } } });
  const body = h('textarea', { class: 'field', attrs: { rows: 2, maxlength: 850, 'data-field': 'body' },
    on: { input: (e) => { draft.body = (e.target as HTMLTextAreaElement).value; } } }, draft.body);
  const ask = (): void => {
    if (!draft.title.trim()) { notice = { key: 'writeTitle', ok: false }; ctx.rerender(); return; }
    void write<Preview>(ctx, 'c/message/preview', { title: draft.title, body: draft.body }, (p) => { preview = p; go(ctx, { k: 'preview' }); }, limitOf);
  };
  return [top, shown(ctx) ?? h('p', { class: 'hint', attrs: { 'data-key': 'lead' } }, say(ctx, 'msgLead')), field(say(ctx, 'msgTitle'), title), field(say(ctx, 'msgBody'), body),
    h('button', { class: 'btn', attrs: { type: 'button', 'data-action': 'preview', disabled: busy }, on: { click: ask } }, say(ctx, 'preview')), recentLine(ctx)];
}

/** A refused message's word (exported for the unit test). A 422 naming the token (re-check RM3: the membership was replaced or the
 * gate's key changed since the preview) is not "try again" with the same token: the member previews again. */
export function limitOf(f: Failure): Key | null {
  return f.code === 'message_limit' ? 'limit' : f.code === 'preview_changed' ? 'changed' : f.code === 'audience_empty' ? 'nobody'
    : f.code === 'links_not_allowed' ? 'links' // owner answer to question 8: the building keeps links out
    : f.code === 'invalid' && f.fields?.includes('token') ? 'again' : null;
}

/** The refusals after which the preview no longer stands: back to the text, to preview again before sending. */
export const backToText = (k: Key | null): boolean => k === 'changed' || k === 'again' || k === 'links';

function recentLine(ctx: SectionCtx): HTMLElement | null {
  const data = load<{ messages: Sent[]; left: number; per_day: number }>(ctx, 'c/messages');
  if (!data) return null;
  const last = data.messages[0];
  return h('small', { class: 'cm-one', attrs: { 'data-key': 'recent' } }, say(ctx, 'msgLine', { left: data.left, per: data.per_day }),
    last ? ` · ${say(ctx, 'recent')}: ${last.title} (${dateText(ctx.lang, last.at, true)})` : '');
}

function previewView(ctx: SectionCtx): Parts {
  const top = bar(ctx, say(ctx, 'message'), { k: 'compose' });
  const p = preview;
  if (!p) return [top, h('p', { class: 'hint' }, say(ctx, 'loading'))];
  const missing = p.not_reached.reduce((n, x) => n + x.n, 0);
  const sendIt = (): void => {
    void write<{ message: Sent; left: number }>(ctx, 'c/message', { client_request_id: requestId(), title: draft.title, body: draft.body, token: p.token, confirm: true },
      () => { draft.title = draft.body = ''; preview = null; notice = { key: 'sent', ok: true }; go(ctx, { k: 'home' }, true); },
      (f) => {
        const k = limitOf(f);
        if (backToText(k)) { preview = null; view = { k: 'compose' }; cache = null; } // the preview no longer stands: preview again
        return k;
      });
  };
  const card = h('div', { class: 'card' }, h('div', { class: 'card-head' }, icon(ICONS.building), h('b', null, draft.title)),
    h('p', null, say(ctx, 'reach', { people: p.people, units: p.units })), h('p', null, say(ctx, 'channels', { app: p.in_app, wa: p.by_whatsapp })),
    missing ? h('p', null, say(ctx, 'notReached', { n: missing })) : null);
  return [top, card, shown(ctx), h('div', { class: 'two-step' },
    h('button', { class: 'btn', attrs: { type: 'button', 'data-action': 'send', disabled: busy || !p.people }, on: { click: sendIt } }, say(ctx, 'sendTo', { people: p.people })),
    h('button', { class: 'btn soft', attrs: { type: 'button', 'data-action': 'edit' }, on: { click: () => go(ctx, { k: 'compose' }) } }, say(ctx, 'edit')))];
}

function askView(ctx: SectionCtx, state: 'ask' | 'pending'): Parts {
  const button = state === 'ask'
    ? h('button', { class: 'btn', attrs: { type: 'button', 'data-action': 'ask', disabled: busy }, on: { click: () => void write(ctx, 'c/device', { client_request_id: requestId() }, () => void ctx.refreshMe()) } }, say(ctx, 'askBtn'))
    : h('button', { class: 'btn soft', attrs: { type: 'button', 'data-action': 'check' }, on: { click: () => void ctx.refreshMe() } }, say(ctx, 'check'));
  return [bar(ctx, say(ctx, 'title'), null), h('div', { class: 'card' }, h('div', { class: 'card-head' }, icon(state === 'ask' ? ICONS.shield : ICONS.clock),
    h('h2', null, say(ctx, state))), h('p', null, say(ctx, 'askBody')), shown(ctx), button)];
}

function screen(ctx: SectionCtx): Parts {
  switch (view.k) {
    case 'inq': return inquiriesView(ctx, view.page);
    case 'conv': return conversationView(ctx, view.id, view.page);
    case 'reply': return replyView(ctx, view.id);
    case 'charges': return chargesView(ctx, view.page);
    case 'rows': return rowsView(ctx, view.id, view.page);
    case 'row': return decisionView(ctx, view.charge, view.page, view.id);
    case 'compose': return composeView(ctx);
    case 'preview': return previewView(ctx);
    default: return homeView(ctx);
  }
}

/** What the tab shows now: the name of the view (the section's `data-view`) and its parts. */
function build(ctx: SectionCtx): { name: string; parts: Parts } {
  const me = ctx.me.committee;
  if (!ctx.online) return { name: 'offline', parts: [bar(ctx, say(ctx, 'title'), null), h('p', { class: 'note' }, icon(ICONS.offline), say(ctx, 'offline'))] };
  if (gone || !me) return { name: 'gone', parts: [bar(ctx, say(ctx, 'title'), null), h('p', { class: 'note' }, say(ctx, 'gone'))] };
  if (me.state !== 'on') return { name: me.state, parts: askView(ctx, me.state) };
  return { name: view.k, parts: screen(ctx) };
}

/** Draws the tab into its one section. Inside committee mode `ctx.rerender` comes here, never to the page's frame: the same screen is
 * patched (only what changed), another screen is drawn anew. A section that is not on the page (another tab is open) is not drawn: the
 * next time the tab is drawn it shows the state as it is then. */
function paint(): HTMLElement {
  const ctx: SectionCtx = { ...frame!, rerender: () => { if (host?.isConnected) paint(); } };
  const { name, parts } = build(ctx);
  const fresh = h('section', { class: 'section', attrs: { 'data-screen': 'committee', 'data-view': name } }, ...parts);
  const screenKey = name === view.k ? `${name}:${keyOf(view)}` : name;
  const focused = document.activeElement;
  if (!host) host = fresh;
  else if (screenKey !== drawn) {
    host.setAttribute('data-view', name);
    host.replaceChildren(...Array.from(fresh.childNodes));
  } else patch(host, fresh);
  drawn = screenKey;
  const box = host;
  // the page drew its frame again (an answer of `me`) and moved this section into it: the focus goes back to the control that had it
  if (focused && focused !== box && box.contains(focused)) {
    if (!refocus) queueMicrotask(focusBack);
    refocus = focused;
  }
  return box;
}

/** After the frame is drawn: the control the latest drawing saw focused takes the focus back, if the focus fell to the page's body. */
function focusBack(): void {
  const el = refocus;
  refocus = null;
  const now = document.activeElement;
  if (el?.isConnected && host?.contains(el) && (!now || now === document.body)) (el as HTMLElement).focus({ preventScroll: true });
}

/** The committee tab (section-committee.ts draws it once this part is loaded; the page's frame draws it again whenever it redraws). */
export function renderCommittee(ctx: SectionCtx): Node {
  adopt();
  const id = `${ctx.generation}:${ctx.me.device.id}`;
  if (id !== owner) { owner = id; reset(); } // another person on this page, or a new sign-in: nothing of the previous one stays
  frame = ctx;
  return paint();
}
