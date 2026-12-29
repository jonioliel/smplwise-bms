import { localeFor } from '../i18n/locale';
import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-card';
import '../components/sw-button';
import { toggled } from '../components/sw-toggle';
import '../components/sw-state-panel';
import '../components/sw-icon';
import '../components/sw-table';
import type { TableColumn } from '../components/sw-table';
import './system-announce-templates';
import {
  ANNOUNCE_CATEGORIES, ANNOUNCE_LANGS, ANNOUNCE_QUIET_MODES, ANNOUNCE_SCREEN_RANGE, ANNOUNCE_TRANSLATE_TARGETS, announceAreas, announceConfig, announcePutConfig, announceSpeak, announceTest,
  type AnnounceArea, type AnnounceConfigAnswer, type AnnounceConfigPatch, type AnnounceQuietMode, type AnnounceSpeaker,
} from '../api/announcements';
import { describeError } from '../api/client';
import { can, isApi, insideOnly } from '../api/session';
import { SkinController } from '../design/skin';
import { bubbleChrome } from '../styles/bubble-chrome';
import { announceLang, announceText, announceUiLang } from '../i18n/announce';
import { clampScreenNumber, patchScreen, screenTargets, type ScreenNumberField } from '../announce/model';
import { dateInputLang } from '../api/day-format';
import { applyAnnounceHidden } from '../shell/nav';
import '../components/sw-field';

const flash = (ms = 3000) => new Promise((r) => setTimeout(r, ms));
/** POLISH4-WP8: the load-failure panel's heading and retry key (the error itself is the hint); the tab's four languages */
const LOAD_FAILED: Record<string, string> = { he: 'לא הצלחנו לקרוא את הגדרות ההכרזות', en: 'The announcement settings could not be read', ru: 'Не удалось загрузить настройки объявлений', ar: 'تعذّر تحميل إعدادات الإعلانات' }; // i18n-keep: the Hebrew side of a four-language table
const RETRY: Record<string, string> = { he: 'נסו שוב', en: 'Try again', ru: 'Повторить', ar: 'حاول مرة أخرى' }; // i18n-keep: the Hebrew side of a four-language table

type HistoryRow = AnnounceConfigAnswer['history'][number];
/** CR-CMP2-TABLES-REST-2470 (owner N10 / N21): an attempt's outcome in the shared status tones - spoken ok, failed bad, held back warn,
 * still on its way info, cancelled neutral */
const HISTORY_TONE: Record<string, string> = { sent: 'ok', failed: 'bad', limited: 'warn', refused: 'warn', pending: 'info', queued: 'info' };
/** CR-CMP2-TABLES-REST-2470: the last attempts on the shared table - when, source, the text (one line, its full text the cell's title), the
 * outcome chip. The phone row (< 600 px) is "when · [outcome]" over the source, the text under it. */
const historyColumns = (t: ReturnType<typeof announceText>): TableColumn<HistoryRow>[] => [
  { key: 'at', label: t.colWhen, card: 'title', render: (h) => html`<span class="num">${new Intl.DateTimeFormat(localeFor(announceLang()), { dateStyle: 'short', timeStyle: 'short' }).format(new Date(h.at))}</span>` },
  { key: 'source', label: t.colSource, kind: 'muted', card: 'meta', render: (h) => t.src[h.source] ?? h.source },
  { key: 'message', label: t.colText, kind: 'truncate', card: 'show', cellTitle: (h) => h.message, render: (h) => h.message },
  { key: 'status', label: t.colStatus, kind: 'status', card: 'badge', render: (h) => html`<span class="chip" data-tone=${HISTORY_TONE[h.status] ?? nothing}>${t.status[h.status] ?? h.status}</span>` },
];

/**
 * MU2 הגדרות › מולטימדיה › "הכרזות קוליות" (administrator, `system.configure`; local network only): the switch, the speech engine, the language,
 * the per-minute limit, the speakers allowed to announce (nothing is allowed by default) with a test button on every row, a small
 * "announce now" row for people holding `media.announce`, and the last attempts (a person, a rule or a test). Every change is saved at once and
 * audited server-side (`media.announce.config`). Management lives here only: no operator screen carries a hint or a badge for it.
 */
