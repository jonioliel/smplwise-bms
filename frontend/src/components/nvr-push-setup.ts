import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import './sw-button';
import './recorder-push-apply';
import { describeError } from '../api/client';
import { PRIMARY_RECORDER, recorderPushSetup, type RecorderPushSetup } from '../api/recorders';
import { insideOnly, LOCAL_ONLY_GENERIC } from '../api/session';
import { copyText } from './architect-request';
import { maskedPath, pushSetupNotes } from './nvr-push-setup-logic';
import { loadPushHelp, pushHelpFailedPanel } from './recorder-push-help-lazy';
import { tr } from '../i18n/msg/components';
import { hostBlockStyles, ltrStyles } from '../styles/fragments';

/**
 * PROVISION-V2-2590: "יעד דחיפת התראות" - what the owner types by hand into a Provision-ISR NVR's alarm-server page (switch on, server
 * address, port, url with this recorder's token, heartbeat). Shown in the NVR connection settings of a Provision-ISR recorder to holders
 * of `system.configure`. The values are read on request ("הצג"), the url path is a secret and is copied, never logged. Nothing is sent to
 * the device by this panel itself. NVR-PUSH-AUTOCONF-2620: once the values are read, "הגדר את המקליט אוטומטית" (recorder-push-apply) sets
 * the recorder's alarm server through Arx (system administrator, the recorder's writes switch on, confirmed, audited).
 */
@customElement('nvr-push-setup')
export class NvrPushSetup extends LitElement {
  @property({ attribute: 'recorder-id' }) recorderId = PRIMARY_RECORDER;
  @state() private view: RecorderPushSetup | null = null;
  @state() private busy = false;
  @state() private error = '';
  @state() private reveal = false;
  @state() private copied = '';
  /** RECORDER-PUSH-HELP-2600: the "איך מגדירים?" dialog is open (its code is loaded on the first press). */
  @state() private help = false;
  /** REVIEW-2600C M2: the press could not load the dialog's code - the panel says so, with a reload. */
  @state() private helpFailed = false;

  protected updated(changed: Map<string, unknown>) {
    if (changed.has('recorderId') && changed.get('recorderId') !== undefined) {
      this.view = null;
      this.reveal = false;
    }
  }

