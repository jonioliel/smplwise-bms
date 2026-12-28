import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';
import { ApiError, describeError, get } from '../api/client';
import { isApi } from '../api/session';
import {
  DEFAULT_REMOTE, media,
  type DeviceRemoteBody, type Glyph, type MediaDeviceDetail, type RemoteConfig, type RemoteSection, type SourceItem,
} from '../api/media-screens';
import { ICON, SECTION_SHORT, glyphPath, tint } from '../components/media-remote-keys';
import { conflictBox } from '../components/edit-conflict-box';
import { remoteEdit, remoteWords, type RemoteEdit, type RemoteForm } from './remote-edit';
import { moveSection, setMore, toggleSection } from '../components/media-remote-logic';
import { remoteStyles } from '../components/media-remote-css';
import { integrationName, integrationTitle } from './media-integration-names';
import { tr } from '../i18n/msg/media';
import { switchPress, toggled } from '../components/sw-toggle';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import { live } from 'lit/directives/live.js';

/**
 * "עריכת השלט" (CR-015 §7.3): the remote's editor, drawn inside the open remote (media-remote.ts) instead of the pad. Reached from
 * the user menu (`registerScreenEdit` id `multimedia-remote`, media.layout - registered by the remote itself).
 *
 * Scope: "למסך הזה" (this screen's own remote, its sources and apps curation) or "ברירת מחדל לכל המסכים" (the installation
 * default: the sections only). Sections: on / off, order (drag or the arrow buttons), and whether a section sits behind
 * "עוד מקשים". Sources and apps: order, hide, rename (the TV's own string is what is sent - only the label changes) and the
 * neutral glyph. "חיבורים" (which integration answers what) is read-only and only for holders of system.configure.
 *
 * Saves with `media().saveDeviceRemote` / `saveRemoteDefault`; events: `editor-done` { detail?: MediaDeviceDetail } after a
 * save or a cancel (the remote then shows the pad again). Nothing is sent to a screen from here.
 */

/** One source / app row of the editor: `orig` is the item's own name (what an empty or unchanged name falls back to). */
const itemOf = (s: SourceItem): Item => ({ id: s.id, orig: s.default_label ?? s.label, label: s.label, hidden: s.hidden === true, kind: s.kind, glyph: s.glyph, hue: s.hue });

type Item = { id: string; orig: string; label: string; hidden: boolean; kind: SourceItem['kind']; glyph: Glyph; hue: number | null };

const GLYPH_NAMES: Partial<Record<Glyph, string>> = {
  antenna: tr('טלוויזיה'), hdmi: tr('כניסה'), gamepad: tr('משחקים'), speaker: tr('שמע'), image: tr('תמונות'), film: tr('סרטים'), playRect: tr('וידאו'), sparkle: tr('כוכב'), music: tr('מוזיקה'),
  ball: tr('ספורט'), news: tr('חדשות'), smile: tr('ילדים'), globe: tr('רשת'), app: tr('כללי'),
};

const CONTROL_LABEL: Record<string, string> = { power: tr('הפעלה'), volume: tr('עוצמה'), mute: tr('השתקה'), sources: tr('מקורות'), apps: tr('אפליקציות'), keys: tr('מקשים'), now_playing: tr('מה מתנגן') };
const ROLE_LABEL: Record<string, string> = { vendor: tr('חיבור ראשי'), remote: tr('שלט'), cast: tr('הקרנה'), dlna: tr('רשת ביתית'), smartthings: tr('ענן'), ma_export: tr('נגן מוזיקה'), ma_import: tr('נגן מוזיקה'), ma_native: tr('נגן מוזיקה'), ma_universal: tr('נגן מוזיקה'), other: tr('אחר') };

interface Conn {
  platform: string;
  role: string;
  hidden: boolean;
  primary_for: string[];
}

const ic = (name: string, svgInner?: string): TemplateResult => html`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${unsafeSVG(svgInner ?? ICON[name] ?? '')}</svg>`;

