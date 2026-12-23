import { LitElement, css, html, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-button';
import { loadTree, type CatalogTree } from '../api/catalog';
import type { ConnectPlaces } from '../api/electricity-connect';
import { canAnywhere, isApi } from '../api/session';
import { tr } from '../i18n/msg/electricity';
import { tenantsWord } from '../i18n/tenants';
import { canOpen } from '../shell/can-open';
import { PhoneWidth } from '../shell/phone';
import { goAndComeBack } from '../shell/way-back';
import { tenantsAreaLabel, tenantsKind, tenantsModuleOn } from '../tenants/shell';
import { elecCss } from './styles';

const SITES = '#/explore/sites';

/**
 * METER-PLACE-EMPTY-2790: why the list of places of a meter is short, and the way to the screen that adds what is missing. Shared by the place
 * of one meter (meter-card.ts) and the wizard that connects several (connect-wizard.ts). A full list draws nothing.
 * Fires `leave` right before the way out, so its host can keep what was typed. `back` = the words of the button that leads back.
 */
@customElement('elec-place-gap')
export class ElecPlaceGap extends LitElement {
  @property({ attribute: false }) places: Pick<ConnectPlaces, 'floors' | 'units'> | null = null;
  @property() back = '';
  /** The sites and buildings, asked only without a floor and by who may add one; null = they did not load. */
  @state() private tree: CatalogTree | null | undefined = undefined;
  private readonly phone = new PhoneWidth(this);

  static styles = [
    elecCss,
    css`
      :host {
        display: block;
      }
      .alert {
        flex-wrap: wrap;
        align-items: center;
        gap: var(--sw-s-2) var(--sw-s-3);
      }
      .alert > div {
        flex: 1 1 calc(var(--sw-s-10) * 5);
      }
    `,
  ];

  private get empty(): boolean {
    return !!this.places && !this.places.floors.length;
  }

  /** The server decides again; here only who has no way to add a floor is not sent to a screen he cannot use. */
  private get mayAdd(): boolean {
    return !isApi() || (canOpen(SITES) && (canAnywhere('site.content.configure') || canAnywhere('system.configure')));
  }

  protected willUpdate(changed: PropertyValues<this>) {
    if (!changed.has('places') || !this.empty || !this.mayAdd || this.tree) return;
    void loadTree().then((t) => (this.tree = t), () => (this.tree = null));
  }

  private go(address: string) {
    this.dispatchEvent(new CustomEvent('leave'));
    goAndComeBack(address, this.back);
  }

  private renderNoFloors() {
    const line = (text: string, address = '', button = '') =>
      html`<div class="alert info" role="status" data-place-gap><div>${tr('עוד לא הוגדרו קומות.')} ${text}</div>${address ? html`<sw-button size="sm" data-place-gap-go @click=${() => this.go(address)}>${button}</sw-button>` : nothing}</div>`;
    if (!this.mayAdd) return line(tr('כדי להוסיף אותן יש לפנות למנהל המערכת.'));
    if (this.phone.restricted('structure')) return line(tr('הוספת קומות זמינה במחשב.'));
    if (this.tree === undefined) return nothing;
    const building = this.tree?.sites.flatMap((s) => s.buildings ?? [])[0];
    if (this.tree && !building) return line(tr('מתחילים מאתר, אחריו מבנה ואחריו קומה. לקומה לא צריך תוכנית.'), SITES, tr('אתרים ומבנים'));
    return line(tr('אחרי שמוסיפים קומה, היא תופיע כאן. לקומה לא צריך תוכנית.'), building ? `#/explore/buildings/${building.id}/floors` : SITES, tr('הוספת קומות'));
  }

  render() {
    if (this.empty) return this.renderNoFloors();
    if (!this.places || this.places.units.length) return nothing;
    const text = !tenantsModuleOn()
      ? tr('אין כאן יחידות, כי המודול "{module}" כבוי.', { module: tenantsAreaLabel() })
      : canAnywhere('tenants.view')
        ? tr('עוד לא הוגדרו יחידות. מוסיפים אותן ב"{module}", בלשונית "{tab}".', { module: tenantsAreaLabel(), tab: tenantsWord('structure', tenantsKind()) })
        : tr('יחידות מוצגות כאן רק למי שמורשה לראות את הדיירים.');
    return html`<div class="mut" data-place-gap>${text}</div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'elec-place-gap': ElecPlaceGap;
  }
}
