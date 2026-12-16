import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import './sw-button';
import './sw-dialog';
import './sw-field';
import './sw-icon';
import { ApiError, describeError } from '../api/client';
import { physicalOutcome } from '../api/physical-outcome';
import {
  cameraRebootJob, rebootRecorder, recorderRebootState, startCameraReboot, stopCameraReboot,
  type BulkRebootJob, type RecorderRebootState,
} from '../api/recorder-reboot';
import { commandHold, holdText } from '../screens/nvr-system-logic';
import { confirmDialog } from './confirm-dialog';
import { focusIfLost } from './focus-return';
import {
  backText, cameraConfirmLines, cameraReasonText, isRunning, jobCountsText, jobStateText, jobTone, reasonText, recorderReasonText, resultText,
  resultTone, shownItems, unverifiedRecorderText, type Tone,
} from './recorder-reboot-logic';
import { tr } from '../i18n/msg/components';
import { uiLocale } from '../i18n/locale';
import { hostBlockStyles } from '../styles/fragments';
import { settingsStyles } from '../styles/settings';

const POLL_MS = 1500;

function clock(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString(uiLocale(), { hour: '2-digit', minute: '2-digit' });
}

/**
 * BULK-REBOOT-2631 (owner request 11.12): "אתחול כל המצלמות" and "אתחול המקליט" of one recorder (Settings › connections › the NVR system
 * card), for Hikvision and Provision-ISR. What the caller may do comes from GET /recorders/{id}/reboot: a button the server says cannot be
 * used now is disabled with the reason in plain words (the writes switch, the permission, the vendor - Provision has no camera reboot
 * through the recorder -, a job already running, the recorder's own restart). The camera reboot asks first (how many cameras, the
 * downtime, the recordings, the pace, the cooldown), then runs on the server: this panel only shows its progress and each camera's honest
 * result ("נשלחה" = the recorder accepted the command), polling while it runs; "עצור" sends nothing more. The recorder reboot keeps the
 * typed word RESTART. Fires `recorder-reboot-changed` (bubbles) after a command so the host refreshes its change list.
 */
@customElement('recorder-reboot-panel')
export class RecorderRebootPanel extends LitElement {
  @property({ attribute: 'recorder-id' }) recorderId = 'nvr-1';
  /** The recorder's name for the confirmations (empty with a single recorder). */
  @property({ attribute: 'recorder-name' }) recorderName = '';
  @state() private st: RecorderRebootState | null = null;
  @state() private noAccess = false;
  @state() private loadError = '';
  @state() private job: BulkRebootJob | null = null;
  @state() private busy = false;
  @state() private showAll = false;
  @state() private nvrOpen = false;
  @state() private word = '';
  @state() private msg = '';
  @state() private tone: Tone = 'ok';
  private timer: number | undefined;
  private gen = 0;

  connectedCallback() {
    super.connectedCallback();
    void this.load();
  }

  disconnectedCallback() {
    this.stopPoll();
    super.disconnectedCallback();
  }

  protected willUpdate(changed: Map<string, unknown>) {
    if (changed.has('recorderId') && changed.get('recorderId') !== undefined) {
      this.stopPoll();
      this.st = null;
      this.job = null;
      this.msg = '';
      this.showAll = false;
      this.nvrOpen = false;
      void this.load();
    }
  }

  private stopPoll() {
    if (this.timer !== undefined) window.clearTimeout(this.timer);
    this.timer = undefined;
  }

  private async load() {
    const gen = ++this.gen;
    const rid = this.recorderId;
    try {
      const st = await recorderRebootState(rid);
      if (gen !== this.gen || rid !== this.recorderId) return;
      this.st = st;
      this.noAccess = false;
      this.loadError = '';
      this.setJob(st.job);
    } catch (err) {
      if (gen !== this.gen || rid !== this.recorderId) return;
      // no read permission on the recorder, or a server without this route: the panel is simply not drawn
      this.noAccess = err instanceof ApiError && (err.status === 403 || err.status === 404);
      this.loadError = this.noAccess ? '' : describeError(err);
    }
  }

