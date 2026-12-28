import { html, css, nothing, type ReactiveController, type ReactiveControllerHost } from 'lit';
import '../components/sw-toggle';
import '../components/sw-button';
import { ALARM_HE, climateRange, climateWord, HVAC_HE, isDimmable, type DeviceRow } from '../api/devices';
import { stateLabel } from '../api/ha';
import { debouncedCommand, pendingVisible, PENDING_VISIBLE_MS, powerReached, runCommand, supersede, warmCommandChannel, type CommandOptions, type CommandState } from '../api/device-commands';
import { bidi, ltrNum } from '../i18n/bidi';
import { can } from '../api/session';
import { deniedNote } from './lock-reason';
import { tr } from '../i18n/msg/devices';
import { t } from '../i18n/he';

/**
 * CR-007 single-entity controls, shared by the area screen (devices-area.ts) and the overview tiles' panel
 * (devices-tiles-panel.ts) so both behave exactly alike: the same action envelope (api/device-commands.ts - optimistic,
 * confirmed by the state Home Assistant reports, rolled back on timeout), the same "one gesture to arm, one tap to
 * confirm" for cover movement (CR-007 §7.8), the same honest status line (§7.9). Moved here unchanged from the area
 * screen (slice 2 / 4); the lock control is new (the panel's "מנעולים" tile): lock is one tap, unlock opens the
 * screen's own confirmation first and is sent with the confirmation grant - the server still requires door.unlock.
 *
 * A "key" is `${entityId}:${control}`; each control supersedes only its own kind.
 */

/** The modes the add-on's allow-list accepts (services/ha_bridge.HVAC_MODES); the menu shows the entity's own
 * hvac_modes that are among them - never a mode the entity does not report. */
const HVAC_SELECTABLE = ['off', 'heat', 'cool', 'heat_cool', 'auto', 'dry', 'fan_only'];
// P6 item 7's PRESET_HE moved to api/devices.ts with the fan / swing maps (POLISH-LEFTOVERS-2341): climateWord() is display only -
// every option's value and every command below still carries the device's raw value.
/** How long a "one gesture to arm, one tap to confirm" control stays armed (cover open / close / position: attention
 * risk in the allow-list, services/ha_bridge.py - a confirmation is required, but a modal is overkill for a card). */
export const ARM_MS = 4000;
/** ... and not sooner: the second tap of a double tap is the same gesture as the first (the call controls' rule, wiskey-stations-logic.ts). */
const ARM_MIN_MS = 500;
/** DOOR-RESULT-2630: how long a door opening's result line stays under the row (an unknown outcome longer: check on site first). */
const DOOR_SHOWN_MS = 8000;
const DOOR_UNKNOWN_SHOWN_MS = 30_000;

/** A robot vacuum's states in words (the same words the activity feed uses, device-activity-logic.ts STATE_HE). */
const VACUUM_HE: Record<string, string> = { docked: tr('בעגינה'), cleaning: tr('מנקה'), paused: tr('מושהה'), returning: tr('חוזר לעגינה'), idle: tr('ממתין'), error: tr('תקלה'), unavailable: tr('לא זמין'), unknown: tr('לא ידוע') };

/** CARD1: the domains the switches card lists read-only - their controls live in the activity window's equipment card. */
export const EQUIPMENT_DOMAINS = new Set(['vacuum', 'valve', 'water_heater']);

export function deg(n: number | null | undefined, unit = '°'): string {
  return n === null || n === undefined ? '—' : `${ltrNum(Number.isInteger(n) ? n : n.toFixed(1))}${unit}`;
}

/** The read-only label of a row in words: "דולק · 50%", "פתוח · 70%", "נעול", "23.5 °C" ... (api/ha stateLabel's rules). */
export function rowLabel(r: DeviceRow): string {
  if (r.state === 'unavailable' || !r.available) return tr('לא זמין');
  if (r.domain === 'light') return r.active ? (r.brightness_pct !== null && r.brightness_pct !== undefined ? `${tr('דולק')} · ${ltrNum(r.brightness_pct)}%` : tr('דולק')) : tr('כבוי');
  if (r.domain === 'cover') {
    const s = r.state === 'open' ? tr('פתוח') : r.state === 'closed' ? t('deviceCard.valveClosed') : r.state === 'opening' ? tr('נפתח…') : r.state === 'closing' ? tr('נסגר…') : (r.state ?? tr('לא ידוע'));
    return r.position !== null && r.position !== undefined && !r.moving ? `${s} · ${ltrNum(r.position)}%` : s;
  }
  if (r.domain === 'climate') return r.hvac_mode ? (HVAC_HE[r.hvac_mode] ?? r.hvac_mode) : tr('לא ידוע');
  if (r.domain === 'alarm_control_panel') return ALARM_HE[r.state ?? ''] ?? r.state ?? tr('לא ידוע');
  if (r.domain === 'media_player') return r.state === 'playing' ? tr('מנגן') : r.state === 'paused' ? tr('מושהה') : r.state === 'idle' ? tr('דולק · ללא תוכן') : r.state === 'on' ? tr('דולק') : r.state === 'standby' ? tr('המתנה') : r.state === 'off' ? tr('כבוי') : (r.state ?? tr('לא ידוע'));
  if (r.domain === 'fan') return r.active ? (r.percentage !== null && r.percentage !== undefined ? `${tr('פועל')} · ${ltrNum(r.percentage)}%` : tr('פועל')) : tr('כבוי');
  if (r.domain === 'humidifier') return r.active ? tr('פועל') : tr('כבוי');
  // CARD1: the equipment listed with the switches (the activity window holds the controls)
  if (r.domain === 'vacuum') return VACUUM_HE[r.state ?? ''] ?? r.state ?? tr('לא ידוע');
  if (r.domain === 'valve') {
    const s = r.state === 'open' ? tr('פתוח') : r.state === 'closed' ? t('deviceCard.valveClosed') : r.state === 'opening' ? tr('נפתח…') : r.state === 'closing' ? tr('נסגר…') : (r.state ?? tr('לא ידוע'));
    return r.position !== null && r.position !== undefined && !r.moving && r.position > 0 && r.position < 100 ? `${s} · ${ltrNum(r.position)}%` : s;
  }
  if (r.domain === 'water_heater') return r.active ? (r.target_temperature !== null && r.target_temperature !== undefined ? `${tr('פועל')} · ${tr('יעד {t}', { t: `${ltrNum(r.target_temperature)}°` })}` : tr('פועל')) : tr('כבוי');
  return stateLabel({ domain: r.domain, state: r.state, unit: r.unit ?? null, device_class: r.device_class, attributes: {} });
}

