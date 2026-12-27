import { test, expect } from '@playwright/test';
import { ApiError, ApiUnreachable } from '../src/api/client';
import type { DocumentCompose, TenantDocument } from '../src/api/tenants-documents';
import { en as SCREENS_EN } from '../src/i18n/lang/en/i18n/tenants-screens';
import { tsHas } from '../src/i18n/tenants-screens';
import { audienceText, changeRefusal, donePct, doneText, fileProblem, fileRefusal, floorUnits, isGone, joined, kindName, missingCount, pctText, seesText, sizeText, titleFromFile, toPeople } from '../src/tenants/documents-logic';
import { groupOf } from '../src/tenants/logic';

// DOCUMENTS-OFFICE-2820: what the documents screen says (src/tenants/documents-logic.ts), against the contract of TENANT-DOCUMENTS-2820.
const LIMITS: DocumentCompose['limits'] = { title: 80, what_changed: 160, max_bytes: 10 * 1048576, max_pages: 40, types: ['application/pdf', 'image/jpeg', 'image/png'] };
const refuse = (status: number, code: string, details: Record<string, unknown> = {}) => new ApiError(status, { code, user_message: `server ${code}`, retryable: false, correlation_id: 't', details });
const doc = (over: Partial<TenantDocument> = {}): Pick<TenantDocument, 'audience' | 'floor_names' | 'unit_labels' | 'done' | 'people' | 'counted'> => ({ audience: { rule: 'all', floors: [], units: [], roles: [] }, floor_names: [], unit_labels: [], done: 41, people: 52, counted: 'read', ...over });

test('how many read it: whole numbers only at the ends, nothing while the numbers are hidden', () => {
  expect(donePct(doc())).toBe(79);
  expect(donePct(doc({ done: 1, people: 900 }))).toBe(1);
  expect(donePct(doc({ done: 899, people: 900 }))).toBe(99);
  expect(donePct(doc({ done: 900, people: 900 }))).toBe(100);
  expect(donePct(doc({ done: 0, people: 0 }))).toBe(0);
  expect(donePct(doc({ done: null }))).toBeNull();
  expect(doneText(doc())).toBe('41 מתוך 52 קראו');
  expect(doneText(doc({ counted: 'opened' }))).toBe('41 מתוך 52 פתחו');
  expect(doneText(doc({ done: 0, people: 0 }))).toBe('עוד אין מי שיקרא');
  expect(doneText(doc({ done: null }))).toBe('');
  expect(pctText(doc())).toBe('79% קראו');
  expect(pctText(doc({ people: 0, done: 0 }))).toBe('');
  expect(missingCount(doc())).toBe(11);
  expect(missingCount(doc({ done: 53 }))).toBe(0);
  expect(missingCount(doc({ done: null }))).toBeNull();
});

test('who sees it, in the words of the site kind', () => {
  expect(audienceText(doc(), 'residential')).toBe('כל הדיירים');
  expect(audienceText(doc(), 'commercial')).toBe('כל העסקים');
  expect(audienceText(doc(), 'mixed')).toBe('כולם');
  expect(audienceText(doc({ floor_names: ['3'] }), 'residential')).toBe('קומה 3');
  expect(audienceText(doc({ audience: { rule: 'owners', floors: [], units: [], roles: [] }, floor_names: ['0', '1'] }), 'residential')).toMatch(/, קומות 0, 1$/);
  expect(audienceText(doc({ unit_labels: ['4', '7'] }), 'residential')).toMatch(/: 4, 7$/);
  expect(seesText(0, 'residential')).toBe('עוד אין כאן מי שיראה את המסמך');
  expect(seesText(1, 'commercial')).toBe('אדם אחד יראה את המסמך');
  expect(seesText(52, 'residential')).toBe('את המסמך יראו 52 דיירים');
  expect(toPeople(52, 'residential')).toBe('ל־52 דיירים');
  expect(toPeople(1, 'residential')).not.toContain('1 דיירים');
  expect(toPeople(1200, 'commercial')).toBe('ל־1,200 עסקים');
  const units = [{ id: 'a', label: '21', kind: 'apartment', cards: 1, type: 'apartment' }, { id: 'b', label: '27', kind: 'apartment', cards: 1, type: 'apartment' }];
  expect(floorUnits({ id: 'f', name: '3', level: 3, units }, 'residential')).toBe('דירות 21 עד 27');
  expect(floorUnits({ id: 'f', name: '3', level: 3, units: [] }, 'residential')).toBe('');
  expect([kindName('rules'), kindName('minutes'), kindName('guide')]).toEqual(['תקנון', 'פרוטוקול', 'הוראות']);
});

