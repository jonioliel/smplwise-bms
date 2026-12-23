/**
 * CR-WATER78 sections 3, 8 and 16: who may do what with the water module in the frontend (the server checks every call again). The ONE
 * source is `GET /infra/water/status` (`{enabled, can_view, can_manage, can_configure, can_ack, can_bills, meters}`, any signed-in user,
 * never 403, never module_off); it drives the tab gate (`applyInfraWater`) and every water page.
 *   view       water.view        meters, consumption, alerts, accounts without money (floor-scoped on the server)
 *   ack        water.ack         acknowledge and snooze an open alert
 *   manage     water.manage      add / edit meters, accounts, tariffs, customers
 *   configure  system.configure  the snooze settings (PUT /alerts)
 *   bills      water.bills       money, bills, customers' contact fields
 * CUSTOMER-ROLE-2800: the role "customer management" opens a part of them (electricity/access.ts says which): `accounts` (read), `keeps` (customers and
 * accounts, created and edited) and `bills`; deleting stays with `manage`, the tariffs themselves (`prices`) with `manage` and water.bills.
 * Without a backend (static preview, design review) everything is shown and the module is on; the data calls answer empty lists
 * (api/water.ts), so each page shows its empty state - no invented demo data.
 */
import { get } from '../api/client';
import { isApi, onSession } from '../api/session';
import { CUSTOMERS_BILLS, CUSTOMERS_MANAGE, holdsCustomers } from '../electricity/access';
import { applyInfraWater } from '../shell/nav';
import { anyPageOpen } from '../shell/page-gate';
import type * as Wire from '../api/generated/wire-consumption';

/** GET infra/water/status: the backend's response model (generated, code review 07:F8 step 2). */
type WaterStatus = Wire.WaterStatus;

export interface WaterAccess {
  /** the status was read (or failed): until then the screen shows its loading state */
  loaded: boolean;
  /** the status read failed (the screen offers "try again"; the tab stays hidden) */
  failed: boolean;
  enabled: boolean;
  view: boolean;
  ack: boolean;
  manage: boolean;
  configure: boolean;
  bills: boolean;
  accounts: boolean;
  keeps: boolean;
  prices: boolean;
  /** water.bills itself: says that days stay without a bill */
  settles: boolean;
  meters: number;
  /** FIX-FE3-2571 (FE3-12): the installation's IANA zone (`time_zone` of the status; Asia/Jerusalem from an older server) */
  zone: string;
  /** FIX-FE4-2572 (FE4-08): the stored night window of the leak rule (`night_from` / `night_to` of the status, for a viewer of the
   * meters); null when the server did not name it - the screens then name and shade no window */
  night: { night_from: string; night_to: string } | null;
}

const WATER_DEFAULT_ZONE = 'Asia/Jerusalem';
const DEMO: WaterAccess = { loaded: true, failed: false, enabled: true, view: true, ack: true, manage: true, configure: true, bills: true, accounts: true, keeps: true, prices: true, settles: true, meters: 0, zone: WATER_DEFAULT_ZONE, night: null };
const BLANK: WaterAccess = { loaded: false, failed: false, enabled: false, view: false, ack: false, manage: false, configure: false, bills: false, accounts: false, keeps: false, prices: false, settles: false, meters: 0, zone: WATER_DEFAULT_ZONE, night: null };

let current: WaterAccess = BLANK;
let pending: Promise<WaterAccess> | null = null;
const listeners = new Set<(a: WaterAccess) => void>();

export function accessOf(s: WaterStatus): WaterAccess {
  const [keeps, amounts] = [holdsCustomers(CUSTOMERS_MANAGE), holdsCustomers(CUSTOMERS_BILLS)];
  return { loaded: true, failed: false, enabled: !!s.enabled, view: !!s.can_view, ack: !!s.can_ack, manage: !!s.can_manage, configure: !!s.can_configure, bills: !!s.can_bills || amounts,
    accounts: !!s.can_view || keeps || amounts, keeps: !!s.can_manage || keeps, prices: !!s.can_manage || !!s.can_bills, settles: !!s.can_bills, meters: s.meters ?? 0, zone: zoneOrDefault(s.time_zone), night: nightOf(s) };
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
function nightOf(s: WaterStatus): WaterAccess['night'] {
  const f = s.night_from;
  const t = s.night_to;
  return typeof f === 'string' && typeof t === 'string' && HHMM.test(f) && HHMM.test(t) ? { night_from: f, night_to: t } : null;
}

function zoneOrDefault(z: string | null | undefined): string {
  if (!z) return WATER_DEFAULT_ZONE;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: z });
    return z;
  } catch {
    return WATER_DEFAULT_ZONE;
  }
}

/** FIX-FE3-2571 (FE3-12): the installation's zone for the water screens' "today" and clock times. */
export const waterZone = (): string => waterAccess().zone;

/** "YYYY-MM-DD" of `now` in the installation's zone - never the UTC date of `toISOString()` nor the browser's own date. */
export function waterToday(now = new Date(), zone = waterZone()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** The tab is offered only while the module is on AND the viewer may see water meters, or the accounts (section 3). */
export const tabOffered = (a: WaterAccess): boolean => a.loaded && !a.failed && a.enabled && (a.view || a.accounts);
/** The settings page (section 16): water.manage (tariffs) or system.configure (the snooze). */
export const canSettings = (a: WaterAccess): boolean => a.manage || a.configure;

export function waterAccess(): WaterAccess {
  return isApi() ? current : DEMO;
}

function set(a: WaterAccess) {
  current = a;
  applyInfraWater(tabOffered(a));
  for (const l of listeners) l(a);
}

/** Read the status again (the shell on load, after the module switch, after a session change). */
export function refreshWaterVisibility(): Promise<WaterAccess> {
  if (!isApi()) {
    applyInfraWater(false); // the static demo's navigation shows the default tabs only (nav.ts), the screen still renders on a deep link
    return Promise.resolve(DEMO);
  }
  if (!anyPageOpen('#/home', '#/infra/water/*')) {
    set({ ...BLANK, loaded: true }); // PAGE-ACCESS-2770: none of the pages that show it is open to this person
    return Promise.resolve(current);
  }
  pending ??= get<WaterStatus>('infra/water/status')
    .then((s) => {
      set(accessOf(s));
      return current;
    })
    .catch(() => {
      set({ ...BLANK, loaded: true, failed: true });
      return current;
    })
    .finally(() => {
      pending = null;
    });
  return pending;
}

/** Calls `fn` now and on every change of the status; a session change reads the status again. Returns the stop function. */
export function onWaterAccess(fn: (a: WaterAccess) => void): () => void {
  listeners.add(fn);
  fn(waterAccess());
  let me: unknown = undefined;
  const stopSession = onSession((s) => {
    const who = (s as { me?: { id?: string } | null }).me?.id ?? null;
    if (me !== undefined && who !== me && isApi()) void refreshWaterVisibility();
    me = who;
  });
  return () => {
    listeners.delete(fn);
    stopSession();
  };
}
