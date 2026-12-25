/**
 * RESIDENT-BILLS-UI-2800: a resident's electricity and water bills (server: docs/changes/RESIDENT-BILLS-2790.md; screens:
 * docs/changes/RESIDENT-BILLS-UI-2800.md). A part of its own, loaded by section-bills.ts once the gate has answered that this person has bills.
 *  - the card (home, and the top of the payments tab): what is to pay now and by when; a press opens the bill;
 *  - inside the payments tab: all the bills, one bill (its lines, the meter, the file) and the consumption by month.
 * The page collects no money: "I paid" only tells the management, and its answer is the gate's. A bill corrected after it was paid asks for
 * nothing. Nothing is saved on the phone. What is kept in memory is one person's (the page's generation and the device): every answer
 * asks `live` first, and a sign-out empties it at once. Own rules in one constructable sheet (the page's sheet is in its first load).
 */
import type { Bill, BillPlace, BillRow, Bills, Failure, Usage, UsageKind } from './api';
import { askedOf, cardRows, changeOf, dayText, dueOf, fileLang, fileName, gapOf, isDue, isNil, isRunning, minorOf, monthText, numOf, numText, periodText, placeName, placeNames, placesOf, priceText, rangeText, siteOf, stepOf, STEPS, todayOf, waitsForBill, whenText, type FileLang, type Kind } from './bills-logic';
import { h, icon, ICONS, noticeLink, saveFile } from './dom';
import { writeRefusal } from './flow';
import type { SectionCtx } from './registry';
import { MEANS, moneyOf, PAY_WORDS, type Means } from './section-payments';
import { fill, text, unitOf, type Words } from './text';

const BILL_WORDS = {
  both: { he: 'חשמל ומים', en: 'Electricity and water' },
  electricity: { he: 'חשמל', en: 'Electricity' },
  water: { he: 'מים', en: 'Water' },
  toPay: { he: 'לתשלום', en: 'To pay' },
  nil: { he: 'אין מה לשלם', en: 'Nothing to pay' },
  toPayN: { he: 'לתשלום: {n}', en: 'To pay: {n}' },
  allPaid: { he: 'הכול שולם', en: 'All paid' },
  all: { he: 'כל החשבונות', en: 'All bills' },
  mine: { he: 'הצריכה שלי', en: 'My consumption' },
  none: { he: 'עוד אין חשבונות', en: 'No bills yet' },
  noneBody: { he: 'החשבון הראשון יופיע כאן אחרי שההנהלה תפיק אותו.', en: 'Your first bill appears here once the management issues it.' },
  now: { he: 'לתשלום עכשיו', en: 'To pay now' },
  before: { he: 'חשבונות קודמים', en: 'Previous bills' },
  more: { he: 'עוד חשבונות', en: 'More bills' },
  oldest: { he: 'חשבונות ישנים יותר אפשר לקבל מההנהלה.', en: 'Older bills are available from the management.' },
  since: { he: 'מוצגים חשבונות מ־{from}.', en: 'Bills are shown from {from}.' },
  until: { he: 'מוצגים חשבונות מ־{from} עד {to}.', en: 'Bills are shown from {from} to {to}.' },
  reported: { he: 'דווח - ממתין לאישור ההנהלה', en: 'Reported - waiting for the management' },
  waiting: { he: 'דיווחתם ב־{date} ששילמתם. ממתין לאישור ההנהלה.', en: 'You reported a payment on {date}. Waiting for the management.' },
  declined: { he: 'ההנהלה לא אישרה את התשלום. אפשר לבדוק איתה, ואפשר לדווח שוב.', en: 'The management did not confirm the payment. You can ask them, and you can report it again.' },
  paidOn: { he: 'שולם ב־{date}', en: 'Paid on {date}' },
  part: { he: 'התקבלו {sum} ב־{date}, מתוך {total}.', en: '{sum} of {total} was received on {date}.' },
  credit: { he: 'סכום החשבון {total}. ירדו ממנו {sum} ששולמו בעודף על חשבון קודם.', en: 'The bill is {total}. {sum} that was overpaid on an earlier bill was taken off it.' },
  takenBack: { he: 'אישור התשלום בוטל.', en: 'The payment confirmation was cancelled.' },
  received: { he: 'התשלום התקבל ב־{date}.', en: 'The payment was received on {date}.' },
  receipt: { he: 'אישור תשלום', en: 'Payment confirmation' },
  receiptNote: { he: 'זהו אישור על התשלום, לא חשבונית מס.', en: 'This confirms the payment; it is not a tax invoice.' },
  payDay: { he: 'תאריך', en: 'Date' },
  paySum: { he: 'סכום', en: 'Amount' },
  payMeans: { he: 'אמצעי תשלום', en: 'Paid by' },
  payName: { he: 'על שם', en: 'In the name of' },
  corrected: { he: 'תוקן אחרי שסומן כשולם', en: 'Corrected after it was marked as paid' },
  correctedOnly: { he: 'החשבון הזה תוקן אחרי שסומן כשולם.', en: 'This bill was corrected after it was marked as paid.' },
  marked: { he: 'החשבון הקודם סומן כשולם: {was}', en: 'The previous bill was marked as paid: {was}' },
  markedBill: { he: 'מספר {number}, {date}', en: 'No. {number}, {date}' },
  refund: { he: 'להחזר {sum}', en: 'Refund due: {sum}' },
  add: { he: 'להשלמה {sum}', en: 'Balance due: {sum}' },
  noGap: { he: 'אין הפרש', en: 'No difference' },
  settle: { he: 'את ההפרש מסדרים מול ההנהלה.', en: 'The difference is settled with the management.' },
  nothingNow: { he: 'אין מה לשלם.', en: 'There is nothing to pay.' },
  outside: { he: 'התשלום נעשה מחוץ לאפליקציה. "שילמתי" רק מודיע להנהלה.', en: 'The payment itself happens outside the app. "I paid" only tells the management.' },
  andMore: { he: '{names} ועוד {n}', en: '{names} and {n} more' },
  howTo: { he: 'איך משלמים', en: 'How to pay' },
  payee: PAY_WORDS.payee,
  bank: { he: 'בנק', en: 'Bank' },
  branch: { he: 'סניף', en: 'Branch' },
  account: { he: 'חשבון בנק', en: 'Bank account' },
  site: PAY_WORDS.link,
  phone: { he: 'טלפון לבירורים', en: 'Phone for questions' },
  sent: { he: 'הדיווח נשלח. ההנהלה תאשר את התשלום.', en: 'Sent. The management will confirm the payment.' },
  file: { he: 'קובץ החשבון', en: 'Bill file' },
  fileEn: { he: 'הקובץ באנגלית', en: 'File in English' },
  fileHe: { he: 'הקובץ בעברית', en: 'File in Hebrew' },
  fileBusy: { he: 'מכין את הקובץ…', en: 'Preparing the file…' },
  fileFailed: { he: 'הקובץ לא נפתח. נסו שוב בעוד רגע.', en: 'The file did not open. Try again in a moment.' },
  fileInApp: { he: 'את קובץ החשבון אפשר להוריד כשפותחים את הדף הזה בדפדפן.', en: 'The bill file can be downloaded when you open this page in a browser.' },
  details: { he: 'פירוט', en: 'Details' },
  period: { he: 'תקופה', en: 'Period' },
  readBefore: { he: 'קריאה קודמת', en: 'Previous reading' },
  readNow: { he: 'קריאה נוכחית', en: 'Current reading' },
  readNone: { he: 'לא נקלטה', en: 'Not recorded' },
  meter: { he: 'מונה {n}', en: 'Meter {n}' },
  used: { he: 'צריכה', en: 'Consumption' },
  energyLine: { he: 'צריכת חשמל', en: 'Electricity used' },
  waterLine: { he: 'צריכת מים', en: 'Water used' },
  sewageLine: { he: 'ביוב', en: 'Sewage' },
  net: { he: 'לפני מע״מ', en: 'Before VAT' },
  vat: { he: 'מע״מ', en: 'VAT' },
  total: { he: 'סך הכול', en: 'Total' },
  number: { he: 'מספר חשבון', en: 'Bill number' },
  issued: { he: 'הופק בתאריך', en: 'Issued on' },
  gone: { he: 'החשבון הזה כבר לא זמין', en: 'This bill is no longer available' },
  goneBody: { he: 'ייתכן שהוא בוטל או הוחלף בחשבון אחר.', en: 'It may have been cancelled or replaced by another bill.' },
  kwh: { he: 'קוט״ש', en: 'kWh' },
  m3: { he: 'מ״ק', en: 'm³' },
  less: { he: '{n} פחות מבחודש הקודם', en: '{n} less than the month before' },
  moreThan: { he: '{n} יותר מבחודש הקודם', en: '{n} more than the month before' },
  even: { he: 'כמו בחודש הקודם', en: 'The same as the month before' },
  running: { he: 'עד {date}. החודש עוד לא נגמר.', en: 'Until {date}. The month is not over yet.' },
  counted: { he: 'נספר מ־{from} עד {to}', en: 'Counted from {from} to {to}' },
  partly: { he: 'חלק מהימים לא נמדדו', en: 'Some of the days were not measured' },
  noData: { he: 'אין נתונים', en: 'No data' },
  noUse: { he: 'עוד אין נתוני צריכה', en: 'No consumption data yet' },
  billed: { he: 'חויב', en: 'Billed' },
  notBilled: { he: 'עוד לא חויב', en: 'Not billed yet' },
  days: { he: 'הימים {from} עד {to} עוד לא חויבו. החשבון עליהם יופק בנפרד.', en: '{from} to {to} have not been billed yet. A separate bill will be made for them.' },
  allPlaces: { he: 'הכול', en: 'All' },
} satisfies Record<string, Words>;
type Key = keyof typeof BILL_WORDS;

