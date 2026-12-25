/**
 * DOCUMENTS-OFFICE-2820: what the documents screen says, without an element (tests/unit-documents-office-2820.spec.ts runs it in Node):
 * who sees a document, how many read it, what a refused file or change means in plain words, and a list that is read in parts.
 */
import { ApiError, describeError } from '../api/client';
import type { DocumentCompose, DocumentComposeFloor, DocumentKind, TenantDocument } from '../api/tenants-documents';
import { uiLocale } from '../i18n/locale';
import { tr } from '../i18n/msg/tenants-documents';
import { tmAny } from '../i18n/tenants-messages';
import { tenantsWord, type TenantsKind } from '../i18n/tenants';
import { unitName, unitsWord } from '../i18n/unit-name';

export const kindName = (k: DocumentKind): string => (k === 'rules' ? tr('תקנון') : k === 'minutes' ? tr('פרוטוקול') : tr('הוראות'));

/** A count as people read it: a small number stays a number (so that one reads as one: i18n/count-form.ts), a large one gets its comma. */
export const num = (n: number): number | string => (n < 1000 ? n : n.toLocaleString(uiLocale()));

export function day(iso: string | null | undefined): string {
  const d = new Date(iso ?? '');
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(uiLocale(), { day: 'numeric', month: 'numeric', year: 'numeric' });
}

/** "ל־52 דיירים" / "ל־52 עסקים": to whom, in the site kind's words. */
export function toPeople(n: number, kind: TenantsKind): string {
  const v = { n: num(n) };
  return kind === 'commercial' ? tr('ל־{n} עסקים', v) : kind === 'mixed' ? tr('ל־{n} אנשים', v) : tr('ל־{n} דיירים', v);
}
/** How many see the document, in the site kind's words. */
export function seesText(n: number, kind: TenantsKind): string {
  if (!n) return tr('עוד אין כאן מי שיראה את המסמך');
  if (n === 1) return tr('אדם אחד יראה את המסמך');
  const v = { n: num(n) };
  return kind === 'commercial' ? tr('את המסמך יראו {n} עסקים', v) : kind === 'mixed' ? tr('את המסמך יראו {n} אנשים', v) : tr('את המסמך יראו {n} דיירים', v);
}
const everybody = (kind: TenantsKind): string => (kind === 'commercial' ? tr('כל העסקים') : kind === 'mixed' ? tr('כולם') : tr('כל הדיירים'));

/** Who sees the document: "כל הדיירים", "בעלים", "קומות 0, 1, 2", "בעלים, קומה 3". */
export function audienceText(d: Pick<TenantDocument, 'audience' | 'floor_names' | 'unit_labels'>, kind: TenantsKind): string {
  const places: string[] = [];
  if (d.floor_names.length === 1) places.push(tr('קומה {name}', { name: d.floor_names[0] ?? '' }));
  else if (d.floor_names.length) places.push(tr('קומות {names}', { names: d.floor_names.join(', ') }));
  if (d.unit_labels.length) places.push(`${tenantsWord('units', kind)}: ${d.unit_labels.join(', ')}`);
  // every floor that was chosen is gone from the building: nobody sees it, and it must never read as "everybody"
  if (!places.length && d.audience.floors.length + d.audience.units.length) places.push(tr('מקום שכבר לא קיים בבניין'));
  const all = d.audience.rule === 'all';
  return [...(all && places.length ? [] : [all ? everybody(kind) : tmAny(`rule.${d.audience.rule}`)]), ...places].join(', ');
}

/** The units of a floor beside its name: "דירות 21 עד 27". */
export function floorUnits(f: DocumentComposeFloor, kind: TenantsKind): string {
  const [a, b] = [f.units[0], f.units[f.units.length - 1]];
  if (!a || !b) return '';
  return a === b ? unitName({ unit_name: null, ...a }) : tr('{units} {a} עד {b}', { units: unitsWord(f.units, kind), a: a.label, b: b.label });
}

