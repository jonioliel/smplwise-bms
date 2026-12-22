import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-page';
import '../components/sw-card';
import '../components/sw-button';
import '../components/sw-badge';
import '../components/sw-toggle';
import '../components/sw-icon';
import '../components/sw-scene';
import { demoScene, demoWall } from '../fixtures/catalog';
import '../components/sw-dialog';
import '../components/sw-field';
import '../components/sw-chip';
import '../components/sw-state-panel';
import { isApi, session } from '../api/session';
import { listCameras } from '../api/maps';
import { snapshotUrl } from '../api/media';
import { describeError } from '../api/client';
import { MAX_VIEW_CAMERAS, VIEW_COLS, VIEW_ROWS, createView, deleteView, kioskHref, listViews, updateView, wallHref, type SavedView, type ViewBody } from '../api/views';
import type { Camera } from '../api/types';
import { SkinController } from '../design/skin';
import { bubbleChrome } from '../styles/bubble-chrome';
import { tr } from '../i18n/msg/live';
import { viewLimit } from '../shell/page-gate';
import { replaceRoute } from '../router';

const EMPTY: ViewBody = { name: '', cameras: [], cols: 2, rows: 2, shared: false, kiosk: false };

const VIEWS = [
  { name: tr('כל המצלמות'), layout: 9, scope: tr('משותפת'), mobile: tr('4 · משני'), owner: tr('יוני'), kiosk: true },
  { name: tr('חוץ'), layout: 4, scope: tr('משותפת'), mobile: tr('2 · משני'), owner: tr('יוני'), kiosk: false },
  { name: tr('פנים'), layout: 6, scope: tr('משותפת'), mobile: tr('ללא'), owner: tr('יוסי'), kiosk: false },
  { name: tr('לילה'), layout: 4, scope: tr('אישית'), mobile: tr('4 · משני'), owner: tr('דנה'), kiosk: false },
];

/** SC09 — saved views manager (legacy layout manager; templates 1/2/4/6/9/12/16/custom). */
@customElement('live-views')
export class LiveViews extends LitElement {
  /** 0.1.157: the bubble skin's chrome keys on the host's data-skin (styles/bubble-chrome.ts). */
  readonly bubbleSkin = new SkinController(this);
  @state() private views: SavedView[] | null = null;
  @state() private cams: Camera[] = [];
  @state() private canShare = false;
  @state() private canManageAll = false;
  @state() private editing: (ViewBody & { id?: string }) | null = null;
  @state() private confirmDelete: SavedView | null = null;
  @state() private busy = false;
  @state() private error = '';
  @state() private formError = '';

  connectedCallback() {
    super.connectedCallback();
    if (isApi()) void this.load();
  }

  private async load() {
    try {
      const [v, c] = await Promise.all([listViews(), listCameras()]);
      if (viewLimit() && v.views.length === 1 && this.isConnected) {
        replaceRoute('/live/wall', new URLSearchParams({ view: v.views[0].id })); // PAGE-ACCESS-2770: the one view he was given is his page
        return;
      }
      this.views = v.views;
      this.canShare = v.can_share;
      this.canManageAll = v.can_manage_all;
      this.cams = c.cameras.filter((x) => x.enabled && x.can_view_live !== false);
      this.error = '';
    } catch (err) {
      this.error = describeError(err);
      this.views = this.views ?? [];
    }
  }

  private canEdit(v: SavedView): boolean {
    return this.canManageAll || v.owner_user_id === session.me?.user.id;
  }

  private open(v?: SavedView) {
    this.formError = '';
    this.editing = v ? { id: v.id, name: v.name, cameras: [...v.cameras], cols: v.cols, rows: v.rows, shared: v.shared, kiosk: v.kiosk } : { ...EMPTY, cameras: [] };
  }

  private toggleCamera(id: string) {
    if (!this.editing) return;
    const has = this.editing.cameras.includes(id);
    if (!has && this.editing.cameras.length >= MAX_VIEW_CAMERAS) return; // CAMWALL-SCALE-2590: up to 200 (was 16)
    this.editing = { ...this.editing, cameras: has ? this.editing.cameras.filter((c) => c !== id) : [...this.editing.cameras, id] };
  }

