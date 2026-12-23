/**
 * Strings of the native stations and doors screen ("תחנות ודלתות", CR-036 slice S6), Hebrew (the product language) and English.
 * The language follows the document's `lang` (Hebrew unless it starts with "en"), like announce.ts and plan-package.ts; keys are
 * stable English identifiers. UI_COPY_RULES: an operator screen never names the platform (Home Assistant, WisKey, add-on) and
 * never shows an internal code; the area is "בקרת כניסה" and the iframe fallback is "חלון האינטרקום" / "הלוח הקלאסי".
 * Placeholders are `{name}`; plural forms are separate keys (see `plural()` in screens/wiskey-stations-logic.ts).
 */
import { docLang, fill as coreFill, registerCatalogue } from './core';
import { packTable } from './lang-packs';
const he = {
  title: 'תחנות ודלתות',
  demo: 'נתוני הדגמה',
  searchLabel: 'חיפוש תחנה',
  announce: 'הכרזה',
  retry: 'נסה שוב',
  stationsOne: 'תחנה אחת',
  stationsMany: '{n} תחנות',
  doorsOne: 'דלת אחת',
  doorsMany: '{n} דלתות',
  stationsNone: 'אין תחנות',
  subtitleCounts: '{stations} · {doors}',
  views: { label: 'תצוגה', cards: 'כרטיסים', list: 'רשימה', table: 'טבלה' },
  table: { station: 'תחנה', place: 'מיקום', status: 'מצב', seen: 'נראה לאחרונה', call: 'שיחה', doors: 'דלתות', sync: 'סנכרון', model: 'דגם · קושחה', actions: 'פעולות' },
  filters: { label: 'סינון תחנות', all: 'הכול', online: 'מחוברות', attention: 'דורשות תשומת לב', inCall: 'בשיחה' },
  places: { title: 'מיקום', all: 'הכול', none: 'ללא מיקום', chip: 'מיקום', sheet: 'בחירת מיקום', close: 'סגירה', fold: 'כיווץ', unfold: 'הרחבה' },
  strip: { one: 'שיחה אחת פעילה', many: '{n} שיחות פעילות', toList: 'הצג כרשימה' },
  feed: { live: 'מחובר', stale: 'עודכן לפני {ago}', off: 'לא מחובר', connecting: 'מתחבר' },
  states: {
    loading: 'טוען תחנות…',
    empty: 'אין תחנות להצגה',
    emptyFilter: 'לא נמצאו תחנות תואמות',
    error: 'לא ניתן לטעון את התחנות',
    forbidden: 'המסך הזה אינו זמין לך',
    notConfigured: 'בקרת הכניסה אינה מחוברת בסביבה הזו',
    connecting: 'מתחבר לבקרת הכניסה…',
    unavailable: 'אין חיבור לבקרת הכניסה כרגע',
    notInstalled: 'בקרת הכניסה אינה זמינה',
    toSettings: 'להגדרות',
    denied: 'בקרת הכניסה דחתה את הגישה',
    feedError: 'בקרת הכניסה החזירה שגיאה',
    unsupported: 'המסך אינו נתמך בגרסת בקרת הכניסה המותקנת',
  },
  status: { online: 'מחובר', offline: 'לא מחובר', unknown: 'לא ידוע' },
  sync: { synced: 'מסונכרן', pending: 'ממתין לסנכרון', syncing: 'מסנכרן', error: 'שגיאת סנכרון', offline: 'לא מחובר', unknown: 'לא ידוע' },
  seen: { prefix: 'נראה', now: 'עכשיו', minute: 'לפני דקה', minutes: 'לפני {n} דק׳', hour: 'לפני שעה', hours: 'לפני {n} שעות', yesterday: 'אתמול {t}', never: 'טרם נראה' },
  agoShort: { seconds: '{n} שנ׳', minutes: '{n} דק׳', hours: '{n} שעות', days: '{n} ימים' },
  still: { tag: 'צילום', none: 'ללא מצלמה', offline: 'אין תמונה', failed: 'אין תמונה כרגע', loading: 'טוען תמונה…', retry: 'נסה שוב', alt: 'מצלמה · {name}' },
  call: {
    ringing: 'שיחה נכנסת',
    inCall: 'בשיחה',
    ending: 'מסיים שיחה',
    answer: 'מענה',
    reject: 'דחייה',
    hangUp: 'סיום',
    armed: 'לחצו שוב',
    armedAria: '{label} · לחצו שוב לאישור',
    group: 'שליטה בשיחה',
    none: 'אין שיחה',
    dial: 'חיוג לעמדה',
    clock: 'משך',
    sent: '{label} נשלח · {ack}',
    ack: 'העמדה אישרה קבלה',
    noAck: 'לא התקבל אישור קבלה מהעמדה',
    state: 'מצב אחרי הפקודה: {state}',
    stateUnchanged: 'מצב אחרי הפקודה: {state} (לא השתנה)',
    stateUnread: 'מצב השיחה אחרי הפקודה לא נקרא',
    unknown: 'לא ידוע אם הפקודה בוצעה · בדקו במקום לפני שליחה חוזרת',
    idle: 'ממתין',
    ended: 'מסיים',
    unavailable: 'לא זמין',
  },
  talk: { classic: 'דיבור בלוח הקלאסי', classicShort: 'לוח קלאסי', hint: 'פותח את בקרת הכניסה בחלון האינטרקום' },
  door: {
    open: 'פתח',
    openNamed: 'פתח · {name}',
    sending: 'שולח…',
    held: 'ממתין לבירור…',
    defaultName: 'מנעול',
    closed: 'סגורה',
    none: 'אין דלת משויכת',
    confirmTitle: 'פתיחת דלת',
    confirmNamed: 'לפתוח את "{door}" {inPlace}?',
    confirmPlain: 'לפתוח את הדלת {inPlace}?',
    send: 'שלח פתיחה',
    cancel: 'ביטול',
    sent: 'פתיחה נשלחה · הפקודה התקבלה בעמדה',
    sentAt: 'פתיחה נשלחה · הפקודה התקבלה בעמדה · {at}',
    /** AKUVOX-UNLOCK-2621: the release completed by the station's relay facts (screens/wiskey-stations-actions.ts releaseLevel). A relay
     * read back in its initial state is not a door that moved: never "opened". */
    completedAt: 'פתיחה נשלחה · הפקודה התקבלה בעמדה והושלמה: הממסר נקרא שוב במצבו ההתחלתי · {at}',
    /** AKUVOX-UNLOCK-2621 review H1: relay facts without the station's acknowledgement - the older neutral wording, never "the station
     * accepted" (screens/wiskey-stations-actions.ts releaseLevel `received`). */
    receivedAt: 'פתיחה נשלחה · הפקודה התקבלה · {at}',
    /** Review 2630 M1: the station acknowledged it, but the relay did not read back at rest - amber (releaseLevel `relay_not_restored`). */
    notRestoredAt: 'פתיחה נשלחה · הפקודה התקבלה בעמדה, אך הממסר לא נקרא שוב במצב מנוחה · בדקו שהדלת נעולה · {at}',
    unknown: 'לא ידוע אם הפתיחה בוצעה · בדקו במקום לפני שליחה חוזרת',
  },
  drawer: {
    close: 'סגירה',
    place: 'מיקום',
    call: 'שיחה',
    doors: 'דלתות',
    announce: 'הכרזה',
    announceHint: 'ברמקול העמדה',
    technical: 'טכני',
    doorSettings: 'הגדרות דלת',
    liveClassic: 'שידור חי בלוח הקלאסי',
    openClassic: 'פתיחה בחלון האינטרקום',
    lastStill: 'תמונה אחרונה',
    notFound: 'התחנה אינה זמינה',
    notFoundHint: 'התחנה אינה בתחום שלך',
    schedules: 'לוחות זמנים',
  },
  tech: {
    sync: 'סנכרון',
    model: 'דגם',
    firmware: 'קושחה',
    relays: 'ממסרים',
    relaysValue: '{n} · {mode}',
    relayOn: 'פעילים',
    relayOff: 'לא פעילים',
    lastError: 'שגיאה אחרונה',
    scanError: 'שגיאת סריקה',
    none: 'אין',
    clock: 'שעון',
    clockDrift: 'סטייה {n} שנ׳',
    clockOk: 'תקין',
    stream: 'זרם אירועים',
    streamOk: 'מחובר',
    streamDown: 'מנותק',
    streamUnknown: 'לא ידוע',
  },
  prog: {
    title: 'תוכנית החזקה פתוחה',
    none: 'אין תוכנית',
    off: 'כבויה',
    on: 'מופעלת',
    removing: 'בהסרה',
    hours: 'שעות',
    holidays: 'חגים: {n}',
    error: 'תקלה בתוכנית',
    unknownShape: 'לא ידוע',
    loading: 'טוען את ההגדרות…',
    unavailable: 'ההגדרות אינן זמינות כרגע',
    unsupported: 'ההגדרות אינן נתמכות בגרסה המותקנת',
    busy: 'הקריאה עסוקה, נסו שוב בעוד רגע',
    codes: 'קוד ציבורי',
    codeConfigured: 'מוגדר',
    codeNotConfigured: 'לא מוגדר',
    codeUnknown: 'לא ידוע',
    codeSlot: 'קוד {n}',
    state: { idle: 'לא פעילה כעת', opening: 'נפתחת', held_acknowledged: 'פתוחה בהחזקה', restoring: 'חוזרת למצב רגיל', unknown: 'לא ידוע' },
    allDays: 'כל הימים',
  },
  days: { Sunday: 'א׳', Monday: 'ב׳', Tuesday: 'ג׳', Wednesday: 'ד׳', Thursday: 'ה׳', Friday: 'ו׳', Saturday: 'ש׳' },
  announceDlg: {
    title: 'הכרזה',
    to: 'לאן',
    message: 'ההודעה',
    phrases: 'ביטויים מהירים',
    allStations: 'כל התחנות ({n})',
    all: 'כל התחנות',
    place: '{name} ({n})',
    preview: '{lang} · {voice} · כ־{n} שניות',
    voiceDefault: 'קול ברירת המחדל',
    more: 'עוד',
    engine: 'מנוע הקראה',
    language: 'שפה',
    external: 'הטקסט נשלח למנוע הקראה חיצוני',
    send: 'שלח הכרזה',
    /** ANNOUNCE-TARGET-2790: the button names the target it sends to; more than one station is confirmed first. */
    sendTo: 'שלח הכרזה · {name}',
    confirm: 'להשמיע את ההכרזה ב־{n} תחנות: {name}?',
    confirmSend: 'אישור ושליחה',
    back: 'חזרה',
    gone: 'היעד שנבחר, {name}, אינו זמין כרגע · בחרו יעד אחר',
    sendAgain: 'שליחה נוספת',
    sending: 'שולח…',
    cancel: 'ביטול',
    close: 'סגירה',
    counter: '{n}/{max}',
    sentOne: 'ההכרזה נשלחה · ההשמעה בעמדה לא מאומתת',
    sentMany: 'ההכרזה נשלחה ל־{n} תחנות · ההשמעה בעמדה לא מאומתת',
    partial: 'נשלחה ל־{ok} · לא נשלחה ל־{bad}: {names}',
    failed: 'ההכרזה לא נשלחה',
    noEngine: 'אין מנוע הקראה זמין',
    enginesLoading: 'טוען את מנועי ההקראה…',
    enginesUnsupported: 'ההכרזות אינן נתמכות בגרסה המותקנת',
    busy: 'העמדה עדיין משמיעה את ההכרזה הקודמת',
    busyIn: 'אפשר לשלוח שוב בעוד {n} שניות',
    unknown: 'לא ידוע אם ההכרזה נשלחה · בדקו במקום לפני שליחה חוזרת',
    noTargets: 'אין תחנה מחוברת לשליחה',
    progressStarted: 'ההכרזה נשלחה',
    progressGenerating: 'מכינה את ההקראה…',
    progressSpeaking: 'מושמעת בעמדה…',
    progressCompleted: 'ההכרזה הושלמה · ההשמעה בעמדה לא מאומתת',
    progressClosed: 'ההכרזה נעצרה: {reason}',
    reasons: {
      connection_lost: 'החיבור נותק',
      tts_cancelled: 'בוטלה',
      tts_generation_timeout: 'ההקראה לא הוכנה בזמן',
      tts_generation_failed: 'מנוע ההקראה נכשל',
      tts_audio_too_long: 'ההקראה ארוכה מדי',
      tts_playback_failed: 'ההשמעה בעמדה נכשלה',
      audio_busy: 'ערוץ השמע של העמדה תפוס',
    },
    phraseList: ['נא להמתין, מישהו בדרך אליך', 'הדלת נפתחת, נא להיכנס', 'המשרד סגור, נא לחזור בשעות הפעילות', 'נא לעמוד מול המצלמה'],
  },
} as const;

type Widen<T> = T extends string ? string : T extends readonly (infer U)[] ? readonly Widen<U>[] : { [K in keyof T]: Widen<T[K]> };
export type StationsText = Widen<typeof he>;

const en: StationsText = packTable<typeof import('./lang/en/i18n/wiskey-stations').en>('en', 'i18n/wiskey-stations', 'en');

/** The catalogue in force when a screen renders. */
export function ws(): StationsText {
  return docLang(['en']) === 'en' ? en : he;
}

/** Fills `{name}` placeholders. A missing variable keeps its placeholder (visible in review, never blank). */
export function fill(template: string, vars: Record<string, string | number> = {}): string {
  return coreFill(template, vars);
}

export const heStationsText: StationsText = he;
export const enStationsText: StationsText = en;

registerCatalogue('i18n/wiskey-stations', { he, en });