@customElement('media-remote-editor')
export class MediaRemoteEditor extends LitElement {
  @property({ attribute: false }) device!: MediaDeviceDetail;
  /** The caller holds system.configure: the read-only "חיבורים" list. */
  @property({ type: Boolean }) canConfigure = false;
  @state() private scope: 'device' | 'default' = 'device';
  @state() private cfg: RemoteConfig = DEFAULT_REMOTE;
  @state() private sources: Item[] = [];
  @state() private apps: Item[] = [];
  @state() private busy = false;
  @state() private error = '';
  @state() private conns: Conn[] | null = null;
  private dragFrom: { list: 'sections' | 'sources' | 'apps'; index: number } | null = null;
  private defaultCfg: RemoteConfig | null = null;
  /** The source / app lists were changed by the user: a late curation read must not overwrite them. */
  private listsTouched = false;
  /** LOST-EDITS-REST-C-2830: what was read last, and what somebody else saved while the editor was open. */
  private base: RemoteForm<Item> | null = null;
  private revision: string | undefined;
  @state() private edit: RemoteEdit<Item> | null = null;

  static styles = [
    remoteStyles,
    css`
      :host {
        display: block;
      }
      svg.ic {
        inline-size: 1em;
        block-size: 1em;
        fill: none;
        stroke: currentColor;
        stroke-width: 1.8;
        stroke-linecap: round;
        stroke-linejoin: round;
        flex: none;
        vertical-align: middle;
      }
      .ed {
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      /* MEDIA-POLISH-2331: the bar with "ביטול" / "שמירה" sticks to the top of the remote while a long list of sources and apps
         scrolls under it (save was out of sight after the first screen of rows); it is opaque, so the rows never show through */
      .bar {
        position: sticky;
        inset-block-start: 0;
        z-index: 2;
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
        padding: 10px 10px 10px 14px;
        border-radius: var(--sw-r-2xl);
        background: var(--mr-sheen), var(--mr-surface-solid);
        border: 1px solid color-mix(in srgb, var(--mr-accent) 45%, transparent);
        box-shadow: 0 0 0 4px var(--mr-accent-soft);
      }
      .bar .t {
        flex: 1;
        display: flex;
        align-items: center;
        gap: 8px;
        font-weight: var(--sw-fw-bold);
        font-size: var(--sw-fs-lg);
      }
      .bar .t .ic {
        color: var(--mr-accent-text);
        font-size: var(--sw-fs-xl);
      }
      .grp {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .grp h4 {
        margin: 6px 4px 0;
        font-size: var(--sw-fs-sm);
        color: var(--mr-text-2);
        font-weight: var(--sw-fw-semibold);
      }
      .row {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 8px 10px;
        min-block-size: 52px;
        border-radius: var(--sw-r-lg);
        background: var(--mr-surface-2);
        border: 1px solid var(--mr-border);
        font-size: var(--sw-fs-md);
      }
      .row.off .nm,
      .row.off .gi {
        opacity: 0.5;
      }
      .row.drag {
        opacity: 0.5;
      }
      .grip {
        color: var(--mr-text-2);
        cursor: grab;
        font-size: var(--sw-fs-lg);
        display: grid;
        place-items: center;
        inline-size: 24px;
        flex: none;
      }
      .nm {
        flex: 1;
        min-inline-size: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .ib {
        flex: none;
        inline-size: 36px;
        block-size: 36px;
        border-radius: 50%;
        border: 0;
        background: var(--mr-surface-3);
        color: var(--mr-text);
        display: grid;
        place-items: center;
      }
      .ib .ic {
        font-size: var(--sw-fs-lg);
      }
      .ib[disabled] {
        opacity: 0.35;
      }
      .fold {
        flex: none;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: var(--sw-fs-sm);
        color: var(--mr-text-2);
        min-block-size: 36px;
      }
      .fold input {
        inline-size: 18px;
        block-size: 18px;
        accent-color: var(--mr-accent);
      }
      .row .gi {
        inline-size: 34px;
        block-size: 34px;
        border-radius: var(--sw-r-md);
      }
      .row .gi .ic {
        font-size: var(--sw-fs-lg);
      }
      .row input[type='text'],
      .row select {
        flex: 1;
        min-inline-size: 0;
        block-size: 38px;
        border-radius: var(--sw-r-md);
        border: 1px solid var(--mr-border);
        background: var(--mr-surface);
        color: var(--mr-text);
        padding: 0 10px;
        font: inherit;
        font-size: var(--sw-fs-base);
      }
      .row select {
        flex: none;
        inline-size: 92px;
      }
      .conn {
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 6px 14px;
        font-size: var(--sw-fs-base);
        padding: 12px 14px;
        border-radius: var(--sw-r-lg);
        background: var(--mr-surface-3);
      }
      .conn span:nth-child(odd) {
        color: var(--mr-text-2);
      }
      .conn bdi {
        direction: ltr;
        unicode-bidi: isolate;
        font-family: var(--sw-font-mono);
        font-size: var(--sw-fs-sm);
      }
      /* keyboard: the order buttons, the switches, the fold box and the fields show where the focus is */
      .ib:focus-visible,
      .fold input:focus-visible,
      .row input[type='text']:focus-visible,
      .row select:focus-visible {
        outline: 2px solid var(--mr-focus);
        outline-offset: 2px;
      }
      .ib {
        cursor: pointer;
        transition: transform var(--sw-t-press) var(--sw-ease-out), background var(--mr-motion);
      }
      .ib:active:not([disabled]) {
        transform: scale(var(--sw-press-scale, 0.97));
      }
      .ib[disabled] {
        cursor: default;
      }
      /* touch: 44 px targets; on a narrow remote a source / app row puts its name field on a line of its own */
      @media (pointer: coarse) {
        .ib {
          inline-size: 44px;
          block-size: 44px;
        }
        .fold {
          min-block-size: 44px;
        }
        .row input[type='text'],
        .row select {
          block-size: 44px;
        }
      }
      @media (max-width: 480px) {
        .row[data-ed-item] {
          flex-wrap: wrap;
        }
        .row[data-ed-item] input[type='text'] {
          order: 10;
          flex: 1 1 100%;
        }
      }
      .err {
        color: var(--mr-danger);
        font-size: var(--sw-fs-base);
        font-weight: var(--sw-fw-semibold);
        padding: 0 4px;
      }
    `,
  ];

