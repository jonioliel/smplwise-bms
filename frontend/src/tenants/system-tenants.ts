import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import '../components/sw-page';
import '../components/sw-button';
import '../components/sw-field';
import '../components/sw-segmented';
import '../components/sw-state-panel';
import '../components/sw-toggle';
import { switchPress } from '../components/sw-toggle';
import type { SegmentedChange } from '../components/sw-segmented';
import { ApiError, describeError, fieldsOf } from '../api/client';
import { saveTenantsSettings, tenantsSettings, type TenantsSettingSpec, type TenantsSettings, type TenantsSettingsChange } from '../api/tenants';
import { tenantsKindOf } from '../i18n/tenants';
import { ts, tsAny, tsHas } from '../i18n/tenants-screens';
import { applyTenants, tenantsAreaLabel } from './shell';
import { parseRoute } from '../router';
import './unit-types';
import '../customer-card/setting-row'; // CUSTOMER-CARD-2780
import { SETTING_GROUPS as GROUPS, groupOf, intValid, settingWarning, type SettingGroup as Group } from './logic';

type SwitchName = 'enabled' | 'gate_enabled' | 'gate_prefix' | 'gate_browser';
const SWITCHES: readonly SwitchName[] = ['enabled', 'gate_enabled', 'gate_prefix', 'gate_browser'];
const ALL = '';
/** A choice is a segmented control when it has at most three short labels; otherwise a list field (nothing overflows a phone). */
const SEG_LABEL_MAX = 14;
/** A range is told only when it is a human one (not a version number's bounds). */
const RANGE_SHOWN_MAX = 100000;
/** The residents' page path as the server takes it (settings_doc.GATE_PREFIX_RE); a reserved name or the tickets prefix is the server's to refuse. */
const GATE_PREFIX = /^[a-z][a-z0-9-]{1,19}$/;

/**
 * TENANTS-CORE-2690: הגדרות › קשרי דיירים (or › פרסום) - the module's switch, the management's settings and each building's overrides
 * (CR-TENANTS-2690 section 6). It answers while the module is off: this is where it is turned on. Grouped (one group at a time, so
 * the page stays short); a key the caller may not change is shown read-only with who changes it. "The whole installation" shows every
 * key of the group; a building shows only the keys a building may override, each marked as inherited or changed, with a way back to
 * the installation value. One save sends the change with the revision it was read at (a stale page is told and reloaded).
 */
@customElement('system-tenants')
export class SystemTenants extends LitElement {
  @state() private data: TenantsSettings | null = null;
  @state() private error = '';
  @state() private note = '';
  /** COUNT-BY-TYPE-2810: what became of the last choice */
  @state() private counted: { text: string; bad: boolean } | null = null;
  @state() private saving = false;
  @state() private group: Group = 'general';
  @state() private scope = ALL;
  @state() private values: Record<string, unknown> = {};
  @state() private overrides: Record<string, Record<string, unknown>> = {};
  @state() private switches: Partial<Record<SwitchName, unknown>> = {};
  @state() private raw: Record<string, string> = {};
  /** A switch the last save was refused for (the server named its field) - marked until it is edited. */
  @state() private refusedSwitch = '';

