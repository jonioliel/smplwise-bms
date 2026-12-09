import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-icon';
import '../components/sw-state-panel';
import '../components/sw-badge';
import { describeError } from '../api/client';
import { cameraSources, disableHaLive, enableHaLive, sameSource, type CameraSource, type CameraSources, type PickerHaCamera } from '../api/camera-card';
import { bidi } from '../i18n/bidi';
import { cap } from '../api/session';
import { visibleRecorderGroups } from '../api/camera-visibility';
import { tr } from '../i18n/msg/devices';
import { hostBlockStyles } from '../styles/fragments';

/** `camera-picked`: the user chose a camera. `detail.name` is the camera's own name (a title for the card, if it has none). */
interface CameraPickedDetail {
  source: CameraSource;
  name: string;
}

/** AREA-CAMS-PAGING-2600: `cameras-picked` (the `multi` picker): every camera chosen, in the list's order. */
interface CamerasPickedDetail {
  cameras: CameraPickedDetail[];
}

/** The option id of a source (also its `data-camera-option`). */
const sourceId = (s: CameraSource): string => (s.kind === 'nvr' ? `nvr:${s.recorder_id}:${s.channel}` : `ha:${s.entity_id}`);

const FILTER_FROM = 8;

/**
 * The camera picker of one camera card (owner 2026-09-30): the cameras THIS user may watch, and only those (the server
 * lists them by video.live with the camera scope, `GET /devices/camera-card/sources`) - NVR channels grouped by recorder,
 * then the system's other cameras, which show a picture only.
 *
 *   <devices-camera-picker .value=${source} @camera-picked=${(e) => use(e.detail.source, e.detail.name)}></devices-camera-picker>
 *
 * A Home Assistant camera that is one of the NVR's own channels is not listed twice: it is the channel's card.
 *
 * A camera that shows a picture only has a "הצג בזרם חי" button for someone who may configure sources (`sources.configure`;
 * off by default, per camera): the server reads the camera's stream and starts it; "בטל שידור חי" turns it back into a picture.
 *
 * AREA-CAMS-PAGING-2600 (owner 09.12, up to 128 camera cards in one area): `multi` - a press marks a camera instead of picking it,
 * "בחר הכל" marks every camera of a recorder (or of the whole list, the search applied), and "הוסף N מצלמות" fires
 * `cameras-picked` {cameras}. `taken` are the cameras the area already shows (marked, not offered again); `room` is how many more
 * the area may take (the server's MAX_CAMERA_CARDS less what it has).
 */
@customElement('devices-camera-picker')
export class DevicesCameraPicker extends LitElement {
  /** The current choice (marked in the list). */
  @property({ attribute: false }) value: CameraSource | null = null;
  /** AREA-CAMS-PAGING-2600: choose many cameras at once (the layout editor's "add camera"). */
  @property({ type: Boolean }) multi = false;
  /** The cameras the area already shows (multi): listed, marked, not offered again. */
  @property({ attribute: false }) taken: CameraSource[] = [];
  /** How many more cameras may be added (multi). */
  @property({ type: Number }) room = Number.POSITIVE_INFINITY;
  /** The cameras marked so far (multi), by option id, in the order they were marked. */
  @state() private chosen = new Map<string, CameraPickedDetail>();
  @state() private data: CameraSources | null = null;
  @state() private error = '';
  @state() private filter = '';
  /** The entity whose live option is being switched (its button waits), and the last refusal in a few words. */
  @state() private busy = '';
  @state() private liveError = '';

