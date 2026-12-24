/**
 * TENANTS-PAY-2690: the "payments" tab of the residents' page (design docs/changes/CR-TENANTS-2690.md section 10, "Payments" in 13).
 * The resident sees only his own apartment's rows (the gate decides by the session: GET charges), each with its state - unpaid,
 * reported (waiting for the committee), paid, late, exempt - the due date, the reminder of the day (before / on / after the due date),
 * whom to pay and the payment link as text to copy. "I paid" (POST charges/{id}/report, an optional means word) moves the apartment's
 * row to "reported" - or to "paid" where the building lets a report be enough; the gate answers with the row and never tells which
 * resident of the apartment reported. There is no card, bank or standing-order field: the payment itself happens outside the system.
 * TENANTS-ANSWERS-B-2690 Q14 (owner 16.12): "I paid" takes a short optional note (plain text, at most NOTE_MAX characters) - only the
 * treasurer and the management see it, never another resident; the server cleans it and refuses a card-like number.
 * Offline: the last answer is shown from the section's saved copy; "I paid" waits for a connection.
 * RESIDENT-BILLS-UI-2800: the electricity and water bills stand above the committee's rows (section-bills.ts); a bill opens in this tab.
 * The tab exists only where the installation carries the gate's payments router (`feature: 'payments'`); a building whose payments
 * tab is off answers 404 and the section says so.
 */
import type { Result } from './api';
import { h, icon, ICONS } from './dom';
import { registerSection, type SectionCtx } from './registry';
import { billsCard, billsScreen, leaveBills } from './section-bills';
import { dateText, fill, localeOf, text, unitNameOf, unitOf, type Lang, type UnitName, type Words } from './text';

type State = 'unpaid' | 'late' | 'reported' | 'paid' | 'exempt';
export type Means = 'transfer' | 'cash' | 'cheque' | 'app' | 'other';

interface ResidentCharge {
  id: string;
  title: string;
  amount_minor: number;
  currency: string;
  due_date: string;
  period: string;
  state: State;
  notice: 'before' | 'due_today' | 'late' | null;
  unit: string;
  unit_name?: UnitName;
  building: string;
  payee: string;
  pay_link: string;
  can_report: boolean;
}

interface ChargesAnswer { charges: ResidentCharge[]; can_report: boolean }

export const MEANS: readonly Means[] = ['transfer', 'app', 'cash', 'cheque', 'other'];
const SAVED_KEY = 'charges';
/** Q14: the longest "I paid" note (the server's gate_payments.NOTE_MAX) */
export const NOTE_MAX = 140;
const WALLET = 'M3 7.5A1.5 1.5 0 0 1 4.5 6h13A1.5 1.5 0 0 1 19 7.5V9h1.5v6H19v1.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 3 16.5zM15 12h.01M3 9h16';

