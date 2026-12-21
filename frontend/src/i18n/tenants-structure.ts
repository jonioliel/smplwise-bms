/**
 * TENANTS-STRUCT-2690: the words of the structure editor (tenants/tenants-structure.ts) and its file import (tenants/tenants-import.ts).
 * Hebrew first; English follows the document language (a missing key falls back to the Hebrew). The site kind swaps a few words
 * (CR-TENANTS-2690 section 11): a residential site says apartments and resident cards, a commercial one says units and contact cards -
 * `{unit}`, `{units}` and `{cards}` are filled by `tw()` in the site kind's column (`.r` / `.c`; a mixed site reads as residential).
 * An error or warning of an import row is `e.<code>` / `w.<code>` (the server's closed codes, services/tenants/importer.py).
 */
import { docLang, fill, registerCatalogue } from './core';
import { packTable } from './lang-packs';

export type SiteKind = 'residential' | 'commercial' | 'mixed';

const he = {
  // the site kind's words
  'v.unit.r': 'דירה',
  'v.unit.c': 'יחידה',
  'v.units.r': 'דירות',
  'v.units.c': 'יחידות',
  'v.cards.r': 'כרטיסי דייר',
  'v.cards.c': 'כרטיסי אנשי קשר',
  'v.residents.r': 'דיירים',
  'v.residents.c': 'עסקים',
  // the page
  title: 'מבנה הבניין',
  sub: 'קומות מעץ המבנה של האתר · {units} מוגדרות כאן, לכל קומה מספר משלה',
  building: 'בניין',
  mode: 'אופן',
  'mode.edit': 'עריכת המבנה',
  'mode.import': 'ייבוא מקובץ',
  steps: 'תצוגה',
  'step.wizard': 'התחלה מהירה',
  'step.building': 'הבניין',
  'step.floor': 'הקומה',
  'step.file': 'הקובץ',
  'step.will': 'מה ייווצר',
  loadError: 'לא ניתן לטעון את המבנה',
  retry: 'נסה שוב',
  noBuildings: 'אין בניינים להצגה',
  noBuildingsHint: 'אין לך הרשאת צפייה באף בניין',
  noFloors: 'בבניין הזה עדיין אין קומות',
  noFloorsHint: 'מוסיפים קומה בהתחלה המהירה; היא נוספת גם לעץ המבנה של האתר',
  readOnly: 'צפייה בלבד: עריכת המבנה שמורה לחברת הניהול ולמנהל המערכת.',
  who: 'עריכת מבנה: חברת הניהול ומנהל המערכת בלבד. כל שמירה נרשמת ביומן.',
  moved: 'המבנה השתנה בינתיים. התצוגה עודכנה; בדקו ונסו שוב.',
  // the quick start
  floors: 'קומות',
  floorsHint: '{n} מעץ המבנה של האתר',
  floorsAdded: '{n} חדשות',
  addFloor: 'קומה',
  addFloorTitle: 'הוספת קומה לעץ המבנה',
  addFloorHint: 'הקומה נוספת גם לעץ המבנה של האתר (מפות, מצלמות, נוכחות).',
  floorName: 'שם הקומה',
  floorLevel: 'מספר הקומה',
  floorNameDefault: 'קומה {n}',
  add: 'הוספה',
  cancel: 'ביטול',
  perFloor: '{units} בקומה',
  perFloorHint: 'ברירת מחדל; כל קומה נערכת בנפרד',
  topFloor: '{units} בקומה העליונה',
  less: '{label}: פחות',
  more: '{label}: יותר',
  numbering: 'מספור',
  'num.run': 'רץ 1, 2, 3',
  'num.floor': 'לפי קומה 51, 52',
  'num.keep': 'שמירת השמות',
  numExample: 'לדוגמה: {ex}',
  ground: 'קומת קרקע',
  'ground.same': 'כמו שאר הקומות',
  'ground.shops': 'חנויות',
  'ground.none': 'לובי בלבד',
  preview: 'תצוגה מקדימה',
  applyAll: 'החלה על כל הקומות',
  // TENANTS-STRUCTURE-QUICKSTART-SHORTER-2760: a low phone shows the quick start's two parts one at a time - the key to the second part,
  // and that part's title
  wizNext: 'המשך למספור ולהחלה',
  wizMore: 'מספור והחלה',
  wizWho: 'קומות ובניינים נלקחים מעץ המבנה של האתר. {unit} שיש בה {cards} לא נמחקת.',
  planNote: 'זו תצוגה מקדימה: שום דבר לא נשמר עד האישור.',
  'plan.floors': '{n} קומות חדשות',
  'plan.created': '{n} {units} חדשות',
  'plan.renamed': '{n} שינויי שם',
  'plan.changed': '{n} שינויי סוג',
  'plan.removed': 'יוסרו: {n}',
  'plan.blocked': 'נשארות (יש בהן {cards}): {n}',
  'plan.none': 'אין שינויים',
  saved: 'המבנה נשמר',
  // the building picture
  picTitle: '{n} {units} ב-{floors} קומות',
  floorWord: 'קומה {name}',
  noUnits: 'בלי {units}',
  newFloor: 'קומה חדשה',
  // a floor with more cells than its page has the height for: the "+N" cell that opens it
  foldedUnits: '{floor}: עוד {n}',
  floorsPage: 'קומות {from}–{to} מתוך {n}',
  floorPage: 'קומה {from} מתוך {n}',
  floorsUp: 'הקומות שמעל',
  floorsDown: 'הקומות שמתחת',
  lobby: 'כניסה',
  'lg.new': 'חדשה, טרם נשמרה',
  'lg.cards': 'יש כרטיסים',
  'lg.shop': 'חנות',
  'lg.office': 'משרד',
  'lg.storage': 'מחסן',
  'lg.parking': 'חניה', // TENANTS-UNIT-KIND-PARKING-2740: one parking space
  'lg.vacant': 'ריקה',
  cardsN: '{n} כרטיסים',
  // the floor editor
  floorCards: '{n} {cards}',
  unitsOnFloor: '{units} בקומה',
  // TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750: the unit list's page keys (also the wide screens' up / down keys, which said "the floors
  // above / below") and, on a phone, the page's place read out to a screen reader
  unitsPrev: 'ה{units} הקודמות',
  unitsNext: 'ה{units} הבאות',
  unitsPage: '{units} {from}–{to} מתוך {n}',
  // TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750: on a low phone the card stands alone - its back key's name (the key shows the floor's
  // name) and its head (the site's word for a unit, then the unit's name)
  unitBack: 'חזרה אל {floor}',
  unitTitle: '{kind} {label}',
  addUnit: 'הוספת {unit}',
  noUnitsOnFloor: 'בקומה אין {units}. מוסיפים בעזרת +.',
  pickUnit: 'בחירת {unit} בתמונה או ברשימה',
  unitName: 'שם ה{unit}',
  unitNameHint: 'שינוי שם שומר על הכרטיסים והחיבורים',
  saveName: 'שמירה',
  // TENANTS-PAY-BY-SIZE-2730: the unit's area, for a payment demand by area (one row: the label beside the field, so a phone keeps
  // the whole unit card without scrolling)
  unitArea: 'שטח',
  sqm: 'מ"ר',
  unitAreaHint: 'השטח משמש לדרישת תשלום לפי שטח',
  saveArea: 'שמירת השטח',
  kind: 'סוג',
  'k.apartment.r': 'דירה',
  'k.apartment.c': 'יחידה',
  'k.shop': 'חנות',
  'k.office': 'משרד',
  'k.storage': 'מחסן',
  'k.parking': 'חניה',
  'k.vacant': 'ריקה',
  merge: 'איחוד',
  mergeWith: 'איחוד עם {label}',
  mergeAsk: 'האיחוד מעביר את הכרטיסים של {unit} {a} אל {b} וסוגר את {a}. להמשיך?',
  mergeDone: '{unit} {a} אוחדה אל {b}; {n} כרטיסים עברו.',
  remove: 'הסרה',
  removeAsk: 'להסיר את {unit} {label}?',
  removeDone: '{unit} {label} הוסרה.',
  floorRemove: 'הסרת הקומה',
  floorRemoveAsk: 'להסיר את {name} מעץ המבנה? הקומה ריקה ונוספה במסך הזה.',
  floorRemoved: '{name} הוסרה מעץ המבנה.',
  blocked: 'אי אפשר להסיר את {unit} {label}: יש בה {n} {cards}. מעבירים אותם ל{unit} אחרת לפני ההסרה; שום כרטיס לא נמחק בשקט.',
  moveTo: 'העברה אל',
  moveAndRemove: 'העברה והסרה',
  movedDone: '{n} כרטיסים הועברו ל{unit} {to}, ו{unit} {label} הוסרה.',
  confirm: 'אישור',
  copyTitle: 'העתקת מבנה הקומה אל',
  copy: 'העתקה',
  copyNone: 'בוחרים קומות להעתקה',
  // the file import
  'imp.pick': 'בחירת קובץ',
  'imp.other': 'קובץ אחר',
  'imp.formats': 'Excel (xlsx) או CSV · עד {kb} KB · עד {rows} שורות',
  'imp.columns': 'העמודות שזוהו',
  'imp.ignored': 'לא מיובאת',
  'imp.fileRows': '{n} שורות',
  'imp.rowsShown': 'מוצגות {shown} מתוך {n} שורות. מספרי הטלפון מוסתרים גם כאן.',
  'imp.empty': 'בוחרים קובץ עם עמודות קומה ו{unit}; אפשר גם שם, טלפון, תפקיד ושטח במ״ר (מספר חיובי, ספרה אחת אחרי הנקודה לכל היותר). כל העמודות ושורת דוגמה נמצאות בתבנית להורדה.',
  // TENANTS-IMPORT-TEMPLATE-2740: the template downloads (the file is the server's: every column the import reads, one sample row)
  'imp.template': 'הורדת תבנית (Excel)',
  'imp.templateCsv': 'תבנית CSV',
  templateFile: 'תבנית-ייבוא',
  'imp.reading': 'קורא את הקובץ…',
  'imp.will': 'מה ייווצר בשמירה',
  'imp.floorsNew': 'קומות חדשות',
  'imp.floorsNewHint': 'יתווספו גם לעץ המבנה של האתר',
  'imp.unitsNew': '{units} חדשות',
  'imp.cardsNew': '{cards} חדשים',
  'imp.cardsNewHint': 'שם, טלפון ותפקיד · בלי חיבור לאפליקציה ובלי גישה לדלת',
  'imp.cardsUpdated': 'כרטיסים קיימים שיעודכנו',
  'imp.cardsUpdatedHint': 'לפי מספר הטלפון באותה {unit}',
  // TENANTS-MULTI-UNIT: the "extra units" column
  'imp.links': 'יחידות נוספות שיצורפו לכרטיסים',
  'imp.linksHint': 'אותו אדם, אותו כרטיס, בכמה יחידות',
  // TENANTS-IMPORT-AREA-COLUMN-2730: the area column
  'imp.areas': 'שטחי {units} שיעודכנו',
  'imp.areasHint': 'משמש לחיוב לפי תעריף למ״ר',
  'imp.unchanged': 'שורות בלי שינוי',
  'imp.errors': 'שורות עם שגיאה',
  'imp.errorsHint': 'לא יישמרו · אפשר להוריד, לתקן ולייבא שוב',
  'imp.save': 'שמירה',
  'imp.saveNothing': 'אין בקובץ מה לשמור',
  'imp.noRight': 'השמירה דורשת הרשאה שאין לך',
  'imp.downloadErrors': 'הורדת שורות השגיאה',
  'imp.who': 'שום דבר לא נשמר לפני האישור. קובץ שמביא {unit} או קומה שאינן קיימות יוצר אותן; הוא אינו מוחק ואינו משנה שם.',
  'imp.done': 'הייבוא נשמר.',
  'imp.stale': 'הבניין השתנה מאז התצוגה המקדימה. קוראים את הקובץ שוב.',
  'imp.floorWord': 'שם לקומה חדשה',
  'col.building': 'בניין',
  'col.floor': 'קומה',
  'col.unit': '{unit}',
  'col.kind': 'סוג',
  'col.entrance': 'כניסה',
  'col.name': 'שם',
  'col.phone': 'טלפון',
  'col.role': 'תפקיד',
  'col.lang': 'שפה',
  'col.area': 'שטח במ״ר',
  'act.create': 'ייווצר',
  'act.update': 'עדכון',
  'act.unchanged': 'ללא שינוי',
  'act.error': 'שגיאה',
  'cr.floor': 'קומה',
  'cr.unit': '{unit}',
  'cr.card': 'כרטיס',
  rowPlace: 'קומה {floor} · {unit} {label}',
  noPhone: 'בלי טלפון',
  'role.owner': 'בעלים',
  'role.tenant': 'שוכר',
  'role.committee': 'חבר ועד',
  'role.committee_chair': 'יו״ר ועד',
  'role.committee_treasurer': 'גזבר',
  'role.business': 'עסק',
  'role.other': 'אחר',
  'e.duplicate_row': 'שורה כפולה',
  'e.floor_invalid': 'קומה לא מזוהה',
  'e.floor_range': 'קומה מחוץ לטווח',
  'e.floor_ambiguous': 'שתי קומות באותו מספר',
  'e.unit_other_floor': '{unit} נמצאת בקומה אחרת',
  'e.unit_missing': 'חסר מספר {unit}',
  'e.unit_too_long': 'שם {unit} ארוך מדי',
  'e.kind_invalid': 'סוג לא מוכר',
  'e.name_too_long': 'שם ארוך מדי',
  'e.name_missing': 'טלפון, הסכמה או הערה בלי שם',
  'e.phone_invalid': 'מספר טלפון לא תקין',
  'e.phone_limit': 'יותר מדי מספרים ב{unit}',
  'e.role_invalid': 'תפקיד לא מוכר',
  'e.lang_invalid': 'שפה לא מוכרת',
  'e.building_other': 'שורה של בניין אחר',
  'e.cell_too_long': 'תא ארוך מדי',
  'e.cards_not_allowed': 'שם, טלפון, הסכמה והערה מייבאים רק בעלי הרשאה לכרטיסים',
  // TENANTS-ANSWERS-B-2690 Q24: the consent and note columns
  'e.consent_invalid': 'הסכמה לא מזוהה (כן, לא או ריק)',
  'e.note_invalid': 'הערה ארוכה מדי או לא תקינה',
  'e.phones_not_allowed': 'מספרי טלפון מייבאים רק מי שרואה אותם',
  'e.floor_limit': 'יותר מדי קומות לבניין',
  'e.floor_full': 'הקומה מלאה',
  'e.vacant_with_card': '{unit} ריקה אינה מקבלת כרטיס',
  'e.entrance_too_long': 'כניסה ארוכה מדי',
  'e.extra_unit_unknown': 'יחידה נוספת שלא קיימת בבניין',
  'e.extra_unit_vacant': 'יחידה נוספת ריקה אינה מקבלת כרטיס',
  'e.extra_unit_phone_taken': 'המספר כבר רשום ביחידה הנוספת',
  'e.extra_units_full': 'יותר מדי יחידות נוספות לכרטיס',
  'e.extra_unit_cycle': 'שורות שמחכות זו לזו: כל אחת מצרפת יחידה שנוצרת בשורה השנייה',
  'e.area_invalid': 'שטח לא תקין: מספר חיובי, ספרה אחת אחרי הנקודה לכל היותר',
  'e.area_conflict': 'שטח שונה לאותה {unit} בשורה אחרת',
  'rowDepends': 'מצורפת ליחידה {label} שנוצרת בשורה {row}',
  'w.no_phone': 'בלי טלפון',
  'w.kind_ignored': 'הסוג לא שונה: ה{unit} כבר קיימת',
  'w.entrance_ignored': 'הכניסה לא שונתה: ה{unit} כבר קיימת',
  errorsFile: 'שגיאות-ייבוא',
} as const;
export type TsKey = keyof typeof he;

