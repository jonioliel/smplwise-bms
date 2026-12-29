import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-page';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import { savedValue } from '../components/saved-value';
import '../components/sw-card';
import '../components/sw-button';
import { toggled } from '../components/sw-toggle';
import '../components/sw-badge';
import '../components/sw-icon';
import '../components/sw-state-panel';
import './system-multimedia-players';
import './system-cast'; // CR-028: שידור למסכים + המסכים שלי לשידור
import './system-announcements'; // MU2: הכרזות קוליות
import { announceText } from '../i18n/announce';
import '../components/sw-tabs';
import { ApiError, describeError, patch } from '../api/client';
import { can, isApi, session } from '../api/session';
import { invalidateSettings, productSettings } from '../api/prefs';
import { applyMultimediaHidden } from '../shell/nav';
import { replaceRoute } from '../router';
import { SECTION_LABEL, media, type KeyId, type MediaKind, type MediaStatus, type ProfileId, type RemoteConfig, type RemoteSection } from '../api/media-screens';
import {
  CONFIDENCE_LABEL, KIND_LABEL, controlLabel, PROFILE_LABEL, ROLE_LABEL, mediaAdmin,
  type AdminDevice, type AdminDevicePatch, type AdminList,
} from '../api/media-admin';
import { SkinController } from '../design/skin';
import { adminTable, mediaAdminListCss } from './media-admin-list';
import { conflictBox } from '../components/edit-conflict-box';
import { layoutForm, remoteEdit, remoteLayout, remoteWords, type RemoteEdit } from './remote-edit';
import { DEFAULT_VIEW, loadView, saveView, type ListView } from './media-admin-list-logic';
import { mediaAdminFormCss } from './media-admin-form-css';
import { integrationName, integrationTitle } from './media-integration-names';
import { castSentence } from './media-cast-label';
import { bubbleChrome } from '../styles/bubble-chrome';
import { settingsStyles } from '../styles/settings';
import { tr } from '../i18n/msg/system-b';
import '../components/sw-field';
import { confirmDialog } from '../components/confirm-dialog';

const PROFILES = Object.keys(PROFILE_LABEL) as ProfileId[];
/** FIX-SA5-2573 / SA5-07: the approve-all confirmation names at most this many screens, then "and N more". */
const APPROVE_LIST_MAX = 12;
const flash = (ms = 3000) => new Promise((r) => setTimeout(r, ms));

/** The keys a model may add on top of its profile (CR-015 section 4: "model-specific extras are enabled per screen in settings, never
 * guessed"); the server offers (`model_key_options`) and accepts only those the profile allows. */
const EXTRA_KEYS: { id: KeyId; label: string }[] = [
  { id: 'blue', label: tr('כחול') }, { id: 'rew', label: tr('אחורה מהירה') }, { id: 'ff', label: tr('קדימה מהירה') }, { id: 'stop', label: tr('עצור') },
  { id: 'exit', label: tr('יציאה') }, { id: 'info', label: tr('מידע') }, { id: 'guide', label: tr('מדריך') }, { id: 'source', label: tr('מקור') },
  { id: 'tools', label: tr('כלים') }, { id: 'settings', label: tr('הגדרות') }, { id: 'chlist', label: tr('רשימת ערוצים') }, { id: 'prech', label: tr('ערוץ קודם') },
];

/**
 * CR-015 הגדרות › מולטימדיה (`#/system/multimedia`, system.configure, installation scope; the server checks it again on every
 * write): the feature switch, every discovered SCREEN with kind, confidence, approval ("אשר את כל המסכים שזוהו" as one
 * action), display name, public flag, profile (detected / pinned), linked receiver, default audio target and volume ceiling,
 * the connections of each device (which integration answers what, hidden duplicates, link / unlink / ignore, merge
 * suggestions), the remote's default sections, and the fixed display line. A settings screen keeps the exact technical names
 * (docs/design/UI_COPY_RULES.md). CR-016: the speakers, players and receivers, the merge wizard, the saved groups, the favourites, the
 * connection and the permissions line are the sections of `<system-multimedia-players>`. Every change is saved at once (audited server-side: media.device.update / media.link /
 * media.approve); no draft bar. Without a backend the in-memory demo of api/media-admin.ts answers.
 */