/** The words of this section, Hebrew and English side by side (the page's own table belongs to its row). */
export const PAY_WORDS = {
  tab: { he: 'תשלומים', en: 'Payments' },
  title: { he: 'התשלומים שלי', en: 'My payments' },
  lead: { he: 'כאן רואים מה הוועד ביקש ומה מצב התשלום שלכם. התשלום עצמו נעשה מחוץ לאפליקציה.', en: 'What the committee asked for and where you stand. The payment itself happens outside the app.' },
  empty: { he: 'אין דרישות תשלום', en: 'No payment requests' },
  emptyBody: { he: 'כשהוועד יבקש תשלום, הוא יופיע כאן.', en: 'When the committee asks for a payment, it appears here.' },
  off: { he: 'מעקב התשלומים לא פעיל בבניין', en: 'Payment tracking is off in this building' },
  offBody: { he: 'הוועד לא הפעיל את מעקב התשלומים.', en: 'The committee has not turned payment tracking on.' },
  loading: { he: 'טוען…', en: 'Loading…' },
  failed: { he: 'הנתונים לא נטענו. נסו שוב.', en: 'The data did not load. Try again.' },
  retry: { he: 'לנסות שוב', en: 'Try again' },
  offline: { he: 'אין חיבור - מוצג המצב שנשמר.', en: 'No connection - showing what was saved.' },
  due: { he: 'לתשלום עד {date}', en: 'Due {date}' },
  unpaid: { he: 'לא שולם', en: 'Unpaid' },
  late: { he: 'באיחור', en: 'Late' },
  reported: { he: 'דווח - ממתין לאישור הוועד', en: 'Reported - waiting for the committee' },
  paid: { he: 'שולם', en: 'Paid' },
  exempt: { he: 'פטור', en: 'Exempt' },
  noticeBefore: { he: 'מועד התשלום מתקרב: {date}', en: 'The due date is near: {date}' },
  noticeToday: { he: 'היום מועד התשלום', en: 'The payment is due today' },
  noticeLate: { he: 'מועד התשלום עבר ({date})', en: 'The due date has passed ({date})' },
  payee: { he: 'למי משלמים', en: 'Pay to' },
  link: { he: 'קישור לתשלום', en: 'Payment link' },
  copy: { he: 'העתקת הקישור', en: 'Copy the link' },
  copied: { he: 'הקישור הועתק', en: 'Link copied' },
  iPaid: { he: 'שילמתי', en: 'I paid' },
  howPaid: { he: 'איך שילמתם? (רשות)', en: 'How did you pay? (optional)' },
  note: { he: 'הערה לגזבר (רשות)', en: 'A note for the treasurer (optional)' },
  noteHint: { he: 'רק הגזבר והניהול רואים אותה. בלי מספרי כרטיס או חשבון.', en: 'Only the treasurer and the management see it. No card or account numbers.' },
  noteRefused: { he: 'ההערה לא נשלחה: היא ארוכה מדי או נראית כמו מספר כרטיס או חשבון.', en: 'The note was not sent: it is too long or looks like a card or account number.' },
  confirm: { he: 'לשלוח "שילמתי"', en: 'Send "I paid"' },
  cancel: { he: 'ביטול', en: 'Cancel' },
  sentReported: { he: 'הדיווח נשלח. הוועד יאשר את התשלום.', en: 'Sent. The committee will confirm the payment.' },
  sentPaid: { he: 'הדיווח נשלח והתשלום סומן כשולם.', en: 'Sent, and the payment is marked paid.' },
  reportOff: { he: 'בבניין הזה רק הגזבר מסמן תשלום.', en: 'In this building only the treasurer marks a payment.' },
  needsConnection: { he: 'צריך חיבור כדי לדווח.', en: 'Reporting needs a connection.' },
  moved: { he: 'המצב השתנה בינתיים. הנתונים נטענו מחדש.', en: 'The status changed meanwhile. The data was reloaded.' },
  transfer: { he: 'העברה בנקאית', en: 'Bank transfer' },
  app: { he: 'אפליקציית תשלום', en: 'Payment app' },
  cash: { he: 'מזומן', en: 'Cash' },
  cheque: { he: "צ'ק", en: 'Cheque' },
  other: { he: 'אחר', en: 'Other' },
} satisfies Record<string, Words>;

type PayKey = keyof typeof PAY_WORDS;

let data: ChargesAnswer | null = null;
let off = false;
let failed = false;
let loading = false;
let loadedOnce = false;
let asking: string | null = null;
let means: Means | null = null;
let note = '';
let busy = false;
let message: { key: PayKey; ok: boolean } | null = null;
let copied: string | null = null;
let loadedAt = 0;
let owner = '';
const FRESH_MS = 60_000;
/** RESIDENT-SAME-PERSON-2780: whom the state above is of - the page's generation and the device: another person, also one who signed in
 * without a sign-out here, starts with none of it. */
const ownerOf = (ctx: SectionCtx): string => `${ctx.generation}:${ctx.me.device.id}`;
/** Every answer asks this first: a late one of the previous person changes nothing - not the memory, not what is saved, not the screen. */
const live = (ctx: SectionCtx): boolean => ownerOf(ctx) === owner;

function say(ctx: SectionCtx, key: PayKey, vars: Record<string, string | number> = {}): string {
  return fill(ctx.t(PAY_WORDS[key]), vars);
}

/** Minor units as money in the page language (no 'he-IL' tag: the page's rule; Intl's 'he' formats the same). */
export function moneyOf(minor: number, currency: string, lang: Lang): string {
  try {
    return new Intl.NumberFormat(localeOf(lang), { style: 'currency', currency, minimumFractionDigits: minor % 100 ? 2 : 0, maximumFractionDigits: 2 }).format(minor / 100);
  } catch {
    return `${(minor / 100).toFixed(minor % 100 ? 2 : 0)} ${currency}`;
  }
}

/** A `YYYY-MM-DD` day in the page language (the page's own date words). */
function dayOf(lang: Lang, ymd: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(ymd) ? dateText(lang, `${ymd}T12:00:00Z`) : ymd;
}