  private async save() {
    const e = this.editing;
    if (!e) return;
    if (!e.name.trim()) {
      this.formError = tr('לתצוגה צריך שם.');
      return;
    }
    if (!e.cameras.length) {
      this.formError = tr('בחר לפחות מצלמה אחת.');
      return;
    }
    this.busy = true;
    try {
      const body: ViewBody = { name: e.name.trim(), cameras: e.cameras, cols: e.cols, rows: e.rows, shared: e.shared, kiosk: e.kiosk };
      if (e.id) await updateView(e.id, body);
      else await createView(body);
      this.editing = null;
      await this.load();
    } catch (err) {
      this.formError = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private async removeView() {
    const v = this.confirmDelete;
    if (!v) return;
    this.busy = true;
    try {
      await deleteView(v.id);
      this.confirmDelete = null;
      await this.load();
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private renderEditor() {
    const e = this.editing!;
    return html`<sw-dialog open heading=${e.id ? tr('עריכת תצוגה') : tr('תצוגה חדשה')} subheading=${tr('שם, מצלמות ופריסה · תצוגה משותפת נראית לכל המשתמשים')} data-view-dialog @close=${() => (this.editing = null)}>
      <div class="form">
        <sw-field label=${tr('שם')}><input data-view-name .value=${e.name} maxlength="60" @input=${(ev: Event) => (this.editing = { ...e, name: (ev.target as HTMLInputElement).value })} /></sw-field>
        <div class="lbl">${tr('מצלמות ({n} מתוך {total})', { n: e.cameras.length, total: this.cams.length })}
          ${this.cams.length > 8 ? html`<span class="bulk">
            <sw-button size="sm" variant="ghost" data-view-all @click=${() => (this.editing = { ...e, cameras: this.cams.slice(0, MAX_VIEW_CAMERAS).map((c) => c.id) })}>${tr('בחר הכול')}</sw-button>
            <sw-button size="sm" variant="ghost" data-view-none ?disabled=${!e.cameras.length} @click=${() => (this.editing = { ...e, cameras: [] })}>${tr('נקה בחירה')}</sw-button>
          </span>` : nothing}</div>
        <div class="chips" data-view-cameras>
          ${this.cams.map((c) => html`<sw-chip ?selected=${e.cameras.includes(c.id)} data-view-camera=${c.id} dot=${c.status === 'online' ? 'var(--sw-live)' : 'var(--sw-danger)'} @click=${() => this.toggleCamera(c.id)}>${c.name}</sw-chip>`)}
        </div>
        <div class="two">
          <sw-field label=${tr('עמודות')}><select data-view-cols .value=${String(e.cols)} @change=${(ev: Event) => (this.editing = { ...e, cols: Number((ev.target as HTMLSelectElement).value) })}>${VIEW_COLS.map((n) => html`<option value=${n} ?selected=${n === e.cols}>${n}</option>`)}</select></sw-field>
          <sw-field label=${tr('שורות')}><select data-view-rows .value=${String(e.rows)} @change=${(ev: Event) => (this.editing = { ...e, rows: Number((ev.target as HTMLSelectElement).value) })}>${VIEW_ROWS.map((n) => html`<option value=${n} ?selected=${n === e.rows}>${n}</option>`)}</select></sw-field>
        </div>
        <div class="toggles">
          <sw-toggle ?checked=${e.shared} ?disabled=${!this.canShare} label=${this.canShare ? tr('משותפת לכל המשתמשים') : tr('משותפת (דורש הרשאת ניהול משתמשים)')} data-view-shared @change=${(ev: CustomEvent<{ checked: boolean }>) => (this.editing = { ...e, shared: ev.detail.checked })}></sw-toggle>
          <sw-toggle ?checked=${e.kiosk} label=${tr('מיועדת לקיוסק (מסך קיר)')} data-view-kiosk @change=${(ev: CustomEvent<{ checked: boolean }>) => (this.editing = { ...e, kiosk: ev.detail.checked })}></sw-toggle>
        </div>
        <div class="note">${tr('הקיר פותח את המצלמות בפריסה אוטומטית; הקיוסק מציג {cols}×{rows} מצלמות בעמוד ומדפדף בין העמודים.', { cols: e.cols, rows: e.rows })}</div>
        ${this.formError ? html`<div class="err" data-view-error>${this.formError}</div>` : nothing}
      </div>
      <div slot="footer">
        <sw-button variant="ghost" @click=${() => (this.editing = null)}>${tr('ביטול')}</sw-button>
        <sw-button variant="primary" icon="check" data-view-save ?disabled=${this.busy} @click=${() => this.save()}>${e.id ? tr('שמור') : tr('צור תצוגה')}</sw-button>
      </div>
    </sw-dialog>`;
  }

  private renderApi() {
    const views = this.views;
    return html`
      <sw-page heading=${tr('תצוגות שמורות')} subheading=${tr('קבוצות מצלמות עם פריסה — אישיות או משותפות — לפתיחה בקיר החי או בקיוסק')}>
        ${viewLimit() ? nothing /* PAGE-ACCESS-2770: a view he adds would not be one of his */ : html`<sw-button slot="actions" variant="primary" icon="plus" data-view-new @click=${() => this.open()}>${tr('תצוגה חדשה')}</sw-button>`}
        ${this.error ? html`<sw-state-panel state="error" heading=${tr('התצוגות לא נטענו')} hint=${this.error}></sw-state-panel>` : nothing}
        ${views === null
          ? html`<sw-state-panel state="loading" heading=${tr('טוען תצוגות…')}></sw-state-panel>`
          : views.length
            ? html`<div class="grid" data-views>
                ${views.map(
                  (v) => html`<sw-card data-view=${v.id}>
                    <div class="thumb" style=${`grid-template-columns:repeat(${Math.min(2, Math.max(1, v.cameras.length))}, 1fr)`}>
                      ${v.cameras.slice(0, 4).map((id) => html`<img src=${snapshotUrl(id)} alt="" loading="lazy" @error=${(ev: Event) => ((ev.target as HTMLImageElement).style.visibility = 'hidden')} />`)}
                      ${!v.cameras.length ? html`<div class="empty">${tr('אין מצלמות שמותר לך לראות בתצוגה זו')}</div>` : nothing}
                    </div>
                    <div class="head"><b>${v.name}</b><sw-badge kind=${v.shared ? 'recorded' : 'neutral'} label=${v.shared ? tr('משותפת') : tr('אישית')}></sw-badge>${v.kiosk ? html`<sw-badge kind="neutral" label=${tr('קיוסק')}></sw-badge>` : nothing}</div>
                    <dl>
                      <dt>${tr('מצלמות')}</dt><dd>${v.camera_names.join(' · ') || '—'}${v.hidden_cameras ? html` <span class="muted">${tr('(+{n} ללא הרשאה)', { n: v.hidden_cameras })}</span>` : nothing}</dd>
                      <dt>${tr('פריסה')}</dt><dd class="ltr">${v.cols}×${v.rows}</dd>
                      <dt>${tr('בעלים')}</dt><dd>${v.owner_username ?? '—'}</dd>
                    </dl>
                    <div class="foot">
                      <a href=${wallHref(v)}><sw-button size="sm" variant="primary" icon="play" data-view-open ?disabled=${!v.cameras.length}>${tr('פתח')}</sw-button></a>
                      <a href=${kioskHref(v)} target="_blank" rel="noopener"><sw-button size="sm" icon="layers" data-view-kiosk-open ?disabled=${!v.cameras.length}>${tr('קיוסק')}</sw-button></a>
                      <span class="grow"></span>
                      ${this.canEdit(v) ? html`<sw-button size="sm" variant="ghost" icon="edit" data-view-edit @click=${() => this.open(v)}>${tr('עריכה')}</sw-button><sw-button size="sm" variant="ghost" icon="trash" data-view-delete @click=${() => (this.confirmDelete = v)}>${tr('מחיקה')}</sw-button>` : nothing}
                    </div>
                  </sw-card>`,
                )}
              </div>`
            : html`<sw-state-panel icon="grid" state="empty" heading=${viewLimit() ? tr('התצוגה השמורה לא נמצאה') : tr('אין עדיין תצוגות שמורות')} hint=${viewLimit() ? tr('ייתכן שנמחקה, או שאינה משותפת איתך.') : tr('צור תצוגה: שם, מצלמות ופריסה. תצוגה משותפת נראית לכל המשתמשים; קיוסק פותח אותה במסך קיר בלי פקדים.')}></sw-state-panel>`}
        ${this.editing ? this.renderEditor() : nothing}
        ${this.confirmDelete
          ? html`<sw-dialog open heading=${tr('מחיקת תצוגה')} subheading=${this.confirmDelete.name} @close=${() => (this.confirmDelete = null)}>
              <p>${tr('התצוגה תוסר מהרשימה. המצלמות וההקלטות אינן מושפעות.')}</p>
              <div slot="footer"><sw-button variant="ghost" @click=${() => (this.confirmDelete = null)}>${tr('ביטול')}</sw-button><sw-button variant="danger" icon="trash" data-view-delete-confirm ?disabled=${this.busy} @click=${() => this.removeView()}>${tr('מחק')}</sw-button></div>
            </sw-dialog>`
          : nothing}
      </sw-page>
    `;
  }

  static styles = [css`
    .thumb img {
      inline-size: 100%;
      block-size: 100%;
      object-fit: cover;
      border-radius: var(--sw-r-2xs);
      background: var(--sw-video-bg);
      display: block;
    }
    .thumb .empty {
      grid-column: 1 / -1;
      color: var(--sw-on-video-2);
      font-size: var(--sw-fs-xs);
      display: grid;
      place-items: center;
      text-align: center;
      padding: 8px;
    }
    .head {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-block-end: 6px;
    }
    .head b {
      flex: 1;
      min-inline-size: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .grow {
      flex: 1;
    }
    .muted {
      color: var(--sw-text-3);
    }
    .form {
      display: flex;
      flex-direction: column;
      gap: 10px;
      min-inline-size: min(560px, 80vw);
    }
    .form .lbl {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
    }
    /* CAMWALL-SCALE-2590: "select all" / "clear" for a view of many cameras */
    .form .lbl .bulk {
      display: inline-flex;
      gap: var(--sw-s-1);
      margin-inline-start: auto;
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .two {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }
    .toggles {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .note {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    .err {
      color: var(--sw-danger);
      font-size: var(--sw-fs-sm);
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
      gap: 12px;
    }
    .thumb {
      display: grid;
      gap: 3px;
      background: var(--sw-video-bg);
      border-radius: var(--sw-r-sm);
      padding: 4px;
      aspect-ratio: 16 / 9;
      margin-block-end: 10px;
      overflow: hidden;
    }
    .thumb sw-scene {
      border-radius: var(--sw-r-2xs);
      inline-size: 100%;
      block-size: 100%;
    }
    dl {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 4px 10px;
      margin: 0;
      font-size: var(--sw-fs-xs);
    }
    dt {
      color: var(--sw-text-3);
    }
    dd {
      margin: 0;
    }
    .foot {
      display: flex;
      gap: 6px;
      margin-block-start: 10px;
      align-items: center;
    }
    /* R5-LIVE-297 (the HOMEFABLE tiers on the saved views): the card is the second tier, the 2x2 preview its framed picture (the
       video ink, the media radius, the first shadow), the facts a WELL under it - a two-column grid of label over a bold value
       (a 20 px / 800 tile count), not a list of grey 11 px pairs; the view's name 17 px / 800 */
    .grid {
      gap: 16px;
    }
    .thumb {
      gap: 4px;
      padding: 5px;
      border-radius: var(--sw-r-media);
      margin-block-end: 12px;
      box-shadow: var(--sw-shadow-1);
    }
    .thumb sw-scene,
    .thumb img {
      border-radius: var(--sw-r-2xs);
    }
    .head {
      gap: 8px;
      margin-block-end: 10px;
    }
    .head b {
      font-size: var(--sw-fs-xl);
      font-weight: 800;
      letter-spacing: -0.02em;
      color: var(--sw-heading);
    }
    dl {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      grid-auto-flow: column;
      grid-template-rows: auto auto;
      gap: 2px 10px;
      padding: 10px 12px;
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
      font-size: var(--sw-fs-sm);
    }
    dt {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
    }
    dd {
      min-inline-size: 0;
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .foot {
      margin-block-start: 12px;
      gap: 8px;
    }
    /* POLISH4-WP2 (D9): the open / kiosk links and the camera chips answer the press on pointer-down (the card itself is not a
       target); the scale reads the skin's press token and stays still under reduced motion */
    .foot a {
      display: inline-flex;
      border-radius: var(--sw-r-sm);
      -webkit-tap-highlight-color: transparent;
      transition: transform var(--sw-t-press) var(--sw-ease-out);
    }
    .foot a:active,
    .chips sw-chip:active {
      transform: scale(var(--sw-press-scale, 0.97));
    }
    .chips sw-chip {
      -webkit-tap-highlight-color: transparent;
      transition: transform var(--sw-t-press) var(--sw-ease-out);
    }
    @media (prefers-reduced-motion: reduce) {
      .foot a,
      .chips sw-chip {
        transition: none;
      }
      .foot a:active,
      .chips sw-chip:active {
        transform: none;
      }
    }
    /* POLISH4-WP2 (D9): the phone. The columns / rows form stacks (two selects of 1fr at 390 cut the labels), the dialog form takes the
       sheet's width, and the card's action row wraps instead of pushing "מחיקה" past the card edge */
    @media (max-width: 767px) {
      .two {
        grid-template-columns: 1fr;
      }
      .form {
        min-inline-size: 0;
      }
      .grid {
        grid-template-columns: minmax(0, 1fr);
        gap: 12px;
      }
      .foot {
        flex-wrap: wrap;
        row-gap: 6px;
      }
      dl {
        padding: 8px 10px;
      }
    }
  `, bubbleChrome];

  render() {
    if (isApi()) return this.renderApi();
    return html`
      <sw-page heading=${tr('תצוגות שמורות')} subheading=${tr('תבניות 1 / 2 / 4 / 6 / 9 / 12 / 16 / מותאם, אישיות או משותפות, עם התאמה למובייל · נתוני הדגמה')}>
        <sw-button slot="actions" variant="primary" icon="plus">${tr('תצוגה חדשה')}</sw-button>
        <div class="grid">
          ${VIEWS.map((v) => {
            const cols = Math.ceil(Math.sqrt(v.layout));
            return html`<sw-card heading=${v.name}>
              <sw-badge slot="actions" kind="neutral" label=${v.scope}></sw-badge>
              <div class="thumb" style="grid-template-columns:repeat(${cols},1fr)">${demoWall.filter((c) => c.state === 'live').slice(0, v.layout).map((c) => html`<sw-scene kind=${demoScene[c.id] ?? 'lobby'}></sw-scene>`)}</div>
              <dl>
                <dt>${tr('פריסה')}</dt><dd>${tr('{n} אריחים', { n: v.layout })}</dd>
                <dt>${tr('מובייל')}</dt><dd>${v.mobile}</dd>
                <dt>${tr('בעלים')}</dt><dd>${v.owner}</dd>
              </dl>
              <div class="foot">
                <a href="#/live/wall"><sw-button size="sm" icon="play">${tr('פתח')}</sw-button></a>
                <sw-button size="sm" variant="ghost">${tr('עריכה')}</sw-button>
                <sw-toggle ?checked=${v.kiosk} label=${tr('קיוסק')}></sw-toggle>
              </div>
            </sw-card>`;
          })}
        </div>
      </sw-page>
    `;
  }
}
