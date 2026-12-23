import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { toggled } from '../components/sw-toggle';
import '../components/sw-page';
import '../components/sw-card';
import '../components/sw-badge';
import '../components/sw-button';
import '../components/sw-icon';
import '../components/sw-tabs';
import '../components/sw-scene';
import '../components/sw-field';
import '../components/sw-dialog';
import '../components/sw-state-panel';
import { navigate } from '../router';
import { createBuilding, createSite, deleteBuilding, deleteImage, deleteSite, imageSrc, loadTree, updateBuilding, updateSite, uploadImage, type CatalogTree } from '../api/catalog';
import { describeError } from '../api/client';
import type { Building, Site } from '../api/types';
import { PhoneWidth } from '../shell/phone';
import { wayBack } from '../shell/way-back';
import { multiBuildingOn } from '../api/mapping';
import { tr } from '../i18n/msg/media';
import { activateKeydown } from '../components/a11y-keys'; // CR-A11Y-ROWS-2443 (D14): Enter / Space on a clickable row or card

const SITE_SCENE = ['house', 'building', 'warehouse'] as const;

/** SC02 — sites & buildings (board 1 screen 2) on real catalogue data; create sites and buildings. */
@customElement('explore-sites')
export class ExploreSites extends LitElement {
  /** Owner decision 2026-09-30 (option ui.mobile hide_structure, default on): no structure management on a phone (create / edit / delete of sites and buildings). A UX guard only; the server enforces permissions. */
  private readonly phone = new PhoneWidth(this);
  @state() private tab = 'all';
  @state() private tree: CatalogTree | null = null;
  @state() private dialog: { kind: 'site' } | { kind: 'building'; site: Site } | { kind: 'edit-site'; site: Site } | { kind: 'edit-building'; building: Building; site: Site } | { kind: 'delete-site'; site: Site } | { kind: 'delete-building'; building: Building; site: Site } | null = null;
  @state() private notice = '';
  @state() private formName = '';
  /** MULTIBUILDING-HOME-2330: the building is the site's shared building ("משותף"). */
  @state() private formShared = false;
  /** MAPPING-ASSIST-2330: the shared-building check only while the multi-building view is switched on (owner 31.10). */
  @state() private multiOn = false;
  @state() private formAddress = '';
  @state() private busy = false;
  @state() private error = '';

