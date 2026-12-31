/**
 * PERF-HOME-DEVICES-2342: the route screens as lazy chunks of their own.
 *
 * The shell imported all ~90 screens eagerly, so the first load of ANY address - the home screen (#/devices/building)
 * included - downloaded, parsed and evaluated one ~11 MB entry chunk. Now only the home screen (devices-building, imported
 * by the shell for its demo tree and as the landing page) and what the shell itself draws stay in the entry chunk; every
 * other screen below is fetched when the shell first renders its tag. The tags are rendered exactly as before
 * (sw-app renderRoute): an element whose definition has not arrived is an unupgraded custom element, and Lit carries the
 * properties set on it over when it upgrades (the same path tickets-overview has used since MGRDASH).
 *
 * GATE2342-B: the shell does NOT render a route screen's tag before its chunk landed (`waitingScreenTags` - an element upgraded in
 * place gets its properties back only after connectedCallback, see there); it starts the chunk and draws nothing in its place until it
 * lands. `loadPendingScreens(root)` stays as the safety net: it looks for undefined custom elements under the shell's render root
 * after each render and starts the chunk of each tag listed here; `pendingScreens()` says how many are still in flight (the shell keeps
 * `data-shell-ready` off until they landed, so nothing that waits for it sees a screen that is not there yet).
 *
 * GATE2342-A: the safety net must not upgrade in place either (a lazy tag the route template does not show - the embedded floor map
 * of the shell, the home screen's plan view, which calls it for its own render root). It takes each undefined element of a listed
 * tag out of the DOM (a comment keeps its place) before its chunk arrives - a definition upgrades only connected elements - and when
 * the chunk landed upgrades it while detached, sets the properties again through the now defined accessors and puts it back, so
 * its connectedCallback runs with the template's values. If the render moved on meanwhile, the comment is gone and so is the element.
 *
 * CR-SHELL-LAZY-2436: schedule-editor is listed now (the route #/devices/schedules/<id>/edit); components/device-activity, the
 * long-press popup, no longer imports it eagerly but with import() when its sheet first opens, and the same for ticket-create. Other
 * on-demand parts follow the same rule outside this table: sw-second-factor (shell/sw-user-menu, when its section opens), the remote
 * start-up (main.ts, only on the remote channel) and the cross-section module (xsection/sw-floor-home-link). Each renders its tag only
 * once the chunk landed - never upgraded in place; scripts/lazy-tags-check.mjs keeps them out of the entry chunk (NOT_IN_ENTRY). A screen
 * module listed here must not be imported eagerly by the shell (it would land in the entry chunk again), and a tag
 * a lazy screen renders must be defined by a module it imports itself or by the entry chunk: scripts/lazy-tags-check.mjs
 * checks both statically (it is part of the frontend gate, tests/unit/lazy-screens.spec.ts).
 *
 * CR-HOME-LAZY-2440 (review 06:BUNDLE-1 home side, 07:F4 d): the home screen's own on-demand parts are listed too (HOME_PANELS below) -
 * the tiles' panel and the area quick sheet (first press), the edit panels (the address ?edit=1) and the multi-building site view. The
 * home screen (screens/devices-building, in the entry chunk) no longer imports them: it renders each tag when it is first needed and its
 * own loadPendingScreens call (updated()) parks the element, fetches the chunk and puts it back upgraded - the GATE2342-A path above.
 * warmHomePanels fetches the two first-press chunks while the browser is idle, so a first press rarely waits for the network.
 */

type Loader = () => Promise<unknown>;