const NEXT = 'M9 6l6 6-6 6';
const KIND_ICON: Record<Kind, string> = { electricity: ICONS.bolt, water: ICONS.drop };
const PAGE = 12;
const FRESH_MS = 60_000;

/* one part of the page: rows that open a bill, facts in two columns, and the months. A bar's height is a step (`data-h`), since the
   gate's CSP lets no element carry a style of its own */
// (100vw - 4.5rem is the inside of a card on a phone: a sum in the millions stays whole there with the text at 200% as well)
const CSS = `.bl-rows{display:flex;flex-direction:column}
.bl-row{display:flex;flex-wrap:wrap;align-items:center;gap:.75rem;inline-size:100%;min-block-size:3.75rem;padding:.625rem 0;border:0;border-block-start:var(--sw-hair) solid var(--sw-border);background:transparent;text-align:start;transition:opacity 120ms var(--sw-ease)}
.bl-row:first-child{border-block-start:0}.bl-row:active{opacity:.6}
.bl-ic{display:grid;place-items:center;flex:none;inline-size:2.5rem;block-size:2.5rem;border-radius:var(--sw-r-sm);background:var(--sw-accent-soft);color:var(--sw-accent-text)}
.bl-row .grow{flex:1 1 7.5rem}
.bl-row b{display:block;font-weight:650;line-height:1.3;overflow-wrap:anywhere}
.note{overflow-wrap:anywhere}.bl-row small{overflow-wrap:anywhere;font-size:.875rem;line-height:1.35;color:var(--sw-text-2)}
.bl-row small.late{color:var(--sw-warning);font-weight:600}
.bl-sum{flex:none;margin-inline-start:auto;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}
.bl-row>.flip{inline-size:1.125rem;block-size:1.125rem;color:var(--sw-text-3)}
.card .bl-big{font-size:min(2.125rem,(100vw - 4.5rem)/8);font-weight:700;line-height:1.15;color:var(--sw-text);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.bl-big small{display:inline;font-size:min(1.125rem,6vw);font-weight:650;color:var(--sw-text-2)}
.card .bl-due{font-size:1rem}.card .bl-due.late{color:var(--sw-warning);font-weight:600}
.bl-ok{color:var(--sw-success)}
.bl-head{flex-wrap:wrap;align-items:flex-start}.bl-head .grow{flex:1 1 7rem;overflow-wrap:anywhere}
[data-bills-head]:focus{outline:none}
.bl-facts{list-style:none;margin:0;padding:0}
.bl-facts li{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:0 1rem;padding-block:.5625rem;border-block-start:var(--sw-hair) solid var(--sw-border);font-size:.9375rem}
.bl-facts li:first-child{border-block-start:0}
.bl-facts span{flex:1 1 5rem;color:var(--sw-text-2);min-inline-size:0;overflow-wrap:anywhere}.bl-facts b{margin-inline-start:auto;font-weight:650;text-align:end;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.bl-facts .num{font-size:min(1em,(100vw - 4.5rem)/9);overflow-wrap:normal}
.bl-facts .bl-total{font-size:1.0625rem}.bl-facts .bl-total span{color:var(--sw-text);font-weight:700}
.seg.bl-pick{grid-template-columns:repeat(auto-fit,minmax(min(100%,8.5rem),1fr))}.bl-pick .seg-btn{overflow-wrap:anywhere}
.bl-means .seg{flex-wrap:wrap;border-radius:1.625rem}
.bl-foot{text-align:center}
.bl-how{white-space:pre-line;overflow-wrap:anywhere}
.bl-facts .notice-link{margin-block:-.5625rem;padding-block:.8125rem;font-size:inherit;color:var(--sw-accent-text)}
.bl-bars{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,3rem);gap:.125rem;border-block-end:0}
.bl-bar{display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:.375rem;block-size:9rem;min-inline-size:0;padding:0;border:0;background:transparent;color:var(--sw-text-3);font-size:min(.75rem,3.4vw);font-variant-numeric:tabular-nums}
.bl-bar i{inline-size:min(78%,1.625rem);border-radius:.25rem .25rem 0 0;background:var(--sw-accent);opacity:.7;transition:opacity 120ms var(--sw-ease)}
.bl-bar i.wait{background:transparent;border:.125rem dashed var(--sw-accent);border-block-end-style:solid}
.bl-bar i.none{display:none}
.bl-bar[aria-pressed='true']{color:var(--sw-text);font-weight:700}.bl-bar[aria-pressed='true'] i{opacity:1}
.bl-key{display:flex;flex-wrap:wrap;gap:.375rem 1.125rem;color:var(--sw-text-2);font-size:.8125rem}
.bl-key span{display:inline-flex;align-items:center;gap:.4375rem}
.bl-key i{inline-size:.875rem;block-size:.875rem;border-radius:.1875rem;background:var(--sw-accent);opacity:.7}
.bl-key i.wait{background:transparent;border:.125rem dashed var(--sw-accent)}
@media (max-width:22.5em){.bl-row>.flip{display:none}.bl-row{gap:.5rem}}
${Array.from({ length: STEPS + 1 }, (_, n) => `.bl-bar i[data-h='${n}']{block-size:${(n * 0.14 || 0.125).toFixed(2)}rem}`).join('')}`;
let sheet: CSSStyleSheet | null = null;

