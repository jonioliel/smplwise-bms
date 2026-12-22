/** MOCKUP-2820: invented documents of an invented building. `ask`: the residents are asked to press "I have read it". */
import { tr } from '../i18n/msg/mockup-2820';

export type DocKind = 'rules' | 'minutes' | 'guide';
export interface DocVersion { n: number; date: string; what: string }
export interface Doc { id: string; title: string; kind: DocKind; audience: string; to: number; read: number; ask: boolean; pages: number; date: string; versions: DocVersion[]; missing: { name: string; unit: string; why: string }[] }
export const kindName = (k: DocKind): string => (k === 'rules' ? tr('תקנון') : k === 'minutes' ? tr('פרוטוקול') : tr('הוראות'));

export function documents(set: string): Doc[] {
  if (set === 'empty') return [];
  const hard = set === 'worst';
  const names = [tr('אלון שקד'), tr('מיכל רון'), tr('יעל כספי'), tr('גיא נבו'), tr('ענת פלד'), tr('עומר זיו'), tr('נטע ברוש'), tr('אסף מלכה'), tr('דנה שלו'), tr('רון אביב'), tr('ליאת גפן')];
  const missing = names.map((name, i) => ({ name: hard && i === 0 ? 'אלכסנדרה וישנייבסקה־קובלצ׳יק מונטגומרי־לבית הלוי' : name, unit: String(3 + i * 4), why: i % 4 === 2 ? tr('בלי האפליקציה') : tr('עוד לא פתח') }));
  const d = (id: string, title: string, kind: DocKind, audience: string, to: number, read: number, ask: boolean, pages: number, date: string, versions: DocVersion[]): Doc => ({ id, title, kind, audience, to, read, ask, pages, date, versions, missing: ask ? missing.slice(0, Math.max(0, to - read)) : [] });
  return [
    d('d1', hard ? 'תקנון הבית המשותף המעודכן, כולל נספח חניות אורחים, שעות מנוחה, בעלי חיים ושימוש בגג המשותף' : tr('תקנון הבית'), 'rules', tr('כל הדיירים'), hard ? 1284 : 52, hard ? 1 : 41, true, 12, '14.12.2026', [
      { n: 3, date: '14.12.2026', what: tr('נוסף סעיף חניות אורחים, עודכנו שעות המנוחה') }, { n: 2, date: '2.3.2025', what: tr('כללים לשימוש בגג') }, { n: 1, date: '10.6.2022', what: tr('גרסה ראשונה') }]),
    d('d2', tr('אסיפת דיירים, דצמבר'), 'minutes', tr('בעלים'), 38, 22, false, 4, '9.12.2026', [{ n: 1, date: '9.12.2026', what: tr('גרסה ראשונה') }]),
    d('d3', tr('מה עושים בשריפה'), 'guide', tr('כל הדיירים'), 52, 47, true, 2, '1.12.2026', [{ n: 2, date: '1.12.2026', what: tr('נקודת מפגש חדשה') }, { n: 1, date: '4.1.2024', what: tr('גרסה ראשונה') }]),
    d('d4', tr('שיפוץ הלובי, קומות 0 עד 2'), 'guide', tr('קומות 0, 1, 2'), 14, 9, false, 3, '26.11.2026', [{ n: 1, date: '26.11.2026', what: tr('גרסה ראשונה') }]),
    d('d5', tr('ישיבת ועד, נובמבר'), 'minutes', tr('ועד הבית'), 5, 5, false, 3, '18.11.2026', [{ n: 1, date: '18.11.2026', what: tr('גרסה ראשונה') }]),
    d('d6', tr('שימוש בחדר הכושר'), 'guide', tr('כל הדיירים'), 52, 30, false, 2, '3.10.2026', [{ n: 1, date: '3.10.2026', what: tr('גרסה ראשונה') }]),
    d('d7', tr('אסיפת דיירים, יוני'), 'minutes', tr('בעלים'), 38, 31, false, 5, '21.6.2026', [{ n: 1, date: '21.6.2026', what: tr('גרסה ראשונה') }]),
    d('d8', tr('כללי חניון'), 'rules', tr('כל הדיירים'), 52, 44, true, 3, '2.5.2026', [{ n: 1, date: '2.5.2026', what: tr('גרסה ראשונה') }]),
  ];
}
export const FLOORS = [{ id: 'f3', name: '3', units: ['10', '11', '12'] }, { id: 'f2', name: '2', units: ['7', '8', '9'] }, { id: 'f1', name: '1', units: ['4', '5', '6'] }, { id: 'f0', name: '0', units: ['1', '2', '3'] }];