export const LAZY_SCREENS: Readonly<Record<string, Loader>> = {
  'explore-floor-map': () => import('../screens/explore-floor-map'),
  'explore-sites': () => import('../screens/explore-sites'),
  'explore-presence': () => import('../screens/explore-presence'),
  'explore-floors': () => import('../screens/explore-floors'),
  'explore-plan-import': () => import('../screens/explore-plan-import'),
  'plan-wizard-screen': () => import('../plan-wizard/plan-wizard'), // PLAN3D-R28-WIZARD-2433
  'explore-plan-editor': () => import('../screens/explore-plan-editor'),
  'explore-entities': () => import('../screens/explore-entities'),
  'wiskey-overview': () => import('../screens/wiskey-overview'),
  'wiskey-events': () => import('../screens/wiskey-events'),
  'wiskey-people': () => import('../screens/wiskey-people'),
  'wiskey-stations': () => import('../screens/wiskey-stations'),
  'wiskey-schedules': () => import('../screens/wiskey-schedules'),
  'wiskey-embed': () => import('../screens/wiskey-embed'),
  'access-external-screen': () => import('../screens/access-external'),
  'door-windows-screen': () => import('../screens/door-windows'),
  'wiskey-profiles-screen': () => import('../screens/wiskey-profiles'), // WISKEY-PROFILES-EDIT-2390: קבוצות ושדות
  'wiskey-triage': () => import('../screens/wiskey-triage'), // WISKEY-CONFLICTS-2400
  'wiskey-access-diag': () => import('../screens/wiskey-access-diag'), // WISKEY-ACCESS-DIAG-2400: אבחון הרשאות
  'devices-area': () => import('../screens/devices-area'),
  // CR-HOME-LAZY-2440: the home screen's on-demand parts (HOME_PANELS; rendered by screens/devices-building, never by a route)
  'devices-tiles-panel': () => import('../screens/devices-tiles-panel'),
  'area-quick-sheet': () => import('../screens/area-quick-sheet'),
  'home-edit-panel': () => import('../screens/home-edit-panel'),
  'home-screen-options': () => import('../screens/home-screen-options'),
  'home-site-view': () => import('../screens/home-site-view'),
  'home-site-off': () => import('../screens/home-site-off'),
  'place-rename': () => import('../screens/place-rename'), // RENAME-PLACES-2860: the window of a new name, of the home and of a room's screen
  'devices-schedules': () => import('../screens/devices-schedules'),
  'schedule-editor': () => import('../screens/schedule-editor'), // CR-SHELL-LAZY-2436: the editor route (and the device popup's sheet)
  'system-schedules': () => import('../screens/system-schedules'),
  'devices-automations': () => import('../screens/devices-automations'),
  'system-automations': () => import('../screens/system-automations'),
  'multimedia-screens': () => import('../screens/multimedia-screens'),
  'multimedia-players': () => import('../screens/multimedia-players'),
  'multimedia-groups': () => import('../screens/multimedia-groups'),
  'system-multimedia': () => import('../screens/system-multimedia'),
  'cast-my-screens': () => import('../screens/system-cast'), // PERF-2490: #/multimedia/cast (CR-028), out of the entry chunk
  'infra-generator': () => import('../screens/infra-generator'),
  'infra-elevators': () => import('../screens/infra-elevators'),
  'infra-temperature': () => import('../screens/infra-temperature'),
  'infra-report': () => import('../screens/infra-report'),
  'reports-recordings': () => import('../screens/reports-recordings'),
  'insights-doors': () => import('../screens/insights-doors'),
  'insights-waste': () => import('../screens/insights-waste'),
  'infra-electricity': () => import('../screens/infra-electricity'),
  'infra-water': () => import('../screens/infra-water'),
  'system-infra': () => import('../screens/system-infra'),
  'tickets-list': () => import('../screens/tickets-list'),
  'tickets-detail': () => import('../screens/tickets-detail'),
  'tickets-board': () => import('../screens/tickets-board'),
  'tickets-handlers': () => import('../screens/tickets-handlers'),
  'tickets-rfqs': () => import('../screens/tickets-rfqs'),
  'tickets-maintenance': () => import('../screens/tickets-maintenance'),
  'tickets-overview': () => import('../screens/tickets-overview'),
  'calendars-page': () => import('../calendars/cal-page'),
  'system-calendars': () => import('../screens/system-calendars'),
  'system-calendar-sync': () => import('../screens/system-calendar-sync'),
  'tickets-vendor-accounts': () => import('../tickets/vendor-accounts'),
  'system-tickets': () => import('../screens/system-tickets'),
  'system-fleet-report': () => import('../screens/system-fleet-report'),
  'system-live-logs': () => import('../screens/system-live-logs'), // LIVE-LOGS-2610
  'system-unmapped': () => import('../screens/system-unmapped'), // UNMAPPED-2610
  'system-handover': () => import('../screens/system-handover'), // SITE-HANDOVER-2640
  'system-intercom-installer': () => import('../screens/system-intercom-installer'), // WISKEY-INSTALLER-NATIVE-2400
  'system-intercom-ops': () => import('../screens/system-intercom-ops'), // WISKEY-OPS-VIEWS-2400
  'system-messaging-accounts': () => import('../screens/system-messaging-accounts'),
  'security-alarm': () => import('../screens/security-alarm'),
  'live-overview': () => import('../screens/live-overview'),
  'live-wall': () => import('../screens/live-wall'),
  'live-camera': () => import('../screens/live-camera'),
  'live-views': () => import('../screens/live-views'),
  'live-shift': () => import('../screens/live-shift'), // SHIFT-HANDOVER-2640
  'shift-now': () => import('../screens/shift-now'), // SHIFT-SCREENS-2820
  'shift-board': () => import('../screens/shift-board'),
  'shift-team': () => import('../screens/shift-team'),
  'kiosk-wall': () => import('../screens/kiosk-wall'),
  'devices-synoptic': () => import('../screens/devices-synoptic'),
  'system-wall': () => import('../screens/system-wall'),
  'system-notices': () => import('../screens/system-notices'),
  'system-tenants': () => import('../tenants/system-tenants'), // TENANTS-CORE-2690: the module's settings page
  'tenants-index': () => import('../tenants/tenants-index'), // TENANTS-CORE-2690: the Tenant Relations category
  'system-transit': () => import('../screens/system-transit'),
  'devices-notices': () => import('../screens/devices-notices'),
  'devices-announce': () => import('../screens/devices-announce'),
  'system-access-control': () => import('../screens/system-access-control'),
  'investigate-playback': () => import('../screens/investigate-playback'),
  'investigate-sync': () => import('../screens/investigate-sync'),
  'investigate-history-map': () => import('../screens/investigate-history-map'),
  'investigate-events': () => import('../screens/investigate-events'),
  'investigate-ha-events': () => import('../screens/investigate-ha-events'),
  'investigate-event-detail': () => import('../screens/investigate-event-detail'),
  'investigate-incidents': () => import('../screens/investigate-incidents'),
  'investigate-reviews': () => import('../screens/investigate-reviews'),
  'investigate-cases': () => import('../screens/investigate-cases'),
  'investigate-case-detail': () => import('../screens/investigate-cases'),
  'investigate-exports': () => import('../screens/investigate-exports'),
  'investigate-search': () => import('../screens/investigate-search'),
  'investigate-rules': () => import('../screens/investigate-rules'),
  'investigate-rule-editor': () => import('../screens/investigate-rules'),
  'system-access': () => import('../screens/system-access'),
  'system-audit': () => import('../screens/system-audit'),
  'system-viewing-report': () => import('../screens/system-viewing-report'), // VIEWING-REPORT-2640
  'system-setup': () => import('../screens/system-setup'),
  'system-wizard': () => import('../screens/system-wizard'),
  'system-readiness': () => import('../screens/system-readiness'),
  'system-onboarding': () => import('../screens/system-onboarding'), // DOCS-ONBOARDING-2530
  'system-devices': () => import('../screens/system-devices'),
  'system-diagnostics': () => import('../screens/system-diagnostics'),
  'system-security': () => import('../screens/system-security'),
  'system-shift': () => import('../shift/system-shift'), // SHIFT-SCREENS-2820: the settings of the shift
  'system-storage': () => import('../screens/system-storage'),
  'system-update': () => import('../screens/system-update'),
  'system-notifications': () => import('../screens/system-notifications'),
  'system-wiskey-validation': () => import('../screens/system-wiskey-validation'), // WISKEY-LIVE-VALIDATION-2390
  'screens-index': () => import('../screens/screens-index'),
  'styleguide-screen': () => import('../screens/styleguide-screen'),
  'bubble-demo': () => import('../screens/bubble-demo'),
  'customer-card-mockup': () => import('../customer-card/customer-card-mockup'), // CUSTOMER-CARD-2780: mockup for the owner (no menu entry)
  'page-access-screen': () => import('../page-access/page-access-screen'), // PAGE-ACCESS-2770: הגדרות › הרשאות › גישה לדפים
};