  static styles = css`
    ${hostBlockStyles}
    .find {
      inline-size: 100%;
      box-sizing: border-box;
      font: inherit;
      font-size: var(--sw-fs-sm);
      padding: 6px 10px;
      margin-block-end: 8px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text);
    }
    .grp {
      margin-block-end: 10px;
    }
    .grp h4 {
      margin: 0 0 4px;
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-medium);
      color: var(--sw-text-3);
    }
    [role='listbox'] {
      display: flex;
      flex-direction: column;
      gap: 4px;
      max-block-size: 320px;
      overflow: auto;
    }
    .row {
      display: flex;
      gap: 6px;
      align-items: stretch;
    }
    .row button.opt {
      flex: 1;
      min-inline-size: 0;
      inline-size: auto;
    }
    button.act {
      flex: none;
      font: inherit;
      font-size: var(--sw-fs-xs);
      padding: 0 10px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text-2);
      cursor: pointer;
    }
    button.act:hover:not(:disabled) {
      background: var(--sw-surface-2);
    }
    button.act:disabled {
      opacity: 0.6;
      cursor: progress;
    }
    button.act:focus-visible {
      outline: 2px solid var(--sw-accent);
      outline-offset: 1px;
    }
    .err {
      margin-block-start: 6px;
      font-size: var(--sw-fs-xs);
      color: var(--sw-danger);
    }
    button.opt {
      display: flex;
      align-items: center;
      gap: 8px;
      inline-size: 100%;
      text-align: start;
      font: inherit;
      font-size: var(--sw-fs-sm);
      padding: 7px 10px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text);
      cursor: pointer;
    }
    button.opt:hover {
      background: var(--sw-surface-2);
    }
    button.opt[aria-selected='true'] {
      border-color: var(--sw-accent);
      background: var(--sw-accent-soft);
    }
    button.opt:focus-visible {
      outline: 2px solid var(--sw-accent);
      outline-offset: 1px;
    }
    .dot {
      inline-size: 8px;
      block-size: 8px;
      border-radius: 50%;
      background: var(--sw-offline);
      flex: none;
    }
    .dot.online {
      background: var(--sw-live);
    }
    .name {
      flex: 1;
      min-inline-size: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .meta {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      font-variant-numeric: tabular-nums;
    }
    .none {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    /* AREA-CAMS-PAGING-2600: the multi picker - one list for every group (a dialog's list, not a control screen), a check per row,
       "בחר הכל" per recorder, the add button under the list */
    .scroll {
      max-block-size: min(56vh, 520px);
      overflow: auto;
      overscroll-behavior: contain;
    }
    .multi [role='listbox'] {
      max-block-size: none;
      overflow: visible;
    }
    .grp h4.hd {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    button.link {
      font: inherit;
      font-size: var(--sw-fs-xs);
      border: 0;
      padding: 2px 4px;
      background: none;
      color: var(--sw-accent);
      cursor: pointer;
    }
    button.link:focus-visible {
      outline: 2px solid var(--sw-accent);
      outline-offset: 1px;
    }
    .chk {
      inline-size: 16px;
      block-size: 16px;
      border: 1.5px solid var(--sw-border-strong, var(--sw-border));
      border-radius: var(--sw-r-2xs); /* the radius scale, like the other check boxes (unit-token-lint) */
      display: grid;
      place-items: center;
      flex: none;
      color: var(--sw-text-inverse); /* the app's ink on the accent (design ratchet: no colour literal) */
    }
    button.opt[aria-selected='true'] .chk {
      background: var(--sw-accent);
      border-color: var(--sw-accent);
    }
    button.opt[aria-disabled='true'] {
      opacity: 0.55;
      cursor: default;
    }
    .foot {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      margin-block-start: 10px;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .foot .sp {
      flex: 1;
    }
    .foot .warn {
      color: var(--sw-danger);
      font-size: var(--sw-fs-xs);
    }
    button.add {
      font: inherit;
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      padding: 7px 14px;
      border: 1px solid var(--sw-accent);
      border-radius: var(--sw-r-sm);
      background: var(--sw-accent);
      color: var(--sw-text-inverse); /* the app's ink on the accent (design ratchet: no colour literal) */
      cursor: pointer;
    }
    button.add:disabled {
      opacity: 0.5;
      cursor: default;
    }
    button.add:focus-visible {
      outline: 2px solid var(--sw-accent);
      outline-offset: 2px;
    }
  `;

  connectedCallback() {
    super.connectedCallback();
    void this.load();
  }

  /** Reload the list (a card being edited asks again after the user's access changed). */
  async load() {
    this.error = '';
    this.data = null;
    try {
      this.data = await cameraSources();
    } catch (err) {
      this.error = describeError(err);
    }
  }

  /** Show a standalone camera as live video, or stop (the server reads its source and writes / removes its stream; `sources.configure`).
   * Reloads the list quietly; the cards of the screen resolve again on the `HA_LIVE_CHANGED` event the api module fires. */
  private async toggleLive(h: PickerHaCamera) {
    if (this.busy) return;
    this.busy = h.entity_id;
    this.liveError = '';
    try {
      if (h.live_enabled) await disableHaLive(h.entity_id);
      else await enableHaLive(h.entity_id);
      this.data = await cameraSources();
    } catch (err) {
      this.liveError = describeError(err);
    } finally {
      this.busy = '';
    }
  }

  private isTaken(source: CameraSource): boolean {
    return this.taken.some((t) => sameSource(t, source));
  }

  /** A press: the single picker picks; the multi one marks / unmarks (a camera the area has is not offered again). */
  private press(source: CameraSource, name: string) {
    if (!this.multi) return this.pick(source, name);
    if (this.isTaken(source)) return;
    const id = sourceId(source);
    const next = new Map(this.chosen);
    if (next.has(id)) next.delete(id);
    else next.set(id, { source, name });
    this.chosen = next;
  }