const en: Partial<Record<TsKey, string>> = packTable<typeof import('./lang/en/i18n/tenants-structure').en>('en', 'i18n/tenants-structure', 'en');

type Lang = 'he' | 'en';
const TABLES: Record<Lang, Partial<Record<TsKey, string>>> = { he, en };

const WORDS = ['unit', 'units', 'cards', 'residents'] as const;
type StructureWord = (typeof WORDS)[number];

/** A site kind from the server; anything else reads as residential. */
export const siteKindOf = (v: unknown): SiteKind => (v === 'commercial' || v === 'mixed' ? v : 'residential');

/** A vocabulary word in the site kind's column (a mixed site reads as residential). */
export function sw(word: StructureWord, kind: SiteKind, lang: Lang = docLang(['en'])): string {
  const key = `v.${word}.${kind === 'commercial' ? 'c' : 'r'}` as TsKey;
  return TABLES[lang][key] ?? he[key];
}

/** A text of the structure screens with the site kind's words filled in (`{unit}`, `{units}`, `{cards}`, `{residents}`). */
export function tw(key: TsKey, kind: SiteKind, vars?: Record<string, string | number>, lang: Lang = docLang(['en'])): string {
  const words = Object.fromEntries(WORDS.map((w) => [w, sw(w, kind, lang)]));
  return fill(TABLES[lang][key] ?? he[key] ?? key, { ...words, ...vars });
}

/** A key built at run time (an import row's error code, a unit kind): the code itself when the catalogue does not know it. */
export function twAny(key: string, kind: SiteKind, vars?: Record<string, string | number>): string {
  return key in he ? tw(key as TsKey, kind, vars) : key.replace(/^[a-z]+\./, '');
}

/** A unit kind's word (`apartment` reads as apartment / unit by the site kind). */
export function kindWord(k: string, kind: SiteKind): string {
  return k === 'apartment' ? tw(kind === 'commercial' ? 'k.apartment.c' : 'k.apartment.r', kind) : twAny(`k.${k}`, kind);
}

export const STRUCTURE_TEXT_KEYS = Object.keys(he) as TsKey[];

registerCatalogue('i18n/tenants-structure', { he, en });
