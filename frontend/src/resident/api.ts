/**
 * TENANTS-PAGE-2690: the page's only door to the network - the residents' gate routes under `/<prefix>/api/` and nothing else
 * (docs/changes/CR-TENANTS-2690.md 8.2, services/tenants/gate_app.py). No operator route is reachable from here: every address is built
 * from the gate base and a checked relative path, there is no query string (the gate answers any query with its uniform 404), and a
 * redirect is an error.
 *  - the building link goes in `x-gate-building` (first screen, code request);
 *  - a session goes in `x-gate-session` (never a cookie, never the address); a 401 `session_required` renews it once;
 *  - in a browser the device lives in the gate's HttpOnly cookie, so a session is asked for with an empty body; inside the residents'
 *    app (bridge.ts) the app answers the code and the session itself and the page never sees what the app holds;
 *  - every write carries a `client_request_id` (the gate stores the answer and replays it for the same id); a section that may send
 *    again passes its own id and reuses it, so a write whose answer was lost is stored once;
 *  - one session exchange at a time: the gate rotates the device credential on every exchange, so parallel callers share one;
 *  - TENANTS-ANSWERS-A-2690 (owner Q57): no request waits for ever - the page waits the gate's own wait for a body (from the building's
 *    face and from `me`) plus `ANSWER_GRACE_MS`, then stops and answers `timeout` (worded "the network is slow, try again");
 *  - RESIDENT-SAME-PERSON-2780: a request goes only with a session of the device it was made for (`authed`). A session renewed on the
 *    way names its device; another device: the request is not sent and the answer is `PERSON_CHANGED`.
 * Answers are `{"code": ...}`; the page words them (text.ts).
 */
import type { ResidentBill, ResidentBillRow, ResidentBills, ResidentMe, ResidentUnbilled, ResidentUsageKind } from '../api/generated/wire-tenants-resident';
import { apiBase } from './base';
import { bridgeAnswer, type AppBridge } from './bridge';
import type { UnitName } from './text';

export interface Failure {
  status: number;
  code: string;
  retryAfter: number;
  attemptsLeft: number | null;
  limit: number | null;
  offline: boolean;
  /** The fields a 422 names (TENANTS-COMMITTEE-MODE-2740: committee mode goes back to the text when the token is refused). */
  fields?: string[];
}
export type Result<T> = { ok: true; value: T } | { ok: false; failure: Failure };

/** TENANTS-ANSWERS-A-2690 (owner Q57): how long the gate waits for a request's body (milliseconds). */
interface Timeouts { request_ms: number; slow_ms: number; upload_ms: number }
/** TENANTS-ANSWERS-A-2690 (owner Q35): the first screen's logos - ours on or off, the developer's file under the gate's `logo/`. */
export interface Logos { ours: boolean; developer: string | null }
/** The first screen's public face. The fields of TENANTS-ANSWERS-A-2690 are optional: an older gate, or a face saved before it. */
export interface BuildingFace {
  building: string; organization: string; kind: string; lang: string;
  page_name?: string; show_site_name?: boolean; logos?: Logos; timeouts?: Timeouts; privacy_notice_url?: string;
}
interface PairStart { attempt: string; expires_in: number; resend_in: number }
interface PairVerify { device_id: string; state: string; kind: string }
interface SessionAnswer { session: string; expires_in: number; device_id?: string }
/** The gate's answer to `me`, as generated from its model (RELEASE-2690-TRAIN: a type import only - erased at build, so the page's bundle
 * still holds src/resident files alone; tsc compares the page with the gate). `consent_editable` (whether the resident may change the
 * consent in the app) stays optional here: an older gate does not send it - see flow.consentMode. */
export type Me = Omit<ResidentMe, 'consent_editable' | 'timeouts' | 'privacy_behalf'> & Partial<Pick<ResidentMe, 'consent_editable' | 'timeouts' | 'privacy_behalf'>>;
export interface Device { id: string; kind: string; label: string; state: string; paired_at: string; last_seen_at: string | null; this: boolean }
/** RESIDENT-BILLS-UI-2800: the gate's answers about bills (`bills`, `bills/{kind}/{id}`, `bills/usage`). Two keys the gate does not send yet are
 * drawn only when they come: `place`, the unit a bill or a consumption is of, and a bill's `how_to_pay`, what the management wrote about paying
 * (sent with a bill to pay only; a field nobody filled is empty). */