  static styles = css`
    :host { display: block; }
    .bar { display: flex; flex-wrap: wrap; gap: var(--sw-s-3); align-items: end; margin-block-end: var(--sw-s-3); max-inline-size: 52rem; }
    .bar > * { flex: 1 1 14rem; min-inline-size: 0; }
    .card { background: var(--sw-surface-solid, var(--sw-surface)); border: thin solid var(--sw-border); border-radius: var(--sw-r-lg); padding: var(--sw-s-2) var(--sw-s-5);
      box-shadow: var(--sw-shadow-1); max-inline-size: 52rem; }
    .count { padding-block: 0; margin-block-end: var(--sw-s-3); }
    .srow { display: flex; align-items: center; gap: var(--sw-s-3); padding-block: var(--sw-s-2); border-block-start: thin solid var(--sw-border); min-inline-size: 0; }
    .srow:first-child { border-block-start: 0; }
    .tx { flex: 1; min-inline-size: 0; }
    .tx b { display: block; font-size: var(--sw-fs-base); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
    .tx span { display: block; font-size: var(--sw-fs-xs); color: var(--sw-text-3); }
    .tx .mark { color: var(--sw-accent-text); }
    .tx .warn { color: var(--sw-warning-text); }
    .ctl { display: flex; align-items: center; gap: var(--sw-s-2); flex-wrap: wrap; justify-content: flex-end; min-inline-size: 0; }
    input { font: inherit; font-size: var(--sw-fs-sm); background: var(--sw-surface); color: var(--sw-text); border: thin solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm); padding: var(--sw-s-1) var(--sw-s-2); min-block-size: var(--sw-s-8); }
    input[type='number'] { inline-size: 6rem; font-variant-numeric: tabular-nums; }
    input[type='text'] { inline-size: 14rem; max-inline-size: 100%; }
    input:focus-visible, .reset:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    input[aria-invalid='true'] { border-color: var(--sw-danger); }
    .unit { color: var(--sw-text-3); font-size: var(--sw-fs-xs); white-space: nowrap; }
    .reset { font: inherit; font-size: var(--sw-fs-xs); color: var(--sw-accent-text); background: none; border: 0; cursor: pointer; padding: var(--sw-s-1); min-block-size: var(--sw-ctl-h-sm); }
    .empty { color: var(--sw-text-3); font-size: var(--sw-fs-sm); padding-block: var(--sw-s-3); }
    .foot { display: flex; gap: var(--sw-s-2); justify-content: flex-end; align-items: center; padding-block: var(--sw-s-2); border-block-start: thin solid var(--sw-border); }
    .foot .msg { flex: 1; font-size: var(--sw-fs-sm); color: var(--sw-text-3); }
    .foot .err { color: var(--sw-danger-text); }
    @media (max-width: 47.9375em) {
      .srow { flex-wrap: wrap; }
      .tx { flex-basis: 100%; }
      .ctl { justify-content: flex-start; }
    }
    @media (pointer: coarse) { input, .reset { min-block-size: var(--sw-touch); } }
  `;

  connectedCallback() {
    super.connectedCallback();
    const asked = parseRoute().params.get('group') as Group | null;
    if (asked && GROUPS.includes(asked)) this.group = asked;
    void this.load();
  }

  private async load(note = '') {
    try {
      this.data = await tenantsSettings();
      this.values = {};
      this.overrides = {};
      this.switches = {};
      this.raw = {};
      this.error = '';
      this.note = note;
      if (this.scope && !this.data.places.some((p) => p.id === this.scope)) this.scope = ALL;
    } catch (err) {
      this.error = describeError(err) || ts('loadError');
    }
  }

  private spec(key: string): TenantsSettingSpec | undefined {
    return this.data?.schema.find((s) => s.key === key);
  }

  /** The value shown: the draft, else the stored building override (in a building's scope), else the installation value. */
  private shown(key: string): { value: unknown; overridden: boolean } {
    const d = this.data!;
    if (this.scope) {
      const draft = this.overrides[this.scope] ?? {};
      if (key in draft) return draft[key] === null ? { value: this.installValue(key), overridden: false } : { value: draft[key], overridden: true };
      const stored = d.buildings[this.scope] ?? {};
      if (key in stored) return { value: stored[key], overridden: true };
      return { value: this.installValue(key), overridden: false };
    }
    return { value: this.installValue(key), overridden: false };
  }

  private installValue(key: string): unknown {
    return key in this.values ? this.values[key] : this.data!.values[key];
  }

  private editable(spec: TenantsSettingSpec): boolean {
    const can = this.data!.can;
    if (spec.who === 'sys') return can.sys;
    return this.scope ? can.mgmt_buildings.includes(this.scope) : can.mgmt;
  }

  private set(key: string, value: unknown) {
    this.note = '';
    if (this.scope) this.overrides = { ...this.overrides, [this.scope]: { ...(this.overrides[this.scope] ?? {}), [key]: value } };
    else this.values = { ...this.values, [key]: value };
  }

  private dirty(): boolean {
    return Object.keys(this.values).length > 0 || Object.keys(this.switches).length > 0 || Object.values(this.overrides).some((o) => Object.keys(o).length > 0);
  }

