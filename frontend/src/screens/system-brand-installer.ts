import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-card';
import '../components/sw-button';
import '../components/sw-icon';
import '../components/sw-brand';
import { describeError } from '../api/client';
import { deleteInstallerLogo, downloadInstallerPack, getInstaller, importInstallerPack, putInstaller, uploadInstallerLogo, type InstallerFull } from '../api/brand';
import { can, isApi } from '../api/session';
import { BRAND_PRESETS } from '../design/brand';
import { INSTALLER_PLACEMENTS, INSTALLER_SCREENS, brandLogo, installerFromView, installerSlot, setBrandView, type InstallerPlacement, type InstallerScreens, type InstallerState, type LogoVariant } from '../design/brand-logo';
import { t, type I18nKey } from '../i18n/he';
import { settingsStyles } from '../styles/settings';
import '../components/sw-toggle';
import { switchPress } from '../components/sw-toggle';
import { live } from 'lit/directives/live.js';
import { ToastController } from '../components/toast-controller';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';

type Tab = 'profile' | 'logos' | 'place' | 'pack' | 'preview';
const ACCEPT = 'image/png,image/svg+xml,image/webp,image/jpeg,.png,.svg,.webp,.jpg,.jpeg';
const PACK_ACCEPT = 'application/zip,.zip';
const PRESET_IDS = Object.keys(BRAND_PRESETS);

/** The values an administrator edits before saving (the logo FILES and the pack are applied the moment they are sent). */
interface Draft {
  enabled: boolean;
  name: string;
  contact: string;
  accent: string;
  /** LOGO-INSTALLER-2590 */
  placement: InstallerPlacement;
  screens: InstallerScreens;
}
const draftOf = (w: InstallerState): Draft => ({ enabled: w.enabled, name: w.name, contact: w.contact, accent: w.accent, placement: w.placement, screens: w.screens });

/**
 * הגדרות › כללי › מראה המערכת › מיתוג מתקין (WHITELABEL097-295). One tabbed card that never scrolls inside: (1) the installer's name,
 * contact line, accent (a preset only) and the master switch (OFF by default), (2) the light and dark logo, (3) the customer pack
 * (export a zip / import one from another installation), and a preview column (a fourth tab on a narrow screen) that draws the sign-in
 * card head from the UNSAVED draft. LOGO-INSTALLER-2590: a "placement and screens" tab - beside the developer logo or beside the SmplWise
 * logo, on every screen or on the sign-in page and the home screen only - whose preview draws the top row of the home screen and of an
 * inner screen from the draft (in the preview column on a wide screen, under the two choices on a narrow one).
 * The installer's identity is added beside SmplWise's; there is no option that hides SmplWise.
 */
@customElement('system-brand-installer')
export class SystemBrandInstaller extends LitElement {
  @state() private tab: Tab = 'profile';
  /** FIX-SECURITY2-2570 (deep review SA2-03): the permission alone. `canEdit` also needs the stored profile read once - until then (and
   * after a failed read) every field and the save stay closed, so an empty default form is never saved over the stored values. */
  @state() private allowed = !isApi();
  @state() private canEdit = !isApi();
  /** the first read of the stored profile failed: shown with "try again" instead of an editable default form */
  @state() private loadError = '';
  @state() private loading = false;
  @state() private saved: InstallerState = brandLogo().wl;
  @state() private draft: Draft = draftOf(brandLogo().wl);
  @state() private files: InstallerFull['files'] = { light: null, dark: null };
  @state() private busy: LogoVariant | 'save' | 'pack' | null = null;
  /** CR-CMP2-TOAST-2440 (07:F12): the flash message and its one timer (stopped when the element leaves the page). */
  private readonly toaster = new ToastController(this, { ms: 2500 });
  private get message(): string {
    return this.toaster.text;
  }
  @state() private error = '';
  @state() private warnings: string[] = [];

