import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-card';
import '../components/sw-button';
import '../components/sw-field';
import '../components/sw-icon';
import '../components/sw-toggle';
import { toggled } from '../components/toggle-value';
import { describeError } from '../api/client';
import { getSettings, patchSettings, type ProductSettings } from '../api/media';
import { invalidateSettings } from '../api/prefs';
import { can, isApi, session } from '../api/session';
import { systemAdminOf } from '../api/system-admin';
import { sct as capsText } from '../i18n/station-caps';
import { MAX_PHRASES, MAX_PHRASE_LENGTH, POLICY_DEFAULTS, POLICY_KEYS, parsePolicy } from './wiskey-stations-logic';
import { PHRASES_STORED_MAX, mediaOptions, phrasePreview } from '../access-control/parity-logic';
import {
  STATION_MEDIA_KEY,
  STATION_MEDIA_PROVIDER_KEY,
  TALK_MAX_DEFAULT_S,
  TALK_MAX_KEY,
  TALK_MAX_MAX_S,
  TALK_MAX_MIN_S,
  capsReasonKind,
  getStationMediaReadiness,
  parseMediaMode,
  parseProvider,
  parseTalkMax,
  readinessSummary,
  talkMaxInput,
  type StationMediaReadiness,
} from '../api/station-media';
import { fill, smt } from '../i18n/wiskey-station-media';
import { STATION_LISTEN_KEY, parseListenMode } from '../api/station-listen';
import { slt } from '../i18n/wiskey-station-listen';
import { settingsStyles } from '../styles/settings';
import { bubbleChrome } from '../styles/bubble-chrome';
import { pt } from '../i18n/access-parity';
import { getIntercomTtsEngines, type IntercomTtsEngines } from '../api/intercom';
import { TTS_ENGINE_KEY, TTS_LANGUAGE_KEY, languageName, parseTtsFixed, systemDefaultEngine } from '../api/tts-default';
import { fill as tfill, ttt } from '../i18n/tts-default';
import { announceSummary, displaySummary, emitFoldSummary, withUnsaved } from '../access-control/settings-cards-logic';
import { sct } from '../i18n/settings-cards';

/** SETTINGS-INTERCOM-CARDS-2401: which rows the card draws - all of them (layout c, the 2.40.0 card), or one of its two halves (layouts a
 * and b): the stations screen display, or the announcements (the targets, the fixed engine and language, the quick phrases). */
type AccessDisplayShow = 'all' | 'display' | 'announce';

type DisplayKey =
  | (typeof POLICY_KEYS)[keyof typeof POLICY_KEYS]
  | typeof STATION_MEDIA_KEY
  | typeof STATION_MEDIA_PROVIDER_KEY
  | typeof TALK_MAX_KEY
  | typeof STATION_LISTEN_KEY
  | typeof TTS_ENGINE_KEY
  | typeof TTS_LANGUAGE_KEY;
const DEFAULTS: Record<DisplayKey, string> = {
  [POLICY_KEYS.callHint]: POLICY_DEFAULTS.callHint,
  [POLICY_KEYS.talk]: POLICY_DEFAULTS.talk,
  [POLICY_KEYS.announceScope]: POLICY_DEFAULTS.announceScope,
  [POLICY_KEYS.phrases]: '',
  [STATION_MEDIA_KEY]: 'off',
  [STATION_MEDIA_PROVIDER_KEY]: 'local',
  [TALK_MAX_KEY]: String(TALK_MAX_DEFAULT_S),
  [STATION_LISTEN_KEY]: 'off',
  [TTS_ENGINE_KEY]: '',
  [TTS_LANGUAGE_KEY]: '',
};

/** STATION-CAPS-SETTING-2600: the administrator's key (services/wiskey_station_caps.ONLY_WHEN_READ_KEY): `on` (default) | `off`. */
const CAPS_KEY = 'access.station_caps_only_when_read';
/** AKUVOX-READONLY-2610: the system administrator's switch (services/akuvox_readonly.AKUVOX_WRITES_KEY): `off` (default) | `on`. */
const AKUVOX_KEY = 'access.akuvox_writes_allowed';

