import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import './sw-button';
import { describeError } from '../api/client';
import { PRIMARY_RECORDER, applyRecorderPushSetup, type RecorderPushApplied, type RecorderPushSetup } from '../api/recorders';
import { session } from '../api/session';
import { systemAdminOf } from '../api/system-admin';
import { WRITES_SWITCH_HREF, applyBlockers, applyResultLines, blockText } from './recorder-push-apply-logic';
import { tr } from '../i18n/msg/components';
import { hostBlockStyles } from '../styles/fragments';

/** The writes switch of this recorder when a host shows it on the same page (the connection form: `nvr-writes-switch` beside "יעד
 * דחיפת התראות"), searched up through the shadow roots. */
function writesSwitchNear(from: Node, recorderId: string): HTMLElement | null {
  let node: Node | null = from;
  while (node) {
    const root = node.getRootNode() as Document | ShadowRoot;
    const hit = root.querySelector<HTMLElement>(`nvr-writes-switch[recorder-id="${CSS.escape(recorderId)}"]`);
    if (hit) return hit;
    node = root instanceof ShadowRoot ? root.host : null;
  }
  return null;
}

/**
 * NVR-PUSH-AUTOCONF-2620 (owner 10.12): "הגדר את המקליט אוטומטית" - Arx sets the Provision-ISR recorder's alarm server itself (POST
 * /recorders/{id}/push-setup/apply) instead of the installer typing the values. Drawn by "יעד דחיפת התראות" (nvr-push-setup) and by the
 * "איך מגדירים?" dialog (recorder-push-help) once the values were read (`setup`): that read is a system administrator's and answers 409 for
 * any other vendor, so the button shows only to a system administrator, on a Provision-ISR recorder.
 *
 * Blocked (the server's `auto_configure.reasons`): the button is disabled and each reason is said in plain words; for the writes switch a
 * link goes to it (scrolled to when it is on the same page, else Settings › connection). A press asks first, inline (no second dialog,
 * no scrolling): what Arx will write and that it is recorded. Then "המקליט הוגדר. ממתין להודעה ראשונה…", what is still missing (the events
 * mode, a form that cannot keep the path) and the messages received; "בדוק שוב" asks the host to read the values again (one audited
 * read per press, never on a timer). A refusal shows the server's reason in the interface language. Fires `push-recheck`, `push-applied`
 * and `push-writes-goto` (the dialog closes itself on it).
 */
@customElement('recorder-push-apply')
export class RecorderPushApply extends LitElement {
  @property({ attribute: 'recorder-id' }) recorderId = PRIMARY_RECORDER;
  /** The values the host read (GET /push-setup); nothing is drawn without them. */
  @property({ attribute: false }) setup: RecorderPushSetup | null = null;
  @state() private confirming = false;
  @state() private busy = false;
  @state() private error = '';
  @state() private result: RecorderPushApplied | null = null;
  /** The `setup` the result was drawn from; a newer one (after "בדוק שוב") gives the lines' events mode and messages. */
  @state() private resultSetup: RecorderPushSetup | null = null;
  /** The writes switch turned on / off beside this panel since the values were read (null: not touched). */
  @state() private writesOn: boolean | null = null;

