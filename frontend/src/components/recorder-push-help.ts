import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import './sw-button';
import './sw-dialog';
import './recorder-push-apply';
import { describeError } from '../api/client';
import { PRIMARY_RECORDER, recorderPushSetup, type RecorderPushSetup } from '../api/recorders';
import { insideOnly, LOCAL_ONLY_GENERIC, session } from '../api/session';
import { systemAdminOf } from '../api/system-admin';
import { copyText } from './architect-request';
import { maskedPath } from './nvr-push-setup-logic';
import { pushHelpStatus, pushHelpSteps, type PushHelpStatus } from './recorder-push-help-logic';
import { tr } from '../i18n/msg/components';
import { hostBlockStyles, ltrStyles } from '../styles/fragments';

/**
 * RECORDER-PUSH-HELP-2600 (owner 09.12): "איך מגדירים?" - the three steps that make a push-only recorder's alarms reach Arx, in a
 * dialog (no scrolling on the control screen): open the push port in the home system's add-on network settings, choose "דחיפה
 * מהמכשיר" in Arx and copy the push target, paste it on the recorder's alarm-server page with a 30 s heartbeat. Opened from the
 * recorder health card's "קבלת התראות" row, from "יעד דחיפת התראות" and from the "אירועים" field of the connection form. Loaded
 * lazily by those hosts (the entry bundle budget).
 *
 * The values (address, port, the path with the recorder's push token) come from GET /recorders/{id}/push-setup only: a system
 * administrator's read, on a press ("הצג את הערכים") - never on open, since every read is an audit row (SEC-2590-FIXES finding 6).
 * A host that already read them (nvr-push-setup) hands them over in `setup` and nothing is read again. Anyone else gets the steps
 * without the secret path and "פנה למנהל המערכת". The status lines are the server's (port mapping, listener, events mode, messages
 * received); nothing is guessed. Fires `close`.
 * NVR-PUSH-AUTOCONF-2620: under the values, "הגדר את המקליט אוטומטית" (recorder-push-apply) does step 3 through Arx instead of by hand.
 */
@customElement('recorder-push-help')
export class RecorderPushHelp extends LitElement {
  @property({ attribute: 'recorder-id' }) recorderId = PRIMARY_RECORDER;
  @property({ type: Boolean, reflect: true }) open = false;
  /** The values a host already read (nvr-push-setup); null = not read. */
  @property({ attribute: false }) setup: RecorderPushSetup | null = null;
  /** The recorder's name, for the dialog's sub-heading. */
  @property() name = '';
  @state() private busy = false;
  @state() private error = '';
  @state() private reveal = false;
  @state() private copied = '';

  private get admin(): boolean {
    return systemAdminOf(session.me);
  }