/** The styles of the controls and their status line (include in the host's static styles). */
export const deviceControlStyles = css`
  .tile.pending,
  .row.pending {
    opacity: 0.7;
  }
  .tile sw-toggle {
    margin-inline-start: auto;
  }
  input[type='range'].ctl-range {
    grid-column: 1 / -1;
    inline-size: 100%;
    accent-color: var(--sw-accent);
    block-size: 20px;
    margin: 2px 0;
  }
  .tile input[type='range'].ctl-range {
    margin-top: 4px;
  }
  .ctl-row {
    grid-column: 1 / -1;
    display: flex;
    align-items: center;
    gap: var(--sw-s-1h);
    flex-wrap: wrap;
  }
  /* DEVICES-POLISH-2331: a cover's tilt is a second movement of the same device - its row reads as its own group */
  .ctl-row[data-control='cover-tilt'] {
    padding-block-start: var(--sw-s-2);
    border-block-start: 1px dashed var(--sw-border);
  }
  .ctl-val {
    font-size: var(--sw-fs-sm);
    font-weight: var(--sw-fw-medium);
    min-inline-size: 4ch;
    text-align: center;
    font-variant-numeric: tabular-nums;
  }
  /* DEVICES-POLISH-2331: a mode menu is one of the row's controls - the small button's height, radius, border, lift and type
     (sw-button size sm), so minus / value / plus, the menus and the buttons sit on one line as one family */
  .ctl-select {
    font: inherit;
    font-size: var(--sw-fs-xs);
    font-weight: var(--sw-fw-medium);
    min-block-size: var(--sw-ctl-h-sm);
    max-inline-size: 100%;
    border-radius: var(--sw-r-xs);
    border: 1px solid var(--sw-border-strong);
    background: var(--sw-surface);
    color: var(--sw-text);
    box-shadow: var(--sw-shadow-1);
    padding-block: 0;
    padding-inline: var(--sw-s-2) var(--sw-s-1);
    cursor: pointer;
    transition: background var(--sw-t-hover) var(--sw-ease-color), border-color var(--sw-t-hover) var(--sw-ease-color);
  }
  @media (hover: hover) and (pointer: fine) {
    .ctl-select:hover:not(:disabled) {
      background: var(--sw-surface-2);
    }
  }
  .ctl-select:disabled {
    opacity: 0.55;
    cursor: default;
  }
  .rollback-note,
  .cmd-status {
    grid-column: 1 / -1;
    font-size: var(--sw-fs-xs);
    display: flex;
    align-items: center;
    gap: var(--sw-s-1h);
  }
  .rollback-note {
    color: var(--sw-danger-text);
  }
  .cmd-status.pending {
    color: var(--sw-text);
    background: var(--sw-warning-soft);
    border-radius: var(--sw-r-sm);
    padding: 2px var(--sw-s-1h);
    font-weight: var(--sw-fw-medium);
  }
  .cmd-status.pending .dot {
    flex: none;
    inline-size: 8px;
    block-size: 8px;
    border-radius: 50%;
    background: var(--sw-warning);
    animation: sw-cmd-pulse 1s ease-in-out infinite;
  }
  .cmd-status.sent {
    color: var(--sw-text-2);
  }
  .cmd-status.confirmed {
    color: var(--sw-text-2);
  }
  .cmd-status.confirmed::before {
    content: '';
    flex: none;
    inline-size: 8px;
    block-size: 8px;
    border-radius: 50%;
    background: var(--sw-success);
  }
  @keyframes sw-cmd-pulse {
    50% {
      opacity: 0.3;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .cmd-status.pending .dot {
      animation: none;
    }
  }
  .tile .rollback-note,
  .tile .cmd-status {
    white-space: normal;
  }
  /* DOOR-RESULT-2630: a door opening's result in the stations screen's tones - a success line (never "opened"), amber when the outcome is
     not known, red for a refusal with its reason */
  .cmd-status.door.ok,
  .cmd-status.door.info {
    color: var(--sw-text-2);
  }
  .cmd-status.door.warn {
    color: var(--sw-text);
    background: var(--sw-warning-soft);
    border-radius: var(--sw-r-sm);
    padding: 2px var(--sw-s-1h);
    font-weight: var(--sw-fw-medium);
  }
  .cmd-status.door.err {
    color: var(--sw-danger-text);
  }
  .ctl-note {
    font-size: var(--sw-fs-xs);
    color: var(--sw-text-3);
    white-space: normal;
    max-inline-size: 26em;
  }
  /* UNLOCK-REASON-2370: the door-map link beside a "door not mapped" note (system administrators only) */
  .ctl-link {
    color: var(--sw-accent-text, var(--sw-accent));
    text-decoration: underline;
    text-underline-offset: 2px;
    white-space: nowrap;
    display: inline-flex;
    align-items: center;
    min-block-size: 24px;
  }
  @media (pointer: coarse) {
    .ctl-link {
      min-block-size: 44px;
    }
  }
`;

export class DeviceControls implements ReactiveController {
  /** One control's command state per key (`entityId:control` - power, brightness, position, temp, mode, fan, mute,
   * playpause, lock; each independent so a slider drag never supersedes a button tap on the same entity). */
  commands: Record<string, CommandState<unknown>> = {};
  /** A cover movement control (open / close / position) armed by a first gesture, expiring if no confirming tap comes. */
  armed: Record<string, number> = {};
  /** A cover position dragged but not yet confirmed (per `entityId:position`): shown on the slider only, never sent. */
  drafts: Record<string, number> = {};
  private debouncedRaw = debouncedCommand<number>();
  /** BUILDING-SCOPE-CONTROL-2351: the building whose view these controls are in (the tiles' panel inside one building of a multi-building
   * site) - every command names it, so the server refuses a device of another building. '' = every command exactly as before. */
  building = '';

  private scoped(opts: CommandOptions): CommandOptions {
    return this.building ? { ...opts, building: this.building } : opts;
  }

  /** runCommand with this view's building (see `building`). */
  private run<T>(key: string, domain: string, entityId: string, actionId: string, args: Record<string, unknown>, optimistic: T, onUpdate: (s: CommandState<T>) => void, opts: CommandOptions = {}): Promise<void> {
    return runCommand(key, domain, entityId, actionId, args, optimistic, onUpdate, this.scoped(opts));
  }

  private debouncedRange(key: string, domain: string, entityId: string, actionId: string, args: Record<string, unknown>, optimistic: number, onUpdate: (s: CommandState<number>) => void, opts: CommandOptions = {}): void {
    this.debouncedRaw(key, domain, entityId, actionId, args, optimistic, onUpdate, this.scoped(opts));
  }

  /** onSettle: called when a command ends (confirmed, sent or rolled back) - a screen whose caller may not receive
   * the state push (no entity.state.read) refetches then, so the row's reported state still follows. */
  constructor(private host: ReactiveControllerHost, private onSettle?: () => void) {
    host.addController(this);
  }

  hostConnected() {
    warmCommandChannel(); // LAT1: the push a toggle confirms on is already flowing at the first tap
  }

  private changed() {
    this.host.requestUpdate();
  }