/** The chunk fetch of each tag, while it is in flight (a settled one is dropped: a failed fetch may be retried by the next render). */
const loads = new Map<string, Promise<void>>();
/** The tags a rendered route waits for (a background warm-up alone is not in here). */
const awaited = new Set<string>();
/** Chunks that loaded: a tag whose module landed is never waited for again (were it not defined by its module, the shell renders it
 * as before instead of waiting in a loop). */
const landed = new Set<string>();
const RETRY_MS = 3000;

/** How many screen chunks a rendered route is still waiting for (a background warm-up is not counted). */
export function pendingScreens(): number {
  return awaited.size;
}

const isDefined = (tag: string): boolean => typeof customElements !== 'undefined' && !!customElements.get(tag);

/** Start the chunk of `tag` once (a failed fetch - offline, a release swapped under an open tab - may be retried by the next
 * render). `done` runs when it settled, either way - also when the fetch was already in flight (a background warm-up the route
 * now waits for). `background`: a warm-up nothing on the screen waits for - not counted by pendingScreens and never reloads the
 * page when it fails. Returns whether a fetch started now. */
export function loadScreen(tag: string, done?: () => void, background = false): boolean {
  const load = LAZY_SCREENS[tag];
  if (!load || isDefined(tag)) return false;
  let p = loads.get(tag);
  const fresh = !p;
  if (!p) {
    p = load().then(
      () => {
        landed.add(tag);
      },
      async (err: unknown) => {
        console.warn(`screen chunk for <${tag}> failed to load`, err);
        if (awaited.has(tag)) reloadOnceForNewRelease();
        // the render that follows tries again: not at once (offline, every render would fetch again in a tight loop)
        await new Promise((r) => setTimeout(r, RETRY_MS));
      },
    );
    const settled = p;
    void settled.finally(() => {
      if (loads.get(tag) === settled) loads.delete(tag);
    });
    loads.set(tag, p);
  }
  if (!background && !awaited.has(tag)) {
    awaited.add(tag);
    void p.finally(() => awaited.delete(tag));
  }
  if (done) void p.finally(done);
  return fresh;
}

