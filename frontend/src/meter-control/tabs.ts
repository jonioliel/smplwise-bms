/**
 * METER-CONTROL-2780: the two tab rows of the meter control page - its views, and the parts of a meter's page - and the menus on its screens, by the
 * one tab mechanism of the product: the sections `infra.electricity.control` and `infra.electricity.meter` of `ui.tabs` give the order, the hidden
 * entries and the bar's style (shell/nav.ts); the tab group `area` gives the mode (tabs, hybrid, dropdown) and the look of every menu
 * (shell/tabs-mode.ts). What an entry holds is in tab-items.ts.
 */
import { html, nothing, type TemplateResult } from 'lit';
import '../components/sw-dropdown';
import '../components/sw-tabs';
import type { DropdownItem } from '../components/sw-dropdown';
import type { IconName } from '../components/sw-icon';
import type { TabItem } from '../components/sw-tabs';
import { onTabsConfig, tabStyleOf } from '../shell/nav';
import { infraPagesAsChip } from '../shell/infra-pages';
import { TabsModeController } from '../shell/tabs-mode';
import type { Section } from './tab-items';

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