@customElement('system-announcements')
export class SystemAnnouncements extends LitElement {
  readonly bubbleSkin = new SkinController(this);
  @state() private phase: 'loading' | 'ready' | 'error' | 'forbidden' | 'local' = 'loading';
  @state() private err = '';
  @state() private data: AnnounceConfigAnswer | null = null;
  @state() private areas: AnnounceArea[] = [];
  @state() private saved = '';
  @state() private busy = '';
  @state() private room = '';
  @state() private text = '';
  @state() private vol = '';

  static styles = [bubbleChrome, css`
    :host { display: block; }
    .stack { display: flex; flex-direction: column; gap: 14px; }
    .row { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 10px 0; border-block-end: 1px solid var(--sw-border); flex-wrap: wrap; }
    .row:last-child { border-block-end: 0; }
    .lbl { display: flex; flex-direction: column; gap: 2px; min-inline-size: 0; font-size: var(--sw-fs-md); font-weight: var(--sw-fw-medium); }
    .muted { font-size: var(--sw-fs-xs); color: var(--sw-text-3); font-weight: var(--sw-fw-regular); }
    /* CR-CMP2-SELECTS-2450 (owner N10): the selects sit in sw-field (the shared field look); the inputs keep this rule */
    input[type='text'], input[type='number'], input[type='time'] {
      box-sizing: border-box; min-block-size: 36px; padding-inline: 10px; border: 1px solid var(--sw-border-strong); border-radius: var(--sw-r-sm);
      background: var(--sw-surface); color: var(--sw-text); font: inherit; font-size: var(--sw-fs-sm); max-inline-size: 100%;
    }
    input[type='text'] { inline-size: 260px; }
    input[data-ltr] { direction: ltr; text-align: start; }
    sw-field > select { min-block-size: 36px; } /* the row's inputs are 36 px: the field keeps the row even */
    input[type='number'], input[type='time'] { inline-size: 90px; }
    .grow { flex: 1; min-inline-size: 200px; inline-size: auto; }
    .inl { display: inline-flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .area { font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-medium); color: var(--sw-text-2); padding-block: 10px 2px; }
    .pick { display: inline-flex; align-items: center; gap: 8px; }
    /* POLISH4-WP8 (D17): every change saves at once, so the "saved" line is the only answer - it is a status pill that stays at the bottom
       of the view while the long page scrolls (it used to sit after the last card, out of sight); success and error in their soft fills */
    .ok { position: sticky; inset-block-end: var(--sw-s-2); z-index: 3; align-self: center; display: inline-flex; align-items: center; gap: 6px;
      padding: 6px 14px; border-radius: var(--sw-r-pill); background: var(--sw-success-soft); color: var(--sw-success-text); font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-medium); box-shadow: var(--sw-shadow-2); }
    .err { padding: 10px 12px; border-radius: var(--sw-r-md); background: var(--sw-danger-soft); color: var(--sw-danger-text); font-size: var(--sw-fs-sm); }
    /* CR-CMP2-TABLES-REST-2470 (owner N10): the history is the shared table inside its card - no second card, never wider than the card,
       the text cut at the old 280 px */
    sw-table[data-announce-history] { --sw-table-min: 0; --sw-table-trunc: 280px; --sw-table-cell-pad: 8px 10px; }
    label.pick { cursor: pointer; }
    label.pick input { inline-size: 18px; block-size: 18px; margin: 0; accent-color: var(--sw-accent); }
    input:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: 1px; }
    @media (pointer: coarse) {
      input[type='text'], input[type='number'], input[type='time'], sw-field > select, label.pick { min-block-size: 44px; }
    }
    @media (max-width: 600px) { input[type='text'] { inline-size: 100%; } }
    /* the phone: a row's controls take the full width under their label (the history rows are the shared table's phone rows) */
    @media (max-width: 767px) {
      .row > .inl { inline-size: 100%; }
      .row > .inl > sw-field { flex: 1 1 140px; min-inline-size: 0; }
    }
  `];

  connectedCallback() {
    super.connectedCallback();
    void this.load();
  }

  private async load() {
    if (!isApi()) {
      this.phase = 'ready';
      return;
    }
    // the server has no such rule for announcements: the screen keeps to the inside, with the settings of the screens (backend inside_only.py)
    if (insideOnly('cast_settings')) {
      this.phase = 'local';
      return;
    }
    if (!can('system.configure')) {
      this.phase = 'forbidden';
      return;
    }
    this.phase = 'loading';
    this.err = '';
    try {
      this.data = await announceConfig();
      await this.readAreas();
      this.phase = 'ready';
    } catch (err) {
      this.err = describeError(err);
      this.phase = 'error';
    }
  }

