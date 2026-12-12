import { AREA_TABS, HANDOVER_TAB_HREF, visibleTabs, type Can } from './nav';

/**
 * SITE-HANDOVER-TABS-2640 (lead decision 13.12, per owner rule 402): "מוכנות ההתקנה" and "דוח מסירה ופנקס ציוד" are the two tabs of ONE
 * settings row, "מוכנות ומסירה" (`#/system/readiness`, `?tab=handover` for the second), so the "תחזוקה ואבחון" group stays 9 rows and
 * keeps its room for 8 more (SETTINGS-NAV-ROOM-2610). The shell keeps both settings tabs of `AREA_TABS.system` (`readiness`:
 * system.configure; `handover`: reports.handover or system.configure) - they decide which of the two tabs a person is offered, and an
 * installation can still hide either in its tab settings. `#/system/handover` stays an address: it lands on the handover tab
 * (`legacyRedirect`), so links in notes and documents keep working.
 *
 * No words here: the shell decides the tab with this module, and the dictionaries stay in the screens' chunks.
 */
export type ReadinessTab = 'readiness' | 'handover';

export const READINESS_HREF = '#/system/readiness';
/** The handover tab of the readiness row (the address the settings search, the readiness card and the redirect lead to). */
export { HANDOVER_TAB_HREF };

/** The tabs of the row this person is offered, in their order: the shell's own visibility of the two settings tabs (the permissions, and
 * with a backend the installation's hidden tabs). Without a backend (the demo) both. */
export function offeredReadinessTabs(api: boolean, can?: Can): ReadinessTab[] {
  const ids = new Set(visibleTabs(AREA_TABS.system, api, api ? can : undefined).map((t) => t.id));
  return (['readiness', 'handover'] as const).filter((t) => ids.has(t));
}

/** The tab the address opens: `?tab=handover` when offered, else the readiness tab when offered, else the one offered (a site
 * administrator holds the report right but not system.configure: the row opens straight on the handover tab). */
export function readinessTabOf(param: string | null, offered: readonly ReadinessTab[]): ReadinessTab {
  if (param === 'handover' && offered.includes('handover')) return 'handover';
  if (offered.includes('readiness')) return 'readiness';
  return offered[0] ?? 'readiness';
}
