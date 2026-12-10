/**
 * How many cameras the live wall shows (LV1, owner request 2026-10-05). The ladder is a fixed set of steps cut off at the number of
 * cameras the user may see on the wall (every recorder, camera scope and disabled recorders already applied by the caller), plus a
 * final "all" option. Pure logic: unit-tested without a page.
 */
// CAMWALL-FILL-2620 (owner 10.12, "אי אפשר לבחור ביותר מ־48 מצלמות במסך"): 56 joins the ladder (7 x 8 / 8 x 7), between 48 and 64
export const COUNT_STEPS: readonly number[] = [1, 2, 4, 6, 8, 9, 12, 16, 20, 25, 32, 40, 48, 56, 64, 80, 100];
/** The stored / in-memory value of "all". */
export const COUNT_ALL = 9999;
export const COUNT_ALL_ID = 'all';

/** Steps strictly below the total: the total itself is what "all" means. An unknown / zero total offers no numeric step. */
export function countLadder(total: number): number[] {
  return COUNT_STEPS.filter((n) => n < total);
}

/** The option id the dropdown / buttons mark as chosen: a ladder step, or "all" when the choice is the whole wall or more. */
export function countChoiceId(count: number, total: number): string {
  if (count >= total || count === COUNT_ALL || !countLadder(total).includes(count)) return COUNT_ALL_ID;
  return String(count);
}

/** How many tiles to render: the chosen count capped by what exists. */
export function effectiveCount(count: number, total: number): number {
  return Math.max(1, Math.min(count === COUNT_ALL ? total : count, Math.max(total, 1)));
}

export function parseCountId(id: string): number {
  return id === COUNT_ALL_ID ? COUNT_ALL : Number(id) || 0;
}

/** A persisted value (this browser's last choice, or the installation default) back to a count; 0 = not usable. */
export function parseStoredCount(raw: string | null | undefined): number {
  if (raw === COUNT_ALL_ID) return COUNT_ALL;
  const n = Number(raw ?? 0);
  return COUNT_STEPS.includes(n) ? n : 0;
}

export const storeCount = (n: number): string => (n === COUNT_ALL ? COUNT_ALL_ID : String(n));

/** CAMWALL-SCALE-2590 (owner 08.12): up to 8 columns - an 8 x 6 page of 48 tiles on a large TV. */
export const COLUMN_CHOICES: readonly number[] = [0, 1, 2, 3, 4, 5, 6, 7, 8];

/** CAMWALL-FILL-2620 (owner 10.12): the per-page steps offered ABOVE the page maximum (`ui.wall_layout_max`, 48 by default) while the page's
 * live budget covers them - the footer's "מכסת זרמים" (wall-paging.ts wallPageMax). Never above 64 (`media.wall_live_per_page` le 64). */
export const BUDGET_STEPS: readonly number[] = [56, 64];

/** The largest per-page choice: the page maximum, raised to the largest BUDGET_STEPS step the live budget covers (the budget of 64 of the
 * owner's site: 64). A budget under 56 (the remote channel's 16, a site that kept 16 live streams) leaves the page maximum as it is. */
export function budgetPageMax(max: number, liveBudget: number): number {
  let m = max;
  for (const s of BUDGET_STEPS) if (s > m && s <= liveBudget) m = s;
  return m;
}

/** CAMWALL-SCALE-2590: the per-page choices under the page maximum (`ui.wall_layout_max`, a ladder step). "all" is offered only while every
 * camera fits one page; above it the maximum itself is the largest choice and the cameras page. CAMWALL-FILL-2620: `extraMax`
 * (budgetPageMax) adds the ladder steps above the maximum up to it - and stops at the first one that holds every camera (63 cameras: 56 and
 * 64). "all" keeps its meaning (every camera while they fit the page maximum, else pages of the maximum): a stored "all" is never read as
 * a bigger page than before. */
export function pageChoices(total: number, max: number, extraMax = max): { steps: number[]; all: boolean } {
  const steps = countLadder(total).filter((n) => n <= max);
  if (total > max && !steps.includes(max)) steps.push(max);
  if (total > max) {
    for (const s of COUNT_STEPS) {
      if (s <= max || s > extraMax) continue;
      steps.push(s);
      if (s >= total) break;
    }
  }
  return { steps, all: total <= max };
}

/** The option the per-page dropdown marks: as countChoiceId while all cameras fit one page, else the choice capped at the largest step offered
 * (a stored 64 where the budget now offers 56 marks 56 - and pageSize shows 56; nothing is written back). */
export function pageChoiceId(count: number, total: number, max: number, extraMax = max): string {
  if (total <= max) return countChoiceId(count, total);
  const { steps } = pageChoices(total, max, extraMax);
  const want = count === COUNT_ALL ? max : Math.min(count, extraMax);
  return String(steps.find((s) => s >= want) ?? steps[steps.length - 1] ?? max);
}

/** Tiles a page shows: the choice capped by what exists and by the page maximum - "all" by the page maximum itself, a number (56, 64) by
 * `extraMax` (CAMWALL-FILL-2620). */
export const pageSize = (count: number, total: number, max: number, extraMax = max): number =>
  count === COUNT_ALL ? Math.min(Math.max(total, 1), Math.max(1, max)) : Math.min(effectiveCount(count, total), Math.max(1, extraMax, max));

/** Review 08.12: the per-page count a saved view uses on the wall - a choice made for it in this visit (never stored: the browser's own
 * count belongs to "all cameras"), else the view's own cols x rows, else every camera (capped by the page maximum where it is used). */
export function viewCount(choice: number, cols: number, rows: number): number {
  if (choice > 0) return choice;
  return cols > 0 && rows > 0 ? cols * rows : COUNT_ALL;
}