  private note(msg: string) {
    this.saved = msg;
    void flash().then(() => {
      if (this.saved === msg) this.saved = '';
    });
  }

  /* ANNOUNCE-CARD-SAVE-2800: every change saves at once, so a second one often comes while the first is on its way. They go one after the other, and a
   * change of a list is worked out at its turn, from the answer of the one before it: no answer takes back a later choice. The last one draws the
   * screen. A change that was not saved, or got no answer in time, does not hold the others. */
  private line: Promise<void> = Promise.resolve();
  private waiting = 0;
  private answer: AnnounceConfigAnswer | null = null; // the last one, while others wait
  private kept = 0;
  private lost = '';

  /** null = nothing new was read. */
  private inLine(ask: (now: AnnounceConfigAnswer) => Promise<AnnounceConfigAnswer | null>): Promise<void> {
    this.waiting += 1;
    this.line = this.line.then(async () => {
      try {
        const now = this.answer ?? this.data;
        if (now) this.answer = (await ask(now)) ?? this.answer;
      } catch (err) {
        this.lost ||= describeError(err);
      }
      this.waiting -= 1;
      if (!this.waiting) await this.settle();
    }).catch((err: unknown) => {
      this.err = describeError(err); // the line goes on whatever happened
    });
    return this.line;
  }

  private save(change: AnnounceConfigPatch | ((now: AnnounceConfigAnswer) => AnnounceConfigPatch)): Promise<void> {
    if (!this.waiting) this.err = '';
    return this.inLine(async (now) => {
      const next = await announcePutConfig(typeof change === 'function' ? change(now) : change);
      this.kept += 1;
      return next;
    });
  }

  private async settle() {
    const { answer, kept, lost } = this;
    this.answer = null;
    this.kept = 0;
    this.lost = '';
    if (answer) this.data = answer;
    if (answer && kept) applyAnnounceHidden(answer.config.enabled); // FIX2200: the הכרזות tab follows the switch at once
    if (lost) {
      await this.load(); // what is stored, in every field
      this.err = kept ? `${lost.replace(/\.?$/, '.')} ${announceText().othersSaved}` : lost;
    } else if (kept) {
      try {
        await this.readAreas();
        this.note(announceText().saved);
      } catch (err) {
        this.err = describeError(err);
      }
    }
  }

  private async readAreas() {
    this.areas = can('media.announce') ? (await announceAreas()).areas : [];
    if (!this.areas.some((a) => a.area_id === this.room)) this.room = this.areas[0]?.area_id ?? '';
  }

  private toggleSpeaker(s: AnnounceSpeaker, on: boolean) {
    void this.save(({ config }) => ({ devices: on ? [...new Set([...config.devices, s.key])] : config.devices.filter((k) => k !== s.key) }));
  }

  private pct(e: Event): number | null {
    const v = (e.target as HTMLInputElement).value.trim();
    return v === '' ? null : Number(v);
  }

  /** The ticked ones after the box of `x` was changed: the canonical order, never empty (the last one stays, and its box is ticked again). */
  private ticked<T extends string>(all: readonly T[], x: T, e: Event): (cur: readonly T[]) => T[] {
    const box = e.target as HTMLInputElement;
    const on = box.checked;
    return (cur) => {
      const next = all.filter((y) => (y === x ? on : cur.includes(y)));
      if (next.length) return next;
      box.checked = true;
      return [...cur];
    };
  }

  private routeAreas(): { id: string; name: string }[] {
    const seen = new Map<string, string>();
    for (const s of this.data?.speakers ?? []) if (s.allowed && s.area_id) seen.set(s.area_id, [s.floor_name, s.area_name].filter(Boolean).join(' · ') || s.area_id);
    return [...seen].map(([id, name]) => ({ id, name }));
  }

