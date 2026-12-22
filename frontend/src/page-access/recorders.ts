import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-checkbox';
import '../components/sw-icon';
import '../components/sw-pager';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import { pt } from '../i18n/page-access';
import { RECORDER_RIGHTS, rightsOf, setRight, type RecorderAccess, type RecorderRight, type RecorderRights } from './model';
import type { RecorderSource } from '../api/page-access';
import { sourceName, sourceNote } from './draft';

/**
 * PAGE-ACCESS-2770: access by recorder - all recorders, or a line for each; per line live, recordings and export. The cameras
 * that belong to no recorder stand on a line of their own. The count beside each line is what the user's LOCATION lets in from that
 * recorder: a camera shows only when both allow it. Lines the room cannot hold are the next sheets (`sw-pager`), never a scroll. Reports `recorders-change` (the new RecorderAccess); the host owns the state.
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

  /** The recorder lines one sheet holds (measured), and the sheet shown. */
  @state() private fits = 100;
  @state() private sheet = 1;
  private ro?: ResizeObserver;

  static styles = css`
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-3);
      min-block-size: 0;
    }
    .room {
      flex: 1 1 0;
      min-block-size: 0;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .foot {
      flex: none;
      display: flex;
      justify-content: flex-end;
      padding-block-start: var(--sw-s-2);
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
    .and span {
      min-inline-size: 0;
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      overflow: hidden;
    }
    .and b {
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text);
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
      grid-template-columns: minmax(0, 1fr) minmax(calc(var(--sw-s-8) * 2.75), auto) repeat(3, minmax(calc(var(--sw-s-8) * 2), calc(var(--sw-s-8) * 3)));
      align-items: center;
      column-gap: var(--sw-s-3);
      min-inline-size: 0;
    }
    .th {
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text-3);
      padding-block: var(--sw-s-2);
      border-block-end: var(--pa-line) solid var(--sw-border-strong);
    }
    .th.c,
    .c {
      text-align: center;
      justify-self: stretch;
      display: flex;
      justify-content: center;
    }
    .td {
      min-block-size: calc(var(--sw-s-10) + var(--sw-s-4));
      display: flex;
      align-items: center;
      border-block-end: var(--pa-line) solid var(--sw-border);
      min-inline-size: 0;
    }
    .name {
      flex-direction: column;
      align-items: flex-start;
      justify-content: center;
      gap: calc(var(--sw-s-1) / 2);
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
      margin-inline-start: var(--sw-s-1h);
      padding: calc(var(--sw-s-1) / 2) var(--sw-s-2);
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
      border-block-end: var(--pa-line) solid var(--sw-border-strong);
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
        grid-template-columns: minmax(0, 1fr) repeat(3, var(--sw-touch-desktop));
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

  protected firstUpdated(): void {
    this.ro = new ResizeObserver(() => this.measure());
    const room = this.renderRoot.querySelector('.room');
    if (room) this.ro.observe(room);
  }

  disconnectedCallback(): void {
    this.ro?.disconnect();
    super.disconnectedCallback();
  }

  protected updated(): void {
    this.measure();
  }

  /** How many lines fit: the room, less the headings, the line of every source, the gap before the last line and the pager. */
  private measure(): void {
    const room = this.renderRoot.querySelector<HTMLElement>('.room');
    const line = this.renderRoot.querySelector<HTMLElement>('[data-recorder]')?.offsetHeight ?? 0;
    if (!room || !line || !room.clientHeight) return;
    const head = (this.renderRoot.querySelector<HTMLElement>('.th')?.offsetHeight ?? 0) + (this.renderRoot.querySelector<HTMLElement>('.allrow .td')?.offsetHeight ?? 0) + 14;
    const holds = (h: number) => Math.max(1, Math.floor((h - head) / line));
    const all = holds(room.clientHeight);
    this.fits = this.sources.length <= all ? this.sources.length : holds(room.clientHeight - 52);
  }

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
    return html`<div class="td name" data-recorder=${s.id}><b title=${name}>${name}${this.fresh.includes(s.id) ? html` <i class="new">${pt('tagNew')}</i>` : nothing}</b><span><span class="ph"><bdi>${pt('seesOf', { n: seen, m: s.cameras })}</bdi>${note ? ' · ' : ''}</span><bdi>${note}</bdi></span></div>
      <div class="td seescol"><span class="sees ${seen ? '' : 'zero'}">${pt('seesOf', { n: seen, m: s.cameras })}</span></div>
      ${RECORDER_RIGHTS.map((k) => this.box(s.id, name, r, k, a.mode === 'all'))}`;
  }

  render() {
    const a = this.access;
    const lines = [...this.sources.filter((s) => s.name !== null), ...this.sources.filter((s) => s.name === null)];
    const sheets = Math.max(1, Math.ceil(lines.length / Math.max(1, this.fits)));
    const at = Math.min(this.sheet, sheets);
    const shown = lines.slice((at - 1) * this.fits, at * this.fits);
    const recorders = shown.filter((s) => s.name !== null);
    const others = shown.filter((s) => s.name === null);
    return html`
      <div class="top">
        <sw-segmented label=${pt('recMode')} .options=${[{ value: 'all', label: pt('recAll') }, { value: 'list', label: pt('recList') }]} value=${a.mode} ?disabled=${this.locked}
          @change=${(e: CustomEvent<SegmentedChange>) => this.setMode(e.detail.value as 'all' | 'list')}></sw-segmented>
        <div class="and" data-rec-and><sw-icon name="info" size=${16}></sw-icon><span title=${this.place}>${pt('recAnd')} <b>${this.place}</b></span></div>
      </div>
      ${this.recordingsShut ? html`<div class="note" role="status" data-rec-shut><sw-icon name="lock" size=${15}></sw-icon>${pt('recShut')}</div>` : nothing}
      <div class="room"><div class="table" role="group" aria-label=${pt('recMode')}>
        <div class="th">${pt('source')}</div><div class="th seescol">${pt('sees')}</div>
        ${RECORDER_RIGHTS.map((k) => html`<div class="th c">${pt(k)}</div>`)}
        ${a.mode === 'all'
          ? html`<div class="allrow" style="display: contents"><div class="td name"><b>${pt('recAllRow')}</b></div><div class="td seescol"></div>${RECORDER_RIGHTS.map((k) => this.box(null, pt('recAllRow'), a.all, k, false))}</div>`
          : nothing}
        ${recorders.map((s) => this.line(s))}
        ${others.length && recorders.length ? html`<div class="sep" aria-hidden="true"></div>` : nothing}
        ${others.map((s) => this.line(s))}
      </div>
      ${sheets > 1 ? html`<div class="foot"><sw-pager .page=${at} .pages=${sheets} @page-change=${(e: CustomEvent<{ page: number }>) => (this.sheet = e.detail.page)}></sw-pager></div>` : nothing}</div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'page-access-recorders': PageAccessRecorders;
  }
}