/** Keep only what the section draws, whatever the saved copy or the answer holds. */
export function cleanAnswer(raw: unknown): ChargesAnswer | null {
  if (!raw || typeof raw !== 'object' || !Array.isArray((raw as ChargesAnswer).charges)) return null;
  const states = new Set<State>(['unpaid', 'late', 'reported', 'paid', 'exempt']);
  const charges = (raw as ChargesAnswer).charges.filter((c) => c && typeof c.id === 'string' && states.has(c.state) && Number.isInteger(c.amount_minor)).map((c) => ({
    id: c.id, title: String(c.title ?? ''), amount_minor: c.amount_minor, currency: String(c.currency ?? 'ILS'), due_date: String(c.due_date ?? ''),
    period: String(c.period ?? ''), state: c.state, notice: c.notice === 'before' || c.notice === 'due_today' || c.notice === 'late' ? c.notice : null,
    unit: String(c.unit ?? ''), unit_name: unitNameOf(c.unit_name), building: String(c.building ?? ''), payee: String(c.payee ?? ''), pay_link: String(c.pay_link ?? ''), can_report: c.can_report === true,
  }));
  return { charges, can_report: (raw as ChargesAnswer).can_report === true };
}

function load(ctx: SectionCtx): void {
  if (loading) return;
  loading = true;
  failed = false;
  void ctx.api.get<ChargesAnswer>('charges').then((r: Result<ChargesAnswer>) => {
    if (!live(ctx)) return;
    loading = false;
    loadedOnce = true;
    loadedAt = Date.now();
    if (r.ok) {
      off = false;
      data = cleanAnswer(r.value);
      if (data) ctx.saved.write(SAVED_KEY, data);
    } else if (r.failure.status === 404) {
      off = true;
      data = null;
    } else {
      failed = true;
    }
    ctx.rerender();
  });
}

function report(ctx: SectionCtx, c: ResidentCharge): void {
  if (busy || !ctx.online) return;
  busy = true;
  message = null;
  ctx.rerender();
  const text = note.trim();
  void ctx.api.send<{ charge: ResidentCharge }>('POST', `charges/${c.id}/report`, { ...(means ? { means } : {}), ...(text ? { note: text } : {}) }).then((r) => {
    if (!live(ctx)) return;
    busy = false;
    if (!r.ok && r.failure.status === 422) {  // the note was refused: the box stays open with the text, to fix it
      message = { key: 'noteRefused', ok: false };
      ctx.rerender();
      return;
    }
    asking = null;
    means = null;
    note = '';
    if (r.ok) message = { key: r.value.charge?.state === 'paid' ? 'sentPaid' : 'sentReported', ok: true };
    else message = { key: r.failure.code === 'report_off' ? 'reportOff' : r.failure.status === 404 ? 'moved' : r.failure.offline ? 'needsConnection' : 'failed', ok: false };
    loading = false;
    load(ctx);
  });
}

function copyLink(ctx: SectionCtx, c: ResidentCharge): void {
  const done = () => {
    if (!live(ctx)) return;
    copied = c.id;
    ctx.rerender();
  };
  try {
    void navigator.clipboard?.writeText(c.pay_link).then(done, () => undefined);
  } catch {
    /* no clipboard: the link stays visible to copy by hand */
  }
}

function stateTag(ctx: SectionCtx, s: State): HTMLElement {
  const cls = s === 'paid' ? 'tag ok' : s === 'late' ? 'tag warn' : 'tag';
  return h('span', { class: cls, attrs: { 'data-state': s } }, say(ctx, s));
}

function noticeLine(ctx: SectionCtx, c: ResidentCharge): HTMLElement | null {
  if (!c.notice) return null;
  const key: PayKey = c.notice === 'before' ? 'noticeBefore' : c.notice === 'due_today' ? 'noticeToday' : 'noticeLate';
  return h('p', { class: 'note', attrs: { 'data-notice': c.notice } }, icon(c.notice === 'late' ? ICONS.alert : ICONS.clock), h('span', null, say(ctx, key, { date: dayOf(ctx.lang, c.due_date) })));
}