  private extraCards(t: ReturnType<typeof announceText>, cf: AnnounceConfigAnswer['config']) {
    const q = cf.quiet;
    const n = cf.notify;
    const rooms = this.routeAreas();
    return html`
      <sw-card heading=${t.quiet} data-announce-quiet>
        <div class="row"><span class="lbl">${t.quietEnabled}<span class="muted">${t.quietHint}</span></span>
          <sw-toggle controlled label=${t.quietEnabled} labelHidden .checked=${q.enabled} data-announce-quiet-enabled @change=${(e: CustomEvent<{ checked: boolean }>) => void this.save({ quiet: { enabled: e.detail.checked } })}></sw-toggle></div>
        <div class="row"><span class="lbl">${t.from}</span>
          <input type="time" lang=${dateInputLang()} data-announce-quiet-from .value=${q.from} @change=${(e: Event) => void this.save({ quiet: { from: (e.target as HTMLInputElement).value } })} /></div>
        <div class="row"><span class="lbl">${t.to}</span>
          <input type="time" lang=${dateInputLang()} data-announce-quiet-to .value=${q.to} @change=${(e: Event) => void this.save({ quiet: { to: (e.target as HTMLInputElement).value } })} /></div>
        <div class="row"><span class="lbl">${t.mode}</span>
          <sw-field><select data-announce-quiet-mode aria-label=${t.mode} @change=${(e: Event) => void this.save({ quiet: { mode: (e.target as HTMLSelectElement).value as AnnounceQuietMode } })}>
            ${ANNOUNCE_QUIET_MODES.map((m) => html`<option value=${m} ?selected=${q.mode === m}>${{ suppress: t.modeSuppress, lower: t.modeLower, queue: t.modeQueue, allow: t.modeAllow }[m]}</option>`)}</select></sw-field></div>
        ${q.mode === 'lower' ? html`<div class="row"><span class="lbl">${t.nightVolume}</span>
          <input type="number" min="0" max="100" data-announce-night-volume .value=${q.night_volume === null ? '' : String(q.night_volume)} @change=${(e: Event) => void this.save({ quiet: { night_volume: this.pct(e) } })} /></div>` : nothing}
      </sw-card>
      <sw-card heading=${t.routing} data-announce-routing>
        <div class="row"><span class="lbl">${t.routingEnabled}<span class="muted">${t.routingHint}</span></span>
          <sw-toggle controlled label=${t.routingEnabled} labelHidden .checked=${n.enabled} data-announce-routing-enabled @change=${(e: CustomEvent<{ checked: boolean }>) => void this.save({ notify: { enabled: e.detail.checked } })}></sw-toggle></div>
        <div class="row"><span class="lbl">${t.routingRoom}</span>
          <sw-field><select data-announce-routing-room aria-label=${t.routingRoom} @change=${(e: Event) => void this.save({ notify: { scope: 'area', ref: (e.target as HTMLSelectElement).value } })}>
            <option value="" ?selected=${!rooms.some((r) => r.id === n.ref)}>${t.routingNone}</option>
            ${rooms.map((r) => html`<option value=${r.id} ?selected=${n.scope === 'area' && r.id === n.ref}>${r.name}</option>`)}</select></sw-field></div>
        <div class="row"><span class="lbl">${t.minSeverity}</span>
          <sw-field><select data-announce-routing-severity aria-label=${t.minSeverity} @change=${(e: Event) => void this.save({ notify: { min_severity: (e.target as HTMLSelectElement).value as 'info' | 'alert' | 'critical' } })}>
            ${(['info', 'alert', 'critical'] as const).map((s) => html`<option value=${s} ?selected=${n.min_severity === s}>${t.severity[s]}</option>`)}</select></sw-field></div>
        <div class="row"><span class="lbl">${t.categories}</span>
          <span class="inl">${ANNOUNCE_CATEGORIES.map((c) => html`<label class="pick"><input type="checkbox" data-announce-routing-category=${c} .checked=${n.categories.includes(c)}
            @change=${(e: Event) => { const on = (e.target as HTMLInputElement).checked; void this.save(({ config }) => ({ notify: { categories: ANNOUNCE_CATEGORIES.filter((x) => (x === c ? on : config.notify.categories.includes(x))) } })); }} />${t.category[c]}</label>`)}</span></div>
      </sw-card>`;
  }