function adopt(): void {
  try {
    if (!sheet) {
      sheet = new CSSStyleSheet();
      sheet.replaceSync(CSS);
    }
    if (!document.adoptedStyleSheets.includes(sheet)) document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  } catch {
    // an older engine draws the bills with the page's own rules only
  }
}

// ---------------------------------------------------------------- one person's state

type View = { at: 'list' } | { at: 'use' } | { at: 'bill'; kind: Kind; id: string; from: 'home' | 'tab' | 'list' };

const fresh = (owner = '') => ({
  owner,
  data: null as Bills | null,
  readAt: 0,
  reading: false,
  view: null as View | null,
  /** the open bill: null while it is on its way */
  one: null as Bill | null,
  use: null as Usage | null,
  /** what went wrong with the screen that is open; `gone`: the gate has no such bill (any more) */
  wrong: null as Failure | 'gone' | null,
  asking: false,
  means: null as Means | null,
  sending: false,
  /** the language of the file that is on its way */
  filing: null as FileLang | null,
  said: null as { words: string; ok: boolean } | null,
  place: null as string | null,
  shown: PAGE,
  /** the month picked in each chart */
  month: {} as Record<string, string>,
  listAt: 0,
});
let s = fresh();
let letFile: (() => void) | null = null;

const ownerOf = (ctx: SectionCtx): string => `${ctx.generation}:${ctx.me.device.id}`;
const live = (ctx: SectionCtx): boolean => ownerOf(ctx) === s.owner;
const say = (ctx: SectionCtx, key: Key, vars: Record<string, string | number> = {}): string => fill(ctx.t(BILL_WORDS[key]), vars);
const day = (ctx: SectionCtx, d: string): string => dayText(ctx.lang, d);
/** The first and the last day of a period, each with its hour when somebody came or left inside it. */
const edges = (ctx: SectionCtx, p: BillRow['period']) => ({ from: whenText(ctx.lang, p.start, p.start_time), to: whenText(ctx.lang, p.end, p.end_time) });
const money = (ctx: SectionCtx, total: string): string => (numOf(total) === null ? say(ctx, 'noData') : moneyOf(minorOf(total), 'ILS', ctx.lang));
const unitsOf = (ctx: SectionCtx, places: BillPlace[]): string => placeNames(ctx.lang, places, (names, n) => say(ctx, 'andMore', { names, n }));
/** The units beside a row, for a person of more than one: with one unit the page's own head says it on every screen. */
const beside = (ctx: SectionCtx, places: BillPlace[]): string => (placesOf([...(s.data?.items ?? []), ...(s.use?.items ?? [])]).length > 1 ? unitsOf(ctx, places) : '');
const num = (ctx: SectionCtx, v: string | number, places: number): string => (numOf(v) === null ? say(ctx, 'noData') : numText(ctx.lang, v, places));
const count = (ctx: SectionCtx, q: string | number, unit: 'kwh' | 'm3'): string => num(ctx, q, unit === 'kwh' ? 1 : 2);
const amount = (ctx: SectionCtx, q: string | number, unit: 'kwh' | 'm3'): string => `${count(ctx, q, unit)} ${say(ctx, unit)}`;
const why = (ctx: SectionCtx, f: Failure): string => {
  const w = writeRefusal(f);
  return text(ctx.lang, w.key, w.vars);
};