  static styles = css`
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(280px, 100%), 1fr));
      gap: 14px;
    }
    .pic {
      position: relative;
      aspect-ratio: 16 / 10;
      overflow: hidden;
    }
    /* SITENAME-2272: on a phone the picture is wider than tall, so a card with up to three name lines stays compact */
    @media (max-width: 520px) {
      .pic {
        aspect-ratio: 2 / 1;
      }
    }
    .pic sw-scene {
      position: absolute;
      inset: 0;
    }
    .pic .demo {
      position: absolute;
      inset-inline-end: 8px;
      inset-block-start: 8px;
      font-size: var(--sw-fs-2xs);
      letter-spacing: 0.04em;
      background: var(--sw-video-scrim);
      color: var(--sw-on-video);
      border-radius: var(--sw-r-2xs);
      padding: 1px 6px;
    }
    /* UXFIX-RTL: the text column may shrink (min-inline-size 0), so a long name or address wraps by words instead of one word per line,
       the name and the address are clamped to two lines (the full text is the title attribute) and the action buttons sit at the top end
       of every card, at the same height. */
    .info {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      align-items: start;
      gap: 8px;
      padding: 10px 12px 12px;
    }
    .info .txt {
      min-inline-size: 0;
    }
    .info .acts {
      display: flex;
      align-items: center;
      gap: 2px;
    }
    .info .clamp2 {
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      line-clamp: 2;
      overflow: hidden;
      overflow-wrap: anywhere;
      text-align: start;
    }
    .info b {
      display: block;
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
      min-block-size: 2.6em;
    }
    .info small.clamp2 {
      min-block-size: 2.6em;
    }
    .info small {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .add {
      display: grid;
      place-items: center;
      min-block-size: 200px;
      border: 1.5px dashed var(--sw-border-strong);
      border-radius: var(--sw-r-md);
      color: var(--sw-text-2);
      text-align: center;
      cursor: pointer;
      transition: border-color var(--sw-t-fast) var(--sw-ease), background var(--sw-t-fast) var(--sw-ease);
      font-size: var(--sw-fs-sm);
      background: transparent;
      font-family: inherit;
    }
    .add .ic {
      display: grid;
      place-items: center;
      inline-size: 40px;
      block-size: 40px;
      border-radius: 50%;
      background: var(--sw-accent-soft);
      color: var(--sw-accent);
      margin: 0 auto 8px;
    }
    .add small {
      display: block;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .blist {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
      gap: 12px;
    }
    .brow {
      display: flex;
      align-items: center;
      gap: 12px;
      cursor: pointer;
    }
    .brow sw-scene {
      inline-size: 64px;
      block-size: 44px;
      border-radius: var(--sw-r-xs);
      flex-shrink: 0;
    }
    .brow > div {
      min-inline-size: 0;
      flex: 1;
    }
    .brow b {
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      line-clamp: 2;
      overflow: hidden;
      overflow-wrap: anywhere;
      font-weight: var(--sw-fw-semibold);
    }
    .brow small {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .brow sw-icon {
      margin-inline-start: auto;
      color: var(--sw-text-3);
    }
    .menu {
      display: inline-flex;
      gap: 2px;
      align-items: center;
    }
    .brow .menu {
      margin-inline-start: auto;
    }
    .brow .menu + sw-icon {
      margin-inline-start: 0;
    }
    img.photo {
      inline-size: 100%;
      block-size: 100%;
      object-fit: cover;
      display: block;
    }
    img.photo.small {
      inline-size: 64px;
      block-size: 44px;
      border-radius: var(--sw-r-xs);
      flex-shrink: 0;
    }
    .map {
      min-block-size: 360px;
      border-radius: var(--sw-r-md);
      border: 1px solid var(--sw-border);
      background: var(--sw-surface);
      display: grid;
      place-items: center;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-sm);
    }
    .err {
      color: var(--sw-danger);
      font-size: var(--sw-fs-xs);
    }
    .shared-flag {
      display: flex;
      gap: 10px;
      align-items: flex-start;
      margin-block-start: 8px;
      font-size: var(--sw-fs-sm);
      cursor: pointer;
    }
    .shared-flag input {
      margin-block-start: 3px;
      accent-color: var(--sw-shared, var(--sw-accent));
    }
    .shared-flag span {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .shared-flag small {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
    }
    /* R5-MAPS-297 (impeccable bolder, the HOMEFABLE hero / card / well pattern): the site cards are the hero step - the large radius,
       shadow 2, the name as a 20/700 heading and the "buildings · cameras" count as the display line (it is the answer of this screen);
       the add card and the empty map are wells; the building rows keep the card step with a 15/700 name. Press feedback on pointer-down,
       hover only with a fine pointer (emil-design-eng, mobile-native). */
    .grid > sw-card {
      --sw-card-radius: var(--sw-r-lg);
      --sw-card-shadow: var(--sw-shadow-2);
    }
    .info {
      padding: 12px 14px 14px;
    }
    .info b {
      font-size: var(--sw-fs-2xl);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading);
      letter-spacing: -0.02em;
      line-height: 1.2;
      min-block-size: 2.4em;
    }
    .info small:not(.clamp2) {
      display: block;
      margin-block: 3px 4px;
      font-size: var(--sw-fs-lg);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading);
      font-variant-numeric: tabular-nums;
    }
    .add {
      background: var(--sw-surface-2);
      border-color: var(--sw-border-strong);
      border-radius: var(--sw-r-lg);
      transition: border-color var(--sw-t-hover) var(--sw-ease-color), background var(--sw-t-hover) var(--sw-ease-color), transform var(--sw-t-press) var(--sw-ease);
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
      user-select: none;
    }
    .add strong {
      display: block;
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading);
    }
    .add .ic {
      background: transparent;
      border: 1.5px dashed var(--sw-border-strong);
      color: var(--sw-text-2);
    }
    .add:active {
      transform: scale(var(--sw-press-scale));
    }
    /* POLISH4 WP6 (D12): hover only under a fine pointer (a tap on a touch tablet leaves no sticky accent wash) */
    @media (hover: hover) and (pointer: fine) {
      .add:hover {
        border-color: var(--sw-accent);
        background: var(--sw-accent-soft);
        color: var(--sw-accent-text);
      }
    }
    .brow b {
      font-size: var(--sw-fs-lg);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading);
    }
    .brow small {
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-medium);
      color: var(--sw-text-2);
      font-variant-numeric: tabular-nums;
    }
    .brow sw-scene,
    img.photo.small {
      inline-size: 84px;
      block-size: 56px;
      border-radius: var(--sw-r-sm);
    }
    .map {
      background: var(--sw-surface-2);
      border: 0;
      font-weight: var(--sw-fw-medium);
    }
    /* R5-MAPS-297 loop 2 (the loop-1 shots still read as "the same white cards"): the count is a FILLED field (surface 3 pill in the heading
       ink); the building rows carry the same filled count field. */
    .info small:not(.clamp2) {
      display: inline-block;
      inline-size: fit-content;
      max-inline-size: 100%;
      padding: 4px 12px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface-3);
      margin-block: 6px 6px;
      line-height: 1.3;
    }
    .info small.clamp2 {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    /* SITENAME-2272: a site name always fits its card. The card is the size container; the action buttons take their own row at the
       top end (so the name gets the full card width and the buttons align across a row), the name shrinks with the card width and may
       use three lines (the full text stays in the title attribute), and the count line never wraps. */
    .info {
      container-type: inline-size;
      grid-template-columns: minmax(0, 1fr);
      row-gap: 4px;
    }
    .info .acts {
      grid-row: 1;
      justify-content: flex-end;
      min-block-size: 36px;
    }
    .info .txt {
      grid-row: 2;
    }
    .info b.clamp2 {
      -webkit-line-clamp: 3;
      line-clamp: 3;
      font-size: clamp(var(--sw-fs-lg), 7.2cqi, var(--sw-fs-2xl));
      line-height: 1.25;
      overflow-wrap: break-word;
      word-break: normal;
      hyphens: auto;
    }
    .info small:not(.clamp2) {
      white-space: nowrap;
      font-size: clamp(var(--sw-fs-sm), 5.2cqi, var(--sw-fs-lg));
      padding-inline: 10px;
    }
    .brow small {
      display: inline-block;
      padding: 2px 10px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface-3);
      color: var(--sw-heading);
      margin-block-start: 4px;
    }
  `;

