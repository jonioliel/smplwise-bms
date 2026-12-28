import { LitElement, css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import './sw-button';
import './sw-dialog';
import { createBackup, missingPartsText, type BackupEntry } from '../api/backup';
import { describeError } from '../api/client';
import { tr } from '../i18n/msg/system-a';

/**
 * BACKUP-START-HERE-2830: measurements that were removed on purpose are missing in every backup from then on. "It is meant" makes a backup
 * that the next ones are compared with, so the warning ends. Sits beside the mark of the last backup and sends `started` with the new entry.
 */
@customElement('sw-backup-start-here')
export class SwBackupStartHere extends LitElement {
  @property({ attribute: false }) backup!: BackupEntry;
  /** How long the backup that has them is kept (`backup.measurements_hold_days`); null: the settings did not load, so no number is promised. */
  @property({ attribute: false }) days: number | null = null;
  @property({ type: Boolean }) disabled = false;
  @state() private asking = false;
  @state() private busy = false;
  @state() private error = '';

  static styles = css`
    button {
      border: 0;
      padding: 2px;
      background: none;
      font: inherit;
      font-weight: var(--sw-fw-semibold);
      color: inherit;
      text-decoration: underline;
      text-underline-offset: 2px;
      cursor: pointer;
    }
    button:disabled {
      opacity: 0.5;
      cursor: default;
    }
    button:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    p {
      margin: 0 0 var(--sw-s-2);
      color: var(--sw-text);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-regular);
    }
    .err {
      color: var(--sw-danger-text);
    }
  `;

  private async start() {
    this.busy = true;
    this.error = '';
    try {
      const entry = await createBackup({ start_here: true });
      this.asking = false;
      this.dispatchEvent(new CustomEvent<BackupEntry>('started', { detail: entry }));
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private kept(): string {
    if (this.days === null) return tr('ייווצר גיבוי חדש, ומעכשיו משווים אליו. הגיבוי הקודם עם המדידות יישמר כמספר הימים שנקבע בהגדרות.');
    return this.days > 10
      ? tr('ייווצר גיבוי חדש, ומעכשיו משווים אליו. הגיבוי הקודם עם המדידות יישמר עוד {n} יום.', { n: this.days })
      : tr('ייווצר גיבוי חדש, ומעכשיו משווים אליו. הגיבוי הקודם עם המדידות יישמר עוד {n} ימים.', { n: this.days });
  }

  render() {
    return html`<button type="button" data-start-here ?disabled=${this.disabled} @click=${() => { this.error = ''; this.asking = true; }}>${tr('זה בכוונה, להתחיל מכאן')}</button>
      ${this.asking ? html`<sw-dialog open ?locked=${this.busy} heading=${tr('להתחיל מכאן?')} subheading=${missingPartsText(this.backup)} data-start-here-dialog @close=${() => (this.asking = false)}>
        <p>${this.kept()}</p>
        <p>${tr('לוחצים רק אם המדידות נמחקו או הוחלפו בכוונה. אם לא ברור למה הן חסרות, קודם מבררים.')}</p>
        ${this.busy ? html`<p role="status" data-start-here-busy>${tr('הגיבוי נוצר עכשיו. גיבוי גדול יכול לקחת כמה דקות ויותר.')}</p>` : nothing}
        ${this.error ? html`<p class="err" role="alert" data-start-here-error>${this.error}</p>` : nothing}
        <div slot="footer"><sw-button variant="primary" ?disabled=${this.busy} data-start-here-go @click=${() => void this.start()}>${this.busy ? tr('עובד…') : tr('להתחיל מכאן')}</sw-button><sw-button variant="ghost" ?disabled=${this.busy} @click=${() => (this.asking = false)}>${tr('ביטול')}</sw-button></div>
      </sw-dialog>` : nothing}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'sw-backup-start-here': SwBackupStartHere;
  }
}
