/**
 * CR-008 SmplWise Arx: sign-in against Home Assistant's own auth endpoints on the same origin, exactly as HA's login
 * page does (src/data/auth.ts): `/auth/providers` → `/auth/login_flow` (PKCE S256 when HA accepts it) →
 * `/auth/login_flow/<id>` (username and password, then the MFA code when HA asks) → `/auth/token`. The password goes
 * to HA only, never to the add-on.
 *
 * Tokens are kept under our own key `arx.auth.v1` (localStorage, or sessionStorage in the `browser_session` mode) and
 * seeded into HA's `hassTokens` (hass-tokens.ts). The access token is exchanged for the Arx session cookie
 * (`POST api/v1/auth/session`) after sign-in and after every refresh (5 minutes before expiry, or on a 401).
 *
 * HA-TOKEN-ROTATION-2631: from HA 2027.1 (home-assistant/core#195110) a refresh answer carries `refresh_token` too, and clients
 * must store it: the same token for now, a new one once HA rotates refresh tokens. The returned token replaces the stored one in
 * the same write as the access token; an answer without one (HA up to 2026.12) keeps the token as before. Refreshes are single-flight
 * in this page and, through a Web Lock, across this browser's tabs; a tab adopts a newer token another tab (or the WisKey frame)
 * stored, so a rotated token is never refreshed twice and never lost. No token is ever logged.
 */
import { clientId, redirectUri } from './channel';
import { clearHassTokens, readHassTokens, rotatedSeed, seedHassTokens } from './hass-tokens';
import { tr } from '../i18n/msg/misc';
import { holdNativeSession, releaseNativeSession, type NativeSignOutReason } from './native-app';
import { hideSigningOut, showSigningOut, signingOut } from './signing-out';
import { createPasskey, getPasskey, type CreationOptionsJSON, type RequestOptionsJSON } from './webauthn';

const TOKENS_KEY = 'arx.auth.v1';

/** Why the Arx sign-in ended (the sign-in page says so once). CR-008 P2: `everywhere` = the user's "sign out everywhere",
 * `revoked` = this sign-in was ended from the sessions list (by the user elsewhere or by an administrator). SIGN-OUT-WAIT-2850:
 * `logout_unconfirmed` = this device let go of its sign-in and the server did not confirm that it ended; `everywhere_unknown` = the same
 * press as `everywhere`, but no answer came, so nobody knows about the other devices. */
type SignOutReason = 'expired' | 'idle' | 'logout' | 'logout_unconfirmed' | 'everywhere' | 'everywhere_unknown' | 'revoked';

/** SX-09: the native shell's closed reason for a page sign-out reason (`logout` / `everywhere` are the user's own, also without an answer). */
export function nativeReasonOf(reason: SignOutReason): NativeSignOutReason {
  switch (reason) {
    case 'logout':
    case 'logout_unconfirmed':
    case 'everywhere':
    case 'everywhere_unknown':
      return 'user';
    case 'expired':
      return 'expired';
    default:
      return 'unknown'; // revoked, idle: no silent re-exchange (the shells' vocabulary is user | expired | unknown)
  }
}
const ACTIVITY_KEY = 'arx.activity.v1';
const REFRESH_BEFORE_MS = 5 * 60_000;

export type SessionMode = 'rolling_90d' | 'browser_session' | 'rolling_90d_idle_lock';

export interface RemoteConfig {
  path: string;
  session: SessionMode;
  idle_lock_minutes: number;
  /** USR2: present (true) only while the server offers the Arx-only sign-in. */
  local_identity?: boolean;
  local_password_min?: number;
  /** USR2 phase 4: passkey-only sign-in is allowed (owner switch on and a public address set). */
  local_passkey_first?: boolean;
  /** MFA-SCREENS-2510 (owner answer 2026-11-24 Q14: not yet): a recovery-code sign-in asks to set up the authenticator again. No
   * server sends it today; absent = off. */
  recovery_reenrol?: boolean;
}

interface ArxTokens {
  hassUrl: string;
  clientId: string;
  access_token: string;
  refresh_token: string;
  expires: number;
  expires_in: number;
  user_id?: string;
}

export class ArxAuthError extends Error {
  /** MFA-HA-PASSKEY-2520: the answer's `details` (the passkey offer of a 401 second_factor_required); {} when it had none. */
  constructor(public code: string, message: string, public status = 0, public details: Record<string, unknown> = {}) {
    super(message);
  }
}

// ---------------------------------------------------------------- remote config

let config: RemoteConfig = { path: '/arx/', session: 'rolling_90d', idle_lock_minutes: 720 };

export async function loadRemoteConfig(): Promise<RemoteConfig> {
  try {
    const res = await fetch('api/v1/auth/remote-config', { credentials: 'same-origin' });
    if (res.ok) config = (await res.json()) as RemoteConfig;
  } catch {
    /* keep the defaults: the sign-in still works */
  }
  return config;
}

export const remoteConfig = () => config;

// ---------------------------------------------------------------- token store

function store(): Storage {
  return config.session === 'browser_session' ? window.sessionStorage : window.localStorage;
}

export function loadTokens(): ArxTokens | null {
  try {
    const raw = store().getItem(TOKENS_KEY);
    const t = raw ? (JSON.parse(raw) as ArxTokens) : null;
    return t && t.clientId === clientId() && t.refresh_token ? t : null;
  } catch {
    return null;
  }
}

/** The whole entry - refresh and access token together - in ONE write, so a reader never sees a half-updated pair. False = this
 * browser refused the write (full or blocked storage): HA-TOKEN-ROTATION-2631 - the sign-in is kept in memory (it goes on while this
 * page is open, and the next refresh or the page being hidden tries the write again), the console says so once (never the token), and
 * the sign-in page says why when the next start finds no usable sign-in (`unsaved`). */