  /** "בחר הכל" / "נקה": every camera of `list` that the area does not have is marked, or (all of them marked) unmarked. */
  private markAll(list: CameraPickedDetail[]) {
    const free = list.filter((c) => !this.isTaken(c.source));
    const next = new Map(this.chosen);
    const all = free.length > 0 && free.every((c) => next.has(sourceId(c.source)));
    for (const c of free) {
      if (all) next.delete(sourceId(c.source));
      else next.set(sourceId(c.source), c);
    }
    this.chosen = next;
  }

  private markAllButton(list: CameraPickedDetail[], attr: string) {
    const free = list.filter((c) => !this.isTaken(c.source));
    if (!free.length) return nothing;
    const all = free.every((c) => this.chosen.has(sourceId(c.source)));
    return html`<button type="button" class="link" data-camera-mark-all=${attr} @click=${() => this.markAll(list)}>${all ? tr('נקה בחירה') : tr('בחר הכל ({n})', { n: free.length })}</button>`;
  }

  private addChosen() {
    const cameras = [...this.chosen.values()];
    if (!cameras.length || cameras.length > this.room) return;
    this.dispatchEvent(new CustomEvent<CamerasPickedDetail>('cameras-picked', { detail: { cameras }, bubbles: true, composed: true }));
    this.chosen = new Map();
  }

  /** The row's mark (multi) and whether it is selected. */
  private selected(source: CameraSource): boolean {
    return this.multi ? this.isTaken(source) || this.chosen.has(sourceId(source)) : sameSource(this.value, source);
  }

  private check(source: CameraSource) {
    return this.multi ? html`<span class="chk" aria-hidden="true">${this.selected(source) ? html`<sw-icon name="check" size=${12}></sw-icon>` : nothing}</span>` : nothing;
  }

  private pick(source: CameraSource, name: string) {
    this.dispatchEvent(new CustomEvent<CameraPickedDetail>('camera-picked', { detail: { source, name }, bubbles: true, composed: true }));
  }

  private match(text: string): boolean {
    const q = this.filter.trim().toLowerCase();
    return !q || text.toLowerCase().includes(q);
  }

