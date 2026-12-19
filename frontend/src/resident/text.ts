/**
 * TENANTS-PAGE-2690: the residents' page words, Hebrew and English side by side (docs/changes/CR-TENANTS-2690.md section 11). The page owns
 * its words: the gate answers `{"code": ...}` and the page words it. One entry per key holds both languages, so a key can never exist in
 * one language only (tests/unit-resident-2690.spec.ts checks the placeholders too). A value given to `text()` is inserted as text, never
 * parsed again. No refusal says whether a phone number is known (security design T1).
 */
export type Lang = 'he' | 'en';
export interface Words { he: string; en: string }

export const LANGS: readonly Lang[] = ['he', 'en'];
export const RTL: Record<Lang, boolean> = { he: true, en: false };
/** Each language names itself (the language switch). */
export const LANG_SELF: Record<Lang, string> = { he: 'עברית', en: 'English' };

export const WORDS = {
  appName: { he: 'הבניין שלי', en: 'My Building' },
  developerLogo: { he: 'הלוגו של היזם', en: "The developer's logo" },
  loading: { he: 'טוען…', en: 'Loading…' },

  // the first opening: the building is known, one field
  firstLead: {
    he: 'הכניסו את מספר הנייד שרשום אצל הנהלת הבניין, ונשלח אליו קוד בוואטסאפ.',
    en: 'Enter the mobile number the building management has on file, and we will send a code to it on WhatsApp.',
  },
  privacyNotice: { he: 'הודעת פרטיות', en: 'Privacy notice' },
  phoneLabel: { he: 'מספר נייד', en: 'Mobile number' },
  sendCode: { he: 'שליחת קוד', en: 'Send a code' },
  sending: { he: 'שולח…', en: 'Sending…' },
  phoneInvalid: { he: 'המספר לא נראה תקין. בדקו אותו ונסו שוב.', en: 'That number does not look right. Check it and try again.' },

  // the code
  codeTitle: { he: 'הקוד מוואטסאפ', en: 'The code from WhatsApp' },
  codeSentTo: {
    he: 'אם המספר {phone} רשום אצל הנהלת הבניין, נשלח אליו עכשיו קוד בן 6 ספרות בוואטסאפ.',
    en: 'If {phone} is on the building\'s list, a 6-digit code is on its way to it on WhatsApp.',
  },
  codeLabel: { he: 'קוד בן 6 ספרות', en: '6-digit code' },
  codeHint: { he: 'אפשר להדביק את כל ההודעה. מספיק להקליד, וזה ממשיך לבד.', en: 'You can paste the whole message. Just type it and it goes on by itself.' },
  codeNever: { he: 'אף אחד מטעם הבניין לא יבקש מכם את הקוד.', en: 'Nobody from the building will ever ask you for this code.' },
  checking: { he: 'בודק…', en: 'Checking…' },
  codeWrong: { he: 'הקוד לא מתאים. נותרו {n} ניסיונות.', en: 'That code is not right. {n} tries left.' },
  codeEnded: { he: 'הקוד הזה כבר לא בתוקף. בקשו קוד חדש.', en: 'This code is no longer valid. Ask for a new one.' },
  resendIn: { he: 'אפשר לבקש קוד חדש בעוד {s} שניות', en: 'You can ask for a new code in {s} seconds' },
  resend: { he: 'שליחת קוד חדש', en: 'Send a new code' },
  changeNumber: { he: 'מספר אחר', en: 'Another number' },

  // refusals and failures (neutral: never "this number is not ours")
  slowDown: { he: 'יותר מדי ניסיונות. נסו שוב בעוד {min} דקות.', en: 'Too many tries. Try again in {min} minutes.' },
  noConnection: { he: 'אין חיבור לרשת. בדקו את החיבור ונסו שוב.', en: 'No connection. Check your connection and try again.' },
  tryLater: { he: 'משהו השתבש אצלנו. נסו שוב בעוד רגע.', en: 'Something went wrong on our side. Try again in a moment.' },
  tooSlow: { he: 'הרשת איטית והבקשה לא הגיעה בזמן. שום דבר לא נשמר. נסו שוב.', en: 'The network is slow and the request did not arrive in time. Nothing was saved. Try again.' },
  linkDead: { he: 'הקישור הזה כבר לא פעיל. בקשו מהנהלת הבניין את הקישור החדש.', en: 'This link is no longer active. Ask the building management for the new link.' },
  deviceLimit: {
    he: 'למספר הזה כבר מחוברים {n} טלפונים. נתקו אחד מהם בהגדרות שלו, או פנו להנהלה.',
    en: 'This number already has {n} phones connected. Disconnect one in its settings, or contact the management.',
  },
  browserOff: { he: 'הכניסה מהדפדפן כבויה בבניין הזה. היכנסו מהאפליקציה.', en: 'Signing in from a browser is off for this building. Use the app.' },
  failedAction: { he: 'הפעולה לא הצליחה. נסו שוב.', en: 'That did not work. Try again.' },

  // the other ways in
  needLinkTitle: { he: 'פתחו את הקישור של הבניין', en: 'Open your building\'s link' },
  needLinkBody: {
    he: 'כדי להתחבר, פתחו את הקישור שהנהלת הבניין שלחה לכם בוואטסאפ, או סרקו את הקוד שבלובי.',
    en: 'To connect, open the link the building management sent you on WhatsApp, or scan the code in the lobby.',
  },
  linkDeadTitle: { he: 'הקישור לא פעיל', en: 'This link is not active' },
  approvalTitle: { he: 'ממתין לאישור ההנהלה', en: 'Waiting for the management' },
  approvalBody: {
    he: 'הטלפון הזה מחכה לאישור של הנהלת הבניין. אפשר לבדוק שוב בעוד כמה דקות.',
    en: 'This phone is waiting for the building management to approve it. Check again in a few minutes.',
  },
  checkAgain: { he: 'לבדוק שוב', en: 'Check again' },
  unavailableTitle: { he: 'הדף לא זמין כרגע', en: 'The page is not available right now' },
  unavailableBody: { he: 'נסו שוב מאוחר יותר.', en: 'Try again later.' },
  offlineTitle: { he: 'אין חיבור לרשת', en: 'No connection' },
  offlineBody: { he: 'עוד לא נשמר כאן מידע. התחברו לרשת ונסו שוב.', en: 'Nothing has been saved here yet. Connect and try again.' },
  retry: { he: 'לנסות שוב', en: 'Try again' },

  // the saved content
  bannerOffline: { he: 'לא מקוון – מוצג מה שנשמר', en: 'Offline – showing what was saved' },
  bannerUpdating: { he: 'מתעדכן – מוצג מה שנשמר', en: 'Updating – showing what was saved' },
  savedAt: { he: 'נשמר {when}', en: 'Saved {when}' },
  needsConnection: { he: 'זמין כשהחיבור יחזור', en: 'Available when the connection is back' },

  // the frame
  tabHome: { he: 'בית', en: 'Home' },
  tabSettings: { he: 'הגדרות', en: 'Settings' },
  tabs: { he: 'לשוניות', en: 'Tabs' },
  homeHello: { he: 'שלום, {name}', en: 'Hello, {name}' },
  unitLine: { he: 'דירה {unit}', en: 'Apartment {unit}' },
  unitLineBusiness: { he: 'יחידה {unit}', en: 'Unit {unit}' },
  // TENANTS-MULTI-UNIT: the unit picker, shown only to a person with more than one unit
  unitPick: { he: 'בחירת יחידה', en: 'Choose a unit' },
  unitAll: { he: 'כל היחידות', en: 'All units' },
  homeEmptyTitle: { he: 'אין הודעות חדשות', en: 'No new messages' },
  homeEmptyBody: { he: 'הודעות מהנהלת הבניין יופיעו כאן.', en: 'Messages from the building management will appear here.' },

  // home cards
  // TENANTS-PRIVACY-ON-BEHALF (owner M1): the management recorded a privacy request on the resident's behalf (no staff name, ever)
  behalfTitle: { he: 'חברת הניהול הגישה בקשה בשמך', en: 'The management made a request on your behalf' },
  behalfBody: { he: 'בקשה לגבי המידע שנשמר עליך. אם לא ביקשת אותה, אפשר לבטל אותה.', en: 'A request about the data kept about you. If you did not ask for it, you can cancel it.' },
  behalfAction: { he: 'לבקשה', en: 'See the request' },
  newDeviceTitle: { he: 'טלפון חדש התחבר למספר שלך', en: 'A new phone was connected to your number' },
  newDeviceBody: {
    he: 'אם זה לא אתם, נתקו אותו ב״הטלפונים שלי״ והודיעו להנהלה.',
    en: 'If it was not you, disconnect it in “My phones” and tell the management.',
  },
  newDeviceSeen: { he: 'זה אני', en: 'It was me' },
  consentTitle: { he: 'הודעות בוואטסאפ', en: 'Messages on WhatsApp' },
  consentBody: {
    he: 'הנהלת הבניין יכולה לשלוח לכם הודעות גם בוואטסאפ, למספר שרשום אצלה. אפשר לשנות את זה בכל עת בהגדרות.',
    en: 'The building management can also send you messages on WhatsApp, to the number it has on file. You can change this at any time in Settings.',
  },
  consentYes: { he: 'כן, אפשר', en: 'Yes, that is fine' },
  consentNo: { he: 'לא, רק באפליקציה', en: 'No, only in the app' },
  updateTitle: { he: 'גרסה חדשה', en: 'New version' },
  updateBody: { he: 'גרסה {version} של האפליקציה מוכנה להתקנה.', en: 'Version {version} of the app is ready to install.' },
  updateAction: { he: 'עדכון', en: 'Update' },
  updateRequiredTitle: { he: 'צריך לעדכן את האפליקציה', en: 'The app needs an update' },
  updateRequiredBody: {
    he: 'הגרסה הזו כבר לא נתמכת בבניין. עדכנו לגרסה {version} כדי להמשיך.',
    en: 'This version is no longer supported by the building. Update to version {version} to continue.',
  },

  // settings
  detailsTitle: { he: 'הפרטים שלי', en: 'My details' },
  consentOn: { he: 'מותר', en: 'Allowed' },
  consentOff: { he: 'לא מותר', en: 'Not allowed' },
  consentUnset: { he: 'לא נבחר', en: 'Not chosen' },
  consentSwitch: { he: 'לקבל הודעות גם בוואטסאפ', en: 'Also get messages on WhatsApp' },
  consentChoose: { he: 'לקבל הודעות גם בוואטסאפ?', en: 'Also get messages on WhatsApp?' },
  consentAllUnits: { he: 'הבחירה תחול על כל הדירות שלכם בבניין.', en: 'Your choice applies to all your units.' },
  consentManaged: { he: 'ההסכמה לוואטסאפ מנוהלת אצל הנהלת הבניין.', en: 'Your WhatsApp consent is handled by the building management.' },
  consentNotSavedNo: {
    he: 'ביטול ההסכמה לא נשמר: הודעות בוואטסאפ עדיין מותרות.',
    en: 'Your withdrawal was not saved: WhatsApp messages are still allowed.',
  },
  consentNotSavedYes: { he: 'הבחירה לא נשמרה.', en: 'Your choice was not saved.' },
  languageTitle: { he: 'שפה', en: 'Language' },
  phonesTitle: { he: 'הטלפונים שלי', en: 'My phones' },
  phonesLead: { he: 'הטלפונים שמחוברים למספר שלך. אפשר לנתק כל אחד מהם.', en: 'The phones connected to your number. You can disconnect any of them.' },
  thisPhone: { he: 'הטלפון הזה', en: 'This phone' },
  pairedOn: { he: 'חובר ב־{date}', en: 'Connected on {date}' },
  pendingPhone: { he: 'ממתין לאישור', en: 'Waiting for approval' },
  endPhone: { he: 'ניתוק', en: 'Disconnect' },
  endPhoneConfirm: { he: 'כן, לנתק', en: 'Yes, disconnect' },
  cancel: { he: 'ביטול', en: 'Cancel' },
  signoutTitle: { he: 'יציאה', en: 'Sign out' },
  signoutBody: {
    he: 'הטלפון הזה ינותק. כדי לחזור תצטרכו קוד חדש בוואטסאפ.',
    en: 'This phone will be disconnected. To come back you will need a new code on WhatsApp.',
  },
  signoutConfirm: { he: 'כן, לצאת', en: 'Yes, sign out' },
  back: { he: 'חזרה', en: 'Back' },
  versionLine: { he: 'גרסה {version}', en: 'Version {version}' },
} as const satisfies Record<string, Words>;

export type Key = keyof typeof WORDS;

/** One text in one language; `{name}` places take the given values as plain text (a value is never read again for places). */
export function text(lang: Lang, key: Key, vars: Record<string, string | number> = {}): string {
  return fill(pick(lang, WORDS[key]), vars);
}

/** The `{name}` places of a text, each the given value as plain text (a value is never read again for places); a place with no value
 * stays as it is. The one place rule of every word table of the page (RESIDENT-BUNDLE-HEADROOM-2720: each table had its own copy); own keys only, so a place such as {constructor} stays as it is (2.72 train review). */
export function fill(words: string, vars: Record<string, string | number> = {}): string {
  return words.replace(/\{(\w+)\}/g, (whole, name: string) => (Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : whole));
}

/** A pair of words (a section's own label) in one language; Hebrew when the language is unknown. */
export function pick(lang: Lang, words: Words): string {
  return lang === 'en' ? words.en : words.he;
}

/** A date for people, in the page's language (no fixed region tag). */
export function dateText(lang: Lang, iso: string | null | undefined, withTime = false): string {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return '';
  const opts: Intl.DateTimeFormatOptions = withTime
    ? { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }
    : { day: 'numeric', month: 'short', year: 'numeric' };
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'he', opts).format(d);
}
