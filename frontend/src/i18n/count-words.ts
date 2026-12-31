// i18n-keep-start: the word lists of the count forms (each language's words), not texts of a screen
/**
 * TEXTS-FLAKES-2660: the words that can stand after a number in a text - the data of i18n/count-form.ts ("{n} מצלמות מנותקות" with one
 * camera reads "מצלמה אחת מנותקת", "{n} active incidents" reads "1 active incident"). Words only, no rule.
 *
 * Adding a word: one entry, the singular, in the list whose endings fit it; a word with endings of its own is written out in the last
 * list of its kind. tests/unit-count-forms-2660.spec.ts names every text that still needs one. The server reads the same lists from
 * smplwise_vms/backend/smplwise/count_words.json, written from this file by `node scripts/count_forms_check.mjs --sync`; the spec compares them.
 */
export const COUNT_WORDS = {
  /** Hebrew nouns, masculine, plural + ים */
  heM: 'תעריף אזור דף אירוע אריח אתחול אתר ביקור בניין ברז גיבוי גנרטור דבר דייר דיסק התקן זרם חבר חג חדר חור חיבור חיישן חיפוש חלק חסם טווח טלפון טריגר ייצוא יומן כינוי כרטיס כשל מבחן מועד מכשיר מנהל מנעול מסך מסמך מספר מפסק '
    + 'מקטע מקליט מחבר כלל משדר משפט משתמש משתתף מתג נגן נמען עוגן סוג סימון סעיף ספק עדכון עותק עמוד ענף עסק עצם ערוץ ערך פיקסל פריט פתח צבע צלצול צעד קישור קשר רכיב שיוך שינוי שיר שלב שרת תא תאריך תג תהליך תזמון תיק '
    + 'שיבוץ תפקיד תריס תשלום ארגומנט זיהוי עובד משרד דיווח מזגן',
  /** Hebrew nouns, feminine in ה, plural ות */
  heF: 'מדידה טלוויזיה פאזה אזהרה תצוגה אזעקה הגדרה בדיקה דגימה בעיה בקשה גישה דקה דרישה הגעה הודעה הורדה הזמנה החלטה הפעלה הפסקה הצעה הקלטה הרצה הרשאה הרשמה התאמה התראה חזרה חריגה טיוטה טריבונה יחידה כניסה מדרגה מחלקה מנורה מצלמה נקודה ספרה '
    + 'סצנה עבודה עונה עמדה עמודה ערכה פינה פעולה פתיחה קבוצה קומה קטגוריה קריאה קריסה ריצה רמה רשומה שאלה שגיאה שורה שיחה שכבה שליחה תוצאה תחנה תמונה תקלה התנעה קפיצה תקופה משימה מדבקה שמירה',
  /** Hebrew nouns, feminine in ית, plural יות */
  heIt: 'מעלית שקופית תבנית תגית תוכנית',
  /** Hebrew nouns written out: singular, gender, plural, and the dual where the language has one (two days = יומיים) */
  heOther: 'יום:m:ימים:יומיים שעה:f:שעות:שעתיים שבוע:m:שבועות:שבועיים חודש:m:חודשים:חודשיים שנה:f:שנים:שנתיים פעם:f:פעמים:פעמיים שנייה:f:שניות מילישנייה:f:מילישניות אדם:m:אנשים אור:m:אורות גרסה:f:גרסאות דלת:f:דלתות '
    + 'זוג:m:זוגות לקוח:m:לקוחות חלון:m:חלונות חשבון:m:חשבונות טבלה:f:טבלאות ישות:f:ישויות כתובת:f:כתובות לוח:m:לוחות לילה:m:לילות מבנה:m:מבנים מונה:m:מונים מזהה:m:מזהים מעלה:f:מעלות מקום:m:מקומות מקור:m:מקורות מקרה:m:מקרים '
    + 'משבצת:f:משבצות ניסיון:m:ניסיונות סימנייה:f:סימניות עדיפות:f:עדיפויות פנייה:f:פניות קו:m:קווים קובץ:m:קבצים קיר:m:קירות רשת:f:רשתות שדה:m:שדות שם:m:שמות תו:m:תווים סיסמה:f:סיסמאות מפתח:m:מפתחות תזכורת:f:תזכורות תנאי:m:תנאים משמרת:f:משמרות',
  /** Hebrew constructs: the number goes after the word that follows ("איש קשר אחד"): singular, gender, plural - or the whole pair, with _ for
   * the space, where the plural alone does not tell ("שעות" / "שעות צפייה") */
  hePair: 'איש:m:אנשי יום:m:ימי התקן:m:התקני כינוי:m:כינויי כרטיס:m:כרטיסי מנהל:m:מנהלי מתג:m:מתגי סוג:m:סוגי פריט:m:פריטי צעד:m:צעדי קובץ:m:קבצי שינוי:m:שינויי שלב:m:שלבי שרת:m:שרתי '
    + 'שעת_צפייה:f:שעות_צפייה שעת_עבודה:f:שעות_עבודה דקת_השבתה:f:דקות_השבתה דלת_אינטרקום:f:דלתות_אינטרקום בקשת_שירות:f:בקשות_שירות בקשת_קוד:f:בקשות_קוד הפסקת_רשת:f:הפסקות_רשת הצעת_פריסה:f:הצעות_פריסה '
    + 'התראת_בטיחות:f:התראות_בטיחות התראת_מים:f:התראות_מים דרישת_תשלום:f:דרישות_תשלום חריגת_טמפרטורה:f:חריגות_טמפרטורה לוח_זמנים:m:לוחות_זמנים לוח_תצוגה:m:לוחות_תצוגה רשומת_אירוע:f:רשומות_אירוע שורת_חברות:f:שורות_חברות שורת_מיפוי:f:שורות_מיפוי גרסת_מיפוי:f:גרסאות_מיפוי גרסת_תוכנית:f:גרסאות_תוכנית גוף_תאורה:m:גופי_תאורה לוח_אזעקה:m:לוחות_אזעקה',
  /** Hebrew adjectives and participles: + ה / ים / ות */
  heAdjA: 'אחרון ארוך גלוי דרוך זמין זר חדש חי חם חסום חסר ידוע יכול ישיר ישן כבוי כפול מגיע מוכן מלא ממתין מפעיל מצביע מקליד מתאים מתחיל נעול סגור סמוך עלול עקוף פגום פנוי פעיל פתוח צריך קר קרוב ראשון רגיש ריק רשום שגוי שמור תקול תקוע תקין',
  /** + ת / ים / ות */
  heAdjB: 'אחר מנוטרל נוצר דולק דורש חוסם חופף מאושר מאשר מבקש מדווח מוגדר מוגן מוזמן מונע מוסבר מוסתר מופעל מוצב מוצג מוצע מוצפן מושבת מצומד מושפע מותאם מחובר מיובא מיוחד מכויל ממוקם מנגן מנותב מנותק מסומן מסונכרן מסונן מפורט מפורש מוסר מצויר '
    + 'מקוון מקושר נדרש נספר משוחרר משויך משותף מתוזמן מתנגן מתקדם נבחר נוסף ניתן נמצא נמשך נשמר עובר עודף פועל קודם קיים שייך תואם תומך',
  /** in ה for both: ים / ות */
  heAdjH: 'דומה מורשה מושהה מזוהה מחכה ממופה משתנה שונה',
  /** in י: + ת / ים / ות */
  heAdjY: 'אוטומטי אופציונלי אישי ידני מקומי מקורי פנימי קריטי ראשי',
  /** Hebrew past verbs: + ה / ו */
  hePast: 'אוחד אומת אושר ביקש בוטל דולג הגיע הוגן הוזז הוחזר הוחל הוחלט הוחלף הוסר הועבר הועתק הופעל הוצב הוקלט הורץ הושלם הושמט הסתיים הצליח התחמם התיישן התקבל התקרר חזר טופל יצא ירד נבדק נבחר נגזר נגע נדחק נוסף נוצר נותק נותר נזרק נחסם נכלל נכנס נכשל נכתב '
    + 'נמדד נמחק נמצא נסגר נעצר נפתח נקלט נקרא נרשם נשאר נשלח נשמר סומן סונן עבר עודכן קיבל שוחזר שויך תאם תוקן נפל קושר',
  /** in ה: תה / ו */
  hePastH: 'השתנה זוהה כובה נענה נראה עלה ענה שונה נדחה',
  /** Hebrew future verbs: ת... / + ו */
  heFuture: 'יידלק יאבד ידולג יובא יוחלף יופיע יוסר יוצא יוצג יחושב ייכלל ייכנס ייכתב יימחק ייסגר ייפתח ייקרא יישאר יישלח יסומן יסונכרן יצורף יקבל יתווסף יתנגן',
  /** Hebrew, written out: masculine, feminine, plural (and the feminine plural) */
  heAgree: 'ישתנה:תשתנה:ישתנו ייכבה:תיכבה:ייכבו יידרש:תידרש:יידרשו נדחה:נדחית:נדחים:נדחות אינו:אינה:אינם:אינן הוא:היא:הם:הן שהוא:שהיא:שהם:שהן היה:הייתה:היו',
  /** Hebrew plurals whose subject stands before them ("המארגנים קיבלו {n} הודעות"): a count after them does not change them */
  heSubjectFirst: 'ביקשו הצליחו יאבדו יקבלו ענו עברו נגעו קיבלו דורשים חוסמות חוסמים יכולים יכולות מאשרים מבקשים מדווחות מדווחים מונעות מונעים מנגנים מפעילים מקלידים עוברים עוברות צריכים צריכות תומכות תומכים',
  /** Hebrew measures of time: "הרשומות נשמרות {n} ימים" - the verb before them belongs to something else, except the two that count the time left */
  heTime: 'יום שעה דקה שנייה מילישנייה שבוע חודש שנה פעם לילה',
  heTimeLeft: 'נותרו נשארו',
  /** Hebrew words that stand between the noun and the word that agrees with it ("של" / "עם" together with the word after them) */
  heThrough: 'לא טרם עדיין כבר גם עוד כרגע עכשיו היום מחדש שלא שכבר כי או כמו יותר מהם מהן',
  /** Hebrew things that may be named by a number ("בעמדה 1", "קומה 2"): a number right after one is its name, not a count */
  heNamed: 'אזור בניין דירה דלת חדר יחידה כרטיס מסך מעלית מצלמה מקליט משבצת עמדה עמוד ערוץ קומה תא',
  enNamed: 'apartment area building camera card channel door elevator floor page recorder room screen slot station unit',
  /** English nouns, the singular only (the plural by the usual rules) */
  en: 'phase period tariff measurement view account action address administrator aisle alarm alert alias anchor anomaly approver area argument assignment attempt attendee backup blind blocker booking bookmark branch building business byte calendar call camera camera-day card case battery beacon board digit nvr song status '
    + 'category cell change channel character check checkpoint claim class code colour column component condition conditioner connection connector contact copy corner crash date day decision degree department detection device '
    + 'disconnection disk document door download draft duplicate elevator entry error event excursion export failure fault field file fire fix floor gap generator grant group holiday hour id image incident instalment item '
    + 'iteration job jump key kind layer level light line link list litre lock manager mark match member message meter minute month name network night notification number object opening outage package page pair panel part password '
    + 'permission phone photo phrase picture pixel place plan player point position priority problem profile question quote range read reading recipient reconnect reconnection record recorder recording region registration '
    + 'reminder repeat request resident reset restart result role room row rule run sample save scene schedule screen search season seat second section segment send sensor server session set setting shade sign-in site slide slot source '
    + 'station step still stop stream suggestion switch tab table tag task test thing ticket tile time track tribune trigger tv type unit update user value valve variable vendor version visit wall warning week window word '
    + 'year zone bill customer employee invitation office worker shift report sheet sticker',
  /** English nouns written out: singular:plural */
  enOther: "person:people person's:people's entity:entities child:children half:halves one:ones",
  /** English verbs after the noun: singular:plural */
  enVerbs: "is:are was:were has:have does:do isn't:aren't wasn't:weren't hasn't:haven't doesn't:don't needs:need waits:wait matches:match supports:support lies:lie plays:play starts:start belongs:belong differs:differ remains:remain passes:pass says:say sees:see carries:carry prevents:prevent points:point shows:show",
} as const;
// i18n-keep-end