export function takeBills(ctx: SectionCtx, answer: Bills): void {
  adopt();
  s = fresh(ownerOf(ctx));
  s.data = answer;
  s.readAt = Date.now();
}

/** The payments tab is no longer drawn: the open bill closes and its file's address is let go; `ended`: the person is gone. */
export function leave(ended: boolean): void {
  letFile?.();
  letFile = null;
  if (ended) s = fresh();
  else closeView();
}

function closeView(): void {
  s.view = s.one = s.wrong = s.said = s.means = null;
  s.asking = false;
}

/** The list again, quietly: what is on the screen stays until the answer. */
function again(ctx: SectionCtx): void {
  if (s.reading || !ctx.online) return;
  s.reading = true;
  void ctx.api.get<Bills>('bills').then((r) => {
    if (!live(ctx)) return;
    s.reading = false;
    s.readAt = Date.now();
    if (r.ok) s.data = r.value;
    else if (r.failure.status === 404) {
      closeView();
      s.data = s.use = null; // not his to see any more
    }
    ctx.rerender();
  });
}

function open(ctx: SectionCtx, view: View | null, tab = 'payments'): void {
  if (s.view?.at === 'list') s.listAt = globalThis.scrollY ?? 0;
  const back = s.view?.at === 'bill' && view?.at === 'list';
  closeView();
  s.view = view;
  if (view) read(ctx);
  ctx.go(tab); // the page's own way to a screen: its top, and the tab it belongs to
  if (back) globalThis.scrollTo?.(0, s.listAt);
  document.querySelector<HTMLElement>('[data-bills-head]')?.focus({ preventScroll: true });
}

/** What the open screen needs from the gate. */
function read(ctx: SectionCtx): void {
  const view = s.view;
  if (!view || view.at === 'list') return;
  s.wrong = null;
  const path = view.at === 'use' ? 'bills/usage' : `bills/${view.kind}/${view.id}`;
  void ctx.api.get<Bill & Usage>(path).then((r) => {
    if (!live(ctx) || s.view !== view) return;
    if (r.ok) {
      // a month whose number cannot be read is a month without data
      if (view.at === 'use') s.use = { items: r.value.items.map((k) => ({ ...k, months: k.months.map((m) => (numOf(m.quantity) === null ? { ...m, quantity: null } : m)) })) };
      else s.one = r.value;
    } else if (r.failure.status === 404) {
      s.wrong = 'gone';
      again(ctx);
    } else s.wrong = r.failure;
    ctx.rerender();
  });
}

function report(ctx: SectionCtx, b: BillRow): void {
  if (s.sending) return;
  s.sending = true;
  s.said = null;
  const view = s.view;
  void ctx.api.send<{ bill: BillRow }>('POST', `bills/${b.kind}/${b.id}/report`, s.means ? { means: s.means } : {}).then((r) => {
    if (!live(ctx)) return;
    s.sending = false;
    if (r.ok) {
      const now = r.value.bill;
      if (s.view === view) {
        s.asking = false;
        s.said = { words: say(ctx, 'sent'), ok: true };
      }
      if (s.one?.bill.id === now.id) s.one = { ...s.one, bill: { ...s.one.bill, ...now } };
      if (s.data) s.data = { ...s.data, items: s.data.items.map((x) => (x.id === now.id && x.kind === now.kind ? { ...x, ...now } : x)) };
    } else if (s.view === view) s.said = { words: why(ctx, r.failure), ok: false };
    ctx.rerender();
  });
  ctx.rerender();
}

/** BILL-PDF-ENGLISH-2810: the bill is the Hebrew file, and an English translation stands beside it (an address of its own: the gate takes no query). */
function file(ctx: SectionCtx, b: BillRow, lang: FileLang): void {
  if (s.filing) return;
  s.filing = lang;
  s.said = null;
  const view = s.view;
  void ctx.api.image(lang === 'en' ? `bills/${b.kind}/${b.id}/file/en` : `bills/${b.kind}/${b.id}/file`).then((r) => {
    if (!live(ctx)) return;
    s.filing = null;
    if (s.view === view) { // whoever left the bill meanwhile gets no file on his way
      if (r.ok && r.value.type.startsWith('application/pdf')) {
        letFile?.();
        letFile = saveFile(r.value, fileName(b.number, lang));
      } else s.said = { words: !r.ok && r.failure.status !== 409 ? why(ctx, r.failure) : say(ctx, 'fileFailed'), ok: false };
    }
    ctx.rerender();
  });
  ctx.rerender();
}

// ---------------------------------------------------------------- small parts

const button = (action: string, label: string, run: () => void, cls = 'btn', off = false): HTMLElement =>
  h('button', { class: cls, attrs: { type: 'button', 'data-action': action, disabled: off }, on: { click: run } }, label);
const note = (ic: string, words: string, name: string): HTMLElement => h('p', { class: 'note', attrs: { 'data-note': name } }, icon(ic), h('span', null, words));
const card = (key: string, ...inside: (Node | null)[]): HTMLElement => h('section', { class: 'card', attrs: { 'data-card': key, 'data-key': key } }, ...inside);