  private screenAreas(): { id: string; name: string }[] {
    const seen = new Map<string, string>();
    for (const s of this.data?.speakers ?? []) if (s.area_id) seen.set(s.area_id, [s.floor_name, s.area_name].filter(Boolean).join(' · ') || s.area_id);
    for (const o of this.data?.screen_options?.screens ?? []) if (o.area_id && !seen.has(o.area_id)) seen.set(o.area_id, o.area_id);
    return [...seen].map(([id, name]) => ({ id, name }));
  }

  private screenNumber(field: ScreenNumberField, e: Event) {
    const v = clampScreenNumber(field, (e.target as HTMLInputElement).value);
    if (v === null) return;
    void this.save({ screens: { [field]: v } });
  }

  /** ANNOUNCEB-295 (stage B): the screens card - the switch, the defaults and times, and the screens allowed to show the text (a display board or a wall display, its room, the media screen it stands for). */
  private screensCard(t: ReturnType<typeof announceText>, d: AnnounceConfigAnswer) {
    const sc = d.config.screens ?? { enabled: false, default_on: true, seconds: 30, critical_seconds: 180, poll_s: 5, targets: [] };
    const opts = d.screen_options?.screens ?? [];
    const devices = d.screen_options?.devices ?? [];
    const rooms = this.screenAreas();
    const apply = (key: string, patch: Parameters<typeof patchScreen>[2]) => void this.save((now) => ({ screens: { targets: screenTargets(patchScreen(now.screen_options?.screens ?? [], key, patch)) } }));
    return html`<sw-card heading=${t.screens} subheading=${t.screensHint} data-announce-screens>
      <div class="row"><span class="lbl">${t.screensEnabled}<span class="muted">${t.screensEnabledHint}</span></span>
        <sw-toggle controlled label=${t.screensEnabled} labelHidden .checked=${sc.enabled} data-announce-screens-enabled @change=${(e: CustomEvent<{ checked: boolean }>) => void this.save({ screens: { enabled: e.detail.checked } })}></sw-toggle></div>
      <div class="row"><span class="lbl">${t.screensDefault}</span>
        <sw-toggle controlled label=${t.screensDefault} labelHidden .checked=${sc.default_on} data-announce-screens-default @change=${(e: CustomEvent<{ checked: boolean }>) => void this.save({ screens: { default_on: e.detail.checked } })}></sw-toggle></div>
      <div class="row"><span class="lbl">${t.screensSeconds}</span>
        <input type="number" min=${ANNOUNCE_SCREEN_RANGE.seconds[0]} max=${ANNOUNCE_SCREEN_RANGE.seconds[1]} data-announce-screens-seconds aria-label=${t.screensSeconds} .value=${String(sc.seconds)} @change=${(e: Event) => this.screenNumber('seconds', e)} /></div>
      <div class="row"><span class="lbl">${t.screensCriticalSeconds}</span>
        <input type="number" min=${ANNOUNCE_SCREEN_RANGE.critical_seconds[0]} max=${ANNOUNCE_SCREEN_RANGE.critical_seconds[1]} data-announce-screens-critical aria-label=${t.screensCriticalSeconds} .value=${String(sc.critical_seconds)} @change=${(e: Event) => this.screenNumber('critical_seconds', e)} /></div>
      <div class="row"><span class="lbl">${t.screensPoll}</span>
        <input type="number" min=${ANNOUNCE_SCREEN_RANGE.poll_s[0]} max=${ANNOUNCE_SCREEN_RANGE.poll_s[1]} data-announce-screens-poll aria-label=${t.screensPoll} .value=${String(sc.poll_s)} @change=${(e: Event) => this.screenNumber('poll_s', e)} /></div>
      ${sc.critical_close_s !== undefined ? html`<div class="row"><span class="lbl">${t.screensCriticalClose}</span>
        <input type="number" step="1" inputmode="numeric" min=${ANNOUNCE_SCREEN_RANGE.critical_close_s[0]} max=${ANNOUNCE_SCREEN_RANGE.critical_close_s[1]} data-announce-screens-critical-close aria-label=${t.screensCriticalClose} .value=${String(sc.critical_close_s)} @change=${(e: Event) => this.screenNumber('critical_close_s', e)} /></div>` : nothing}
      <div class="area">${t.screensList}</div>
      ${opts.length ? opts.map((o) => html`<div class="row" data-announce-screen=${o.key}>
        <label class="pick"><sw-toggle controlled size="sm" labelHidden in-label label=${o.name} .checked=${o.allowed} data-announce-screen-allow @change=${(e: Event) => apply(o.key, { allowed: toggled(e) })}></sw-toggle>${o.name}
          <span class="muted">${o.kind === 'board' ? t.screensKindBoard : t.screensKindWall}</span></label>
        <span class="inl">
          <sw-field><select data-announce-screen-area aria-label=${t.screensArea} ?disabled=${!o.allowed} @change=${(e: Event) => apply(o.key, { area_id: (e.target as HTMLSelectElement).value || null })}>
            <option value="" ?selected=${!o.area_id}>${t.screensNoArea}</option>
            ${rooms.map((r) => html`<option value=${r.id} ?selected=${r.id === o.area_id}>${r.name}</option>`)}</select></sw-field>
          <sw-field><select data-announce-screen-device aria-label=${t.screensDevice} ?disabled=${!o.allowed} @change=${(e: Event) => apply(o.key, { device_key: (e.target as HTMLSelectElement).value || null })}>
            <option value="" ?selected=${!o.device_key}>${t.screensNoDevice}</option>
            ${devices.map((x) => html`<option value=${x.key} ?selected=${x.key === o.device_key}>${x.name}</option>`)}</select></sw-field>
        </span></div>`) : html`<div class="muted" data-announce-screens-none>${t.screensNone}</div>`}
    </sw-card>`;
  }