  setCmd = (key: string, s: CommandState<unknown>) => {
    this.commands = { ...this.commands, [key]: s };
    this.changed();
    // LAT1: a command still pending at PENDING_VISIBLE_MS is shown as such (the line, the dimmed row) - one more render then
    if (s.phase === 'pending') window.setTimeout(() => this.commands[key] === s && this.changed(), Math.max(0, (s.since ?? Date.now()) + PENDING_VISIBLE_MS - Date.now()) + 10);
    if (s.phase !== 'pending') this.onSettle?.();
    // DOOR-RESULT-2630: a door's result stays long enough to be read (an unknown outcome longest: someone should check on site)
    if (s.door) window.setTimeout(() => this.clearCmd(key, s), s.door.tone === 'warn' ? DOOR_UNKNOWN_SHOWN_MS : DOOR_SHOWN_MS);
    else if (s.phase === 'confirmed' || s.phase === 'sent') window.setTimeout(() => this.clearCmd(key, s), 2500);
    else if (s.phase === 'rolled_back') window.setTimeout(() => this.clearCmd(key, s), 4000);
  };

  /** Only clears the slot if nothing newer took it over in the meantime (a superseded rollback must not erase a
   * fresher pending/confirmed state the user already triggered again). */
  private clearCmd(key: string, was: CommandState<unknown>) {
    if (this.commands[key] === was) {
      const next = { ...this.commands };
      delete next[key];
      this.commands = next;
      this.changed();
    }
  }

  entityCommands(entityId: string): CommandState<unknown>[] {
    return Object.entries(this.commands)
      .filter(([k]) => k.startsWith(`${entityId}:`))
      .map(([, v]) => v);
  }

  rowPending(entityId: string): boolean {
    return this.entityCommands(entityId).some((v) => v.phase === 'pending');
  }

  /** LAT1: pending long enough to SHOW it (a slow device): the dimmed row, the "awaiting confirmation" line. An instant
   * switch confirms before PENDING_VISIBLE_MS and never flashes them. rowPending stays the guard of the controls. */
  rowPendingVisible(entityId: string): boolean {
    return this.entityCommands(entityId).some((v) => pendingVisible(v));
  }

  /** LAT1: whether the row shows "on" - the target of its power command while that is pending or just confirmed (the
   * tile's colour and state word follow the tap at once; a rollback restores what Home Assistant reported). */
  shownActive(r: Pick<DeviceRow, 'entity_id' | 'active'>): boolean {
    return this.live<boolean>(r.entity_id, 'power') ?? r.active;
  }

  /** LAT1: the row as the screen shows it - with the target of its power command while that is pending or just confirmed
   * (state word, colour, `active`), the reported row otherwise. A rollback restores the reported row by itself. */
  shownRow<T extends { entity_id: string; active: boolean; state: string | null; domain: string; brightness_pct?: number | null }>(r: T): T {
    const target = this.live<boolean>(r.entity_id, 'power');
    if (target === undefined || target === r.active || r.state === 'unavailable') return r;
    return { ...r, active: target, state: target ? 'on' : 'off', brightness_pct: target ? (r.brightness_pct ?? null) : null };
  }

  /** The value a control shows: the target while its command is pending (or just confirmed, until the refetch lands),
   * otherwise the real one. Only controls read this - the row's own text always shows what HA last reported. */
  live<T>(entityId: string, control: string): T | undefined {
    const c = this.commands[`${entityId}:${control}`] as CommandState<T> | undefined;
    return c && (c.phase === 'pending' || c.phase === 'confirmed') ? c.optimistic : undefined;
  }

  /** The visible command line under a row: "ממתין לאישור" while pending (never the target as the row's fact), "נשלח"
   * for an action with nothing observable, "אושר" once HA reported the effect, the rollback reason otherwise. */
  renderCmdStatus(entityId: string) {
    const all = this.entityCommands(entityId);
    const pick = (p: CommandState<unknown>['phase']) => all.find((c) => c.phase === p);
    const pending = all.find((c) => pendingVisible(c));
    if (pending) return html`<div class="cmd-status pending" data-cmd-status="pending" role="status"><span class="dot"></span>${tr('ממתין לאישור')}${pending.label ? ` · ${pending.label}` : ''}</div>`;
    const door = all.find((c) => c.door && c.phase !== 'pending')?.door; // DOOR-RESULT-2630
    // review 2630 M1: `relay_not_restored` was sent (and accepted) - amber, but not a rollback
    if (door) return html`<div class="cmd-status door ${door.tone}" data-cmd-status=${door.tone === 'ok' || door.tone === 'info' || door.outcome === 'relay_not_restored' ? 'sent' : 'rolled_back'} data-door-outcome=${door.outcome} role="status">${door.text}</div>`;
    const rolled = pick('rolled_back');
    if (rolled) return html`<div class="rollback-note" data-rollback data-cmd-status="rolled_back" role="status">${rolled.label ? `${rolled.label}: ` : ''}${rolled.note}</div>`;
    const sent = pick('sent');
    if (sent) return html`<div class="cmd-status sent" data-cmd-status="sent" role="status">${tr('נשלח')}${sent.label ? ` · ${sent.label}` : ''} · ${tr('אין דיווח מצב שמאשר את הביצוע')}</div>`;
    const confirmed = pick('confirmed');
    if (confirmed) return html`<div class="cmd-status confirmed" data-cmd-status="confirmed" role="status">${tr('אושר')}${confirmed.label ? ` · ${confirmed.label}` : ''}</div>`;
    return nothing;
  }

  isArmed(key: string): boolean {
    const exp = this.armed[key];
    return !!exp && exp > Date.now();
  }

  disarm(key: string) {
    const next = { ...this.armed };
    delete next[key];
    this.armed = next;
    if (key in this.drafts) {
      const d = { ...this.drafts };
      delete d[key];
      this.drafts = d;
    }
    this.changed();
  }

  private readonly armedAt = new Map<string, number>();

  arm(key: string) {
    this.armedAt.set(key, performance.now());
    this.armed = { ...this.armed, [key]: Date.now() + ARM_MS };
    this.changed();
    window.setTimeout(() => {
      if (this.armed[key] && this.armed[key] <= Date.now()) this.disarm(key);
    }, ARM_MS + 50);
  }

  /** First tap arms a sensitive button (shows "לאשר?" for ARM_MS); the second tap within the window runs it. OPERATE-ONCE-2850: not sooner
   * than ARM_MIN_MS. */
  tapArmed(key: string, run: () => void) {
    if (this.isArmed(key)) {
      if (performance.now() - (this.armedAt.get(key) ?? 0) < ARM_MIN_MS) return;
      this.disarm(key);
      run();
      return;
    }
    this.arm(key);
  }

  private setDraft(key: string, v: number) {
    this.drafts = { ...this.drafts, [key]: v };
    this.changed();
  }

  renderPowerToggle(r: DeviceRow) {
    const checked = this.shownActive(r);
    const change = (ev: Event) => {
      ev.stopPropagation();
      // LAT1: never disabled while pending - a second tap is a new command that supersedes the first (last value wins)
      this.power(r, (ev as CustomEvent<{ checked: boolean }>).detail?.checked ?? !checked);
    };
    return html`<sw-toggle data-control="power" .checked=${checked} ?data-pending=${this.rowPendingVisible(r.entity_id)} label=${bidi(r.name)} labelHidden @click=${(e: Event) => e.stopPropagation()} @change=${change}></sw-toggle>`;
  }

