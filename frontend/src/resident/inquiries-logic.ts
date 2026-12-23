/**
 * TENANTS-INBOX-2690: the pure logic of the residents' inquiries section (section-inquiries.ts draws it) - the shapes the gate answers
 * (services/tenants/gate_inquiries.py), the words of the section in both languages, the checks of a new inquiry, and the OUTBOX: an
 * inquiry or a reply written while offline is kept in this browser with its own request id and sent when the connection returns; the gate
 * stores a request id once, so a retry of the same item never makes a second inquiry. No DOM here (tests/unit-resident-inquiries-2690.spec.ts
 * runs it in node).
 */
import { fill, pick, type Lang, type UnitName, type Words } from './text';

type Addressee = 'committee' | 'management';
type ResidentState = 'sent' | 'seen' | 'answered' | 'in_handling' | 'closed';

interface InquiryRow {
  id: string;
  card_id: string;
  to: Addressee;
  subject: string;
  state: ResidentState;
  ticket: { number: number } | null;
  created_at: string;
  updated_at: string;
  unread: boolean;
}
/** One unit the resident may write about (TENANTS-MULTI-UNIT: one per unit of each card; `unit_id` absent from an older gate). */
interface CardOption { card_id: string; unit_id?: string; building: string; unit: string; unit_name?: UnitName | null; to: Addressee[] }
export interface InquiryList { inquiries: InquiryRow[]; options: CardOption[]; photo: boolean; unread: number }
export interface Message { id: string; author: 'resident' | Addressee; text: string; at: string; photo: { id: string } | null }
export interface Conversation { inquiry: InquiryRow; messages: Message[] }

export const SUBJECT_MAX = 120;
export const TEXT_MAX = 2000;
/** At most this many items wait in the outbox (a resident offline for long does not pile up a queue). */
export const OUTBOX_MAX = 10;

export const W = {
  tab: { he: 'פניות', en: 'Inquiries' },
  title: { he: 'הפניות שלי', en: 'My inquiries' },
  newInquiry: { he: 'פנייה חדשה', en: 'New inquiry' },
  empty: { he: 'עוד לא שלחתם פנייה', en: 'You have not sent an inquiry yet' },
  emptyHint: { he: 'אפשר לפנות לוועד הבית או להנהלה, והתשובה תופיע כאן.', en: 'You can write to the house committee or the management, and the answer appears here.' },
  to: { he: 'למי', en: 'To' },
  'to.committee': { he: 'ועד הבית', en: 'House committee' },
  'to.management': { he: 'ההנהלה', en: 'Management' },
  card: { he: 'עבור', en: 'For' },
  subject: { he: 'נושא', en: 'Subject' },
  text: { he: 'מה תרצו לכתוב', en: 'What would you like to write' },
  send: { he: 'שליחה', en: 'Send' },
  back: { he: 'חזרה לפניות', en: 'Back to inquiries' },
  openInquiry: { he: 'לצפייה בשיחה', en: 'View the conversation' },
  subjectMissing: { he: 'כתבו נושא קצר.', en: 'Write a short subject.' },
  textMissing: { he: 'כתבו את התשובה.', en: 'Write your answer.' },
  tooLong: { he: 'הטקסט ארוך מדי.', en: 'The text is too long.' },
  queued: { he: 'נשמר בטלפון ויישלח כשהחיבור יחזור.', en: 'Saved on this phone; it will be sent when the connection returns.' },
  waiting: { he: 'ממתין לשליחה', en: 'Waiting to be sent' },
  outboxFull: { he: 'יש כבר כמה פניות שממתינות לשליחה. נסו שוב כשהחיבור יחזור.', en: 'Several inquiries are already waiting to be sent. Try again when the connection returns.' },
  failed: { he: 'השליחה לא הצליחה. נסו שוב.', en: 'Sending did not work. Try again.' },
  notSent: { he: 'השליחה לא הצליחה. השאירו את הדף פתוח ונסו שוב.', en: 'Sending did not work. Leave this page open and try again.' },
  loadFailed: { he: 'לא הצלחנו לטעון את הפניות.', en: 'We could not load your inquiries.' },
  offlineCopy: { he: 'מוצג מה שנשמר בטלפון.', en: 'Showing what this phone saved.' },
  closedNote: { he: 'הפנייה סגורה. אפשר לפתוח פנייה חדשה.', en: 'The inquiry is closed. You can open a new one.' },
  reply: { he: 'כתיבת תשובה', en: 'Write a reply' },
  you: { he: 'אתם', en: 'You' },
  photo: { he: 'צורפה תמונה', en: 'A photo was attached' },
  unread: { he: 'תשובה חדשה', en: 'New answer' },
  'st.sent': { he: 'נשלחה', en: 'Sent' },
  'st.seen': { he: 'נקראה', en: 'Read' },
  'st.answered': { he: 'נענתה', en: 'Answered' },
  'st.in_handling': { he: 'בטיפול · קריאה {n}', en: 'In handling · ticket {n}' },
  'st.closed': { he: 'סגורה', en: 'Closed' },
  noAddressee: { he: 'בבניין הזה אין כרגע למי לפנות דרך האפליקציה.', en: 'This building has no one to write to through the app right now.' },
} as const satisfies Record<string, Words>;
export type WordKey = keyof typeof W;

/** One word of the section; `{name}` places take the given values as plain text. */
export function say(lang: Lang, key: WordKey, vars: Record<string, string | number> = {}): string {
  return fill(pick(lang, W[key]), vars);
}