function reportBox(ctx: SectionCtx, c: ResidentCharge, allowed: boolean): HTMLElement | null {
  if (!allowed || !c.can_report) return null;
  if (!ctx.online) return h('p', { class: 'hint' }, say(ctx, 'needsConnection'));
  if (asking !== c.id) {
    return h('div', { class: 'actions' }, h('button', {
      class: 'btn', attrs: { type: 'button', 'data-action': 'i-paid' }, on: { click: () => { asking = c.id; means = null; note = ''; message = null; ctx.rerender(); } },
    }, icon(ICONS.check), say(ctx, 'iPaid')));
  }
  return h('div', { class: 'stack', attrs: { 'data-report': c.id } },
    h('span', { class: 'label' }, say(ctx, 'howPaid')),
    // two rows of choices: five side by side do not fit a phone
    h('div', { class: 'stack', attrs: { role: 'group', 'aria-label': say(ctx, 'howPaid') } },
      ...[MEANS.slice(0, 3), MEANS.slice(3)].map((row) => h('div', { class: 'seg wide' }, ...row.map((m) => h('button', {
        class: 'seg-btn', attrs: { type: 'button', 'aria-pressed': means === m ? 'true' : 'false', 'data-means': m },
        on: { click: () => { means = means === m ? null : m; ctx.rerender(); } },
      }, say(ctx, m)))))),
    noteField(ctx),
    h('div', { class: 'two-step' },
      h('button', { class: 'btn', attrs: { type: 'button', 'data-action': 'i-paid-confirm', disabled: busy }, on: { click: () => report(ctx, c) } }, say(ctx, 'confirm')),
      h('button', { class: 'btn soft', attrs: { type: 'button', 'data-action': 'i-paid-cancel' }, on: { click: () => { asking = null; means = null; note = ''; ctx.rerender(); } } }, say(ctx, 'cancel'))));
}

/** Q14: the optional note of "I paid" (one line; the counter is the browser's maxlength, the server checks again). */
function noteField(ctx: SectionCtx): HTMLElement {
  const input = h('input', { class: 'field', attrs: { type: 'text', maxlength: NOTE_MAX, autocomplete: 'off', 'data-field': 'note', 'aria-describedby': 'pay-note-hint' },
    on: { input: (e) => { note = (e.target as HTMLInputElement).value; } } });
  input.value = note;
  return h('label', { class: 'stack' }, h('span', { class: 'label' }, say(ctx, 'note')), input,
    h('span', { class: 'hint', attrs: { id: 'pay-note-hint' } }, say(ctx, 'noteHint')));
}

function chargeCard(ctx: SectionCtx, c: ResidentCharge, allowed: boolean): HTMLElement {
  return h('section', { class: 'card', attrs: { 'data-charge': c.id, 'data-charge-state': c.state, 'data-key': c.id } },
    h('div', { class: 'card-head' }, icon(WALLET), h('h2', { class: 'grow' }, c.title), stateTag(ctx, c.state)),
    h('ul', { class: 'facts' },
      h('li', null, h('b', null, moneyOf(c.amount_minor, c.currency, ctx.lang)), h('span', null, say(ctx, 'due', { date: dayOf(ctx.lang, c.due_date) }))),
      h('li', null, h('span', null, `${c.building} · ${unitOf(ctx.lang, c.unit_name, c.unit)}`)),
      c.payee ? h('li', null, h('span', { class: 'label' }, say(ctx, 'payee')), h('span', null, c.payee)) : null,
      c.pay_link ? h('li', { attrs: { 'data-pay-link': '' } }, h('span', { class: 'label' }, say(ctx, 'link')), h('span', { attrs: { dir: 'ltr' } }, c.pay_link)) : null),
    c.pay_link && c.state !== 'paid' && c.state !== 'exempt' ? h('div', { class: 'actions' }, h('button', {
      class: 'btn soft small', attrs: { type: 'button', 'data-action': 'copy-link' }, on: { click: () => copyLink(ctx, c) },
    }, copied === c.id ? say(ctx, 'copied') : say(ctx, 'copy'))) : null,
    c.state === 'paid' || c.state === 'exempt' ? null : noticeLine(ctx, c),
    reportBox(ctx, c, allowed));
}

const tab = (...inside: (Node | null)[]): Node => h('div', { class: 'section payments', attrs: { 'data-screen': 'payments' } }, ...inside);