  connectedCallback() {
    super.connectedCallback();
    void this.reload();
    void multiBuildingOn().then((on) => (this.multiOn = on));
  }

  private async reload() {
    try {
      this.tree = await loadTree();
    } catch (err) {
      this.error = describeError(err);
    }
  }

  private open(d: typeof this.dialog) {
    if (this.phone.restricted('structure')) return;
    this.formName = d && d.kind === 'edit-site' ? d.site.name : d && d.kind === 'edit-building' ? d.building.name : '';
    this.formAddress = d && d.kind === 'edit-site' ? d.site.address : '';
    this.formShared = d && d.kind === 'edit-building' ? !!d.building.is_shared : false;
    this.error = '';
    this.dialog = d;
  }

  /** R1: photo upload for a site or a building (PNG / JPG; the server re-encodes and bounds it). */
  private pickImage(kind: 'site' | 'building', id: string) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg';
    input.addEventListener('change', () => {
      const f = input.files?.[0];
      if (!f) return;
      this.busy = true;
      // CR-FE-PROMISES-2442: a refused or failed upload is the screen's notice line, as before
      (async () => {
        await uploadImage(kind, id, f);
        this.notice = tr('התמונה נשמרה.');
        await this.reload();
      })().catch((err: unknown) => {
        this.notice = describeError(err);
      }).finally(() => {
        this.busy = false;
      });
    });
    input.click();
  }

  private async removeImage(kind: 'site' | 'building', id: string) {
    this.busy = true;
    try {
      await deleteImage(kind, id);
      await this.reload();
    } catch (err) {
      this.notice = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private renderMenu(kind: 'site' | 'building', s: Site, b?: Building) {
    const hasImage = b ? !!b.image_url : !!s.image_url;
    const id = b ? b.id : s.id;
    const stop = (e: Event) => e.stopPropagation();
    return html`<span class="menu" @click=${stop}>
      ${!b ? html`<sw-button variant="ghost" size="sm" icon="plus" data-add-building=${s.id} @click=${() => this.open({ kind: 'building', site: s })}>${tr('מבנה')}</sw-button>` : nothing}
      <sw-button variant="ghost" size="sm" iconOnly icon="edit" label=${tr('עריכה')} data-edit=${id} @click=${() => this.open(b ? { kind: 'edit-building', building: b, site: s } : { kind: 'edit-site', site: s })}></sw-button>
      <sw-button variant="ghost" size="sm" iconOnly icon="camera" label=${hasImage ? tr('החלף תמונה') : tr('תמונה')} ?disabled=${this.busy} data-image=${id} @click=${() => this.pickImage(kind, id)}></sw-button>
      ${hasImage ? html`<sw-button variant="ghost" size="sm" iconOnly icon="close" label=${tr('הסר תמונה')} ?disabled=${this.busy} @click=${() => this.removeImage(kind, id)}></sw-button>` : nothing}
      <sw-button variant="ghost" size="sm" iconOnly icon="trash" label=${tr('מחיקה')} data-delete=${id} @click=${() => this.open(b ? { kind: 'delete-building', building: b, site: s } : { kind: 'delete-site', site: s })}></sw-button>
    </span>`;
  }

  private async submit() {
    const d = this.dialog;
    if (!d) return;
    this.busy = true;
    this.error = '';
    try {
      if (d.kind === 'site') {
        const site = await createSite({ name: this.formName.trim(), address: this.formAddress.trim() });
        this.dialog = null;
        await this.reload();
        this.open({ kind: 'building', site });
      } else if (d.kind === 'building') {
        const b = await createBuilding(d.site.id, { name: this.formName.trim() });
        this.dialog = null;
        navigate(`/explore/buildings/${b.id}/floors`);
      } else if (d.kind === 'edit-site') {
        await updateSite(d.site.id, { name: this.formName.trim(), address: this.formAddress.trim() });
        this.dialog = null;
        await this.reload();
      } else if (d.kind === 'edit-building') {
        await updateBuilding(d.building.id, { name: this.formName.trim(), ...(this.formShared !== !!d.building.is_shared ? { is_shared: this.formShared } : {}) });
        this.dialog = null;
        await this.reload();
      } else if (d.kind === 'delete-site') {
        await deleteSite(d.site.id);
        this.dialog = null;
        await this.reload();
      } else if (d.kind === 'delete-building') {
        await deleteBuilding(d.building.id);
        this.dialog = null;
        await this.reload();
      }
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private openSite(s: Site) {
    const first = s.buildings?.[0];
    if (first) navigate(`/explore/buildings/${first.id}/floors`);
    else this.open({ kind: 'building', site: s }); // (a no-op on a phone)
  }

  private renderSites(tree: CatalogTree) {
    return html`<div class="grid">
      ${tree.sites.map((s, i) => {
        const buildings = s.buildings ?? [];
        const cams = buildings.reduce((n, b) => n + (b.floors ?? []).reduce((m, f) => m + f.camera_count, 0), 0);
        return html`<sw-card flush interactive tabindex="0" role=${buildings.length ? 'link' : 'button'} aria-label=${s.name} data-site-card=${s.id} @click=${() => this.openSite(s)} @keydown=${activateKeydown(() => this.openSite(s))}>
          <div class="pic">${s.image_url ? html`<img class="photo" src=${imageSrc(s.image_url)} alt="" />` : html`<sw-scene kind=${SITE_SCENE[i % 3]}></sw-scene>${tree.source === 'demo' ? html`<span class="demo">${tr('דמו')}</span>` : html`<span class="demo">${tr('איור')}</span>`}`}</div>
          <div class="info">
            <div class="txt"><b class="clamp2" dir="auto" title=${s.name} data-site-name>${s.name}</b><small>${buildings.length === 1 ? tr('{n} מבנה', { n: 1 }) : tr('{n} מבנים', { n: buildings.length })} · ${tr('{n} מצלמות', { n: cams })}</small>${s.address ? html`<small class="clamp2" dir="auto" title=${s.address} data-site-address>${s.address}</small>` : html`<small class="clamp2"></small>`}</div>
            <div class="acts">
              ${tree.source === 'api' && !this.phone.restricted('structure') ? this.renderMenu('site', s) : nothing}
              ${this.phone.restricted('structure') ? nothing : html`<sw-button variant="ghost" size="sm" iconOnly icon="plus" label=${tr('מבנה חדש')} @click=${(e: Event) => { e.stopPropagation(); this.open({ kind: 'building', site: s }); }}></sw-button>`}
            </div>
          </div>
        </sw-card>`;
      })}
      ${tree.canCreateSite && !this.phone.restricted('structure')
        ? html`<button class="add" @click=${() => this.open({ kind: 'site' })}><div><div class="ic"><sw-icon name="plus" size=${18}></sw-icon></div><strong>${tr('הוספת אתר חדש')}</strong><small>${tr('יצירת מיקום חדש כדי להתחיל')}</small></div></button>`
        : nothing}
    </div>`;
  }

  private renderBuildings(tree: CatalogTree) {
    const rows = tree.sites.flatMap((s) => (s.buildings ?? []).map((b) => ({ s, b })));
    return html`<div class="blist">
      ${rows.map(
        ({ s, b }, i) => html`<sw-card class="brow" tabindex="0" role="link" aria-label=${b.name} data-building-card=${b.id} @click=${() => navigate(`/explore/buildings/${b.id}/floors`)} @keydown=${activateKeydown(() => navigate(`/explore/buildings/${b.id}/floors`))}>
          ${b.image_url ? html`<img class="photo small" src=${imageSrc(b.image_url)} alt="" />` : html`<sw-scene kind=${i % 2 ? 'house' : 'building'}></sw-scene>`}
          <div><b dir="auto" title=${b.name}>${b.name}</b><small>${s.name} · ${tr('{n} קומות', { n: (b.floors ?? []).length })} · ${tr('{n} מצלמות', { n: (b.floors ?? []).reduce((n, f) => n + f.camera_count, 0) })}</small></div>
          ${tree.source === 'api' && !this.phone.restricted('structure') ? this.renderMenu('building', s, b) : nothing}
          <sw-icon name="chevron" size=${14}></sw-icon>
        </sw-card>`,
      )}
      ${rows.length ? nothing : html`<div class="map" style="min-block-size:120px">${tr('אין מבנים עדיין.')}</div>`}
    </div>`;
  }

  render() {
    const tree = this.tree;
    if (!tree) return html`<sw-page heading=${tr('אתרים ומבנים')}><sw-state-panel icon="building" state=${this.error ? 'error' : 'loading'} hint=${this.error}></sw-state-panel></sw-page>`;
    const d = this.phone.restricted('structure') ? null : this.dialog;
    const canCreate = tree.canCreateSite && !this.phone.restricted('structure');
    return html`
      <sw-page heading=${tr('אתרים ומבנים')} subheading=${`${tr('ניהול המיקומים והמבנים שלך')}${tree.source === 'demo' ? tr(' · נתוני הדגמה') : ''}`}>
        ${wayBack()}
        ${canCreate ? html`<sw-button slot="actions" variant="primary" icon="plus" @click=${() => this.open({ kind: 'site' })}>${tr('אתר חדש')}</sw-button>` : nothing}
        <sw-tabs .items=${[{ id: 'all', label: tr('כל האתרים'), count: tree.sites.length }, { id: 'buildings', label: tr('מבנים'), count: tree.sites.reduce((n, s) => n + (s.buildings?.length ?? 0), 0) }, { id: 'map', label: tr('מפה') }]} .active=${this.tab} @change=${(e: CustomEvent<{ id: string }>) => (this.tab = e.detail.id)}></sw-tabs>
        ${tree.sites.length === 0 && this.tab === 'all'
          ? html`<sw-state-panel icon="building" state="empty" heading=${tr('עוד אין אתרים')} hint=${this.phone.restricted('structure') ? tr('יצירת אתרים ומבנים זמינה במחשב.') : tr('התחל ביצירת האתר הראשון; אחר כך מבנה, קומות ותוכניות.')}>${canCreate ? html`<div style="margin-block-start:10px"><sw-button variant="primary" icon="plus" @click=${() => this.open({ kind: 'site' })}>${tr('אתר חדש')}</sw-button></div>` : nothing}</sw-state-panel>`
          : this.tab === 'all' ? this.renderSites(tree) : this.tab === 'buildings' ? this.renderBuildings(tree) : html`<div class="map">${tr('מפת אתרים (לוח 3 · מסך 17) תצטרף עם שכבת מיקום גאוגרפי · Beta')}</div>`}
        ${this.notice ? html`<div class="err" data-sites-notice style="margin-block:8px">${this.notice}</div>` : nothing}
        ${d && (d.kind === 'delete-site' || d.kind === 'delete-building')
          ? (() => {
              const children = d.kind === 'delete-site' ? (d.site.buildings ?? []).length : (d.building.floors ?? []).length;
              const name = d.kind === 'delete-site' ? d.site.name : d.building.name;
              return html`<sw-dialog open heading=${d.kind === 'delete-site' ? tr('מחיקת אתר') : tr('מחיקת מבנה')} subheading=${name} data-delete-dialog @close=${() => (this.dialog = null)}>
                ${children
                  ? html`<div class="err">${d.kind === 'delete-site' ? tr('לאתר יש {children} מבנים', { children }) : tr('למבנה יש {children} קומות', { children })}${tr('. מחק אותם קודם; מחיקה לא מוחקת מצלמות, רק את המיקום בקטלוג.')}</div>`
                  : html`<div>${tr('המיקום יוסר מהקטלוג (מחיקה רכה, נרשמת באודיט). מצלמות והקלטות אינן מושפעות.')}</div>`}
                ${this.error ? html`<div class="err">${this.error}</div>` : nothing}
                <sw-button slot="footer" variant="ghost" @click=${() => (this.dialog = null)}>${tr('ביטול')}</sw-button>
                <sw-button slot="footer" variant="danger" ?disabled=${!!children || this.busy} data-delete-confirm @click=${() => this.submit()}>${tr('מחק')}</sw-button>
              </sw-dialog>`;
            })()
          : d
            ? html`<sw-dialog open heading=${d.kind === 'site' ? tr('אתר חדש') : d.kind === 'building' ? tr('מבנה חדש') : d.kind === 'edit-site' ? tr('עריכת אתר') : tr('עריכת מבנה')} subheading=${d.kind === 'building' ? d.site.name : d.kind === 'site' ? tr('שם, כתובת ואזור זמן ברירת מחדל Asia/Jerusalem') : d.kind === 'edit-building' ? d.site.name : d.site.address || ''} data-edit-dialog @close=${() => (this.dialog = null)}>
                <sw-field label=${tr('שם')}><input data-form-name .value=${this.formName} @input=${(e: Event) => (this.formName = (e.target as HTMLInputElement).value)} placeholder=${d.kind === 'site' || d.kind === 'edit-site' ? tr('למשל: משרדי החברה') : tr('למשל: מבנה ראשי')} /></sw-field>
                ${d.kind === 'site' || d.kind === 'edit-site' ? html`<sw-field label=${tr('כתובת (אופציונלי)')}><input data-form-address .value=${this.formAddress} @input=${(e: Event) => (this.formAddress = (e.target as HTMLInputElement).value)} /></sw-field>` : nothing}
                ${d.kind === 'edit-building' && this.multiOn
                  ? html`<label class="shared-flag" data-form-shared><sw-toggle size="sm" labelHidden in-label label=${tr('בניין משותף')} .checked=${this.formShared} @change=${(e: Event) => (this.formShared = toggled(e))}></sw-toggle><span><b>${tr('בניין משותף')}</b><small>${tr('חניון, חדר חשמל, גינה - מוצג אחרון במסך הראשי ולא מסומן ב"כבה הכל באתר"')}</small></span></label>`
                  : nothing}
                ${this.error ? html`<div class="err">${this.error}</div>` : nothing}
                ${tree.source === 'demo' ? html`<div class="err">${tr('נתוני הדגמה: אין שרת מחובר, השינוי לא יישמר.')}</div>` : nothing}
                <sw-button slot="footer" variant="ghost" @click=${() => (this.dialog = null)}>${tr('ביטול')}</sw-button>
                <sw-button slot="footer" variant="primary" ?disabled=${!this.formName.trim() || this.busy || tree.source === 'demo'} data-form-submit @click=${() => this.submit()}>${d.kind === 'site' ? tr('צור אתר') : d.kind === 'building' ? tr('צור מבנה') : tr('שמור')}</sw-button>
              </sw-dialog>`
            : nothing}
      </sw-page>
    `;
  }
}