  renderBrightnessSlider(r: DeviceRow) {
    if (!isDimmable(r)) return nothing; // SWITCH-LIGHT-DIMMER-2331: the one gate, also behind every caller's own check
    const key = `${r.entity_id}:brightness`;
    const value = this.live<number>(r.entity_id, 'brightness') ?? r.brightness_pct ?? 100;
    const onInput = (ev: Event) => {
      const pct = Number((ev.target as HTMLInputElement).value);
      this.debouncedRange(key, 'light', r.entity_id, 'light.turn_on', { brightness_pct: pct }, pct, (s) => this.setCmd(key, s), { label: tr('בהירות {n}%', { n: pct }) });
    };
    return html`<input type="range" class="ctl-range" data-control="brightness" min="1" max="100" .value=${String(value)} @input=${onInput} @click=${(e: Event) => e.stopPropagation()} aria-label=${`${tr('בהירות')} · ${r.name}`} />`;
  }

  /** Cover movement - open, close or a position - is one physical action whichever control starts it (coordinator
   * ruling, CR-007 s7): all three are "attention" in the allow-list, so each arms on the first gesture (a tap, or
   * the slider's release) and runs on the confirming tap, with confirmation_grant sent. Stop is never gated or
   * disabled: it must work exactly while something moves. */
  renderCoverControls(r: DeviceRow) {
    const entityId = r.entity_id;
    const openKey = `${entityId}:open`;
    const closeKey = `${entityId}:close`;
    const stopKey = `${entityId}:stop`;
    const posKey = `${entityId}:position`;
    const moving = [openKey, closeKey, posKey].some((k) => this.commands[k]?.phase === 'pending');
    const move = (key: string, actionId: string, args: Record<string, unknown>, target: unknown, label: string) =>
      void this.run(key, 'cover', entityId, actionId, args, target, (s) => this.setCmd(key, s), { confirmed: true, label });
    const doOpen = () => this.tapArmed(openKey, () => move(openKey, 'cover.open_cover', {}, 'open', tr('פתיחה')));
    const doClose = () => this.tapArmed(closeKey, () => move(closeKey, 'cover.close_cover', {}, 'closed', tr('סגירה')));
    const doStop = () => {
      // Stop ends the movement: whatever open / close / position is still awaiting its confirmation is superseded at
      // once (its late outcome is dropped, no "not confirmed in time" note follows) and the controls come back now
      const next = { ...this.commands };
      for (const k of [openKey, closeKey, posKey]) {
        supersede(k);
        delete next[k];
        if (k in this.armed || k in this.drafts) this.disarm(k);
      }
      this.commands = next;
      this.changed();
      void this.run(stopKey, 'cover', entityId, 'cover.stop_cover', {}, 'stopped', (s) => this.setCmd(stopKey, s), { label: tr('עצירה') });
    };
    const draft = this.drafts[posKey];
    const armedPos = this.isArmed(posKey) && draft !== undefined;
    const posValue = draft ?? this.live<number>(entityId, 'position') ?? r.position ?? 0;
    const onPosInput = (ev: Event) => this.setDraft(posKey, Number((ev.target as HTMLInputElement).value)); // local only: nothing is sent while dragging
    const onPosRelease = (ev: Event) => {
      this.setDraft(posKey, Number((ev.target as HTMLInputElement).value));
      this.arm(posKey);
    };
    const confirmPos = () => {
      const pct = this.drafts[posKey];
      if (pct === undefined || !this.isArmed(posKey)) return;
      this.disarm(posKey);
      move(posKey, 'cover.set_cover_position', { position: pct }, pct, tr('מיקום {n}%', { n: pct }));
    };
    // CR-007 slice 4: tilt - open/close/stop/position, the same arm-then-confirm pattern (one physical movement
    // whichever control starts it), independent of the top position/open/close (a device may decouple the two axes)
    const openTiltKey = `${entityId}:open-tilt`;
    const closeTiltKey = `${entityId}:close-tilt`;
    const stopTiltKey = `${entityId}:stop-tilt`;
    const tiltPosKey = `${entityId}:tilt-position`;
    const tiltMoving = [openTiltKey, closeTiltKey, tiltPosKey].some((k) => this.commands[k]?.phase === 'pending');
    const moveTilt = (key: string, actionId: string, args: Record<string, unknown>, target: unknown, label: string) =>
      void this.run(key, 'cover', entityId, actionId, args, target, (s) => this.setCmd(key, s), { confirmed: true, label });
    const doOpenTilt = () => this.tapArmed(openTiltKey, () => moveTilt(openTiltKey, 'cover.open_cover_tilt', {}, 'open', tr('פתיחת הטיה')));
    const doCloseTilt = () => this.tapArmed(closeTiltKey, () => moveTilt(closeTiltKey, 'cover.close_cover_tilt', {}, 'closed', tr('סגירת הטיה')));
    const doStopTilt = () => {
      const next = { ...this.commands };
      for (const k of [openTiltKey, closeTiltKey, tiltPosKey]) {
        supersede(k);
        delete next[k];
        if (k in this.armed || k in this.drafts) this.disarm(k);
      }
      this.commands = next;
      this.changed();
      void this.run(stopTiltKey, 'cover', entityId, 'cover.stop_cover_tilt', {}, 'stopped', (s) => this.setCmd(stopTiltKey, s), { label: tr('עצירת הטיה') });
    };
    const tiltDraft = this.drafts[tiltPosKey];
    const armedTiltPos = this.isArmed(tiltPosKey) && tiltDraft !== undefined;
    const tiltValue = tiltDraft ?? this.live<number>(entityId, 'tilt-position') ?? r.tilt ?? 0;
    const onTiltInput = (ev: Event) => this.setDraft(tiltPosKey, Number((ev.target as HTMLInputElement).value));
    const onTiltRelease = (ev: Event) => {
      this.setDraft(tiltPosKey, Number((ev.target as HTMLInputElement).value));
      this.arm(tiltPosKey);
    };
    const confirmTiltPos = () => {
      const pct = this.drafts[tiltPosKey];
      if (pct === undefined || !this.isArmed(tiltPosKey)) return;
      this.disarm(tiltPosKey);
      moveTilt(tiltPosKey, 'cover.set_cover_tilt_position', { tilt_position: pct }, pct, tr('מיקום הטיה {n}%', { n: pct }));
    };
    return html`<div class="ctl-row" data-control="cover">
        <sw-button size="sm" variant=${this.isArmed(openKey) ? 'primary' : 'secondary'} ?disabled=${moving} data-control="open" @click=${doOpen}>${this.isArmed(openKey) ? tr('לאשר פתיחה?') : tr('פתיחה')}</sw-button>
        <sw-button size="sm" data-control="stop" @click=${doStop}>${tr('עצירה')}</sw-button>
        <sw-button size="sm" variant=${this.isArmed(closeKey) ? 'primary' : 'secondary'} ?disabled=${moving} data-control="close" @click=${doClose}>${this.isArmed(closeKey) ? tr('לאשר סגירה?') : tr('סגירה')}</sw-button>
        ${r.position !== null && r.position !== undefined
          ? html`<input type="range" class="ctl-range" data-control="position" min="0" max="100" ?disabled=${moving} .value=${String(posValue)} @input=${onPosInput} @change=${onPosRelease} aria-label=${tr('מיקום התריס')} />
              ${armedPos ? html`<sw-button size="sm" variant="primary" data-control="position-confirm" @click=${confirmPos}>${tr('לאשר מיקום {n}%?', { n: draft })}</sw-button>` : nothing}`
          : nothing}
      </div>
      ${r.tilt !== null && r.tilt !== undefined
        ? html`<div class="ctl-row" data-control="cover-tilt">
            <sw-button size="sm" variant=${this.isArmed(openTiltKey) ? 'primary' : 'secondary'} ?disabled=${tiltMoving} data-control="open-tilt" @click=${doOpenTilt}>${this.isArmed(openTiltKey) ? tr('לאשר פתיחת הטיה?') : tr('פתיחת הטיה')}</sw-button>
            <sw-button size="sm" data-control="stop-tilt" @click=${doStopTilt}>${tr('עצירת הטיה')}</sw-button>
            <sw-button size="sm" variant=${this.isArmed(closeTiltKey) ? 'primary' : 'secondary'} ?disabled=${tiltMoving} data-control="close-tilt" @click=${doCloseTilt}>${this.isArmed(closeTiltKey) ? tr('לאשר סגירת הטיה?') : tr('סגירת הטיה')}</sw-button>
            <input type="range" class="ctl-range" data-control="tilt-position" min="0" max="100" ?disabled=${tiltMoving} .value=${String(tiltValue)} @input=${onTiltInput} @change=${onTiltRelease} aria-label=${tr('מיקום הטיה')} />
            ${armedTiltPos ? html`<sw-button size="sm" variant="primary" data-control="tilt-position-confirm" @click=${confirmTiltPos}>${tr('לאשר הטיה {n}%?', { n: tiltDraft })}</sw-button>` : nothing}
          </div>`
        : nothing}`;
  }

