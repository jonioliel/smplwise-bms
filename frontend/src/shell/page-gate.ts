/**
 * PAGE-ACCESS-2770: which pages the signed-in person may open. `/me.page_access` names the OPEN pages (the choice an administrator saved
 * AND the permissions - docs/changes/PAGE-ACCESS-2770-CONTRACT.md); this module answers, for any address of the app, whether its page is
 * one of them. The navigation (shell/nav.ts), the shell's route, the search and the shared link rule all ask here, so a closed page is
 * offered nowhere. The server refuses the page's routes on its own: hiding is never the protection.
 *
 * An address belongs to a page: its own address, or a longer one (a detail page, a query). Two pages may own one address (one camera's
 * screen: the wall and the saved views); it is open while one of them is. What no line below names is closed to a limited person.
 * Pure data, no imports: nav.ts, the session and the unit tests (tests/unit-page-gate-2770.spec.ts) load it.
 */
export interface PageLimits {
  /** The open pages, by their address; null = every page by permission (the choice sets only a home page, views or recorders). */
  open: string[] | null;
  /** The person's home page ('' = none was chosen). */
  home: string;
  recordings: boolean;
  /** The saved views the person is limited to; null = no such limit. */
  views: string[] | null;
  sources_limited: boolean;
}

/** The pages an address belongs to. `x/*` = any page under `x/`. An empty list: closed to a limited person. */
type Owners = readonly string[];
const WALL = '#/live/wall';
const VIEWS = '#/live/views';
const MAP = '#/explore/floors/f0';
const TICKET_LIST: Owners = ['#/tickets/mine', '#/tickets/department', '#/tickets/all', '#/tickets/board'];
const VIEW_ADDRESSES = [`${WALL}?view=`, '#/kiosk/all?view='] as const;

/** An address that is its own page only by itself (with or without a query): what stands under it are other pages. */
const EXACT: Readonly<Record<string, Owners>> = {
  '#/live': ['#/live'],
  '#/investigate': ['#/investigate/playback'],
  '#/security': ['#/live', '#/live/*', '#/investigate/*', '#/security/alarm'],
  '#/devices': ['#/devices/building'],
  '#/shift': ['#/shift/*'],
  '#/infra': ['#/infra/*'],
  '#/infra/electricity': ['#/infra/electricity/*'],
  '#/infra/water': ['#/infra/water/*'],
  '#/infra/generator': ['#/infra/generator/*'],
  '#/multimedia': ['#/multimedia/screens'],
  '#/tickets': TICKET_LIST,
  '#/tenants': ['#/tenants/*', '#/devices/notices'],
  '#/wiskey': ['#/wiskey/overview'],
  '#/system': ['#/system/diagnostics'],
  '#/system/security': ['#/system/security/*'],
};