  render() {
    if (this.error) return html`<sw-state-panel compact data-camera-picker-state="error" state="error" heading=${tr('לא ניתן לטעון את רשימת המצלמות')} hint=${this.error} actionLabel=${tr('נסה שוב')} @action=${() => void this.load()}></sw-state-panel>`;
    const d = this.data;
    if (!d) return html`<sw-state-panel compact data-camera-picker-state="loading" state="loading"></sw-state-panel>`;
    const stills = d.ha_cameras.filter((h) => h.mode === 'still_only');
    const recorders = visibleRecorderGroups(d.recorders, cap('nvr')); // NN1 D5: leftover camera rows of a removed NVR are not offered (cameras without a recorder are: NVRLESS-CAMERAS-2411)
    const total = recorders.reduce((n, r) => n + r.cameras.length, 0) + stills.length;
    if (!total) return html`<sw-state-panel icon="camera" compact data-camera-picker-state="empty" state="empty" heading=${tr('אין מצלמות זמינות לך')} hint=${tr('מצלמות מופיעות כאן לפי ההרשאות שלך.')}></sw-state-panel>`;
    const groups = recorders.map((r) => ({ r, cams: r.cameras.filter((c) => this.match(`${c.name} ${c.channel}`)) })).filter((g) => g.cams.length);
    const more = stills.filter((h) => this.match(`${h.name} ${h.area_name ?? ''}`));
    const find = total > FILTER_FROM ? html`<input class="find" type="search" data-camera-find placeholder=${tr('חיפוש מצלמה')} aria-label=${tr('חיפוש מצלמה')} .value=${this.filter} @input=${(e: Event) => (this.filter = (e.target as HTMLInputElement).value)} />` : nothing;
    const body = html`
      ${groups.map(
        ({ r, cams }) => html`<div class="grp" data-camera-group=${r.recorder_id}>
          <h4 class=${this.multi ? 'hd' : ''}><span>${bidi(r.name)}</span>${this.multi ? this.markAllButton(cams.map((c) => ({ source: { kind: 'nvr', recorder_id: c.recorder_id, channel: c.channel } as CameraSource, name: c.name })), r.recorder_id) : nothing}</h4>
          <div role="listbox" aria-multiselectable=${this.multi ? 'true' : nothing} aria-label=${tr('מצלמות {name}', { name: r.name })}>
            ${cams.map((c) => {
              const source: CameraSource = { kind: 'nvr', recorder_id: c.recorder_id, channel: c.channel };
              const taken = this.multi && this.isTaken(source);
              return html`<button type="button" class="opt" role="option" data-camera-option=${`nvr:${c.recorder_id}:${c.channel}`} aria-selected=${String(this.selected(source))} aria-disabled=${taken ? 'true' : nothing} ?data-camera-taken=${taken} @click=${() => this.press(source, c.name)}>
                ${this.check(source)}
                <span class="dot ${c.status === 'online' ? 'online' : ''}" aria-hidden="true"></span>
                <span class="name">${bidi(c.name)}</span>
                <span class="meta">${taken ? `${tr('כבר באזור')} · ` : ''}${tr('ערוץ {n}', { n: c.channel })}</span>
              </button>`;
            })}
          </div>
        </div>`,
      )}
      ${more.length
        ? html`<div class="grp" data-camera-group="more">
            <h4 class=${this.multi ? 'hd' : ''}><span>${tr('מצלמות נוספות')}</span>${this.multi ? this.markAllButton(more.map((h) => ({ source: { kind: 'ha', entity_id: h.entity_id } as CameraSource, name: h.name })), 'more') : nothing}</h4>
            <div role="listbox" aria-multiselectable=${this.multi ? 'true' : nothing} aria-label=${tr('מצלמות נוספות')}>
              ${more.map((h) => {
                const source: CameraSource = { kind: 'ha', entity_id: h.entity_id };
                const canToggle = cap('ha_cameras_live') && !!d.ha_live?.ready && !!d.ha_live.can_configure;
                return html`<div class="row">
                  <button type="button" class="opt" role="option" data-camera-option=${`ha:${h.entity_id}`} aria-selected=${String(this.selected(source))} aria-disabled=${this.multi && this.isTaken(source) ? 'true' : nothing} ?data-camera-taken=${this.multi && this.isTaken(source)} @click=${() => this.press(source, h.name)}>
                    ${this.check(source)}
                    <sw-icon name=${h.live_enabled ? 'camera' : 'image'} size=${14}></sw-icon>
                    <span class="name">${bidi(h.name)}</span>
                    <span class="meta">${this.multi && this.isTaken(source) ? `${tr('כבר באזור')} · ` : ''}${h.area_name ? `${bidi(h.area_name)} · ` : ''}${h.live_enabled ? (h.live_issue ? `${tr('שידור חי')} · ${tr('לא יתעדכן')}` : tr('שידור חי')) : tr('תמונה בלבד')}</span>
                  </button>
                  ${canToggle && h.live_issue
                    ? html`<button type="button" class="act" data-camera-live-refresh=${h.entity_id} ?disabled=${this.busy === h.entity_id} @click=${() => void this.toggleLive({ ...h, live_enabled: false })}>${tr('רענן')}</button>`
                    : nothing}
                  ${canToggle
                    ? html`<button type="button" class="act" data-camera-live-toggle=${h.entity_id} ?disabled=${this.busy === h.entity_id} @click=${() => void this.toggleLive(h)}>${h.live_enabled ? tr('בטל שידור חי') : tr('הצג בזרם חי')}</button>`
                    : nothing}
                </div>`;
              })}
            </div>
            ${this.liveError ? html`<div class="err" role="alert" data-camera-live-error>${this.liveError}</div>` : nothing}
          </div>`
        : nothing}
      ${!groups.length && !more.length ? html`<div class="none" data-camera-no-match>${tr('אין מצלמה שמתאימה לחיפוש.')}</div>` : nothing}
    `;
    if (!this.multi) return html`${find}${body}`;
    // AREA-CAMS-PAGING-2600: the multi picker - "בחר הכל" over what the search shows, one list, the add button under it
    const shown: CameraPickedDetail[] = [
      ...groups.flatMap(({ cams }) => cams.map((c) => ({ source: { kind: 'nvr', recorder_id: c.recorder_id, channel: c.channel } as CameraSource, name: c.name }))),
      ...more.map((h) => ({ source: { kind: 'ha', entity_id: h.entity_id } as CameraSource, name: h.name })),
    ];
    const n = this.chosen.size;
    const over = n > this.room;
    return html`${find}
      ${groups.length + (more.length ? 1 : 0) > 1 ? html`<div class="foot" style="margin:0 0 8px">${this.markAllButton(shown, 'all')}</div>` : nothing}
      <div class="scroll multi">${body}</div>
      <div class="foot">
        <span data-camera-chosen=${n}>${tr('נבחרו {n}', { n })}</span>
        ${over ? html`<span class="warn" role="alert" data-camera-room>${tr('אפשר להוסיף לאזור הזה עוד {n} מצלמות', { n: Math.max(0, this.room) })}</span>` : nothing}
        <span class="sp"></span>
        <button type="button" class="add" data-camera-add ?disabled=${!n || over} @click=${() => this.addChosen()}>${n === 1 ? tr('הוסף מצלמה') : tr('הוסף {n} מצלמות', { n })}</button>
      </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'devices-camera-picker': DevicesCameraPicker;
  }
}