  private readonly onWrites = (e: Event) => {
    const d = (e as CustomEvent<{ recorderId?: string; enabled?: boolean }>).detail;
    if (d?.recorderId === this.recorderId && typeof d.enabled === 'boolean') this.writesOn = d.enabled;
  };

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('writes-changed', this.onWrites);
  }

  disconnectedCallback() {
    window.removeEventListener('writes-changed', this.onWrites);
    super.disconnectedCallback();
  }

  protected willUpdate(changed: Map<string, unknown>) {
    if (changed.has('recorderId') && changed.get('recorderId') !== undefined) {
      this.result = null;
      this.confirming = false;
      this.error = '';
      this.writesOn = null;
    }
    if (changed.has('setup') && this.setup && changed.get('setup') !== undefined) this.writesOn = null; // a fresh read knows the switch
  }

  private async run() {
    this.busy = true;
    this.error = '';
    try {
      this.result = await applyRecorderPushSetup(this.recorderId);
      this.resultSetup = this.setup;
      this.dispatchEvent(new CustomEvent('push-applied', { detail: { recorderId: this.recorderId, applied: this.result.applied } }));
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
      this.confirming = false;
    }
  }

  private goWrites() {
    const near = writesSwitchNear(this, this.recorderId);
    this.dispatchEvent(new Event('push-writes-goto', { bubbles: true, composed: true }));
    if (near) near.scrollIntoView({ block: 'nearest' });
    else window.location.hash = WRITES_SWITCH_HREF;
  }

  render() {
    const v = this.setup;
    if (!v || !systemAdminOf(session.me)) return nothing;
    const blocked = applyBlockers(v, this.writesOn);
    const r = this.result;
    const lines = r ? applyResultLines(r, this.setup !== this.resultSetup ? v : null) : [];
    const phase = this.busy ? 'busy' : r ? (r.applied ? 'applied' : 'mismatch') : this.error ? 'error' : blocked.length ? 'blocked' : 'ready';
    return html`<div class="apply" data-push-apply=${phase}>
      ${this.confirming
        ? html`<div class="confirm" role="group" aria-label=${tr('הגדר את המקליט אוטומטית')} data-push-apply-confirm>
            <span class="tx">${tr('Arx יכתוב בעמוד שרת ההתראות של המקליט את הכתובת, הפורט, הנתיב ופעימת חיים כל {n} שניות, במקום מה שמוגדר שם עכשיו. הפעולה נרשמת ביומן.', { n: 30 })}</span>
            <span class="row"><sw-button size="sm" variant="primary" data-push-apply-yes ?disabled=${this.busy} @click=${() => void this.run()}>${this.busy ? tr('מגדיר…') : tr('הגדר')}</sw-button>
            <sw-button size="sm" variant="ghost" data-push-apply-no ?disabled=${this.busy} @click=${() => (this.confirming = false)}>${tr('ביטול')}</sw-button></span>
          </div>`
        : !r || !r.applied
          ? html`<span class="row"><sw-button size="sm" data-push-apply-run ?disabled=${blocked.length > 0} @click=${() => { this.error = ''; this.confirming = true; }}>${tr('הגדר את המקליט אוטומטית')}</sw-button></span>`
          : nothing}
      ${!this.confirming && blocked.length ? html`<ul class="why">${blocked.map((b) => html`<li data-push-apply-why=${b}>${blockText(b, v)}${b === 'writes_off' ? html` <button type="button" class="linkbtn" data-push-apply-writes @click=${() => this.goWrites()}>${tr('למתג')}</button>` : nothing}</li>`)}</ul>` : nothing}
      ${lines.length ? html`<div class="st" role="status">${lines.map((l) => html`<span class=${`chip ${l.tone}`} data-push-apply-line=${l.code}><i class="dot" aria-hidden="true"></i>${l.text}</span>`)}
        <button type="button" class="linkbtn" data-push-apply-recheck @click=${() => this.dispatchEvent(new CustomEvent('push-recheck'))}>${tr('בדוק שוב')}</button></div>` : nothing}
      ${this.error ? html`<p class="err" role="alert" data-push-apply-error>${this.error}</p>` : nothing}
    </div>`;
  }

  static styles = css`
    ${hostBlockStyles}
    .apply {
      display: grid;
      gap: var(--sw-s-1);
      min-inline-size: 0;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text);
    }
    .row {
      display: inline-flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--sw-s-2);
    }
    .confirm {
      display: grid;
      gap: var(--sw-s-1);
      padding: var(--sw-s-2) calc(var(--sw-s-1) * 2.5);
      border-radius: var(--sw-r-xs);
      background: var(--sw-surface-2);
    }
    .tx {
      color: var(--sw-text-2);
      line-height: 1.5;
    }
    .why {
      margin: 0;
      padding: 0;
      list-style: none;
      display: grid;
      gap: var(--sw-s-1);
      font-size: var(--sw-fs-xs);
      color: var(--sw-warning-text);
    }
    .st {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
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
    .linkbtn {
      background: none;
      border: 0;
      padding: var(--sw-s-1);
      min-block-size: var(--sw-s-8);
      color: var(--sw-accent-text, var(--sw-accent));
      font: inherit;
      cursor: pointer;
    }
    @media (pointer: coarse) {
      .linkbtn {
        min-block-size: var(--sw-check-touch);
      }
    }
    .err {
      margin: 0;
      font-size: var(--sw-fs-sm);
      color: var(--sw-danger-text, var(--sw-danger));
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    'recorder-push-apply': RecorderPushApply;
  }
}
