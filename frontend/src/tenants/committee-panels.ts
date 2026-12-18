/**
 * TENANTS-COMMITTEE-SCREEN-2740: the registry of the third column of the "committee and permissions" tab (design
 * docs/changes/CR-TENANTS-1B-2740.md section 9, step 3: "items the committee may change"). This row draws the column and its empty
 * state ("no exposed items"); row TENANTS-COMMITTEE-SCHEDULES-2740 registers its panel here (one call from its own module), so it never
 * edits the screen itself. Kept decorator-free: the unit tests run it in Node.
 */

/** One panel of the column: a custom element drawn with the shown building (`building-id` attribute) once its module is loaded. */
export interface CommitteePanel {
  /** a stable id (the panel's `data-committee-panel` hook) */
  id: string;
  /** the panel's custom element */
  tag: string;
  /** lower first */
  order: number;
  load: () => Promise<unknown>;
  /** shown only to a holder of one of these on the building (`expose`, `approve`, `manage`); empty: every caller of the screen */
  need?: readonly ('manage' | 'expose' | 'approve')[];
}

const PANELS = new Map<string, CommitteePanel>();

/** Add a panel (a second registration of the same id replaces the first: a module loaded twice in a test changes nothing). */
export function registerCommitteePanel(panel: CommitteePanel): void {
  PANELS.set(panel.id, panel);
}

/** The panels this caller may see on the shown building, in order. */
export function committeePanels(can: Readonly<Record<'manage' | 'expose' | 'approve', boolean>>): CommitteePanel[] {
  return [...PANELS.values()]
    .filter((p) => !p.need?.length || p.need.some((n) => can[n]))
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}

/** Tests only: forget every registered panel. */
export function resetCommitteePanels(): void {
  PANELS.clear();
}