@customElement('system-multimedia')
export class SystemMultimedia extends LitElement {
  /** 0.1.157: the bubble skin's chrome keys on the host's data-skin (styles/bubble-chrome.ts). */
  readonly bubbleSkin = new SkinController(this);
  @state() private phase: 'loading' | 'ready' | 'forbidden' | 'error' = 'loading';
  @state() private list: AdminList = { devices: [], suggestions: [] };
  @state() private status: MediaStatus | null = null;
  @state() private enabled = true;
  @state() private remote: RemoteConfig | null = null;
  @state() private remoteDirty = false;
  /** LOST-EDITS-REST-C-2830: the layout as it was read, and what somebody else saved meanwhile. */
  private remoteBase: RemoteConfig | null = null;
  @state() private remoteEdit: RemoteEdit<never> | null = null;
  @state() private error = '';
  @state() private note = '';
  @state() private saved = '';
  @state() private saving: ReadonlySet<string> = new Set();
  @state() private open = new Set<string>();
  @state() private editing = new Set<string>();
  @state() private view: ListView = { ...DEFAULT_VIEW };
  /** CR-028: the page's views - the screens and players as before, the casting administration, and "המסכים שלי לשידור" (`?tab=cast|mine`). */
  @state() private tab: 'main' | 'cast' | 'mine' | 'announce' = 'main';
  private noteTimer = 0;

  static styles = [settingsStyles, mediaAdminListCss, mediaAdminFormCss, css`
    sw-tabs {
      --sw-tab-min-h: 44px;
      margin-block-end: 10px;
    }
    .stack {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .row {
      flex-wrap: wrap;
    }
    .lbl {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-inline-size: 0;
      font-size: var(--sw-fs-base);
      font-weight: var(--sw-fw-medium);
    }
    .mono {
      font-family: var(--sw-font-mono);
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      direction: ltr;
      unicode-bidi: isolate;
    }
    input[type='text'],
    input[type='number'],
    select {
      box-sizing: border-box;
      min-block-size: 36px;
      padding-inline: 10px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-sm);
      max-inline-size: 100%;
    }
    /* NATIVE-SELECT-A-2480: the select sits in sw-field; its block padding stays the browser's 0 (the field's 5 px would make it taller) */
    select {
      padding-block: 0;
    }
    input[type='text'] {
      min-inline-size: min(200px, 100%);
    }
    .ib {
      display: inline-grid;
      place-items: center;
      inline-size: 32px;
      block-size: 32px;
      padding: 0;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text);
      cursor: pointer;
    }
    .sec {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 6px 0;
      border-block-end: 1px solid var(--sw-border);
    }
    .sec .nm {
      flex: 1;
      font-size: var(--sw-fs-sm);
    }
    .err {
      color: var(--sw-danger);
      font-size: var(--sw-fs-sm);
    }
    @media (max-width: 767px) {
      .ep {
        grid-template-columns: 1fr;
      }
      input[type='text'] {
        min-inline-size: 0;
        inline-size: 100%;
      }
    }
  `, bubbleChrome];

  connectedCallback() {
    super.connectedCallback();
    this.view = loadView('screens', session.me?.user.id ?? '');
    this.readTab();
    // SET-polish: a deep link from the settings navigation (`?tab=`) while this screen is mounted switches the tab
    window.addEventListener('hashchange', this.onHash);
    void this.load();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('hashchange', this.onHash);
    window.clearTimeout(this.noteTimer);
  }

  private onHash = () => {
    if (window.location.hash.startsWith('#/system/multimedia')) this.readTab();
  };