/** An address and everything under it. The longest one that fits decides, an open page's own address among them. */
const UNDER: Readonly<Record<string, Owners>> = {
  // the areas: whatever no other line names is not offered to a limited person
  '#/live': [],
  '#/investigate': [],
  '#/security': [],
  '#/explore': [MAP],
  '#/devices': ['#/devices/building'],
  '#/multimedia': [],
  '#/infra': [],
  '#/tenants': [],
  '#/wiskey': ['#/wiskey/overview'], // a tab of WisKey's own that the catalogue does not name
  '#/system': [],
  '#/home': ['#/home'],
  '#/screens': ['#/screens'],
  // cameras and saved views
  '#/live/cameras': [WALL, VIEWS],
  [WALL]: [WALL],
  [VIEWS]: [VIEWS],
  '#/live/shift': ['#/shift/now'], // SHIFT-NAV-2820: its address before 2.82
  '#/shift': [],
  '#/shift/now': ['#/shift/now'],
  '#/shift/board': ['#/shift/board'],
  '#/shift/team': ['#/shift/team'],
  '#/kiosk': [WALL],
  '#/kiosk/synoptic': ['#/devices/synoptic'],
  '#/investigate/playback/sync': ['#/investigate/playback/sync'],
  '#/investigate/floors': ['#/investigate/floors/f0/history'],
  // the map: a floor, its editors, a building
  '#/explore/sites': ['#/explore/sites'],
  '#/explore/presence': ['#/explore/presence'],
  '#/explore/floors': [MAP],
  '#/explore/buildings': [MAP, '#/explore/sites'],
  '#/explore/entities': ['#/system/entities', MAP],
  // the home area: an area's own page belongs to the building; the tabs beside it are pages of their own
  '#/devices/areas': ['#/devices/building'],
  '#/devices/schedules': ['#/devices/schedules'],
  '#/devices/automations': ['#/devices/automations'],
  '#/devices/synoptic': ['#/devices/synoptic'],
  '#/devices/announce': ['#/devices/announce'],
  '#/devices/notices': ['#/devices/notices'],
  '#/tenants/board': ['#/devices/notices'],
  '#/devices/calendars': ['#/calendars/cal'],
  '#/calendars': ['#/calendars/cal'],
  // service management: a request by its id belongs to the lists; every other page is named, so none opens with them
  '#/tickets': TICKET_LIST,
  '#/tickets/list': TICKET_LIST,
  '#/tickets/requests': TICKET_LIST,
  '#/tickets/mine': ['#/tickets/mine'],
  '#/tickets/department': ['#/tickets/department'],
  '#/tickets/all': ['#/tickets/all'],
  '#/tickets/board': ['#/tickets/board'],
  '#/tickets/vendors': ['#/tickets/handlers', '#/tickets/rfqs', '#/tickets/accounts', '#/tickets/external'],
  '#/tickets/handlers': ['#/tickets/handlers'],
  '#/tickets/rfqs': ['#/tickets/rfqs'],
  '#/tickets/accounts': ['#/tickets/accounts'],
  '#/tickets/external': ['#/tickets/external'],
  '#/tickets/maintenance': ['#/tickets/maintenance/ledger'],
  '#/tickets/reports': ['#/tickets/reports/building'],
  '#/tickets/overview': ['#/tickets/overview'],
  '#/tickets/recordings': ['#/tickets/recordings'],
  // access control: what stands beside the people is theirs, what the overview leads to is its own
  '#/wiskey/profiles': ['#/wiskey/people'],
  '#/wiskey/access-diag': ['#/wiskey/people'],
  '#/wiskey/conflicts': ['#/wiskey/overview', '#/wiskey/devices', '#/wiskey/health'],
  '#/wiskey/alerts': ['#/wiskey/overview', '#/wiskey/devices', '#/wiskey/health'],
  '#/wiskey/events': ['#/wiskey/events'],
  '#/wiskey/people': ['#/wiskey/people'],
  '#/wiskey/devices': ['#/wiskey/devices'],
  '#/wiskey/schedules': ['#/wiskey/schedules'],
  '#/wiskey/sync': ['#/wiskey/sync'],
  '#/wiskey/health': ['#/wiskey/health'],
  '#/wiskey/audit': ['#/wiskey/audit'],
  '#/wiskey/tools': ['#/wiskey/tools'],
  '#/wiskey/external': ['#/wiskey/external'],
  '#/wiskey/door-windows': ['#/wiskey/door-windows'],
  // the settings: `#/system/x` is its own page (an open one stands for what is under it); these stand under another one
  '#/system/audit/viewing': ['#/system/audit/viewing'],
  '#/system/shift': ['#/system/security/shift'], // SHIFT-SCREENS-2820: the page is kept by its address of before 2.82
  '#/system/devices': ['#/investigate/health'],
  '#/system/readiness?tab=handover': ['#/system/handover'],
  '#/system/wiskey-validation': ['#/system/access-control', '#/wiskey/tools'],
};

/** Addresses that are not pages: the redirect of a scanned tag, the design's own demo. */
const NOT_PAGES = ['#/m', '#/styleguide'];

let LIMITS: PageLimits | null = null;
let OPEN: ReadonlySet<string> | null = null;
const listeners = new Set<() => void>();

const key = (l: PageLimits | null): string => (l ? JSON.stringify([l.open, l.home, l.recordings, l.views, l.sources_limited]) : '');

