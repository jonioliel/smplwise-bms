import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import '../components/sw-checkbox';
import '../components/sw-icon';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import { pt } from '../i18n/page-access';
import { RECORDER_RIGHTS, rightsOf, setRight, type RecorderAccess, type RecorderRight, type RecorderRights } from './model';
import { OTHER_SOURCES, RECORDERS, SOURCES, type Recorder, type Subject } from './fixtures';

/**
 * PAGE-ACCESS-2770 (mockup): access by recorder - all recorders, or a line for each; per line live, recordings and export. The cameras
 * that belong to no recorder stand on a line of their own. The count beside each line is what the user's LOCATION lets in from that
 * recorder: a camera shows only when both allow it. Reports `recorders-change` (the new RecorderAccess); the host owns the state.
 */
@customElement('page-access-recorders')
export class PageAccessRecorders extends LitElement {
  @property({ attribute: false }) subject: Subject | null = null;
  @property({ attribute: false }) access: RecorderAccess = { mode: 'all', all: { live: true, rec: true, exp: true }, each: {} };
  /** The page choice closes the recordings (then no recorder may open them). */
  @property({ type: Boolean }) recordingsShut = false;
  @property({ type: Boolean }) locked = false;

  static styles = css`
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-3);
      min-block-size: 0;
    }
    .top {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--sw-s-2) var(--sw-s-4);
    }
    .and {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
      min-inline-size: 0;
    }
    .and sw-icon {
      flex: none;
      color: var(--sw-accent-text);
    }
    .and b {
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text);
      white-space: nowrap;
    }
    .note {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      padding: var(--sw-s-2) var(--sw-s-3);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
    .table {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(88px, auto) repeat(3, minmax(64px, 96px));
      align-items: center;
      column-gap: var(--sw-s-3);
      min-inline-size: 0;
    }
    .th {
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text-3);
      padding-block: var(--sw-s-2);
      border-block-end: 1px solid var(--sw-border-strong);
    }
    .th.c,
    .c {
      text-align: center;
      justify-self: stretch;
      display: flex;
      justify-content: center;
    }
    .td {
      min-block-size: 56px;
      display: flex;
      align-items: center;
      border-block-end: 1px solid var(--sw-border);
      min-inline-size: 0;
    }
    .name {
      flex-direction: column;
      align-items: flex-start;
      justify-content: center;
      gap: 2px;
    }
    .name b {
      font-size: var(--sw-fs-base);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading, var(--sw-text));
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      max-inline-size: 100%;
    }
    .name span {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      max-inline-size: 100%;
    }
    .sees {
      font-size: var(--sw-fs-sm);
      font-variant-numeric: tabular-nums;
      color: var(--sw-text-2);
      white-space: nowrap;
    }
    .sees.zero {
      color: var(--sw-text-3);
    }
    .allrow .td {
      background: var(--sw-accent-soft);
    }
    .allrow .td:first-child {
      border-start-start-radius: var(--sw-r-sm);
      border-end-start-radius: var(--sw-r-sm);
      padding-inline-start: var(--sw-s-3);
    }
    .allrow .td:last-child {
      border-start-end-radius: var(--sw-r-sm);
      border-end-end-radius: var(--sw-r-sm);
    }
    .allrow .td,
    .allrow .td + .td {
      margin-inline: 0;
    }
    /* the line of the sources without a recorder stands apart from the recorders */
    .sep {
      grid-column: 1 / -1;
      block-size: var(--sw-s-3);
    }
    @media (max-width: 599px) {
      .table {
        grid-template-columns: minmax(0, 1fr) repeat(3, 44px);
        column-gap: var(--sw-s-2);
      }
      .seescol {
        display: none;
      }
      .name .ph {
        display: inline;
      }
    }
    .name .ph {
      display: none;
    }
  `;

  private fire(next: RecorderAccess): void {
    this.dispatchEvent(new CustomEvent<RecorderAccess>('recorders-change', { detail: next, bubbles: true, composed: true }));
  }

  private setMode(mode: 'all' | 'list'): void {
    const a = this.access;
    if (mode === a.mode) return;
    // from "all" to a list: every recorder starts with the rights the whole line had
    const each = mode === 'list' ? Object.fromEntries(SOURCES.map((s) => [s.id, a.each[s.id] ?? a.all])) : a.each;
    this.fire({ ...a, mode, each });
  }

  private setOne(id: string | null, k: RecorderRight, on: boolean): void {
    const a = this.access;
    if (id === null) {
      this.fire({ ...a, all: setRight(a.all, k, on) });
      return;
    }
    this.fire({ ...a, each: { ...a.each, [id]: setRight(rightsOf(a, id), k, on) } });
  }

  private box(id: string | null, label: string, r: RecorderRights, k: RecorderRight, locked: boolean): TemplateResult {
    const shut = this.recordingsShut && k !== 'live';
    return html`<div class="td c"><sw-checkbox labelHidden label=${`${label} · ${pt(k)}`} ?checked=${!shut && (this.locked || r[k])} ?disabled=${locked || shut || this.locked}
      @change=${(e: CustomEvent<{ checked: boolean }>) => this.setOne(id, k, e.detail.checked)}></sw-checkbox></div>`;
  }

  private line(s: Recorder): TemplateResult {
    const a = this.access;
    const r = rightsOf(a, s.id);
    const seen = r.live || r.rec ? (this.subject?.inPlace[s.id] ?? 0) : 0;
    const name = pt(s.name);
    return html`<div class="td name" data-recorder=${s.id}><b>${name}</b><span>${pt(s.sub)}<span class="ph"> · ${pt('seesOf', { n: seen, m: s.cameras })}</span></span></div>
      <div class="td seescol"><span class="sees ${seen ? '' : 'zero'}">${pt('seesOf', { n: seen, m: s.cameras })}</span></div>
      ${RECORDER_RIGHTS.map((k) => this.box(s.id, name, r, k, a.mode === 'all'))}`;
  }

  render() {
    const a = this.access;
    const place = this.subject ? pt(this.subject.place) : '';
    return html`
      <div class="top">
        <sw-segmented label=${pt('recMode')} .options=${[{ value: 'all', label: pt('recAll') }, { value: 'list', label: pt('recList') }]} value=${a.mode} ?disabled=${this.locked}
          @change=${(e: CustomEvent<SegmentedChange>) => this.setMode(e.detail.value as 'all' | 'list')}></sw-segmented>
        <div class="and" data-rec-and><sw-icon name="info" size=${16}></sw-icon><span>${pt('recAnd')} <b>${pt('recPlace', { place })}</b></span></div>
      </div>
      ${this.recordingsShut && !this.locked ? html`<div class="note" role="status" data-rec-shut><sw-icon name="lock" size=${15}></sw-icon>${pt('recShut')}</div>` : nothing}
      <div class="table" role="group" aria-label=${pt('recMode')}>
        <div class="th">${pt('source')}</div><div class="th seescol">${pt('sees')}</div>
        ${RECORDER_RIGHTS.map((k) => html`<div class="th c">${pt(k)}</div>`)}
        ${a.mode === 'all'
          ? html`<div class="allrow" style="display: contents"><div class="td name"><b>${pt('recAllRow')}</b></div><div class="td seescol"></div>${RECORDER_RIGHTS.map((k) => this.box(null, pt('recAllRow'), a.all, k, false))}</div>`
          : nothing}
        ${RECORDERS.map((s) => this.line(s))}
        <div class="sep" aria-hidden="true"></div>
        ${this.line(OTHER_SOURCES)}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'page-access-recorders': PageAccessRecorders;
  }
}