  private valid(): boolean {
    if ('gate_prefix' in this.switches && !GATE_PREFIX.test(String(this.switches.gate_prefix))) return false;
    return Object.entries(this.raw).every(([path, raw]) => {
      const spec = this.spec(path.split('|')[1]);
      return !spec || intValid(spec, raw);
    });
  }

  private async save() {
    if (!this.data || !this.dirty() || !this.valid()) return;
    const change: TenantsSettingsChange = { revision: this.data.revision };
    if (Object.keys(this.values).length) change.values = this.values;
    if (Object.keys(this.switches).length) change.switches = this.switches;
    const b = Object.fromEntries(Object.entries(this.overrides).filter(([, o]) => Object.keys(o).length));
    if (Object.keys(b).length) change.buildings = b;
    this.saving = true;
    try {
      const d = await saveTenantsSettings(change);
      this.data = d;
      this.values = {};
      this.overrides = {};
      this.switches = {};
      this.raw = {};
      this.refusedSwitch = '';
      this.error = '';
      this.note = ts('saved');
      applyTenants(d.switches.enabled, tenantsKindOf(d.values['site.kind']), d.values['count.words']); // the rail follows at once
    } catch (err) {
      if (err instanceof ApiError && err.code === 'tenants_settings_moved') {
        await this.load();
        this.error = describeError(err);
      } else {
        this.error = describeError(err) || ts('saveError');
        this.refusedSwitch = fieldsOf(err).find((f) => f.startsWith('switch.'))?.slice('switch.'.length) ?? '';
      }
    } finally {
      this.saving = false;
    }
  }

  private label(key: string): string {
    return tsAny(`k.${key}`);
  }

  private hint(spec: TenantsSettingSpec, editable: boolean, overridden: boolean): string {
    const parts: string[] = [];
    if (tsHas(`x.${spec.key}`)) parts.push(tsAny(`x.${spec.key}`)); // a plain explanation (TENANTS-ANSWERS-A-2690: e.g. what a timeout is)
    if (tsHas(`h.${spec.key}`) && spec.type !== 'int') parts.push(tsAny(`h.${spec.key}`));
    if (spec.type === 'int') {
      if (spec.min != null && spec.max != null && spec.max <= RANGE_SHOWN_MAX) parts.push(ts('range', { min: spec.min, max: spec.max }));
      if (spec.zero_ok) parts.push(tsHas(`z.${spec.key}`) ? tsAny(`z.${spec.key}`) : spec.key.includes('idle') ? ts('zeroNever') : ts('zeroNone'));
    }
    if (spec.key.startsWith('phase1b.')) parts.push(ts('phase1b'));
    if (!editable) parts.push(spec.who === 'sys' ? ts('sysOnly') : ts('readOnly'));
    if (this.scope) parts.push(overridden ? ts('overridden') : ts('inherited'));
    return parts.join(' · ');
  }

  private control(spec: TenantsSettingSpec, value: unknown, editable: boolean) {
    const key = spec.key;
    const name = this.label(key);
    if (spec.type === 'bool') {
      const on = value === true;
      return html`<sw-toggle .checked=${live(on)} label=${name} labelHidden data-setting=${key} ?disabled=${!editable} @change=${switchPress(on, () => this.set(key, !on))}></sw-toggle>`;
    }
    if (spec.type === 'choice') {
      const choices = spec.choices ?? [];
      const opts = choices.map((c) => ({ value: c, label: tsAny(`c.${key}.${c}`), attrs: { 'data-choice': c } }));
      if (choices.length <= 3 && opts.every((o) => o.label.length <= SEG_LABEL_MAX)) {
        return html`<sw-segmented size="sm" label=${name} value=${String(value)} data-setting=${key} ?disabled=${!editable} .options=${opts}
          @change=${(e: CustomEvent<SegmentedChange>) => this.set(key, String(e.detail.value))}></sw-segmented>`;
      }
      return html`<sw-field label=${name} inline><select data-setting=${key} ?disabled=${!editable} .value=${live(String(value))} @change=${(e: Event) => this.set(key, (e.target as HTMLSelectElement).value)}>
        ${opts.map((o) => html`<option value=${o.value} ?selected=${o.value === value}>${o.label}</option>`)}</select></sw-field>`;
    }
    if (spec.type === 'int') {
      const path = `${this.scope}|${key}`;
      const raw = path in this.raw ? this.raw[path] : String(value);
      const ok = intValid(spec, raw);
      const unit = key.endsWith('_months') ? ts('months') : key.endsWith('_days') ? ts('days') : tsHas(`h.${key}`) ? tsAny(`h.${key}`) : '';
      return html`<input type="number" inputmode="numeric" step="1" min=${spec.zero_ok ? 0 : spec.min ?? 0} max=${spec.max ?? ''} .value=${live(raw)} aria-label=${name} data-setting=${key}
          aria-invalid=${ok ? 'false' : 'true'} ?disabled=${!editable} @input=${(e: Event) => this.setInt(spec, path, (e.target as HTMLInputElement).value)} />${unit ? html`<span class="unit">${unit}</span>` : nothing}`;
    }
    return html`<input type="text" maxlength=${spec.max_len ?? 80} .value=${live(String(value ?? ''))} aria-label=${name} data-setting=${key} ?disabled=${!editable}
      @change=${(e: Event) => this.set(key, (e.target as HTMLInputElement).value)} />`;
  }

