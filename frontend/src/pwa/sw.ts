/**
 * SmplWise Arx service worker (CR-008 P3), built to `arx-sw.js` next to index.html and registered with the app's base as
 * its scope (the Ingress prefix today, `/arx/` on the remote channel). It is a classic script: it imports only modules no
 * app code imports (deeplink.ts, offline-page.ts), so the bundler inlines them.
 *
 * Caching - the app shell only, in one cache per release (`arx-shell-<add-on version>`; activate deletes the others, so
 * old hashed files never pile up, and the version inside this file makes every release a worker update):
 * - navigations: network first; the last good index.html is the fallback, then the Hebrew offline page;
 * - hashed build assets (`assets/`): cache first - a hashed name never changes content;
 * - fonts, brand images, icons, fonts.css and the manifest (names without a hash): network first, the cache is only the
 *   offline fallback, so a changed icon or font is picked up at once;
 * - never `api/…` (data, images, downloads, WebSocket handshakes), never a Range request (video), never another origin.
 *
 * Web Push: shows the notification from the minimal payload (title, body, deep link, ids); a click focuses an open
 * Arx window and routes it to the deep link, or opens one (under Ingress: the HA page that hosts the app, with the link
 * kept for the app to pick up on start). The app badge follows the number of open notifications.
 *
 * I18N-RUNTIME-ERRORS-2520: the offline page and the notification buttons follow the user's interface language, which the app tells the
 * worker with its context message (`arx-context`, `lang`); kept in the meta cache for a worker that starts again later. Hebrew until told.
 */
import { offlineHtml } from './offline-page';
import { baseOf, inScope, isIngressScope, resolveDeepLink } from './deeplink';
import { dataOf, parsePush, planClick, swLang, type NotificationData, type SwLang } from './push-v2';

interface ExtendableEvt extends Event {
  waitUntil(p: Promise<unknown>): void;
}
interface FetchEvt extends ExtendableEvt {
  request: Request;
  respondWith(r: Response | Promise<Response>): void;
}
interface PushEvt extends ExtendableEvt {
  data: { json(): unknown; text(): string } | null;
}
interface NotificationEvt extends ExtendableEvt {
  notification: Notification;
  /** The id of the action button that was pressed ('' = the notification body). */
  action?: string;
}
interface MessageEvt extends ExtendableEvt {
  data: unknown;
}
interface SubscriptionChangeEvt extends ExtendableEvt {
  oldSubscription: PushSubscription | null;
  newSubscription: PushSubscription | null;
}
interface WinClient {
  url: string;
  focus(): Promise<WinClient>;
  postMessage(message: unknown): void;
}
interface SwGlobal {
  registration: ServiceWorkerRegistration;
  clients: {
    matchAll(options: { type: 'window'; includeUncontrolled: boolean }): Promise<WinClient[]>;
    openWindow(url: string): Promise<WinClient | null>;
    claim(): Promise<void>;
  };
  navigator: Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
  skipWaiting(): Promise<void>;
  addEventListener(type: string, listener: (event: never) => void): void;
  arxOpenTarget?: (data: unknown) => Promise<string>;
  arxPostAction?: (token: string, action: 'ack' | 'snooze') => Promise<boolean>;
}

const sw = self as unknown as SwGlobal;
const SHELL_CACHE = `arx-shell-${__ARX_BUILD__}`;
const META_CACHE = 'arx-meta';
const scope = (): string => baseOf(sw.registration.scope);
const metaKey = (name: string) => `${scope()}__arx/${name}`;

function relPath(url: URL): string | null {
  const base = new URL(scope());
  if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return null;
  return url.pathname.slice(base.pathname.length);
}

const UNHASHED = /^(fonts|brand|icons)\//;

sw.addEventListener('install', ((e: ExtendableEvt) => {
  // no precache list: the shell is cached as it is used; a new worker waits until the app asks it to take over
  e.waitUntil(Promise.resolve());
}) as never);

sw.addEventListener('activate', ((e: ExtendableEvt) => {
  e.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith('arx-shell-') && name !== SHELL_CACHE) await caches.delete(name);
      }
      await sw.clients.claim();
    })(),
  );
}) as never);

