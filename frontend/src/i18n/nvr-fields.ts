/**
 * PROVISION-CATALOG-I18N-2600: the words of the recorder (NVR) connection catalogue - the field labels and the choices of the NVR
 * connection form, as the server's vendor catalogue (`GET /nvr/vendors`, services/recorders/registry.py, provision_isr.py, frigate.py)
 * names them. The server sends its labels in Hebrew; the form shows them in the interface language by the field's key (and, for a
 * choice, the field's key and the choice's value). Hebrew first; English from the en pack. The Hebrew here is the server's text, word
 * for word (tests/unit-provision-catalog-i18n-2600.spec.ts holds both), so a Hebrew screen is unchanged.
 *
 * Keys: `field.<key>` (every vendor), `field.<vendor>.<key>` (one vendor's own wording, read first), `opt.<key>.<value>` (a choice;
 * the empty value - the automatic default - is `_`), `vendor.<id>` (a vendor name that is a word, not a brand). A field or a choice
 * the catalogue does not know (a newer server) keeps the server's own label. Choices that are technical names only (HTTP, Basic,
 * Digest, /chID=…) carry no Hebrew and are shown as the server sends them.
 */
import { docLang, fill, registerCatalogue } from './core';
import { packTable } from './lang-packs';

const he = {
  // the network fields every recorder vendor shares (registry._NETWORK_FIELDS)
  'field.host': 'כתובת',
  'field.http_port': 'פורט HTTP',
  'field.rtsp_port': 'פורט RTSP',
  'field.username': 'שם משתמש',
  'field.password': 'סיסמה',
  // Provision-ISR (provision_isr.register) and the shared HTTPS fields
  'field.scheme': 'חיבור',
  'field.https_port': 'פורט HTTPS',
  'field.tls_mode': 'תעודת HTTPS',
  'field.tls_pin': 'טביעת אצבע של התעודה (SHA-256)',
  'field.tls_legacy': 'תאימות TLS למכשיר ישן (רק עם נעיצת תעודה)',
  'field.auth': 'שיטת אימות',
  'field.event_mode': 'אירועים',
  'field.time_basis': 'זמני ההקלטות',
  'field.poll_interval_s': 'מרווח דגימה (שניות)',
  'field.push_port': 'פורט קבלת דחיפות',
  'field.push_advertise_host': 'כתובת התוסף כפי שה־NVR רואה אותה',
  'field.push_advertise_port': 'פורט התוסף כפי שה־NVR רואה אותו',
  'field.push_auth': 'אימות דחיפות',
  'field.rtsp_style': 'כתובת RTSP',
  'field.go2rtc_source': 'חיבור go2rtc לווידאו',
  'field.backchannel': 'דיבור דו-כיווני דרך המקליט',
  'field.color_fix': 'תיקון צבעים בזרם',
  'field.suppress_insecure_warning': 'להסתיר את אזהרת החיבור הלא מוצפן',
  'field.suppress_tls_warning': 'להסתיר את אזהרת התעודה',
  // Frigate (frigate.register): its own wording of shared fields, and its live-video fields
  'field.frigate.http_port': 'פורט HTTPS (מאומת)',
  'field.frigate.username': 'שם משתמש (חשבון צופה)',
  'field.frigate.poll_interval_s': 'מרווח דגימת אירועים (שניות)',
  'field.restream': 'וידאו חי מהמקליט',
  'field.restream_port': 'פורט הווידאו החי (RTSP, ברירת מחדל 8554)',
  'field.restream_auth': 'התחברות לווידאו החי',
  // the choices of the select fields
  'opt.scheme.https': 'HTTPS (מוצפן)',
  'opt.tls_mode.pin': 'נעיצת תעודת המכשיר',
  'opt.tls_mode.verify': 'אימות רגיל',
  'opt.tls_mode.trust': 'לסמוך על כל תעודה',
  'opt.auth._': 'אוטומטי',
  'opt.event_mode.poll': 'דגימה כל 2 שניות',
  'opt.event_mode.push': 'דחיפה מהמכשיר',
  'opt.time_basis.device': 'לפי שעון המכשיר',
  'opt.time_basis.iana': 'תמיד שעון ישראל',
  'opt.push_auth.token': 'מפתח בנתיב',
  'opt.push_auth.address': 'לפי כתובת המכשיר',
  'opt.push_auth.token_and_address': 'מפתח וכתובת',
  'opt.rtsp_style._': 'לפי המכשיר',
  'opt.go2rtc_source.ffmpeg': 'דרך ffmpeg (מומלץ למכשיר הזה)',
  'opt.go2rtc_source.rtsp': 'RTSP ישיר',
  'opt.color_fix.auto': 'אוטומטי (מומלץ)',
  'opt.color_fix.on': 'מופעל',
  'opt.color_fix.off': 'כבוי',
  'opt.restream.auto': 'כשהמקליט מפרסם אותו',
  'opt.restream.off': 'כבוי - תמונות מתעדכנות בלבד',
  'opt.restream_auth.none': 'ללא',
  'opt.restream_auth.account': 'עם שם המשתמש והסיסמה של החיבור',
  // the vendor names that are words (the brands - Hikvision, Provision-ISR, Frigate - stay as they are)
  'vendor.none': 'ללא NVR',
};

type Key = keyof typeof he;
type NfLang = 'he' | 'en';

const en: Record<Key, string> = packTable<typeof import('./lang/en/i18n/nvr-fields').en>('en', 'i18n/nvr-fields', 'en');

const TABLES: Record<NfLang, Record<Key, string>> = { he, en };

function nfLang(): NfLang {
  return docLang(['en']);
}

const has = (k: string): k is Key => Object.prototype.hasOwnProperty.call(he, k);

/** A catalogue key's text in the interface language (Hebrew when the language lacks it). */
function nft(key: Key, vars?: Record<string, string | number>, lang: NfLang = nfLang()): string {
  return fill(TABLES[lang][key] ?? he[key] ?? key, vars);
}

/** The catalogue key of a field's label: the vendor's own wording first, then the shared one; null when the catalogue lacks it. */
export function fieldKey(vendor: string, key: string): Key | null {
  const own = `field.${vendor}.${key}`;
  if (has(own)) return own;
  const shared = `field.${key}`;
  return has(shared) ? shared : null;
}

/** The catalogue key of a choice of a select field (the empty value is `_`), or null. */
export function optionKey(field: string, value: string): Key | null {
  const k = `opt.${field}.${value === '' ? '_' : value}`;
  return has(k) ? k : null;
}

/** A field's label in the interface language; a field the catalogue does not know keeps the server's label. */
export function fieldLabel(vendor: string, f: { key: string; label: string }, lang: NfLang = nfLang()): string {
  const k = fieldKey(vendor, f.key);
  return k ? nft(k, undefined, lang) : f.label;
}

/** A choice's label in the interface language; a technical name (no catalogue key) keeps the server's label. */
export function optionLabel(field: string, value: string, label: string, lang: NfLang = nfLang()): string {
  const k = optionKey(field, value);
  return k ? nft(k, undefined, lang) : label;
}

/** A vendor's name in the interface language: the word ones from the catalogue, the brands as the server sends them. */
export function vendorLabel(id: string, label: string, lang: NfLang = nfLang()): string {
  const k = `vendor.${id}`;
  return has(k) ? nft(k, undefined, lang) : label;
}

export const NF_KEYS = Object.keys(he) as Key[];
export const NF_TABLES = TABLES;

registerCatalogue('i18n/nvr-fields', { he, en });
