/** PROVISION-TEST-CLARITY-2590: the words of the NVR connection test - one sentence per outcome, with the next step.
 *
 * The server answers a failed test with its unchanged `code` and, since 2.59, a finer `reason` (services/connection_probe.REASONS):
 * HTTPS port closed vs. the port answering without TLS vs. an old device TLS stack vs. host away vs. name unknown; credentials refused
 * vs. the vendor's own Digest variant (AuthVersion 1.1, not implemented yet) that the NMC site's NVR asked for on 08.12. The reason
 * names the cure, so the sentence does too. Node-safe (no DOM): tests/unit-provision-test-clarity-2590.spec.ts reads it directly. */
import { tr } from '../i18n/msg/components';

/** The one-line answers by `code` (CR-022 section 11) - what a client without `reason` showed, and the fallback. */
export const TEST_TEXT: Record<string, string> = {
  source_forbidden: tr('שם משתמש או סיסמה שגויים'),
  source_unavailable: tr('לא ניתן להתחבר'),
  timeout: tr('לא ניתן להתחבר'),
  source_error: tr('לא ניתן להתחבר'),
  host_refused: tr('כתובת לא מותרת'),
  port_refused: tr('פורט לא מותר'),
  username_invalid: tr('שם משתמש לא תקין'),
  password_required: tr('יש להזין את הסיסמה מחדש'),
  tls_pin_mismatch: tr('תעודת ה־NVR אינה התעודה שננעצה'),
  tls_pin_required: tr('יש לנעוץ את תעודת ה־NVR לפני השמירה'),
  auth_scheme_unsupported: tr('שיטת האימות של ה־NVR אינה נתמכת'),
  auth_downgrade_refused: tr('ה־NVR ביקש שיטת אימות חלשה מבעבר. בחרו את שיטת האימות במפורש'),
};

/** By `reason`: the cause and the next step. The same sentences as the server's save refusal (routers/nvr_connection.REASON_MESSAGES). */
export const REASON_TEXT: Record<string, string> = {
  name_not_resolved: tr('שם המארח של ה־NVR אינו מוכר ברשת. בדקו את הכתובת או הזינו כתובת IP.'),
  name_lookup_timeout: tr('תרגום שם המארח של ה־NVR לא הסתיים בזמן. נסו שוב או הזינו כתובת IP.'),
  host_unreachable: tr('ה־NVR אינו נגיש ברשת. בדקו שהוא דולק, מחובר לרשת ושהכתובת נכונה.'),
  port_closed: tr('פורט ה־HTTP של ה־NVR סגור. בדקו את מספר הפורט בהגדרות הרשת של ה־NVR.'),
  https_port_closed: tr('פורט ה־HTTPS של ה־NVR סגור. הפעילו HTTPS ב־NVR או עברו ל־HTTP.'),
  tls_handshake_failed: tr('ה־NVR עונה בפורט ה־HTTPS אבל לא ב־HTTPS. הפעילו HTTPS ב־NVR, בדקו את מספר הפורט, או עברו ל־HTTP.'),
  tls_protocol_too_old: tr('ה־HTTPS של ה־NVR משתמש בגרסת TLS ישנה מ־1.2, והמערכת אינה מתחברת בה. עדכנו את קושחת ה־NVR או הפעילו בו TLS 1.2, או עברו ל־HTTP.'),
  tls_legacy_renegotiation: tr('ה־HTTPS של ה־NVR ישן ואינו תומך בחידוש חיבור מאובטח. בחרו נעיצת תעודה והפעילו את תאימות ה־TLS למכשיר ישן, ואז בדקו שוב.'),
  tls_weak_crypto: tr('ה־HTTPS של ה־NVR משתמש בהצפנה חלשה שהמערכת דוחה כברירת מחדל. בחרו נעיצת תעודה והפעילו את תאימות ה־TLS למכשיר ישן, ואז בדקו שוב.'),
  tls_certificate_untrusted: tr('תעודת ה־HTTPS של ה־NVR אינה מאושרת. בחרו נעיצת תעודה ובדקו שוב.'),
  connect_timeout: tr('ה־NVR לא ענה בזמן. בדקו את הכתובת, את הפורט ושה־NVR נגיש מהשרת.'),
  vendor_auth_unsupported: tr('ה־NVR משתמש בשיטת אימות של היצרן שהמערכת עדיין לא תומכת בה, ולכן הכניסה נדחתה. בממשק הווב של ה־NVR שנו את „שרת API > סוג הצפנה” ל־Base64 (אימות Basic), ועדיף להפעיל גם HTTPS, ואז בדקו שוב.'),
  credentials_refused: tr('ה־NVR דחה את שם המשתמש או הסיסמה. בדקו אותם ונסו שוב.'),
  permission_denied: tr('למשתמש הזה אין הרשאה לשרת ה־API של ה־NVR. תנו לו הרשאה או השתמשו במשתמש מנהל.'),
  account_locked: tr('המשתמש ננעל ב־NVR אחרי ניסיונות כניסה כושלים. המתינו לשחרור הנעילה ונסו שוב.'),
};