/** TTS-DEFAULT-ENGINE-2400: where WisKey's engine list stands for the fixed-engine rows (read only by who may change them). */
type EnginesState = 'idle' | 'loading' | 'ready' | 'unavailable';

/**
 * CR-036 S12: "תצוגת מסך התחנות" - the stations screen's four display settings as real controls, in Settings › כללי › מתגי מסכי כניסה,
 * next to the per-screen switch (owner answer 1 of 2026-10-12: the switch and the display choices live in Settings only, never in a
 * screen header). Until this slice they were changed through `PATCH /settings` only (integration decision 3 of 2026-10-12). The values
 * are the S6 settings (routers/settings.py): who sees the incoming-call hint, whether the talk button opens the classic panel or is
 * hidden, whether an announcement may target a place / all stations (always inside the caller's own scope) or one station, and the quick
 * phrases. `GET` / `PATCH /settings`, `system.configure`, audited by the server like every product setting; saved together with the
 * card's own button. A value the server cannot read is shown as the default the stations screen acts on (`parsePolicy`).
 *
 * WXMEDSET (owner 2026-10-13): the fifth row, "וידאו ודיבור במסך התחנות" (`access.station_media`: off / video / video + talk, default
 * off), is the S18 setting that used to be changed through `PATCH /settings` only. A bare control row - the label and the choice, no
 * hint line: the picture always goes through the product's own media server, so there is nothing to explain or to choose beside it.
 *
 * WKDIRECT-295: "משך דיבור מרבי" (`access.station_media_max_talk_s`, seconds, a whole number 1..86400, default 300 - the station's own
 * range) appears under it only while the choice is video + talk; a talk ends at the smaller of this and the station's own value. A value
 * outside the range is not saved (the field says the range).
 *
 * WISKEY-TALK-DIAL-2382: "מקור הווידאו והדיבור" (`access.station_media_provider`: `local` = Arx, video only - the default; `auto` = WisKey,
 * video and talk) while the media setting is not off - until now a `PATCH /settings`-only key. Under its label, one line says in plain
 * Hebrew what WisKey mode still needs (`GET access-control/station-media/readiness`, read only, system administrator): WisKey not
 * reachable, its discovery not listing the video / talk commands, no signed pairing. Saved and audited like the other rows.
 *
 * TTS-DEFAULT-ENGINE-2400 (owner 04.11, answer 1א): "מנוע הקראה קבוע" (`access.tts_engine`, '' = the system default, the behaviour before
 * it) and "שפת ההקראה" (`access.tts_language`, '' = automatic: Hebrew when the engine has it) under the announcement rows - the
 * preselection of every announcement dialog (api/tts-default.ts). The choices come from WisKey's engine list (`GET intercom/tts/engines`,
 * read only by who may change the setting); a saved engine WisKey no longer lists stays selected and is named as not available - never
 * replaced by another. Changing the engine keeps the language only when the new engine supports it. Saved and audited like the other rows.
 *
 * STATION-CAPS-SETTING-2600: "כשאי אפשר לקרוא את יכולות העמדה, להציג רק מה שנקרא בפועל" - the system administrator's switch over
 * `access.station_caps_only_when_read` (STATION-CAPS-FIX-2600), until now a `PATCH /settings`-only key. The switch says the owner's
 * sentence, so it is ON when the stored key is `off` (strict: what needs a capability is hidden until a read succeeds) and OFF - the
 * default - when it is `on` (a failed read with nothing verified before keeps the door, talk and video buttons as before, with a note).
 * Only a system administrator changes the key (routers/settings_patch/modules.station_caps_only_when_read: anyone else gets an audited
 * 403), so the row is drawn only for one; it is saved at once on its own (one key per request, like Settings › בקרת כניסה › מדיניות),
 * never with the card's draft, and the switch moves only after the server confirmed (`controlled`).
 */