  private setJob(job: BulkRebootJob | null) {
    const was = isRunning(this.job);
    this.job = job;
    this.stopPoll();
    if (isRunning(job)) {
      this.timer = window.setTimeout(() => void this.poll(), POLL_MS);
    } else if (was && job) {
      this.changed();
      void this.load(); // the buttons' state after the job (cooldowns, the recorder reboot free again)
    }
  }

  private async poll() {
    const job = this.job;
    if (!job || !this.isConnected) return;
    try {
      const next = await cameraRebootJob(this.recorderId, job.id);
      if (next.recorder_id === this.recorderId) this.setJob(next);
    } catch {
      this.timer = window.setTimeout(() => void this.poll(), POLL_MS * 2); // a missed read is read again; nothing is ever re-sent
    }
  }

  private changed() {
    this.dispatchEvent(new CustomEvent('recorder-reboot-changed', { bubbles: true, composed: true, detail: { recorderId: this.recorderId } }));
  }

  private say(text: string, tone: Tone) {
    this.msg = text;
    this.tone = tone;
    void this.updateComplete.then(() => focusIfLost(this.renderRoot.querySelector<HTMLElement>('[data-reboot-msg]')));
  }

  private async askCameras() {
    const st = this.st;
    if (!st || this.busy || !st.cameras.can_start) return;
    const rid = this.recorderId;
    const count = st.cameras.count;
    const ok = await confirmDialog({
      heading: tr('אתחול כל המצלמות'),
      body: cameraConfirmLines(st, this.recorderName).join('\n'),
      confirmLabel: tr('אתחל {n} מצלמות', { n: count }),
      danger: true,
      focusCancel: true,
    });
    if (!ok || rid !== this.recorderId) return; // the recorder changed while the question was open: nothing is sent
    this.busy = true;
    this.msg = '';
    this.showAll = false;
    try {
      this.setJob(await startCameraReboot(rid, count));
    } catch (err) {
      this.say(tr('אתחול המצלמות לא התחיל: {e}', { e: describeError(err) }), 'err');
      void this.load();
    } finally {
      this.busy = false;
    }
  }

  private async stop() {
    const job = this.job;
    if (!job || !isRunning(job)) return;
    try {
      this.setJob(await stopCameraReboot(this.recorderId, job.id));
    } catch (err) {
      this.say(describeError(err), 'err');
    }
  }

  private async runRecorder() {
    const rid = this.recorderId;
    const word = this.word;
    this.nvrOpen = false;
    if (this.busy) return;
    this.busy = true;
    this.msg = '';
    const label = tr('הפעלה מחדש של המקליט');
    try {
      await rebootRecorder(rid, word);
      this.say(tr('המקליט קיבל את פקודת ההפעלה מחדש · כמה דקות בלי לייב ובלי הקלטה · נרשם באודיט.'), 'ok');
      this.changed();
    } catch (err) {
      const hold = commandHold(err);
      if (hold !== null) this.say(holdText(label, hold), 'warn');
      else if (physicalOutcome(err) === 'unknown') this.say(tr('{label}: לא ידוע אם המקליט קיבל את הפקודה · בדקו במקום לפני לחיצה חוזרת', { label }), 'warn');
      else this.say(`${label}: ${describeError(err)}`, 'err');
    } finally {
      this.busy = false;
      void this.load();
    }
  }