/** The line under a bill: until when, or what became of it. */
function stateOf(ctx: SectionCtx, b: BillRow): { words: string; late: boolean } {
  if (b.state === 'paid') return { words: b.receipt?.paid_on ? say(ctx, 'paidOn', { date: day(ctx, b.receipt.paid_on) }) : ctx.t(PAY_WORDS.paid), late: false };
  if (b.state === 'corrected_after_payment') return { words: say(ctx, 'corrected'), late: false };
  if (!isDue(b)) return { words: say(ctx, isNil(b) ? 'nil' : 'reported'), late: false };
  if (!b.due_on) return { words: say(ctx, 'toPay'), late: false };
  const today = todayOf();
  const words = b.due_on < today ? PAY_WORDS.noticeLate : b.due_on === today ? PAY_WORDS.noticeToday : PAY_WORDS.due;
  return { words: fill(ctx.t(words), { date: day(ctx, b.due_on) }), late: b.due_on <= today };
}

function row(ctx: SectionCtx, b: BillRow, from: 'home' | 'tab' | 'list'): HTMLElement {
  const state = stateOf(ctx, b);
  return h('button', { class: 'bl-row', attrs: { type: 'button', 'data-bill': b.id, 'data-state': b.state, 'data-key': `${b.kind}-${b.id}` },
    on: { click: () => open(ctx, { at: 'bill', kind: b.kind, id: b.id, from }) } },
  h('span', { class: 'bl-ic' }, icon(KIND_ICON[b.kind])),
  h('span', { class: 'grow' }, h('b', null, `${say(ctx, b.kind)} · ${periodText(ctx.lang, b.period)}`), beside(ctx, b.places) ? h('small', null, beside(ctx, b.places)) : null,
    h('small', { class: state.late ? 'late' : '' }, state.words)),
  h('span', { class: 'bl-sum' }, h('bdi', null, money(ctx, askedOf(b)))), icon(NEXT, 'ic flip'));
}

function unbilled(ctx: SectionCtx, d: Bills): HTMLElement[] {
  return d.unbilled.map((u) => h('p', { class: 'note', attrs: { 'data-note': 'unbilled' } }, icon(ICONS.clock),
    h('span', null, `${[say(ctx, u.kind), beside(ctx, u.places)].filter(Boolean).join(' · ')}: ${say(ctx, 'days', edges(ctx, u.period))}`)));
}

/** Both kinds by one name, a building that bills only one of them by its own. */
function titleOf(ctx: SectionCtx, d: Bills): string {
  const kinds = new Set([...d.items, ...d.unbilled].map((x) => x.kind));
  return say(ctx, kinds.size === 1 ? [...kinds][0] : 'both');
}

function tag(ctx: SectionCtx, d: Bills): HTMLElement | null {
  const n = d.items.filter(isDue).length;
  if (n) return h('span', { class: 'tag warn' }, n > 1 ? say(ctx, 'toPayN', { n }) : say(ctx, 'toPay'));
  return d.items.length && d.items.every((b) => b.state === 'paid') ? h('span', { class: 'tag ok' }, say(ctx, 'allPaid')) : null;
}

const top = (ctx: SectionCtx, title: string, back: () => void): HTMLElement => h('div', { class: 'stack', attrs: { 'data-key': 'top' } },
  h('button', { class: 'btn back soft', attrs: { type: 'button', 'data-action': 'bills-back' }, on: { click: back } }, icon(ICONS.back, 'ic flip'), text(ctx.lang, 'back')),
  title ? h('h2', { class: 'section-title', attrs: { tabindex: -1, 'data-bills-head': '' } }, title) : null);

// ---------------------------------------------------------------- the card: home, and the top of the payments tab

export function drawCard(ctx: SectionCtx, tab: boolean): Node | null {
  if (ctx.online && Date.now() - s.readAt > FRESH_MS) again(ctx);
  const d = s.data;
  if (!d) return null;
  const rows = cardRows(d);
  return card('bills',
    h('div', { class: 'card-head bl-head' }, h('h2', { class: 'grow' }, titleOf(ctx, d)), tag(ctx, d)),
    rows.length ? h('div', { class: 'bl-rows' }, ...rows.map((b) => row(ctx, b, tab ? 'tab' : 'home'))) : h('p', null, say(ctx, 'noneBody')),
    ctx.online ? null : h('p', { class: 'hint' }, ctx.t(PAY_WORDS.offline)),
    h('div', { class: 'actions' },
      rows.length ? button('bills-all', say(ctx, 'all'), () => open(ctx, { at: 'list' }), 'btn soft small') : null,
      button('bills-use', say(ctx, 'mine'), () => open(ctx, { at: 'use' }), 'btn soft small')));
}

// ---------------------------------------------------------------- the screens inside the payments tab

export function drawScreen(ctx: SectionCtx): Node | null {
  const { view, data } = s;
  if (!view || !data) return null;
  const inside = view.at === 'list' ? list(ctx, data) : view.at === 'use' ? consumption(ctx, data) : one(ctx, view, data);
  return h('div', { class: 'section', attrs: { 'data-view': view.at, 'data-key': view.at === 'bill' ? `${view.kind}-${view.id}` : view.at } }, ...inside);
}

/** The gate did not answer: why, and the way to ask again. */
function trouble(ctx: SectionCtx): HTMLElement {
  const f = s.wrong as Failure;
  return h('div', { class: 'stack', attrs: { 'data-key': 'trouble' } }, h('p', { class: 'refusal', attrs: { role: 'alert' } }, why(ctx, f)),
    button('retry', text(ctx.lang, 'retry'), () => { read(ctx); ctx.rerender(); }, 'btn soft'));
}

/** One of the person's units, or all of them: only when the gate named more than one. */
function picker(ctx: SectionCtx, places: BillPlace[]): HTMLElement | null {
  if (places.length < 2) return null;
  const pick = (value: string | null, label: string) => h('button', { class: 'seg-btn', attrs: { type: 'button', 'aria-pressed': s.place === value ? 'true' : 'false', 'data-place': value ?? '' },
    on: { click: () => { s.place = value; s.shown = PAGE; ctx.rerender(); } } }, label);
  return h('div', { class: 'seg langs bl-pick', attrs: { role: 'group', 'aria-label': text(ctx.lang, 'unitPick'), 'data-key': 'places' } },
    pick(null, say(ctx, 'allPlaces')), ...places.map((p) => pick(p.id, placeName(ctx.lang, p))));
}