@customElement('system-access-display')
export class SystemAccessDisplay extends LitElement {
  /** SETTINGS-INTERCOM-CARDS-2401: the rows this card draws (see AccessDisplayShow); 'all' = the 2.40.0 card. */
  @property({ reflect: true }) show: AccessDisplayShow = 'all';
  /** SETTINGS-INTERCOM-CARDS-2401: drawn inside a card of layout a - no heading of its own (the card's header carries the title and the
   * summary line, which this component reports with `emitFoldSummary`). */
  @property({ type: Boolean, reflect: true }) bare = false;
  @state() private saved: Record<DisplayKey, string> | null = null;
  @state() private draft: Partial<Record<DisplayKey, string>> = {};
  @state() private canEdit = false;
  @state() private busy = false;
  @state() private message = '';
  @state() private error = '';
  @state() private failed = '';
  /** WISKEY-TALK-DIAL-2382: what WisKey mode needs (null while unread), or that the check failed. */
  @state() private readiness: StationMediaReadiness | null = null;
  @state() private readinessFailed = false;
  /** TTS-DEFAULT-ENGINE-2400: WisKey's engine list for the fixed-engine rows. */
  @state() private engines: IntercomTtsEngines | null = null;
  @state() private enginesState: EnginesState = 'idle';
  /** STATION-CAPS-SETTING-2600: the SAVED key as the switch shows it (true = stored `off`, strict), its own save and its answer. */
  @state() private capsStrict = false;
  @state() private capsBusy = false;
  @state() private capsMessage = '';
  @state() private capsError = '';
  /** AKUVOX-READONLY-2610: the SAVED `access.akuvox_writes_allowed` (true = `on`), its own save and its answer. */
  @state() private akxOn = false;
  @state() private akxBusy = false;
  @state() private akxMessage = '';
  @state() private akxError = '';
  private gen = 0;

  static styles = [
    settingsStyles,
    css`
      :host {
        display: block;
        /* every control of the card is a 44 px target (the shared settings rows are not, in every skin) */
        --sw-ctl-h-md: max(44px, var(--sw-touch-desktop, 44px));
        --sw-ctl-h-sm: max(44px, var(--sw-touch-desktop, 44px));
      }
      /* the phrase row stacks its label over the box: the label keeps its own height (a row's 220 px basis is a width) */
      .row.stack .lbl {
        flex: none;
      }
      textarea {
        min-block-size: 132px;
        resize: vertical;
        line-height: 1.5;
      }
      /* SETTINGS-INTERCOM-CARDS-2401: inside a card of layout a the phrase box opens at three lines (it still grows by hand) - the open
         card has to fit the screen */
      :host([bare]) textarea {
        min-block-size: 84px;
      }
      /* STATION-CAPS-SETTING-2600: the switch's answer is a pill under its text, not a full-width band */
      [data-access-display-caps] .msg,
      [data-access-display-akuvox] .msg {
        align-self: flex-start;
      }
    `,
    bubbleChrome,
  ];

  connectedCallback(): void {
    super.connectedCallback();
    void this.load();
  }

  disconnectedCallback(): void {
    this.gen += 1;
    super.disconnectedCallback();
  }

  private read(settings: Partial<ProductSettings> | Record<string, unknown>): Record<DisplayKey, string> {
    const policy = parsePolicy(settings as Record<string, unknown>);
    return {
      [POLICY_KEYS.callHint]: policy.callHint,
      [POLICY_KEYS.talk]: policy.talk,
      [POLICY_KEYS.announceScope]: policy.announceScope,
      [POLICY_KEYS.phrases]: String((settings as Record<string, unknown>)[POLICY_KEYS.phrases] ?? ''),
      [STATION_MEDIA_KEY]: parseMediaMode(settings as Record<string, unknown>),
      [STATION_MEDIA_PROVIDER_KEY]: parseProvider(settings as Record<string, unknown>),
      [TALK_MAX_KEY]: String(parseTalkMax(settings as Record<string, unknown>)),
      [STATION_LISTEN_KEY]: parseListenMode(settings as Record<string, unknown>),
      [TTS_ENGINE_KEY]: parseTtsFixed(settings as Record<string, unknown>).engine,
      [TTS_LANGUAGE_KEY]: parseTtsFixed(settings as Record<string, unknown>).language,
    } as Record<DisplayKey, string>;
  }