  protected willUpdate(changed: Map<string, unknown>) {
    if (changed.has('device') && this.device) {
      this.fromDevice();
      void this.loadCuration(this.device.key);
    }
    this.edit?.set(this.form()); // a part that waits for a choice and was set by hand is chosen
  }

  private form(): RemoteForm<Item> {
    return { sections: this.cfg.sections, more: this.cfg.more, sources: this.sources, apps: this.apps };
  }
  private show(f: RemoteForm<Item>): void {
    this.cfg = { ...this.cfg, sections: f.sections, more: f.more };
    this.sources = f.sources;
    this.apps = f.apps;
  }
  /** Somebody else saved while this was open: his layout comes in, what was done here stays, and what both changed is asked about. */
  private async meanwhile(): Promise<void> {
    const base = this.base ?? this.form();
    if (this.scope === 'default') {
      this.defaultCfg = await media().remoteDefault();
      this.base = { ...base, sections: this.defaultCfg.sections, more: this.defaultCfg.more };
    } else {
      const d = await media().get(this.device.key, { curation: true });
      this.base = { sections: d.remote.sections, more: d.remote.more, sources: d.sources.map(itemOf), apps: d.apps.map(itemOf) };
      this.revision = d.edit_revision;
    }
    const edit = remoteEdit(base, this.form(), this.base);
    this.show(edit.draft);
    this.edit = edit;
  }

  connectedCallback() {
    super.connectedCallback();
    if (this.canConfigure) void this.loadConns();
  }

  protected updated(changed: Map<string, unknown>) {
    if (changed.has('canConfigure') && this.canConfigure && !this.conns) void this.loadConns();
  }

  private fromDevice() {
    const d = this.device;
    this.cfg = { sections: d.remote.sections.map((s) => ({ ...s })), more: [...d.remote.more], scope: d.remote.scope };
    this.scope = 'device';
    this.listsTouched = false;
    this.sources = d.sources.map(itemOf);
    this.apps = d.apps.map(itemOf);
    this.revision = undefined;
    this.edit = null;
    this.base = this.form();
  }

  /** The editor's own read of the lists: the items the administrator hid (so a save never un-hides them) and each item's default
   * name (so a save never drops a custom one). Anyone without media.layout gets the ordinary lists back and nothing changes. */
  private async loadCuration(key: string) {
    try {
      const full = await media().get(key, { curation: true });
      if (key !== this.device?.key || this.listsTouched || this.scope !== 'device') return;
      this.sources = full.sources.map(itemOf);
      this.apps = full.apps.map(itemOf);
      this.revision = full.edit_revision;
      this.base = { sections: full.remote.sections, more: full.remote.more, sources: this.sources, apps: this.apps };
    } catch {
      /* the lists of the ordinary read stay */
    }
  }