test('a chosen file: what is wrong is said before it is sent', () => {
  expect(fileProblem({ size: 5, type: 'application/pdf' }, LIMITS)).toBe('');
  expect(fileProblem({ size: 5, type: '' }, LIMITS)).toBe(''); // no type told: the server reads it
  expect(fileProblem({ size: 0, type: 'application/pdf' }, LIMITS)).toBe('הקובץ ריק.');
  expect(fileProblem({ size: 5, type: 'application/msword' }, LIMITS)).toContain('PDF');
  expect(fileProblem({ size: LIMITS.max_bytes + 1, type: 'image/png' }, LIMITS)).toContain('10 מ״ב');
  expect(titleFromFile('garden_rules-v2.pdf', 80)).toBe('garden rules v2');
  expect(titleFromFile('תקנון הבית.PDF', 5)).toBe('תקנון');
  expect(sizeText(900)).toBe('1 ק״ב');
  expect(sizeText(2.44 * 1048576)).toBe('2.4 מ״ב');
});

test('every refusal of a file has words of its own, and only a passing one offers the same file again', () => {
  const codes: [number, string, boolean][] = [[413, 'too_large', false], [415, 'unsupported_format', false], [422, 'pdf_invalid', false], [422, 'pdf_refused', false], [422, 'too_many_pages', false], [422, 'pages_too_large', false],
    [422, 'image_invalid', false], [422, 'render_failed', true], [409, 'document_storage_full', false], [503, 'renderer_unavailable', true], [429, 'busy', true]];
  const said = codes.map(([status, code, again]) => {
    const r = fileRefusal(refuse(status, code), LIMITS);
    expect(r.again, code).toBe(again);
    expect(r.text, code).not.toContain('server ');
    return r.text;
  });
  expect(new Set(said).size).toBe(codes.length);
  expect(fileRefusal(refuse(422, 'too_many_pages', { max: 12 }), LIMITS).text).toContain('12');
  expect(fileRefusal(refuse(422, 'too_many_pages'), LIMITS).text).toContain('40');
  expect(fileRefusal(new ApiUnreachable('signin_unreachable'), LIMITS)).toEqual({ text: 'אין חיבור לשרת.', again: true });
});

test('a refused change in plain words; a document that is gone', () => {
  const codes = ['tenants_document_moved', 'tenants_document_not_yours', 'tenants_preview_changed', 'document_file_gone', 'document_preparing', 'document_unreadable', 'tenants_document_current_version', 'tenants_document_version_kept', 'tenants_receipts_off', 'tenants_receipts_small', 'tenants_remind_limit', 'tenants_nobody_missing'];
  const said = codes.map((c) => changeRefusal(refuse(409, c)));
  expect(new Set(said).size).toBe(codes.length);
  for (const s of said) expect(s).not.toContain('server ');
  expect(isGone(refuse(404, 'not_found'))).toBe(true);
  expect(isGone(refuse(409, 'x'))).toBe(false);
  expect(changeRefusal(refuse(404, 'not_found'))).toBe('המסמך כבר לא קיים.');
});