  private async load(): Promise<void> {
    const gen = ++this.gen;
    this.failed = '';
    if (!isApi()) {
      this.saved = { ...DEFAULTS };
      return;
    }
    try {
      const r = await getSettings();
      if (gen !== this.gen) return;
      this.saved = this.read(r.settings);
      this.capsStrict = r.settings[CAPS_KEY] === 'off';
      this.akxOn = r.settings[AKUVOX_KEY] === 'on';
      this.canEdit = !!r.can_edit && can('system.configure');
      // SETTINGS-INTERCOM-CARDS-2401: each half reads only what its own rows show
      if (this.show !== 'announce') void this.loadReadiness();
      if (this.show !== 'display' && this.canEdit && this.enginesState === 'idle') void this.loadEngines();
    } catch (err) {
      if (gen !== this.gen) return;
      this.failed = describeError(err);
    }
  }

  /** WISKEY-TALK-DIAL-2382: the read-only readiness of WisKey mode (only for who may change the source; never retried in a loop). */
  private async loadReadiness(): Promise<void> {
    if (!isApi() || !can('system.configure')) return;
    const gen = this.gen;
    this.readinessFailed = false;
    try {
      const r = await getStationMediaReadiness();
      if (gen === this.gen) this.readiness = r;
    } catch {
      if (gen === this.gen) this.readinessFailed = true;
    }
  }

  /** TTS-DEFAULT-ENGINE-2400: WisKey's engine list, once per visit of the card (a failure keeps the saved choice and says so). */
  private async loadEngines(): Promise<void> {
    const gen = this.gen;
    this.enginesState = 'loading';
    try {
      const r = await getIntercomTtsEngines();
      if (gen !== this.gen) return;
      this.engines = r.tts ?? null;
      this.enginesState = r.tts ? 'ready' : 'unavailable';
    } catch {
      if (gen === this.gen) this.enginesState = 'unavailable';
    }
  }

  /** The readiness line under the source row, for the source as chosen in the form (saved or not). */
  private readinessLine(): { state: string; text: string } | null {
    if (!isApi() || !can('system.configure')) return null;
    const t = smt().source;
    if (this.readinessFailed) return { state: 'failed', text: t.failed };
    const sum = readinessSummary(this.readiness);
    if (!sum) return { state: 'checking', text: t.checking };
    const auto = this.value(STATION_MEDIA_PROVIDER_KEY) === 'auto';
    if (sum.state === 'ok') return { state: 'ok', text: auto ? t.ok : t.okLocal };
    // WISKEY-TALK-CAPS-2382: the failed signed capabilities read names its reason in plain words
    const kind = t.capsKinds[capsReasonKind(this.readiness)];
    const list = sum.codes.map((c) => fill(t.codes[c], { kind })).join('; ');
    const tail = auto ? (sum.state === 'partial' ? t.videoOnly : t.fallback) : '';
    return { state: sum.state, text: `${fill(t.missing, { list })}${tail ? ` - ${tail}` : ''}` };
  }

  /**
   * FLAKY-S12-FIX-2441: the card is `ready` as soon as the saved settings are in, but two more answers still shape it - the media
   * source's readiness line ("checking" -> its final sentence) and WisKey's engine list (the "system default is now ..." line and the
   * language row). `data-access-display-settled` on the card says that neither is on its way any more (answered or failed), so a test
   * shoots the card in its final shape instead of guessing with a pause.
   */
  private settled(): boolean {
    const readinessPending = this.show !== 'announce' && isApi() && can('system.configure') && !this.readinessFailed && this.readiness === null;
    const enginesPending = this.show !== 'display' && this.canEdit && (this.enginesState === 'idle' || this.enginesState === 'loading');
    return !readinessPending && !enginesPending;
  }

  private value(key: DisplayKey): string {
    return this.draft[key] ?? this.saved?.[key] ?? DEFAULTS[key];
  }

  private set(key: DisplayKey, value: string): void {
    const next = { ...this.draft };
    if (this.saved && this.saved[key] === value) delete next[key];
    else next[key] = value;
    this.draft = next;
    this.message = '';
    // TTS-DEFAULT-ENGINE-2400: another engine keeps the fixed language only when it supports it (else: automatic)
    if (key === TTS_ENGINE_KEY) {
      const lang = this.value(TTS_LANGUAGE_KEY);
      const langs = this.engineLanguages(value);
      if (lang && langs.length && !langs.includes(lang)) this.set(TTS_LANGUAGE_KEY, '');
    }
  }