const TAG_RE = /<([a-z][a-z0-9]*-[a-z0-9-]*)/g;

/** GATE2342-B: the lazy screen tags a route's template renders whose chunk has not landed yet. `result` is what the shell's
 * renderRoute returns: a Lit TemplateResult ({strings, values}), a directive result such as keyed() ({values}), an array or
 * `nothing`; nested templates in the values are searched too.
 *
 * Why the shell waits for these instead of rendering the tag at once: an element rendered BEFORE its definition is upgraded in place
 * when the chunk lands, and Lit gives back the properties set on it (`.floorId`, `.areaId`, `.route`, ...) only at its first update -
 * AFTER connectedCallback. A screen that reads a property in connectedCallback (explore-plan-editor loads `this.floorId || 'f0'`
 * there) then works on the default value. Created after its definition, the element gets its properties before it is connected,
 * exactly as when every screen was in the entry chunk. */
export function waitingScreenTags(result: unknown): string[] {
  const out = new Set<string>();
  const walk = (v: unknown, depth: number): void => {
    if (depth > 12 || v === null || typeof v !== 'object') return;
    if (Array.isArray(v)) {
      for (const x of v) walk(x, depth + 1);
      return;
    }
    const r = v as { strings?: unknown; values?: unknown };
    if (Array.isArray(r.strings)) {
      for (const m of (r.strings as string[]).join('').matchAll(TAG_RE)) {
        const tag = m[1]!;
        if (Object.prototype.hasOwnProperty.call(LAZY_SCREENS, tag) && !isDefined(tag) && !landed.has(tag)) out.add(tag);
      }
    }
    if (Array.isArray(r.values)) for (const x of r.values) walk(x, depth + 1);
  };
  walk(result, 0);
  return [...out];
}

const RELOAD_KEY = 'arx-screen-chunk-reload';
const RELOAD_GAP_MS = 60_000;

/** A tab left open across a release still runs the old entry chunk, whose lazy chunk names the server no longer has (every
 * release replaces the add-on's www folder; the service worker caches only what was fetched). The screen would stay blank, so
 * the page loads again once - the new release's entry chunk - unless it already did so within the last minute (a chunk that
 * fails for another reason, offline for one, never loops). */