  /** ANNOUNCE-297 (stage C): the automatic translation card - OFF by default; the text goes to an external provider, so switching it on needs the
   * owner's approval recorded first (who and when are kept and audited); the provider key lives in Settings > Connections > Secrets, never here. */
  private translateCard(t: ReturnType<typeof announceText>, d: AnnounceConfigAnswer) {
    const tc = d.config.translate;
    if (!tc) return nothing;
    const approved = !!tc.approval && tc.approval.provider === tc.provider;
    const when = tc.approval ? new Intl.DateTimeFormat(localeFor(announceLang()), { dateStyle: 'short', timeStyle: 'short' }).format(new Date(tc.approval.at)) : '';
    return html`<sw-card heading=${t.translateCard} subheading=${t.translateHint} data-announce-translate-card>
      <div class="row"><span class="lbl">${t.translateProvider}</span>
        <sw-field><select data-announce-translate-provider aria-label=${t.translateProvider} @change=${(e: Event) => { const provider = (e.target as HTMLSelectElement).value; void this.save(({ config }) => ({ translate: { provider, ...(config.translate?.enabled ? { enabled: false } : {}) } })); }}>
          <option value="off" ?selected=${tc.provider === 'off'}>${t.translateProviderOff}</option>
          <option value="google" ?selected=${tc.provider === 'google'}>${t.translateProviderGoogle}</option>
          <option value="cloud" ?selected=${tc.provider === 'cloud'}>${t.translateProviderCloud}</option></select></sw-field></div>
      <div class="row"><span class="lbl">${t.translateApprove}${approved ? html`<span class="muted" data-announce-translate-approved>${t.translateApprovedBy} ${tc.approval?.by ?? '—'} · ${when}</span>` : html`<span class="muted">${t.translateNotApproved}</span>`}</span>
        <sw-button size="sm" data-announce-translate-approve ?disabled=${tc.provider === 'off' || approved} @click=${() => void this.save({ translate: { approve: true } })}>${t.translateApproveAction}</sw-button></div>
      <div class="row"><span class="lbl">${t.translateEnabled}${tc.provider === 'cloud' ? html`<span class="muted" data-announce-translate-key>${tc.key_set ? t.cloudKeySet : t.cloudKeyMissing}</span>` : nothing}</span>
        <sw-toggle controlled label=${t.translateEnabled} labelHidden .checked=${tc.enabled} ?disabled=${!approved && !tc.enabled} data-announce-translate-enabled @change=${(e: CustomEvent<{ checked: boolean }>) => void this.save({ translate: { enabled: e.detail.checked } })}></sw-toggle></div>
      <div class="row"><span class="lbl">${t.translateTargets}</span>
        <span class="inl">${ANNOUNCE_TRANSLATE_TARGETS.map((l) => html`<label class="pick"><input type="checkbox" data-announce-translate-target=${l} .checked=${tc.targets.includes(l)}
          @change=${(e: Event) => { const next = this.ticked(ANNOUNCE_TRANSLATE_TARGETS, l, e); void this.save(({ config }) => ({ translate: { targets: next(config.translate?.targets ?? []) } })); }} />${t.langName[l]}</label>`)}</span></div>
    </sw-card>`;
  }

