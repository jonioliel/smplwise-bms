import { html, nothing, type TemplateResult } from 'lit';
import '../components/sw-tabs';
import type { TabItem } from '../components/sw-tabs';
import { canNav, isApi } from '../api/session';
import { HANDOVER_TAB_HREF, READINESS_HREF, offeredReadinessTabs, type ReadinessTab } from '../shell/readiness-route';
import { hot } from '../i18n/handover';

/**
 * SITE-HANDOVER-TABS-2640 (lead decision 13.12, per owner rule 402): the tab strip of הגדרות › מוכנות ומסירה, drawn by both of its screens
 * (`<system-readiness>`, `<system-handover>`) right under the page header, the way the calendars settings draw theirs: "מוכנות ההתקנה" and
 * "דוח מסירה ופנקס ציוד" (on a phone "מוכנות" / "מסירה"). With only one tab offered (a site administrator holds the report right, not
 * system.configure) there is no strip and the page keeps that screen's own title.
 */

/** The tabs this person is offered right now (the shell's rule; the demo offers both). */
export function readinessTabsOffered(): ReadinessTab[] {
  return offeredReadinessTabs(isApi(), canNav);
}

/** The page heading: the row's name over the two tabs, or the one screen's own title. */
export function readinessHeading(offered: readonly ReadinessTab[], own: string): string {
  return offered.length > 1 ? hot('navRow') : own;
}

function readinessTabItems(offered: readonly ReadinessTab[]): TabItem[] {
  const all: Record<ReadinessTab, TabItem> = {
    readiness: { id: 'readiness', label: hot('tabReadiness'), short: hot('tabReadinessShort'), href: READINESS_HREF, attrs: { 'data-readiness-tab': 'readiness' } },
    handover: { id: 'handover', label: hot('title'), short: hot('tabHandoverShort'), href: HANDOVER_TAB_HREF, attrs: { 'data-readiness-tab': 'handover' } },
  };
  return offered.map((t) => all[t]);
}

/** The strip, or nothing with fewer than two tabs. `phone`: the short labels. */
export function readinessTabStrip(active: ReadinessTab, offered: readonly ReadinessTab[], phone: boolean): TemplateResult | typeof nothing {
  if (offered.length < 2) return nothing;
  return html`<sw-tabs class="rtabs" variant="underline" group-label=${hot('navRow')} data-readiness-tabs ?short-labels=${phone}
    .items=${readinessTabItems(offered)} .active=${active}></sw-tabs>`;
}