function reloadOnceForNewRelease(): void {
  try {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    const last = Number(sessionStorage.getItem(RELOAD_KEY) || 0);
    if (Date.now() - last < RELOAD_GAP_MS) return;
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
    location.reload();
  } catch {
    /* no session storage (a locked-down browser): stay on the page */
  }
}

let warmed = false;

/** After the home screen is up: fetch the chunk of its own drill-down (one area's screen) while the browser is idle, so the first
 * tap on an area does not wait for the network. Once per page; nothing renders from it. */
export function warmHomeDrillDown(): void {
  if (warmed) return;
  warmed = true;
  const run = () => void loadScreen('devices-area', undefined, true);
  const idle = (globalThis as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
  if (idle) idle(run, { timeout: 4000 });
  else setTimeout(run, 1500);
}

/**
 * WARMUP-POLISH-2421 (owner-approved): after the first screen is up, fetch the chunks of the screens people open next while the
 * browser is idle - one chunk at a time, each in its own idle slot, at most WARM_SCREENS.length chunks per page, so the first tap on a
 * common tab does not wait for the network (the cold start after an add-on update is the slow case: the service worker holds none of
 * the new chunk names yet). Nothing renders from it, nothing is counted by pendingScreens, and a failed fetch never reloads the page.
 * Off with the `server.startup_warmup` setting ("false"), on a data-saver connection, and in a hidden tab (it waits for the next call).
 */
export const WARM_SCREENS: readonly string[] = ['devices-area', 'live-overview', 'live-wall', 'live-camera', 'devices-synoptic', 'investigate-events'];
let warmupOn = true;
let warmQueue: string[] | null = null;

/** The installation's `server.startup_warmup` setting (anything but "false" keeps it on). */
export function setScreenWarmup(value: unknown): void {
  warmupOn = String(value ?? 'true') !== 'false';
}

/** Whether the idle warm-up may run here: the setting, the browser's data-saver flag and a visible tab. */
export function screenWarmupAllowed(on = warmupOn, nav: unknown = typeof navigator !== 'undefined' ? navigator : undefined, doc: unknown = typeof document !== 'undefined' ? document : undefined): boolean {
  if (!on) return false;
  if ((nav as { connection?: { saveData?: boolean } } | undefined)?.connection?.saveData) return false;
  return (doc as { visibilityState?: string } | undefined)?.visibilityState !== 'hidden';
}

/** The chunks the warm-up would still fetch, in order (the current route's own drill-down first; landed or defined tags skipped). */
export function warmOrder(first: readonly string[] = []): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const tag of [...first, ...WARM_SCREENS]) {
    if (seen.has(tag) || !LAZY_SCREENS[tag] || isDefined(tag) || landed.has(tag)) continue;
    seen.add(tag);
    out.push(tag);
  }
  return out;
}