  static styles = [settingsStyles, css`
    :host { display: block; --bi-dark-ink: #e8edf7; /* COLOR-LITERAL-A-2480: the dark preview's ink, written once */ --bi-light-ink: #1d2433; /* the light preview's ink, written once (RELEASE-2590-ALL) */ --bi-stub: color-mix(in srgb, var(--bi-light-ink) 55%, transparent); }
    .bcard { display: flex; flex-direction: column; gap: 10px; }
    .top { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .tabs { display: inline-flex; align-self: flex-start; gap: 2px; padding: 3px; border-radius: var(--sw-r-md); background: var(--sw-surface-3); max-inline-size: 100%; overflow-x: auto; scrollbar-width: none; }
    .tabs button { all: unset; box-sizing: border-box; cursor: pointer; display: inline-flex; align-items: center; min-block-size: 28px; padding: 0 12px; border-radius: var(--sw-r-sm); color: var(--sw-text-2); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-medium); white-space: nowrap; }
    .tabs button[aria-selected='true'] { background: var(--sw-seg-key, var(--sw-surface)); color: var(--sw-seg-key-ink, var(--sw-accent-text)); font-weight: var(--sw-fw-semibold); box-shadow: var(--sw-seg-thumb-shadow, var(--sw-shadow-1)); }
    .tabs button:focus-visible, .sw:focus-visible, .dot:focus-visible, .drop:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    .tabs .ptab { display: none; }
    .grid { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: 16px; align-items: start; }
    .pnl { display: none; flex-direction: column; gap: 12px; min-inline-size: 0; }
    .pnl.on { display: flex; }
    .side { display: flex; flex-direction: column; gap: 10px; padding-inline-start: 16px; border-inline-start: 1px solid var(--sw-border); min-inline-size: 0; }
    .side > b { font-size: var(--sw-fs-base); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    @media (max-width: 899px) {
      .grid { grid-template-columns: minmax(0, 1fr); }
      .side { display: none; padding: 0; border: 0; }
      .side.on { display: flex; }
      .tabs .ptab { display: inline-flex; }
    }
    .g2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; align-items: start; }
    @media (max-width: 599px) { .g2 { grid-template-columns: minmax(0, 1fr); } }
    .fld { display: flex; flex-direction: column; gap: 5px; min-inline-size: 0; }
    .fld > .lbl { display: flex; flex-direction: column; gap: 1px; font-size: var(--sw-fs-base); font-weight: var(--sw-fw-medium); color: var(--sw-text); }
    .inp { font: inherit; color: var(--sw-text); background: var(--sw-surface-solid, var(--sw-surface)); border: 1px solid var(--sw-border-strong); border-radius: var(--sw-r-sm); min-block-size: 34px; padding: 0 12px; inline-size: 100%; box-sizing: border-box; }
    .inp:disabled { opacity: var(--sw-disabled-opacity, 0.5); }
    .swrow { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .sw { all: unset; box-sizing: border-box; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px 4px 6px; border: 1.5px solid var(--sw-border-strong); border-radius: var(--sw-r-pill); font-size: var(--sw-fs-sm); color: var(--sw-text); }
    .sw[aria-pressed='true'] { border-color: var(--sw-accent); background: var(--sw-accent-soft); }
    .sw[disabled] { cursor: default; opacity: var(--sw-disabled-opacity, 0.5); }
    .dot { inline-size: 16px; block-size: 16px; border-radius: 50%; border: 1px solid var(--sw-border-strong); flex: none; }
    .sw-main { display: flex; align-items: center; gap: 12px; padding: 10px 12px; border: 1px solid var(--sw-border); border-radius: var(--sw-r-md); background: var(--sw-surface-2); }
    .sw-main .t { flex: 1; display: flex; flex-direction: column; gap: 1px; min-inline-size: 0; }
    .sw-main .t b { font-weight: var(--sw-fw-semibold); }
    .lbox { display: flex; flex-direction: column; gap: 6px; padding: 10px 12px; border: 1px solid var(--sw-border); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; }
    .lbox .lt { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; min-block-size: 28px; }
    .lbox .lt b { font-size: var(--sw-fs-base); font-weight: var(--sw-fw-medium); }
    .lbox .lt .sp { flex: 1; }
    .acts { display: flex; gap: 6px; flex-wrap: wrap; }
    .tile { display: grid; place-items: center; min-block-size: 84px; border: 1px solid var(--sw-border-strong); border-radius: var(--sw-r-md); padding: 12px; }
    .tile.light, .mini.l, .hbar { background: #ffffff; }
    .tile.dark, .mini.d { background: #0d1220; color: var(--bi-dark-ink); }
    .drop { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; min-block-size: 84px; padding: 8px; border: 1.5px dashed var(--sw-border-strong); border-radius: var(--sw-r-md); color: var(--sw-text-2); font-size: var(--sw-fs-sm); text-align: center; }
    .meta { font-size: var(--sw-fs-xs); color: var(--sw-text-3); }
    .mini { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 14px 10px; border-radius: var(--sw-r-md); border: 1px solid var(--sw-border-strong); text-align: center; color: var(--bi-light-ink); }
    .mini.d { color: var(--bi-dark-ink); }
    .mini b { font-size: var(--sw-fs-sm); overflow-wrap: anywhere; unicode-bidi: plaintext; }
    .mini span.c { font-size: var(--sw-fs-xs); opacity: 0.8; overflow-wrap: anywhere; unicode-bidi: plaintext; }
    .mini .bar { inline-size: 40px; block-size: 4px; border-radius: var(--sw-r-2xs); margin-block-start: 4px; }
    .cap { display: block; margin-block-start: 4px; font-size: var(--sw-fs-xs); color: var(--sw-text-3); text-align: center; }
    .warn { display: inline-flex; align-items: center; gap: 6px; color: var(--sw-warning-text); font-size: var(--sw-fs-sm); }
    .foot .grow { flex: 1; }
    .chip { display: inline-flex; border-radius: var(--sw-r-pill); padding: 2px 9px; font-size: var(--sw-fs-xs); background: var(--sw-surface-3); color: var(--sw-text-2); }
    .chip.ok { background: var(--sw-success-soft); color: var(--sw-success-text); }
    input[type='file'] { display: none; }
    /* LOGO-INSTALLER-2590: the two choices are sw-segmented keys, as on the developer-logo card; a phone fills the row evenly */
    sw-segmented { align-self: flex-start; }
    @media (max-width: 37.4375em) { sw-segmented { display: flex; align-self: stretch; --sw-seg-key-flex: 1 1 auto; } }
    .fld .now { font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    /* the top-row preview: a fixed light surface (as the sign-in minis), the page title and the search pill as stubs */
    .hdemo { display: flex; flex-direction: column; gap: var(--sw-s-2); min-inline-size: 0; }
    .pnl .hdemo { display: none; }
    @media (max-width: 56.1875em) { .pnl .hdemo { display: flex; } }
    .hrow { display: flex; flex-direction: column; gap: calc(var(--sw-s-1h) / 2); min-inline-size: 0; }
    /* RELEASE-2590-ALL: the preview's sizes on the design tokens (design ratchet); its light surface shares the `.tile.light` rule above */
    .hbar { display: flex; align-items: center; gap: var(--sw-s-2); min-block-size: calc(var(--sw-s-4h) + var(--sw-s-5)); padding: calc(var(--sw-s-5) / 4) calc(var(--sw-s-5) / 2); border: thin solid var(--sw-border-strong); border-radius: var(--sw-r-md); color: var(--bi-light-ink); overflow: hidden; }
    .hbar .ttl { flex: none; inline-size: calc(var(--sw-s-5) * 1.5); block-size: calc(var(--sw-s-3h) / 2); border-radius: var(--sw-r-pill); background: var(--bi-stub); opacity: 0.45; }
    .hbar .sp { flex: 1; }
    .hbar .pill { flex: none; inline-size: calc(var(--sw-s-4h) + var(--sw-s-5)); block-size: var(--sw-s-4h); border-radius: var(--sw-r-pill); border: thin solid var(--bi-stub); opacity: 0.5; }
    .hbar .iph { flex: none; display: inline-flex; align-items: center; max-inline-size: calc(var(--sw-s-6) * 3); block-size: var(--sw-s-4h); padding: 0 var(--sw-s-1h); border: thin dashed var(--bi-stub); border-radius: var(--sw-r-xs); font-size: var(--sw-fs-2xs); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; unicode-bidi: plaintext; }
    .hrow .cap { margin: 0; text-align: start; }
  `];