function saveTokens(t: ArxTokens): boolean {
  memory = t;
  watchPeers();
  try {
    store().setItem(TOKENS_KEY, JSON.stringify(t));
  } catch {
    if (!unsaved) {
      console.warn('Arx: this browser could not save the sign-in; it lasts while this page is open');
      try {
        window.sessionStorage.setItem(UNSAVED_KEY, '1');
      } catch {
        /* ignore */
      }
    }
    unsaved = t;
    return false;
  }
  unsaved = null;
  try {
    window.sessionStorage.removeItem(UNSAVED_KEY);
  } catch {
    /* ignore */
  }
  try {
    // the other storage never keeps a stale copy (a mode switch in the settings)
    (store() === window.localStorage ? window.sessionStorage : window.localStorage).removeItem(TOKENS_KEY);
  } catch {
    /* ignore */
  }
  return true;
}

let memory: ArxTokens | null = null;
/** HA-TOKEN-ROTATION-2631: the entry whose write failed (memory holds it); written again before the next refresh and on pagehide. */
let unsaved: ArxTokens | null = null;
/** This tab's note (sessionStorage) that the stored entry may be behind memory; cleared by the next successful write. A refusal that
 * ends the sign-in while it is set names the cause on the sign-in page (`unsaved`) instead of a plain "expired". */
const UNSAVED_KEY = 'arx.unsaved';
const currentTokens = () => memory ?? loadTokens();

function retryUnsaved(): void {
  if (unsaved && memory === unsaved) saveTokens(unsaved);
}

function markSignOut(reason: string): void {
  try {
    window.sessionStorage.setItem('arx.signout', reason);
  } catch {
    /* ignore */
  }
}

/** True once when this tab noted an unsaved sign-in (the note is removed). */
function takeUnsavedNote(): boolean {
  try {
    const was = window.sessionStorage.getItem(UNSAVED_KEY) !== null;
    window.sessionStorage.removeItem(UNSAVED_KEY);
    return was;
  } catch {
    return false;
  }
}

/** HA-TOKEN-ROTATION-2631: the tokens a refresh returned, by the refresh token they replaced (memory only): answering the second
 * factor after such a refresh adopts a rotated token of the SAME sign-in, which must not be treated as a new one (no revoke). */
const rotatedFrom = new WeakMap<ArxTokens, string>();

/** The same sign-in identity in two entries (both name the same user; loadTokens() already checked the client id). */
const sameUser = (a: ArxTokens, b: ArxTokens): boolean => !!a.user_id && a.user_id === b.user_id && a.hassUrl === b.hassUrl;

/** CLIENT-RESILIENCE-2540 (review FC-03): a NEW sign-in replaces the one this browser stored - the old refresh token is revoked at the
 * sign-in service (best effort) instead of staying valid there until its own expiry with no device holding it. The same refresh token
 * (a refresh that met the second factor, then answered) is kept as it is, and so is the token such a refresh replaced (rotation). */
function adoptSignIn(t: ArxTokens): void {
  const prev = currentTokens();
  saveTokens(t);
  if (prev?.refresh_token && prev.refresh_token !== t.refresh_token && prev.refresh_token !== rotatedFrom.get(t)) void revoke(prev.refresh_token);
}

/** HA-TOKEN-ROTATION-2631: the entry another tab stored for this sign-in after `held` - renewed (a later expiry) or rotated (another
 * refresh token of the same user, never older) - or null. Read inside the refresh lock, before a token is spent. */
function storedNewer(held: ArxTokens): ArxTokens | null {
  const s = loadTokens();
  if (!s || s.expires < held.expires) return null;
  if (s.refresh_token === held.refresh_token) return s.expires > held.expires ? s : null;
  return sameUser(s, held) ? s : null;
}

/** A newer refresh token of this sign-in than `t` (adopted from a storage event, or stored by another tab), or null. */
function newerToken(t: ArxTokens): ArxTokens | null {
  if (memory && memory.refresh_token !== t.refresh_token && sameUser(memory, t)) return memory;
  const s = storedNewer(t);
  return s && s.refresh_token !== t.refresh_token ? s : null;
}

const newerWaiters = new Set<() => void>();

/** Up to `ms` for a newer token of this sign-in to arrive (a storage event wakes the wait at once). */
async function waitForNewer(t: ArxTokens, ms: number): Promise<ArxTokens | null> {
  const now = newerToken(t);
  if (now) return now;
  await new Promise<void>((resolve) => {
    const done = () => {
      window.clearTimeout(timer);
      newerWaiters.delete(done);
      resolve();
    };
    const timer = window.setTimeout(done, ms);
    newerWaiters.add(done);
  });
  return newerToken(t);
}

let watching = false;

/** HA-TOKEN-ROTATION-2631: adopt what another window of this origin stored for this sign-in - another tab's refresh (our entry; in
 * `browser_session` mode only a frame of this tab shares it), or the WisKey frame's own refresh of our token when the sign-in service
 * rotated it (HA's entry). Never another user's sign-in; never an older entry. */
function watchPeers(): void {
  if (watching) return;
  watching = true;
  window.addEventListener('storage', (e) => {
    const mine = memory;
    if (!mine || !e.newValue) return;
    let next: ArxTokens | null = null;
    if (e.key === TOKENS_KEY && e.storageArea === store()) {
      const s = loadTokens();
      if (s && s.expires >= mine.expires && (s.refresh_token === mine.refresh_token ? s.expires > mine.expires : sameUser(s, mine))) next = s;
      if (next) memory = next;
    } else {
      const seed = rotatedSeed(e, mine.refresh_token, mine.clientId);
      if (seed) {
        next = { ...mine, access_token: seed.access_token, refresh_token: seed.refresh_token, expires: seed.expires, expires_in: Number(seed.expires_in ?? 1800) };
        saveTokens(next); // the frame's tokens are already in this browser's storage (HA's entry): ours follows them
      }
    }
    if (!next) return;
    if (refreshTimer) schedule();
    for (const wake of [...newerWaiters]) wake();
  });
  window.addEventListener('pagehide', retryUnsaved);
}

function clearTokens(): void {
  memory = null;
  unsaved = null;
  for (const s of [window.localStorage, window.sessionStorage]) {
    try {
      s.removeItem(TOKENS_KEY);
    } catch {
      /* ignore */
    }
  }
}

/** `browser_session`: HA's seed lives in localStorage and would outlive the browser session - a start without our own
 * (session) tokens removes it. */