export interface BillPlace { id: string; name: UnitName; kind: 'apartment' | 'shop' | 'office' | 'storage' | 'parking' | null }
interface Place { place?: BillPlace | null }
export type BillRow = ResidentBillRow & Place;
export type Bills = Omit<ResidentBills, 'items' | 'unbilled'> & { items: BillRow[]; unbilled: (ResidentUnbilled & Place)[] };
export interface HowToPay { text: string; payee: string; bank: string; branch: string; account: string; link: string; phone: string }
export type Bill = Omit<ResidentBill, 'bill'> & { bill: BillRow; how_to_pay?: HowToPay | null };
export type UsageKind = ResidentUsageKind & Place;
export interface Usage { items: UsageKind[] }
/** TENANTS-COMMITTEE-BUILDING-PICKER-2750: one building where this phone has a committee place (`me.committee.buildings`). */
export type CommitteeBuilding = NonNullable<NonNullable<Me['committee']>['buildings']>[number];

/** A section's own path under the gate api: lower-case segments, no dots, no query, no leading slash. */
const SECTION_PATH = /^[a-z0-9][a-z0-9_-]*(\/[A-Za-z0-9_-]+)*$/;
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
/** The gate's shape of a client request id (services/tenants/gate_app). */
const REQUEST_ID_RE = /^[A-Za-z0-9-]{8,64}$/;

/** TENANTS-COMMITTEE-BUILDING-PICKER-2750: the building a committee request names (`X-Gate-Committee`, the building the member picked;
 * the gate checks the membership there on every request) - only on a committee route, only an id of the gate's shape. */
function committeeOf(path: string, building: string | undefined): string | undefined {
  if (building === undefined) return undefined;
  if (!path.startsWith('c/') || !ID_RE.test(building)) throw new Error('not a committee building');
  return building;
}

export function failureOf(status: number, body: unknown): Failure {
  const b = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  return {
    status,
    code: typeof b.code === 'string' ? b.code : status >= 500 ? 'server_error' : 'error',
    retryAfter: num(b.retry_after_s) ?? 0,
    attemptsLeft: num(b.attempts_left),
    limit: num(b.limit),
    offline: false,
    ...(Array.isArray(b.fields) ? { fields: b.fields.filter((x): x is string => typeof x === 'string') } : {}),
  };
}

const OFFLINE: Failure = { status: 0, code: 'offline', retryAfter: 0, attemptsLeft: null, limit: null, offline: true };
/** No answer within the wait (TENANTS-ANSWERS-A-2690 Q57): not "offline" - the connection may be there, only slow. */
const TIMED_OUT: Failure = { status: 0, code: 'timeout', retryAfter: 0, attemptsLeft: null, limit: null, offline: false };

/** The gate's defaults (services/tenants/settings_doc.py `gate.request_ms`, `gate.slow_request_ms`, `gate.upload_s`). */
export const DEFAULT_TIMEOUTS: Timeouts = { request_ms: 3000, slow_ms: 1500, upload_ms: 30000 };
/** The page waits this much longer than the gate waits for a body: the answer itself still has to be made and come back. */
export const ANSWER_GRACE_MS = 10_000;
const WAIT_RANGES: Record<keyof Timeouts, readonly [number, number]> = {
  request_ms: [1000, 10_000], slow_ms: [1000, 5000], upload_ms: [10_000, 120_000],
};

/** The gate's timeouts as sent, or null when any is missing or outside the settings' ranges (the page then keeps what it had). */
export function timeoutsOf(v: unknown): Timeouts | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const out = {} as Timeouts;
  for (const k of Object.keys(WAIT_RANGES) as (keyof Timeouts)[]) {
    const n = o[k];
    const [lo, hi] = WAIT_RANGES[k];
    if (typeof n !== 'number' || !Number.isInteger(n) || n < lo || n > hi) return null;
    out[k] = n;
  }
  return out;
}
const fail = <T>(failure: Failure): Result<T> => ({ ok: false, failure });
/** RESIDENT-SAME-PERSON-2780: this browser's session is of another device than the one the request was made for; it was not sent. */
export const PERSON_CHANGED = 'person_changed';

/** The longest wait a 429 may ask for that the client waits out and sends once more: two requests of one device at once, the gate
 * refuses the later one before reading it and asks for a second. A longer wait, or a second 429, is the answer the page words. */
const SHORT_RETRY_S = 2;

/** The seconds a 429 asks to wait: its Retry-After header (whole seconds), else the body's `retry_after_s`; null when it names none. */
function retryAfterOf(res: Response, body: unknown): number | null {
  const header = res.headers.get('retry-after')?.trim() ?? '';
  if (/^[0-9]{1,6}$/.test(header)) return Number(header);
  const s = body && typeof body === 'object' ? (body as Record<string, unknown>).retry_after_s : undefined;
  return typeof s === 'number' && Number.isFinite(s) && s >= 0 ? s : null;
}