function list(ctx: SectionCtx, d: Bills): (Node | null)[] {
  const places = placesOf(d.items);
  if (!places.some((p) => p.id === s.place)) s.place = null;
  const mine = d.items.filter((b) => !s.place || b.places.some((p) => p.id === s.place));
  const due = dueOf(mine);
  const rest = mine.filter((b) => !isDue(b));
  const shown = rest.slice(0, s.shown);
  const all = shown.length === rest.length;
  return [
    top(ctx, titleOf(ctx, d), () => open(ctx, null)),
    picker(ctx, places),
    due.length ? card('due', h('h2', null, say(ctx, 'now')), h('div', { class: 'bl-rows' }, ...due.map((b) => row(ctx, b, 'list')))) : null,
    ...unbilled(ctx, d),
    button('bills-use', say(ctx, 'mine'), () => open(ctx, { at: 'use' }), 'btn soft'),
    rest.length ? card('before', h('h2', null, say(ctx, 'before')), h('div', { class: 'bl-rows' }, ...shown.map((b) => row(ctx, b, 'list'))),
      all ? null : button('bills-more', say(ctx, 'more'), () => { s.shown += PAGE; ctx.rerender(); }, 'btn soft small')) : null,
    h('p', { class: 'hint bl-foot' }, d.until ? say(ctx, 'until', { from: day(ctx, d.since), to: day(ctx, d.until) }) : say(ctx, 'since', { from: day(ctx, d.since) }),
      d.more && all ? ` ${say(ctx, 'oldest')}` : null),
  ];
}

// ---------------------------------------------------------------- one bill

function one(ctx: SectionCtx, view: View & { at: 'bill' }, d: Bills): (Node | null)[] {
  const back = () => (view.from === 'home' ? open(ctx, null, 'home') : open(ctx, view.from === 'list' ? { at: 'list' } : null));
  const b = s.one?.bill ?? d.items.find((x) => x.id === view.id && x.kind === view.kind);
  if (s.wrong === 'gone' || !b) {
    return [top(ctx, '', back), h('div', { class: 'empty', attrs: { 'data-gone': '' } }, icon(ICONS.inbox, 'ic big'), h('h2', { attrs: { tabindex: -1, 'data-bills-head': '' } }, say(ctx, 'gone')), h('p', null, say(ctx, 'goneBody')))];
  }
  const state = stateOf(ctx, b);
  const settled = b.state === 'paid' || b.state === 'corrected_after_payment';
  return [
    top(ctx, '', back),
    card('bill',
      h('div', { class: 'card-head bl-head' }, icon(KIND_ICON[b.kind]), h('h2', { class: 'grow', attrs: { tabindex: -1, 'data-bills-head': '' } }, `${say(ctx, b.kind)} · ${periodText(ctx.lang, b.period)}`),
        b.state === 'paid' ? h('span', { class: 'tag ok' }, ctx.t(PAY_WORDS.paid)) : isDue(b) ? h('span', { class: 'tag warn' }, state.late && b.due_on! < todayOf() ? ctx.t(PAY_WORDS.late) : say(ctx, 'toPay')) : null),
      h('p', null, unitsOf(ctx, b.places)),
      h('p', { class: 'bl-big' }, h('bdi', null, money(ctx, askedOf(b)))),
      (isDue(b) && b.due_on) || isNil(b) ? h('p', { class: `bl-due${state.late ? ' late' : ''}` }, state.words) : null,
      ...becameOf(ctx, b),
      s.said ? h('p', { class: s.said.ok ? 'note bl-ok' : 'refusal', attrs: { role: s.said.ok ? 'status' : 'alert', 'data-said': '' } }, s.said.words) : null,
      s.asking && b.can_report && ctx.online ? askMeans(ctx, b) : actions(ctx, b)),
    settled || isNil(b) ? null : howOf(ctx, s.one),
    b.receipt ? receiptOf(ctx, b.receipt) : null,
    s.wrong ? trouble(ctx) : s.one ? details(ctx, s.one) : h('p', { class: 'hint' }, text(ctx.lang, 'loading')),
  ];
}

/** What happened to the bill, in a sentence: received, reported, not confirmed, corrected after it was paid. */
function becameOf(ctx: SectionCtx, b: BillRow): (Node | null)[] {
  const was = b.corrected, gap = gapOf(was?.difference); // an answer of before 2.81 has no difference
  const settles = b.state === 'corrected_after_payment'; // else, by the setting of the office, it is a bill to pay and the difference stays beside it
  // `settles`: the server's sentence on a bill that is to pay; there it stands first, beside the sum
  const line = gap && h('p', { attrs: { 'data-difference': gap.way } }, h('b', null, unitOf(ctx.lang, was!.settles, say(ctx, gap.way === 'none' ? 'noGap' : gap.way, { sum: money(ctx, gap.sum) }))));
  const beside = [b.payment_cancelled ? note(ICONS.alert, say(ctx, 'takenBack'), 'taken-back') : null,
    b.credit ? note(ICONS.check, say(ctx, 'credit', { sum: money(ctx, b.credit), total: money(ctx, b.total) }), 'credit') : null,
    b.state === 'to_pay' && b.received_on && askedOf(b) !== b.total ? note(ICONS.check, say(ctx, 'part', { sum: money(ctx, b.received ?? ''), date: day(ctx, b.received_on), total: money(ctx, b.total) }), 'part') : null, ...(was && gap ? [
    was.settles ? line : null,
    note(ICONS.refresh, say(ctx, 'marked', { was: money(ctx, was.paid_total) }), 'corrected'),
    h('p', { class: 'hint' }, say(ctx, 'markedBill', { number: was.number, date: day(ctx, was.paid_on) })),
    was.settles ? null : line,
  ] : settles ? [note(ICONS.refresh, say(ctx, 'correctedOnly'), 'corrected')] : [])];
  if (b.state === 'paid') return [b.receipt?.paid_on ? note(ICONS.check, say(ctx, 'received', { date: day(ctx, b.receipt.paid_on) }), 'paid') : null, ...beside];
  if (settles) return [...beside, h('p', null, say(ctx, gap?.way === 'none' ? 'nothingNow' : 'settle'))];
  if (!b.report || s.said?.ok) return beside;
  return [...beside, b.report.state === 'waiting' ? note(ICONS.clock, say(ctx, 'waiting', { date: day(ctx, b.report.on) }), 'waiting') : note(ICONS.alert, say(ctx, 'declined'), 'declined')];
}