  /** The languages of an engine of the list ('' = the system default engine); [] while the list is not known. */
  private engineLanguages(engineId: string): string[] {
    const id = engineId || systemDefaultEngine(this.engines);
    return this.engines?.engines.find((e) => e.engine_id === id)?.supported_languages ?? [];
  }

  /** TTS-DEFAULT-ENGINE-2400: the fixed engine and language rows. */
  private ttsRows() {
    const t = ttt().setting;
    const ro = !isApi() || !this.canEdit;
    const engine = this.value(TTS_ENGINE_KEY);
    const language = this.value(TTS_LANGUAGE_KEY);
    const list = this.engines?.engines ?? [];
    const known = this.enginesState === 'ready';
    const missing = known && !!engine && !list.some((e) => e.engine_id === engine);
    const def = list.find((e) => e.engine_id === systemDefaultEngine(this.engines));
    const engineOptions: Array<[string, string]> = [
      ['', t.systemDefault],
      ...list.map((e): [string, string] => [e.engine_id, e.name]),
    ];
    if (engine && !list.some((e) => e.engine_id === engine)) engineOptions.push([engine, known ? tfill(t.missingOption, { engine }) : engine]);
    const langs = this.engineLanguages(engine);
    const languageOptions: Array<[string, string]> = [['', t.languageAuto], ...langs.map((l): [string, string] => [l, `${languageName(l)} · ${l}`])];
    if (language && !langs.includes(language)) languageOptions.push([language, known && langs.length ? tfill(t.missingLanguageOption, { language }) : language]);
    const hint = ro
      ? html`<span class="muted">${t.engineText}</span>`
      : missing
        ? html`<span class="msg warn" role="status" data-tts-fixed-missing><sw-icon name="warning" size=${13}></sw-icon>${tfill(t.missing, { engine })}</span>`
        : this.enginesState === 'unavailable'
          ? html`<span class="muted" role="status" data-tts-fixed-list="unavailable">${t.listUnavailable}</span>`
          : known && !list.length
            ? html`<span class="muted" role="status" data-tts-fixed-list="empty">${t.noEngines}</span>`
            : html`<span class="muted">${this.enginesState === 'loading' ? t.loading : t.engineText}</span>`;
    // the 240 px control keeps the owner's short wording; which engine "the system default" is right now is said under the label
    const now = !engine && def ? html`<span class="muted" data-tts-fixed-default-now>${tfill(t.systemDefaultNow, { name: def.name })}</span>` : nothing;
    return html`<div class="row" data-access-display-tts-engine><span class="lbl">${t.engine}${hint}${now}</span>
        ${this.select(TTS_ENGINE_KEY, engineOptions)}</div>
      ${langs.length || language
        ? html`<div class="row" data-access-display-tts-language><span class="lbl">${t.language}<span class="muted">${t.languageText}</span></span>
            ${this.select(TTS_LANGUAGE_KEY, languageOptions)}</div>`
        : nothing}`;
  }

  /** The draft as the server takes it: the talk limit as a number; null while it is not a whole number in the range. */
  private payload(): Partial<ProductSettings> | null {
    const out: Record<string, unknown> = { ...this.draft };
    if (TALK_MAX_KEY in out) {
      const n = talkMaxInput(String(out[TALK_MAX_KEY]));
      if (n === null) return null;
      out[TALK_MAX_KEY] = n;
    }
    return out as Partial<ProductSettings>;
  }