/** Which version a number is of; '' while there was only one. */
export function countedText(d: Pick<TenantDocument, 'version' | 'counted' | 'counted_from'>): string {
  const from = d.counted_from ?? d.version;
  if (d.version < 2) return '';
  return d.counted === 'opened' ? tr('נספר מי שפתח את גרסה {n}.', { n: from }) : from < d.version ? tr('נספר מי שקרא את גרסה {n} או גרסה אחריה.', { n: from }) : tr('נספר מי שקרא את גרסה {n}.', { n: from });
}

/** The share that is done, 0 to 100; null while the numbers are hidden. A share that is not whole never reads 0 or 100. */
export function donePct(d: Pick<TenantDocument, 'done' | 'people'>): number | null {
  if (d.done === null) return null;
  if (d.people <= 0 || d.done <= 0) return 0;
  return d.done >= d.people ? 100 : Math.min(99, Math.max(1, Math.round((d.done / d.people) * 100)));
}
type Counts = Pick<TenantDocument, 'done' | 'people' | 'counted'>;
export function doneText(d: Counts): string {
  if (d.done === null) return '';
  if (!d.people) return tr('עוד אין מי שיקרא');
  const v = { n: num(d.done), all: num(d.people) };
  return d.counted === 'read' ? tr('{n} מתוך {all} קראו', v) : tr('{n} מתוך {all} פתחו', v);
}
export function pctText(d: Counts): string {
  const n = donePct(d);
  if (n === null || !d.people) return '';
  return d.counted === 'read' ? tr('{pct}% קראו', { pct: n }) : tr('{pct}% פתחו', { pct: n });
}
export const missingCount = (d: Pick<TenantDocument, 'done' | 'people'>): number | null => (d.done === null ? null : Math.max(0, d.people - d.done));

/** "garden_rules-v2.pdf" -> "garden rules v2": the first proposal for the document's name. */
export const titleFromFile = (name: string, max: number): string => name.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

const MB = 1048576;
export function sizeText(bytes: number): string {
  return bytes >= MB ? tr('{size} מ״ב', { size: Math.round((bytes / MB) * 10) / 10 }) : tr('{size} ק״ב', { size: Math.max(1, Math.round(bytes / 1024)) });
}

type Limits = DocumentCompose['limits'];
const tooLarge = (l: Limits): string => tr('הקובץ גדול מדי. אפשר להעלות קובץ עד {size} מ״ב.', { size: Math.floor(l.max_bytes / MB) });
const wrongType = (): string => tr('אפשר להעלות רק PDF או תמונה (JPG או PNG).');

/** What can be told about a chosen file before it is sent ('' = send it). A file without a type is left to the server, which reads it. */
export function fileProblem(f: { size: number; type: string }, l: Limits): string {
  if (!f.size) return tr('הקובץ ריק.');
  if (f.type && !l.types.includes(f.type)) return wrongType();
  return f.size > l.max_bytes ? tooLarge(l) : '';
}

export interface Refusal {
  text: string;
  /** the same file, sent again later, may well pass; otherwise another file is needed */
  again: boolean;
}