sw.addEventListener('message', ((e: MessageEvt) => {
  const data = e.data as { type?: string; openUrl?: string; lang?: string } | null;
  if (data?.type === 'arx-skip-waiting') void sw.skipWaiting();
  // the user's interface language (the offline page, the notification buttons)
  if (data?.type === 'arx-context' && (data.lang === 'he' || data.lang === 'en')) {
    uiLang = data.lang;
    e.waitUntil(putMeta('lang', { lang: data.lang }));
  }
  // the app tells the worker which top-level page hosts it (under Ingress: the HA panel), for clicks with no window open
  if (data?.type === 'arx-context' && typeof data.openUrl === 'string' && /^\/(?![/\\])/.test(data.openUrl) && data.openUrl.length < 500) {
    e.waitUntil(putMeta('context', { openUrl: data.openUrl }));
  }
}) as never);

sw.addEventListener('fetch', ((e: FetchEvt) => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  const rel = relPath(url);
  if (rel === null || rel.startsWith('api/') || rel.startsWith('__arx/')) return; // never data, media or another origin
  // `mode: 'navigate'` fires for a same-scope IFRAME navigation too (e.g. the embedded WisKey panel, which can share
  // the app's own origin and - in a test harness registering the worker at scope `/` - even its base pathname): only
  // `destination: 'document'` is the top-level page the app-shell strategy is for. Anything else must reach the real
  // network untouched, never the cached/offline shell.
  if (req.mode === 'navigate' && req.destination === 'document') {
    e.respondWith(shell(req));
    return;
  }
  // REVIEW-2610-LOWS (branch review 2620 M2): a chunk retry asks with a fresh `?retry=` query (components/chunk-loader.ts) - it is the
  // same hashed file, so it is looked up and stored under the clean address, never as one more cache entry per retry
  if (rel.startsWith('assets/')) e.respondWith(cacheFirst(req, url.searchParams.has('retry') ? url.origin + url.pathname : req));
  else if (UNHASHED.test(rel) || rel === 'fonts.css' || rel === 'arx-manifest.webmanifest') e.respondWith(networkFirst(req));
}) as never);

async function shell(req: Request): Promise<Response> {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const res = await fetch(req);
    if (res.ok && (res.headers.get('content-type') || '').includes('text/html')) await cache.put(scope(), res.clone());
    return res;
  } catch {
    const cached = await cache.match(scope());
    return cached || new Response(offlineHtml(await workerLang()), { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
  }
}

async function cacheFirst(req: Request, key: Request | string = req): Promise<Response> {
  const cache = await caches.open(SHELL_CACHE);
  const hit = await cache.match(key);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok && res.type === 'basic') await cache.put(key, res.clone());
  return res;
}

async function networkFirst(req: Request): Promise<Response> {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const res = await fetch(req);
    if (res.ok && res.type === 'basic') await cache.put(req, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(req);
    if (hit) return hit;
    throw err;
  }
}

async function putMeta(name: string, value: unknown): Promise<void> {
  const cache = await caches.open(META_CACHE);
  await cache.put(metaKey(name), new Response(JSON.stringify({ ...(value as object), at: Date.now() }), { headers: { 'Content-Type': 'application/json' } }));
}

async function getMeta<T>(name: string): Promise<T | null> {
  const res = await (await caches.open(META_CACHE)).match(metaKey(name));
  return res ? ((await res.json()) as T) : null;
}

/** The user's interface language as the app last told it (memory, then the meta cache); Hebrew until it did. */
let uiLang: SwLang | null = null;
async function workerLang(): Promise<SwLang> {
  if (uiLang) return uiLang;
  try {
    uiLang = swLang((await getMeta<{ lang?: string }>('lang'))?.lang);
  } catch {
    return 'he';
  }
  return uiLang;
}

/** The unread count the last v2 push carried (the badge = unread, CR §6.2); null until one arrives (then the number of shown notifications). */
let lastUnread: number | null = null;

async function updateBadge(): Promise<void> {
  try {
    const n = lastUnread ?? (await sw.registration.getNotifications()).length;
    if (n && sw.navigator.setAppBadge) await sw.navigator.setAppBadge(n);
    else if (sw.navigator.clearAppBadge) await sw.navigator.clearAppBadge();
  } catch {
    /* badging is optional */
  }
}

/** An action button: the notification's own one-time token authorises exactly `ack` or `snooze` on that row (POST notifications/action, no session). */
async function postAction(token: string, action: 'ack' | 'snooze'): Promise<boolean> {
  try {
    const r = await fetch(new URL('api/v1/notifications/action', scope()), { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ t: token, a: action }) });
    return r.ok;
  } catch {
    return false;
  }
}
sw.arxPostAction = postAction;