  connectedCallback() {
    super.connectedCallback();
    if (!isApi()) return;
    this.allowed = can('system.configure');
    void this.load();
  }

  /** SA2-03: read the stored profile; the card is editable only after a successful read. */
  private async load() {
    this.loading = true;
    this.loadError = '';
    this.canEdit = false;
    try {
      this.adopt(await getInstaller());
      this.canEdit = this.allowed;
    } catch (err) {
      this.loadError = describeError(err);
    } finally {
      this.loading = false;
    }
  }

  /** the server's full profile -> the saved state; the shared brand store only learns of it while it is ON (the public view). */
  private adopt(r: InstallerFull) {
    this.files = r.files;
    this.saved = { ...installerFromView({ ...r, enabled: true }), enabled: r.enabled };
    this.draft = draftOf(this.saved);
    setBrandView({ installer: r.enabled ? { ...r } : { enabled: false } });
  }

  private get dirty(): boolean {
    return JSON.stringify(this.draft) !== JSON.stringify(draftOf(this.saved));
  }

  private set<K extends keyof Draft>(k: K, v: Draft[K]) {
    this.draft = { ...this.draft, [k]: v };
  }

  private flash(text: string) {
    this.toaster.show(text);
  }

  private async save() {
    this.busy = 'save';
    this.error = '';
    try {
      if (isApi()) {
        if (!this.canEdit) return; // SA2-03: never a save before the stored profile was read
        // SA2-03: only the fields that differ from the stored ones (the route stores every field it receives)
        const before = draftOf(this.saved);
        const changed = Object.fromEntries((Object.keys(this.draft) as (keyof Draft)[]).filter((k) => this.draft[k] !== before[k]).map((k) => [k, this.draft[k]]));
        this.adopt(await putInstaller(changed));
      } else {
        this.saved = { ...this.saved, ...this.draft };
        setBrandView({ installer: this.saved.enabled ? { ...this.saved, logo_file: this.saved.files } : { enabled: false } });
      }
      this.flash(t('whiteLabel.saved'));
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = null;
    }
  }

