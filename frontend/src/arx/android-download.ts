/**
 * Owner request 2026-10-06: the sign-in page offers "download the Android app" to a person on an ANDROID device: the
 * address an administrator saved (הגדרות › גישה מרחוק), the APK bundled in the image, or (ANDROID-DEFAULT-URL-2610) the
 * built-in default, the signed release on GitHub. Apple devices and computers never see it.
 *
 * The decision is deliberately conservative: only a user agent that says Android counts. iPadOS and "desktop site"
 * modes report Macintosh / X11 and are therefore not Android; a user agent mixing Android with an Apple or Windows
 * token is treated as spoofed and refused. Inside the Android app itself nothing is offered (it is already installed).
 * No request is made at all on a device that is not Android.
 */

export interface AndroidOffer {
  readonly url: string;
  readonly version: string;
  readonly sha256: string;
  /** The file's size in bytes when the add-on itself hosts the APK (bundled in its image) or for the built-in default, else 0. */
  readonly size: number;
  /** True when the link points at the add-on's own public route (the APK ships inside the add-on image). */
  readonly bundled: boolean;
}

/** The only relative address accepted: the add-on's own public download route (resolved against the Arx page). */
export const BUNDLED_PATH = 'api/v1/auth/app-download/file';

/** Pure: does this user agent belong to an Android phone or tablet? */
export function isAndroidUserAgent(ua: string | null | undefined): boolean {
  if (typeof ua !== 'string' || !ua) return false;
  if (!/\bAndroid\b/i.test(ua)) return false;
  // never an Apple device or a desktop operating system, whatever else the string claims
  if (/iPhone|iPad|iPod|Macintosh|Mac OS X|Windows|CrOS|Windows Phone/i.test(ua)) return false;
  return true;
}

const SHA = /^[0-9a-f]{64}$/;
const VERSION = /^[A-Za-z0-9][A-Za-z0-9._+\- ]{0,31}$/;

/** Pure: the server's answer as an offer, or null (anything that is neither a plain https address nor the add-on's own download route offers nothing). */
export function parseOffer(body: unknown): AndroidOffer | null {
  const a = (body as { android?: unknown } | null | undefined)?.android as Record<string, unknown> | null | undefined;
  if (!a || typeof a !== 'object' || typeof a.url !== 'string') return null;
  const bundled = a.bundled === true && a.url === BUNDLED_PATH;
  let u: URL;
  try {
    u = new URL(a.url, bundled ? (typeof document === 'undefined' ? 'https://arx.invalid/' : document.baseURI) : undefined);
  } catch {
    return null;
  }
  if (!u.hostname || u.username || u.password) return null;
  if (!bundled && u.protocol !== 'https:') return null;
  if (bundled && !u.pathname.endsWith('/' + BUNDLED_PATH)) return null;
  const version = typeof a.version === 'string' && VERSION.test(a.version) ? a.version : '';
  const sha256 = typeof a.sha256 === 'string' && SHA.test(a.sha256) ? a.sha256 : '';
  // ANDROID-DEFAULT-URL-2610: the server's built-in default (an https GitHub release asset) also carries its known size
  const builtin = !bundled && a.builtin === true;
  const size = (bundled || builtin) && typeof a.size === 'number' && Number.isInteger(a.size) && a.size > 0 && a.size <= 2 ** 31 ? a.size : 0;
  return { url: u.href, version, sha256, size, bundled };
}

const TEXT = {
  // i18n-keep-start: the Hebrew side of a table whose English is beside it
  he: {
    link: 'הורדת אפליקציית Android', version: 'גרסה', sha: 'SHA-256 לאימות',
    reinstall: 'בטלפון עם אפליקציה בגרסה 2.0 ומטה (חתימה ישנה) יש להסיר אותה לפני ההתקנה. מגרסה 2.1.1 ומעלה מעדכנים רגיל, בלי להסיר.',
  },
  // i18n-keep-end
  en: {
    link: 'Download the Android app', version: 'Version', sha: 'SHA-256 to verify',
    reinstall: 'On a phone with app version 2.0 or older (old signature), uninstall it before installing. From version 2.1.1 on, update normally without uninstalling.',
  },
} as const;

