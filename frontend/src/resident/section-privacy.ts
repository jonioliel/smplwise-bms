/**
 * TENANTS-PRIVACY-2690: "my data" - a part of the settings tab (design docs/changes/CR-TENANTS-2690.md section 5.7; security document
 * sections 10, 11). The resident asks for a copy of everything kept about them, or for erasure; the management handles the request
 * (an erasure is never carried out from the app alone). A ready copy is shown here until its window ends - a summary of what it holds and
 * a button that puts the whole copy (JSON) on the clipboard; the page builds no link or file (the management can hand over the file). Whose data: the gate
 * decides by the session (GET privacy, POST privacy {kind}, GET privacy/copy) - the page never names a card.
 * The part exists only where the installation carries the gate's privacy router (`feature: 'privacy'`). Its state belongs to one
 * generation of the page: after a sign-out the next person starts with none of it.
 * TENANTS-PRIVACY-ON-BEHALF: a request the management recorded on the resident's behalf (`via: 'management'`) says so under its line -
 * "made on your behalf by the management"; the gate never names the staff member. The owner's M1 decision: while it is open, "I did not
 * ask for this" beside it withdraws it (POST privacy/not-requested - the gate checks it is this person's own), and an erasure says the
 * day before which it is not carried out (`hold_until`).
 * TENANTS-PRIVACY-PHONE-SWAP-2730: a request asked in the week after the management changed the card's number waits until the week
 * ends - a copy too, and a request from the app too; the page shows the day (`hold_until`), never who changed the number.
 * TENANTS-NUMBER-CHANGE-HISTORY-2730: such a copy holds only what was recorded on the card since the change (the earlier history was the
 * previous holder's) - the copy names the time (`limited_from`) and the summary says what it leaves out.
 */
import { h, icon, ICONS, twoStep } from './dom';
import { registerSettingsPart, type SectionCtx } from './registry';
import { dateText, fill, type Words } from './text';

type Kind = 'copy' | 'erase';
type State = 'open' | 'ready' | 'done' | 'declined' | 'withdrawn';
interface PrivacyRequest {
  id: string; kind: Kind; state: State; created_at: string; handled_at: string | null; ready_until: string | null; reason: string | null;
  /** TENANTS-PRIVACY-ON-BEHALF: `management` = recorded by the management on the resident's behalf (absent from an older gate: the app's own). */
  via?: 'app' | 'management';
  hold_until?: string | null;
}
interface PrivacyAnswer { requests: PrivacyRequest[]; copy_ready: boolean }
type SectionName = 'cards' | 'extra_units' | 'consent_history' | 'messages' | 'inquiries' | 'payments' | 'payment_reports' | 'devices' | 'activity'
  | 'link_sends' | 'privacy_requests';
/** TENANTS-NUMBER-CHANGE-HISTORY-2730: `limited_from` - the copy of a request asked in the week after the management changed the
 * card's number leaves out what was recorded on the card before that time (the previous holder's), one date per such card. */
interface CopyAnswer { generated_at: string; sections: Partial<Record<SectionName, unknown[]>>; limited_from?: string[] }
const SECTION_ORDER: readonly SectionName[] = ['cards', 'extra_units', 'consent_history', 'messages', 'inquiries', 'payments', 'payment_reports', 'devices', 'activity',
  'link_sends', 'privacy_requests'];