function actions(ctx: SectionCtx, b: BillRow): Node | null {
  if (!ctx.online) return h('p', { class: 'hint' }, text(ctx.lang, 'needsConnection'));
  const app = ctx.appVersion !== null; // the residents' app keeps no file of the page
  const mine = fileLang(ctx.lang);
  const pdf = (lang: FileLang, action: string, words: Key) => button(action, say(ctx, s.filing === lang ? 'fileBusy' : words), () => file(ctx, b, lang), 'btn soft', !!s.filing);
  return h('div', { class: 'stack', attrs: { 'data-key': 'actions' } },
    h('div', { class: 'actions' },
      b.can_report && !isNil(b) ? button('bill-paid', ctx.t(PAY_WORDS.iPaid), () => { s.asking = true; s.means = s.said = null; ctx.rerender(); }) : null,
      ...(b.file && !app ? [pdf(mine, 'bill-file', 'file'), mine === 'en' ? pdf('he', 'bill-file-other', 'fileHe') : pdf('en', 'bill-file-other', 'fileEn')] : [])),
    b.can_report && !isNil(b) ? h('p', { class: 'hint' }, say(ctx, 'outside')) : null,
    b.file && app ? h('p', { class: 'hint' }, say(ctx, 'fileInApp')) : null);
}

/** "I paid", the same question as the committee's payments: how (optional), then send. */
function askMeans(ctx: SectionCtx, b: BillRow): HTMLElement {
  const words = ctx.t(PAY_WORDS.howPaid);
  return h('div', { class: 'stack', attrs: { 'data-key': 'means' } },
    h('span', { class: 'label' }, words),
    h('div', { class: 'stack bl-means', attrs: { role: 'group', 'aria-label': words } }, ...[MEANS.slice(0, 3), MEANS.slice(3)].map((line) => h('div', { class: 'seg wide' }, ...line.map((m) => h('button', {
      class: 'seg-btn', attrs: { type: 'button', 'aria-pressed': s.means === m ? 'true' : 'false', 'data-means': m }, on: { click: () => { s.means = s.means === m ? null : m; ctx.rerender(); } },
    }, ctx.t(PAY_WORDS[m])))))),
    h('div', { class: 'two-step' },
      button('bill-paid-confirm', ctx.t(PAY_WORDS.confirm), () => report(ctx, b), 'btn', s.sending),
      button('bill-paid-cancel', ctx.t(PAY_WORDS.cancel), () => { s.asking = false; ctx.rerender(); }, 'btn soft')));
}

/** A name and its value; a number (`num`) stays whole on one line, and the name gives way. Without a value there is no row. */
const fact = (label: string, value: string, cls = '', num = 'num'): HTMLElement | null => (value ? h('li', { class: cls }, h('span', null, label), h('b', { class: num }, h('bdi', null, value))) : null);

/** How to pay, as it was printed on this bill (the server chooses): the details that were filled, then its own words. The page itself collects nothing. */
function howOf(ctx: SectionCtx, one: Bill | null): HTMLElement | null {
  const how = one?.how_to_pay;
  const words = how?.text.trim();
  const site = how && noticeLink(how.link, siteOf(how.link));
  if (!how || (!words && !site && !(['payee', 'bank', 'branch', 'account', 'phone'] as const).some((k) => how[k]))) return null;
  return card('how', h('h2', null, say(ctx, 'howTo')),
    h('ul', { class: 'bl-facts' },
      ...(['payee', 'bank', 'branch', 'account'] as const).map((k) => fact(say(ctx, k), how[k], '', '')),
      site ? h('li', null, h('span', null, say(ctx, 'site')), h('b', null, h('bdi', null, site))) : null,
      fact(say(ctx, 'phone'), how.phone, '', '')),
    words ? h('p', { class: 'bl-how' }, words) : null);
}

/** What the management confirmed: when, how much, how, and in whose name. */
function receiptOf(ctx: SectionCtx, r: NonNullable<BillRow['receipt']>): HTMLElement {
  return card('receipt', h('h2', null, say(ctx, 'receipt')), h('ul', { class: 'bl-facts' },
    fact(say(ctx, 'payDay'), day(ctx, r.paid_on)),
    fact(say(ctx, 'paySum'), money(ctx, r.total)),
    r.means ? fact(say(ctx, 'payMeans'), ctx.t(PAY_WORDS[r.means]), '', '') : null,
    fact(say(ctx, 'payName'), r.name, '', '')),
  h('p', { class: 'hint' }, say(ctx, 'receiptNote')));
}

const amountOf = (ctx: SectionCtx, b: BillRow): string => (numOf(b.quantity) === null ? say(ctx, 'noData') : `${numText(ctx.lang, b.quantity, 3)} ${say(ctx, b.unit)}`);