  private async run(id: string, fn: () => Promise<unknown>) {
    this.busy = id;
    this.err = '';
    try {
      await fn();
      this.note(announceText().sent);
    } catch (err) {
      this.err = describeError(err);
    } finally {
      this.busy = '';
    }
    await this.inLine(() => announceConfig().catch(() => null)); // the history; when it was not read, the next load shows it
  }

  private speakerRows(t: ReturnType<typeof announceText>) {
    const list = this.data?.speakers ?? [];
    if (!list.length) return html`<div class="muted" data-announce-none>${t.none}</div>`;
    const groups = new Map<string, AnnounceSpeaker[]>();
    for (const s of list) {
      const k = [s.floor_name, s.area_name].filter(Boolean).join(' · ') || t.noRoom;
      groups.set(k, [...(groups.get(k) ?? []), s]);
    }
    const on = !!this.data?.config.enabled && !!this.data?.config.engine;
    return html`${[...groups].map(([k, rows]) => html`<div class="area">${k}</div>${rows.map((s) => html`
      <div class="row" data-announce-speaker=${s.key}>
        <label class="pick"><sw-toggle controlled size="sm" labelHidden in-label label=${s.name} .checked=${s.allowed} data-announce-allow @change=${(e: Event) => this.toggleSpeaker(s, toggled(e))}></sw-toggle>${s.name}</label>
        <sw-button size="sm" data-announce-test ?disabled=${!s.allowed || !on || this.busy !== ''} @click=${() => void this.run(`t:${s.key}`, () => announceTest({ scope: 'device', ref: s.key, language: announceLang() }))}>${t.testAction}</sw-button>
      </div>`)}`)}`;
  }