/** Reasons shown as a prominent, non-dismissible box with numbered steps (not only the one-line answer). */
export const PROMINENT_REASONS = new Set(['vendor_auth_unsupported']);

/** The vendor-auth box: its heading and the installer's steps on the device (the field name as the device's web client shows it). */
export const VENDOR_AUTH_BOX = {
  heading: tr('ה־NVR דורש שיטת אימות של היצרן שהמערכת עדיין לא תומכת בה'),
  steps: [
    tr('היכנסו לממשק הווב של ה־NVR.'),
    tr('שנו את „שרת API > סוג הצפנה” ל־Base64 (אימות Basic).'),
    tr('מומלץ: הפעילו ב־NVR גם HTTPS, ובחרו כאן חיבור HTTPS עם נעיצת תעודה.'),
    tr('חזרו לכאן ולחצו „בדוק חיבור”.'),
  ],
};

/** The short line of the vendor-auth case (the box beside it carries the steps). */
export const VENDOR_AUTH_LINE = tr('הכניסה נדחתה: ה־NVR מבקש אימות של היצרן (AuthVersion 1.1)');

/** The offer of the TLS compatibility level, when a credential-free handshake at that level succeeded (`tls_compat_available`). */
export const TLS_COMPAT_OFFER = tr('חיבור בתאימות TLS למכשיר ישן (TLS 1.2, עם נעיצת התעודה) מצליח.');
export const TLS_COMPAT_BUTTON = tr('הפעל תאימות ונעץ את התעודה');

/** The minimal shape of a test answer these words read (TestResult and the generated RecorderProbe both fit). */
export interface TestAnswer {
  ok: boolean;
  code: string;
  reason?: string;
  tls_error?: string;
  tls_compat_available?: boolean;
  model?: string | null;
  firmware?: string | null;
  channels?: number | null;
  min_version?: string;
}

/** The sentence of a reason, or null when the client does not know it (an older or newer server). */
export function reasonText(reason: string | null | undefined): string | null {
  return reason && Object.prototype.hasOwnProperty.call(REASON_TEXT, reason) ? REASON_TEXT[reason] : null;
}

/** OpenSSL's token of a failed handshake as a short technical suffix (LTR, for the installer's support call), else ''. */
export function tlsDetail(r: Pick<TestAnswer, 'tls_error'>): string {
  return r.tls_error && /^[A-Z0-9_]{1,64}$/.test(r.tls_error) ? `TLS: ${r.tls_error}` : '';
}

/** The one-line answer of a connection test: the reason's sentence when known, else the code's line. */
export function testLineText(r: TestAnswer): string {
  if (r.ok) return [tr('מחובר'), r.model, r.channels != null ? tr('{n} ערוצים', { n: r.channels }) : null].filter(Boolean).join(' · ');
  if (r.code === 'nvr_not_supported') return `${tr('גרסת Frigate {version} אינה נתמכת', { version: r.firmware ?? '' })}${r.min_version ? ` ${tr('(נדרשת {version} ומעלה)', { version: r.min_version })}` : ''}`.replace('  ', ' ');
  if (r.reason === 'vendor_auth_unsupported') return VENDOR_AUTH_LINE;
  return reasonText(r.reason) ?? TEST_TEXT[r.code] ?? tr('לא ניתן להתחבר');
}

/** The HTTPS port field's placeholder: the port an empty field means (the server's default), so empty is visibly 443. */
export const FIELD_PLACEHOLDER: Record<string, string> = { https_port: '443' };
