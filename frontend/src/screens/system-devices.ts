import { parseRoute } from '../router';
import { LitElement, html, css, svg, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-page';
import '../components/sw-table';
import '../components/sw-card';
import '../components/sw-badge';
import '../components/sw-button';
import '../components/sw-chip';
import { ReadBack } from '../components/read-back';
import '../components/sw-drawer';
import '../components/sw-field';
import '../components/sw-dialog';
import '../components/sw-scene';
import { snapshotUrl } from '../api/media';
import '../components/sw-state-panel';
import '../components/sw-pager';
import { pagerKeyPx } from '../api/screen-display';
import '../components/camera-image-health-card';
import { cameraImageHealth, setCameraReference, type ImageCamera, type ImageHealth, type ImageKind } from '../api/camera-image-health';
import { cit } from '../i18n/camera-image-health';
import type { TableColumn } from '../components/sw-table';
import type { SceneKind } from '../components/sw-scene';
import { demoScene, demoWall } from '../fixtures/catalog';
import { isApi } from '../api/session';
import { listCameras, registerCamera, syncCameras, updateCamera } from '../api/maps';
import { describeError, get } from '../api/client';
import type { Camera } from '../api/types';
import { SkinController } from '../design/skin';
import { bubbleChrome } from '../styles/bubble-chrome';
import { t as vt } from '../i18n/he';
import { LongListsController } from '../api/long-lists';
import { tr } from '../i18n/msg/system-a';

interface Row {
  id: string;
  name: string;
  sub: string;
  state: 'live' | 'offline' | 'stale' | 'forbidden' | 'unknown';
  fps: string;
  bitrate: string;
  firmware: string;
  lastEvent: string;
  scene: SceneKind | null;
  channel: number;
  api?: Camera;
  [k: string]: unknown;
}

const SCENES: SceneKind[] = ['entrance', 'lobby', 'corridor', 'hall', 'parking', 'warehouse', 'backyard', 'driveway', 'night'];

/** SC27 — camera health (board 2 screen 12): registry from the backend (read-only NVR sync) or demo rows. */
/** R5-LIVE-297: inline cell styles (sw-table renders the cells in its own shadow root - see `columns`). */
const CELL_CAM = 'display:flex;align-items:center;gap:12px;min-inline-size:0';
const CELL_PIC = 'inline-size:72px;block-size:44px;flex:none;border-radius:var(--sw-r-sm);overflow:hidden;';
/** A state as a filled pill: the tone's tint behind a dot and a bold word (the HOMEFABLE "status is a field" rule). */
/** AUDIT30-G-VIDEO (finding 10): a measured value (rate, frame rate, stream format) in the product face with tabular figures, its own
 *  left-to-right isolate. sw-table's `ltr` column sets the monospace face, which is for identifiers only. */
const CELL_NUM = 'font-variant-numeric:tabular-nums;color:var(--sw-text-2)';
function numCell(v: unknown) {
  return html`<span class="ltr" data-health-num style=${CELL_NUM}>${String(v ?? '')}</span>`;
}
function statePill(state: string, tone: string, text: string, attr: 'cam' | 'cih' = 'cam') {
  const style = `display:inline-flex;align-items:center;gap:7px;min-block-size:26px;padding:0 11px;border-radius:var(--sw-r-pill);background:color-mix(in srgb, ${tone} 20%, var(--sw-surface));color:var(--sw-heading);font-size:var(--sw-fs-sm);font-weight:var(--sw-fw-bold);white-space:nowrap`;
  const dot = html`<i style=${`--c:${tone};inline-size:8px;block-size:8px;border-radius:50%;background:${tone};flex:none`}></i>`;
  return attr === 'cam'
    ? html`<span class="status" data-cam-state=${state} style=${style}>${dot}${text}</span>`
    : html`<span class="status" data-cih-cell=${state} style=${style}>${dot}${text}</span>`;
}

@customElement('system-devices')
export class SystemDevices extends LitElement {
  /** 0.1.157: the bubble skin's chrome keys on the host's data-skin (styles/bubble-chrome.ts). */
  readonly bubbleSkin = new SkinController(this);
  @state() private selected: string | null = null;
  @state() private filter: 'all' | 'online' | 'offline' | 'issues' = 'all';
  /** Owner 2026-09-29: from the Live overview's cameras tile - every camera, the offline ones first. */
  @state() private offlineFirst = false;
  @state() private cameras: Camera[] | null = null;
  @state() private recorder: { name: string; model: string | null; firmware: string | null; last_seen_at: string | null } | null = null;
  @state() private canSync = false;
  @state() private discovery: { cameras_last_ok: string | null; cameras_last_error: string | null; streams_last_error: string | null; interval_s: number } | null = null;
  @state() private busy = false;
  @state() private message = '';
  @state() private error = '';
  @state() private dialog = false;
  /** FIX-SA4-2572 (fourth deep review SA4-07 item 5): the manual registration's own error, shown in its dialog (not the page's). */
  @state() private dialogError = '';
  @state() private formChannel = 1;
  @state() private formAlias = '';
  @state() private alias = '';
  /** AUDIT30-G-VIDEO (finding 5, FIXES G1): the recorder facts open in a drawer from the header; the table keeps the page's height. */
  @state() private recorderOpen = false;
  /** CAMHEALTH091: the camera picture check (dark / blurred / frozen / shifted) - the compact card, the picture column and its filter. */
  @state() private image: ImageHealth | null = null;
  @state() private imageFilter: ImageKind | null = null;
  /** POLISH4-WP2 (D11): the phone width (a shorter row card; the first read shows a skeleton, never the demo rows). */
  @state() private phone = window.matchMedia('(max-width: 767px)').matches;
  @state() private narrow = window.matchMedia('(max-width: 1279px)').matches;
  private phoneMq = window.matchMedia('(max-width: 767px)');
  private narrowMq = window.matchMedia('(max-width: 1279px)');
  private onPhone = () => {
    this.phone = this.phoneMq.matches;
    this.narrow = this.narrowMq.matches;
  };
  /** NOSCROLL-1366-2437 (owner rule: a control screen never scrolls): from 1024 px the camera table fills the room under the filters and
   *  shows as many rows as fit; the rest are on the next pages (sw-pager). 0 = every row (below 1024 px the page scrolls as before). */
  @state() private page = 1;
  private visibleCount = 0;
  private fitCount = -1;
  @state() private perPage = 0;
  private deskMq = window.matchMedia('(min-width: 1024px)');
  /** PAGING-SETTING-2439 (owner round 32, Q-SYS-5): the long lists scroll -> every row is drawn and the table scrolls inside the stage. */
  private lists = new LongListsController(this, () => {
    this.page = 1;
    this.scheduleFit();
  });
  private fitObs: ResizeObserver | null = null;
  private fitRaf = 0;
  private onDesk = () => this.scheduleFit();

  static styles = [css`
    .filters {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      align-items: center;
    }
    .filters .grow {
      flex: 1;
    }
    .stage {
      position: relative;
      min-block-size: 420px;
    }
    .cam {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .cam img.snap {
      inline-size: 48px;
      block-size: 32px;
      object-fit: cover;
      border-radius: var(--sw-r-2xs);
      flex-shrink: 0;
      background: var(--sw-surface-3);
    }
    .cam sw-scene,
    .cam .none {
      inline-size: 48px;
      block-size: 32px;
      border-radius: var(--sw-r-2xs);
      flex-shrink: 0;
      overflow: hidden;
    }
    .cam .none {
      background: var(--sw-surface-3);
    }
    .cam b {
      display: block;
      font-weight: var(--sw-fw-semibold);
    }
    .cam small {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .status {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: var(--sw-fs-xs);
    }
    .status i {
      inline-size: 7px;
      block-size: 7px;
      border-radius: 50%;
      background: var(--c);
      box-shadow: 0 0 0 2px color-mix(in srgb, var(--c) 22%, transparent);
      flex: none;
    }
    .cam .none {
      display: grid;
      place-items: center;
      color: var(--sw-text-3);
      box-shadow: inset 0 0 0 1px var(--sw-border-strong);
    }
    svg.net {
      inline-size: 22px;
      block-size: 14px;
      direction: ltr;
    }
    dl {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 6px 12px;
      margin: 0;
      font-size: var(--sw-fs-sm);
    }
    dt {
      color: var(--sw-text-3);
    }
    dd {
      margin: 0;
    }
    .hint {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    .refs {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-block: 8px;
    }
    camera-image-health-card {
      margin-block-end: 8px;
    }
    .err {
      font-size: var(--sw-fs-xs);
      color: var(--sw-danger);
    }
    .ok {
      font-size: var(--sw-fs-xs);
      color: var(--sw-success-text);
    }
    .nvr {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 10px;
    }
    sw-drawer .nvr {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px 12px;
    }
    .nvr div {
      font-size: var(--sw-fs-sm);
    }
    .nvr span {
      display: block;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .filters sw-field {
      inline-size: 200px;
    }
    .pagerow {
      display: flex;
      justify-content: center;
      padding-block-start: 8px;
    }
    /* NOSCROLL-1366-2437: from 1024 px the page takes the screen's height, the table stage takes what is left under the filters and
       pages its rows (fit() above); the recorder card stays one compact row under it */
    @media (min-width: 1024px) {
      sw-page {
        block-size: 100%;
      }
      .stage {
        flex: 1 1 0;
        min-block-size: 0;
        display: flex;
        flex-direction: column;
      }
      .stage > sw-table {
        flex: 0 1 auto;
        min-block-size: 0;
        overflow: hidden;
      }
      /* PAGING-SETTING-2439: the long lists scroll (הגדרות › כללי) - the table scrolls inside the stage, the page stays */
      :host([data-long-lists='scroll']) .stage > sw-table {
        overflow-x: hidden;
        overflow-y: auto;
        overscroll-behavior: contain;
      }
      .nvr {
        grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
      }
    }
    /* POLISH4-WP2 (D11): the phone. A row is a card (sw-table stacks the cells); this screen keeps the camera, its state, the picture
       check and when it was last seen on the card - FPS, rate, stream and the network bars move to the drawer, so a camera reads in
       one glance instead of a nine-line column. The search takes the full row under the chips. */
    @media (max-width: 767px) {
      .filters sw-field {
        inline-size: auto;
        flex: 1 1 100%;
      }
      .filters .grow {
        display: none;
      }
      .stage {
        min-block-size: 0;
      }
      .nvr {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
  `, bubbleChrome];

  connectedCallback() {
    super.connectedCallback();
    // owner 2026-09-29: the Live overview's cameras tile opens the FULL list with the offline cameras first (`?sort=offline`);
    // `?filter= ` still preselects a chip
    const params = parseRoute().params;
    const f = params.get('filter');
    if (f === 'all' || f === 'online' || f === 'offline' || f === 'issues') this.filter = f;
    this.offlineFirst = params.get('sort') === 'offline';
    this.phoneMq.addEventListener('change', this.onPhone);
    this.narrowMq.addEventListener('change', this.onPhone);
    this.deskMq.addEventListener('change', this.onDesk);
    void this.reload();
  }

  disconnectedCallback() {
    this.phoneMq.removeEventListener('change', this.onPhone);
    this.narrowMq.removeEventListener('change', this.onPhone);
    this.deskMq.removeEventListener('change', this.onDesk);
    this.fitObs?.disconnect();
    this.fitObs = null;
    cancelAnimationFrame(this.fitRaf);
    super.disconnectedCallback();
  }

  protected updated() {
    const stage = this.renderRoot.querySelector<HTMLElement>('.stage');
    if (stage && !this.fitObs && typeof ResizeObserver !== 'undefined') {
      // the stage's box follows the viewport on a desktop (flex: 1 under a full-height page), not the rows it shows: no measure loop
      this.fitObs = new ResizeObserver(() => this.scheduleFit());
      this.fitObs.observe(stage);
    }
    // a filter, a search or a sync changes how many rows there are: measure again (a measure changes nothing when the count holds)
    if (this.visibleCount !== this.fitCount) {
      this.fitCount = this.visibleCount;
      this.scheduleFit();
    }
  }

  private scheduleFit() {
    cancelAnimationFrame(this.fitRaf);
    this.fitRaf = requestAnimationFrame(() => this.fit());
  }

  /** How many table rows fit in the stage (measured on the rendered table: header and one body row). */
  private fit() {
    if (!this.deskMq.matches || !this.lists.paged) {
      if (this.perPage) this.perPage = 0;
      return;
    }
    const stage = this.renderRoot.querySelector<HTMLElement>('.stage');
    const table = stage?.querySelector('sw-table');
    const root = table?.shadowRoot;
    const head = root?.querySelector<HTMLElement>('thead');
    const row = root?.querySelector<HTMLElement>('tbody tr');
    if (!stage || !head || !row || !row.offsetHeight) return;
    const pager = pagerKeyPx() + 10; // the pager row (its keys + its gap), reserved whenever rows are paged
    const room = stage.clientHeight - head.offsetHeight - 2;
    const all = Math.floor(room / row.offsetHeight);
    const n = Math.max(3, Math.floor((room - pager) / row.offsetHeight));
    const total = this.visibleCount;
    const next = total <= all ? 0 : n;
    if (next !== this.perPage) this.perPage = next;
  }

  /** TRUE-RESULTS-2780: "the name was saved" is said when the list shows it. */
  private readonly back = new ReadBack(this, async () => {
    const failed = await this.reload();
    this.error = ''; // the row says it
    return failed;
  });
  /** whose name was sent: the row stands in that camera's drawer while it is open */
  private aliasFor = '';

  /** '' when the cameras were read, else why not. */
  private async reload(): Promise<string> {
    if (!isApi()) {
      this.cameras = null;
      return '';
    }
    this.error = '';
    try {
      const r = await listCameras();
      this.cameras = r.cameras;
      this.recorder = r.recorder;
      this.canSync = r.can_sync;
      cameraImageHealth().then((h) => (this.image = h)).catch(() => (this.image = null));
      get<{ discovery: { cameras_last_ok: string | null; cameras_last_error: string | null; streams_last_error: string | null; interval_s: number } }>('health').then((h) => (this.discovery = h.discovery)).catch(() => undefined);
      this.back.landed();
    } catch (err) {
      this.error = describeError(err);
    }
    return this.error;
  }

  private async sync() {
    this.busy = true;
    this.error = '';
    this.message = '';
    try {
      const r = await syncCameras();
      this.message = `${tr('סנכרון הושלם: {channels} ערוצים ({created} חדשים, {updated} עודכנו)', { channels: r.channels, created: r.created, updated: r.updated })}${r.recorder?.model ? ` · ${r.recorder.model}` : ''}`;
      await this.reload();
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private async register() {
    this.busy = true;
    this.dialogError = '';
    try {
      await registerCamera({ channel: this.formChannel, alias: this.formAlias.trim() });
      this.dialog = false;
      await this.reload();
    } catch (err) {
      this.dialogError = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private async saveAlias(id: string) {
    this.busy = true;
    this.error = '';
    this.message = '';
    const alias = this.alias.trim();
    try {
      // FIX-SA4-2572 (SA4-07 item 5): an empty field clears the alias (the recorder's name shows again) - it used to send nothing
      await updateCamera(id, { alias });
      this.aliasFor = id;
      await this.back.confirm(() => (this.message = alias ? tr('הכינוי נשמר (השם במקליט לא השתנה)') : tr('הכינוי נמחק: מוצג השם מהמקליט')),
        () => (this.cameras?.find((c) => c.id === id)?.alias ?? '') === alias);
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private get rows(): Row[] {
    if (this.cameras) {
      return this.cameras.map((c) => ({
        id: c.id,
        name: c.name,
        sub: `${tr('ערוץ {n}', { n: c.channel })}${c.name_source && c.alias ? ` · ${tr('במקליט: {name}', { name: c.name_source })}` : ''}`,
        state: c.status === 'online' ? 'live' : c.status === 'offline' ? 'offline' : 'unknown',
        fps: c.stream?.fps ? String(c.stream.fps) : '—',
        bitrate: c.stream?.bitrate_kbps ? `${(c.stream.bitrate_kbps / 1024).toFixed(1)} Mbps` : '—',
        firmware: c.stream?.resolution ? `${c.stream.resolution} ${c.stream.codec ?? ''}`.trim() : '—',
        lastEvent: c.last_seen_at ? c.last_seen_at.replace('T', ' ').replace('Z', '') : tr('לא נבדק'),
        scene: c.status === 'online' ? SCENES[(c.channel - 1) % SCENES.length] : null,
        channel: c.channel,
        api: c,
      }));
    }
    if (isApi()) return []; // POLISH4-WP2 (D11): the registry is still loading (or failed) - never the demo rows
    return demoWall.map((c) => ({
      id: c.id,
      name: c.name,
      sub: `${c.floor} · ${tr('ערוץ {n}', { n: c.id.replace('cam-', '') })}`,
      state: c.state as Row['state'],
      fps: c.fps ? String(c.fps) : '—',
      bitrate: c.bitrateKbps ? `${(c.bitrateKbps / 1024).toFixed(1)} Mbps` : '—',
      firmware: c.firmware,
      lastEvent: c.lastEvent,
      scene: c.state === 'offline' || c.state === 'forbidden' ? null : (demoScene[c.id] ?? 'lobby'),
      channel: Number(c.id.replace('cam-', '')),
    }));
  }

  private imageOf(id: string): ImageCamera | undefined {
    return this.image?.enabled ? this.image.cameras.find((c) => c.id === id) : undefined;
  }

  /** CAMHEALTH091: the picture column - the problems in words, or a short state; nothing while the check is off. */
  private imageCell(c: ImageCamera | undefined) {
    if (!c || c.state === 'off') return html`<span class="hint">—</span>`;
    const tone = c.state === 'warn' ? (c.issues.some((k) => k === 'frozen' || k === 'shifted') ? 'var(--sw-danger)' : 'var(--sw-stale)') : c.state === 'ok' ? 'var(--sw-live)' : 'var(--sw-unknown)';
    const text = c.state === 'warn' ? c.issues.map((k) => cit(k)).join(', ') : c.state === 'ok' ? cit('stateOk') : c.state === 'excluded' ? cit('stateExcluded') : (c.error_text ?? cit('stateUnknown'));
    return statePill(c.state, tone, text, 'cih');
  }

  /** The drawer: the picture state, brightness / sharpness and the reference view. */
  private imageRows(c: ImageCamera) {
    const m = c.metrics;
    return html`<dt>${cit('column')}</dt><dd>${this.imageCell(c)}</dd>
      ${m.brightness != null ? html`<dt>${cit('brightness')} · ${cit('sharpness')}</dt><dd><span class="ltr">${Math.round(m.brightness)} · ${Math.round(m.sharpness ?? 0)}</span></dd>` : nothing}
      <dt>${cit('reference')}</dt><dd data-cih-ref>${c.reference ? (c.reference.auto ? cit('refAuto') : cit('refManual')) : cit('refNone')}</dd>`;
  }

  private async reference(id: string, action: 'set' | 'clear') {
    this.busy = true;
    this.error = '';
    try {
      this.image = { ...(await setCameraReference(id, action)) };
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private net(level: number) {
    return svg`<svg class="net" viewBox="0 0 22 14" aria-label=${tr('רשת')}>${[0, 1, 2, 3].map((i) => svg`<rect x=${i * 5.5} y=${11 - i * 3} width="4" height=${3 + i * 3} rx="1" fill=${i < level ? (level >= 3 ? 'var(--sw-live)' : 'var(--sw-stale)') : 'var(--sw-border-strong)'} />`)}</svg>`;
  }

  // R5-LIVE-297: the cells render inside sw-table's own shadow root, so this screen's `.cam` / `.status` rules never reached them (the
  // picture filled the whole column - a 440 x 250 scene per row - and the state dot was missing). The cell carries its own inline style:
  // a 72 x 44 picture in the media radius, the name 14 px bold over its line, the state a FILLED pill in the tone's tint.
  private columns: TableColumn[] = [
    { key: 'name', label: tr('מצלמה'), render: (r) => html`<div class="cam" style=${CELL_CAM}>${r.api && (r.api as { status?: string }).status === 'online' ? html`<img class="snap" src=${snapshotUrl(String(r.id))} alt="" loading="lazy" style=${CELL_PIC + 'object-fit:cover;background:var(--sw-surface-3);display:block'} @error=${(e: Event) => ((e.target as HTMLImageElement).style.visibility = 'hidden')} />` : r.scene ? html`<sw-scene kind=${r.scene as SceneKind} style=${CELL_PIC}></sw-scene>` : html`<div class="none" style=${CELL_PIC + 'display:grid;place-items:center;color:var(--sw-offline-text);background:color-mix(in srgb, var(--sw-offline) 22%, var(--sw-surface-3))'}><sw-icon name=${r.state === 'forbidden' ? 'lock' : 'offline'} size=${16}></sw-icon></div>`}<div style="min-inline-size:0"><b style="display:block;font-size:var(--sw-fs-md);font-weight:var(--sw-fw-bold);color:var(--sw-heading)">${String(r.name)}</b><small style="display:block;color:var(--sw-text-2);font-size:var(--sw-fs-xs)">${String(r.sub)}</small></div></div>` },
    { key: 'state', label: tr('מצב'), render: (r) => statePill(String(r.state), r.state === 'live' ? 'var(--sw-live)' : r.state === 'offline' ? 'var(--sw-danger)' : r.state === 'unknown' ? 'var(--sw-unknown)' : 'var(--sw-stale)', r.state === 'live' ? tr('מחוברת') : r.state === 'offline' ? tr('מנותקת') : r.state === 'stale' ? tr('לא מעודכן') : r.state === 'forbidden' ? tr('ללא הרשאה') : tr('לא נבדק')) },
    { key: 'fps', label: 'FPS', render: (r) => numCell(r.fps) },
    { key: 'bitrate', label: tr('קצב'), render: (r) => numCell(r.bitrate) },
    { key: 'firmware', label: tr('זרם ראשי'), render: (r) => numCell(r.firmware) },
    { key: 'image', label: cit('column'), render: (r) => this.imageCell(this.imageOf(String(r.id))) },
    { key: 'lastEvent', label: tr('נראתה לאחרונה') },
    { key: 'net', label: tr('רשת'), render: (r) => this.net(r.state === 'live' ? 4 : r.state === 'stale' ? 2 : 0) },
    { key: 'more', label: '', width: '40px', render: () => html`<sw-button variant="ghost" size="sm" iconOnly icon="more" label=${tr('עוד')}></sw-button>` },
  ];
  /** POLISH4-WP2 (D11): the columns a phone row card keeps (the picture check only while it runs); the rest are in the drawer (see
   * `render`). Below 1280 px the network bars (a repeat of the state) and the empty "more" button leave, so the table fits its card
   * at 1024 instead of scrolling sideways. */
  private static readonly PHONE_KEYS = new Set(['name', 'state', 'image', 'lastEvent']);
  private get shownColumns(): TableColumn[] {
    if (this.phone) return this.columns.filter((c) => SystemDevices.PHONE_KEYS.has(c.key) && (c.key !== 'image' || !!this.image?.enabled));
    return this.narrow ? this.columns.filter((c) => c.key !== 'net' && c.key !== 'more') : this.columns;
  }

  render() {
    const all = this.rows;
    const kind = this.imageFilter;
    const picked = all.filter((c) => (this.filter === 'all' ? true : this.filter === 'online' ? c.state === 'live' : this.filter === 'offline' ? c.state === 'offline' : c.state === 'stale' || c.state === 'forbidden' || c.state === 'unknown'))
      .filter((c) => !kind || (this.imageOf(c.id)?.issues ?? []).includes(kind));
    const sorted = this.offlineFirst ? [...picked].sort((a, b) => Number(b.state === 'offline') - Number(a.state === 'offline')) : picked;
    this.visibleCount = sorted.length;
    const pages = this.perPage ? Math.max(1, Math.ceil(sorted.length / this.perPage)) : 1;
    const page = Math.min(this.page, pages);
    const rows = this.perPage ? sorted.slice((page - 1) * this.perPage, page * this.perPage) : sorted;
    const cam = all.find((c) => c.id === this.selected);
    const api = !!this.cameras;
    const demoRecorder = !api && !isApi();
    const recorderFacts = demoRecorder
      ? html`<div class="nvr" data-health-recorder>
          <div><span>${tr('דגם')}</span>${tr('DS-76xx (הדגמה)')}</div>
          <div><span>${tr('קושחה')}</span><span class="ltr">V4.84.x</span></div>
          <div><span>${tr('ערוצים')}</span>10/16</div>
          <div><span>${tr('דיסק')}</span>${tr('1 · תקין · 30% פנוי')}</div>
          <div><span>${tr('שעון')}</span>${tr('NTP · סטייה 2 שנ׳')}</div>
          <div><span>${tr('חיפוש במקביל')}</span>${tr('1 (מגבלת מכשיר)')}</div>
        </div>`
      : this.recorder
        ? html`<div class="nvr" data-health-recorder>
            <div><span>${tr('דגם')}</span>${this.recorder.model ?? tr('לא נבדק')}</div>
            <div><span>${tr('קושחה')}</span><span class="ltr">${this.recorder.firmware ?? '—'}</span></div>
            <div><span>${tr('סנכרון אחרון')}</span>${this.recorder.last_seen_at ? this.recorder.last_seen_at.replace('T', ' ').replace('Z', ' UTC') : '—'}</div>
            <div><span>${tr('גישה')}</span>${tr('קריאה בלבד')}</div>
          </div>`
        : null;
    const recorderName = demoRecorder ? vt('videoCopy.recorderMain') : (this.recorder?.name ?? vt('videoCopy.recorder'));
    return html`
      <sw-page heading=${tr('בריאות מצלמות')} subheading=${api ? `${this.recorder?.name ?? vt('videoCopy.recorder')}${this.recorder?.model ? ` · ${this.recorder.model}` : ''} · ${tr('{n} מצלמות רשומות', { n: all.length })} · ${tr('גילוי לקריאה בלבד')}` : isApi() ? tr('קורא את רשימת המצלמות · גילוי לקריאה בלבד') : vt('videoCopy.healthDemoSub')}>
        ${api && this.canSync ? html`<sw-button slot="actions" icon="refresh" ?disabled=${this.busy} @click=${() => this.sync()}>${this.busy ? tr('מסנכרן…') : vt('videoCopy.syncFromRecorder')}</sw-button>` : html`<sw-button slot="actions" icon="refresh" ?disabled=${api || isApi()}>${tr('בדיקת יכולות (קריאה)')}</sw-button>`}
        ${recorderFacts ? html`<sw-button slot="actions" icon="info" data-health-recorder-open aria-haspopup="dialog" aria-expanded=${String(this.recorderOpen)} @click=${() => (this.recorderOpen = true)}>${vt('videoCopy.recorderDetails')}</sw-button>` : nothing}
        ${api && this.discovery ? html`<div style="font-size:var(--sw-fs-xs);color:${this.discovery.cameras_last_error ? 'var(--sw-danger)' : 'var(--sw-text-3)'};margin-block-end:8px">${tr('גילוי אוטומטי מהמקליט כל {n} דק׳', { n: Math.round(this.discovery.interval_s / 60) })} · ${this.discovery.cameras_last_error ? tr('נכשל: {error}', { error: this.discovery.cameras_last_error }) : this.discovery.cameras_last_ok ? tr('הצליח {time}', { time: this.discovery.cameras_last_ok.replace('T', ' ').replace('Z', ' UTC') }) : tr('טרם רץ')}${this.discovery.streams_last_error ? ` · ${tr('זרמי go2rtc: {error}', { error: this.discovery.streams_last_error })}` : ''}</div>` : nothing}
        ${api && this.canSync ? html`<sw-button slot="actions" variant="primary" icon="plus" @click=${() => { this.dialog = true; this.dialogError = ''; this.formAlias = ''; this.formChannel = (all.length ? Math.max(...all.map((c) => c.channel)) : 0) + 1; }}>${tr('רישום ידני')}</sw-button>` : nothing}
        ${this.message ? html`<div class="ok">${this.message}</div>` : nothing}${cam && cam.id === this.aliasFor ? nothing : this.back.note()}
        ${this.error && !(isApi() && !api) ? html`<div class="err">${this.error}</div>` : nothing}
        ${api && this.image ? html`<camera-image-health-card .data=${this.image} .selected=${this.imageFilter}
          @cih-updated=${(e: CustomEvent<ImageHealth>) => (this.image = e.detail)} @cih-filter=${(e: CustomEvent<ImageKind | null>) => (this.imageFilter = e.detail)}></camera-image-health-card>` : nothing}
        <div class="filters">
          <sw-chip ?selected=${this.filter === 'all'} @click=${() => (this.filter = 'all')} count=${all.length}>${tr('הכל')}</sw-chip>
          <sw-chip dot="var(--sw-live)" ?selected=${this.filter === 'online'} @click=${() => (this.filter = 'online')} count=${all.filter((c) => c.state === 'live').length}>${tr('מחוברות')}</sw-chip>
          <sw-chip dot="var(--sw-danger)" ?selected=${this.filter === 'offline'} @click=${() => (this.filter = 'offline')} count=${all.filter((c) => c.state === 'offline').length}>${tr('מנותקות')}</sw-chip>
          <sw-chip dot="var(--sw-stale)" ?selected=${this.filter === 'issues'} @click=${() => (this.filter = 'issues')} count=${all.filter((c) => c.state !== 'live' && c.state !== 'offline').length}>${tr('בעיות / לא נבדק')}</sw-chip>
          <span class="grow"></span>
          <sw-field><input type="search" placeholder=${tr('חיפוש מצלמה…')} aria-label=${tr('חיפוש')} /></sw-field>
        </div>
        <div class="stage">
          ${isApi() && !api
            ? this.error
              ? html`<sw-state-panel state="error" heading=${tr('רשימת המצלמות לא נטענה')} hint=${this.error} actionLabel=${tr('נסה שוב')} data-cam-error @action=${() => void this.reload()}></sw-state-panel>`
              : html`<sw-state-panel state="loading" heading=${tr('טוען מצלמות…')} data-cam-loading></sw-state-panel>`
            : api && !all.length
            ? html`<sw-state-panel icon="camera" state="empty" heading=${tr('אין מצלמות רשומות')} hint=${tr('הגדירו את פרטי המקליט בהגדרות ‹ חיבורים ולחצו \'סנכרון מהמקליט\', או רשמו ערוץ ידנית.')}></sw-state-panel>`
            : html`<sw-table focus-rows .columns=${this.shownColumns} .rows=${rows} .selected=${this.selected} @row-select=${(e: CustomEvent<{ id: string }>) => { this.selected = e.detail.id; this.alias = all.find((c) => c.id === e.detail.id)?.api?.alias ?? ''; }}></sw-table>
              ${pages > 1 ? html`<div class="pagerow"><sw-pager data-health-pager .page=${page} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => (this.page = e.detail.page)}></sw-pager></div>` : nothing}`}
          ${cam
            ? html`<sw-drawer open heading=${cam.name} subheading=${cam.sub} @close=${() => (this.selected = null)}>
                <sw-field label=${tr('כינוי מקומי')} hint=${tr('שינוי כינוי אינו משנה את הכיתוב על התמונה; השם במקליט נשמר בנפרד')}><input .value=${api ? this.alias : cam.name} ?disabled=${!api || !this.canSync} @input=${(e: Event) => (this.alias = (e.target as HTMLInputElement).value)} /></sw-field>
                ${cam.id === this.aliasFor ? this.back.note() : nothing}
                <dl>
                  <dt>${vt('videoCopy.nameOnRecorder')}</dt><dd>${api ? cam.api?.name_source || '—' : `Camera ${cam.channel}`}</dd>
                  <dt>Tracks</dt><dd><span class="ltr">${api ? `${cam.api?.main_track ?? '?'} / ${cam.api?.sub_track ?? '?'}` : `${cam.channel}01 / ${cam.channel}02`}</span></dd>
                  <dt>${tr('מצב')}</dt><dd><sw-badge kind=${cam.state}></sw-badge></dd>
                  <dt>${tr('נראתה לאחרונה')}</dt><dd>${cam.lastEvent}</dd>
                  ${this.phone ? html`<dt>${tr('FPS · קצב')}</dt><dd><span class="ltr">${cam.fps} · ${cam.bitrate}</span></dd><dt>${tr('זרם ראשי')}</dt><dd><span class="ltr">${cam.firmware}</span></dd>` : nothing}
                  ${this.imageOf(cam.id) ? this.imageRows(this.imageOf(cam.id)!) : nothing}
                </dl>
                ${this.image?.can_manage && this.imageOf(cam.id) && this.imageOf(cam.id)!.state !== 'excluded' ? html`<div class="refs" data-cih-ref-actions>
                  <sw-button size="sm" variant="ghost" icon="camera" ?disabled=${this.busy || !this.imageOf(cam.id)!.sampled_at || !!this.imageOf(cam.id)!.error} @click=${() => this.reference(cam.id, 'set')}>${cit('refSet')}</sw-button>
                  ${this.imageOf(cam.id)!.reference ? html`<sw-button size="sm" variant="ghost" ?disabled=${this.busy} @click=${() => this.reference(cam.id, 'clear')}>${cit('refClear')}</sw-button>` : nothing}
                </div>` : nothing}
                <div class="hint">${tr('ניתוק מקור מוצג כניתוק, לא כאשמת הממשק. פעולות רגישות (אתחול, OSD) דורשות הרשאה ואישור ואינן בפיילוט.')}</div>
                <div slot="footer">
                  ${api && this.canSync ? html`<sw-button variant="primary" size="sm" icon="check" ?disabled=${this.busy} @click=${() => this.saveAlias(cam.id)}>${tr('שמור כינוי')}</sw-button>` : nothing}
                  <sw-button variant="danger" size="sm" disabled>${tr('אתחול מצלמה')}</sw-button>
                </div>
              </sw-drawer>`
            : nothing}
        </div>
        ${this.recorderOpen && recorderFacts
          ? html`<sw-drawer open heading=${recorderName} subheading=${vt('videoCopy.recorderDetails')} data-health-recorder-drawer @close=${() => (this.recorderOpen = false)}>${recorderFacts}</sw-drawer>`
          : nothing}
        ${this.dialog
          ? html`<sw-dialog open heading=${tr('רישום מצלמה ידני')} subheading=${tr('כשהמקליט לא מוגדר עדיין; הסנכרון יעדכן שם ומצב')} @close=${() => (this.dialog = false)}>
              <sw-field label=${tr('מספר ערוץ במקליט')}><input type="number" min="1" max="256" data-ltr .value=${String(this.formChannel)} @input=${(e: Event) => (this.formChannel = Number((e.target as HTMLInputElement).value))} /></sw-field>
              <sw-field label=${tr('כינוי')}><input .value=${this.formAlias} @input=${(e: Event) => (this.formAlias = (e.target as HTMLInputElement).value)} placeholder=${tr('למשל: כניסה ראשית')} /></sw-field>
              ${this.dialogError ? html`<div class="err" role="alert" data-cam-register-error>${this.dialogError}</div>` : nothing}
              <sw-button slot="footer" variant="ghost" @click=${() => (this.dialog = false)}>${tr('ביטול')}</sw-button>
              <sw-button slot="footer" variant="primary" ?disabled=${!this.formAlias.trim() || this.busy} @click=${() => this.register()}>${tr('רישום')}</sw-button>
            </sw-dialog>`
          : nothing}
      </sw-page>
    `;
  }
}