export function dropOrphanSeed(): void {
  if (config.session === 'browser_session' && !loadTokens()) clearHassTokens(clientId());
}

// ---------------------------------------------------------------- PKCE + HA's endpoints

function b64url(bytes: Uint8Array): string {
  let s = '';
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function pkcePair(): Promise<{ verifier: string; challenge: string }> {
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  return { verifier, challenge: b64url(digest) };
}

async function haJson(path: string, init: RequestInit): Promise<{ status: number; data: Record<string, unknown> | null }> {
  let res: Response;
  try {
    res = await fetch(path, { ...init, credentials: 'same-origin', cache: 'no-store' });
  } catch {
    throw new ArxAuthError('network', tr('אין חיבור לתשתית המערכת. בדוק את החיבור ונסה שוב.'));
  }
  let data: Record<string, unknown> | null = null;
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

/** HA's own error texts (frontend translations ui.panel.page-authorize.form.providers.homeassistant.*), in Hebrew. */
const HA_ERRORS: Record<string, string> = {
  invalid_auth: tr('שם משתמש או סיסמה לא תקינים'),
  invalid_code: tr('קוד אימות לא תקין'),
  too_many_retry: tr('יותר מדי ניסיונות שגויים. התחל את הכניסה מחדש.'),
  login_expired: tr('פג תוקף הכניסה, התחל מחדש.'),
  no_mfa_module: tr('מודול האימות הדו־שלבי אינו זמין.'),
  invalid_flow: tr('תהליך הכניסה פג. התחל מחדש.'),
  unknown_error: tr('שגיאה לא צפויה.'),
};

export function haErrorText(code: string, fallback?: string): string {
  return HA_ERRORS[code] ?? fallback ?? HA_ERRORS.unknown_error;
}

export type FlowStep =
  | { kind: 'form'; flowId: string; step: 'init' | 'mfa' | string; error: string | null; mfaName?: string }
  | { kind: 'done'; code: string };

export interface LoginFlow {
  /** The PKCE verifier, or null when this HA does not accept PKCE (the token request then omits `code_verifier`). */
  verifier: string | null;
  flowId: string;
  handler: [string, string | null];
}

/** Whether this HA accepts PKCE on `/auth/login_flow`: unknown until the first start, then remembered for this page
 * (memory only). PKCE S256 arrived in HA core with home-assistant/core#181957 (merged to dev 2026-09-26, so 2026.10);
 * every release up to 2026.9.x rejects the extra keys with a 400 (see isPkceRejection). */
let pkceSupported: boolean | null = null;

/** HA's answer when its `/auth/login_flow` schema has no PKCE keys (http/data_validator.py: `json_message(f"Message
 * format incorrect: {err}", 400)`): 2026.9 (probatio) says "Message format incorrect: not a valid option at
 * 'code_challenge'", up to 2026.8 (voluptuous) "Message format incorrect: extra keys not allowed @ data['code_challenge']".
 * Any other 400 on the first start is treated the same way (one retry without PKCE; a second 400 is shown as it is). */
function pkceRejection(status: number, data: Record<string, unknown> | null): 'pkce_keys' | 'first_400' | null {
  if (status !== 400) return null;
  const msg = typeof data?.message === 'string' ? data.message : '';
  if (msg.includes('code_challenge') && (msg.includes('not a valid option') || msg.includes('extra keys not allowed'))) return 'pkce_keys';
  return 'first_400';
}

async function postStart(handler: [string, string | null], challenge: string | null) {
  const body: Record<string, unknown> = { client_id: clientId(), handler, redirect_uri: redirectUri() };
  if (challenge) Object.assign(body, { code_challenge: challenge, code_challenge_method: 'S256' });
  return haJson('/auth/login_flow', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
}

function httpError(status: number, data: Record<string, unknown> | null): ArxAuthError {
  const msg = typeof data?.message === 'string' ? data.message : '';
  if (status === 403 || status === 429) return new ArxAuthError('banned', tr('תשתית המערכת חסמה את הכתובת שממנה ניסית להתחבר (יותר מדי ניסיונות כושלים). פנה למנהל המערכת.'), status);
  if (status === 404) return new ArxAuthError('invalid_flow', haErrorText('invalid_flow'), status);
  if (status >= 500) return new ArxAuthError('ha_unavailable', tr('תשתית המערכת אינה זמינה כרגע. נסה שוב בעוד רגע.'), status);
  return new ArxAuthError('ha_error', msg ? tr('שגיאה: {msg}', { msg }) : haErrorText('unknown_error'), status);
}

function stepOf(data: Record<string, unknown>): FlowStep {
  if (data.type === 'create_entry') return { kind: 'done', code: String(data.result ?? '') };
  if (data.type === 'abort') {
    const reason = String(data.reason ?? 'unknown_error');
    throw new ArxAuthError(reason, haErrorText(reason));
  }
  const errors = (data.errors ?? {}) as Record<string, string>;
  const base = errors.base ?? Object.values(errors)[0] ?? null;
  const placeholders = (data.description_placeholders ?? {}) as Record<string, string>;
  return { kind: 'form', flowId: String(data.flow_id ?? ''), step: String(data.step_id ?? 'init'), error: base ? haErrorText(base) : null, mfaName: placeholders.mfa_module_name };
}

/** Start HA's login flow for its user store (`homeassistant` provider), with PKCE when this HA accepts it. */
export async function startFlow(): Promise<{ flow: LoginFlow; step: FlowStep }> {
  const providers = await haJson('/auth/providers', { method: 'GET' });
  if (providers.status !== 200 || !providers.data) throw httpError(providers.status, providers.data);
  const list = (Array.isArray(providers.data) ? providers.data : (providers.data.providers as unknown[])) as { type: string; id: string | null }[];
  const local = (list ?? []).find((p) => p.type === 'homeassistant');
  if (!local) throw new ArxAuthError('no_provider', tr('ספק הכניסה (משתמשים וסיסמאות) אינו פעיל.'));
  const handler: [string, string | null] = [local.type, local.id ?? null];
  let verifier: string | null = null;
  let r: Awaited<ReturnType<typeof haJson>>;
  if (pkceSupported !== false) {
    const pair = await pkcePair();
    r = await postStart(handler, pair.challenge);
    const rejected = pkceSupported === null ? pkceRejection(r.status, r.data) : null;
    if (rejected) {
      // an HA release without PKCE: exactly one retry without it, remembered for this page (never a loop)
      // CR-HA-WORDING-2443 (review 08:F26): the console names the sign-in service, not the platform (no-branding rule)
      console.info(`Arx: the sign-in service refused PKCE on /auth/login_flow (${rejected}); signing in without it`);
      pkceSupported = false;
      r = await postStart(handler, null);
    } else {
      verifier = pair.verifier;
      if (r.status === 200) pkceSupported = true;
    }
  } else {
    r = await postStart(handler, null);
  }
  if (r.status !== 200 || !r.data) throw httpError(r.status, r.data);
  const step = stepOf(r.data);
  if (step.kind !== 'form') throw new ArxAuthError('unknown_error', haErrorText('unknown_error'));
  return { flow: { verifier, flowId: step.flowId, handler }, step };
}

/** Submit one step (`{username, password}` or `{code}`). */
export async function submitStep(flow: LoginFlow, values: Record<string, string>): Promise<FlowStep> {
  const r = await haJson(`/auth/login_flow/${encodeURIComponent(flow.flowId)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_id: clientId(), ...values }),
  });
  if (r.status !== 200 || !r.data) throw httpError(r.status, r.data);
  const step = stepOf(r.data);
  if (step.kind === 'form' && step.flowId) flow.flowId = step.flowId;
  return step;
}

async function tokenRequest(form: Record<string, string>): Promise<Record<string, unknown>> {
  const r = await haJson('/auth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: clientId(), ...form }).toString(),
  });
  if (r.status !== 200 || !r.data) {
    const err = String((r.data as Record<string, unknown> | null)?.error ?? '');
    throw new ArxAuthError(err === 'invalid_grant' ? 'invalid_grant' : 'token_failed', tr('הכניסה פגה. יש להיכנס מחדש.'), r.status);
  }
  return r.data;
}

/** HA-TOKEN-ROTATION-2631: a `refresh_token` in the answer always wins (HA 2027.1 returns one on a refresh too - core#195110, "clients
 * must store it"); `previous` (the refresh token just used) is kept only when the answer has none (HA up to 2026.12). */
function tokensFrom(data: Record<string, unknown>, previous?: string): ArxTokens {
  const expiresIn = Number(data.expires_in ?? 1800);
  const returned = typeof data.refresh_token === 'string' && data.refresh_token ? data.refresh_token : '';
  return {
    hassUrl: `${window.location.protocol}//${window.location.host}`,
    clientId: clientId(),
    access_token: String(data.access_token),
    refresh_token: returned || (previous ?? ''),
    expires: Date.now() + expiresIn * 1000,
    expires_in: expiresIn,
  };
}

// ---------------------------------------------------------------- the Arx session (cookie)

interface ExchangeResult {
  user: { id: string; username: string; display_name: string };
  session_expires_in: number;
}

async function exchange(t: ArxTokens, secondFactor?: string): Promise<ExchangeResult> {
  let res: Response;
  const headers: Record<string, string> = { Authorization: `Bearer ${t.access_token}` };
  if (secondFactor) headers['X-Arx-Second-Factor'] = secondFactor;
  try {
    res = await fetch('api/v1/auth/session', { method: 'POST', headers, credentials: 'same-origin', cache: 'no-store' });
  } catch {
    throw new ArxAuthError('network', tr('אין חיבור לשרת.'));
  }
  const data = (await res.json().catch(() => null)) as { code?: string; user_message?: string; details?: unknown } & Partial<ExchangeResult> | null;
  if (!res.ok) {
    const details = data?.details && typeof data.details === 'object' ? (data.details as Record<string, unknown>) : {};
    throw new ArxAuthError(data?.code ?? `http_${res.status}`, data?.user_message || tr('השרת דחה את הכניסה.'), res.status, details);
  }
  return data as ExchangeResult;
}

/** MFA-HA-PASSKEY-2520: what the server offered for the pending second step - the `details` of its 401 second_factor_required. Absent
 * (the owner's switch `security.passkey_remote_factor` off, or no passkey that counts) = the step of before: the code or a recovery code. */
interface FactorOffer {
  methods: string[];
  passkey: { origin: string; publicKey: RequestOptionsJSON } | null;
  at: number;
}
let pendingOffer: FactorOffer | null = null;

function noteOffer(err: ArxAuthError): void {
  const d = err.details ?? {};
  const pk = d.passkey as { origin?: unknown; publicKey?: unknown } | undefined;
  const methods = Array.isArray(d.methods) ? d.methods.filter((m): m is string => typeof m === 'string') : [];
  pendingOffer = methods.length
    ? { methods, passkey: pk && typeof pk.origin === 'string' && pk.publicKey && typeof pk.publicKey === 'object' ? { origin: pk.origin, publicKey: pk.publicKey as RequestOptionsJSON } : null, at: Date.now() }
    : null;
}

/** The ways the pending second step may be answered (`totp` when the server said nothing - the step of before). */
export function pendingFactorMethods(): string[] {
  return pendingOffer?.methods ?? ['totp'];
}

/** The address a passkey works at, when the server offered one (the configured public address); null otherwise. */
export function pendingPasskeyOrigin(): string | null {
  return pendingOffer?.passkey?.origin ?? null;
}

/** MFA-RESET-CHANNEL-UI-2520: the passkey enrolment a 403 `second_factor_enrollment_required` offered (its `details.passkey_enrol`):
 * the sign-in factor policy requires a factor, the user has none, and the owner's switch `security.passkey_remote_factor` is on - a
 * passkey registered now, in this sign-in, is that enrolment. Absent = the refusal of before (the sign-in ends). */
interface EnrolOffer {
  origin: string;
  publicKey: CreationOptionsJSON;
  at: number;
}
let pendingEnrol: EnrolOffer | null = null;

/** Note the enrolment offer of a refusal; false when it carries none. */
function noteEnrol(err: ArxAuthError): boolean {
  const pe = (err.details ?? {}).passkey_enrol as { origin?: unknown; publicKey?: unknown } | undefined;
  pendingEnrol = pe && typeof pe.origin === 'string' && pe.publicKey && typeof pe.publicKey === 'object'
    ? { origin: pe.origin, publicKey: pe.publicKey as CreationOptionsJSON, at: Date.now() }
    : null;
  return pendingEnrol !== null;
}

/** The pending sign-in waits for a passkey enrolment (not for a code). */
export const hasPendingEnrolment = () => pendingFactor !== null && pendingEnrol !== null;

/** The address a passkey made in the pending enrolment works at (the configured public address); null when none is pending. */
export function pendingEnrolOrigin(): string | null {
  return pendingEnrol?.origin ?? null;
}

/** `pkr1:<rawId>.<clientDataJSON>.<attestationObject>[.<transports>]` - the new passkey in the X-Arx-Second-Factor header. */
function enrolAnswer(credential: Record<string, unknown>): string {
  const r = (credential.response ?? {}) as Record<string, unknown>;
  const parts = [credential.rawId, r.clientDataJSON, r.attestationObject].map((v) => String(v ?? ''));
  const transports = Array.isArray(r.transports) ? r.transports.filter((x): x is string => typeof x === 'string' && /^[a-z-]{1,16}$/.test(x)) : [];
  if (transports.length) parts.push(transports.join(','));
  return 'pkr1:' + parts.join('.');
}

/** `pk1:<rawId>.<clientDataJSON>.<authenticatorData>.<signature>[.<userHandle>]` - the assertion in the X-Arx-Second-Factor header. */
function passkeyAnswer(credential: Record<string, unknown>): string {
  const r = (credential.response ?? {}) as Record<string, unknown>;
  const parts = [credential.rawId, r.clientDataJSON, r.authenticatorData, r.signature].map((v) => String(v ?? ''));
  if (typeof r.userHandle === 'string' && r.userHandle) parts.push(r.userHandle);
  return 'pk1:' + parts.join('.');
}

/** K11: a sign-in that HA accepted and Arx holds back until the user types the code of their authenticator app (the
 * optional second factor). The tokens wait here, in memory; abandoning the step revokes them. */
let pendingFactor: ArxTokens | null = null;
export const hasPendingSecondFactor = () => pendingFactor !== null;

export async function abandonSecondFactor(): Promise<void> {
  const t = pendingFactor;
  pendingFactor = null;
  pendingOffer = null;
  pendingEnrol = null;
  if (t) {
    clearTokens();
    await revoke(t.refresh_token);
  }
}

/** The second step of a sign-in: the 6-digit code. A wrong code keeps the step open; a lockout or any other refusal ends it. */
export async function completeSecondFactor(code: string): Promise<ExchangeResult> {
  return answerPending(code.replace(/\s+/g, ''));
}

async function answerPending(answer?: string): Promise<ExchangeResult> {
  const t = pendingFactor;
  if (!t) throw new ArxAuthError('second_factor_required', tr('ההתחברות פגה. יש להיכנס מחדש.'));
  try {
    const r = await exchange(t, answer);
    pendingFactor = null;
    pendingOffer = null;
    pendingEnrol = null;
    t.user_id = r.user.id;
    adoptSignIn(t);
    seedHassTokens(t);
    markActivity();
    return r;
  } catch (err) {
    if (err instanceof ArxAuthError && err.code === 'second_factor_required' && !answer) {
      noteOffer(err); // asked again for a fresh offer: the step stays
      throw err;
    }
    // MFA-RESET-CHANNEL-UI-2520: asked again for a fresh enrolment offer - the step stays while the server still offers one
    if (err instanceof ArxAuthError && err.code === 'second_factor_enrollment_required' && !answer && pendingEnrol && noteEnrol(err)) throw err;
    if (!(err instanceof ArxAuthError) || !['second_factor_invalid', 'network', 'ha_unavailable'].includes(err.code)) {
      pendingFactor = null;
      pendingOffer = null;
      pendingEnrol = null;
      clearTokens();
      await revoke(t.refresh_token);
    }
    throw err;
  }
}

/** MFA-HA-PASSKEY-2520: the second step answered with a passkey. The server's challenge lives 60 s and is single use, so an offer older
 * than OFFER_FRESH_MS (or one already tried) is renewed first by asking the exchange again without an answer. A cancelled ceremony
 * (PasskeyCancelled) keeps the step; a refused assertion is `second_factor_invalid` like a wrong code. */
const OFFER_FRESH_MS = 40_000;
export async function completeSecondFactorPasskey(): Promise<ExchangeResult> {
  if (!pendingFactor) throw new ArxAuthError('second_factor_required', tr('ההתחברות פגה. יש להיכנס מחדש.'));
  let offer = pendingOffer?.passkey && Date.now() - pendingOffer.at < OFFER_FRESH_MS ? pendingOffer.passkey : null;
  if (!offer) {
    try {
      return await answerPending(); // the server stopped asking (its switch went off): this is the sign-in
    } catch (err) {
      if (!(err instanceof ArxAuthError && err.code === 'second_factor_required')) throw err;
    }
    offer = pendingOffer?.passkey ?? null;
    if (!offer) throw new ArxAuthError('passkey_not_offered', tr('אימות במפתח גישה אינו זמין כרגע. אמת עם הקוד מאפליקציית האימות.'));
  }
  if (pendingOffer) pendingOffer = { ...pendingOffer, at: 0 }; // used once: the next try asks for a fresh challenge
  const credential = await getPasskey(offer.publicKey);
  return answerPending(passkeyAnswer(credential));
}

/** MFA-RESET-CHANNEL-UI-2520: the pending enrolment answered with a new passkey made on this device. The server's challenge lives 60 s
 * and is single use, so an offer older than OFFER_FRESH_MS (or one already tried) is renewed first by asking the exchange again without
 * an answer. A cancelled ceremony (PasskeyCancelled) keeps the step; a refused attestation is `second_factor_invalid` (the step stays);
 * once the sign-in is older than the server's fresh-sign-in window it offers nothing more and the sign-in ends (sign in again). */
export async function completeEnrolmentPasskey(): Promise<ExchangeResult> {
  if (!pendingFactor || !pendingEnrol) throw new ArxAuthError('second_factor_required', tr('ההתחברות פגה. יש להיכנס מחדש.'));
  let offer = Date.now() - pendingEnrol.at < OFFER_FRESH_MS ? pendingEnrol : null;
  if (!offer) {
    try {
      return await answerPending(); // the server stopped asking (the policy no longer requires a factor): this is the sign-in
    } catch (err) {
      if (!(err instanceof ArxAuthError && err.code === 'second_factor_enrollment_required')) throw err;
    }
    offer = pendingEnrol;
    if (!offer) throw new ArxAuthError('passkey_not_offered', tr('ההתחברות פגה. יש להיכנס מחדש.'));
  }
  pendingEnrol = { ...offer, at: 0 }; // used once: the next try asks for a fresh challenge
  const credential = await createPasskey(offer.publicKey);
  return answerPending(enrolAnswer(credential));
}

/** Sign-in finished at HA (an authorization code): tokens, the HA seed, the Arx session. */
export async function completeSignIn(flow: LoginFlow, code: string): Promise<ExchangeResult> {
  const grant: Record<string, string> = { grant_type: 'authorization_code', code };
  if (flow.verifier) grant.code_verifier = flow.verifier; // HA with PKCE refuses a verifier for a flow without a challenge
  const t = tokensFrom(await tokenRequest(grant));
  try {
    const r = await exchange(t);
    t.user_id = r.user.id;
    adoptSignIn(t); // CLIENT-RESILIENCE-2540: the sign-in stored before (if any) is revoked, never orphaned
    seedHassTokens(t); // D6: the WisKey frame opens signed in
    markActivity();
    return r;
  } catch (err) {
    if (err instanceof ArxAuthError && err.code === 'second_factor_required') {
      pendingFactor = t; // K11: HA's part is done; the code of the authenticator app is the second step
      noteOffer(err); // MFA-HA-PASSKEY-2520: or a passkey, when the server offers one
      throw err;
    }
    if (err instanceof ArxAuthError && err.code === 'second_factor_enrollment_required' && noteEnrol(err)) {
      pendingFactor = t; // MFA-RESET-CHANNEL-UI-2520: "enrol first" with a passkey offer - the new passkey is the next step
      pendingOffer = null;
      throw err;
    }
    // refused by Arx (no remote access, inactive, MFA required): do not leave a valid HA sign-in behind
    await revoke(t.refresh_token);
    throw err;
  }
}

// ---------------------------------------------------------------- refresh loop

let refreshTimer = 0;
let refreshing: Promise<RefreshOutcome> | null = null;

/**
 * CLIENT-RESILIENCE-2540 (review FC-03): why a refresh (or a resume) did not renew the session. `ok` = renewed; `retry` = the sign-in
 * service or the server could not be reached, or said "try again" (no connection, a 5xx) - the sign-in is KEPT and a retry is armed;
 * `ended` = the sign-in is over (refused, revoked, no tokens, or the second factor is asked again). Only `ended` shows the sign-in page.
 */
export type RefreshOutcome = 'ok' | 'retry' | 'ended';

/** A failure that means "not reachable right now", never "signed out". */
const unreachable = (err: unknown): boolean => err instanceof ArxAuthError && (err.code === 'network' || (err.status ?? 0) >= 500);

/** Refresh the HA access token (our client id), re-seed HA's entry when it is still ours, re-exchange the cookie. True = renewed. */
export function refreshNow(): Promise<boolean> {
  return refreshOutcome().then((r) => r === 'ok');
}

/** HA-TOKEN-ROTATION-2631: one refresh at a time across this browser's tabs (Web Locks; secure contexts - the remote channel is
 * HTTPS). A lock not granted within LOCK_WAIT_MS (a tab stuck mid-refresh) is not waited for: the refresh goes on without it. */
const REFRESH_LOCK = 'arx.auth.refresh';
const LOCK_WAIT_MS = 20_000;
/** How long a refused refresh waits for the newer token a parallel refresh (another tab, the WisKey frame) is about to store. */
const PEER_WAIT_MS = 1_000;

async function acrossTabs<T>(fn: () => Promise<T>): Promise<T> {
  const locks = 'locks' in navigator ? navigator.locks : undefined;
  if (!locks) return fn();
  const ctl = new AbortController();
  const timer = window.setTimeout(() => ctl.abort(), LOCK_WAIT_MS);
  let ran = false;
  try {
    return await locks.request(REFRESH_LOCK, { signal: ctl.signal }, () => {
      ran = true;
      window.clearTimeout(timer);
      return fn();
    });
  } catch (err) {
    if (ran) throw err;
    return fn();
  } finally {
    window.clearTimeout(timer);
  }
}

/** refreshNow() with the reason (CLIENT-RESILIENCE-2540): the 401 handler and the start-up tell "unreachable" from "ended". */
export function refreshOutcome(): Promise<RefreshOutcome> {
  if (refreshing) return refreshing;
  const asked = currentTokens(); // what this tab held when the refresh was asked for
  refreshing = acrossTabs(() => runRefresh(asked, false));
  // CLIENT-RESILIENCE-2540: cleared once settled - also when it settled at once (no tokens): an inner `finally` ran before this
  // assignment then, and the settled answer stayed shared with every later refresh
  const p = refreshing;
  p.finally(() => {
    if (refreshing === p) refreshing = null;
  }).catch(() => undefined);
  return p;
}

/** One refresh (inside the lock). `asked` = the tokens this tab held when the refresh was asked for; `again` = the one retry after a
 * refusal that a parallel refresh explained. */
async function runRefresh(asked: ArxTokens | null, again: boolean): Promise<RefreshOutcome> {
  retryUnsaved();
  const held = currentTokens();
  if (!held) return 'ended';
  // HA-TOKEN-ROTATION-2631: another tab (or the WisKey frame) may have renewed this sign-in while this one waited for the lock - its
  // entry is the live one (a rotated token is accepted once). Still fresh: it is used as it is, without spending a token at all.
  const t = storedNewer(held) ?? held;
  if (t !== held) memory = t;
  const renewed = !!asked && t.expires > asked.expires && t.expires - Date.now() > REFRESH_BEFORE_MS;
  try {
    const fresh = renewed ? t : tokensFrom(await tokenRequest({ grant_type: 'refresh_token', refresh_token: t.refresh_token }), t.refresh_token);
    fresh.user_id = t.user_id;
    if (fresh.refresh_token !== t.refresh_token) rotatedFrom.set(fresh, t.refresh_token);
    try {
      await exchange(fresh);
    } catch (e) {
      if (e instanceof ArxAuthError && e.code === 'second_factor_required') {
        // K11: the Arx session is gone (expired cookie) and this user has a second factor: keep the HA sign-in, ask for the code.
        // The fresh tokens have not passed the Arx factor: they wait in memory only (security review 2.2.0, I3); the stored
        // entry is the one this browser already had verified and stays as it was.
        pendingFactor = fresh;
        noteOffer(e);
        if (!signingOut()) onSignedOut?.('expired');
        return 'ended';
      }
      // HA-TOKEN-ROTATION-2631: the server could not be reached after the sign-in service rotated the token - the new token is the
      // live one now. It is held in memory (never stored before the server confirmed it) and the retry refreshes with it.
      if (unreachable(e) && fresh.refresh_token !== t.refresh_token) memory = fresh;
      throw e;
    }
    saveTokens(fresh);
    seedHassTokens(fresh, true, t.refresh_token);
    schedule();
    return 'ok';
  } catch (err) {
    // no connection, or the server says "try again" (5xx - e.g. 503 remote_unavailable / ha_unavailable): keep the
    // sign-in and retry; only an explicit refusal ends it (CR-008 P2 review follow-up)
    if (unreachable(err)) {
      window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => void refreshNow(), 30_000);
      return 'retry';
    }
    // HA-TOKEN-ROTATION-2631: refused - but a parallel refresh of the same sign-in (a tab without the lock, the WisKey frame) may
    // have spent this token a moment earlier and be storing its successor: take that one and try once more instead of ending
    if (!again && err instanceof ArxAuthError && err.code === 'invalid_grant' && (await waitForNewer(t, PEER_WAIT_MS))) return runRefresh(t, true);
    if (err instanceof ArxAuthError && err.status === 403) await revoke(t.refresh_token); // the policy refused this user
    const unsavedBefore = takeUnsavedNote(); // HA-TOKEN-ROTATION-2631: this tab could not store its last refresh - say so, not "expired"
    if (err instanceof ArxAuthError && err.code === 'remote_session_revoked') {
      // CR-008 P2: this sign-in was ended from the sessions list - end it at HA too (the seed of this browser included)
      await revoke(t.refresh_token);
      markSignOut('revoked');
    } else if (unsavedBefore) {
      markSignOut('unsaved');
    }
    clearTokens();
    clearHassTokens(clientId(), t.refresh_token);
    return 'ended';
  }
}

function schedule(): void {
  const t = currentTokens();
  window.clearTimeout(refreshTimer);
  if (!t) return;
  const wait = Math.max(10_000, t.expires - Date.now() - REFRESH_BEFORE_MS);
  refreshTimer = window.setTimeout(() => {
    void refreshNow().then((ok) => {
      if (!ok && !currentTokens() && !signingOut()) onSignedOut?.('expired');
    });
  }, wait);
}

let onSignedOut: ((reason: SignOutReason) => void) | null = null;

/** Resume a stored sign-in: refresh when the access token is near its end, then (re-)exchange the cookie. `ended` = show the sign-in
 * page; an ArxAuthError = show it with that message (the policy refused this user). CLIENT-RESILIENCE-2540 (review FC-03): `retry` =
 * the sign-in service or the server could not be reached (an installed app opened without a connection, a restart) - the stored
 * sign-in is kept and the start-up shows "no connection, trying again" instead of the sign-in form. */
export async function resume(): Promise<RefreshOutcome> {
  const t = loadTokens();
  if (!t) return 'ended';
  memory = t;
  watchPeers();
  if (idleExpired()) {
    await logout('idle');
    return 'ended';
  }
  if (t.expires - Date.now() < REFRESH_BEFORE_MS) return refreshOutcome();
  try {
    await exchange(t);
    seedHassTokens(t, true);
    schedule();
    return 'ok';
  } catch (err) {
    if (err instanceof ArxAuthError && err.status === 403) {
      await logout('logout', 'unknown'); // no remote access (any more): the stored sign-in is revoked (not the user's intent: SX-09)
      throw err;
    }
    if (err instanceof ArxAuthError && err.code === 'second_factor_required') {
      pendingFactor = t;
      noteOffer(err);
      throw err;
    }
    if (err instanceof ArxAuthError && err.status === 401) return refreshOutcome();
    if (unreachable(err)) return 'retry'; // the exchange did not reach the server, or it said "try again": the sign-in stays
    throw err;
  }
}

/** Once the app runs: the refresh loop, the idle lock, and what to do when the sign-in ends. */
export function startBackground(signedOut: (reason: SignOutReason) => void): void {
  onSignedOut = signedOut;
  if (config.session === 'browser_session') {
    // security review M1: HA reads its seed only from localStorage, which outlives the browser session - so in this
    // mode the seed exists only while an Arx page is open (resume() writes it again on the next load of this tab)
    window.addEventListener('pagehide', () => clearHassTokens(clientId(), currentTokens()?.refresh_token));
    window.addEventListener('pageshow', (e) => {
      const t = currentTokens();
      if (e.persisted && t) seedHassTokens(t, true); // back from the back/forward cache: this page is open again
    });
  }
  schedule();
  startIdleWatch();
}

// ---------------------------------------------------------------- idle lock (rolling_90d_idle_lock)

let lastMark = 0;

function markActivity(): void {
  const now = Date.now();
  if (now - lastMark < 30_000) return;
  lastMark = now;
  try {
    window.localStorage.setItem(ACTIVITY_KEY, String(now));
  } catch {
    /* ignore */
  }
}

function idleExpired(): boolean {
  if (config.session !== 'rolling_90d_idle_lock') return false;
  const last = Number(window.localStorage.getItem(ACTIVITY_KEY) ?? '0');
  return last > 0 && Date.now() - last > Math.max(5, config.idle_lock_minutes) * 60_000;
}

let idleTimer = 0;

function startIdleWatch(): void {
  if (config.session !== 'rolling_90d_idle_lock' || idleTimer) return;
  for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart']) window.addEventListener(ev, markActivity, { passive: true, capture: true });
  markActivity();
  idleTimer = window.setInterval(() => {
    if (idleExpired()) void logout('idle');
  }, 60_000);
}

// ---------------------------------------------------------------- sign-out

/**
 * SIGN-OUT-WAIT-2850: how long a sign-out waits for its answers, from the press. The server gives the deletions of a "sign out everywhere"
 * 8 s together (services/ha_user_auth.py HA_DELETE_TIMEOUT_S) and then answers whatever came of them, so a server that works answers within
 * it; after that no answer is expected and the user goes on to the sign-in page. SIGN_OUT_STEP_MS: the least that one request of this
 * device's own sign-out gets, also when the time is up.
 */
export const SIGN_OUT_WAIT_MS = 10_000;
const SIGN_OUT_STEP_MS = 3_000;
let signOutUntil = 0;

/** A sign-out was pressed: the page says "signing out…" from now on, until it is replaced or `cancelSignOut` (the server refused). */
export function beginSignOut(): void {
  if (signingOut()) return;
  signOutUntil = Date.now() + SIGN_OUT_WAIT_MS;
  showSigningOut();
}

export const cancelSignOut = hideSigningOut;

/** A request of the sign-out: its answer, or null when none came within `ms`. It is given up then - an answer that came later could take
 * the cookie of a new sign-in with it. */
async function askWithin(ms: number, path: string, init: RequestInit): Promise<Response | null> {
  const ctl = new AbortController();
  const timer = window.setTimeout(() => ctl.abort(), ms);
  try {
    return await fetch(path, { ...init, credentials: 'same-origin', signal: ctl.signal });
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

/** HA unreachable (null): the token still dies with its 90 days, and the user can delete it in the HA profile. */
async function revoke(refreshToken: string): Promise<void> {
  await askWithin(SIGN_OUT_STEP_MS, '/auth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ action: 'revoke', token: refreshToken }).toString(),
  });
}

/** Set while the server has not confirmed that this browser's session ended. The session cookie is out of the page's reach, so the next
 * start asks again and shows the sign-in page either way (boot.ts); a new sign-in clears it. */
const UNCONFIRMED_KEY = 'arx.signout.unconfirmed';

export function signOutUnconfirmed(): boolean {
  try {
    return window.localStorage.getItem(UNCONFIRMED_KEY) !== null;
  } catch {
    return false;
  }
}

export function noteUnconfirmed(on: boolean): void {
  try {
    if (on) window.localStorage.setItem(UNCONFIRMED_KEY, '1');
    else window.localStorage.removeItem(UNCONFIRMED_KEY);
  } catch {
    /* ignore */
  }
}

/** End this browser's session at the server. True = the server confirmed it (or said there was none). */
export async function endSession(ms = SIGN_OUT_STEP_MS): Promise<boolean> {
  const res = await askWithin(ms, 'api/v1/auth/session', { method: 'DELETE' });
  const ended = !!res && (res.ok || res.status === 401);
  noteUnconfirmed(!ended);
  return ended;
}

/** The sessions list ended this very sign-in (`remote-signed-out` of sw-remote-sessions): sign this page out too, with what is known. */
export function logoutAfterRevoke(ended: { everywhere?: boolean; unanswered?: boolean } | undefined): Promise<void> {
  return logout(!ended?.everywhere ? 'logout' : ended.unanswered ? 'everywhere_unknown' : 'everywhere');
}

/** Revoke the refresh token at HA, end the Arx session, clear both storages (ours and HA's seed when it is ours). */
export async function logout(reason: SignOutReason = 'logout', native: NativeSignOutReason = nativeReasonOf(reason)): Promise<void> {
  beginSignOut();
  // MOBILE214 + SX-09: the native app is told once the outcome is known - `user` only after the server ended the session (2xx or
  // 401); until then no other hint (a background 401) may reach it first
  holdNativeSession();
  let ended = false;
  const held = currentTokens();
  // HA-TOKEN-ROTATION-2631: another tab may hold this sign-in's newer (rotated) token - that one is the live one to revoke
  const t = held ? (storedNewer(held) ?? held) : null;
  window.clearTimeout(refreshTimer);
  window.clearInterval(idleTimer);
  idleTimer = 0;
  try {
    // FE-SAFETY-FIX-2520 (review FC-02): this browser stops receiving the user's notifications - before the session ends (the row is
    // deleted as this user); best effort, bounded, loaded on demand (the sign-in page never needs the push module)
    await import('../pwa/push-signout').then((m) => m.dropOnSignOut()).catch(() => false);
    if (t) await revoke(t.refresh_token);
    if (held && t && held.refresh_token !== t.refresh_token) await revoke(held.refresh_token);
    ended = await endSession(Math.max(SIGN_OUT_STEP_MS, signOutUntil - Date.now()));
  } finally {
    releaseNativeSession(native === 'user' && !ended ? 'unknown' : native);
  }
  clearTokens();
  clearHassTokens(clientId(), t?.refresh_token);
  try {
    window.localStorage.removeItem(ACTIVITY_KEY);
    window.sessionStorage.setItem('arx.signout', reason === 'logout' && !ended ? 'logout_unconfirmed' : reason);
  } catch {
    /* ignore */
  }
  if (onSignedOut) onSignedOut(reason); // the page is loaded again: "signing out…" stays until then
  else hideSigningOut();
}

/** The reason of the last sign-out (shown once on the sign-in page). */
export function takeSignOutReason(): string | null {
  try {
    const r = window.sessionStorage.getItem('arx.signout');
    window.sessionStorage.removeItem('arx.signout');
    return r;
  } catch {
    return null;
  }
}

export { readHassTokens };