/** The words of this part, Hebrew and English side by side. */
const PRIVACY_WORDS = {
  title: { he: 'הנתונים שלי', en: 'My data' },
  lead: { he: 'אפשר לבקש עותק של כל מה שנשמר עליכם במערכת, או לבקש למחוק אותו. חברת הניהול מטפלת בבקשה.', en: 'You can ask for a copy of everything kept about you, or ask to have it erased. The management handles the request.' },
  askCopy: { he: 'לבקש עותק של הנתונים', en: 'Ask for a copy of my data' },
  copyAsked: { he: 'בקשת העותק התקבלה ב־{date}. העותק יופיע כאן כשיהיה מוכן.', en: 'Your copy request was received on {date}. The copy appears here when it is ready.' },
  copyReady: { he: 'העותק מוכן. אפשר לצפות בו עד {date}.', en: 'Your copy is ready. You can view it until {date}.' },
  download: { he: 'הצגת העותק', en: 'Show the copy' },
  copyHolds: { he: 'העותק הוכן ב־{date} וכולל:', en: 'The copy was made on {date} and holds:' },
  // TENANTS-NUMBER-CHANGE-HISTORY-2730: what was recorded before the number on the card was changed belongs to its previous holder
  copyLimited: { he: 'העותק לא כולל את מה שנרשם בכרטיס לפני שהמספר בו הוחלף ב־{date}.', en: 'The copy leaves out what was recorded on the card before its number was changed on {date}.' },
  items: { he: '{n} פריטים', en: '{n} items' },
  copyAll: { he: 'העתקת העותק המלא', en: 'Copy the full copy' },
  copied: { he: 'העותק המלא הועתק. אפשר להדביק אותו בהודעה או בקובץ.', en: 'The full copy was copied. You can paste it into a message or a file.' },
  sCards: { he: 'הפרטים שלי ושל הדירה', en: 'My details and apartment' },
  sExtraUnits: { he: 'יחידות נוספות שלי', en: 'My extra units' }, // TENANTS-MULTI-UNIT
  sConsent: { he: 'היסטוריית ההסכמה לוואטסאפ', en: 'WhatsApp consent history' },
  sMessages: { he: 'הודעות שקיבלתי', en: 'Messages I received' },
  sInquiries: { he: 'הפניות שלי', en: 'My inquiries' },
  sPayments: { he: 'תשלומי הדירה', en: 'The apartment\'s payments' },
  sReports: { he: 'דיווחי התשלום שלי', en: 'My payment reports' },
  sDevices: { he: 'הטלפונים המחוברים', en: 'Connected phones' },
  sActivity: { he: 'יומן הפעולות', en: 'Activity log' },
  sLinks: { he: 'שליחות הקישור לאפליקציה', en: 'App link sends' },
  sRequests: { he: 'בקשות הפרטיות שלי', en: 'My privacy requests' },
  askErase: { he: 'לבקש מחיקה של הנתונים', en: 'Ask to erase my data' },
  eraseBody: { he: 'במחיקה יוסרו השם, מספר הטלפון, הפניות וההודעות שלכם, והטלפון יתנתק. נשארים: תשלומי הדירה, קריאות שירות שנפתחו מפנייה שלכם, ויומן פעולות בלי פרטים. גיבויים קודמים נשמרים עד שיוחלפו.', en: 'Erasure removes your name, phone number, inquiries and messages, and signs this phone out. What stays: the apartment\'s payments, service calls opened from your inquiries, and a log of actions without your details. Earlier backups are kept until they are replaced.' },
  eraseConfirm: { he: 'כן, לבקש מחיקה', en: 'Yes, ask to erase' },
  eraseAsked: { he: 'בקשת המחיקה התקבלה ב־{date}. חברת הניהול תטפל בה.', en: 'Your erasure request was received on {date}. The management will handle it.' },
  // TENANTS-PRIVACY-ON-BEHALF: the request was recorded by the management on the resident's behalf (no staff name: the gate never names one)
  onBehalf: { he: 'הבקשה הוגשה בשמך על ידי חברת הניהול. אם לא ביקשת אותה, אפשר לפנות לחברת הניהול.', en: 'This request was made on your behalf by the management. If you did not ask for it, contact the management.' },
  hold: { he: 'המחיקה לא תבוצע לפני {date}.', en: 'It will not be carried out before {date}.' },
  holdCopy: { he: 'העותק לא יוכן לפני {date}.', en: 'The copy will not be made before {date}.' },
  notMine: { he: 'לא ביקשתי', en: 'I did not ask for this' },
  notMineConfirm: { he: 'כן, לא ביקשתי', en: 'Yes, I did not ask for it' },
  cancelled: { he: 'הבקשה בוטלה. חברת הניהול תראה שלא ביקשת אותה.', en: 'The request was cancelled. The management will see you did not ask for it.' },
  declined: { he: 'הבקשה האחרונה לא אושרה ({reason}). אפשר לפנות לחברת הניהול.', en: 'Your last request was not approved ({reason}). You can contact the management.' },
  not_verified: { he: 'לא ניתן היה לאמת את הבקשה', en: 'the request could not be verified' },
  records_kept: { he: 'יש רישומים שהבניין חייב לשמור', en: 'some records must be kept by the building' },
  duplicate: { he: 'בקשה כפולה', en: 'a duplicate request' },
  other: { he: 'סיבה אחרת', en: 'another reason' },
  cancel: { he: 'ביטול', en: 'Cancel' },
  loading: { he: 'טוען…', en: 'Loading…' },
  failed: { he: 'הפעולה לא הצליחה. נסו שוב.', en: 'That did not work. Try again.' },
  retry: { he: 'לנסות שוב', en: 'Try again' },
  needsConnection: { he: 'צריך חיבור כדי לבקש או לצפות בעותק.', en: 'Asking or viewing the copy needs a connection.' },
} satisfies Record<string, Words>;

