/**
 * METER-CONTROL-2780: the two tab rows of the meter control page - its views, and the parts of a meter's page - and the menus on its screens, by the
 * one tab mechanism of the product: the sections `infra.electricity.control` and `infra.electricity.meter` of `ui.tabs` give the order, the hidden
 * entries and the bar's style (shell/nav.ts); the tab group `area` gives the mode (tabs, hybrid, dropdown) and the look of every menu
 * (shell/tabs-mode.ts). What an entry holds is decided here once, for the screen and for the tests.
 */
import { html, nothing, type TemplateResult } from 'lit';
import '../components/sw-dropdown';
import '../components/sw-tabs';
import type { DropdownItem } from '../components/sw-dropdown';
import type { IconName } from '../components/sw-icon';
import type { TabItem } from '../components/sw-tabs';
import { mt } from '../i18n/meter-control';
import { INFRA_CONTROL_VIEWS, INFRA_METER_PARTS, configureTabs, onTabsConfig, tabStyleOf } from '../shell/nav';
import { infraPagesAsChip } from '../shell/infra-pages';
import { TabsModeController } from '../shell/tabs-mode';

export type Layout = 'wide' | 'mid' | 'phone';
type Section = 'infra.electricity.control' | 'infra.electricity.meter';

/** The configured entries of a row. The one on the screen stays in it even when it is hidden (a saved link), as in the settings' rows. */
function offered(section: Section, all: readonly TabItem[], asked: string | null): { items: TabItem[]; at: string } {
  const items = configureTabs(section, [...all]);
  const here = all.find((t) => t.id === asked);
  return { items: here && !items.includes(here) ? [...items, here] : items, at: (here ?? items[0])?.id ?? '' };
}

/** The views on offer, and the one an address asks for: `view`, else the first of the row. */
export const viewsOf = (params: URLSearchParams): { items: TabItem[]; at: string } => offered('infra.electricity.control', INFRA_CONTROL_VIEWS, params.get('view'));

/** What stands together on one screen of a meter's page: a desktop shows the five parts on two screens, a tablet on three, a phone one by one. */
const SCREENS: Record<Layout, readonly { parts: readonly string[]; name?: () => string }[]> = {
  wide: [{ parts: ['now', 'charts', 'use'], name: () => mt('view_live') }, { parts: ['readings', 'manage'], name: () => mt('view_care') }],
  mid: [{ parts: ['now'] }, { parts: ['charts', 'use'], name: () => mt('mid_charts') }, { parts: ['readings', 'manage'], name: () => mt('view_care') }],
  phone: INFRA_METER_PARTS.map((p) => ({ parts: [p.id] })),
};
export interface PartTab extends TabItem {
  /** The parts this entry shows, in the configured order. */
  parts: string[];
}

/** The part an address asks for: `part`, else the first of the row. */
export const partOf = (params: URLSearchParams): string => offered('infra.electricity.meter', INFRA_METER_PARTS, params.get('part')).at;

/** The entries of a meter's page in this layout, and the one on the screen. Parts that share a screen are one entry, at the place of the first. */
export function partsOf(params: URLSearchParams, layout: Layout): { items: PartTab[]; at: PartTab } {
  const { items: parts, at } = offered('infra.electricity.meter', INFRA_METER_PARTS, params.get('part'));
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

interface Bar {
  section: Section;
  label: string;
  items: readonly TabItem[];
  at: string;
  phone: boolean;
  /** An entry without an address of its own (the parts keep the words of the page). */
  pick?: (id: string) => void;
}
interface Menu {
  label: string;
  items: readonly DropdownItem[];
  value: string;
  pick: (id: string) => void;
  /** The sign of the capsule look (the other looks of a menu have none). */
  icon: IconName;
  /** A menu that adds something: always empty, its name and its sign on the button. */
  add?: boolean;
}

/** Draws the rows and the menus of a host as the settings say now, and draws them again when the settings change. */
export class TabRows extends TabsModeController {
  private off?: () => void;
  constructor(private readonly owner: ConstructorParameters<typeof TabsModeController>[0]) {
    super(owner, 'area');
  }
  hostConnected(): void {
    super.hostConnected();
    this.off = onTabsConfig(() => this.owner.requestUpdate());
  }
  hostDisconnected(): void {
    super.hostDisconnected();
    this.off?.();
  }

  /** Whether a row of `n` entries is one menu now. */
  asMenu(n: number): boolean {
    return infraPagesAsChip(this.value, n);
  }

  bar({ section, label, items, at, phone, pick }: Bar): TemplateResult | typeof nothing {
    if (items.length < 2) return nothing;
    const { variant, adaptive } = this.props(tabStyleOf(section));
    return html`<sw-tabs data-mc-tabs=${section} .items=${[...items]} .active=${at} .variant=${variant} ?adaptive=${adaptive} group-label=${label} fill=${phone ? 'always' : nothing} ?block=${phone} ?short-labels=${phone}
      dd-style=${this.ddStyle} dd-size=${this.ddSize} dd-ring=${this.ddRing} dd-panel=${this.ddPanel} @change=${(e: CustomEvent<{ id: string }>) => pick?.(e.detail.id)}></sw-tabs>`;
  }

  menu({ label, items, value, pick, icon, add }: Menu): TemplateResult {
    return html`<sw-dropdown label=${label} placeholder=${add ? label : nothing} icon=${add || this.ddStyle === 'capsule' ? icon : nothing} .items=${[...items]} .value=${value} dd-style=${this.ddStyle} dd-size=${this.ddSize} dd-ring=${this.ddRing} dd-panel=${this.ddPanel}
      @change=${(e: CustomEvent<{ id: string }>) => pick(e.detail.id)}></sw-dropdown>`;
  }
}
