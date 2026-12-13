import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import './sw-toggle';
import { describeError } from '../api/client';
import { cameraSelfHeal, setCameraSelfHeal, type SelfHealCamera } from '../api/self-heal';
import { cameraLine } from './self-heal-logic';
import { toggled } from './toggle-value';
import { tr } from '../i18n/msg/components';
import { hostBlockStyles } from '../styles/fragments';

/**
 * SELF-HEAL-2660: the camera's own line of "מצלמה שנפלה חוזרת לבד" in its settings drawer (live-camera.ts, beside the manual restart):
 * what the system does with this camera now, and the switch that leaves it out of the automatic restart (the restart permission on
 * this camera). Draws nothing when the reader may not see it or the server has no such route; the site-wide settings live in
 * Settings › system › health.
 */
@customElement('self-heal-camera')
export class SelfHealCameraLine extends LitElement {
  @property({ attribute: 'camera-id' }) cameraId = '';
  @state() private view: SelfHealCamera | null = null;
  @state() private busy = false;
  @state() private error = '';
  private gen = 0;

  protected updated(changed: Map<string, unknown>) {
    if (changed.has('cameraId')) void this.load();
  }

  private async load() {
    const gen = ++this.gen;
    this.view = null;
    this.error = '';
    if (!this.cameraId) return;
    try {
      const v = await cameraSelfHeal(this.cameraId);
      if (gen === this.gen) this.view = v;
    } catch {
      if (gen === this.gen) this.view = null; // no permission, an older server: nothing is drawn
    }
  }

  private async onToggle(e: Event) {
    const v = this.view;
    const automatic = toggled(e);
    if (!v || this.busy || automatic === !v.excluded) return;
    const gen = this.gen;
    this.busy = true;
    this.error = '';
    try {
      const next = await setCameraSelfHeal(v.camera_id, !automatic);
      if (gen === this.gen) this.view = next;
    } catch (err) {
      if (gen === this.gen) this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  render() {
    const v = this.view;
    if (!v) return nothing;
    const line = cameraLine(v);
    const label = tr('אתחול אוטומטי כשהמצלמה מנותקת');
    return html`<div class="row" data-self-heal-camera=${v.state} data-excluded=${v.excluded ? 'true' : 'false'}>
        <div class="txt">
          <span class="label">${label}</span>
          <span class=${`status ${line.tone}`} data-self-heal-camera-line>${line.text}</span>
        </div>
        ${v.can_edit && v.supported
          ? html`<sw-toggle size="sm" controlled label=${label} .labelHidden=${true} data-self-heal-camera-toggle .checked=${!v.excluded} ?disabled=${this.busy}
              @change=${(e: Event) => void this.onToggle(e)}></sw-toggle>`
          : nothing}
      </div>
      ${this.error ? html`<p class="err" role="alert" data-self-heal-camera-error>${this.error}</p>` : nothing}`;
  }

  static styles = css`
    ${hostBlockStyles}
    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-3);
      margin-block-start: var(--sw-s-2);
      padding-block-start: var(--sw-s-2);
      border-block-start: thin solid var(--sw-border);
    }
    .txt {
      display: grid;
      gap: var(--sw-s-1);
      min-inline-size: 0;
    }
    .label {
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text);
    }
    .status {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      overflow-wrap: anywhere;
    }
    .status.warn {
      color: var(--sw-warning-text);
    }
    .status.err {
      color: var(--sw-danger-text, var(--sw-danger));
    }
    .err {
      margin: var(--sw-s-1) 0 0;
      font-size: var(--sw-fs-sm);
      color: var(--sw-danger-text, var(--sw-danger));
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    'self-heal-camera': SelfHealCameraLine;
  }
}
