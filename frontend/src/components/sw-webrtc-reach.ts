import { LitElement, css, html, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import './sw-badge';
import './sw-button';
import { describeError } from '../api/client';
import {
  classLabel,
  configText,
  fallbackText,
  reachableOutside,
  stepText,
  verdictKind,
  verdictLabel,
  verdictText,
  webrtcReach,
  type CandidateClass,
  type WebrtcReach,
} from '../api/webrtc-reach';
import { tr } from '../i18n/msg/components';

const CLASS_ORDER: CandidateClass[] = ['public_fixed', 'relay', 'public_random', 'cgnat_vpn', 'private', 'mdns'];

/**
 * WEBRTC-REACH-2590: "WebRTC מחוץ לאתר" inside the "שירות וידאו" card (Settings › וידאו ומדיה; administrators - the caller decides).
 * The verdict, what kinds of address go2rtc offers (never an address), the players' recent fallbacks to MSE, and the next steps.
 * Read only: "בדיקה מחדש" re-reads go2rtc's configuration; nothing is written anywhere. RTL; the port and config lines stay LTR.
 */
@customElement('sw-webrtc-reach')
export class SwWebrtcReach extends LitElement {
  @state() private view: WebrtcReach | null = null;
  @state() private loading = false;
  @state() private error = '';

  // RELEASE-2590-ALL: every size on the design tokens (design ratchet: no px literal); the hairlines are 'thin'
  static styles = css`
    :host { display: block; direction: rtl; font: inherit; color: inherit; margin-block-start: var(--sw-s-3); padding-block-start: calc(var(--sw-s-5) / 2); border-block-start: thin solid var(--sw-border); }
    .head { display: flex; align-items: center; justify-content: space-between; gap: var(--sw-s-2); flex-wrap: wrap; margin-block-end: var(--sw-s-1h); }
    .title { font-weight: 600; display: flex; align-items: center; gap: var(--sw-s-2); }
    .text { font-size: var(--sw-fs-base); margin-block-end: var(--sw-s-1h); }
    .muted { color: var(--sw-text-2); font-size: var(--sw-fs-xs); }
    .classes { display: flex; flex-wrap: wrap; gap: var(--sw-s-1h); margin-block: var(--sw-s-1h); }
    .cls { padding: calc(var(--sw-s-1) / 2) var(--sw-s-2); border-radius: var(--sw-r-md); background: var(--sw-surface-2); font-size: var(--sw-fs-xs); }
    .cls[data-outside] { outline: thin solid var(--sw-success-text); }
    ol { margin: var(--sw-s-1h) 0 0; padding-inline-start: var(--sw-s-5); display: grid; gap: var(--sw-s-1); font-size: var(--sw-fs-base); }
    .err { color: var(--sw-danger-text); font-size: var(--sw-fs-base); }
  `;

  connectedCallback() {
    super.connectedCallback();
    if (!this.view && !this.loading) void this.load(false);
  }

  async load(fresh: boolean) {
    this.loading = true;
    this.error = '';
    try {
      this.view = await webrtcReach(fresh);
    } catch (e) {
      this.error = describeError(e);
    } finally {
      this.loading = false;
    }
  }

  render() {
    const v = this.view;
    const classes = v ? CLASS_ORDER.filter((c) => (v.observed.classes[c] ?? 0) > 0 || v.configured_classes.includes(c)) : [];
    const fallbacks = v ? fallbackText(v) : '';
    return html`<div data-webrtc-reach=${v?.verdict ?? ''}>
      <div class="head">
        <span class="title">${tr('WebRTC מחוץ לאתר')}${v ? html`<sw-badge kind=${verdictKind(v.verdict)} label=${verdictLabel(v.verdict)} data-reach-verdict></sw-badge>` : nothing}</span>
        <sw-button size="sm" icon="refresh" ?disabled=${this.loading} data-reach-refresh @click=${() => this.load(true)}>${tr('בדיקה מחדש')}</sw-button>
      </div>
      ${v
        ? html`<div class="text" data-reach-text>${verdictText(v)}</div>
            ${classes.length
              ? html`<div class="muted">${tr('מה שירות הווידאו מציע לדפדפן (סוגי כתובות בלבד):')}</div>
                  <div class="classes" data-reach-classes>${classes.map((c) => html`<span class="cls" data-reach-class=${c} ?data-outside=${reachableOutside(c)}>${classLabel(c, v.listen_port)}</span>`)}</div>`
              : nothing}
            ${fallbacks ? html`<div class="muted" data-reach-fallbacks>${fallbacks}</div>` : nothing}
            <div class="muted" data-reach-config>${configText(v)}</div>
            ${v.steps.length ? html`<ol data-reach-steps>${v.steps.map((s) => html`<li data-reach-step=${s}>${stepText(s, v.listen_port)}</li>`)}</ol>` : nothing}`
        : this.loading
          ? html`<div class="muted">${tr('בודק…')}</div>`
          : nothing}
      ${this.error ? html`<div class="err" data-reach-error>${this.error}</div>` : nothing}
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'sw-webrtc-reach': SwWebrtcReach;
  }
}