  private async load() {
    this.busy = true;
    this.error = '';
    try {
      this.setup = await recorderPushSetup(this.recorderId);
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private async copy(key: string, text: string) {
    this.copied = (await copyText(text)) ? key : '';
  }

  private status(lines: PushHelpStatus[], step: number) {
    const mine = lines.filter((l) => l.step === step);
    return mine.length ? html`<div class="st">${mine.map((l) => html`<span class=${`chip ${l.tone}`} data-push-help-status=${l.code}><i class="dot" aria-hidden="true"></i>${l.text}</span>`)}</div>` : nothing;
  }

  private value(key: string, label: string, shown: string, copy: string | null, ltr = true) {
    return html`<div class="kv" data-push-help-value=${key}><span class="k">${label}</span><span class="v"><span class=${ltr ? 'ltr mono' : ''}>${shown}</span>
      ${key === 'path' ? html`<button type="button" class="linkbtn" data-push-help-reveal @click=${() => (this.reveal = !this.reveal)}>${this.reveal ? tr('הסתר') : tr('הצג')}</button>` : nothing}
      ${copy ? html`<button type="button" class="linkbtn" data-push-help-copy=${key} @click=${() => void this.copy(key, copy)}>${this.copied === key ? tr('הועתק') : tr('העתק')}</button>` : nothing}</span></div>`;
  }

  /** Step 3's values: read (administrator), a press to read them (administrator), or the way to the administrator. */
  private values() {
    const v = this.setup;
    if (v) {
      return html`<div class="vals" data-push-help-values>
        ${this.value('host', tr('כתובת השרת'), v.host ?? '—', v.host)}
        ${this.value('port', tr('פורט'), String(v.port), String(v.port))}
        ${this.value('path', tr('כתובת URL'), this.reveal ? v.path : maskedPath(v.path), v.path)}
        ${this.value('heartbeat', tr('פעימת חיים'), tr('{n} שניות', { n: v.heartbeat_s }), null, false)}
      </div>
      <recorder-push-apply recorder-id=${this.recorderId} .setup=${v} @push-recheck=${() => void this.load()}
        @push-writes-goto=${() => this.dispatchEvent(new Event('close'))}></recorder-push-apply>`;
    }
    if (!this.admin) {
      return html`<div class="ask" role="note" data-push-help-ask-admin>${tr('הכתובת והנתיב הסודי מוצגים רק למנהל המערכת. פנה למנהל המערכת.')}</div>`;
    }
    if (insideOnly('recorder_push_key')) return html`<div class="ask" role="note" data-push-help-local-only>${LOCAL_ONLY_GENERIC}</div>`;
    return html`<div class="load">
      <sw-button size="sm" data-push-help-show ?disabled=${this.busy} @click=${() => void this.load()}>${this.busy ? tr('קורא…') : tr('הצג את הערכים')}</sw-button>
      <span class="hint">${tr('כל הצגה נרשמת ביומן הפעולות')}</span>
    </div>`;
  }

  render() {
    if (!this.open) return nothing;
    const v = this.setup;
    const lines = v ? pushHelpStatus(v) : [];
    return html`<sw-dialog open wide heading=${tr('איך מגדירים קבלת התראות בדחיפה')} subheading=${this.name || tr('המקליט שולח התראות רק כשהוא דוחף אותן ל־Arx')} data-push-help
      data-push-help-admin=${this.admin ? 'true' : 'false'} @close=${() => this.dispatchEvent(new Event('close'))}>
      <ol class="steps">
        ${pushHelpSteps(v).map((s) => html`<li data-push-help-step=${s.n}><span class="num" aria-hidden="true">${s.n}</span><div class="sb"><b>${s.title}</b><span class="tx">${s.text}</span>
          ${this.status(lines, s.n)}${s.n === 3 ? this.values() : nothing}</div></li>`)}
      </ol>
      ${this.error ? html`<p class="err" role="alert" data-push-help-error>${this.error}</p>` : nothing}
    </sw-dialog>`;
  }

  static styles = css`
    ${hostBlockStyles}
    .steps {
      margin: 0;
      padding: 0;
      list-style: none;
      display: grid;
      gap: var(--sw-s-3);
    }
    .steps li {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: var(--sw-s-2);
      font-size: var(--sw-fs-sm);
      color: var(--sw-text);
    }
    .num {
      display: inline-grid;
      place-items: center;
      inline-size: var(--sw-s-6);
      block-size: var(--sw-s-6);
      border-radius: 50%;
      background: var(--sw-accent-soft, var(--sw-surface-2));
      color: var(--sw-accent-text, var(--sw-accent));
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold);
    }
    .sb {
      display: grid;
      gap: var(--sw-s-1);
      min-inline-size: 0;
    }
    .tx {
      color: var(--sw-text-2);
      line-height: 1.5;
    }
    .st {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-1) var(--sw-s-2);
    }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-1);
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
    }
    .dot {
      inline-size: var(--sw-s-2);
      block-size: var(--sw-s-2);
      border-radius: 50%;
      background: var(--sw-text-3, var(--sw-text-2));
      flex: none;
    }
    .chip.ok .dot {
      background: var(--sw-success, var(--sw-live));
    }
    .chip.warn {
      color: var(--sw-warning-text);
    }
    .chip.warn .dot {
      background: var(--sw-warning, var(--sw-warning-text));
    }
    .vals {
      display: grid;
      padding: var(--sw-s-1) var(--sw-s-2);
      border-radius: var(--sw-r-xs);
      background: var(--sw-surface-2);
    }
    .kv {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: var(--sw-s-2);
      min-block-size: var(--sw-s-8);
    }
    .k {
      color: var(--sw-text-2);
      flex: none;
    }
    .v {
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-1);
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    .mono {
      font-family: var(--sw-font-mono, ui-monospace, monospace);
    }
    .linkbtn {
      background: none;
      border: 0;
      padding: var(--sw-s-1);
      min-block-size: var(--sw-s-8);
      color: var(--sw-accent-text, var(--sw-accent));
      font: inherit;
      cursor: pointer;
      flex: none;
    }
    /* REVIEW-2600C L6: "הצג" / "הסתר" and "העתק" sit side by side - 44 px targets for a finger (the phone, a touch tablet) */
    @media (pointer: coarse) {
      .linkbtn {
        min-block-size: var(--sw-check-touch);
      }
    }
    .load {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: var(--sw-s-2);
    }
    .hint {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
    }
    .ask {
      padding: var(--sw-s-2) calc(var(--sw-s-1) * 2.5);
      border-radius: var(--sw-r-xs);
      background: var(--sw-surface-2);
      color: var(--sw-text);
    }
    .err {
      margin: var(--sw-s-2) 0 0;
      font-size: var(--sw-fs-sm);
      color: var(--sw-danger-text, var(--sw-danger));
    }
    ${ltrStyles}
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    'recorder-push-help': RecorderPushHelp;
  }
}
