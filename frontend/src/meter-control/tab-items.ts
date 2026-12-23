/**
 * METER-CONTROL-2780: what the two tab rows of the meter control page hold - its views, and the parts of a meter's page - by the settings of the
 * tabs (shell/nav.ts). No drawing here, so the tests read it without a page; tabs.ts draws the rows.
 */
import type { TabItem } from '../components/sw-tabs';
import { mt } from '../i18n/meter-control';
import { INFRA_CONTROL_HREF, INFRA_CONTROL_VIEWS, INFRA_METER_PARTS, configureTabs } from '../shell/nav';

export type Layout = 'wide' | 'mid' | 'phone';
export type Section = 'infra.electricity.control' | 'infra.electricity.meter';

/** The configured entries of a row. The one on the screen stays in it even when it is hidden (a saved link), as in the settings' rows. */
function offered(section: Section, all: readonly TabItem[], asked: string | null): { items: TabItem[]; at: string } {
  const items = configureTabs(section, [...all]);
  const here = all.find((t) => t.id === asked);
  return { items: here && !items.includes(here) ? [...items, here] : items, at: (here ?? items[0])?.id ?? '' };
}

/** The views on offer, and the one an address asks for: `view`, else the first of the row. */
export function viewsOf(params: URLSearchParams): { items: TabItem[]; at: string } {
  const { items, at } = offered('infra.electricity.control', INFRA_CONTROL_VIEWS, params.get('view'));
  return { items: items.map((t) => ({ ...t, href: `${INFRA_CONTROL_HREF}?view=${t.id}` })), at };
}

/** What stands together on one screen of a meter's page: a desktop shows the five parts on two screens, a tablet on three, a phone one by one. */
const SCREENS: Record<Layout, readonly { parts: readonly string[]; name?: () => string }[]> = {
  wide: [{ parts: ['now', 'charts', 'use'], name: () => mt('view_live') }, { parts: ['readings', 'manage'], name: () => mt('view_care') }],
  mid: [{ parts: ['now'] }, { parts: ['charts', 'use'], name: () => mt('mid_charts') }, { parts: ['readings', 'manage'], name: () => mt('view_care') }],
  phone: INFRA_METER_PARTS.map((p) => ({ parts: [p.id] })),
};
interface PartTab extends TabItem {
  /** The parts this entry shows, in the configured order. */
  parts: string[];
}

/** The part an address asks for: `part`, else the first of the row. */
export const partOf = (params: URLSearchParams): string => offered('infra.electricity.meter', INFRA_METER_PARTS, params.get('part')).at;

/** The entries of a meter's page in this layout, and the one on the screen. Parts that share a screen are one entry, at the place of the first.
 * `only`: a page that has some of the parts (VIRTUAL-METER-UI-2810: a virtual meter has no counter to read and nothing to replace). */
export function partsOf(params: URLSearchParams, layout: Layout, only?: readonly string[]): { items: PartTab[]; at: PartTab } {
  const { items: parts, at } = offered('infra.electricity.meter', only ? INFRA_METER_PARTS.filter((p) => only.includes(p.id)) : INFRA_METER_PARTS, params.get('part'));
  const items: PartTab[] = [];
  for (const screen of SCREENS[layout]) {
    const mine = parts.filter((p) => screen.parts.includes(p.id));
    const first = mine[0];
    if (!first) continue;
    const whole = mine.length > 1 && mine.length === screen.parts.length && screen.name;
    items.push({ ...first, ...(mine.length > 1 ? { label: whole ? whole() : mine.map((p) => p.label).join(', '), short: undefined } : {}), parts: mine.map((p) => p.id), attrs: { 'data-part': first.id } });
  }
  items.sort((a, b) => parts.findIndex((p) => p.id === a.id) - parts.findIndex((p) => p.id === b.id));
  return { items, at: items.find((t) => t.parts.includes(at)) ?? (items[0] as PartTab) };
}
