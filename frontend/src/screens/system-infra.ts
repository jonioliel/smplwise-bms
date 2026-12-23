import { LitElement, html, css } from 'lit';
import { html as shtml, unsafeStatic } from 'lit/static-html.js';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-state-panel';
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
import { INFRA_SETTINGS_PARTS, configureTabs } from '../shell/nav';
import { TabRowController } from '../shell/tab-row';
import { tr } from '../i18n/msg/system-b';
import { SkinController } from '../design/skin';
import { bubbleChrome } from '../styles/bubble-chrome';

// the sections register themselves (`screens/electricity/settings-*.ts`); see docs/architecture/ELECTRICITY_UI_SHELL.md
import.meta.glob('./electricity/{page,settings}-*.ts', { eager: true });

type Section = 'insights' | 'prices' | 'calendar' | 'business' | 'meter-tree' | 'meter-alerts' | 'retention' | 'generator' | 'elevators' | 'temperature' | 'maintenance';
interface SectionDef {
  id: Section;
  tag: string;
  allowed: (a: EnergyAccess, g: { manage: boolean }) => boolean;
}

/** What draws each section and who may open it; the names and the order are the row's (shell/nav.ts INFRA_SETTINGS_PARTS). */
const SECTIONS: SectionDef[] = [
  { id: 'prices', tag: 'elec-settings-prices', allowed: (a) => a.manage },
  // EL5: the holidays and eves of time-of-use tariffs
  { id: 'calendar', tag: 'elec-settings-calendar', allowed: (a) => a.manage },
  { id: 'business', tag: 'elec-settings-business', allowed: (a) => a.manage },
  // METER-CONTROL-2780: which meter feeds which, and when a meter raises an alert (energy.manage)
  { id: 'meter-tree', tag: 'elec-settings-meter-tree', allowed: (a) => a.manage },
  { id: 'meter-alerts', tag: 'elec-settings-meter-alerts', allowed: (a) => a.manage },
  { id: 'retention', tag: 'elec-settings-retention', allowed: (a) => a.system || a.manage },
  // CR-031 GEN1: the generator's detection, sensor mapping, thresholds and alert routing (generator.manage)
  { id: 'generator', tag: 'gen-settings', allowed: (_a, g) => g.manage },
  // CR-INFRA-ELEVATORS: define elevators and link their state sensors (infra.elevators.manage)
  { id: 'elevators', tag: 'elevator-settings', allowed: () => elevatorsAccess().manage },
  // CR-INFRA-TEMPERATURE 2.9.1: the installation defaults of every rule and the alert routing (infra.temperature.manage)
  { id: 'temperature', tag: 'temp-settings', allowed: () => temperatureAccess().manage },
  // CR-INSIGHT215: the switches, door pairs and thresholds of the insights and the building report (insights.manage, installation)
  { id: 'insights', tag: 'insights-settings', allowed: () => insightsAccess().manage },
  // CR-MAINT215 slice 2: the maintenance module's switch and defaults - lead per kind, the sticker address (system.configure)
  { id: 'maintenance', tag: 'maint-settings', allowed: (a) => a.system },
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
  private readonly tabRow = new TabRowController(this, 'settings');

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
    const items = INFRA_SETTINGS_PARTS.filter((t) => offered.some((s) => s.id === t.id)).map((t) => ({ ...t, href: `#/system/infra/${t.id}` }));
    const first = configureTabs('system.infra', items)[0].id;
    const cur = offered.find((s) => s.id === asked) ?? offered.find((s) => s.id === first) ?? offered[0];
    const tag = unsafeStatic(cur.tag);
    const body = customElements.get(cur.tag) ? shtml`<${tag} .route=${this.route}></${tag}>` : html`<sw-state-panel icon="cpu" state="empty" heading=${tr('אין מסך')} data-state="empty"></sw-state-panel>`;
    return html`${this.tabRow.row({ section: 'system.infra', label: tr('הגדרות התשתיות'), items, at: cur.id, panel: 'infra-section' })}<div id="infra-section" data-infra-section=${cur.id}>${body}</div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'system-infra': SystemInfra;
  }
}
