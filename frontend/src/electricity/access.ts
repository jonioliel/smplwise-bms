/**
 * Who may do what in the electricity module (CR-023 section 14): the ONE source of truth of the three energy permissions in the frontend - their
 * ids, their Hebrew labels (the roles screen's rows, src/electricity/permission-rows.ts and src/screens/system-access.ts) and the caller's access
 * (every electricity screen, both UI halves). The screens only SHAPE themselves from this; the server enforces every permission and strips money
 * from every answer for a caller without `energy.bills`.
 *   view   energy.view    meters, kWh, account status without money
 *   bills  energy.bills   money, bills, customers
 *   manage energy.manage  configure meters, accounts, customers, prices
 *   system system.configure the retention values
 * CUSTOMER-ROLE-2800: the role "customer management" holds two narrower permissions instead (services/customer_rights.py). They open a part of
 * what `bills` and `manage` open, so the screens ask by what is done:
 *   accounts  the accounts and their usage are read
 *   keeps     customers and accounts are created and edited (deleting one stays with `manage`)
 *   bills     amounts, and the bills until they were sent
 *   prices    the tariffs and the VAT themselves: whoever has none sees their names only
 *   settles   `energy.bills` itself, for the whole installation as its route asks: days that stay without a bill
 * Without a backend (static preview, design review, the Playwright harness) everything is shown, except for a demo persona: `?perm=view` in the
 * hash route, or `persona` in localStorage `sw.demo.electricity` (`view` | `bills_only` | `full`, the billing mock's control).
 */
import { can, canAnywhere, isApi, onSession } from '../api/session';
import { customersOn } from '../customer-card/switch';
import { tr } from '../i18n/msg/electricity';
import { anyPageOpen } from '../shell/page-gate';

export interface EnergyAccess {
  view: boolean;
  bills: boolean;
  manage: boolean;
  system: boolean;
  accounts: boolean;
  keeps: boolean;
  prices: boolean;
  /** the permission of the bills itself: says that days stay without a bill (BILL-DRAFT-CLEANUP-2800) */
  settles: boolean;
}

/** Whether a bill can be prepared for an account: the account and its amounts both. */
export const mayDraft = (a: { manage: boolean; keeps: boolean; bills: boolean }): boolean => a.manage || (a.keeps && a.bills);

/** The two permissions of the role "customer management" (CUSTOMER-ROLE-2800), for the electricity and the water alike. */
export const CUSTOMERS_MANAGE = 'customers.manage';
export const CUSTOMERS_BILLS = 'customers.bills';
/** Whether this person holds one of them. While the customers are switched off they open nothing (services/customer_rights.instead). */
export const holdsCustomers = (permission: string): boolean => customersOn() && canAnywhere(permission);

export const ENERGY_PERMISSIONS = ['energy.view', 'energy.bills', 'energy.manage'] as const;
type EnergyPermission = (typeof ENERGY_PERMISSIONS)[number];

/** Hebrew labels of the electricity permissions: the fallback while the server's role catalogue carries none of its own. */
export const ENERGY_PERMISSION_LABELS: Record<EnergyPermission, string> = {
  'energy.view': tr('צפייה במונים ובצריכה'),
  'energy.bills': tr('חשבונות: סכומים, לקוחות, הפקה וביטול'),
  'energy.manage': tr('ניהול מונים, קבוצות מונים, לקוחות ומחירים'),
};

/** The label of any permission id when it is an energy one (undefined otherwise), for label lookups keyed by a plain string. */
export const energyPermissionLabel = (id: string): string | undefined => (ENERGY_PERMISSION_LABELS as Record<string, string>)[id];

function demoPersona(): 'full' | 'view' | 'bills_only' {
  if (typeof window === 'undefined') return 'full';
  if (/[?&]perm=view\b/.test(window.location.hash)) return 'view';
  try {
    const p = (JSON.parse(localStorage.getItem('sw.demo.electricity') || '{}') as { persona?: string }).persona;
    return p === 'view' || p === 'bills_only' ? p : 'full';
  } catch {
    return 'full';
  }
}

export function energyAccess(): EnergyAccess {
  if (!isApi()) {
    const p = demoPersona();
    return { view: true, bills: p !== 'view', manage: p === 'full', system: p === 'full', accounts: true, keeps: p === 'full', prices: p !== 'view', settles: p !== 'view' };
  }
  const [view, manage, bills] = [canAnywhere('energy.view'), canAnywhere('energy.manage'), canAnywhere('energy.bills')];
  const [keeps, amounts] = [holdsCustomers(CUSTOMERS_MANAGE), holdsCustomers(CUSTOMERS_BILLS)];
  return { view, bills: bills || amounts, manage, system: canAnywhere('system.configure'), accounts: view || keeps || amounts, keeps: manage || keeps, prices: bills || manage, settles: can('energy.bills') };
}

/** BILLS-PAGE-ACCESS-2800: is one of the pages open that show the bills of this medium? The rule of the bills' own routes on the server
 * (page_routes.json: /energy/bills, /infra/water/bills); always for whoever's pages are not limited. */
export const billsOpen = (medium: 'electricity' | 'water' = 'electricity'): boolean =>
  anyPageOpen(...['accounts', 'bills', 'customers'].map((p) => `#/infra/${medium}/${p}`));

/** The caller's access where the bills are shown beside something else (a customer's card, the residents): with all those pages closed to him
 * it is the one of whoever has no bills, as the server answers there (services/customers.py Reach.holds). */
export function billsAccess(): EnergyAccess {
  const a = energyAccess();
  return billsOpen() ? a : { ...a, bills: false, manage: false, accounts: false, keeps: false };
}

/** Calls `fn` now and whenever the session (and so the permissions) changes. Returns the stop function. */
export function onEnergyAccess(fn: (a: EnergyAccess) => void): () => void {
  return onSession(() => fn(energyAccess()));
}