  private async load() {
    this.busy = true;
    this.error = '';
    try {
      this.view = await recorderPushSetup(this.recorderId);
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private openHelp() {
    // REVIEW-2600C M2: the load settles - the dialog opens, or the failed line with "רענן את הדף" shows (no unhandled rejection)
    void loadPushHelp().then((ok) => {
      this.helpFailed = !ok;
      this.help = ok;
    });
  }

  private async copy(key: string, text: string) {
    this.copied = (await copyText(text)) ? key : '';
  }

  private row(key: string, label: string, value: string, copyable = true, ltr = true) {
    return html`<div class="row" data-push-row=${key}><span class="k">${label}</span><span class="v"><span class=${ltr ? 'ltr mono' : ''}>${value}</span>
      ${copyable ? html`<button type="button" class="linkbtn" data-push-copy=${key} @click=${() => void this.copy(key, key === 'path' ? this.view!.path : value)}>${this.copied === key ? tr('הועתק') : tr('העתק')}</button>` : nothing}</span></div>`;
  }

  render() {
    const v = this.view;
    return html`<div class="box" data-push-setup data-push-only=${v?.push_only ? 'true' : 'false'}>
      <div class="head"><span class="label">${tr('יעד דחיפת התראות')}</span>
        <span class="acts"><button type="button" class="linkbtn" data-push-help-open aria-haspopup="dialog" @click=${() => this.openHelp()}>${tr('איך מגדירים?')}</button>
        ${v ? nothing : insideOnly('recorder_push_key') ? html`<span class="hint" data-push-local-only>${LOCAL_ONLY_GENERIC}</span>` : html`<sw-button size="sm" data-push-show ?disabled=${this.busy} @click=${() => void this.load()}>${this.busy ? tr('קורא…') : tr('הצג')}</sw-button>`}</span></div>
      ${this.helpFailed ? pushHelpFailedPanel() : nothing}
      <span class="hint">${v?.push_only ? tr('ה־NVR הזה שולח התראות רק בדחיפה. הקלידו את הערכים האלה בעמוד שרת ההתראות של ה־NVR.') : tr('הערכים לעמוד שרת ההתראות של ה־NVR, כשהאירועים מגיעים בדחיפה.')}</span>
      ${this.error ? html`<p class="err" role="alert" data-push-error>${this.error}</p>` : nothing}
      ${v ? html`
        ${this.row('switch', tr('הפעלה'), tr('מופעל'), false, false)}
        ${this.row('host', tr('כתובת השרת'), v.host ?? '—', !!v.host)}
        ${this.row('port', tr('פורט'), String(v.port))}
        <div class="row" data-push-row="path"><span class="k">${tr('כתובת URL')}</span><span class="v"><span class="ltr mono">${this.reveal ? v.path : maskedPath(v.path)}</span>
          <button type="button" class="linkbtn" data-push-reveal @click=${() => (this.reveal = !this.reveal)}>${this.reveal ? tr('הסתר') : tr('הצג')}</button>
          <button type="button" class="linkbtn" data-push-copy="path" @click=${() => void this.copy('path', v.path)}>${this.copied === 'path' ? tr('הועתק') : tr('העתק')}</button></span></div>
        ${this.row('heartbeat', tr('פעימת חיים'), tr('מופעל, כל {n} שניות', { n: v.heartbeat_s }), false, false)}
        ${pushSetupNotes(v).map((n) => html`<div class=${`note ${n.tone}`} role="note" data-push-note=${n.code}>${n.text}</div>`)}
        ${v.received ? html`<span class="hint" data-push-received>${v.received.messages ? tr('התקבלו {n} הודעות מה־NVR', { n: v.received.messages }) : tr('עוד לא התקבלה הודעה מה־NVR')}</span>` : nothing}
        <recorder-push-apply recorder-id=${this.recorderId} .setup=${v} @push-recheck=${() => void this.load()}></recorder-push-apply>
      ` : nothing}
      ${this.help ? html`<recorder-push-help open recorder-id=${this.recorderId} .setup=${v} @close=${() => (this.help = false)}></recorder-push-help>` : nothing}
    </div>`;
  }

  static styles = css`
    ${hostBlockStyles}
    .box {
      display: grid;
      gap: calc(var(--sw-s-1) * 1.5);
      padding-block: var(--sw-s-2);
      border-block-start: thin solid var(--sw-border);
      min-inline-size: 0;
    }
    .head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-3);
      min-block-size: calc(var(--sw-s-10) + var(--sw-s-1));
    }
    .acts {
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-2);
    }
    .label {
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text);
    }
    .hint {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
    }
    .row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: var(--sw-s-2);
      padding-block: calc(var(--sw-s-1) * 1.5);
      font-size: var(--sw-fs-sm);
    }
    .k {
      color: var(--sw-text-2);
    }
    .v {
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-2);
      min-inline-size: 0;
      overflow-wrap: anywhere;
      color: var(--sw-text);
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
    }
    /* REVIEW-2600C L6: "איך מגדירים?", "הצג" / "הסתר" and "העתק" are 44 px targets for a finger (the phone, a touch tablet) */
    @media (pointer: coarse) {
      .linkbtn {
        min-block-size: var(--sw-check-touch);
      }
    }
    .note {
      font-size: var(--sw-fs-sm);
      padding: var(--sw-s-2) calc(var(--sw-s-1) * 2.5);
      border-radius: var(--sw-r-xs);
      background: var(--sw-surface-2);
      color: var(--sw-text);
    }
    .note.warn {
      background: var(--sw-warning-bg, var(--sw-surface-2));
      color: var(--sw-warning-text);
    }
    .err {
      margin: 0;
      font-size: var(--sw-fs-sm);
      color: var(--sw-danger-text, var(--sw-danger));
    }
    ${ltrStyles}
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    'nvr-push-setup': NvrPushSetup;
  }
}
