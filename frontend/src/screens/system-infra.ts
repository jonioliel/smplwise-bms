import { LitElement, html, css } from 'lit';
import { html as shtml, unsafeStatic } from 'lit/static-html.js';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-tabs';
import '../components/sw-state-panel';
import type { TabItem } from '../components/sw-tabs';
import type { RouteState } from '../router';
import { energyAccess, onEnergyAccess, type EnergyAccess } from '../electricity/access';
import { generatorAccess } from '../generator/access';
import '../generator/gen-settings'; // CR-031: הגדרות › תשתיות › גנרטור
import { elevatorsAccess } from '../elevators/access';
import '../elevators/elevator-settings'; // CR-INFRA-ELEVATORS: הגדרות › תשתיות › מעליות
import '../screens/insights-settings'; // CR-INSIGHT215: הגדרות › תשתיות › תובנות ודוחות
import { temperatureAccess } from '../temperature/access';
import { insightsAccess } from '../insights/access';
import '../temperature/temp-settings'; // CR-INFRA-TEMPERATURE 2.9.1: הגדרות › תשתיות › טמפרטורות
import '../maintenance/settings'; // CR-MAINT215 slice 2: הגדרות › תשתיות › תחזוקה ובקרה
import { mt } from '../i18n/maintenance';
import { mt as meterText } from '../i18n/meter-control';
import { tr } from '../i18n/msg/system-b';
import { SkinController } from '../design/skin';
import { bubbleChrome } from '../styles/bubble-chrome';

// the sections register themselves (`screens/electricity/settings-*.ts`); see docs/architecture/ELECTRICITY_UI_SHELL.md
import.meta.glob('./electricity/{page,settings}-*.ts', { eager: true });

type Section = 'insights' | 'prices' | 'calendar' | 'business' | 'meter-tree' | 'meter-alerts' | 'retention' | 'generator' | 'elevators' | 'temperature' | 'maintenance';
interface SectionDef {
  id: Section;
  label: string;
  tag: string;
  allowed: (a: EnergyAccess, g: { manage: boolean }) => boolean;
}

const SECTIONS: SectionDef[] = [
  { id: 'prices', label: tr('מחירים ומע״מ'), tag: 'elec-settings-prices', allowed: (a) => a.manage },
  // EL5: the holidays and eves of time-of-use tariffs
  { id: 'calendar', label: tr('ימים מיוחדים'), tag: 'elec-settings-calendar', allowed: (a) => a.manage },
  { id: 'business', label: tr('פרטי העסק'), tag: 'elec-settings-business', allowed: (a) => a.manage },
  // METER-CONTROL-2780: which meter feeds which, and when a meter raises an alert (energy.manage)
  { id: 'meter-tree', get label() { return meterText('treeTitle'); }, tag: 'elec-settings-meter-tree', allowed: (a) => a.manage },
  { id: 'meter-alerts', get label() { return meterText('alertsTitle'); }, tag: 'elec-settings-meter-alerts', allowed: (a) => a.manage },
  { id: 'retention', label: tr('שמירת נתונים'), tag: 'elec-settings-retention', allowed: (a) => a.system || a.manage },
  // CR-031 GEN1: the generator's detection, sensor mapping, thresholds and alert routing (generator.manage)
  { id: 'generator', label: tr('גנרטור'), tag: 'gen-settings', allowed: (_a, g) => g.manage },
  // CR-INFRA-ELEVATORS: define elevators and link their state sensors (infra.elevators.manage)
  { id: 'elevators', label: tr('מעליות'), tag: 'elevator-settings', allowed: () => elevatorsAccess().manage },
  // CR-INFRA-TEMPERATURE 2.9.1: the installation defaults of every rule and the alert routing (infra.temperature.manage)
  { id: 'temperature', label: tr('טמפרטורות'), tag: 'temp-settings', allowed: () => temperatureAccess().manage },
  // CR-INSIGHT215: the switches, door pairs and thresholds of the insights and the building report (insights.manage, installation)
  { id: 'insights', label: tr('תובנות ודוחות'), tag: 'insights-settings', allowed: () => insightsAccess().manage },
  // CR-MAINT215 slice 2: the maintenance module's switch and defaults - lead per kind, the sticker address (system.configure)
  { id: 'maintenance', get label() { return mt('setTitle'); }, tag: 'maint-settings', allowed: (a) => a.system },
];

/**
 * הגדרות › תשתיות › חשמל: three sections - מחירים ומע״מ, פרטי העסק, שמירת נתונים (`#/system/infra/<section>`). This element draws the strip and mounts the
 * section element; the retention section is `elec-settings-retention`, the other two come from the billing UI branch.
 */
@customElement('system-infra')
export class SystemInfra extends LitElement {
  readonly bubbleSkin = new SkinController(this);
  @property({ attribute: false }) route: RouteState | null = null;
  @state() private access: EnergyAccess = energyAccess();
  private stop?: () => void;

  static styles = [
    css`
      :host {
        display: flex;
        flex-direction: column;
        gap: 14px;
        padding: 14px var(--sw-page-pad) 24px;
        max-inline-size: var(--sw-content-max);
        inline-size: 100%;
        box-sizing: border-box;
      }
      .strip {
        align-self: flex-start;
        max-inline-size: 100%;
      }
    `,
    bubbleChrome,
  ];

  connectedCallback() {
    super.connectedCallback();
    this.stop = onEnergyAccess((a) => (this.access = a));
  }

  disconnectedCallback() {
    this.stop?.();
    super.disconnectedCallback();
  }

  render() {
    const offered = SECTIONS.filter((s) => s.allowed(this.access, generatorAccess()));
    if (!offered.length) return html`<sw-state-panel state="forbidden" heading=${tr('אין הרשאה להגדרות התשתיות')} hint=${tr('מנהל המערכת מעניק את ההרשאה לכל אזור תשתית בנפרד.')} data-elec="settings" data-state="forbidden"></sw-state-panel>`;
    const asked = this.route?.segments[2];
    const cur = offered.find((s) => s.id === asked) ?? offered[0];
    const items: TabItem[] = offered.map((s) => ({ id: s.id, label: s.label, href: `#/system/infra/${s.id}` }));
    const tag = unsafeStatic(cur.tag);
    const body = customElements.get(cur.tag) ? shtml`<${tag} .route=${this.route}></${tag}>` : html`<sw-state-panel icon="cpu" state="empty" heading=${tr('אין מסך')} data-state="empty"></sw-state-panel>`;
    return html`<sw-tabs class="strip" segmented .items=${items} .active=${cur.id} panel="infra-section" data-infra-settings-tabs></sw-tabs><div id="infra-section" data-infra-section=${cur.id}>${body}</div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'system-infra': SystemInfra;
  }
}