function details(ctx: SectionCtx, x: Bill): HTMLElement {
  const { bill: b, lines, readings } = x;
  const reading = (v: string | null) => (numOf(v) === null ? say(ctx, 'readNone') : numText(ctx.lang, v!, 3));
  return card('details', h('h2', null, say(ctx, 'details')), h('ul', { class: 'bl-facts' },
    fact(say(ctx, 'period'), rangeText(ctx.lang, b.period), '', ''),
    ...readings.flatMap((r, i) => {
      const of = readings.length > 1 ? `${say(ctx, 'meter', { n: i + 1 })} · ` : '';
      return [fact(of + say(ctx, 'readBefore'), reading(r.start)), fact(of + say(ctx, 'readNow'), reading(r.end))];
    }),
    fact(say(ctx, 'used'), amountOf(ctx, b)),
    ...lines.map((l) => {
      const other = l.period.start !== b.period.start || l.period.end !== b.period.end;
      return h('li', null, h('span', null, [say(ctx, `${l.what}Line`), l.label].filter(Boolean).join(' · '),
        h('small', null, `${num(ctx, l.quantity, 3)} × ${priceText(ctx.lang, l.unit_price)}${other ? ` · ${rangeText(ctx.lang, l.period)}` : ''}`)),
      h('b', { class: 'num' }, h('bdi', null, money(ctx, l.amount))));
    }),
    fact(say(ctx, 'net'), money(ctx, x.amount)),
    fact(say(ctx, 'vat'), money(ctx, x.vat)),
    fact(say(ctx, 'total'), money(ctx, b.total), 'bl-total'),
    fact(say(ctx, 'number'), b.number, '', ''),
    fact(say(ctx, 'issued'), day(ctx, b.issued_on))));
}

// ---------------------------------------------------------------- the consumption

function consumption(ctx: SectionCtx, d: Bills): (Node | null)[] {
  const head = top(ctx, say(ctx, 'mine'), () => open(ctx, null));
  const none = () => h('div', { class: 'empty' }, h('h2', null, say(ctx, 'noUse')));
  if (s.wrong) return [head, s.wrong === 'gone' ? none() : trouble(ctx)];
  if (!s.use) return [head, h('p', { class: 'hint' }, text(ctx.lang, 'loading'))];
  const places = placesOf(s.use.items);
  if (!places.some((p) => p.id === s.place)) s.place = null;
  const kinds = s.use.items.filter((k) => k.months.length && (!s.place || k.places.some((p) => p.id === s.place)));
  return [head, picker(ctx, places), ...kinds.map((k) => months(ctx, d, k)),
    kinds.length ? null : none(), ...unbilled(ctx, d)];
}

/** One kind of one unit: the month that is picked in words, and the months as bars; a press on a bar picks its month. */
function months(ctx: SectionCtx, d: Bills, k: UsageKind): HTMLElement {
  const key = `${k.kind}-${k.places.map((p) => p.id).join('-')}`;
  const today = todayOf();
  // the last whole month opens: the running one says little by itself
  const last = k.months.length - 1;
  const start = last > 0 && isRunning(k.months[last], today) ? last - 1 : last;
  const picked = k.months.findIndex((m) => m.month === s.month[key]);
  const at = picked < 0 ? start : picked;
  const m = k.months[at];
  const max = Math.max(...k.months.map((x) => Number(x.quantity ?? 0)));
  const wait = k.months.map((x) => waitsForBill(d, k.kind, k.places, x, today));
  return card(`use-${key}`,
    h('div', { class: 'card-head bl-head' }, icon(KIND_ICON[k.kind]), h('h2', { class: 'grow' }, [say(ctx, k.kind), beside(ctx, k.places)].filter(Boolean).join(' · ')),
      wait[at] ? h('span', { class: 'tag' }, say(ctx, 'notBilled')) : null),
    h('div', { attrs: { 'aria-live': 'polite' } },
      h('p', null, monthText(ctx.lang, m.month)),
      h('p', { class: 'bl-big' }, m.quantity === null ? say(ctx, 'noData') : h('bdi', null, `${count(ctx, m.quantity, k.unit)} `, h('small', null, say(ctx, k.unit)))),
      h('p', null, saidOf(ctx, k, at, today))),
    h('div', { class: 'bl-bars', attrs: { role: 'group', 'aria-label': say(ctx, 'mine') } }, ...k.months.map((x, i) => h('button', {
      class: 'bl-bar', attrs: { type: 'button', 'data-month': x.month, 'data-key': x.month, 'aria-pressed': i === at ? 'true' : 'false',
        'aria-label': `${monthText(ctx.lang, x.month)}: ${x.quantity === null ? say(ctx, 'noData') : amount(ctx, x.quantity, k.unit)}${wait[i] ? `, ${say(ctx, 'notBilled')}` : ''}` },
      on: { click: () => { s.month[key] = x.month; ctx.rerender(); } },
    }, h('i', { class: x.quantity === null ? 'none' : wait[i] ? 'wait' : '', attrs: { 'data-h': x.quantity === null ? null : stepOf(x.quantity, max) } }), String(Number(x.month.slice(5)))))),
    wait.includes(true) ? h('div', { class: 'bl-key', attrs: { 'aria-hidden': 'true' } }, h('span', null, h('i', null), say(ctx, 'billed')), h('span', null, h('i', { class: 'wait' }), say(ctx, 'notBilled'))) : null);
}

/** The line under the number: which days it counts when it is not a whole month, else how it compares with the month before. */
function saidOf(ctx: SectionCtx, k: UsageKind, at: number, today: string): string {
  const m = k.months[at];
  if (m.quantity === null) return '';
  if (isRunning(m, today)) return say(ctx, 'running', { date: edges(ctx, m.period).to });
  if (!m.complete) return say(ctx, 'partly');
  const diff = changeOf(k.months, at);
  if (diff === null) return periodText(ctx.lang, m.period) === monthText(ctx.lang, m.month) ? '' : say(ctx, 'counted', edges(ctx, m.period));
  const n = amount(ctx, Math.abs(diff), k.unit);
  return Number(numText('en', Math.abs(diff), k.unit === 'kwh' ? 1 : 2).replace(/,/g, '')) === 0 ? say(ctx, 'even') : say(ctx, diff < 0 ? 'less' : 'moreThan', { n });
}
