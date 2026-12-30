import { expect, type Locator, type Page, type TestInfo } from '@playwright/test';
import type { SkinId } from '../src/design/skins';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Shared helpers of the electricity (accounts / bills / customers / billing settings) specs of pilot/elec-ui-bills: the harness page, the demo
// controls of the mock layer (localStorage `sw.demo.electricity`), screenshots into docs/design/evidence/electricity-ui-bills/ (fake data only).
const HERE = path.dirname(fileURLToPath(import.meta.url));
export const EVIDENCE = path.resolve(HERE, '..', '..', 'docs', 'design', 'evidence', 'electricity-ui-bills');
export const HARNESS = '/tests/electricity-harness/index.html';
export const EL = '/infra/electricity';

export interface Ctl {
  persona?: 'full' | 'view' | 'bills_only';
  /** RESIDENT-BILLS-UI-2800: the installation has residents and customer cards (read by the harness page) */
  resident_bills?: boolean;
  empty?: boolean;
  fail?: string;
  /** BILL-FAIL-SHOWN-2820: in how many accounts the automatic bill was not made; the account whose status does not load */
  not_made?: number;
  /** BILL-DAYS-NOT-BILLED-2820: how many groups have days on no bill; and those of the group a1 */
  unbilled?: number;
  days_lost?: 'before';
  status_fail?: string;
  pdf_failed?: boolean;
  pdf_error?: string;
  create_error?: string;
  latency?: number;
  /** EL5: account a4 bills on a time-of-use tariff */
  tou?: boolean;
  /** BILL-start-reading: the draft's meters lack a plain opening reading */
  opening?: boolean;
  /** METERS-RATIO-2790: the draft's meters have a transformer ratio */
  ratio?: boolean;
  /** BILL-SAME-DAYS-WARN-2800: what the server says about the draft b101 (`race`: only when it is issued) */
  sameDays?: 'one' | 'many' | 'multiplied' | 'race' | 'readings' | 'caughtUp' | 'caughtUpBoth' | 'caughtUpTold' | 'caughtUpHidden' | 'stoodStill' | 'both' | 'unchecked' | 'lowLimit' | 'silent' | 'silentTold' | 'openedLate' | 'small' | 'previous' | 'quiet' | 'midnight' | 'midnightHidden' | 'midnightWorst' | 'climb' | 'climbSent' | 'payment' | 'part';
  /** WATER-BILLS-200-2820: this many older bills, a month each */
  history?: number;
  /** BILL-NO-PAY-DETAILS-2830: nobody wrote how to pay */
  payMissing?: boolean;
}
export interface Opts {
  skin?: SkinId;
  scheme?: 'light' | 'dark';
  ctl?: Ctl;
}

/** Opens a hash route in the harness. `route` starts with `/` (for example `/infra/electricity/accounts`). */
export async function open(page: Page, route: string, o: Opts = {}): Promise<void> {
  await page.addInitScript((ctl) => {
    try {
      localStorage.setItem('sw.demo.electricity', JSON.stringify(ctl));
    } catch {
      /* storage unavailable */
    }
  }, o.ctl ?? {});
  const q = new URLSearchParams({ skin: o.skin ?? 'classic', scheme: o.scheme ?? 'light' });
  await page.goto('about:blank');
  await page.goto(`${HARNESS}?${q}#${route}`);
  await page.waitForSelector('[data-harness]');
  await page.evaluate(() => document.fonts.ready);
}

/** Waits for a screen root (`data-elec`) to leave its loading state and returns it. */
export async function screen(page: Page, name: string, state = 'ready'): Promise<Locator> {
  const root = page.locator(`[data-elec="${name}"]`).first();
  await expect(root).toHaveAttribute('data-state', state, { timeout: 20_000 });
  return root;
}

export async function shot(page: Page, info: TestInfo, name: string, o: { full?: boolean } = {}): Promise<void> {
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(EVIDENCE, `${name}-${info.project.name}.png`), fullPage: o.full ?? true });
}

/** No horizontal page overflow (RTL layouts must not scroll sideways). */
export async function noOverflow(page: Page): Promise<void> {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(over, 'horizontal overflow of the page').toBeLessThanOrEqual(1);
}

/** Collects page errors and console errors; call `.expectNone()` at the end of a test. */
export function watchErrors(page: Page): { expectNone: () => void } {
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource|favicon|\/api\//.test(m.text())) errs.push(m.text());
  });
  return { expectNone: () => expect(errs, 'page / console errors').toEqual([]) };
}

/** ISSUE-DIALOG-EN-2850: a press without a reason issues nothing, and the field is marked. That the press also goes to the field is in unit-issue-reason-2850.spec.ts. */
export async function notWithoutReason(page: Page, dialog: Locator): Promise<void> {
  await dialog.locator('[data-confirm]').click();
  await expect(dialog.locator('[data-issue-reason]')).toHaveAttribute('aria-invalid', 'true');
  await expect(dialog.locator('[data-issue-reason-error]')).toBeVisible();
  await expect(dialog.locator('[data-confirm]')).toBeVisible();
  await expect(page.locator('[data-elec="bill"]')).toHaveAttribute('data-bill-state', 'draft');
}

export const phone = (info: TestInfo): boolean => info.project.name === 'mobile';

/** Clicks a visually hidden control (the radio / checkbox of a row, opacity 0) the way a tap on its row does, whatever the viewport. */
export const tap = (l: Locator): Promise<void> => l.evaluate((e) => (e as HTMLElement).click());