const whenIdle = (run: () => void): void => {
  const idle = (globalThis as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
  if (idle) idle(run, { timeout: 4000 });
  else setTimeout(run, 1500);
};

/** CR-HOME-LAZY-2440: the home screen's parts that are chunks of their own (see the header). */
export const HOME_PANELS: readonly string[] = ['devices-tiles-panel', 'area-quick-sheet', 'home-edit-panel', 'home-screen-options', 'home-site-view', 'home-site-off'];
/** The two a first press opens: fetched ahead while the browser is idle (the others open by an address or only on a multi-building site). */
export const HOME_WARM_PANELS: readonly string[] = ['devices-tiles-panel', 'area-quick-sheet'];
let homePanelsWarmed = false;

/** Whether the element of a lazy tag is defined (its chunk landed). */
export function screenDefined(tag: string): boolean {
  return isDefined(tag);
}

/** Settles once the chunk of `tag` settled (at once when it is defined or is not a lazy tag); starts the fetch when needed. A caller
 * that is not the shell's route: not counted by pendingScreens. */
export function whenScreen(tag: string): Promise<void> {
  if (!LAZY_SCREENS[tag] || isDefined(tag)) return Promise.resolve();
  return new Promise((done) => void loadScreen(tag, done, true));
}

/**
 * CR-HOME-LAZY-2440: after the home screen drew its data, fetch the chunks of its first-press panels while the browser is idle - one at
 * a time, once per page, under the same conditions as the common screens' warm-up (the setting, data-saver, a visible tab). Nothing is
 * counted by pendingScreens and a failed fetch never reloads the page. `landedOne` runs after each chunk that arrived.
 */
export function warmHomePanels(landedOne?: () => void): void {
  if (homePanelsWarmed || !screenWarmupAllowed()) return;
  homePanelsWarmed = true;
  const queue = HOME_WARM_PANELS.filter((tag) => !isDefined(tag));
  const next = (): void => {
    const tag = queue.shift();
    if (!tag || !screenWarmupAllowed()) return; // switched off or hidden meanwhile: the first press fetches the rest
    const after = (): void => {
      if (isDefined(tag)) landedOne?.();
      whenIdle(next);
    };
    if (!loadScreen(tag, after, true) && !loads.has(tag)) whenIdle(next);
  };
  whenIdle(next);
}

/** Start the idle warm-up of the common screens once per page (see WARM_SCREENS). `first`: tags to warm before the common list. */
export function warmCommonScreens(first: readonly string[] = []): void {
  if (warmQueue || !screenWarmupAllowed()) return;
  warmQueue = warmOrder(first);
  const next = (): void => {
    const tag = warmQueue?.shift();
    if (!tag) return;
    if (!screenWarmupAllowed()) {
      warmQueue?.unshift(tag); // switched off or the tab went to the background: stop here (a hidden tab resumes on the next call)
      warmQueue = warmupOn ? warmQueue : [];
      if (warmupOn) {
        const resume = () => {
          document.removeEventListener('visibilitychange', resume);
          whenIdle(next);
        };
        if (typeof document !== 'undefined') document.addEventListener('visibilitychange', resume);
      }
      return;
    }
    // already defined meanwhile (the viewer opened it): nothing to fetch, go on; else the next one after this one settled
    if (!loadScreen(tag, () => whenIdle(next), true) && !loads.has(tag)) whenIdle(next);
  };
  whenIdle(next);
}

/**
 * PWA-UPDATE-STALL-2435: stop the warm-up for the rest of this page and settle once no screen chunk is being fetched (at most `maxMs`).
 * The update notice (pwa/register.ts applyUpdate) calls it before the new service worker takes over: a chunk fetch that reaches the old
 * worker while Chromium stops it drops the activation or the reload's own request.
 */
export function quietScreenLoads(maxMs = 2000): Promise<void> {
  warmupOn = false;
  if (warmQueue) warmQueue = [];
  const inFlight = [...loads.values()];
  if (!inFlight.length) return Promise.resolve();
  return Promise.race([Promise.allSettled(inFlight).then(() => undefined), new Promise<void>((done) => setTimeout(done, maxMs))]);
}

/** Put a parked element back where its comment is, upgraded first when its chunk defined it (see the header). */
function unpark(el: Element, mark: Comment): void {
  if (!mark.isConnected) return; // the render moved on (another route, another floor): the element went with its place
  if (isDefined(el.localName) && !el.matches(':defined')) {
    // the properties the template set on the plain element - including ones it set again while the element was parked
    const props = Object.keys(el).map((k) => [k, (el as unknown as Record<string, unknown>)[k]] as const);
    customElements.upgrade(el); // detached: the constructor runs now, connectedCallback only when it is back in the document
    for (const [k, v] of props) (el as unknown as Record<string, unknown>)[k] = v; // through the defined accessors
  }
  mark.replaceWith(el);
}

/** Every undefined custom element under `root` whose tag is a lazy screen: park it, start (or join) its chunk, and put it back
 * upgraded when the chunk settled (the header says why it is not upgraded in place). `done` runs after each one is back.
 * `background`: as for loadScreen - the caller is not the shell's route, so `data-shell-ready` does not wait for it.
 * Returns how many elements were parked. */
export function loadPendingScreens(root: ParentNode, done?: () => void, background = false): number {
  let n = 0;
  for (const el of [...root.querySelectorAll(':not(:defined)')]) {
    const tag = el.localName;
    if (!Object.prototype.hasOwnProperty.call(LAZY_SCREENS, tag) || isDefined(tag) || landed.has(tag)) continue;
    const mark = document.createComment(` ${tag} `);
    el.replaceWith(mark);
    loadScreen(
      tag,
      () => {
        unpark(el, mark);
        done?.();
      },
      background,
    );
    n += 1;
  }
  return n;
}