/**
 * ANDROID-STAGE-2610: app 2.1.1 is signed with a NEW key (the 2.0.x key was lost). Android installs an update only over an
 * app with the same signing certificate, so a phone that still has a 2.0.x app must uninstall it first. Every version from
 * this one on carries the new key, so the note stays for them too (a phone may still hold a 2.0.x app).
 * Review M1 (ANDROID-DEFAULT-URL-2610): the note names the affected versions (2.0 and older) and says that 2.1.1 and later
 * update in place, so a later offer (2.1.2, 2.2.0) never tells a 2.1.1 user to uninstall the app that holds the phone key.
 */
export const NEW_SIGNATURE_SINCE: readonly [number, number, number] = [2, 1, 1];

/**
 * ANDROID-OFFER-SWITCH-2610 (owner 09.12): the `app.android_offer` setting as a switch. On unless it is exactly 'false' (the default,
 * and a missing or corrupt value, read as on, as the server does). Pure.
 */
export function offerSwitchOn(value: unknown): boolean {
  return value !== 'false';
}

/** ANDROID-DEFAULT-URL-2610 (review M2): the Settings line when a saved address lost to a newer offer, or null. Pure. */
export function supersededNotice(
  status: { readonly superseded: boolean; readonly saved_version: string; readonly offered_version: string } | null | undefined,
): { readonly unlabelled: boolean; readonly version: string } | null {
  if (!status?.superseded || !status.offered_version) return null;
  return { unlabelled: !status.saved_version, version: status.offered_version };
}

/** `major.minor[.patch]` as numbers, the way the server reads a label (services/app_download.py `version_key`: "2.2" is 2.2.0,
 * "2.1.1-rc1" is 2.1.1); null for an empty or unparsable label (branch review 2620 L5). */
function versionKey(version: string | null | undefined): [number, number, number] | null {
  const m = /^(\d{1,6})\.(\d{1,6})(?:\.(\d{1,6}))?(?!\d)/.exec((version ?? '').trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3] ?? 0)] : null;
}

/** Pure: does this offered version need the "uninstall the old app first" note? An unknown or unparsable version gets none. */
export function needsReinstallNote(version: string | null | undefined): boolean {
  const v = versionKey(version);
  if (!v) return false;
  for (let i = 0; i < 3; i++) {
    if (v[i] !== NEW_SIGNATURE_SINCE[i]) return v[i] > NEW_SIGNATURE_SINCE[i];
  }
  return true;
}

/**
 * REVIEW-2610-LOWS (review 2.61 L5): whether the sign-in page shows the signature note for this offer. A version label that reads as
 * x.y[.z] (as the server reads it) decides by `needsReinstallNote`; an administrator's address saved without one (empty, or a label
 * such as "latest") gets the note too - the note names the affected versions, so it never tells a 2.1.1+ user to uninstall; without
 * it a phone with 2.0.x meets Android's bare "App not installed". A bundled file always has its version (scripts/stage_apk.py), so an
 * unlabelled one stays without a note. Today the unlabelled branch is rarely reached: the server lets a saved address win over the
 * built-in default only with a version label at least as new (app_download.resolve), so it matters if the default is ever removed. Pure.
 */
export function showReinstallNote(offer: Pick<AndroidOffer, 'version' | 'bundled'>): boolean {
  return versionKey(offer.version) ? needsReinstallNote(offer.version) : !offer.bundled;
}

/** Pure: a file size as megabytes with one decimal ("12.3 MB"), '' for an unknown size. */
export function formatSize(bytes: number): string {
  return bytes > 0 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : '';
}

/** Pure: the offer's strings in Hebrew (the default) or English (a browser that asks for English). */
export function offerText(lang: string | null | undefined): { readonly link: string; readonly version: string; readonly sha: string; readonly reinstall: string } {
  return /^en\b/i.test(lang ?? '') ? TEXT.en : TEXT.he;
}

/**
 * The offer for THIS device: null at once (no request) unless the user agent says Android and the page is not inside
 * the Android app; otherwise the public, pre-login `api/v1/auth/app-download` (remote channel). Any failure offers nothing.
 */
export async function loadAndroidOffer(
  ua: string | null | undefined = typeof navigator === 'undefined' ? '' : navigator.userAgent,
  inApp = false,
  fetcher: typeof fetch = (...a) => fetch(...a),
): Promise<AndroidOffer | null> {
  if (inApp || !isAndroidUserAgent(ua)) return null;
  try {
    const res = await fetcher('api/v1/auth/app-download', { credentials: 'same-origin' });
    return res.ok ? parseOffer(await res.json()) : null;
  } catch {
    return null;
  }
}