  /** What the admin route says answers what (system.configure only). Demo mode has no admin route: a sample per profile. */
  private async loadConns() {
    if (!isApi()) {
      const p = this.device?.profile ?? 'generic';
      this.conns = p === 'generic'
        ? [{ platform: 'media_player', role: 'vendor', hidden: false, primary_for: ['power', 'volume', 'mute', 'sources', 'now_playing'] }]
        : [{ platform: p === 'android_tv' ? 'androidtv_remote' : p === 'lg_webos' ? 'webostv' : 'samsungtv_smart', role: 'vendor', hidden: false, primary_for: ['power', 'keys', 'sources', 'apps'] }, { platform: 'cast', role: 'cast', hidden: true, primary_for: ['now_playing'] }];
      return;
    }
    try {
      const r = await get<{ devices: { key: string; endpoints: Conn[] }[] }>('multimedia/admin/devices');
      this.conns = r.devices.find((x) => x.key === this.device.key)?.endpoints ?? [];
    } catch {
      this.conns = [];
    }
  }

  private async setScope(scope: 'device' | 'default') {
    if (scope === this.scope) return;
    this.scope = scope;
    if (scope === 'default') {
      try {
        this.defaultCfg ??= await media().remoteDefault();
      } catch {
        this.defaultCfg = { ...DEFAULT_REMOTE, scope: 'default' };
      }
      this.cfg = { sections: this.defaultCfg.sections.map((s) => ({ ...s })), more: [...this.defaultCfg.more], scope: 'default' };
      this.edit = null;
      this.base = this.form();
    } else {
      this.fromDevice();
      void this.loadCuration(this.device.key);
    }
  }

  private available(id: RemoteSection): boolean {
    if (this.scope === 'default') return true;
    const c = this.device.caps;
    const has = (...keys: string[]) => keys.some((k) => (c.keys as string[]).includes(k));
    switch (id) {
      case 'recent': return c.sources || c.apps;
      case 'vol': return c.volume_set || c.volume_step || c.mute;
      case 'pbk': return c.transport.play || c.transport.pause;
      case 'text': return c.text;
      case 'touch': return c.touchpad;
      case 'nav': return has('back', 'home', 'menu');
      case 'dpad': return has('up', 'down', 'left', 'right', 'ok');
      case 'ch': return has('chup', 'chdown');
      case 'nums': return has('n0', 'n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7', 'n8', 'n9');
      case 'colors': return has('red', 'green', 'yellow', 'blue');
      case 'xtra': return has('exit', 'info', 'guide', 'source', 'tools', 'settings', 'chlist', 'prech');
    }
  }

  // --- reorder helpers

  private move<T>(list: T[], from: number, to: number): T[] {
    const out = [...list];
    const [x] = out.splice(from, 1);
    out.splice(Math.max(0, Math.min(out.length, to)), 0, x);
    return out;
  }

  private moveIn(list: 'sections' | 'sources' | 'apps', from: number, to: number) {
    if (from === to || to < 0) return;
    if (list === 'sections') this.cfg = moveSection(this.cfg, this.cfg.sections[from].id, to);
    else {
      this.listsTouched = true;
      if (list === 'sources') this.sources = this.move(this.sources, from, to);
      else this.apps = this.move(this.apps, from, to);
    }
  }

  private drag(list: 'sections' | 'sources' | 'apps', index: number) {
    return {
      start: (e: DragEvent) => {
        this.dragFrom = { list, index };
        e.dataTransfer?.setData('text/plain', `${list}:${index}`);
        if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
      },
      over: (e: DragEvent) => this.dragFrom?.list === list && e.preventDefault(),
      drop: (e: DragEvent) => {
        e.preventDefault();
        const f = this.dragFrom;
        this.dragFrom = null;
        if (f && f.list === list) this.moveIn(list, f.index, index);
      },
    };
  }

  // --- save

