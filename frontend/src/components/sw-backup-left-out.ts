import { LitElement, css, html, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { LEFT_OUT_TEXT, leftOutLine, leftOutNames, type LeftOutWhen } from '../i18n/backup-left-out';

/**
 * BACKUP-NOT-INCLUDED-2820: what a backup does not have, in one line that opens to the whole list. On the backup page, in the restore dialog and after
 * a restore. `codes`: null - an archive that does not say; undefined - an older server, nothing is shown.
 */
@customElement('sw-backup-left-out')
export class SwBackupLeftOut extends LitElement {
  @property({ attribute: false }) codes?: readonly string[] | null;
  @property() when: LeftOutWhen = 'now';

  static styles = css`
    :host {
      display: block;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    details {
      padding-block: var(--sw-s-1h);
    }
    summary {
      cursor: pointer;
    }
    summary:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    .lists {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
      gap: var(--sw-s-1) var(--sw-s-6);
      margin-block-start: var(--sw-s-1h);
    }
    b {
      font-weight: var(--sw-fw-semibold);
    }
    ul {
      margin: calc(var(--sw-s-1) / 2) 0 0;
      padding-inline-start: var(--sw-s-4h);
    }
  `;

  render() {
    if (this.codes === undefined) return nothing;
    const line = leftOutLine(this.codes, this.when);
    if (!line) return nothing;
    const { lost, again } = leftOutNames(this.codes);
    const list = (title: string, names: string[]) => (names.length ? html`<div><b>${title}</b><ul>${names.map((n) => html`<li>${n}</li>`)}</ul></div>` : nothing);
    return html`<details><summary>${line}</summary>
      <div class="lists">${list(LEFT_OUT_TEXT.lost, lost)}${list(LEFT_OUT_TEXT.again, again)}</div>
      ${this.when === 'now' ? nothing : html`<div>${LEFT_OUT_TEXT.stays}</div>`}
    </details>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'sw-backup-left-out': SwBackupLeftOut;
  }
}
