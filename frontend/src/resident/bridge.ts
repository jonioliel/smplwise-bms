/**
 * TENANTS-PAGE-2690: the contract of the residents' Android app with this page (row ANDROID builds the app side; CR-TENANTS-2690 10.2 / 10.4,
 * security design T7 / section 9). Inside the app the device secret never reaches the page: the app does the code exchange and the
 * session exchange itself (hardware-held key) and gives the page one frozen object, `window.ArxResidentApp`, offered to the gate's
 * origin only. Every method is synchronous and answers JSON text (what a WebView JavaScript interface can do):
 *   version()             -> the app's version name, e.g. "1.0.3"
 *   verify(attempt, code) -> {"status": 200, "device_id", "state", "kind"} | {"status": 4xx, "code", ...}   (the app calls pair/verify)
 *   session()             -> {"status": 200, "session", "expires_in"} | {"status": 4xx, "code"}            (the app calls /api/session)
 *   forget()              -> the app drops what it holds (after sign-out or when the device was ended)
 *   update?()             -> "" or {"version": "1.1.0", "required": false}                                  (rows LINK / ANDROID)
 *   installUpdate?()      -> the app downloads, checks and hands the package to the system installer
 * In a plain browser there is no such object: the gate keeps the device in its HttpOnly cookie and the page asks for a session itself.
 */
export interface AppBridge {
  version(): string;
  verify(attempt: string, code: string): string;
  session(): string;
  forget(): void;
  update?(): string;
  installUpdate?(): void;
}

export interface UpdateOffer {
  version: string;
  required: boolean;
}

const NEEDED = ['version', 'verify', 'session', 'forget'] as const;

/** The app's object when it is complete; `null` in a browser (or for anything that only looks like it). */
export function appBridge(w: unknown): AppBridge | null {
  const b = (w as { ArxResidentApp?: unknown } | null | undefined)?.ArxResidentApp as Record<string, unknown> | undefined;
  if (!b || typeof b !== 'object') return null;
  return NEEDED.every((k) => typeof b[k] === 'function') ? (b as unknown as AppBridge) : null;
}

/** The app's answer as status + body (a broken answer reads as "no connection", never as success). */
export function bridgeAnswer(raw: string): { status: number; body: Record<string, unknown> } {
  try {
    const obj = JSON.parse(raw) as unknown;
    if (obj && typeof obj === 'object' && !Array.isArray(obj) && typeof (obj as { status?: unknown }).status === 'number') {
      const { status, ...body } = obj as Record<string, unknown> & { status: number };
      return { status, body };
    }
  } catch {
    // not the app's JSON: answered below
  }
  return { status: 0, body: { code: 'offline' } };
}

/** The shape of an app version the page shows (the update offer's and `version()`'s alike). */
const VERSION_RE = /^[0-9A-Za-z.+-]{1,32}$/;

/** The app's version for settings, only when it has the shape of a version (security review L4: shown as text, still bounded). */
export function appVersionOf(bridge: AppBridge | null): string | null {
  try {
    const v: unknown = bridge ? bridge.version() : null;
    return typeof v === 'string' && VERSION_RE.test(v) ? v : null;
  } catch {
    return null;
  }
}

export function updateOfferOf(bridge: AppBridge | null): UpdateOffer | null {
  if (!bridge || typeof bridge.update !== 'function') return null;
  try {
    const raw = bridge.update();
    if (!raw) return null;
    const obj = JSON.parse(raw) as { version?: unknown; required?: unknown };
    if (typeof obj.version !== 'string' || !VERSION_RE.test(obj.version)) return null;
    return { version: obj.version, required: obj.required === true };
  } catch {
    return null;
  }
}