  private renderJob(job: BulkRebootJob) {
    const items = shownItems(job, this.showAll);
    const hiddenSent = job.items.length - items.length;
    const tone = jobTone(job);
    return html`<div class="job" data-reboot-job=${job.state} aria-live="polite">
      <div class="jobhead">
        <span class=${`msg ${tone === 'muted' ? 'warn' : tone}`} data-reboot-job-state>${jobStateText(job)}</span>
        ${isRunning(job) ? html`<sw-button size="sm" variant="ghost" icon="close" data-reboot-stop @click=${() => void this.stop()}>${tr('עצור')}</sw-button>` : nothing}
      </div>
      <div class="hint" data-reboot-job-counts>${jobCountsText(job)}</div>
      ${items.length || hiddenSent
        ? html`<ul class="chips" data-reboot-items>
            ${items.map((i) => {
              const why = reasonText(i);
              const back = backText(i);
              return html`<li class=${`chip ${resultTone(i.result)}`} data-reboot-item=${i.channel} data-result=${i.result}>
                <i class="dot" aria-hidden="true"></i><span class="nm">${i.name}</span><span class="rs">${resultText(i.result)}${why ? ` · ${why}` : ''}${back ? ` · ${back}` : ''}</span>
              </li>`;
            })}
            ${hiddenSent > 0 && !this.showAll ? html`<li class="chip ok" data-reboot-sent-rest><i class="dot" aria-hidden="true"></i>${tr('נשלח ל־{n} מצלמות', { n: hiddenSent })}</li>` : nothing}
          </ul>
          ${job.items.length > 0 && (hiddenSent > 0 || this.showAll)
            ? html`<button type="button" class="linkbtn" data-reboot-show-all @click=${() => (this.showAll = !this.showAll)}>${this.showAll ? tr('הצג רק חריגים') : tr('הצג את כל המצלמות')}</button>`
            : nothing}`
        : nothing}
      <div class="hint">${tr('״נשלחה״ = המקליט קיבל את הפקודה. מצלמה חוזרת בדרך כלל תוך 1–2 דקות.')}</div>
    </div>`;
  }

  render() {
    if (this.noAccess) return nothing;
    const st = this.st;
    if (!st) {
      return this.loadError
        ? html`<div class="hint" data-reboot-load-error>${tr('מצב האתחול לא נקרא: {e}', { e: this.loadError })}</div>`
        : html`<div class="hint">${tr('קורא את מצב האתחול…')}</div>`;
    }
    const cams = st.cameras;
    const rec = st.recorder;
    const camWhy = cameraReasonText(cams.reason);
    const recWhy = recorderReasonText(rec.reason, rec.hold_s);
    const unverified = unverifiedRecorderText(st);
    const job = this.job;
    return html`<div class="panel" data-reboot-panel=${st.vendor}>
      <div class="line" data-reboot-cameras=${cams.can_start ? 'ready' : cams.reason ?? 'blocked'}>
        <sw-button size="sm" variant="danger" icon="refresh" ?disabled=${!cams.can_start || this.busy} aria-describedby=${camWhy ? 'reboot-cams-why' : nothing}
          data-reboot-cameras-run @click=${() => void this.askCameras()}>${tr('אתחול כל המצלמות…')}</sw-button>
        ${cams.supported && cams.count > 0 ? html`<span class="hint">${tr('{n} מצלמות · כל אחת כ־{m} דק׳ בלי לייב והקלטה', { n: cams.count, m: Math.max(1, Math.round(cams.down_s / 60)) })}</span>` : nothing}
        ${camWhy ? html`<span class="why" id="reboot-cams-why" data-reboot-cameras-why=${cams.reason ?? ''}>${camWhy}</span>` : nothing}
      </div>
      <div class="line" data-reboot-recorder=${rec.can_reboot ? 'ready' : rec.reason ?? 'blocked'}>
        <sw-button size="sm" variant="danger" icon="refresh" ?disabled=${!rec.can_reboot || this.busy} aria-describedby=${recWhy ? 'reboot-rec-why' : nothing}
          data-nvr-reboot @click=${() => { this.word = ''; this.nvrOpen = true; }}>${tr('אתחול המקליט…')}</sw-button>
        ${rec.supported ? html`<span class="hint">${tr('כמה דקות בלי לייב ובלי הקלטה בכל המצלמות')}</span>` : nothing}
        ${recWhy ? html`<span class="why" id="reboot-rec-why" data-reboot-recorder-why=${rec.reason ?? ''}>${recWhy}</span>` : nothing}
        ${unverified ? html`<span class="hint" data-reboot-unverified>${unverified}</span>` : nothing}
      </div>
      ${st.rebooting_until
        ? html`<div class="msg warn" role="status" data-reboot-window><sw-icon name="refresh" size=${13}></sw-icon>${tr('המקליט בהפעלה מחדש · ההתראות עליו מושהות עד {t}', { t: clock(st.rebooting_until) })}</div>`
        : nothing}
      ${job ? this.renderJob(job) : nothing}
      ${this.msg
        ? html`<div class=${`msg ${this.tone === 'muted' ? 'warn' : this.tone}`} role=${this.tone === 'err' ? 'alert' : 'status'} tabindex="-1" data-reboot-msg=${this.tone}>
            <sw-icon name=${this.tone === 'ok' ? 'check' : 'warning'} size=${13}></sw-icon>${this.msg}</div>`
        : nothing}
      ${this.nvrOpen
        ? html`<sw-dialog open heading=${tr('אתחול המקליט')} subheading=${this.recorderName ? `${this.recorderName} · ${tr('כמה דקות אין לייב ואין הקלטה')}` : tr('כמה דקות אין לייב ואין הקלטה')} data-nvr-reboot-dialog @close=${() => (this.nvrOpen = false)}>
            <div class="dlgtext">${tr('כל המצלמות של המקליט לא יוצגו ולא יוקלטו עד שיחזור. ההתראות עליו מושהות לזמן הזה.')}</div>
            ${unverified ? html`<div class="dlgtext">${unverified}</div>` : nothing}
            <div class="dlgtext">${tr('הקלד')} <b>RESTART</b> ${tr('כדי לאשר. הפעולה נרשמת באודיט עם שם המשתמש.')}</div>
            <sw-field label=${tr('אישור')}><input data-ltr data-nvr-reboot-word .value=${this.word} @input=${(e: Event) => (this.word = (e.target as HTMLInputElement).value)} /></sw-field>
            <div slot="footer"><sw-button variant="danger" ?disabled=${this.busy || this.word.trim().toUpperCase() !== 'RESTART'} data-nvr-reboot-run @click=${() => void this.runRecorder()}>${tr('הפעל מחדש')}</sw-button><sw-button variant="ghost" @click=${() => (this.nvrOpen = false)}>${tr('ביטול')}</sw-button></div>
          </sw-dialog>`
        : nothing}
    </div>`;
  }

