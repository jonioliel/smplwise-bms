import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import '../components/sw-checkbox';
import '../components/sw-icon';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import { pt } from '../i18n/page-access';
import { RECORDER_RIGHTS, rightsOf, setRight, type RecorderAccess, type RecorderRight, type RecorderRights } from './model';
import type { RecorderSource } from '../api/page-access';
import { sourceName, sourceNote } from './draft';

/**
 * PAGE-ACCESS-2770: access by recorder - all recorders, or a line for each; per line live, recordings and export. The cameras
 * that belong to no recorder stand on a line of their own. The count beside each line is what the user's LOCATION lets in from that
 * recorder: a camera shows only when both allow it. Reports `recorders-change` (the new RecorderAccess); the host owns the state.
 */
@customElement('page-access-recorders')
export class PageAccessRecorders extends LitElement {
  /** The recorders of the installation, and the line of the cameras without one (its name is null). */
  @property({ attribute: false }) sources: readonly RecorderSource[] = [];
  /** Recorders that came after the choice was saved. */
  @property({ attribute: false }) fresh: readonly string[] = [];
  /** Where the person's roles let him in, in words. */
  @property() place = '';
  @property({ attribute: false }) access: RecorderAccess = { mode: 'all', all: { live: true, rec: true, exp: true }, each: {} };
  /** The page choice closes the recordings (then no recorder may open them). */
  @property({ type: Boolean }) recordingsShut = false;
  @property({ type: Boolean }) locked = false;
  /** A system administrator: every right of every source. */
  @property({ type: Boolean }) everything = false;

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
    .name .new {
      margin-inline-start: 6px;
      padding: 2px 8px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
      font-size: var(--sw-fs-xs);
      font-style: normal;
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
    /* the line of every source: the one the recorder lines follow while "all recorders" is chosen */
    .allrow .td {
      border-block-end: 1px solid var(--sw-border-strong);
    }
    .allrow .name b {
      color: var(--sw-accent-text);
    }
    /* the line of the sources without a recorder stands apart from the recorders */
    .sep {
      grid-column: 1 / -1;
      block-size: var(--sw-s-3);
    }
    .name .ph {
      display: none;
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
  `;

  private fire(next: RecorderAccess): void {
    this.dispatchEvent(new CustomEvent<RecorderAccess>('recorders-change', { detail: next, bubbles: true, composed: true }));
  }

  private setMode(mode: 'all' | 'list'): void {
    const a = this.access;
    if (mode === a.mode) return;
    // from "all" to a list: every recorder starts with the rights the whole line had
    const each = mode === 'list' ? Object.fromEntries(this.sources.map((s) => [s.id, a.each[s.id] ?? a.all])) : a.each;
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
    return html`<div class="td c"><sw-checkbox labelHidden label=${`${label} · ${pt(k)}`} data-right=${`${id ?? 'all'}:${k}`} ?checked=${!shut && (this.everything || r[k])} ?disabled=${locked || shut || this.locked}
      @change=${(e: CustomEvent<{ checked: boolean }>) => this.setOne(id, k, e.detail.checked)}></sw-checkbox></div>`;
  }

  private line(s: RecorderSource): TemplateResult {
    const a = this.access;
    const r = rightsOf(a, s.id);
    const seen = this.everything || r.live || r.rec ? s.in_place : 0;
    const name = sourceName(s);
    const note = sourceNote(s);
    return html`<div class="td name" data-recorder=${s.id}><b title=${name}>${name}${this.fresh.includes(s.id) ? html` <i class="new">${pt('tagNew')}</i>` : nothing}</b><span>${note}<span class="ph">${note ? ' · ' : ''}${pt('seesOf', { n: seen, m: s.cameras })}</span></span></div>
      <div class="td seescol"><span class="sees ${seen ? '' : 'zero'}">${pt('seesOf', { n: seen, m: s.cameras })}</span></div>
      ${RECORDER_RIGHTS.map((k) => this.box(s.id, name, r, k, a.mode === 'all'))}`;
  }

  render() {
    const a = this.access;
    const recorders = this.sources.filter((s) => s.name !== null);
    const others = this.sources.filter((s) => s.name === null);
    return html`
      <div class="top">
        <sw-segmented label=${pt('recMode')} .options=${[{ value: 'all', label: pt('recAll') }, { value: 'list', label: pt('recList') }]} value=${a.mode} ?disabled=${this.locked}
          @change=${(e: CustomEvent<SegmentedChange>) => this.setMode(e.detail.value as 'all' | 'list')}></sw-segmented>
        <div class="and" data-rec-and><sw-icon name="info" size=${16}></sw-icon><span>${pt('recAnd')} <b>${this.place}</b></span></div>
      </div>
      ${this.recordingsShut ? html`<div class="note" role="status" data-rec-shut><sw-icon name="lock" size=${15}></sw-icon>${pt('recShut')}</div>` : nothing}
      <div class="table" role="group" aria-label=${pt('recMode')}>
        <div class="th">${pt('source')}</div><div class="th seescol">${pt('sees')}</div>
        ${RECORDER_RIGHTS.map((k) => html`<div class="th c">${pt(k)}</div>`)}
        ${a.mode === 'all'
          ? html`<div class="allrow" style="display: contents"><div class="td name"><b>${pt('recAllRow')}</b></div><div class="td seescol"></div>${RECORDER_RIGHTS.map((k) => this.box(null, pt('recAllRow'), a.all, k, false))}</div>`
          : nothing}
        ${recorders.map((s) => this.line(s))}
        ${others.length && recorders.length ? html`<div class="sep" aria-hidden="true"></div>` : nothing}
        ${others.map((s) => this.line(s))}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'page-access-recorders': PageAccessRecorders;
  }
}