  renderClimateControls(r: DeviceRow) {
    const entityId = r.entity_id;
    if (r.domain === 'climate') {
      const tempKey = `${entityId}:temp`;
      const { min, max, step } = climateRange(r);
      const reported = r.target_temperature;
      const target = this.live<number>(entityId, 'temp') ?? reported;
      const clamp = (n: number) => Math.min(max, Math.max(min, Math.round(n * 10) / 10));
      const setTemp = (next: number) => this.debouncedRange(tempKey, 'climate', entityId, 'climate.set_temperature', { temperature: next }, next, (s) => this.setCmd(tempKey, s), { label: tr('טמפרטורת יעד {n}°', { n: next }) });
      const modeKey = `${entityId}:mode`;
      const modePending = this.commands[modeKey]?.phase === 'pending';
      const modes = (r.hvac_modes ?? []).filter((m) => HVAC_SELECTABLE.includes(m));
      const mode = this.live<string>(entityId, 'mode') ?? r.hvac_mode ?? '';
      const changeMode = (ev: Event) => {
        const v = (ev.target as HTMLSelectElement).value;
        const label = tr('מצב {v}', { v: HVAC_HE[v] ?? v });
        if (v === 'off') void this.run(modeKey, 'climate', entityId, 'climate.turn_off', {}, 'off', (s) => this.setCmd(modeKey, s), { label });
        else void this.run(modeKey, 'climate', entityId, 'climate.set_hvac_mode', { hvac_mode: v }, v, (s) => this.setCmd(modeKey, s), { label });
      };
      const fanKey = `${entityId}:fan`;
      const fanPending = this.commands[fanKey]?.phase === 'pending';
      const fanModes = r.fan_modes ?? [];
      const fan = this.live<string>(entityId, 'fan') ?? r.fan_mode ?? '';
      const changeFan = (ev: Event) => {
        const v = (ev.target as HTMLSelectElement).value;
        if (v) void this.run(fanKey, 'climate', entityId, 'climate.set_fan_mode', { fan_mode: v }, v, (s) => this.setCmd(fanKey, s), { label: tr('מאוורר {v}', { v: climateWord('fan', v) }) });
      };
      // CR-007 slice 4: preset / swing - only the modes this entity itself reports
      const presetKey = `${entityId}:preset`;
      const presetPending = this.commands[presetKey]?.phase === 'pending';
      const presetModes = r.preset_modes ?? [];
      const preset = this.live<string>(entityId, 'preset') ?? r.preset_mode ?? '';
      const changePreset = (ev: Event) => {
        const v = (ev.target as HTMLSelectElement).value;
        if (v) void this.run(presetKey, 'climate', entityId, 'climate.set_preset_mode', { preset_mode: v }, v, (s) => this.setCmd(presetKey, s), { label: tr('מצב מוגדר {v}', { v: climateWord('preset', v) }) });
      };
      const swingKey = `${entityId}:swing`;
      const swingPending = this.commands[swingKey]?.phase === 'pending';
      const swingModes = r.swing_modes ?? [];
      const swing = this.live<string>(entityId, 'swing') ?? r.swing_mode ?? '';
      const changeSwing = (ev: Event) => {
        const v = (ev.target as HTMLSelectElement).value;
        if (v) void this.run(swingKey, 'climate', entityId, 'climate.set_swing_mode', { swing_mode: v }, v, (s) => this.setCmd(swingKey, s), { label: tr('נדנוד {v}', { v: climateWord('swing', v) }) });
      };
      // CR-007 slice 4: a climate entity's own target humidity (separate from a humidifier's) - only when it reports one
      const humKey = `${entityId}:humidity`;
      const humMin = r.min_humidity ?? 0;
      const humMax = r.max_humidity ?? 100;
      const humidity = this.live<number>(entityId, 'humidity') ?? r.target_humidity;
      const setHumidity = (next: number) => void this.run(humKey, 'climate', entityId, 'climate.set_humidity', { humidity: next }, next, (s) => this.setCmd(humKey, s), { label: tr('לחות יעד {n}%', { n: next }) });
      return html`<div class="ctl-row" data-control="climate">
        ${target !== null && target !== undefined
          ? html`<sw-button size="sm" iconOnly icon="minus" label=${tr('הורדת טמפרטורה')} data-control="temp-down" ?disabled=${target <= min} @click=${() => setTemp(clamp(target - step))}></sw-button>
              <span class="ctl-val" data-control="temp-value">${deg(target)}</span>
              <sw-button size="sm" iconOnly icon="plus" label=${tr('העלאת טמפרטורה')} data-control="temp-up" ?disabled=${target >= max} @click=${() => setTemp(clamp(target + step))}></sw-button>`
          : nothing}
        ${modes.length
          ? html`<select class="ctl-select" data-control="mode" aria-label=${tr('מצב פעולה')} ?disabled=${modePending} @change=${changeMode}>
              ${modes.includes(mode) ? nothing : html`<option value="" selected disabled>${HVAC_HE[mode] ?? (mode || tr('מצב'))}</option>`}
              ${modes.map((m) => html`<option value=${m} ?selected=${m === mode}>${HVAC_HE[m] ?? m}</option>`)}
            </select>`
          : nothing}
        ${fanModes.length
          ? html`<select class="ctl-select" data-control="fan-mode" aria-label=${tr('מצב מאוורר')} ?disabled=${fanPending} @change=${changeFan}>
              ${fanModes.includes(fan) ? nothing : html`<option value="" selected disabled>${climateWord('fan', fan) || tr('מאוורר')}</option>`}
              ${fanModes.map((m) => html`<option value=${m} ?selected=${m === fan}>${climateWord('fan', m)}</option>`)}
            </select>`
          : nothing}
        ${presetModes.length
          ? html`<select class="ctl-select" data-control="preset-mode" aria-label=${tr('מצב מוגדר מראש')} ?disabled=${presetPending} @change=${changePreset}>
              ${presetModes.includes(preset) ? nothing : html`<option value="" selected disabled>${climateWord('preset', preset) || tr('מצב מוגדר')}</option>`}
              ${presetModes.map((m) => html`<option value=${m} ?selected=${m === preset}>${climateWord('preset', m)}</option>`)}
            </select>`
          : nothing}
        ${swingModes.length
          ? html`<select class="ctl-select" data-control="swing-mode" aria-label=${tr('מצב נדנוד')} ?disabled=${swingPending} @change=${changeSwing}>
              ${swingModes.includes(swing) ? nothing : html`<option value="" selected disabled>${climateWord('swing', swing) || tr('נדנוד')}</option>`}
              ${swingModes.map((m) => html`<option value=${m} ?selected=${m === swing}>${climateWord('swing', m)}</option>`)}
            </select>`
          : nothing}
        ${humidity !== null && humidity !== undefined
          ? html`<sw-button size="sm" iconOnly icon="minus" label=${tr('הפחתת לחות יעד')} data-control="humidity-down" ?disabled=${humidity <= humMin} @click=${() => setHumidity(Math.max(humMin, humidity - 5))}></sw-button>
              <span class="ctl-val" data-control="humidity-value">${ltrNum(humidity)}%</span>
              <sw-button size="sm" iconOnly icon="plus" label=${tr('הגברת לחות יעד')} data-control="humidity-up" ?disabled=${humidity >= humMax} @click=${() => setHumidity(Math.min(humMax, humidity + 5))}></sw-button>`
          : nothing}
      </div>`;
    }
    if (r.domain === 'fan') {
      const pctKey = `${entityId}:percentage`;
      const value = this.live<number>(entityId, 'percentage') ?? r.percentage ?? 0;
      const setPct = (ev: Event) => {
        const v = Number((ev.target as HTMLInputElement).value);
        this.debouncedRange(pctKey, 'fan', entityId, 'fan.set_percentage', { percentage: v }, v, (s) => this.setCmd(pctKey, s), { label: tr('עוצמה {n}%', { n: v }) });
      };
      return html`<div class="ctl-row" data-control="fan">
        ${this.renderPowerToggle(r)}
        <input type="range" class="ctl-range" data-control="percentage" min="0" max="100" .value=${String(value)} @input=${setPct} aria-label=${tr('עוצמת מאוורר')} />
      </div>`;
    }
    // CR-007 slice 4: humidifier - its own mode list and target humidity (turn_on/off is not in the allow-list;
    // the row's own badge already shows on/off from the state HA reports)
    const modeKeyH = `${entityId}:mode`;
    const modePendingH = this.commands[modeKeyH]?.phase === 'pending';
    const modesH = r.available_modes ?? [];
    const modeH = this.live<string>(entityId, 'mode') ?? r.mode ?? '';
    const changeModeH = (ev: Event) => {
      const v = (ev.target as HTMLSelectElement).value;
      if (v) void this.run(modeKeyH, 'humidifier', entityId, 'humidifier.set_mode', { mode: v }, v, (s) => this.setCmd(modeKeyH, s), { label: tr('מצב {v}', { v: climateWord('hmode', v) }) });
    };
    const humKeyH = `${entityId}:humidity`;
    const humMinH = r.min_humidity ?? 0;
    const humMaxH = r.max_humidity ?? 100;
    const humidityH = this.live<number>(entityId, 'humidity') ?? r.target_humidity;
    const setHumidityH = (next: number) => void this.run(humKeyH, 'humidifier', entityId, 'humidifier.set_humidity', { humidity: next }, next, (s) => this.setCmd(humKeyH, s), { label: tr('לחות יעד {n}%', { n: next }) });
    return html`<div class="ctl-row" data-control="humidifier">
      ${modesH.length
        ? html`<select class="ctl-select" data-control="mode" aria-label=${tr('מצב לחות')} ?disabled=${modePendingH} @change=${changeModeH}>
            ${modesH.includes(modeH) ? nothing : html`<option value="" selected disabled>${climateWord('hmode', modeH) || tr('מצב')}</option>`}
            ${modesH.map((m) => html`<option value=${m} ?selected=${m === modeH}>${climateWord('hmode', m)}</option>`)}
          </select>`
        : nothing}
      ${humidityH !== null && humidityH !== undefined
        ? html`<sw-button size="sm" iconOnly icon="minus" label=${tr('הפחתת לחות יעד')} data-control="humidity-down" ?disabled=${humidityH <= humMinH} @click=${() => setHumidityH(Math.max(humMinH, humidityH - 5))}></sw-button>
            <span class="ctl-val" data-control="humidity-value">${ltrNum(humidityH)}%</span>
            <sw-button size="sm" iconOnly icon="plus" label=${tr('הגברת לחות יעד')} data-control="humidity-up" ?disabled=${humidityH >= humMaxH} @click=${() => setHumidityH(Math.min(humMaxH, humidityH + 5))}></sw-button>`
        : nothing}
    </div>`;
  }