type WordKey = keyof typeof PRIVACY_WORDS;
const SECTION_WORDS: Record<SectionName, WordKey> = {
  cards: 'sCards', extra_units: 'sExtraUnits', consent_history: 'sConsent', messages: 'sMessages', inquiries: 'sInquiries', payments: 'sPayments', payment_reports: 'sReports',
  devices: 'sDevices', activity: 'sActivity', link_sends: 'sLinks', privacy_requests: 'sRequests',
};

let answer: PrivacyAnswer | null = null;
let loading = false;
let failed = false;
let busy = false;
let done: WordKey | null = null;
let copy: CopyAnswer | null = null;
let stateFor = -1;

function startFor(ctx: SectionCtx): void {
  if (ctx.generation === stateFor) return;
  stateFor = ctx.generation;
  answer = null;
  loading = false;
  failed = false;
  busy = false;
  done = null;
  copy = null;
}

const live = (ctx: SectionCtx): boolean => ctx.generation === stateFor;

function say(ctx: SectionCtx, key: WordKey, vars: Record<string, string> = {}): string {
  return fill(ctx.t(PRIVACY_WORDS[key]), vars);
}

function load(ctx: SectionCtx): void {
  if (loading || !ctx.online) return;
  loading = true;
  failed = false;
  void ctx.api.get<PrivacyAnswer>('privacy').then((r) => {
    if (!live(ctx)) return;
    loading = false;
    if (r.ok) answer = { requests: Array.isArray(r.value.requests) ? r.value.requests : [], copy_ready: r.value.copy_ready === true };
    else failed = true;
    ctx.rerender();
  }, () => {
    if (!live(ctx)) return;
    loading = false;
    failed = true;
    ctx.rerender();
  });
}

function ask(ctx: SectionCtx, kind: Kind, notMine?: string): void {
  if (busy) return;
  busy = true;
  done = null;
  failed = false;
  ctx.rerender();
  void ctx.api.send<{ requests: PrivacyRequest[] }>('POST', notMine ? 'privacy/not-requested' : 'privacy', notMine ? { request_id: notMine } : { kind }).then((r) => {
    if (!live(ctx)) return;
    busy = false;
    if (r.ok) {
      answer = null;
      load(ctx);
      if (notMine) {
        done = 'cancelled';
        void ctx.refreshMe(); // the home screen's notice goes
      }
    } else {
      failed = true;
      if (r.failure.status === 401) void ctx.refreshMe();
    }
    ctx.rerender();
  }, () => {
    if (!live(ctx)) return;
    busy = false;
    failed = true;
    ctx.rerender();
  });
}

/** The ready copy is fetched into the page and shown as a summary (what each part holds); "copy" puts the whole copy on the clipboard
 * (the page builds no link and no file - the management can hand the copy over as a file). */
