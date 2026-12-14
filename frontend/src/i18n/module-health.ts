/**
 * MODULE-HEALTH-2610: the words of the module health card in הגדרות › בריאות ועבודות - the module tiles and their page, this start's
 * phases and the last starts, the Home Assistant components. Hebrew first; the English column follows the document language (a missing
 * key falls back to the Hebrew). Terms: docs/i18n/GLOSSARY_EN.md. The integration names (WisKey, ONVIF, Hikvision) are product names.
 */
import { docLang, fill, registerCatalogue, type Vars } from './core';
import { packTable } from './lang-packs';

const he = {
  title: 'בריאות לפי מודול',
  subtitle: 'מה עובד, מה כבוי ומה דורש בדיקה בכל מודול, מתי עלה, וכמה זמן לקחה העלייה',
  refresh: 'בדוק עכשיו',
  checking: 'בודק…',
  loading: 'טוען…',
  loadFailed: 'מצב המודולים לא נטען',
  retry: 'נסו שוב',
  forbidden: 'רק מי שמורשה לנהל את הגדרות המערכת יכול לראות את מצב המודולים.',
  countOk: '{n} תקינים',
  countWarn: '{n} לתשומת לב',
  countError: '{n} בתקלה',
  countOff: '{n} כבויים',
  // the modules
  m_core: 'שרת ומסד נתונים',
  m_video: 'וידאו והקלטות',
  m_events: 'אירועים',
  m_home: 'חיבור למערכת הבית',
  m_access: 'בקרת כניסה',
  m_notifications: 'התראות',
  m_energy: 'מוני חשמל ומים',
  m_generator: 'גנרטור',
  m_elevators: 'מעליות',
  m_temperature: 'טמפרטורה',
  m_tickets: 'קריאות שירות',
  m_transit: 'תחבורה ציבורית',
  m_scenarios: 'תרחישים',
  m_notices: 'לוח מודעות',
  // a tile
  activeSince: 'פעיל מאז {when}',
  seenSince: 'נראה פעיל מאז {when}',
  offLine: 'כבוי',
  switchedOff: 'המודול כבוי בהגדרות',
  notKnown: 'לא ידוע',
  noChecks: 'אין בדיקות נפרדות למודול הזה',
  checksN: '{n} בדיקות',
  workersN: '{running} מתוך {n} תהליכים פועלים',
  open: 'פירוט',
  back: 'חזרה לכל המודולים',
  checksTitle: 'בדיקות',
  workersTitle: 'תהליכי רקע',
  wRunning: 'פועל',
  wStopped: 'נעצר',
  wIdle: 'לא הופעל',
  wSince: 'מאז {when}',
  // the workers
  w_exports: 'ייצוא קטעים',
  w_thumbnails: 'תמונות ממוזערות',
  w_recorder_health: 'בדיקת מקליטים',
  w_camera_sources: 'מקורות וידאו ידניים',
  w_alert_stream: 'קליטת התראות מה־NVR',
  w_ha_sync: 'סנכרון מצבים',
  w_entry_feed: 'עדכוני מרכז הכניסה',
  w_access_grants: 'הרשאות כניסה חיצוניות',
  w_door_windows: 'חלונות זמן לדלתות',
  w_call_log: 'יומן שיחות',
  w_alert_feed: 'התראות WisKey',
  w_push: 'התראות לטלפון',
  w_energy_sampler: 'קריאת מוני חשמל',
  w_water_sampler: 'קריאת מוני מים',
  w_generator: 'מעקב גנרטור',
  w_elevators: 'מעקב מעליות',
  w_temperature: 'מעקב טמפרטורה',
  w_transit: 'זמני תחבורה',
  w_scenarios: 'מנוע תרחישים',
  w_self_heal: 'אתחול אוטומטי של מצלמות', // SELF-HEAL-2660 (gate 2640r1): the engine's worker id
  // the start
  bootTitle: 'זמני עלייה',
  bootSubtitle: 'מה נטען עכשיו, מה הכי איטי, והשוואה לעליות הקודמות',
  readyIn: 'המערכת ענתה אחרי {ms}',
  notReady: 'העלייה עוד לא הסתיימה',
  startedAt: 'עלתה ב־{when}',
  loadingNow: 'נטען עכשיו',
  nothingLoading: 'הכל נטען',
  runningFor: 'רץ כבר {ms}',
  slowest: 'הכי איטי בעלייה הזו',
  history: 'עליות קודמות',
  historyNone: 'אין עדיין עליות שמורות',
  historyRow: '{when} · ענתה אחרי {ms}',
  historySlow: 'הכי איטי: {phase} ({ms})',
  slowerThanUsual: 'איטית מהרגיל ב־{ms}',
  fasterThanUsual: 'מהירה מהרגיל ב־{ms}',
  asUsual: 'כרגיל',
  uMs: '{n} מילישניות',
  uS: '{n} שנ׳',
  uMin: '{n} דק׳',
  gStart: 'עלייה',
  gBackground: 'ברקע',
  // the phases
  p_migrations: 'עדכון מבנה הנתונים',
  p_repairs: 'בדיקות ותיקונים חד־פעמיים',
  p_connections: 'טעינת חיבורים וסודות',
  p_routes: 'טעינת ממשק השרת',
  p_workers: 'הפעלת תהליכי הרקע',
  p_discovery: 'גילוי מצלמות ראשון',
  p_warmup: 'חימום המסכים הראשונים',
  'p_warmup.routes': 'חימום: ממשק השרת',
  'p_warmup.imports': 'חימום: רכיבים',
  'p_warmup.settings': 'חימום: הגדרות',
  'p_warmup.devices': 'חימום: עץ ההתקנים',
  'p_warmup.catalog': 'חימום: מצלמות ומפות',
  // Home Assistant components
  haTitle: 'רכיבים במערכת הבית שאנחנו תלויים בהם',
  haSubtitle: 'קריאה בלבד: האם כל רכיב פעיל, כמה זמן לקח לו לעלות, ומתי ראינו אותו פעיל. שום דבר לא משתנה שם.',
  haNotConfigured: 'החיבור למערכת הבית לא מוגדר בשרת הזה.',
  haUnreachable: 'לא הצלחנו לקרוא את מצב הרכיבים ממערכת הבית. ננסה שוב בבדיקה הבאה.',
  haChecked: 'נבדק ב־{when}',
  haRequired: 'חובה',
  haEntries: '{loaded} מתוך {n} חיבורים פעילים',
  haSetup: 'עלה תוך {s} שנ׳',
  haSeen: 'נראה פעיל מאז {when}',
  haSeenNote: 'מערכת הבית לא מדווחת מתי רכיב עלה; "נראה פעיל מאז" הוא הרגע שבו המערכת שלנו ראתה אותו פעיל לראשונה.',
  c_smplwise_bridge: 'גשר Arx',
  c_hikvision_intercom: 'WisKey (עמדות כניסה)',
  c_hikvision_next: 'Hikvision (אירועי מצלמות)',
  c_hikvision: 'Hikvision',
  c_onvif: 'ONVIF (מצלמות של יצרנים אחרים)',
  c_mobile_app: 'אפליקציית הטלפון',
  c_music_assistant: 'מוזיקה והכרזות',
  s_loaded: 'פעיל',
  s_not_installed: 'לא מותקן',
  s_setup_retry: 'מנסה לעלות שוב',
  s_setup_in_progress: 'עולה',
  s_setup_error: 'נכשל בעלייה',
  s_migration_error: 'נכשל בעדכון',
  s_not_loaded: 'לא נטען',
  s_failed_unload: 'נכשל בכיבוי',
  s_unload_in_progress: 'נכבה',
} as const;

type ModuleHealthKey = keyof typeof he;

const en: Record<ModuleHealthKey, string> = packTable<typeof import('./lang/en/i18n/module-health').en>('en', 'i18n/module-health', 'en');

registerCatalogue('i18n/module-health', { he, en });

/** The module health card's text in the document language (a missing English falls back to the Hebrew), `{vars}` filled. */
export const mht = (key: ModuleHealthKey, vars?: Vars | null): string => fill((docLang(['en']) === 'en' ? en[key] : undefined) ?? he[key], vars);

/** A key built from a server id (`m_<module>`, `w_<worker>`, `p_<phase>`, `c_<domain>`, `s_<state>`): the id itself when it is new. */
export function mhtId(prefix: 'm_' | 'w_' | 'p_' | 'c_' | 's_', id: string): string {
  const key = `${prefix}${id}`;
  return key in he ? mht(key as ModuleHealthKey) : id;
}
