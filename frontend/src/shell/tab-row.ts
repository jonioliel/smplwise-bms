/**
 * ELEC-ONE-PLACE-2780: a row of tabs inside a page, by the one tab mechanism of the product. Its section of `ui.tabs` gives the order, the hidden
 * entries and the look of the bar (shell/nav.ts); the tab group gives the mode (tabs, hybrid, dropdown) and the look of the menu
 * (shell/tabs-mode.ts). The host is drawn again when either changes.
 */
import { html, nothing, type TemplateResult } from 'lit';
import '../components/sw-tabs';
import type { TabItem } from '../components/sw-tabs';
import { configureTabs, onTabsConfig, tabStyleOf } from './nav';
import { TabsModeController } from './tabs-mode';

interface TabRow {
  /** The row's section in TAB_SECTIONS. */
  section: string;
  /** The accessible name of the row. */
  label: string;
  /** The entries this person may open, each with its address. */
  items: readonly TabItem[];
  at: string;
  /** The id of the element that shows the chosen entry, for entries that are parts of one page (`panel` of sw-tabs). */
  panel?: string;
}

export class TabRowController extends TabsModeController {
  private off?: () => void;
  constructor(private readonly owner: ConstructorParameters<typeof TabsModeController>[0], group: ConstructorParameters<typeof TabsModeController>[1]) {
    super(owner, group);
  }
  hostConnected(): void {
    super.hostConnected();
    this.off = onTabsConfig(() => this.owner.requestUpdate());
  }
  hostDisconnected(): void {
    super.hostDisconnected();
    this.off?.();
  }

  /** The row as the settings say now. The entry on the screen stays in it even when it is hidden (a saved link). */
  row({ section, label, items, at, panel = '' }: TabRow): TemplateResult | typeof nothing {
    const kept = configureTabs(section, [...items]);
    const here = items.find((t) => t.id === at);
    const shown = here && !kept.includes(here) ? [...kept, here] : kept;
    if (!shown.length) return nothing;
    const { variant, adaptive } = this.props(tabStyleOf(section));
    return html`<sw-tabs data-tab-row=${section} style="align-self:flex-start" .items=${shown} .active=${at} .variant=${variant} ?adaptive=${adaptive} group-label=${label} panel=${panel}
      dd-style=${this.ddStyle} dd-size=${this.ddSize} dd-ring=${this.ddRing} dd-panel=${this.ddPanel}></sw-tabs>`;
  }
}