function fetchCopy(ctx: SectionCtx): void {
  if (busy) return;
  busy = true;
  done = null;
  failed = false;
  ctx.rerender();
  void ctx.api.get<CopyAnswer>('privacy/copy').then((r) => {
    if (!live(ctx)) return;
    busy = false;
    if (r.ok && r.value && typeof r.value.sections === 'object' && r.value.sections) copy = r.value;
    else failed = true;
    ctx.rerender();
  }, () => {
    if (!live(ctx)) return;
    busy = false;
    failed = true;
    ctx.rerender();
  });
}

function copyToClipboard(ctx: SectionCtx): void {
  if (!copy) return;
  const text = JSON.stringify(copy, null, 1);
  const ok = (): void => {
    if (!live(ctx)) return;
    done = 'copied';
    ctx.rerender();
  };
  try {
    void navigator.clipboard?.writeText(text).then(ok, () => undefined);
  } catch {
    /* no clipboard: the summary stays on the screen */
  }
}

function copyView(ctx: SectionCtx, c: CopyAnswer): HTMLElement {
  const rows = SECTION_ORDER.filter((k) => Array.isArray(c.sections[k])).map((k) =>
    // one line per part (the part's name and its count), so the summary stays short on a phone
    h('li', null, `${say(ctx, SECTION_WORDS[k])} · ${say(ctx, 'items', { n: String(c.sections[k]!.length) })}`));
  return h('div', { class: 'stack', attrs: { 'data-role': 'privacy-copy-view' } },
    h('p', { class: 'state' }, say(ctx, 'copyHolds', { date: dateText(ctx.lang, c.generated_at, true) })),
    h('ul', { class: 'facts' }, ...rows),
    ...(Array.isArray(c.limited_from) ? c.limited_from : []).map((at) =>
      h('p', { class: 'hint', attrs: { 'data-role': 'privacy-copy-limited' } }, say(ctx, 'copyLimited', { date: dateText(ctx.lang, at) }))),
    h('button', { class: 'btn', attrs: { type: 'button', 'data-action': 'privacy-clipboard' }, on: { click: () => copyToClipboard(ctx) } },
      say(ctx, 'copyAll')));
}

const open = (kind: Kind): PrivacyRequest | undefined => answer?.requests.find((r) => r.kind === kind && (r.state === 'open' || r.state === 'ready'));

/** The day before which an open request is not carried out (`hold_until`; null without one): the wait of a request recorded on the
 * resident's behalf, or the week after the management changed the card's number (TENANTS-PRIVACY-PHONE-SWAP-2730). */
function holdLine(ctx: SectionCtx, req: PrivacyRequest | undefined): HTMLElement | null {
  if (req?.state !== 'open' || !req.hold_until) return null;
  return h('p', { class: 'hint', attrs: { 'data-role': 'privacy-hold' } }, say(ctx, req.kind === 'erase' ? 'hold' : 'holdCopy', { date: dateText(ctx.lang, req.hold_until) }));
}

/** The mark of a request the management recorded on the resident's behalf (null for the resident's own); while it is open, its wait
 * and "I did not ask for this". */
function behalfMark(ctx: SectionCtx, req: PrivacyRequest | undefined): HTMLElement | null {
  if (req?.via !== 'management') return null;
  const mark = h('p', { class: 'hint', attrs: { 'data-role': 'privacy-on-behalf', 'data-kind': req.kind } }, say(ctx, 'onBehalf'));
  if (req.state !== 'open') return mark;
  // re-review L4: a short confirmation, the page's own two-step control
  const step = twoStep({ label: say(ctx, 'notMine'), confirm: say(ctx, 'notMineConfirm'), cancel: say(ctx, 'cancel'), action: 'privacy-not-mine', key: req.id, run: () => ask(ctx, req.kind, req.id) });
  if (busy || !ctx.online) step.querySelectorAll('button').forEach((b) => b.setAttribute('disabled', ''));
  return h('div', { class: 'stack' }, mark, holdLine(ctx, req), step);
}