  renderMediaControls(r: DeviceRow) {
    const entityId = r.entity_id;
    const muteKey = `${entityId}:mute`;
    const ppKey = `${entityId}:playpause`;
    const muted = this.live<boolean>(entityId, 'mute') ?? Boolean(r.muted);
    const toggleMute = () =>
      void this.run(muteKey, 'media_player', entityId, 'media_player.volume_mute', { is_volume_muted: !muted }, !muted, (s) => this.setCmd(muteKey, s), { label: muted ? tr('ביטול השתקה') : tr('השתקה') });
    const playing = (this.live<string>(entityId, 'playpause') ?? r.state) === 'playing';
    // media_play / media_pause (not play_pause): each has a state Home Assistant reports, so it can be confirmed
    const playPause = () =>
      void this.run(ppKey, 'media_player', entityId, playing ? 'media_player.media_pause' : 'media_player.media_play', {}, playing ? 'paused' : 'playing', (s) => this.setCmd(ppKey, s), { label: playing ? tr('השהיה') : tr('ניגון') });
    return html`<div class="ctl-row" data-control="media">
      ${this.renderPowerToggle(r)}
      <sw-button size="sm" icon=${playing ? 'pause' : 'play'} iconOnly label=${playing ? tr('השהה') : tr('נגן')} data-control="playpause" ?disabled=${this.commands[ppKey]?.phase === 'pending'} @click=${playPause}></sw-button>
      <sw-button size="sm" icon="volume" iconOnly label=${muted ? tr('בטל השתקה') : tr('השתקה')} data-control="mute" ?disabled=${this.commands[muteKey]?.phase === 'pending'} @click=${toggleMute}></sw-button>
    </div>`;
  }