  private setInt(spec: TenantsSettingSpec, path: string, raw: string) {
    this.raw = { ...this.raw, [path]: raw };
    if (intValid(spec, raw)) this.set(spec.key, Number(raw));
  }

  private row(spec: TenantsSettingSpec) {
    const { value, overridden } = this.shown(spec.key);
    const editable = this.editable(spec);
    const warn = settingWarning(spec.key, value);
    return html`<div class="srow" data-row=${spec.key}>
      <div class="tx"><b>${this.label(spec.key)}</b><span class=${this.scope && overridden ? 'mark' : ''}>${this.hint(spec, editable, overridden)}</span>
        ${warn ? html`<span class="warn" data-warn role="status">${tsAny(warn)}</span>` : nothing}</div>
      <div class="ctl">${this.control(spec, value, editable)}
        ${this.scope && overridden && editable ? html`<button type="button" class="reset" data-reset=${spec.key} @click=${() => this.set(spec.key, null)}>${ts('reset')}</button>` : nothing}</div>
    </div>`;
  }

  /** COUNT-BY-TYPE-2810: how a count of people is worded. This page has no save of its own, so the choice is stored at once and alone:
   * what was changed on another page of the settings waits for that page's save. */
  private countRow() {
    const spec = this.spec('count.words');
    if (!spec) return nothing;
    const editable = this.data!.can.mgmt;
    const text = this.counted?.text ?? this.hint({ ...spec, per_building: false }, editable, false);
    return html`<div class="card count" data-group="count"><div class="srow" data-row=${spec.key}>
      <div class="tx"><b>${this.label(spec.key)}</b><span class=${this.counted?.bad ? 'warn' : ''} role="status" data-count-note>${text}</span></div>
      <div class="ctl"><sw-segmented size="sm" label=${this.label(spec.key)} value=${String(this.data!.values[spec.key])} data-setting=${spec.key} ?disabled=${!editable || this.saving}
        .options=${(spec.choices ?? []).map((c) => ({ value: c, label: tsAny(`c.${spec.key}.${c}`), attrs: { 'data-choice': c } }))}
        @change=${(e: CustomEvent<SegmentedChange>) => void this.saveCount(String(e.detail.value))}></sw-segmented></div></div></div>`;
  }