  private async onFile(variant: LogoVariant, file: File | undefined) {
    if (!file || !this.canEdit || !isApi()) return;
    this.busy = variant;
    this.error = '';
    this.warnings = [];
    try {
      const r = await uploadInstallerLogo(variant, file);
      this.warnings = r.warnings.map((w) => w.message);
      this.adopt(r.view);
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = null;
    }
  }

  private async onRemove(variant: LogoVariant) {
    if (!this.canEdit || !isApi()) return;
    this.busy = variant;
    this.error = '';
    try {
      this.adopt(await deleteInstallerLogo(variant));
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = null;
    }
  }

  private async onExport() {
    this.busy = 'pack';
    this.error = '';
    try {
      await downloadInstallerPack();
      this.flash(t('whiteLabel.exported'));
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = null;
    }
  }

  private async onImport(file: File | undefined) {
    if (!file || !this.canEdit || !isApi()) return;
    this.busy = 'pack';
    this.error = '';
    try {
      this.adopt(await importInstallerPack(file));
      this.flash(t('whiteLabel.imported'));
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = null;
    }
  }

  private pick(sel: string) {
    this.renderRoot.querySelector<HTMLInputElement>(sel)?.click();
  }

  private renderProfile() {
    const d = this.draft;
    return html`<div class="sw-main"><span class="t"><b>${t('whiteLabel.switchLabel')}</b><span class="muted">${t('whiteLabel.switchHint')}</span></span>
        <span class="chip ${d.enabled ? 'ok' : ''}" data-wl-state>${t(d.enabled ? 'whiteLabel.on' : 'whiteLabel.off')}</span>
        <sw-toggle .checked=${live(d.enabled)} label=${t('whiteLabel.switchLabel')} labelHidden data-wl-enabled ?disabled=${!this.canEdit} @change=${switchPress(d.enabled, () => this.set('enabled', !d.enabled))}></sw-toggle></div>
      <div class="g2">
        <label class="fld"><span class="lbl">${t('whiteLabel.nameLabel')}<span class="muted">${t('whiteLabel.nameHint')}</span></span>
          <input class="inp" maxlength="60" data-wl-name .value=${d.name} ?disabled=${!this.canEdit} @input=${(e: Event) => this.set('name', (e.target as HTMLInputElement).value)} /></label>
        <label class="fld"><span class="lbl">${t('whiteLabel.contactLabel')}<span class="muted">${t('whiteLabel.contactHint')}</span></span>
          <input class="inp" maxlength="120" data-wl-contact .value=${d.contact} ?disabled=${!this.canEdit} @input=${(e: Event) => this.set('contact', (e.target as HTMLInputElement).value)} /></label>
      </div>
      <div class="fld"><span class="lbl">${t('whiteLabel.accentLabel')}<span class="muted">${t('whiteLabel.accentHint')}</span></span>
        <div class="swrow" role="group" aria-label=${t('whiteLabel.accentLabel')} data-wl-accent>
          <button type="button" class="sw" aria-pressed=${d.accent === 'default' ? 'true' : 'false'} data-accent="default" ?disabled=${!this.canEdit} @click=${() => this.set('accent', 'default')}><span class="dot" style="background:var(--sw-surface-3)"></span>${t('whiteLabel.accentDefault')}</button>
          ${PRESET_IDS.map((id) => html`<button type="button" class="sw" aria-pressed=${d.accent === id ? 'true' : 'false'} data-accent=${id} ?disabled=${!this.canEdit} @click=${() => this.set('accent', id)}><span class="dot" style=${`background:${BRAND_PRESETS[id]}`}></span>${t(`brandColors.preset_${id}` as I18nKey)}</button>`)}
        </div></div>`;
  }