/** The status line of an inquiry, as the resident reads it. */
export function stateLine(lang: Lang, row: Pick<InquiryRow, 'state' | 'ticket'>): string {
  if (row.state === 'in_handling') return say(lang, 'st.in_handling', { n: row.ticket?.number ?? '' });
  return say(lang, `st.${row.state}` as WordKey);
}

/** Who wrote a message, in the resident's words: "you", or the addressee - never a person's name. */
export function authorLine(lang: Lang, author: Message['author']): string {
  return author === 'resident' ? say(lang, 'you') : say(lang, `to.${author}` as WordKey);
}

// ---------------------------------------------------------------- a new inquiry

export interface Draft { card_id: string; unit_id?: string; to: Addressee | ''; subject: string; text: string }

/** The picker's value of an option: the card and the unit (TENANTS-MULTI-UNIT). */
export function optionKey(o: { card_id: string; unit_id?: string }): string {
  return `${o.card_id}|${o.unit_id ?? ''}`;
}

/** The addressees the chosen card may write to (the building's setting decides); empty when the card is unknown. */
export function addresseesOf(list: Pick<InquiryList, 'options'> | null, cardId: string): Addressee[] {
  return list?.options.find((o) => o.card_id === cardId)?.to ?? [];
}

/** A fresh draft: the only card, and the first addressee it may write to. */
export function freshDraft(list: Pick<InquiryList, 'options'> | null): Draft {
  const first = list?.options[0];
  const card = first?.card_id ?? '';
  const d: Draft = { card_id: card, to: addresseesOf(list, card)[0] ?? '', subject: '', text: '' };
  if (first?.unit_id) d.unit_id = first.unit_id;
  return d;
}

/** The problems of a draft, by field (empty: it may be sent). */
export function draftProblems(d: Draft, list: Pick<InquiryList, 'options'> | null): Partial<Record<'card_id' | 'to' | 'subject' | 'text', WordKey>> {
  const out: Partial<Record<'card_id' | 'to' | 'subject' | 'text', WordKey>> = {};
  if (!list?.options.some((o) => optionKey(o) === optionKey(d))) out.card_id = 'noAddressee';
  else if (!d.to || !addresseesOf(list, d.card_id).includes(d.to)) out.to = 'noAddressee';
  const subject = d.subject.trim();
  if (!subject) out.subject = 'subjectMissing';
  else if (subject.length > SUBJECT_MAX) out.subject = 'tooLong';
  if (d.text.trim().length > TEXT_MAX) out.text = 'tooLong';
  return out;
}

/** The body of POST inquiries (the card and the unit only when the resident has more than one to choose from). */
export function createBody(d: Draft, list: Pick<InquiryList, 'options'> | null): Record<string, unknown> {
  const body: Record<string, unknown> = { to: d.to, subject: d.subject.trim() };
  if (d.text.trim()) body.text = d.text.trim();
  if ((list?.options.length ?? 0) > 1) {
    body.card_id = d.card_id;
    if (d.unit_id) body.unit_id = d.unit_id;
  }
  return body;
}

// ---------------------------------------------------------------- the outbox

export interface OutboxItem {
  /** the request id the gate keeps (the same on every try) */
  id: string;
  kind: 'create' | 'reply';
  /** the gate path relative to /<prefix>/api/ */
  path: string;
  body: Record<string, unknown>;
  /** only on items a phone kept before 2.78; nobody reads it */
  at?: string;
  /** for the list while it waits */
  subject?: string;
  inquiry?: string;
}

/** A request id of the shape the gate accepts (8-64 letters, digits and hyphens). */
export function requestId(rnd: () => Uint8Array = defaultRandom): string {
  return Array.from(rnd(), (x) => x.toString(16).padStart(2, '0')).join('');
}
function defaultRandom(): Uint8Array {
  const b = new Uint8Array(16);
  globalThis.crypto.getRandomValues(b);
  return b;
}

export function outboxOf(saved: unknown): OutboxItem[] {
  if (!Array.isArray(saved)) return [];
  return saved.filter((x): x is OutboxItem => !!x && typeof x === 'object' && typeof (x as OutboxItem).id === 'string'
    && ((x as OutboxItem).kind === 'create' || (x as OutboxItem).kind === 'reply') && typeof (x as OutboxItem).path === 'string'
    && /^inquiries(\/[A-Za-z0-9_-]+\/reply)?$/.test((x as OutboxItem).path) && !!(x as OutboxItem).body && typeof (x as OutboxItem).body === 'object');
}

/** Adds an item; null when the outbox is full (nothing is dropped silently). */
export function enqueue(box: readonly OutboxItem[], item: OutboxItem): OutboxItem[] | null {
  if (box.length >= OUTBOX_MAX) return null;
  return [...box.filter((x) => x.id !== item.id), item];
}

/** The body actually sent for an item: its own request id travels with it (the gate's replay key). */
export function sendBody(item: OutboxItem): Record<string, unknown> {
  return { ...item.body, client_request_id: item.id };
}

/**
 * What to do with an item after a try: `keep` it (no connection, the server busy, the session to be renewed - try again later) or
 * `drop` it (stored - or refused for good: a closed inquiry, a field the gate refuses, an id it no longer knows; retrying would never work).
 */
export function afterTry(result: { ok: true } | { ok: false; status: number; offline: boolean }): 'keep' | 'drop' {
  if (result.ok) return 'drop';
  if (result.offline || result.status === 0 || result.status === 401 || result.status === 429 || result.status >= 500) return 'keep';
  return 'drop';
}