  /** Lock (overview tiles' panel): "נעל" is one tap (routine in the allow-list); "פתח" never sends by itself - it asks
   * the screen to confirm (`onUnlock`, the screen's own dialog), and only `runUnlock` - called from that dialog's
   * confirm button - sends lock.unlock with the confirmation grant. Unlock is offered only when the server said this
   * caller holds door.unlock at the lock's scope (`can_unlock`); the action route checks both again. */
  renderLockControls(r: DeviceRow & { can_unlock?: boolean; unlock_reason?: string }, onUnlock: (r: DeviceRow) => void) {
    const key = `${r.entity_id}:lock`;
    const pending = this.commands[key]?.phase === 'pending';
    const locked = this.live<string>(r.entity_id, 'lock') ?? (r.locked ? 'locked' : r.state);
    const doLock = () => void this.run(key, 'lock', r.entity_id, 'lock.lock', {}, 'locked', (s) => this.setCmd(key, s), { label: tr('נעילה') });
    return html`<div class="ctl-row" data-control="lock">
      ${locked === 'locked'
        ? r.can_unlock
          ? html`<sw-button size="sm" icon="unlock" data-control="unlock" ?disabled=${pending} @click=${() => onUnlock(r)}>${tr('פתיחה…')}</sw-button>`
          : this.renderUnlockDenied(r)
        : html`<sw-button size="sm" icon="lock" data-control="lock" ?disabled=${pending} @click=${doLock}>${tr('נעילה')}</sw-button>
            ${r.can_unlock && locked !== 'unlocked' ? html`<sw-button size="sm" icon="unlock" data-control="unlock" ?disabled=${pending} @click=${() => onUnlock(r)}>${tr('פתיחה…')}</sw-button>` : nothing}`}
    </div>`;
  }

  /** UNLOCK-REASON-2370: the note shown instead of the open button - the server's reason in words (never "needs a separate permission" for
   * every refusal), with the door-map link only for a holder of system.configure. An older server (no reason) keeps the generic sentence. */
  private renderUnlockDenied(r: { can_unlock?: boolean; unlock_reason?: string }) {
    const n = deniedNote(r, can('system.configure'));
    return html`<span class="ctl-note" data-control="unlock-denied" data-unlock-reason=${r.unlock_reason ?? 'unknown'} title=${n.title}>${n.text}${n.link ? html` <a class="ctl-link" data-control="unlock-denied-link" href=${n.link.href}>${n.link.label}</a>` : nothing}</span>`;
  }

  /** The confirmed unlock: sent only from the screen's confirmation dialog, with the confirmation grant. */
  runUnlock(r: DeviceRow) {
    const key = `${r.entity_id}:lock`;
    void this.run(key, 'lock', r.entity_id, 'lock.unlock', {}, 'unlocked', (s) => this.setCmd(key, s), { confirmed: true, label: tr('פתיחה'), stationDoor: r.wiskey_door === true });
  }

  // ---------------------------------------------------------------- Bubble skin (phase C, 2026-10-02): the SAME commands, keys,
  // arm-then-confirm rule and status phases behind the pill rows and the sheets (devices-area-bubble.ts). Nothing new is sent
  // from there; these are the closures above as methods, so a pill and a classic row on the same entity stay in step.

  /** A short status for a pill's state line: pending / rolled back (with the reason); null when nothing is in flight. */
  pillStatus(entityId: string): { text: string; tone: 'pending' | 'bad' | 'ok' } | null {
    const all = this.entityCommands(entityId);
    const pending = all.find((c) => pendingVisible(c));
    if (pending) return { text: `${tr('ממתין לאישור')}${pending.label ? ` · ${pending.label}` : ''}`, tone: 'pending' };
    const door = all.find((c) => c.door && c.phase !== 'pending')?.door; // DOOR-RESULT-2630: amber for an unknown outcome, never "ok"
    if (door) return { text: door.text, tone: door.tone === 'ok' || door.tone === 'info' ? 'ok' : door.tone === 'warn' ? 'pending' : 'bad' };
    const rolled = all.find((c) => c.phase === 'rolled_back');
    if (rolled) return { text: rolled.note ?? tr('לא בוצע'), tone: 'bad' };
    const sent = all.find((c) => c.phase === 'sent');
    if (sent) return { text: `${tr('נשלח')}${sent.label ? ` · ${sent.label}` : ''}`, tone: 'ok' };
    return null;
  }

  power(r: DeviceRow, next: boolean) {
    const key = `${r.entity_id}:power`;
    const cur = this.commands[key];
    if (cur?.phase === 'pending' && cur.optimistic === next) return; // the same target already on its way: one command per intent
    const domain = ['light', 'input_boolean', 'media_player', 'fan'].includes(r.domain) ? r.domain : 'switch';
    // LAT1: confirmed by the entity's own push the moment it shows the new state (api/device-commands.ts)
    void this.run(key, r.domain, r.entity_id, `${domain}.${next ? 'turn_on' : 'turn_off'}`, {}, next, (s) => this.setCmd(key, s), { label: next ? tr('הדלקה') : tr('כיבוי'), reached: powerReached(r.domain, next) });
  }

  /** A light's brightness in percent (1..100 turns it on; 0 turns it off). */
  brightness(r: DeviceRow, pct: number) {
    const v = Math.max(0, Math.min(100, Math.round(pct)));
    if (v === 0) return this.power(r, false);
    if (!isDimmable(r)) return this.power(r, true); // SWITCH-LIGHT-DIMMER-2331: an on/off device never gets light.turn_on with a brightness
    const key = `${r.entity_id}:brightness`;
    this.debouncedRange(key, 'light', r.entity_id, 'light.turn_on', { brightness_pct: v }, v, (s) => this.setCmd(key, s), { label: tr('בהירות {n}%', { n: v }) });
  }

  private coverKey(r: DeviceRow, which: string, axis: 'position' | 'tilt'): string {
    const map: Record<string, string> = axis === 'tilt' ? { open: 'open-tilt', close: 'close-tilt', stop: 'stop-tilt', position: 'tilt-position' } : { open: 'open', close: 'close', stop: 'stop', position: 'position' };
    return `${r.entity_id}:${map[which]}`;
  }

  coverMoving(r: DeviceRow, axis: 'position' | 'tilt' = 'position'): boolean {
    return ['open', 'close', 'position'].some((w) => this.commands[this.coverKey(r, w, axis)]?.phase === 'pending');
  }

  coverArmed(r: DeviceRow, which: 'open' | 'close' | 'position', axis: 'position' | 'tilt' = 'position'): boolean {
    return this.isArmed(this.coverKey(r, which, axis));
  }