  private renderFileBox(variant: LogoVariant) {
    const meta = this.files[variant];
    const dark = variant === 'dark';
    const busy = this.busy === variant;
    const stored = this.saved.files[variant];
    const api = isApi();
    return html`<div class="lbox" data-wl-box=${variant}>
      <div class="lt"><b>${t(dark ? 'brandLogos.darkTitle' : 'brandLogos.lightTitle')}</b>${dark ? html`<span class="chip">${t('brandLogos.optional')}</span>` : nothing}<span class="sp"></span>
        ${this.canEdit && api && meta
          ? html`<span class="acts"><sw-button size="sm" icon="refresh" ?disabled=${busy} data-wl-replace=${variant} @click=${() => this.pick(`input[data-wl-file="${variant}"]`)}>${t('brandLogos.replace')}</sw-button>
              <sw-button size="sm" variant="danger" icon="trash" ?disabled=${busy} data-wl-remove=${variant} @click=${() => void this.onRemove(variant)}>${t('brandLogos.remove')}</sw-button></span>`
          : nothing}</div>
      <span class="muted">${t('brandLogos.rules')}</span>
      ${meta && stored
        ? html`<div class=${`tile ${dark ? 'dark' : 'light'}`} data-wl-preview=${variant}>
              <sw-brand kind="installer" .h=${48} .maxw=${220} scheme=${dark ? 'dark' : 'light'} .previewMode=${'file'} .previewState=${{ wl: { ...this.saved, enabled: true, files: dark ? { light: null, dark: stored } : { light: stored, dark: null } } }} .previewSize=${'m'}></sw-brand>
            </div>
            <div class="meta"><span class="ltr">${meta.mime === 'image/svg+xml' ? 'SVG' : 'PNG'} · ${Math.max(1, Math.round(meta.bytes / 1024))} KB · ${meta.width}×${meta.height}</span></div>`
        : html`<div class="drop" data-wl-drop=${variant}>
            ${busy ? html`<span>${t('brandLogos.uploading')}</span>`
              : api ? html`<sw-icon name="upload" size=${22}></sw-icon><span>${t(dark ? 'brandLogos.dropDark' : 'brandLogos.dropHere')}</span>
                  ${this.canEdit ? html`<sw-button size="sm" data-wl-choose=${variant} @click=${() => this.pick(`input[data-wl-file="${variant}"]`)}>${t('brandLogos.choose')}</sw-button>` : nothing}`
              : html`<span data-wl-needserver>${t('whiteLabel.needServer')}</span>`}
          </div>`}
      <input type="file" accept=${ACCEPT} data-wl-file=${variant} @change=${(e: Event) => { const el = e.target as HTMLInputElement; void this.onFile(variant, el.files?.[0]); el.value = ''; }} />
    </div>`;
  }

  private renderLogos() {
    return html`<div class="g2">${this.renderFileBox('light')}${this.renderFileBox('dark')}</div>
      ${this.warnings.map((w) => html`<span class="warn" role="status" data-wl-warning><sw-icon name="warning" size=${14}></sw-icon>${w}</span>`)}`;
  }

  private renderPack() {
    const api = isApi();
    return html`<div class="lbox"><b>${t('whiteLabel.packTitle')}</b><span class="muted">${t('whiteLabel.packHint')}</span>
        <div class="acts">
          <sw-button size="sm" icon="download" data-wl-export ?disabled=${!api || !this.canEdit || this.busy === 'pack'} @click=${() => void this.onExport()}>${t('whiteLabel.export')}</sw-button>
          <sw-button size="sm" icon="upload" data-wl-import ?disabled=${!api || !this.canEdit || this.busy === 'pack'} @click=${() => this.pick('input[data-wl-pack]')}>${t('whiteLabel.import')}</sw-button>
        </div>
        <span class="muted">${t('whiteLabel.importNote')}</span>
        ${api ? nothing : html`<span class="muted" data-wl-needserver>${t('whiteLabel.needServer')}</span>`}
        <input type="file" accept=${PACK_ACCEPT} data-wl-pack @change=${(e: Event) => { const el = e.target as HTMLInputElement; void this.onImport(el.files?.[0]); el.value = ''; }} />
      </div>`;
  }