  private async saveCount(value: string) {
    if (!this.data || this.saving || value === this.data.values['count.words']) return;
    this.saving = true;
    this.counted = null;
    try {
      const d = await saveTenantsSettings({ revision: this.data.revision, values: { 'count.words': value } });
      this.data = d;
      this.counted = { text: ts('saved'), bad: false };
      applyTenants(d.switches.enabled, tenantsKindOf(d.values['site.kind']), d.values['count.words']);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'tenants_settings_moved') await this.load();
      this.counted = { text: describeError(err) || ts('saveError'), bad: true };
    } finally {
      this.saving = false;
    }
  }

  private switchRow(name: SwitchName) {
    const d = this.data!;
    const value = name in this.switches ? this.switches[name] : d.switches[name];
    const editable = d.can.sys;
    const label = ts(`k.switch.${name}`);
    const hint = [ts(`h.switch.${name}`), editable ? '' : ts('sysOnly')].filter(Boolean).join(' · ');
    const setSw = (v: unknown) => { this.note = ''; if (this.refusedSwitch === name) this.refusedSwitch = ''; this.switches = { ...this.switches, [name]: v }; };
    const bad = this.refusedSwitch === name || (name === 'gate_prefix' && !GATE_PREFIX.test(String(value)));
    const ctl = name === 'gate_prefix'
      ? html`<input type="text" maxlength="20" dir="ltr" .value=${live(String(value))} aria-label=${label} aria-invalid=${bad ? 'true' : 'false'} data-switch=${name} ?disabled=${!editable} @change=${(e: Event) => setSw((e.target as HTMLInputElement).value)} />`
      : html`<sw-toggle .checked=${live(value === true)} label=${label} labelHidden data-switch=${name} ?disabled=${!editable} @change=${switchPress(value === true, () => setSw(!(value === true)))}></sw-toggle>`;
    return html`<div class="srow" data-row=${`switch.${name}`}><div class="tx"><b>${label}</b><span>${hint}</span></div><div class="ctl">${ctl}</div></div>`;
  }

  private scopeField() {
    const places = this.data!.places;
    if (!places.length) return nothing;
    const opts = [{ value: ALL, label: ts('scopeAll') }, ...places.map((p) => ({ value: p.id, label: places.filter((x) => x.name === p.name).length > 1 ? `${p.name} · ${p.site_name}` : p.name }))];
    return html`<sw-field label=${ts('scope')}><select data-scope .value=${live(this.scope)} @change=${(e: Event) => (this.scope = (e.target as HTMLSelectElement).value)}>
      ${opts.map((o) => html`<option value=${o.value} ?selected=${o.value === this.scope}>${o.label}</option>`)}</select></sw-field>`;
  }

  private groupField() {
    return html`<sw-field label=${ts('groups')}><select data-group .value=${live(this.group)} @change=${(e: Event) => (this.group = (e.target as HTMLSelectElement).value as Group)}>
      ${GROUPS.map((g) => html`<option value=${g} ?selected=${g === this.group}>${ts(`g.${g}`)}</option>`)}</select></sw-field>`;
  }

  render() {
    const heading = tenantsAreaLabel();
    if (!this.data && this.error) return html`<sw-page heading=${heading}><sw-state-panel state="error" heading=${ts('loadError')} hint=${this.error} actionLabel=${ts('retry')} @action=${() => void this.load()}></sw-state-panel></sw-page>`;
    if (!this.data) return html`<sw-page heading=${heading}><sw-state-panel state="loading"></sw-state-panel></sw-page>`;
    if (this.group === 'types') {
      // UNIT-TYPES-2780: a list of the installation, written one by one - no building's own values, no page save
      return html`<sw-page heading=${heading} data-tenants-settings><div class="bar">${this.groupField()}</div>${this.countRow()}<tenants-unit-types></tenants-unit-types></sw-page>`;
    }
    const specs = this.data.schema.filter((s) => groupOf(s.key) === this.group && (!this.scope || s.per_building));
    const switches = !this.scope && this.group === 'general' ? SWITCHES.map((n) => this.switchRow(n)) : [];
    const anyEditable = this.data.can.sys || this.data.can.mgmt || this.data.can.mgmt_buildings.length > 0;
    return html`<sw-page heading=${heading} data-tenants-settings>
      <div class="bar">${this.scopeField()}${this.groupField()}</div>
      <div class="card" data-group=${this.group}>
        ${switches}${specs.map((s) => this.row(s))}
        ${!specs.length && !switches.length ? html`<div class="empty" data-tenants-state="no-building-keys">${ts('noBuildingKeys')}</div>` : nothing}
        <div class="foot">
          <span class="msg ${this.error ? 'err' : ''}" role="status">${this.error || this.note || (anyEditable ? '' : ts('readOnly'))}</span>
          ${anyEditable ? html`<sw-button variant="primary" data-settings-save ?disabled=${!this.dirty() || !this.valid() || this.saving} @click=${() => void this.save()}>${ts('save')}</sw-button>` : nothing}
        </div>
      </div>
      ${this.data.can.sys && !this.scope && this.group === 'general' ? html`<customer-card-setting></customer-card-setting>` : nothing}
    </sw-page>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'system-tenants': SystemTenants;
  }
}