  static styles = [
    settingsStyles,
    css`
      ${hostBlockStyles}
      .panel {
        display: grid;
        gap: var(--sw-s-2);
        min-inline-size: 0;
      }
      .line {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--sw-s-1) var(--sw-s-2);
        min-inline-size: 0;
      }
      .why {
        flex-basis: 100%;
        font-size: var(--sw-fs-xs);
        color: var(--sw-warning-text);
      }
      .job {
        display: grid;
        gap: var(--sw-s-1);
        padding: var(--sw-s-2);
        border-radius: var(--sw-r-xs);
        background: var(--sw-surface-2);
        min-inline-size: 0;
      }
      .jobhead {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--sw-s-2);
      }
      .chips {
        margin: 0;
        padding: 0;
        list-style: none;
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
        min-inline-size: 0;
      }
      .chip .nm {
        color: var(--sw-text);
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
      .chip.err {
        color: var(--sw-danger-text, var(--sw-danger));
      }
      .chip.err .dot {
        background: var(--sw-danger);
      }
      .linkbtn {
        justify-self: start;
        background: none;
        border: 0;
        padding: var(--sw-s-1);
        min-block-size: var(--sw-s-8);
        color: var(--sw-accent-text, var(--sw-accent));
        font: inherit;
        font-size: var(--sw-fs-sm);
        cursor: pointer;
      }
      @media (pointer: coarse) {
        .linkbtn {
          min-block-size: var(--sw-check-touch);
        }
      }
      .dlgtext {
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
        line-height: 1.5;
        margin-block-end: var(--sw-s-2);
      }
    `,
  ];
}

declare global {
  interface HTMLElementTagNameMap {
    'recorder-reboot-panel': RecorderRebootPanel;
  }
}