function render(ctx: SectionCtx): Node {
  if (!live(ctx)) {
    resetPayments();
    owner = ownerOf(ctx);
  }
  const bill = billsScreen(ctx);
  if (bill) return tab(bill);
  const bills = billsCard(ctx, true);
  if (!loadedOnce && !loading) {
    const saved = cleanAnswer(ctx.saved.read<ChargesAnswer>(SAVED_KEY));
    if (saved && !data) data = saved;
  }
  if (ctx.online && !loading && (!loadedOnce || Date.now() - loadedAt > FRESH_MS)) load(ctx);
  const head = [h('h2', { class: 'section-title' }, say(ctx, 'title')), h('p', { class: 'lead' }, say(ctx, 'lead'))];
  const msg = message ? h('p', { class: message.ok ? 'note' : 'refusal', attrs: { role: message.ok ? 'status' : 'alert', 'data-pay-message': message.key } }, say(ctx, message.key)) : null;
  let body: Node;
  if (off) {
    if (bills) return tab(bills); // the committee keeps no payments here: the bills are the whole tab
    body = h('div', { class: 'empty', attrs: { 'data-payments-off': '' } }, icon(WALLET, 'ic big'), h('h2', null, say(ctx, 'off')), h('p', null, say(ctx, 'offBody')));
  } else if (!data) {
    body = failed || !ctx.online
      ? h('div', { class: 'stack' }, h('p', { class: 'refusal', attrs: { role: 'alert' } }, say(ctx, failed ? 'failed' : 'offline')),
        ctx.online ? h('button', { class: 'btn soft', attrs: { type: 'button', 'data-action': 'retry' }, on: { click: () => load(ctx) } }, say(ctx, 'retry')) : null)
      : h('p', { class: 'hint' }, say(ctx, 'loading'));
  } else if (!data.charges.length) {
    body = h('div', { class: 'empty', attrs: { 'data-no-charges': '' } }, icon(WALLET, 'ic big'), h('h2', null, say(ctx, 'empty')), h('p', null, say(ctx, 'emptyBody')));
  } else {
    const d = data;
    const units = unitsOf(d.charges);
    const pick = unitPick !== null && units.some((u) => u.key === unitPick) ? unitPick : null;
    body = h('div', { class: 'stack' },
      ctx.online ? null : h('p', { class: 'hint' }, say(ctx, 'offline')),
      !d.can_report ? h('p', { class: 'hint', attrs: { 'data-report-off': '' } }, say(ctx, 'reportOff')) : null,
      units.length > 1 ? unitPicker(ctx, units, pick) : null,
      ...d.charges.filter((c) => pick === null || unitKey(c) === pick).map((c) => chargeCard(ctx, c, d.can_report)));
  }
  return tab(bills, ...head, msg, body);
}

// ---------------------------------------------------------------- TENANTS-MULTI-UNIT: the unit picker

type UnitOf = Pick<ResidentCharge, 'building' | 'unit' | 'unit_name'>;
/** The picker's value of a row: its building and unit (each unit of the person has its own rows). UNIT-TYPES-2780: by the unit's name -
 * a room and a shop may carry the same number. */
export function unitKey(c: UnitOf): string {
  return `${c.building}|${c.unit_name?.he ?? c.unit}`;
}

/** The distinct units of the rows, in the order they first appear. */
export function unitsOf(charges: readonly UnitOf[]): (UnitOf & { key: string })[] {
  const out: (UnitOf & { key: string })[] = [];
  for (const c of charges) if (!out.some((u) => u.key === unitKey(c))) out.push({ key: unitKey(c), building: c.building, unit: c.unit, unit_name: c.unit_name });
  return out;
}

let unitPick: string | null = null;

/** All units, or one of them: shown only when the rows belong to more than one unit. */
function unitPicker(ctx: SectionCtx, units: ReturnType<typeof unitsOf>, pick: string | null): HTMLElement {
  const buildings = new Set(units.map((u) => u.building));
  const btn = (key: string | null, label: string) => h('button', { class: 'seg-btn', attrs: { type: 'button', 'aria-pressed': pick === key ? 'true' : 'false', 'data-unit-pick': key ?? 'all' },
    on: { click: () => { unitPick = key; ctx.rerender(); } } }, label);
  return h('div', { class: 'seg wide', attrs: { role: 'group', 'aria-label': text(ctx.lang, 'unitPick'), 'data-unit-picker': '' } },
    btn(null, text(ctx.lang, 'unitAll')),
    ...units.map((u) => btn(u.key, `${buildings.size > 1 ? `${u.building} · ` : ''}${unitOf(ctx.lang, u.unit_name, u.unit)}`)));
}

/** Forget what this section holds in memory (a sign-out, a test). */
function resetPayments(): void {
  unitPick = null;
  data = null;
  off = failed = loading = loadedOnce = busy = false;
  asking = null;
  means = null;
  message = null;
  copied = null;
  note = '';
  loadedAt = 0;
}

registerSection({
  id: 'payments',
  order: 30,
  feature: 'payments',
  label: PAY_WORDS.tab,
  icon: WALLET,
  render,
  leave: leaveBills,
});
