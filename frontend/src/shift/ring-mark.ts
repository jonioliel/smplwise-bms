import { LitElement, css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-checkbox';
import { can } from '../api/session';
import { shiftArea, type AlertChoice, type MarkedAlert, type ShiftAreaSettings } from '../api/shift-area';
import { tr } from '../i18n/msg/shift-area';
import { onTabsConfig } from '../shell/nav';
import { shiftAccess } from './area-store';
import { failText, isConflict } from './area-text';

/** The page where an alert is marked; `mark` brings its row into view. */
export const markHref = (m: Pick<MarkedAlert, 'key' | 'rule'>) => `${m.rule ? '#/investigate/rules' : '#/system/notifications'}?mark=${encodeURIComponent(m.key)}`;

let read: Promise<ShiftAreaSettings> | null = null; // one read for all the rows of a page
let line: Promise<unknown> = Promise.resolve(); // two quick presses are saved one after the other
const rows = new Set<ShiftRingMark>();
const settings = () => (read ??= shiftArea.settings());

async function write(key: string, on: boolean): Promise<void> {
  const once = async () => {
    const d = await settings();
    const keys = d.alerts.ring_everyone.filter((k) => k !== key);
    read = Promise.resolve(await shiftArea.saveSettings({ revision: d.revision, enabled: d.enabled, events: d.events, rest: d.rest, alerts: { ring_everyone: on ? [...keys, key] : keys }, tell_changes: d.tell_changes }));
  };
  try {
    await once();
  } catch (e) {
    read = null;
    if (!isConflict(e)) throw e;
    await once(); // somebody saved another setting meanwhile: one mark is added to what stands there now
  }
}

/**
 * SHIFT-SCREENS-2820 (owner, 2026-12-24): beside one alert or one alert rule - it goes on waking everybody it wakes today, also those who
 * are not on shift. Off by default. Nothing is drawn without teams, for whoever may not change the settings, or for an alert that no shift takes.
 */
@customElement('shift-ring-mark')
export class ShiftRingMark extends LitElement {
  @property() key = '';
  /** what is marked, for a screen reader: the row's name */
  @property() name = '';
  @state() private choice: AlertChoice | null = null;
  @state() private error = '';
  @state() private busy = false;

  private off?: () => void;

  static styles = css`
    :host { display: block; }
    :host([hidden]) { display: none; }
    label { display: inline-flex; align-items: center; gap: var(--sw-s-2); font-size: var(--sw-fs-sm); cursor: pointer; }
    p { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-danger-text); }
  `;

  connectedCallback() {
    super.connectedCallback();
    if (!rows.size) read = null; // a page opened again reads again
    rows.add(this);
    this.off = onTabsConfig(() => { if (!this.choice) void this.load(); }); // the shell may learn later than this row who has the area
    void this.load();
  }
  protected willUpdate() {
    this.hidden = !this.choice; // an empty mark is still an item of its row, and a gap stood around it
  }
  disconnectedCallback() {
    rows.delete(this);
    this.off?.();
    super.disconnectedCallback();
  }
  async load() {
    const a = shiftAccess();
    if (!a?.can_configure || !a.teams || !can('system.configure')) return;
    try {
      this.choice = (await settings()).alert_choices.find((c) => c.key === this.key) ?? null;
    } catch {
      this.choice = null;
      return;
    }
    if (!this.choice || new URLSearchParams(location.hash.split('?')[1] ?? '').get('mark') !== this.key) return;
    await this.updateComplete;
    this.scrollIntoView({ block: 'center' });
    this.renderRoot.querySelector<HTMLElement>('sw-checkbox')?.focus();
  }
  private press() {
    const on = !this.choice?.on;
    this.busy = true;
    this.error = '';
    line = line.then(async () => {
      try {
        await write(this.key, on);
      } catch (e) {
        this.error = failText(e);
      }
      this.busy = false;
      await Promise.all([...rows].map((r) => r.load()));
    });
  }

  render() {
    if (!this.choice) return nothing;
    return html`<label><sw-checkbox in-label labelHidden label=${`${tr('מצלצלת לכולם, גם למי שלא במשמרת')}: ${this.name}`} .checked=${this.choice.on} ?disabled=${this.busy} data-ring=${this.key} @change=${() => this.press()}></sw-checkbox><span>${tr('מצלצלת לכולם, גם למי שלא במשמרת')}</span></label>
      ${this.error ? html`<p role="alert">${this.error}</p>` : nothing}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'shift-ring-mark': ShiftRingMark;
  }
}