  private async load() {
    this.error = '';
    if (isApi() && !can('system.configure')) {
      this.phase = 'forbidden';
      return;
    }
    try {
      const [list, status, remote] = await Promise.all([mediaAdmin().list(), media().status(), media().remoteDefault()]);
      this.list = list;
      this.status = status;
      this.remote = this.remoteBase = remote;
      this.remoteEdit = null;
      this.remoteDirty = false;
      this.enabled = isApi() ? String((await productSettings(true))['multimedia.enabled' as never] ?? 'true') !== 'false' : status.enabled;
      this.phase = 'ready';
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) this.phase = 'forbidden';
      else {
        this.error = describeError(err);
        this.phase = 'error';
      }
    }
  }

  private say(text: string) {
    this.note = text;
    window.clearTimeout(this.noteTimer);
    this.noteTimer = window.setTimeout(() => (this.note = ''), 3500);
  }

  // ------------------------------------------------------------------------------------------------ writes

  private async setEnabled(on: boolean) {
    this.error = '';
    try {
      if (isApi()) {
        await patch('settings', { 'multimedia.enabled': String(on) });
        invalidateSettings();
      }
      this.enabled = on;
      applyMultimediaHidden({ 'multimedia.enabled': String(on) }); // the rail entry follows at once
      this.say(tr('נשמר'));
    } catch (err) {
      this.error = describeError(err);
    }
  }

  /** Chosen in a list: until the answer it stays chosen, and the lists of the device are disabled (SELECT-REFUSED-2850). */
  private async pick(d: AdminDevice, p: AdminDevicePatch) {
    this.saving = new Set(this.saving).add(d.key);
    try {
      await this.updateDevice(d, p);
    } finally {
      this.saving = new Set([...this.saving].filter((key) => key !== d.key));
    }
  }

  private async updateDevice(d: AdminDevice, p: AdminDevicePatch) {
    this.error = '';
    try {
      const to = await mediaAdmin().update(d.key, p);
      this.list = { ...this.list, devices: this.list.devices.map((x) => (x.key === d.key ? to : x)) };
      this.saved = d.key;
      void flash().then(() => (this.saved = this.saved === d.key ? '' : this.saved));
    } catch (err) {
      await this.load();
      if (this.phase === 'ready') this.error = describeError(err); // the reading clears the message
    }
  }

  private async approveAll() {
    this.error = '';
    const waiting = this.list.devices.filter((d) => d.kind === 'screen' && !d.approved);
    const keys = waiting.map((d) => d.key);
    if (!keys.length) return;
    // FIX-SA5-2573 / SA5-07: an approved screen may be controlled and cast to - the person sees WHICH screens before approving them all
    // (a device discovered a minute ago is in the list too)
    const shown = waiting.slice(0, APPROVE_LIST_MAX).map((d) => `• ${d.name || d.key}`);
    if (waiting.length > APPROVE_LIST_MAX) shown.push(tr('ועוד {n}', { n: waiting.length - APPROVE_LIST_MAX }));
    const ok = await confirmDialog({
      heading: tr('לאשר {n} מסכים?', { n: keys.length }),
      body: [tr('מסך מאושר אפשר לשלוט בו ולשדר אליו. יאושרו:'), ...shown].join('\n'),
      confirmLabel: tr('אשר את כולם'),
    });
    if (!ok) return;
    try {
      await mediaAdmin().approve(keys, true);
      this.list = { ...this.list, devices: this.list.devices.map((d) => (keys.includes(d.key) ? { ...d, approved: true } : d)) };
      this.say(tr('אושרו {n} מסכים', { n: keys.length }));
    } catch (err) {
      this.error = describeError(err);
    }
  }

  private async link(op: Parameters<ReturnType<typeof mediaAdmin>['link']>[0]) {
    this.error = ''; // FIX-SA5-2573 / SA5-07: an old error never stays next to a later "saved"
    try {
      this.list = await mediaAdmin().link(op);
      this.say(tr('נשמר'));
    } catch (err) {
      this.error = describeError(err);
    }
  }

  private setSection(id: RemoteSection, patchIt: { on?: boolean; more?: boolean }) {
    const r = this.remote;
    if (!r) return;
    const sections = r.sections.map((s) => (s.id === id && patchIt.on !== undefined ? { ...s, on: patchIt.on } : s));
    const more = patchIt.more === undefined ? r.more : patchIt.more ? [...new Set([...r.more, id])] : r.more.filter((x) => x !== id);
    this.remote = { ...r, sections, more };
    this.remoteDirty = true;
  }

  private moveSection(id: RemoteSection, dir: -1 | 1) {
    const r = this.remote;
    if (!r) return;
    const i = r.sections.findIndex((s) => s.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= r.sections.length) return;
    const sections = [...r.sections];
    [sections[i], sections[j]] = [sections[j], sections[i]];
    this.remote = { ...r, sections };
    this.remoteDirty = true;
  }

  private async saveRemote() {
    if (!this.remote || !this.remoteDirty || this.remoteEdit?.both.length) return;
    this.error = ''; // FIX-SA5-2573 / SA5-07
    try {
      this.remote = this.remoteBase = await media().saveRemoteDefault(this.remote, this.remoteBase ?? this.remote);
      this.remoteEdit = null;
      this.remoteDirty = false;
      this.say(tr('נשמר'));
    } catch (err) {
      const now = err instanceof ApiError && err.code === 'changed_meanwhile' ? await media().remoteDefault().catch(() => null) : null;
      if (now) {
        this.remoteEdit = remoteEdit(layoutForm(this.remoteBase ?? this.remote), layoutForm(this.remote), layoutForm(now));
        this.remoteBase = now;
        this.remote = { ...now, ...remoteLayout(this.remoteEdit.draft) };
      } else this.error = describeError(err);
    }
  }

  // ------------------------------------------------------------------------------------------------ render

  // ------------------------------------------------------------------------------------------------ the list

  private setView = (v: ListView) => {
    this.view = v;
    saveView('screens', session.me?.user.id ?? '', v);
  };

  private toggle(set: 'open' | 'editing', key: string) {
    const s = new Set(this[set]);
    if (!s.delete(key)) s.add(key);
    this[set] = s;
  }

  private async copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      this.say(tr('הועתק'));
    } catch {
      this.say(tr('ההעתקה נחסמה בדפדפן'));
    }
  }

  private table(screens: AdminDevice[]): TemplateResult {
    return adminTable({
      scope: 'screens', devices: screens, view: this.view, editing: this.editing, endpoints: this.open, saved: this.saved,
      form: (d) => this.form(d), connections: (d) => this.connections(d), typeLabel: (d) => KIND_LABEL[d.kind as MediaKind] ?? d.kind,
      onView: this.setView, onEdit: (k) => this.toggle('editing', k), onEndpoints: (k) => this.toggle('open', k),
      onApprove: (d, on) => void this.updateDevice(d, { approved: on }), onCopy: (t) => void this.copy(t), none: tr('לא זוהו מסכים.'),
    });
  }

  /** The full form of one screen: it opens under the row (the list shows the compact row; every field and action below is unchanged). */
  private form(d: AdminDevice): TemplateResult {
    const receivers = this.list.devices.filter((x) => x.key !== d.key && (x.kind === 'receiver' || x.kind === 'speaker'));
    const extra = d.model_key_options ? EXTRA_KEYS.filter((k) => d.model_key_options!.includes(k.id)) : EXTRA_KEYS;
    return html`<div class="dev" data-mm-form=${d.key}>
      <div class="line">
        <label class="f">${tr('שם')}
          <input type="text" .value=${d.name} maxlength="60" data-mm-name=${d.key} @change=${(e: Event) => void this.updateDevice(d, { display_name: (e.target as HTMLInputElement).value })} />
        </label>
        <label class="f">${tr('סוג')}
          <sw-field><select data-mm-kind=${d.key} ?disabled=${this.saving.has(d.key)} @change=${(e: Event) => void this.pick(d, { kind: (e.target as HTMLSelectElement).value as AdminDevice['kind'] })}>
            ${(Object.keys(KIND_LABEL) as MediaKind[]).map((k) => html`<option value=${k} .selected=${savedValue(this.saving.has(d.key), d.kind === k, d.key)}>${KIND_LABEL[k]}</option>`)}
          </select></sw-field>
        </label>
        <span class="f">${tr('זיהוי')}<sw-badge kind=${d.confidence === 'weak' ? 'stale' : 'neutral'} label=${CONFIDENCE_LABEL[d.confidence]}></sw-badge></span>
        <span class="f">${tr('מיקום')}<span>${[d.floor_name, d.area_name].filter(Boolean).join(' ‹ ') || '—'}</span></span>
        <span class="grow"></span>
      </div>
      <div class="line">
        <label class="f inline">${tr('מסך ציבורי')}<sw-toggle controlled label=${`${tr('מסך ציבורי')}: ${d.name}`} labelHidden .checked=${d.public} ?disabled=${d.kind !== 'screen'} data-mm-public=${d.key} @change=${(e: CustomEvent<{ checked: boolean }>) => void this.updateDevice(d, { public: e.detail.checked })}></sw-toggle></label>
        <label class="f">${tr('פרופיל')}
          <sw-field><select data-mm-profile=${d.key} ?disabled=${d.kind !== 'screen' || this.saving.has(d.key)} @change=${(e: Event) => { const v = (e.target as HTMLSelectElement).value; void this.pick(d, { profile: v === '' ? null : (v as ProfileId) }); }}>
            <option value="" .selected=${savedValue(this.saving.has(d.key), d.profile_source === 'auto', d.key)}>${tr('זיהוי אוטומטי')} · ${PROFILE_LABEL[d.profile]}</option>
            ${PROFILES.map((p) => html`<option value=${p} .selected=${savedValue(this.saving.has(d.key), d.profile_source === 'manual' && d.profile === p, d.key)}>${PROFILE_LABEL[p]}</option>`)}
          </select></sw-field>
        </label>
        <label class="f">${tr('מגבר מקושר')}
          <sw-field><select data-mm-link=${d.key} ?disabled=${d.kind !== 'screen' || this.saving.has(d.key)} @change=${(e: Event) => { const v = (e.target as HTMLSelectElement).value; void this.pick(d, { audio_link_key: v || null, ...(v ? {} : { audio_default: 'screen' as const }) }); }}>
            <option value="" .selected=${savedValue(this.saving.has(d.key), !d.audio_link_key, d.key)}>${tr('ללא')}</option>
            ${receivers.map((r) => html`<option value=${r.key} .selected=${savedValue(this.saving.has(d.key), d.audio_link_key === r.key, d.key)}>${r.name}</option>`)}
          </select></sw-field>
        </label>
        <span class="f">${tr('שמע ברירת מחדל')}
          <sw-segmented label=${tr('שמע ברירת מחדל')} value=${d.audio_default} ?disabled=${!d.audio_link_key}
            @change=${(e: CustomEvent<SegmentedChange>) => void this.updateDevice(d, { audio_default: e.detail.value as 'screen' | 'linked' })}
            .options=${[{ value: 'screen', label: tr('רמקולי המסך') }, { value: 'linked', label: tr('מגבר') }]}></sw-segmented>
        </span>
        <label class="f">${tr('תקרת עוצמה')}
          <input type="number" min="0" max="100" .value=${d.volume_max === null ? '' : String(d.volume_max)} placeholder=${tr('ללא')} data-mm-volmax=${d.key}
            @change=${(e: Event) => { const v = (e.target as HTMLInputElement).value.trim(); const n = Math.max(0, Math.min(100, Math.round(Number(v)))); void this.updateDevice(d, { volume_max: v === '' || Number.isNaN(n) ? null : n }); }} />
        </label>
      </div>
      ${d.also_turns_on.length ? html`<div class="muted" data-mm-also>${tr('גם מדליק:')} ${d.also_turns_on.join(', ')}</div>` : nothing}
      ${d.cast ? html`<div class="muted" data-mm-cast-line=${d.key}>${tr('שידור למסך:')} ${castSentence(d.cast)}</div>` : nothing}
      ${d.kind === 'screen' && d.profile !== 'generic' && extra.length ? html`<div class="line" data-mm-extra-keys=${d.key}><span class="f">${tr('מקשים נוספים למסך זה')}</span>${extra.map((k) => html`<label class="f inline"><input type="checkbox" .checked=${d.model_keys.includes(k.id)} @change=${(e: Event) => void this.updateDevice(d, { model_keys: extra.filter((x) => (x.id === k.id ? (e.target as HTMLInputElement).checked : d.model_keys.includes(x.id))).map((x) => x.id) })} />${k.label}</label>`)}</div>` : nothing}
    </div>`;
  }


  private connections(d: AdminDevice): TemplateResult {
    return html`<div data-mm-endpoints=${d.key}>${d.endpoints.map((e) => html`<div class="ep" data-mm-endpoint=${e.endpoint_id}>
        <span class="mono" data-mm-ep-platform=${e.platform} title=${integrationTitle(e.platform)}>${integrationName(e.platform)}</span>
        <span>${ROLE_LABEL[e.role] ?? e.role}${e.hidden ? html` <sw-badge kind="neutral" label=${tr('מוסתר')}></sw-badge>` : nothing}</span>
        <span class="muted">${e.primary_for.length ? `${tr('עונה על:')} ${e.primary_for.map((c) => controlLabel(c)).join(', ')}` : tr('כפילות')} · ${tr('שלב {n}', { n: e.rule })}${e.link_source === 'manual' ? ` · ${tr('ידני')}` : ''}</span>
        <span style="display:flex;gap:6px">
          ${e.hidden ? html`<sw-button size="sm" data-mm-restore=${e.endpoint_id} @click=${() => void this.link({ op: 'restore', endpoint_id: e.endpoint_id })}>${tr('שחזר')}</sw-button>`
            : html`<sw-button size="sm" data-mm-ignore=${e.endpoint_id} @click=${() => void this.link({ op: 'ignore', endpoint_id: e.endpoint_id })}>${tr('התעלם')}</sw-button>
              ${d.endpoints.length > 1 ? html`<sw-button size="sm" data-mm-unlink=${e.endpoint_id} @click=${() => void this.link({ op: 'unlink', endpoint_id: e.endpoint_id })}>${tr('פצל')}</sw-button>` : nothing}`}
        </span>
      </div>`)}</div>`;
  }

  private suggestions(): TemplateResult | typeof nothing {
    const s = this.list.suggestions ?? [];
    if (!s.length) return nothing;
    const name = (k: string) => this.list.devices.find((d) => d.key === k)?.name ?? k;
    return html`<sw-card heading=${tr('הצעות איחוד')} data-mm-suggestions>
      ${s.map((x) => html`<div class="row"><span class="lbl"><span class="mono">${x.endpoint_id.replace(/^ha:/, '')}</span><span class="muted">${x.reason} · ${tr('אל {name}', { name: name(x.device_key) })}</span></span>
        <sw-button size="sm" data-mm-merge=${x.endpoint_id} @click=${() => void this.link({ op: 'link', endpoint_id: x.endpoint_id, device_key: x.device_key })}>${tr('אחד')}</sw-button></div>`)}
    </sw-card>`;
  }

  private remoteCard(): TemplateResult | typeof nothing {
    const r = this.remote;
    if (!r) return nothing;
    const e = this.remoteEdit;
    e?.set(remoteLayout(r)); // a part that waits for a choice and was set by hand is chosen
    return html`<sw-card heading=${tr('שלט')} data-mm-remote>
      ${e ? conflictBox(e, { ...remoteWords, refused: true, chosen: () => (this.remote = { ...r, ...remoteLayout(e.draft) }) }) : nothing}
      ${r.sections.map((s, i) => html`<div class="sec" data-mm-section=${s.id}>
        <sw-toggle label=${`${tr('הצג')}: ${SECTION_LABEL[s.id]}`} labelHidden .checked=${s.on} @change=${(e: CustomEvent<{ checked: boolean }>) => this.setSection(s.id, { on: e.detail.checked })}></sw-toggle>
        <span class="nm">${SECTION_LABEL[s.id]}</span>
        <label class="f inline"><sw-toggle size="sm" labelHidden in-label data-mm-more .checked=${r.more.includes(s.id)} ?disabled=${!s.on} label=${`${tr('מאחורי "עוד מקשים"')}: ${SECTION_LABEL[s.id]}`} @change=${(e: Event) => this.setSection(s.id, { more: toggled(e) })}></sw-toggle>${tr('מאחורי "עוד מקשים"')}</label>
        <button type="button" class="ib" aria-label=${tr('הקדם: {name}', { name: SECTION_LABEL[s.id] })} ?disabled=${i === 0} @click=${() => this.moveSection(s.id, -1)}><sw-icon name="arrowUp" size=${14}></sw-icon></button>
        <button type="button" class="ib" aria-label=${tr('אחר: {name}', { name: SECTION_LABEL[s.id] })} ?disabled=${i === r.sections.length - 1} @click=${() => this.moveSection(s.id, 1)}><sw-icon name="arrowDown" size=${14}></sw-icon></button>
      </div>`)}
      <div class="row"><span class="muted">${tr('ברירת המחדל של כל המסכים; אפשר לשנות מסך בודד דרך "עריכת השלט" בתפריט המשתמש.')}</span>
        <sw-button variant="primary" size="sm" ?disabled=${!this.remoteDirty || !!e?.both.length} data-mm-save-remote @click=${() => void this.saveRemote()}>${tr('שמור')}</sw-button></div>
    </sw-card>`;
  }

  private readTab() {
    const q = (window.location.hash.split('?')[1] ?? '').split('&').find((x) => x.startsWith('tab='))?.slice(4);
    this.tab = q === 'cast' || q === 'mine' || q === 'announce' ? q : 'main';
  }

  private setTab(id: string) {
    const next = id === 'cast' || id === 'mine' || id === 'announce' ? id : 'main';
    this.tab = next;
    replaceRoute('/system/multimedia', next === 'main' ? undefined : new URLSearchParams({ tab: next }));
  }

  /** CR-028: the page's views. The casting tabs do not wait for (or depend on) the screens list: they load their own data. */
  private tabsRow(): TemplateResult {
    return html`<sw-tabs variant="underline" data-mm-tabs .items=${[{ id: 'main', label: tr('מסכים ונגנים') }, { id: 'cast', label: tr('שידור למסכים') }, { id: 'mine', label: tr('המסכים שלי לשידור') }, { id: 'announce', label: announceText().tab }]} .active=${this.tab} @change=${(e: CustomEvent<{ id: string }>) => this.setTab(e.detail.id)}></sw-tabs>`;
  }

  render() {
    if (this.phase === 'forbidden') return html`<sw-page crumbs=${tr('הגדרות')} heading=${tr('מולטימדיה')}><sw-state-panel data-mm-admin-state="forbidden" state="forbidden" heading=${tr('אין לך הרשאה להגדרות המדיה')} hint=${tr('נדרשת ההרשאה להגדרת המערכת.')}></sw-state-panel></sw-page>`;
    if (this.tab === 'cast') return html`<sw-page crumbs=${tr('הגדרות')} heading=${tr('מולטימדיה')} subheading=${tr('שידור מצלמות למסכים')}>${this.tabsRow()}<system-cast></system-cast></sw-page>`;
    if (this.tab === 'announce') return html`<sw-page crumbs=${tr('הגדרות')} heading=${tr('מולטימדיה')} subheading=${announceText().sub}>${this.tabsRow()}<system-announcements></system-announcements></sw-page>`;
    if (this.tab === 'mine') return html`<sw-page crumbs=${tr('הגדרות')} heading=${tr('מולטימדיה')} subheading=${tr('המסכים שאפשר לשדר אליהם')}>${this.tabsRow()}<cast-my-screens embedded></cast-my-screens></sw-page>`;
    if (this.phase === 'loading') return html`<sw-page crumbs=${tr('הגדרות')} heading=${tr('מולטימדיה')}><sw-state-panel state="loading"></sw-state-panel></sw-page>`;
    if (this.phase === 'error') return html`<sw-page crumbs=${tr('הגדרות')} heading=${tr('מולטימדיה')}>${this.tabsRow()}<sw-state-panel data-mm-admin-state="error" state="error" heading=${tr('לא ניתן לטעון את הגדרות המדיה')} hint=${this.error} actionLabel=${tr('נסה שוב')} @action=${() => void this.load()}></sw-state-panel></sw-page>`;
    const st = this.status;
    const screens = this.list.devices.filter((d) => d.kind === 'screen');
    const pending = screens.filter((d) => !d.approved).length;
    const bridge = st?.bridge;
    return html`<sw-page crumbs=${tr('הגדרות')} heading=${tr('מולטימדיה')} subheading=${`${tr('{n} מסכים מאושרים', { n: screens.filter((d) => d.approved).length })}${pending ? ` · ${tr('{n} ממתינים לאישור', { n: pending })}` : ''}`}>
      ${this.tabsRow()}
      <div class="stack">
        ${this.error ? html`<div class="err" role="alert">${this.error}</div>` : nothing}
        <sw-card heading=${tr('כללי')} data-mm-general>
          <div class="row"><span class="lbl">${tr('מולטימדיה')}<span class="muted">${tr('כבוי = הכניסה "מולטימדיה" אינה מוצגת לאף משתמש')}</span></span>
            <sw-toggle controlled label=${tr('מולטימדיה')} labelHidden .checked=${this.enabled} data-mm-enabled @change=${(e: CustomEvent<{ checked: boolean }>) => void this.setEnabled(e.detail.checked)}></sw-toggle></div>
          <div class="row"><span class="lbl">${tr('רכיב החיבור (גשר Arx)')}<span class="muted" data-mm-bridge>${bridge ? (bridge.media_ready ? `${tr('גרסה {n}', { n: bridge.version ?? '?' })} · ${tr('מוכן לפקודות מדיה')}` : bridge.paired ? `${tr('גרסה {n}', { n: bridge.version ?? '?' })} · ${tr('נדרש עדכון (0.4.0 ומעלה)')}` : tr('לא מצומד')) : '—'}</span></span></div>
          <div class="row"><span class="lbl">${tr('תצוגה')}<span class="muted" data-mm-display>${tr('זכוכית תמיד; בהיר/כהה לפי חשמל והתקנים')}</span></span></div>
        </sw-card>
        <sw-card heading=${tr('מסכים')} data-mm-devices>
          <div class="row"><span class="muted">${tr('רק מסכים מאושרים מופיעים ב"מולטימדיה".')}</span>
            <sw-button size="sm" variant="primary" icon="check" data-mm-approve-all ?disabled=${!pending} @click=${() => void this.approveAll()}>${tr('אשר את כל המסכים שזוהו')}${pending ? ` (${pending})` : ''}</sw-button></div>
          ${this.table(screens)}
        </sw-card>
        ${this.suggestions()}
        ${this.remoteCard()}
        <system-multimedia-players></system-multimedia-players>
        ${this.note ? html`<div class="ok" role="status" data-mm-note>${this.note}</div>` : nothing}
      </div>
    </sw-page>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'system-multimedia': SystemMultimedia;
  }
}