  private body(): DeviceRemoteBody {
    const toItems = (l: Item[]) => l.map((i) => ({ id: i.id, label: i.label.trim() && i.label.trim() !== i.orig ? i.label.trim().slice(0, 40) : null, hidden: i.hidden, kind: i.kind, glyph: i.glyph }));
    return {
      ...(this.revision ? { revision: this.revision } : {}),
      remote: { sections: this.cfg.sections, more: this.cfg.more },
      sources: toItems(this.sources),
      apps: toItems(this.apps).map(({ kind: _k, ...rest }) => rest),
    };
  }

  private async save() {
    this.busy = true;
    this.error = '';
    try {
      if (this.scope === 'default') {
        await media().saveRemoteDefault({ ...this.cfg, scope: 'default' }, this.base ?? this.form());
        this.dispatchEvent(new CustomEvent('editor-done', { detail: {}, bubbles: true, composed: true }));
      } else {
        const detail = await media().saveDeviceRemote(this.device.key, this.body());
        this.dispatchEvent(new CustomEvent('editor-done', { detail: { detail }, bubbles: true, composed: true }));
      }
    } catch (err) {
      if (err instanceof ApiError && err.code === 'changed_meanwhile') await this.meanwhile().catch((e) => (this.error = describeError(e)));
      else this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private async resetDevice() {
    this.busy = true;
    this.error = '';
    try {
      const detail = await media().saveDeviceRemote(this.device.key, { remote: null });
      this.dispatchEvent(new CustomEvent('editor-done', { detail: { detail }, bubbles: true, composed: true }));
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private cancel() {
    this.dispatchEvent(new CustomEvent('editor-done', { detail: {}, bubbles: true, composed: true }));
  }

  // --- render

  private sectionRows() {
    const rows = this.cfg.sections.map((s, index) => ({ s, index })).filter(({ s }) => this.available(s.id));
    return rows.map(({ s, index }, i) => {
      const d = this.drag('sections', index);
      const behind = this.cfg.more.includes(s.id);
      return html`<div class="row ${s.on ? '' : 'off'}" data-ed-section=${s.id} draggable="true" @dragstart=${d.start} @dragover=${d.over} @drop=${d.drop}>
        <span class="grip" aria-hidden="true">${ic('grip')}</span><span class="nm">${SECTION_SHORT[s.id]}</span>
        <label class="fold"><sw-toggle size="sm" labelHidden in-label data-ed-fold .checked=${behind} ?disabled=${!s.on} label=${tr('מאחורי "עוד מקשים": {name}', { name: SECTION_SHORT[s.id] })} @change=${(e: Event) => (this.cfg = setMore(this.cfg, s.id, toggled(e)))}></sw-toggle>${tr('מקופל')}</label>
        <button type="button" class="ib" aria-label=${tr('הקדם: {name}', { name: SECTION_SHORT[s.id] })} ?disabled=${i === 0} @click=${() => this.moveIn('sections', index, rows[i - 1].index)}>${ic('up')}</button>
        <button type="button" class="ib" aria-label=${tr('אחר: {name}', { name: SECTION_SHORT[s.id] })} ?disabled=${i === rows.length - 1} @click=${() => this.moveIn('sections', index, rows[i + 1].index)}>${ic('down')}</button>
        <sw-toggle .checked=${live(s.on)} label=${tr('הצג: {name}', { name: SECTION_SHORT[s.id] })} labelHidden @change=${switchPress(s.on, () => (this.cfg = toggleSection(this.cfg, s.id, !s.on)))}></sw-toggle>
      </div>`;
    });
  }

  private itemRows(list: 'sources' | 'apps') {
    const items = list === 'sources' ? this.sources : this.apps;
    const set = (next: Item[]) => {
      this.listsTouched = true;
      return list === 'sources' ? (this.sources = next) : (this.apps = next);
    };
    const patch = (i: number, p: Partial<Item>) => set(items.map((x, k) => (k === i ? { ...x, ...p } : x)));
    return repeat(items, (x) => x.id, (x, i) => {
      const d = this.drag(list, i);
      const t = tint(x.hue);
      return html`<div class="row ${x.hidden ? 'off' : ''}" data-ed-item=${x.id} draggable="true" @dragstart=${d.start} @dragover=${d.over} @drop=${d.drop}>
        <span class="grip" aria-hidden="true">${ic('grip')}</span>
        <span class=${x.kind === 'app' ? 'gi' : 'gi src'} style=${x.kind === 'app' ? `--a1:${t.a1};--a2:${t.a2}` : ''}>${ic('', glyphPath(x.glyph))}</span>
        <input type="text" .value=${x.label} maxlength="40" placeholder=${x.orig} aria-label=${tr('שם: {orig}', { orig: x.orig })} @input=${(e: Event) => patch(i, { label: (e.target as HTMLInputElement).value })} />
        <select aria-label=${tr('סמל: {orig}', { orig: x.orig })} @change=${(e: Event) => patch(i, { glyph: (e.target as HTMLSelectElement).value as Glyph })}>${(Object.keys(GLYPH_NAMES) as Glyph[]).map((g) => html`<option value=${g} .selected=${x.glyph === g}>${GLYPH_NAMES[g]}</option>`)}</select>
        <button type="button" class="ib" aria-label=${tr('הקדם: {orig}', { orig: x.orig })} ?disabled=${i === 0} @click=${() => this.moveIn(list, i, i - 1)}>${ic('up')}</button>
        <button type="button" class="ib" aria-label=${tr('אחר: {orig}', { orig: x.orig })} ?disabled=${i === items.length - 1} @click=${() => this.moveIn(list, i, i + 1)}>${ic('down')}</button>
        <sw-toggle .checked=${live(!x.hidden)} label=${tr('הצג: {orig}', { orig: x.orig })} labelHidden @change=${switchPress(!x.hidden, () => patch(i, { hidden: !x.hidden }))}></sw-toggle>
      </div>`;
    });
  }

  render() {
    if (!this.device) return nothing;
    const dev = this.scope === 'device';
    return html`<div class="ed" data-mr-editor>
      <div class="bar"><span class="t">${ic('edit')}${tr('עריכת השלט')}</span>
        <button type="button" class="btn quiet" data-ed-cancel ?disabled=${this.busy} @click=${() => this.cancel()}>${tr('ביטול')}</button>
        <button type="button" class="btn primary" data-ed-save ?disabled=${this.busy || !!this.edit?.both.length} @click=${() => void this.save()}>${ic('check')}${tr('שמירה')}</button></div>
      ${this.error ? html`<div class="err" role="alert">${this.error}</div>` : nothing}
      ${this.edit ? conflictBox(this.edit, { ...remoteWords, disabled: this.busy, refused: true, chosen: () => this.show(this.edit!.draft) }) : nothing}
      <sw-segmented radio block size="sm" label=${tr('היקף השינוי')} value=${dev ? 'device' : 'default'}
        @change=${(e: CustomEvent<SegmentedChange>) => void this.setScope(e.detail.value === 'default' ? 'default' : 'device')}
        .options=${[
          { value: 'device', label: tr('למסך הזה'), attrs: { 'data-ed-scope': 'device' } },
          { value: 'default', label: tr('ברירת מחדל לכל המסכים'), attrs: { 'data-ed-scope': 'default' } },
        ]}></sw-segmented>
      <div class="grp"><h4>${tr('חלקי השלט')}</h4>${this.sectionRows()}</div>
      ${dev && this.sources.length ? html`<div class="grp"><h4>${tr('מקורות · סדר, שם והצגה')}</h4>${this.itemRows('sources')}</div>` : nothing}
      ${dev && this.apps.length ? html`<div class="grp"><h4>${tr('אפליקציות · סדר, שם והצגה')}</h4>${this.itemRows('apps')}</div>` : nothing}
      ${dev && this.canConfigure && this.conns?.length
        ? html`<div class="grp"><h4>${tr('חיבורים')}</h4><div class="conn" data-ed-conns>${this.conns.map((c) => html`<span>${c.primary_for.map((p) => CONTROL_LABEL[p] ?? p).join(', ') || (c.hidden ? tr('מוסתר') : '—')}</span><span>${ROLE_LABEL[c.role] ?? c.role} · <bdi title=${integrationTitle(c.platform)}>${integrationName(c.platform)}</bdi></span>`)}</div></div>`
        : nothing}
      ${dev && this.device.remote.scope === 'device' ? html`<button type="button" class="btn quiet" data-ed-reset ?disabled=${this.busy} @click=${() => void this.resetDevice()}>${tr('חזרה לברירת המחדל')}</button>` : nothing}
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'media-remote-editor': MediaRemoteEditor;
  }
}