  private async save(): Promise<void> {
    if (!Object.keys(this.draft).length || this.busy) return;
    const body = this.payload();
    if (!body) return;
    this.busy = true;
    this.error = '';
    try {
      const r = await patchSettings(body);
      this.saved = this.read(r.settings);
      this.capsStrict = r.settings[CAPS_KEY] === 'off';
      this.akxOn = r.settings[AKUVOX_KEY] === 'on';
      this.draft = {};
      invalidateSettings();
      this.message = pt('dispSaved');
      if (this.show !== 'announce') void this.loadReadiness();
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  /** STATION-CAPS-SETTING-2600: the switch is for a system administrator who may change settings (the server checks again); the static
   * preview draws it read-only. */
  private capsShown(): boolean {
    return !isApi() || (this.canEdit && systemAdminOf(session.me));
  }

  /** STATION-CAPS-SETTING-2600: save the switch at once, this key alone; the switch follows the server's answer. */
  private async flipCaps(strict: boolean): Promise<void> {
    if (!isApi() || !this.capsShown() || this.capsBusy || strict === this.capsStrict) return;
    this.capsBusy = true;
    this.capsMessage = '';
    this.capsError = '';
    try {
      const r = await patchSettings({ [CAPS_KEY]: strict ? 'off' : 'on' });
      this.capsStrict = r.settings[CAPS_KEY] === 'off';
      invalidateSettings();
      this.capsMessage = capsText().setting.saved;
    } catch (err) {
      this.capsError = `${capsText().setting.failed} · ${describeError(err)}`;
    } finally {
      this.capsBusy = false;
    }
  }

  /** AKUVOX-READONLY-2610: save the Akuvox write switch at once, this key alone (system administrator; the server audits every change). */
  private async flipAkuvox(on: boolean): Promise<void> {
    if (!isApi() || !this.capsShown() || this.akxBusy || on === this.akxOn) return;
    this.akxBusy = true;
    this.akxMessage = '';
    this.akxError = '';
    try {
      const r = await patchSettings({ [AKUVOX_KEY]: on ? 'on' : 'off' });
      this.akxOn = r.settings[AKUVOX_KEY] === 'on';
      invalidateSettings();
      this.akxMessage = capsText().setting.saved;
    } catch (err) {
      this.akxError = `${capsText().setting.failed} · ${describeError(err)}`;
    } finally {
      this.akxBusy = false;
    }
  }

  private akuvoxRow() {
    if (!this.capsShown()) return nothing;
    const t = capsText().akuvoxWrites;
    return html`<div class="row" data-access-display-akuvox>
      <span class="lbl">${t.label}<span class="muted">${t.text}</span><span class="muted" data-akuvox-warning>${t.warning}</span>
        ${this.akxMessage ? html`<span class="msg ok" role="status"><sw-icon name="check" size=${13}></sw-icon>${this.akxMessage}</span>` : nothing}
        ${this.akxError ? html`<span class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${this.akxError}</span>` : nothing}</span>
      <sw-toggle controlled labelHidden label=${t.label} data-set-akuvox-writes .checked=${this.akxOn} ?disabled=${!isApi() || this.akxBusy}
        @change=${(e: Event) => void this.flipAkuvox(toggled(e))}></sw-toggle>
    </div>`;
  }

  private capsRow() {
    if (!this.capsShown()) return nothing;
    const t = capsText().setting;
    return html`<div class="row" data-access-display-caps>
      <span class="lbl">${t.label}<span class="muted">${t.text}</span>
        ${this.capsMessage ? html`<span class="msg ok" role="status" data-access-display-caps-saved><sw-icon name="check" size=${13}></sw-icon>${this.capsMessage}</span>` : nothing}
        ${this.capsError ? html`<span class="msg err" role="alert" data-access-display-caps-error><sw-icon name="warning" size=${13}></sw-icon>${this.capsError}</span>` : nothing}</span>
      <sw-toggle controlled labelHidden label=${t.label} data-set-station-caps .checked=${this.capsStrict} ?disabled=${!isApi() || this.capsBusy}
        @change=${(e: Event) => void this.flipCaps(toggled(e))}></sw-toggle>
    </div>`;
  }

  private select(key: DisplayKey, options: Array<[string, string]>) {
    const ro = !isApi() || !this.canEdit;
    return html`<sw-field class="ctl"><select data-set-access-display=${key} ?disabled=${ro || this.busy} @change=${(e: Event) => this.set(key, (e.target as HTMLSelectElement).value)}>
      ${options.map(([v, label]) => html`<option value=${v} ?selected=${this.value(key) === v}>${label}</option>`)}
    </select></sw-field>`;
  }

  private talkMax() {
    const ro = !isApi() || !this.canEdit;
    const value = this.value(TALK_MAX_KEY);
    const bad = talkMaxInput(value) === null;
    return html`<div class="row" data-access-display-talk-max><span class="lbl">${pt('dispTalkMax')}</span>
      <sw-field class="ctl" hint=${bad ? pt('dispTalkMaxInvalid', { min: TALK_MAX_MIN_S, max: TALK_MAX_MAX_S }) : pt('dispTalkMaxUnit')}>
        <input type="number" inputmode="numeric" dir="ltr" min=${TALK_MAX_MIN_S} max=${TALK_MAX_MAX_S} step="1" data-set-access-display=${TALK_MAX_KEY}
          aria-label=${pt('dispTalkMax')} aria-invalid=${bad ? 'true' : 'false'} ?disabled=${ro || this.busy} .value=${value}
          @input=${(e: Event) => this.set(TALK_MAX_KEY, (e.target as HTMLInputElement).value)} />
      </sw-field></div>`;
  }

  /** WISKEY-TALK-DIAL-2382: the station media source (Arx / WisKey) and what WisKey mode still needs. */
  private sourceRow() {
    const t = smt().source;
    const line = this.readinessLine();
    return html`<div class="row" data-access-display-source>
      <span class="lbl">${t.label}${line ? html`<span class="muted" role="status" data-access-display-readiness=${line.state}>${line.text}</span>` : nothing}</span>
      ${this.select(STATION_MEDIA_PROVIDER_KEY, [['local', t.local], ['auto', t.auto]])}
    </div>`;
  }

  /** SETTINGS-INTERCOM-CARDS-2401: the card's title - the 2.40.0 one, or the announcements half's own. */
  private cardTitle(): string {
    return this.show === 'announce' ? sct().title.announce : pt('dispTitle');
  }

  /** SETTINGS-INTERCOM-CARDS-2401: the one-line summary of the SAVED values of this card's rows (the card's header in layout a). */
  summary(): string {
    const t = sct().sum;
    if (this.failed) return t.failed;
    const s = this.saved;
    if (!s) return t.loading;
    const dirty = Object.keys(this.draft).length > 0;
    if (this.show === 'announce') {
      const scope = s[POLICY_KEYS.announceScope] === 'station' ? pt('dispAnnounceStation') : pt('dispAnnounceScope');
      const engineId = s[TTS_ENGINE_KEY];
      const engine = engineId ? (this.engines?.engines.find((e) => e.engine_id === engineId)?.name ?? engineId) : '';
      return withUnsaved(announceSummary(scope, engine, phrasePreview(s[POLICY_KEYS.phrases]).shown), dirty);
    }
    const hint = s[POLICY_KEYS.callHint] === 'call' ? pt('dispCallHintCall') : pt('dispCallHintEveryone');
    const talk = s[POLICY_KEYS.talk] === 'hidden' ? pt('dispTalkHidden') : t.talkShown;
    const media = mediaOptions().find(([m]) => m === s[STATION_MEDIA_KEY])?.[1] ?? pt('dispMediaOff');
    return withUnsaved(displaySummary(hint, talk, media), dirty);
  }

  protected updated(): void {
    if (this.bare) emitFoldSummary(this, { card: this.show === 'announce' ? 'announce' : 'display', summary: this.summary(), present: true });
  }

  /** The stations screen display rows (the first half). */
  private displayRows() {
    return html`<div class="row"><span class="lbl">${pt('dispCallHint')}<span class="muted">${pt('dispCallHintText')}</span></span>
        ${this.select(POLICY_KEYS.callHint, [['everyone', pt('dispCallHintEveryone')], ['call', pt('dispCallHintCall')]])}</div>
      <div class="row"><span class="lbl">${pt('dispTalk')}<span class="muted">${pt('dispTalkText')}</span></span>
        ${this.select(POLICY_KEYS.talk, [['classic', pt('dispTalkClassic')], ['hidden', pt('dispTalkHidden')]])}</div>
      <div class="row" data-access-display-media><span class="lbl">${pt('dispMedia')}</span>
        ${this.select(STATION_MEDIA_KEY, mediaOptions())}</div>
      ${this.value(STATION_MEDIA_KEY) !== 'off' ? this.sourceRow() : nothing}
      ${this.value(STATION_MEDIA_KEY) === 'video_talk' ? this.talkMax() : nothing}
      ${this.value(STATION_MEDIA_KEY) !== 'off'
        ? html`<div class="row" data-access-display-listen><span class="lbl">${slt().setting.label}<span class="muted">${slt().setting.text}</span></span>
            ${this.select(STATION_LISTEN_KEY, [['off', slt().setting.off], ['on', slt().setting.on], ['probe', slt().setting.probe]])}</div>`
        : nothing}
      ${this.capsRow()}
      ${this.akuvoxRow()}`;
  }

  /** The announcement rows (the second half): the targets, the fixed engine and language, the quick phrases. */
  private announceRows(ro: boolean) {
    const phrases = this.value(POLICY_KEYS.phrases);
    const preview = phrasePreview(phrases);
    return html`<div class="row"><span class="lbl">${pt('dispAnnounce')}<span class="muted">${pt('dispAnnounceText')}</span></span>
        ${this.select(POLICY_KEYS.announceScope, [['scope', pt('dispAnnounceScope')], ['station', pt('dispAnnounceStation')]])}</div>
      ${this.ttsRows()}
      <div class="row stack"><span class="lbl">${pt('dispPhrases')}<span class="muted">${pt('dispPhrasesText', { n: MAX_PHRASES, len: MAX_PHRASE_LENGTH })}</span></span>
        <sw-field hint=${[preview.builtIn ? pt('dispPhrasesBuiltIn') : pt('dispPhrasesCount', { n: preview.shown }), preview.dropped ? pt('dispPhrasesDropped', { n: preview.dropped }) : ''].filter(Boolean).join(' · ')}>
          <textarea data-set-access-display=${POLICY_KEYS.phrases} aria-label=${pt('dispPhrases')} maxlength=${PHRASES_STORED_MAX} rows=${this.bare ? '3' : '5'} ?disabled=${ro || this.busy} .value=${phrases} @input=${(e: Event) => this.set(POLICY_KEYS.phrases, (e.target as HTMLTextAreaElement).value)}></textarea>
        </sw-field></div>`;
  }

  render() {
    const heading = this.bare ? '' : this.cardTitle();
    if (this.failed) {
      return html`<sw-card heading=${heading} data-access-display="error" data-access-display-show=${this.show}><div class="row"><span class="lbl">${this.failed}</span><sw-button size="lg" variant="ghost" icon="refresh" @click=${() => void this.load()}>${pt('dispRetry')}</sw-button></div></sw-card>`;
    }
    if (!this.saved) return html`<sw-card heading=${heading} data-access-display="loading" data-access-display-show=${this.show}><div class="row"><span class="lbl muted">${pt('dispLoading')}</span></div></sw-card>`;
    const ro = !isApi() || !this.canEdit;
    const dirty = Object.keys(this.draft).length > 0;
    const valid = talkMaxInput(this.value(TALK_MAX_KEY)) !== null;
    const sub = this.bare ? '' : this.show === 'announce' ? sct().announceSub : pt('dispSub');
    return html`<sw-card heading=${heading} subheading=${sub} data-access-display="ready" data-access-display-settled=${this.settled() ? 'true' : 'false'} data-access-display-show=${this.show}>
      ${this.show !== 'announce' ? this.displayRows() : nothing}
      ${this.show !== 'display' ? this.announceRows(ro) : nothing}
      ${ro
        ? html`<div class="muted" data-access-display-readonly>${isApi() ? pt('dispReadOnly') : ''}</div>`
        : html`<div class="foot">
            <sw-button variant="primary" icon="check" data-save-access-display ?disabled=${!dirty || !valid || this.busy} @click=${() => void this.save()}>${pt('dispSave')}</sw-button>
            ${this.message ? html`<span class="msg ok" role="status"><sw-icon name="check" size=${13}></sw-icon>${this.message}</span>` : nothing}
            ${this.error ? html`<span class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${this.error}</span>` : nothing}
          </div>`}
    </sw-card>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'system-access-display': SystemAccessDisplay;
  }
}