  /** LOGO-INSTALLER-2590: where the installer logo sits and on which screens; each choice says in one line what it does. */
  private renderPlace() {
    const d = this.draft;
    return html`<div class="fld"><span class="lbl">${t('whiteLabel.placementLabel')}</span>
        <sw-segmented label=${t('whiteLabel.placementLabel')} data-wl-placement value=${d.placement} ?disabled=${!this.canEdit}
          .options=${INSTALLER_PLACEMENTS.map((v) => ({ value: v, label: t(`whiteLabel.placement_${v}` as I18nKey), attrs: { 'data-placement': v } }))}
          @change=${(e: CustomEvent<SegmentedChange>) => this.set('placement', e.detail.value as InstallerPlacement)}></sw-segmented>
        <span class="now" data-wl-placement-hint>${t(`whiteLabel.placementHint_${d.placement}` as I18nKey)}</span></div>
      <div class="fld"><span class="lbl">${t('whiteLabel.screensLabel')}</span>
        <sw-segmented label=${t('whiteLabel.screensLabel')} data-wl-screens value=${d.screens} ?disabled=${!this.canEdit}
          .options=${INSTALLER_SCREENS.map((v) => ({ value: v, label: t(`whiteLabel.screens_${v}` as I18nKey), attrs: { 'data-screens': v } }))}
          @change=${(e: CustomEvent<SegmentedChange>) => this.set('screens', e.detail.value as InstallerScreens)}></sw-segmented>
        <span class="now" data-wl-screens-hint>${t(`whiteLabel.screensHint_${d.screens}` as I18nKey)}</span></div>
      ${this.renderHeaderDemo()}`;
  }

  /** The top row of the home screen and of an inner screen, from the draft: the developer logo on its side (the logo card's choice), the
   * installer logo where the draft puts it (a dashed stand-in with the name while no installer file is stored), the SmplWise logo at the end. */
  private renderHeaderDemo() {
    const w: InstallerState = { ...this.saved, ...this.draft, enabled: true };
    const start = brandLogo().logoSide === 'start';
    const hasFile = !!(w.files.light || w.files.dark);
    const inst = hasFile
      ? html`<sw-brand kind="installer" .h=${18} .maxw=${64} scheme="light" decorative .previewMode=${'file'} .previewState=${{ wl: w }} .previewSize=${'m'}></sw-brand>`
      : html`<span class="iph" data-wl-demo-installer>${w.name || t('whiteLabel.alt')}</span>`;
    const bar = (where: 'home' | 'inner') => {
      const slot = installerSlot(w, where === 'home');
      const company = html`<sw-brand kind="company" .h=${18} .maxw=${56} scheme="light" decorative .previewSize=${'m'}></sw-brand>${slot === 'company' ? inst : nothing}`;
      return html`<div class="hrow"><div class="hbar" data-wl-bar=${where} data-slot=${slot ?? 'none'}>
          ${start ? html`${company}<i class="ttl"></i><span class="sp"></span>` : html`<i class="ttl"></i><span class="sp"></span>${company}`}
          <span class="pill"></span>${slot === 'product' ? inst : nothing}<sw-brand kind="product" .h=${16} scheme="light" decorative .previewSize=${'m'}></sw-brand></div>
        <span class="cap">${t(where === 'home' ? 'whiteLabel.previewHome' : slot ? 'whiteLabel.previewInner' : 'whiteLabel.previewInnerNone')}</span></div>`;
    };
    return html`<div class="hdemo" data-wl-header-demo>${bar('home')}${bar('inner')}<span class="muted">${t('whiteLabel.previewSigninNote')}</span></div>`;
  }