  /** Open / close arm on the first tap and run on the confirming tap; stop runs at once and supersedes what is in flight. */
  coverMove(r: DeviceRow, which: 'open' | 'close' | 'stop', axis: 'position' | 'tilt' = 'position') {
    const tilt = axis === 'tilt';
    const key = this.coverKey(r, which, axis);
    const run = (actionId: string, target: unknown, label: string, confirmed: boolean) =>
      void this.run(key, 'cover', r.entity_id, actionId, {}, target, (s) => this.setCmd(key, s), confirmed ? { confirmed: true, label } : { label });
    if (which === 'stop') {
      const next = { ...this.commands };
      for (const w of ['open', 'close', 'position'] as const) {
        const k = this.coverKey(r, w, axis);
        supersede(k);
        delete next[k];
        if (k in this.armed || k in this.drafts) this.disarm(k);
      }
      this.commands = next;
      this.changed();
      run(tilt ? 'cover.stop_cover_tilt' : 'cover.stop_cover', 'stopped', tilt ? tr('עצירת הטיה') : tr('עצירה'), false);
      return;
    }
    const open = which === 'open';
    this.tapArmed(key, () => run(tilt ? (open ? 'cover.open_cover_tilt' : 'cover.close_cover_tilt') : open ? 'cover.open_cover' : 'cover.close_cover', open ? 'open' : 'closed', tilt ? (open ? tr('פתיחת הטיה') : tr('סגירת הטיה')) : open ? tr('פתיחה') : tr('סגירה'), true));
  }

  /** A dragged position: local draft, armed - nothing is sent until coverConfirm. */
  coverStage(r: DeviceRow, pct: number, axis: 'position' | 'tilt' = 'position') {
    const key = this.coverKey(r, 'position', axis);
    this.setDraft(key, Math.max(0, Math.min(100, Math.round(pct))));
    this.arm(key);
  }

  coverDraft(r: DeviceRow, axis: 'position' | 'tilt' = 'position'): number | undefined {
    const key = this.coverKey(r, 'position', axis);
    return this.isArmed(key) ? this.drafts[key] : undefined;
  }

  coverConfirm(r: DeviceRow, axis: 'position' | 'tilt' = 'position') {
    const key = this.coverKey(r, 'position', axis);
    const pct = this.drafts[key];
    if (pct === undefined || !this.isArmed(key)) return;
    this.disarm(key);
    const tilt = axis === 'tilt';
    void this.run(key, 'cover', r.entity_id, tilt ? 'cover.set_cover_tilt_position' : 'cover.set_cover_position', tilt ? { tilt_position: pct } : { position: pct }, pct, (s) => this.setCmd(key, s), { confirmed: true, label: tilt ? tr('מיקום הטיה {n}%', { n: pct }) : tr('מיקום {n}%', { n: pct }) });
  }

  /** The cover's position as a control shows it: the armed draft, the pending target, else the reported one. */
  coverShown(r: DeviceRow, axis: 'position' | 'tilt' = 'position'): number {
    return this.coverDraft(r, axis) ?? this.live<number>(r.entity_id, axis === 'tilt' ? 'tilt-position' : 'position') ?? (axis === 'tilt' ? r.tilt : r.position) ?? 0;
  }

  climateTemp(r: DeviceRow, next: number) {
    const { min, max } = climateRange(r);
    const v = Math.min(max, Math.max(min, Math.round(next * 10) / 10));
    const key = `${r.entity_id}:temp`;
    this.debouncedRange(key, 'climate', r.entity_id, 'climate.set_temperature', { temperature: v }, v, (s) => this.setCmd(key, s), { label: tr('טמפרטורת יעד {n}°', { n: v }) });
  }

  climateMode(r: DeviceRow, mode: string) {
    const key = `${r.entity_id}:mode`;
    const label = tr('מצב {v}', { v: HVAC_HE[mode] ?? mode });
    if (mode === 'off') void this.run(key, 'climate', r.entity_id, 'climate.turn_off', {}, 'off', (s) => this.setCmd(key, s), { label });
    else void this.run(key, 'climate', r.entity_id, 'climate.set_hvac_mode', { hvac_mode: mode }, mode, (s) => this.setCmd(key, s), { label });
  }

  /** fan / preset / swing of a climate entity, mode of a humidifier: only values the entity itself reports. */
  climateChoice(r: DeviceRow, which: 'fan' | 'preset' | 'swing' | 'hmode', value: string) {
    const key = `${r.entity_id}:${which === 'hmode' ? 'mode' : which}`;
    const spec = which === 'fan' ? ['climate.set_fan_mode', 'fan_mode', tr('מאוורר')] : which === 'preset' ? ['climate.set_preset_mode', 'preset_mode', tr('מצב מוגדר')] : which === 'swing' ? ['climate.set_swing_mode', 'swing_mode', tr('נדנוד')] : ['humidifier.set_mode', 'mode', tr('מצב')];
    void this.run(key, which === 'hmode' ? 'humidifier' : 'climate', r.entity_id, spec[0], { [spec[1]]: value }, value, (s) => this.setCmd(key, s), { label: `${spec[2]} ${climateWord(which, value)}` });
  }

  humidity(r: DeviceRow, next: number) {
    const v = Math.min(r.max_humidity ?? 100, Math.max(r.min_humidity ?? 0, Math.round(next)));
    const key = `${r.entity_id}:humidity`;
    const dom = r.domain === 'humidifier' ? 'humidifier' : 'climate';
    void this.run(key, dom, r.entity_id, `${dom}.set_humidity`, { humidity: v }, v, (s) => this.setCmd(key, s), { label: tr('לחות יעד {n}%', { n: v }) });
  }

  fanPercentage(r: DeviceRow, pct: number) {
    const v = Math.max(0, Math.min(100, Math.round(pct)));
    const key = `${r.entity_id}:percentage`;
    this.debouncedRange(key, 'fan', r.entity_id, 'fan.set_percentage', { percentage: v }, v, (s) => this.setCmd(key, s), { label: tr('עוצמה {n}%', { n: v }) });
  }

  mediaPlayPause(r: DeviceRow) {
    const key = `${r.entity_id}:playpause`;
    if (this.commands[key]?.phase === 'pending') return;
    const playing = (this.live<string>(r.entity_id, 'playpause') ?? r.state) === 'playing';
    void this.run(key, 'media_player', r.entity_id, playing ? 'media_player.media_pause' : 'media_player.media_play', {}, playing ? 'paused' : 'playing', (s) => this.setCmd(key, s), { label: playing ? tr('השהיה') : tr('ניגון') });
  }

  mediaMute(r: DeviceRow) {
    const key = `${r.entity_id}:mute`;
    if (this.commands[key]?.phase === 'pending') return;
    const muted = this.live<boolean>(r.entity_id, 'mute') ?? Boolean(r.muted);
    void this.run(key, 'media_player', r.entity_id, 'media_player.volume_mute', { is_volume_muted: !muted }, !muted, (s) => this.setCmd(key, s), { label: muted ? tr('ביטול השתקה') : tr('השתקה') });
  }
}