  render() {
    const t = announceText();
    if (this.phase === 'forbidden') return html`<sw-state-panel state="forbidden" heading=${t.forbidden}></sw-state-panel>`;
    if (this.phase === 'local') return html`<sw-state-panel icon="bell" state="empty" heading=${t.local}></sw-state-panel>`;
    if (this.phase === 'loading') return html`<sw-state-panel state="loading"></sw-state-panel>`;
    if (this.phase === 'error') return html`<sw-state-panel state="error" heading=${LOAD_FAILED[announceUiLang()] ?? LOAD_FAILED.he} hint=${this.err} actionLabel=${RETRY[announceUiLang()] ?? RETRY.he} data-announce-load-error @action=${() => void this.load()}></sw-state-panel>`;
    const d = this.data;
    if (!d) return html`<sw-state-panel icon="bell" state="empty" heading=${t.none}></sw-state-panel>`;
    const cf = d.config;
    return html`<div class="stack" data-announce>
      ${this.err ? html`<div class="err" role="alert">${this.err}</div>` : nothing}
      <sw-card heading=${t.general}>
        <div class="row"><span class="lbl">${t.enabled}<span class="muted">${t.enabledHint}</span></span>
          <sw-toggle controlled label=${t.enabled} labelHidden .checked=${cf.enabled} data-announce-enabled @change=${(e: CustomEvent<{ checked: boolean }>) => void this.save({ enabled: e.detail.checked })}></sw-toggle></div>
        <div class="row"><span class="lbl">${t.engine}<span class="muted">${t.engineHint}</span>${(d.engine_info ?? []).some((x) => x.entity_id === cf.engine && x.cloud) ? html`<span class="muted" data-announce-cloud-warn>${t.engineCloudWarn}</span>` : nothing}</span>
          <sw-field><select data-ltr data-announce-engine aria-label=${t.engine} @change=${(e: Event) => void this.save({ engine: (e.target as HTMLSelectElement).value })}>
            <option value="" ?selected=${cf.engine === ''}>—</option>
            ${[...new Set([...d.engines, ...(cf.engine ? [cf.engine] : [])])].map((x) => html`<option value=${x} ?selected=${x === cf.engine}>${(d.engine_info ?? []).find((i) => i.entity_id === x)?.name ?? x}</option>`)}</select></sw-field></div>
        <div class="row"><span class="lbl">${t.emergencyLangs}</span>
          <span class="inl">${ANNOUNCE_LANGS.map((l) => html`<label class="pick"><input type="checkbox" data-announce-emergency-lang=${l} .checked=${(cf.emergency_languages ?? []).includes(l)}
            @change=${(e: Event) => { const next = this.ticked(ANNOUNCE_LANGS, l, e); void this.save(({ config }) => ({ emergency_languages: next(config.emergency_languages ?? []) })); }} />${t.langName[l]}</label>`)}</span></div>
        <div class="row"><span class="lbl">${t.language}</span>
          <input type="text" data-ltr data-announce-language style="inline-size:100px" .value=${cf.language} @change=${(e: Event) => void this.save({ language: (e.target as HTMLInputElement).value.trim() })} /></div>
        <div class="row"><span class="lbl">${t.limit}</span>
          <input type="number" min="1" max="30" data-announce-limit .value=${String(cf.max_per_minute)} @change=${(e: Event) => void this.save({ max_per_minute: Number((e.target as HTMLInputElement).value) })} /></div>
        <div class="row"><span class="lbl">${t.volume}<span class="muted">${t.volumeHint}</span></span>
          <input type="number" min="0" max="100" data-announce-volume .value=${cf.volume === null ? '' : String(cf.volume)} @change=${(e: Event) => void this.save({ volume: this.pct(e) })} /></div>
        <div class="row"><span class="lbl">${t.pause}<span class="muted">${t.pauseHint}</span></span>
          <sw-toggle controlled label=${t.pause} labelHidden .checked=${cf.pause_music} data-announce-pause @change=${(e: CustomEvent<{ checked: boolean }>) => void this.save({ pause_music: e.detail.checked })}></sw-toggle></div>
      </sw-card>
      ${this.extraCards(t, cf)}
      ${this.screensCard(t, d)}
      ${this.translateCard(t, d)}
      <system-announce-templates .templates=${d.templates ?? []} @saved=${(e: CustomEvent<{ templates: AnnounceConfigAnswer['templates'] }>) => { void this.inLine(async (now) => ({ ...now, templates: e.detail.templates })); this.note(announceText().saved); }}></system-announce-templates>
      <sw-card heading=${t.speakers} subheading=${t.speakersHint}>${this.speakerRows(t)}</sw-card>
      ${this.areas.length ? html`<sw-card heading=${t.say} data-announce-now>
        <div class="row">
          <span class="inl"><sw-field><select data-announce-room @change=${(e: Event) => (this.room = (e.target as HTMLSelectElement).value)} aria-label=${t.room}>${this.areas.map((a) => html`<option value=${a.area_id} ?selected=${a.area_id === this.room}>${[a.floor_name, a.name].filter(Boolean).join(' · ')}</option>`)}</select></sw-field>
          <input type="text" class="grow" maxlength=${cf.max_text} data-announce-text aria-label=${t.text} .value=${this.text} @input=${(e: Event) => (this.text = (e.target as HTMLInputElement).value)} />
          <input type="number" min="0" max="100" data-announce-send-volume aria-label=${t.volume} placeholder="%" .value=${this.vol} @input=${(e: Event) => (this.vol = (e.target as HTMLInputElement).value)} /></span>
          <sw-button size="sm" variant="primary" icon="check" data-announce-send ?disabled=${!this.text.trim() || !this.room || this.busy !== ''}
            @click=${() => void this.run('send', async () => { await announceSpeak({ scope: 'area', ref: this.room, text: this.text, ...(this.vol.trim() === '' ? {} : { volume: Number(this.vol) }) }); this.text = ''; })}>${t.send}</sw-button>
        </div></sw-card>` : nothing}
      <sw-card heading=${t.history}>
        <sw-table bare static-rows data-announce-history .columns=${historyColumns(t) as unknown as TableColumn[]} .rows=${d.history as unknown as Record<string, unknown>[]}
          .rowAttrs=${(h: Record<string, unknown>) => ({ 'data-announce-row': String(h.id), 'data-status': String(h.status) })}><div slot="empty" class="muted" data-announce-empty>${t.empty}</div></sw-table>
      </sw-card>
      ${this.saved ? html`<div class="ok" role="status"><sw-icon name="check" size="16"></sw-icon>${this.saved}</div>` : nothing}
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'system-announcements': SystemAnnouncements;
  }
}