/** The session's answer (api/session.ts, before anybody hears of it); null = nobody is limited. True when it changed. */
export function applyPageLimits(next: PageLimits | null | undefined): boolean {
  const changed = key(next ?? null) !== key(LIMITS);
  LIMITS = next ?? null;
  OPEN = LIMITS?.open ? new Set(LIMITS.open.filter((h) => /^#\/[\w\-/]*$/.test(h))) : null; // addresses only: they stand in a style rule too
  if (changed) for (const l of [...listeners]) l();
  return changed;
}
export const pageLimits = (): PageLimits | null => LIMITS;
/** Are the PAGES of this person limited (a home page or a recorder choice alone limits none)? */
export const pagesLimited = (): boolean => OPEN !== null;
export const openPages = (): readonly string[] => [...(OPEN ?? [])];
/** The saved views the person is limited to; null = every view. */
export const viewLimit = (): readonly string[] | null => LIMITS?.views ?? null;
export function onPageLimits(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

const hashOf = (address: string): string => (address.startsWith('#') ? address : `#${address.startsWith('/') ? '' : '/'}${address}`);
const pathOf = (hash: string): string => hash.split('?')[0]?.replace(/\/+$/, '') || '#';
/** Does the address stand at `at` or under it? An entry with a query fits by its beginning. */
const fits = (hash: string, path: string, at: string): boolean => (at.includes('?') ? hash.startsWith(at) : path === at || path.startsWith(`${at}/`));
/** Is the page itself (`x/*`: one of the pages under `x/`) open? */
export const pageOpen = (owner: string): boolean => !OPEN || (owner.endsWith('/*') ? [...OPEN].some((h) => h.startsWith(owner.slice(0, -1))) : OPEN.has(owner));

/** Is any of these pages open? For what the shell asks on behalf of an area (is its module on?): a person none of whose pages need the answer
 * does not ask - the server refuses him, and nothing would be drawn from it. */
export const anyPageOpen = (...owners: string[]): boolean => owners.some(pageOpen);

/** The pages an address belongs to; null when it is no page at all (never closed). */
export function pagesAt(address: string): Owners | null {
  const hash = hashOf(address);
  const path = pathOf(hash);
  if (path === '#' || NOT_PAGES.some((n) => fits(hash, path, n))) return null;
  const exact = EXACT[path];
  if (exact) return exact;
  let best = '';
  for (const at of [...Object.keys(UNDER), ...(OPEN ?? [])]) if (at.length > best.length && fits(hash, path, at)) best = at;
  if (!best) return [MAP]; // an address nobody knows opens the map (shell/sw-app.ts)
  return UNDER[best] ?? [best];
}

/** May the person open this address (`#/x`, `/x`, with a query or without)? Not limited: always. */
export function addressOpen(address: string): boolean {
  if (!OPEN) return true;
  const hash = hashOf(address);
  const view = VIEW_ADDRESSES.some((v) => pathOf(hash) === pathOf(v)) ? new URLSearchParams(hash.split('?')[1] ?? '').get('view') : null;
  if (view && OPEN.has(VIEWS) && (!LIMITS?.views || LIMITS.views.includes(view))) return true;
  const owners = pagesAt(hash);
  return !owners || owners.some(pageOpen);
}

/**
 * The rule every shadow root adopts (shell/closed-links.ts): a link to a closed page is not drawn, wherever a screen wrote it. A link to
 * an open page that stands under a closed address stays. A link whose words are the content of its row (the name of a customer) carries
 * `data-content` and is read as plain text instead. '' while nobody is limited.
 */
export function closedLinkCss(): string {
  if (!OPEN) return '';
  // a saved view opens on the wall's or the kiosk's address: with the views open these links stay (a view that is not his is refused by its address)
  const views = pageOpen(VIEWS) ? VIEW_ADDRESSES : [];
  const shown = [...new Set([...Object.keys(UNDER).filter((at) => (UNDER[at] ?? []).some(pageOpen)), ...OPEN, ...views])];
  const out: string[] = [];
  const hide = (at: string, under: boolean) => {
    if (at.includes('?')) {
      out.push(`a[href^='${at}']`);
      return;
    }
    out.push(`a[href='${at}']`);
    out.push(`a[href^='${at}?']${views.filter((v) => v.startsWith(`${at}?`)).map((v) => `:not([href^='${v}'])`).join('')}`);
    if (under) out.push(`a[href^='${at}/']${shown.filter((o) => o !== at && o.startsWith(`${at}/`)).map((o) => `:not([href^='${o}'])`).join('')}`);
  };
  for (const [at, owners] of Object.entries(EXACT)) if (!owners.some(pageOpen)) hide(at, false);
  for (const [at, owners] of Object.entries(UNDER)) if (!owners.some(pageOpen) && !OPEN.has(at)) {
    if (at in EXACT) out.push(`a[href^='${at}/']${shown.filter((o) => o !== at && o.startsWith(`${at}/`)).map((o) => `:not([href^='${o}'])`).join('')}`);
    else hide(at, true);
  }
  const list = [...new Set(out)];
  return `${list.map((sel) => `${sel}:not([data-content])`).join(',\n')} { display: none !important; }
a[data-content]:is(${list.join(',')}) { color: inherit !important; text-decoration: none !important; pointer-events: none; cursor: default; }`;
}