/** Why the file was not taken, and what to do about it. */
export function fileRefusal(err: unknown, l: Limits): Refusal {
  const other = (text: string): Refusal => ({ text, again: false });
  const later = (text: string): Refusal => ({ text, again: true });
  switch (err instanceof ApiError ? err.code : '') {
    case 'too_large': case 'http_413': return other(tooLarge(l));
    case 'unsupported_format': return other(wrongType());
    case 'pdf_invalid': return other(tr('לא הצלחנו לקרוא את ה־PDF. כנראה הקובץ פגום. שמרו אותו מחדש והעלו שוב.'));
    case 'pdf_refused': return other(tr('הקובץ נעול בסיסמה, או שיש בו קבצים מצורפים או תוכן פעיל. שמרו אותו כ־PDF רגיל והעלו שוב.'));
    case 'too_many_pages': {
      const max = Number((err as ApiError).body.details['max']);
      return other(tr('יש במסמך יותר מדי עמודים. אפשר להעלות עד {n} עמודים.', { n: max > 0 ? max : l.max_pages }));
    }
    case 'pages_too_large': return other(tr('העמודים של המסמך כבדים מדי. שמרו אותו באיכות נמוכה יותר, או חלקו אותו לשני מסמכים.'));
    case 'image_invalid': return other(tr('לא הצלחנו לקרוא את התמונה. כנראה הקובץ פגום.'));
    case 'render_failed': return later(tr('לא הצלחנו להפוך את המסמך לעמודים. נסו שוב, ואם זה חוזר שמרו אותו כ־PDF מחדש.'));
    case 'document_storage_full': return other(tr('נגמר המקום למסמכים. מחקו מסמכים ישנים או פנו למנהל המערכת.'));
    case 'renderer_unavailable': return later(tr('המרת המסמכים לא זמינה כרגע. נסו שוב בעוד כמה דקות.'));
    case 'busy': return later(tr('השרת ממיר עכשיו קובץ אחר. נסו שוב בעוד רגע.'));
    default: return { text: describeError(err) || tr('ההעלאה לא הצליחה.'), again: !(err instanceof ApiError) || err.status >= 500 };
  }
}

/** The document is not there any more (deleted for good, or this person no longer sees the building). */
export const isGone = (err: unknown): boolean => err instanceof ApiError && err.status === 404;
export const codeOf = (err: unknown): string => (err instanceof ApiError ? err.code : '');

/** A refused change in plain words. */
export function changeRefusal(err: unknown): string {
  if (isGone(err)) return tr('המסמך כבר לא קיים.');
  switch (codeOf(err)) {
    case 'tenants_document_moved': return tr('המסמך השתנה בינתיים. זה המצב המעודכן, אפשר לנסות שוב.');
    case 'tenants_audience_gone': return tr('קומה או דירה שנבחרו כבר לא קיימות בבניין. בחרו שוב מי רואה.');
    case 'tenants_document_not_yours': return tr('רק מי שפרסם את המסמך יכול לשנות אותו.');
    case 'tenants_preview_changed': return tr('מי שיקבל את המסמך השתנה. זה המצב המעודכן, אפשר לפרסם שוב.');
    case 'document_file_gone': return tr('הקובץ שהועלה כבר לא זמין. העלו אותו שוב.');
    case 'document_preparing': return tr('השרת מכין את העמודים מחדש אחרי שחזור. נסו שוב בעוד כמה דקות.');
    case 'document_unreadable': return tr('אי אפשר להציג את הקובץ. העלו אותו שוב כגרסה חדשה.');
    case 'tenants_document_current_version': return tr('זו הגרסה שהדיירים רואים עכשיו, ולכן אי אפשר למחוק רק אותה.');
    case 'tenants_document_version_kept': return tr('לפי ההגדרות אפשר למחוק רק את המסמך כולו.');
    case 'tenants_receipts_off': return tr('אישורי הקריאה כבויים בהגדרות, ולכן אי אפשר לשלוח תזכורת.');
    case 'tenants_receipts_small': return tr('כשרק מעטים רואים את המסמך, או כשהקהל שלו השתנה, אין תזכורות. כך לא נחשף מי קרא.');
    case 'tenants_remind_limit': return tr('כבר נשלחו כל התזכורות שמותר לשלוח על המסמך הזה.');
    case 'tenants_nobody_missing': return tr('בינתיים כולם כבר קראו.');
    default: return describeError(err) || tr('הפעולה לא הצליחה.');
  }
}

/** The next part of a list, without a row that moved into it while it was being read. */
export function joined<T>(have: readonly T[], more: readonly T[], key: (x: T) => string): T[] {
  const seen = new Set(have.map(key));
  return [...have, ...more.filter((x) => !seen.has(key(x)))];
}

export const notReachedText = (groups: readonly { reason: string; n: number }[]): string => groups.filter((g) => g.n > 0).map((g) => `${tmAny(`why.${g.reason}`)} (${num(g.n)})`).join(', ');