sw.addEventListener('push', ((e: PushEvt) => {
  let raw: unknown = {};
  try {
    raw = e.data?.json() ?? {};
  } catch {
    raw = { body: e.data?.text() ?? '' };
  }
  // the backend's payload v2 (push-v2.ts): per-action tokens, the doorbell's deep link, `resolved`, an optional unread count
  const max = (self as unknown as { Notification?: { maxActions?: number } }).Notification?.maxActions;
  const icon = new URL('icons/arx-192.png', scope()).href;
  const badge = new URL('icons/arx-badge-72.png', scope()).href;
  e.waitUntil(
    (async () => {
      const lang = await workerLang(); // the buttons' words; the title and body are the server's
      const p = parsePush(raw, typeof max === 'number' && max > 0 ? max : 2, lang);
      if (p.unread !== null) lastUnread = p.unread;
      await sw.registration.showNotification(p.title || 'SmplWise Arx', {
        body: p.body,
        tag: p.tag || p.id || undefined, // a fold of the same notification replaces the one shown; so does its "ended" message
        renotify: !p.resolved && p.renotify, // only a rise of severity (or an escalation) makes a sound again
        silent: p.resolved,
        icon,
        badge,
        lang,
        dir: lang === 'he' ? 'rtl' : 'auto', // English buttons; the server's Hebrew title / body still read right to left
        requireInteraction: !p.resolved && p.severity === 'critical',
        data: dataOf(p),
        ...(p.actions.length ? { actions: p.actions.map((a) => ({ action: a.action, title: a.title })) } : {}),
      } as NotificationOptions);
      await updateBadge();
    })(),
  );
}) as never);

/** Route an open Arx window to the notification's deep link, or open one. Returns what it did (tests read it). */
async function openTarget(data: unknown): Promise<string> {
  const target = resolveDeepLink(scope(), (data as { url?: unknown } | null)?.url);
  const hash = new URL(target).hash || '#/';
  const windows = (await sw.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter((c) => inScope(scope(), c.url));
  if (windows.length) {
    const w = windows[0];
    w.postMessage({ type: 'arx-navigate', hash });
    try {
      await w.focus();
    } catch {
      /* focusing needs the click's user activation; the route change above does not */
    }
    return 'focused';
  }
  await putMeta('pending', { hash });
  let url = target;
  if (isIngressScope(scope())) {
    const ctx = await getMeta<{ openUrl?: string }>('context');
    url = ctx?.openUrl || '/';
  }
  await sw.clients.openWindow(url);
  return 'opened';
}
sw.arxOpenTarget = openTarget;

sw.addEventListener('notificationclick', ((e: NotificationEvt) => {
  e.notification.close();
  const data = e.notification.data as NotificationData | null;
  const plan = planClick(data, e.action || '');
  if (plan.kind === 'post') {
    // ack / snooze: answered in the worker with THIS action's one-time token; when it cannot be (expired, offline) the tap opens the row instead
    e.waitUntil(postAction(plan.token, plan.action).then((ok) => (ok ? undefined : openTarget({ url: data?.url }).then(() => undefined))).then(updateBadge));
    return;
  }
  // "פתח דלת" is only ever the deep link into the app's confirmation (a signed-in session decides): no token, no request
  e.waitUntil(openTarget({ url: plan.url }).then(updateBadge));
}) as never);

sw.addEventListener('notificationclose', ((e: NotificationEvt) => {
  e.waitUntil(updateBadge());
}) as never);

sw.addEventListener('pushsubscriptionchange', ((e: SubscriptionChangeEvt) => {
  // the push service replaced the subscription: subscribe again with the same server key and tell the backend, naming
  // the old endpoint so exactly that row is replaced. If the session has expired the app re-syncs on its next start.
  e.waitUntil(
    (async () => {
      const old = e.oldSubscription;
      let key = old?.options?.applicationServerKey ?? null;
      if (!key) {
        const r = await fetch(new URL('api/v1/push/vapid-key', scope()), { credentials: 'same-origin' });
        if (!r.ok) return;
        const b64 = ((await r.json()) as { public_key: string }).public_key.replace(/-/g, '+').replace(/_/g, '/');
        key = Uint8Array.from(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4)), (c) => c.charCodeAt(0)).buffer;
      }
      const sub = e.newSubscription ?? (await sw.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }));
      const json = sub.toJSON();
      await fetch(new URL('api/v1/push/subscriptions', scope()), {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys, old_endpoint: old?.endpoint ?? null }),
      });
    })().catch(() => undefined),
  );
}) as never);