function copyRow(ctx: SectionCtx): HTMLElement {
  const off = busy || !ctx.online;
  const req = open('copy');
  if (answer?.copy_ready && req?.state === 'ready') {
    return h('div', { class: 'stack', attrs: { 'data-role': 'privacy-copy' } },
      h('p', { class: 'state' }, say(ctx, 'copyReady', { date: dateText(ctx.lang, req.ready_until) })), behalfMark(ctx, req),
      copy ? copyView(ctx, copy)
        : h('button', { class: 'btn', attrs: { type: 'button', 'data-action': 'privacy-show', disabled: off }, on: { click: () => fetchCopy(ctx) } },
          icon(ICONS.download), say(ctx, 'download')));
  }
  if (req) {
    return h('div', { class: 'stack', attrs: { 'data-role': 'privacy-copy' } },
      h('p', { class: 'state' }, say(ctx, 'copyAsked', { date: dateText(ctx.lang, req.created_at) })), behalfMark(ctx, req) ?? holdLine(ctx, req));
  }
  return h('button', { class: 'btn soft', attrs: { type: 'button', 'data-action': 'privacy-copy', disabled: off }, on: { click: () => ask(ctx, 'copy') } },
    say(ctx, 'askCopy'));
}

function eraseRow(ctx: SectionCtx): HTMLElement {
  const req = open('erase');
  if (req) {
    return h('div', { class: 'stack', attrs: { 'data-role': 'privacy-erase' } },
      h('p', { class: 'state' }, say(ctx, 'eraseAsked', { date: dateText(ctx.lang, req.created_at) })), behalfMark(ctx, req) ?? holdLine(ctx, req));
  }
  const step = twoStep({
    label: say(ctx, 'askErase'), confirm: say(ctx, 'eraseConfirm'), cancel: say(ctx, 'cancel'), action: 'privacy-erase', danger: true,
    run: () => ask(ctx, 'erase'),
  });
  if (busy || !ctx.online) step.querySelectorAll('button').forEach((b) => b.setAttribute('disabled', ''));
  return h('div', { class: 'stack', attrs: { 'data-role': 'privacy-erase' } }, h('p', { class: 'hint' }, say(ctx, 'eraseBody')), step);
}

function lastDeclined(ctx: SectionCtx): HTMLElement | null {
  const last = answer?.requests[0];
  if (!last || last.state !== 'declined') return null;
  const reason = (last.reason && last.reason in PRIVACY_WORDS ? last.reason : 'other') as WordKey;
  return h('div', null, h('p', { class: 'hint', attrs: { 'data-role': 'privacy-declined' } }, say(ctx, 'declined', { reason: say(ctx, reason) })), behalfMark(ctx, last));
}

function render(ctx: SectionCtx): Node {
  startFor(ctx);
  if (answer === null && !loading && !failed) load(ctx);
  const body: Array<Node | null> = [h('p', null, say(ctx, 'lead'))];
  if (answer === null && !failed) body.push(h('p', { class: 'hint' }, say(ctx, 'loading')));
  else if (answer !== null) body.push(lastDeclined(ctx), copyRow(ctx), eraseRow(ctx));
  if (done) body.push(h('p', { class: 'state', attrs: { role: 'status' } }, icon(ICONS.check), say(ctx, done)));
  if (failed) body.push(h('p', { class: 'refusal', attrs: { role: 'alert', 'data-role': 'refusal' } }, icon(ICONS.alert), say(ctx, 'failed')));
  // the first reading failed: nothing to act on yet, so a way to read it again (otherwise only leaving the tab would)
  if (failed && answer === null && ctx.online) {
    body.push(h('button', { class: 'btn soft', attrs: { type: 'button', 'data-action': 'privacy-retry' }, on: { click: () => { failed = false; load(ctx); ctx.rerender(); } } },
      say(ctx, 'retry')));
  }
  if (!ctx.online) body.push(h('p', { class: 'hint' }, say(ctx, 'needsConnection')));
  return h('section', { class: 'card part', attrs: { 'data-part': 'privacy' } },
    h('div', { class: 'card-head' }, icon(ICONS.shield), h('h2', null, say(ctx, 'title'))), ...body);
}

registerSettingsPart({ id: 'privacy', order: 10, feature: 'privacy', render });