/** The phone in words for "my phones" (the gate keeps at most 40 characters and drops anything unusual). */
function deviceLabel(ua: string): string {
  const os = /iPhone|iPad/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'Mac' : '';
  const browser = /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox'
    : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : '';
  return [os, browser].filter(Boolean).join(' · ') || 'Browser';
}

function randomId(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  const b = new Uint8Array(16);
  c.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

interface ClientOptions {
  prefix: string;
  fetch: typeof fetch;
  link: () => string | null;
  bridge?: AppBridge | null;
  newId?: () => string;
  now?: () => number;
  /** waits before the one repeat of a short 429 (tests pass their own) */
  sleep?: (ms: number) => Promise<void>;
  userAgent?: string;
  /** the extra wait over the gate's own (ANSWER_GRACE_MS; tests pass a short one) */
  answerGraceMs?: number;
}

export class GateClient {
  private readonly base: string;
  private readonly opts: ClientOptions;
  private session: { value: string; until: number; device?: string } | null = null;
  /** RESIDENT-SAME-PERSON-2780: the device the gate named last - whom a request is for when its caller does not say */
  private device?: string;
  private naming: Promise<Result<Me>> | null = null;
  private opening: Promise<Result<SessionAnswer>> | null = null;
  private waits: Timeouts = DEFAULT_TIMEOUTS;

  constructor(opts: ClientOptions) {
    this.opts = opts;
    this.base = apiBase(opts.prefix);
  }

  get inApp(): boolean {
    return !!this.opts.bridge;
  }

  /** The gate's timeouts (the building's face, `me`); a missing or odd value keeps the current ones. */
  useTimeouts(v: unknown): void {
    const t = timeoutsOf(v);
    if (t) this.waits = t;
  }

  /** How long one request may take before the page stops waiting (milliseconds). */
  get answerWaitMs(): number {
    return this.waits.request_ms + (this.opts.answerGraceMs ?? ANSWER_GRACE_MS);
  }

  private now(): number {
    return this.opts.now ? this.opts.now() : Date.now();
  }

  private sleep(ms: number): Promise<void> {
    return this.opts.sleep ? this.opts.sleep(ms) : new Promise((resolve) => setTimeout(resolve, ms));
  }

  /** One request. A 429 that asks for a short wait is waited out and sent once more, the same body and request id (the gate refused it
   * before reading it); every other answer is returned as it came. */
  private async call<T>(method: string, path: string, init: { body?: unknown; session?: string; link?: string; bytes?: boolean; committee?: string } = {}, again = false): Promise<Result<T>> {
    const headers: Record<string, string> = { accept: 'application/json' };
    if (init.body !== undefined) headers['content-type'] = 'application/json';
    if (init.link) headers['x-gate-building'] = init.link;
    if (init.session) headers['x-gate-session'] = init.session;
    if (init.committee) headers['x-gate-committee'] = init.committee;
    let res: Response;
    let timedOut = false;
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => { timedOut = true; ctl.abort(); }, this.answerWaitMs) : null;
    let body: unknown = null;
    try {
      try {
        res = await this.opts.fetch(this.base + path, {
          method, headers, credentials: 'same-origin', cache: 'no-store', redirect: 'error',
          ...(ctl ? { signal: ctl.signal } : {}),
          ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
        });
      } catch {
        return fail(timedOut ? TIMED_OUT : OFFLINE);
      }
      try {
        // a picture (`image`): a 2xx answer is its bytes; a refusal is the gate's JSON as for any route
        if (init.bytes && res.status >= 200 && res.status < 300) body = await res.blob();
        else {
          const raw = await res.text();
          body = raw ? JSON.parse(raw) : {};
        }
      } catch {
        body = null;
      }
      if (timedOut) return fail(TIMED_OUT);
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
    if (res.status >= 200 && res.status < 300 && body && typeof body === 'object') return { ok: true, value: body as T };
    if (res.status === 429 && !again) {
      const wait = retryAfterOf(res, body);
      if (wait !== null && wait <= SHORT_RETRY_S) {
        await this.sleep(wait * 1000);
        return this.call<T>(method, path, init, true);
      }
    }
    return fail(failureOf(res.status, body));
  }

  // ---------------------------------------------------------------- before a session: the building and the pairing

  building(): Promise<Result<BuildingFace>> {
    const link = this.opts.link();
    if (!link) return Promise.resolve(fail(failureOf(0, { code: 'no_link' })));
    return this.call<BuildingFace>('GET', 'building', { link });
  }

  pairStart(phone: string): Promise<Result<PairStart>> {
    const link = this.opts.link();
    if (!link) return Promise.resolve(fail(failureOf(0, { code: 'no_link' })));
    return this.call<PairStart>('POST', 'pair/start', { link, body: { phone, client: this.inApp ? 'android' : 'browser' } });
  }

  async pairVerify(attempt: string, code: string): Promise<Result<PairVerify>> {
    const bridge = this.opts.bridge;
    if (bridge) {
      let raw = '';
      try {
        raw = bridge.verify(attempt, code);
      } catch {
        return fail(OFFLINE);
      }
      const a = bridgeAnswer(raw);
      if (a.status === 200) return { ok: true, value: a.body as unknown as PairVerify };
      return fail(a.status === 0 ? OFFLINE : failureOf(a.status, a.body));
    }
    const label = deviceLabel(this.opts.userAgent ?? globalThis.navigator?.userAgent ?? '');
    return this.call<PairVerify>('POST', 'pair/verify', { body: { attempt, code, device: { kind: 'browser', label } } });
  }

  // ---------------------------------------------------------------- the session

  /** One exchange at a time: a caller that comes while one runs gets its answer (security review M2 - the gate rotates the device
   * credential on every exchange and tolerates two holders of one value, not three). */
  openSession(): Promise<Result<SessionAnswer>> {
    if (!this.opening) this.opening = this.exchange().finally(() => { this.opening = null; });
    return this.opening;
  }

  private async exchange(): Promise<Result<SessionAnswer>> {
    this.session = null;
    let r: Result<SessionAnswer>;
    const bridge = this.opts.bridge;
    if (bridge) {
      let raw = '';
      try {
        raw = bridge.session();
      } catch {
        return fail(OFFLINE);
      }
      const a = bridgeAnswer(raw);
      r = a.status === 200 ? { ok: true, value: a.body as unknown as SessionAnswer } : fail(a.status === 0 ? OFFLINE : failureOf(a.status, a.body));
    } else {
      r = await this.call<SessionAnswer>('POST', 'session', { body: {} });
    }
    if (r.ok) {
      if (typeof r.value.session !== 'string' || !r.value.session) return fail(failureOf(401, { code: 'session_required' }));
      const ttl = typeof r.value.expires_in === 'number' ? r.value.expires_in : 900;
      this.session = { value: r.value.session, until: this.now() + Math.max(30, ttl - 30) * 1000, device: r.value.device_id };
    }
    return r;
  }

  get hasSession(): boolean {
    return this.session !== null;
  }

  /** Sign-out or an ended device: nothing of the session stays in memory, and the app drops what it holds. */
  forget(): void {
    this.session = null;
    this.device = undefined;
    try {
      this.opts.bridge?.forget();
    } catch {
      // the app may already have dropped it
    }
  }

  /** RESIDENT-SAME-PERSON-2780: `of` is the device the request is for: the one its caller draws for, else the one the gate named last,
   * taken before anything is waited for. Every sending, the repeat too, goes only with a session of that device. The residents' app hands
   * the page a session without its device: `me` names it first. `null`: the question who is here (`me`), which is for whoever is. */
  private async authed<T>(method: string, path: string, body?: unknown, bytes = false, committee?: string, of?: string | null): Promise<Result<T>> {
    let want = of ?? this.device;
    for (let round = 0; round < 2; round += 1) {
      if (!this.session || this.session.until <= this.now()) {
        const s = await this.openSession();
        if (!s.ok) return fail(s.failure);
      }
      if (of !== null && want && this.session && !this.session.device) {
        const who = await (this.naming ??= this.me().finally(() => { this.naming = null; }));
        if (!who.ok) return fail(who.failure);
      }
      const used = this.session;
      if (!used) return fail(failureOf(401, { code: 'session_required' }));
      if (of !== null) {
        want ??= this.device = used.device;
        if (want !== used.device) return fail(failureOf(401, { code: used.device ? PERSON_CHANGED : 'session_required' }));
      }
      const r = await this.call<T>(method, path, { body, session: used.value, bytes, committee });
      if (!r.ok && r.failure.status === 401 && round === 0) {
        if (this.session === used) this.session = null; // only the refused one: a sibling may have opened a newer one
        continue;
      }
      if (of === null && r.ok && this.session === used) this.device = used.device = (r.value as Me).device?.id;
      return r;
    }
    return fail(failureOf(401, { code: 'session_required' }));
  }

  /** A write with its client request id. A section that keeps its own id for a retry (an outbox item written offline) passes it in
   * the body and it is kept, so a write whose answer was lost is stored once; any other write gets a fresh id here. */
  private write<T>(method: string, path: string, body: Record<string, unknown> = {}, committee?: string, of?: string): Promise<Result<T>> {
    const own = body.client_request_id;
    const id = typeof own === 'string' && REQUEST_ID_RE.test(own) ? own : this.opts.newId ? this.opts.newId() : randomId();
    return this.authed<T>(method, path, { ...body, client_request_id: id }, false, committee, of);
  }

  // ---------------------------------------------------------------- the resident's own routes (session)

  me(): Promise<Result<Me>> {
    return this.authed<Me>('GET', 'me', undefined, false, undefined, null);
  }

  devices(): Promise<Result<{ devices: Device[] }>> {
    return this.authed('GET', 'devices');
  }

  consent(answer: 'yes' | 'no'): Promise<Result<{ consent: { asked: boolean; answer: 'yes' | 'no' | null } }>> {
    return this.write('POST', 'consent', { answer });
  }

  devicesSeen(): Promise<Result<{ ok: boolean }>> {
    return this.write('POST', 'devices/seen');
  }

  endDevice(id: string): Promise<Result<{ ok: boolean; id: string }>> {
    if (!ID_RE.test(id)) return Promise.resolve(fail(failureOf(404, { code: 'not_found' })));
    return this.write('DELETE', `devices/${id}`);
  }

  /** Ends the device `of` (RESIDENT-SAME-PERSON-2780) and no other: when the browser or the app holds another one by now, that one stays. */
  async signout(of?: string): Promise<Result<{ ok: boolean }>> {
    const r = await this.write<{ ok: boolean }>('POST', 'signout', {}, undefined, of);
    if (!r.ok && r.failure.code === PERSON_CHANGED) this.session = null;
    else if (r.ok || r.failure.status === 401) this.forget();
    return r;
  }

  // ---------------------------------------------------------------- for the sections of later rows (registry.ts)

  /** A read of a section's own gate route, e.g. `messages` (row MSG). Throws on a path that is not a plain relative gate path.
   * `building`: committee mode's picked building, named on a committee route only (TENANTS-COMMITTEE-BUILDING-PICKER-2750).
   * `of`, here and below: the device the page is drawn for (`authed`). */
  async get<T>(path: string, building?: string, of?: string): Promise<Result<T>> {
    if (!SECTION_PATH.test(path)) throw new Error('not a gate path');
    return this.authed<T>('GET', path, undefined, false, committeeOf(path, building), of);
  }

  /** TENANTS-COMMITTEE-PHOTOS-PHONE-2750: a picture of a section's own gate route (committee mode's photo of a conversation), as bytes:
   * an <img> cannot carry the session header, so the section draws the bytes from an object URL it makes and revokes itself. The same
   * door as `get` - a plain relative gate path, the session header, no cookie, no cache, no redirect. */
  async image(path: string, building?: string, of?: string): Promise<Result<Blob>> {
    if (!SECTION_PATH.test(path)) throw new Error('not a gate path');
    return this.authed<Blob>('GET', path, undefined, true, committeeOf(path, building), of);
  }

  /** A write of a section's own gate route; the request id is added here unless the body carries a valid one of its own (kept). */
  async send<T>(method: 'POST' | 'PUT' | 'DELETE', path: string, body: Record<string, unknown> = {}, building?: string, of?: string): Promise<Result<T>> {
    if (!SECTION_PATH.test(path)) throw new Error('not a gate path');
    return this.write<T>(method, path, body, committeeOf(path, building), of);
  }
}

// ---------------------------------------------------------------- the public door (RELEASE-2690-TRAIN, the lead's decision)

/** What a public request answers: its status and its body. */
interface PublicAnswer {
  status: number;
  json(): Promise<unknown>;
}
/** A request of the page that goes without the device credential: GET (or the HEAD probe of a file address) and its headers only. */
export type PublicFetch = (url: string, init?: { method?: 'GET' | 'HEAD'; headers?: Record<string, string> }) => Promise<PublicAnswer>;

/** The page's one door for a request that must carry no cookie of this site - the download page's building, release offer and file
 * probe (row LINK: a public page, opened before any pairing; a paired browser's device cookie never goes with them). It wraps the
 * browser's own function (tests pass theirs) and always says `credentials: 'omit'`. */
export function publicFetch(fetchFn: (url: string, init: { method: 'GET' | 'HEAD'; headers?: Record<string, string>; credentials: 'omit' }) => Promise<PublicAnswer>): PublicFetch {
  return (url, init = {}) => fetchFn(url, { method: init.method ?? 'GET', headers: init.headers, credentials: 'omit' });
}