/** The words the owner approved on 26.12.2026. What a moved document, a changed audience and the size say is the screen's own: it has already loaded what is new, and it names the limit. */
const APPROVED: Record<string, string> = {
  unsupported_format: 'אפשר להעלות קובץ PDF או תמונה מסוג JPEG או PNG.',
  pdf_invalid: 'קובץ ה־PDF פגום.',
  pdf_refused: 'קובץ ה־PDF נעול או מכיל תוכן פעיל או קבצים מצורפים, ולכן נדחה.',
  too_many_pages: 'יש במסמך יותר מדי עמודים. אפשר עד 40.',
  pages_too_large: 'עמודי המסמך כבדים מדי. אפשר לשמור את הקובץ באיכות נמוכה יותר ולהעלות שוב.',
  image_invalid: 'אי אפשר לפתוח את התמונה.',
  render_failed: 'אי אפשר להציג את עמודי המסמך.',
  document_storage_full: 'אין מקום לקבצים נוספים. אפשר למחוק מסמכים ישנים.',
  renderer_unavailable: 'השרת לא יכול להציג קובצי PDF כרגע.',
  busy: 'קובץ אחר נבדק כעת. אפשר לנסות שוב בעוד רגע.',
  tenants_audience_gone: 'קומה או יחידה שנבחרו כבר לא קיימות בבניין. יש לבחור שוב מי יראה את המסמך.',
  tenants_document_not_yours: 'המסמך פורסם על ידי הנהלת הבניין, ורק היא יכולה לשנות אותו.',
  document_file_gone: 'הקובץ כבר לא זמין. יש להעלות אותו שוב.',
  document_preparing: 'העמודים של המסמך בהכנה. אפשר לנסות שוב בעוד כמה דקות.',
  document_unreadable: 'אי אפשר להציג את הקובץ של הגרסה הזאת. אפשר לפרסם גרסה חדשה.',
  tenants_document_current_version: 'זו הגרסה שהדיירים רואים עכשיו. אפשר לפרסם גרסה חדשה במקומה, או למחוק את המסמך.',
  tenants_document_version_kept: 'לפי ההגדרות אפשר למחוק רק את המסמך כולו, ולא גרסה אחת.',
  tenants_receipts_off: 'אישורי קריאה כבויים בהגדרות, ולכן אין תזכורת למי שלא קרא.',
  tenants_receipts_small: 'ספירות הקריאה מוסתרות: הקהל קטן משלושה אנשים, או השתנה מאז שביקשנו לקרוא. לכן אין כאן תזכורת.',
  tenants_remind_limit: 'כבר נשלחו כל התזכורות האפשריות למסמך הזה.',
  tenants_nobody_missing: 'אין למי לשלוח תזכורת: כולם כבר קראו.',
};

test('a refusal says the approved words', () => {
  const file = new Set(['unsupported_format', 'pdf_invalid', 'pdf_refused', 'too_many_pages', 'pages_too_large', 'image_invalid', 'render_failed', 'document_storage_full', 'renderer_unavailable', 'busy']);
  for (const [code, words] of Object.entries(APPROVED)) expect(file.has(code) ? fileRefusal(refuse(422, code), LIMITS).text : changeRefusal(refuse(409, code)), code).toBe(words);
});

test('a list read in parts holds a row once', () => {
  const row = (id: string) => ({ id });
  expect(joined([row('a'), row('b')], [row('b'), row('c')], (x) => x.id).map((x) => x.id)).toEqual(['a', 'b', 'c']);
});

test('the settings of documents stand with the messages, each with its words', () => {
  for (const k of ['enabled', 'ask_read', 'notify', 'reminders_max', 'max_mb', 'max_pages', 'delete_scope', 'deleted_days']) {
    expect(groupOf(`documents.${k}`)).toBe('messages');
    expect(tsHas(`k.documents.${k}`), k).toBe(true);
    if (k === 'delete_scope') for (const c of ['version', 'document']) expect(tsHas(`c.documents.${k}.${c}`), c).toBe(true);
    expect((SCREENS_EN as Record<string, string>)[`k.documents.${k}`], k).toBeTruthy();
  }
});