  private renderMini(scheme: 'light' | 'dark') {
    const w = { ...this.saved, ...this.draft, enabled: true };
    const hex = w.accent === 'default' ? 'var(--sw-accent)' : BRAND_PRESETS[w.accent];
    return html`<div><div class=${`mini ${scheme === 'light' ? 'l' : 'd'}`} data-wl-mini=${scheme}>
        <sw-brand kind="installer" .h=${28} .maxw=${160} scheme=${scheme} decorative .previewMode=${'file'} .previewState=${{ wl: w }} .previewSize=${'m'}></sw-brand>
        ${w.name ? html`<b>${w.name}</b>` : nothing}${w.contact ? html`<span class="c">${w.contact}</span>` : nothing}
        <span class="bar" style=${`background:${hex}`}></span></div>
      <span class="cap">${t(scheme === 'light' ? 'brandLogos.previewLightCap' : 'brandLogos.previewDarkCap')}</span></div>`;
  }

  render() {
    const tabs: [Tab, I18nKey][] = [['profile', 'whiteLabel.tabProfile'], ['logos', 'whiteLabel.tabLogos'], ['place', 'whiteLabel.tabPlace'], ['pack', 'whiteLabel.tabPack'], ['preview', 'whiteLabel.tabPreview']];
    const placeTab = this.tab === 'place';
    return html`<sw-card data-wl-card>
      <div class="bcard">
        <div class="top"><div><div style="font-size:var(--sw-fs-lg);font-weight:var(--sw-fw-semibold);color:var(--sw-heading)">${t('whiteLabel.heading')}</div>
          <div class="muted">${t('whiteLabel.subheading')}</div></div>
          <span style="flex:1"></span>${this.allowed ? nothing : html`<span class="msg" data-wl-readonly><sw-icon name="lock" size=${13}></sw-icon>${t('whiteLabel.readOnly')}</span>`}</div>
        ${this.loadError
          ? html`<div class="top" data-wl-load-error><span class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${t('whiteLabel.loadFailed')} · ${this.loadError}</span>
              <sw-button size="sm" icon="refresh" data-wl-retry ?disabled=${this.loading} @click=${() => void this.load()}>${t('whiteLabel.retry')}</sw-button></div>`
          : nothing}
        <div class="tabs" role="tablist" aria-label=${t('whiteLabel.tabs')}>
          ${tabs.map(([id, key]) => html`<button type="button" role="tab" class=${id === 'preview' ? 'ptab' : ''} aria-selected=${this.tab === id ? 'true' : 'false'} data-wl-tab=${id} @click=${() => (this.tab = id)}>${t(key)}</button>`)}
        </div>
        <div class="grid">
          <div style="min-inline-size:0">
            <section class=${`pnl ${this.tab === 'profile' ? 'on' : ''}`} data-wl-panel="profile">${this.renderProfile()}</section>
            <section class=${`pnl ${this.tab === 'logos' ? 'on' : ''}`} data-wl-panel="logos">${this.renderLogos()}</section>
            <section class=${`pnl ${placeTab ? 'on' : ''}`} data-wl-panel="place">${this.renderPlace()}</section>
            <section class=${`pnl ${this.tab === 'pack' ? 'on' : ''}`} data-wl-panel="pack">${this.renderPack()}</section>
          </div>
          <aside class=${`side ${this.tab === 'preview' ? 'on' : ''}`} data-wl-panel="preview" aria-label=${t('whiteLabel.previewTitle')}>
            ${placeTab
              ? html`<b>${t('whiteLabel.previewTitle')} · ${t('whiteLabel.previewPlace')}</b>${this.renderHeaderDemo()}`
              : html`<b>${t('whiteLabel.previewTitle')} · ${t('whiteLabel.previewLogin')}</b>${this.renderMini('light')}${this.renderMini('dark')}`}
            ${this.draft.enabled ? nothing : html`<span class="muted" data-wl-previewoff>${t('whiteLabel.previewOff')}</span>`}
          </aside>
        </div>
        <div class="foot">
          ${this.allowed ? html`<sw-button variant="primary" size="sm" icon="check" data-wl-save ?disabled=${!this.canEdit || !this.dirty || this.busy === 'save'} @click=${() => void this.save()}>${t('whiteLabel.save')}</sw-button>` : nothing}
          ${this.message ? html`<span class="msg ok" role="status" data-wl-message><sw-icon name="check" size=${13}></sw-icon>${this.message}</span>` : nothing}
          ${this.error ? html`<span class="msg err" role="alert" data-wl-error><sw-icon name="warning" size=${13}></sw-icon>${this.error}</span>` : nothing}
          <span class="grow"></span><span class="muted">${t('whiteLabel.stays')}</span>
        </div>
      </div>
    </sw-card>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'system-brand-installer': SystemBrandInstaller;
  }
}

