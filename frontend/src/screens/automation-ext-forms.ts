import { LitElement, css, html, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { PRESSES, PRESS_WORD, buttonLabel, pressLabel, type ActionBlock, type Block, type ConditionBlock, type PressKind, type TriggerBlock } from '../api/automations';
import { detectPress, deviceButtons, wallDevices, type DeviceButtons, type WallDevice } from '../api/automations-ext';
import { icon } from './automation-builder-icons';
import { FORMS, formFor, type FormCtx } from './automation-block-forms';
import { CONDITION_TYPES, TRIGGER_TYPES, wallDeviceNames, type BlockTypeDef } from './automation-editor-logic';
import { newUid } from '../api/automations';
import { tr } from '../i18n/msg/automation';

/**
 * KAV079-295 (mockup r079 states 2 and 6): the new forms of the automation builder, registered the way automation-block-forms.ts documents it - ONE
 * entry in `FORMS` and one in the type chooser per typed schema; the builder itself does not change.
 *
 *   trigger:button      a wall button / switch press: the switch (only wall buttons are offered), the button number ("בשימוש" when another item
 *                       already uses one of its presses), the press kind (its timing from הגדרות › אוטומציות › כפתורי קיר) and "זיהוי בלחיצה על
 *                       הכפתור" (one real press fills button and press). Offered only while `automations.wall_buttons_editable` is on.
 *                       AUTOMATION-HA2612-2590: once the switch's buttons are loaded, the press kinds are the ones the switch reports for the chosen
 *                       button - triple, quadruple and "release after hold" (Home Assistant 2026.12 ZHA buttons) and any other press it reports
 *                       (its label, else its own word); a button that is not numbered (`turn_on`) shows its label, else its own subtype.
 *   condition:presence  "מי במבנה": someone / nobody in the whole building, by the site's presence sources (Wi-Fi only in server mode, owner 364).
 *   action:service      (wrapped) a notify step gains the critical-sound switch, allowed only for safety event types enabled in הגדרות › התראות (363).
 *
 * The button form keeps async state (the switches, one switch's buttons, the listening), so it renders into the editor's light DOM through a
 * per-block holder; everything else is a pure function of the FormCtx.
 */

// ------------------------------------------------------------------------------------------------ the type chooser

const typed = <T extends object>(b: T): Block => ({ uid: newUid(), kind: 'typed', raw: null, sentence: '', ...b }) as unknown as Block;

const BUTTON_TYPE: BlockTypeDef = {
  id: 'button', label: tr('כפתור קיר'), hint: tr('לחיצה על מפסק'), icon: 'button', available: (e) => !!e.catalog.extension?.wall_buttons,
  make: () => typed({ type: 'button', device_id: '', domain: '', ha_type: 'remote_button_short_press', ha_subtype: 'button_1', button: 1, press: 'short', extra: {} }),
};
const PRESENCE_TYPE: BlockTypeDef = {
  id: 'presence_in', label: tr('מי במבנה'), hint: tr('יש מישהו · אין אף אחד'), icon: 'users', available: (e) => !!e.catalog.extension?.presence,
  make: () => typed({ type: 'presence', mode: 'nobody', where: 'building' }),
};
if (!TRIGGER_TYPES.some((t) => t.id === BUTTON_TYPE.id)) TRIGGER_TYPES.splice(1, 0, BUTTON_TYPE);
if (!CONDITION_TYPES.some((t) => t.id === PRESENCE_TYPE.id)) CONDITION_TYPES.splice(5, 0, PRESENCE_TYPE);

// ------------------------------------------------------------------------------------------------ the button form (state 2)

type ButtonBlock = Extract<TriggerBlock, { type: 'button' }>;
let devicesCache: Promise<WallDevice[]> | null = null;
const buttonsCache = new Map<string, Promise<DeviceButtons>>();
const devices = (): Promise<WallDevice[]> => (devicesCache ??= wallDevices().then((r) => { r.devices.forEach((d) => wallDeviceNames.set(d.device_id, d.name)); return r.devices; }).catch(() => []));
const buttonsOf = (id: string, itemId: string | null): Promise<DeviceButtons> => {
  const key = `${id}|${itemId ?? ''}`;
  let p = buttonsCache.get(key);
  if (!p) { p = deviceButtons(id, itemId).catch(() => ({ device_id: id, buttons: [], source: 'stored' as const })); buttonsCache.set(key, p); }
  return p;
};

type Press = DeviceButtons['buttons'][number]['presses'][number];
/** The picker's key of a button (its number, or its own subtype when it is not numbered) - the server's wall_buttons.button_key. */
const keyOf = (b: Pick<ButtonBlock, 'button' | 'ha_subtype'>): string => (b.button !== null && b.button !== undefined ? String(b.button) : b.ha_subtype);
const reported = (info: DeviceButtons | null, key: string): Press[] => info?.buttons.find((x) => x.key === key || String(x.button) === key)?.presses ?? [];

/** The words of a press on a button of the loaded switch (the integration's own `type` / `subtype`), or null when it does not offer it. A known
 * kind is matched by kind, an `other` press by its own word. */
function wordsFor(info: DeviceButtons | null, key: string, press: PressKind, haType?: string): Press | null {
  return reported(info, key).find((x) => x.press === press && (press !== 'other' || !haType || x.ha_type === haType)) ?? null;
}

function applyChoice(fc: FormCtx, info: DeviceButtons | null, key: string, press: PressKind, haType?: string): void {
  const w = wordsFor(info, key, press, haType);
  const n = /^\d+$/.test(key) ? Number(key) : null;
  fc.patch((x: ButtonBlock) => {
    x.button = n; x.press = press;
    if (n === null) x.ha_subtype = key;
    if (w) { x.ha_type = w.ha_type; x.ha_subtype = w.ha_subtype; if (w.domain && w.domain !== 'unknown') x.domain = w.domain; x.extra = w.discovery_id ? { discovery_id: w.discovery_id } : {}; }
  });
}

/** One key of the press grid: a known kind, or an `other` press (its label, its own word under it). */
interface PressChoice { press: PressKind; ha_type: string }
/** The press kinds offered for the chosen button: what the switch reports (known kinds in order, then its other presses); without the switch's
 * list, every known kind. The block's own press is always shown (a stored press the list does not have stays visible and chosen). */
function pressChoices(info: DeviceButtons | null, b: ButtonBlock): PressChoice[] {
  const list = reported(info, keyOf(b));
  const out: PressChoice[] = info?.buttons.length
    ? list.map((p) => ({ press: p.press, ha_type: p.ha_type }))
    : PRESSES.map((p) => ({ press: p, ha_type: '' }));
  const mine = out.some((c) => c.press === b.press && (b.press !== 'other' || c.ha_type === b.ha_type));
  if (!mine) out.push({ press: b.press, ha_type: b.ha_type });
  return out;
}

const TIMED = new Set<PressKind>(['double', 'triple', 'quadruple']);
function pressNote(c: PressChoice, timing: { double_ms?: number; long_ms?: number } | undefined): TemplateResult | string {
  if (c.press === 'short') return tr('לחיצה אחת');
  if (TIMED.has(c.press)) return html`${tr('עד')} <bdi>${timing?.double_ms ?? 400}</bdi> ${tr('מ״ש בין לחיצות')}`;
  if (c.press === 'long') return html`${tr('מעל')} <bdi>${timing?.long_ms ?? 800}</bdi> ${tr('מ״ש')}`;
  if (c.press === 'release') return tr('כשעוזבים את הכפתור');
  // a press in no family: its own word under its label; when the word is its own label, where it comes from
  return pressLabel('other', c.ha_type) === c.ha_type ? tr('כפי שהמכשיר מדווח') : html`<bdi dir="ltr">${c.ha_type}</bdi>`;
}
const DOTS: Partial<Record<PressKind, number>> = { short: 1, double: 2, triple: 3, quadruple: 4, long: 1, release: 1 };
const pressTitle = (c: PressChoice): string => (c.press === 'other' ? pressLabel('other', c.ha_type) : PRESS_WORD[c.press].replace('לחיצה ' /* i18n-keep: strips the leading word of the Hebrew press names */, ''));

/** The button form: a light-DOM element (the editor's shadow styles apply) that keeps the switches, one switch's buttons and the listening state. */
@customElement('kav-button-form')
export class KavButtonForm extends LitElement {
  @property({ attribute: false }) fc: FormCtx | null = null;
  @state() private devices: WallDevice[] | null = null;
  @state() private buttons: DeviceButtons | null = null;
  @state() private listening = false;
  @state() private note = '';
  private loadedFor = '';

  createRenderRoot() { return this; }

  connectedCallback() {
    super.connectedCallback();
    void devices().then((d) => { this.devices = d; });
  }

  protected willUpdate() {
    const b = this.fc?.block as ButtonBlock | undefined;
    const key = b?.device_id ? `${b.device_id}|${this.fc?.itemId ?? ''}` : '';
    if (key && key !== this.loadedFor) {
      this.loadedFor = key;
      void buttonsOf(b!.device_id, this.fc?.itemId ?? null).then((info) => { if (this.loadedFor === key) this.buttons = info; });
    }
  }

  private async detect() {
    const fc = this.fc; const b = fc?.block as ButtonBlock | undefined;
    if (!fc || !b?.device_id || this.listening) return;
    this.listening = true; this.note = '';
    try {
      const r = await detectPress(b.device_id);
      const key = r.button ? String(r.button) : r.ha_subtype ?? '';
      if (r.detected && key && r.press) applyChoice(this.fc!, this.buttons, key, r.press, r.ha_type);
      else this.note = tr('לא זוהתה לחיצה');
    } catch { this.note = tr('לא זוהתה לחיצה'); }
    this.listening = false;
  }

  private async pickDevice(id: string) {
    const fc = this.fc;
    if (!fc) return;
    this.buttons = null;
    const info = id ? await buttonsOf(id, fc.itemId ?? null) : null;
    this.buttons = info; this.loadedFor = id ? `${id}|${fc.itemId ?? ''}` : '';
    const first = info?.buttons[0]?.presses[0];
    this.fc!.patch((x: ButtonBlock) => {
      x.device_id = id;
      if (first && info) { x.domain = first.domain; x.ha_type = first.ha_type; x.ha_subtype = first.ha_subtype; x.button = info.buttons[0].button ?? null; x.press = first.press; x.extra = first.discovery_id ? { discovery_id: first.discovery_id } : {}; }
    });
  }

  render() {
    const fc = this.fc;
    if (!fc) return nothing;
    const b = fc.block as ButtonBlock;
    const timing = fc.env.catalog.extension?.wall_timing;
    const dev = this.devices?.find((d) => d.device_id === b.device_id) ?? null;
    const info = this.buttons;
    const mineKey = keyOf(b);
    const rows: Array<{ key: string; button: number | null; used: boolean; presses: Press[] }> = info?.buttons.length
      ? info.buttons.map((r) => ({ key: r.key ?? String(r.button), button: r.button, used: r.used, presses: r.presses }))
      : Array.from({ length: Math.max(b.button || 1, 1) }, (_v, i) => ({ key: String(i + 1), button: i + 1, used: false, presses: [] }));
    if (!rows.some((r) => r.key === mineKey)) rows.push({ key: mineKey, button: b.button, used: false, presses: [] });
    // a button keeps the chosen press when it has it, else takes its first reported press
    const pick = (r: (typeof rows)[number]) => {
      const same = wordsFor(info, r.key, b.press, b.ha_type);
      const first = r.presses[0];
      if (same || !first) applyChoice(fc, info, r.key, b.press, b.ha_type);
      else applyChoice(fc, info, r.key, first.press, first.ha_type);
    };
    const choices = pressChoices(info, b);
    return html`<div class="kav-tools"><span class="sp"></span>
        <button class="btn sm" type="button" data-kav-detect ?disabled=${!b.device_id || this.listening} @click=${() => void this.detect()}>${icon('flask')}${this.listening ? tr('מאזינים ללחיצה…') : tr('זיהוי בלחיצה על הכפתור')}</button></div>
      ${this.note ? html`<div class="err" role="status" data-kav-detect-note>${icon('info')}${this.note}</div>` : nothing}
      <div class="fld"><label>${tr('מפסק או כפתור קיר')}</label>
        <select class="selx" data-kav-device aria-label=${tr('מפסק')} @change=${(e: Event) => void this.pickDevice((e.target as HTMLSelectElement).value)}>
          ${!b.device_id ? html`<option value="" selected>${tr('בחרו מפסק')}</option>` : nothing}
          ${(this.devices ?? []).map((d) => html`<option value=${d.device_id} ?selected=${d.device_id === b.device_id}>${d.name}${d.area ? ` · ${d.area}` : ''}</option>`)}
          ${b.device_id && !dev ? html`<option value=${b.device_id} selected>${wallDeviceNames.get(b.device_id) ?? tr('מפסק')}</option>` : nothing}
        </select></div>
      <div class="fld"><label>${tr('כפתור')}</label>
        <div class="kav-btns" role="group" aria-label=${tr('כפתור')} data-kav-buttons>${rows.map((r) => html`<button type="button" aria-pressed=${String(r.key === mineKey)} data-kav-button=${r.key}
          class=${r.button === null ? 'named' : ''} @click=${() => pick(r)}>${r.button ?? buttonLabel(r.key)}${r.used ? html`<small>${tr('בשימוש')}</small>` : nothing}</button>`)}</div></div>
      <div class="fld"><label>${tr('סוג לחיצה')}</label>
        <div class="kav-press" role="group" aria-label=${tr('סוג לחיצה')} data-kav-press>${choices.map((c) => html`<button type="button"
          aria-pressed=${String(c.press === b.press && (c.press !== 'other' || c.ha_type === b.ha_type))} data-kav-press-kind=${c.press} data-kav-press-word=${c.ha_type || nothing}
          @click=${() => applyChoice(fc, info, mineKey, c.press, c.ha_type || undefined)}><span class="pi ${c.press}">${Array.from({ length: DOTS[c.press] ?? 1 }, () => html`<i></i>`)}</span><bdi>${pressTitle(c)}</bdi>
          <small>${pressNote(c, timing)}</small></button>`)}</div>
        <span class="kav-note">${tr('הזמנים נקבעים בהגדרות ‹ אוטומציות')} · <a href="#/system/automations">${tr('שינוי')}</a></span></div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'kav-button-form': KavButtonForm;
  }
}

const buttonForm = (fc: FormCtx): TemplateResult => html`<kav-button-form .fc=${fc} data-kav-button-form></kav-button-form>`;

// ------------------------------------------------------------------------------------------------ "מי במבנה" (state 6)

function presenceForm(fc: FormCtx): TemplateResult {
  const b = fc.block as Extract<ConditionBlock, { type: 'presence' }>;
  const src = fc.env.catalog.extension?.presence_sources;
  const chip = (on: boolean, ic: string, label: string, extra: TemplateResult | typeof nothing = nothing, off = false) =>
    html`<span class="kav-src" aria-pressed=${String(on && !off)} aria-disabled=${String(off)} data-kav-source=${label}>${icon(ic)}${label}${extra}</span>`;
  return html`<div class="frow">
      <div class="fld"><label>${tr('מצב')}</label><select class="selx" data-kav-presence-mode aria-label=${tr('מצב')} @change=${(e: Event) => fc.patch((x) => { x.mode = (e.target as HTMLSelectElement).value; })}>
        <option value="nobody" ?selected=${b.mode === 'nobody'}>${tr('אין אף אחד')}</option><option value="someone" ?selected=${b.mode === 'someone'}>${tr('יש מישהו')}</option></select></div>
      <div class="fld"><label>${tr('איפה')}</label><select class="selx" aria-label=${tr('איפה')} data-kav-presence-where><option value="building" selected>${tr('כל המבנה')}</option></select></div></div>
    <div class="fld"><label>${tr('לפי')}</label><div class="kav-srcs">
      ${chip(!!src?.geofence, 'home', tr('גיאו־גדר'))}${chip(!!src?.beacon, 'sensor', tr('משואה'))}
      ${chip(!!src?.wifi, 'sensor', 'Wi‑Fi', src?.wifi_mode === 'server' ? nothing : html`<small>${tr('רק כשהאתר במצב שרת')}</small>`, src?.wifi_mode !== 'server')}</div></div>`;
}

// ------------------------------------------------------------------------------------------------ critical sound on a notify step (state 6)

const SOURCE_WORD: Record<string, string> = { 'sensor.leak': tr('הצפה'), 'sensor.smoke': tr('עשן'), 'sensor.gas': tr('גז'), 'sensor.co': tr('פחמן חד־חמצני'), 'alarm.triggered': tr('אזעקה') };
function criticalReason(sources: readonly string[]): string {
  const words = sources.map((s) => SOURCE_WORD[s] ?? s);
  return words.length ? (words.length === 1 ? tr('מותר כי ״{words}״ מסומנת כאירוע בטיחות בהגדרות ‹ התראות.', { words: words.join(tr('״, ״')) }) : tr('מותר כי ״{words}״ מסומנות כאירוע בטיחות בהגדרות ‹ התראות.', { words: words.join(tr('״, ״')) })) : tr('רק לאירועי בטיחות שהופעלו בהגדרות ‹ התראות.');
}

function criticalRow(fc: FormCtx): TemplateResult {
  const b = fc.block as Extract<ActionBlock, { type: 'service' }>;
  const allow = fc.ext?.critical;
  const on = !!b.critical;
  const can = !!allow?.allowed || on;
  return html`<div class="kav-swrow" data-kav-critical>${icon('bell')}<div class="t">${tr('צליל קריטי שעוקף ״נא לא להפריע״')}<small>${criticalReason(allow?.allowed ? allow.sources : [])}</small></div>
    <sw-toggle label=${tr('צליל קריטי')} labelHidden .checked=${on} ?disabled=${!can} @change=${(e: CustomEvent<{ checked: boolean }>) => fc.patch((x) => { if (e.detail.checked) x.critical = true; else delete x.critical; })}></sw-toggle></div>`;
}

// ------------------------------------------------------------------------------------------------ registration

const baseService = FORMS['action:service'];
FORMS['trigger:button'] = buttonForm;
FORMS['condition:presence'] = presenceForm;
FORMS['action:service'] = (fc) => {
  const b = fc.block as Extract<ActionBlock, { type: 'service' }>;
  const inner = baseService ? baseService(fc) : formFor(fc);
  return b.role === 'notify' && fc.kind === 'automation' && (fc.ext?.critical || b.critical) ? html`${inner}${criticalRow(fc)}` : inner;
};

/** The styles of the new forms (added to the editor's shadow root). */
export const extFormStyles = css`
  .kav-tools { display: flex; gap: 8px; align-items: center; }
  .kav-tools .sp { flex: 1; }
  .kav-btns { display: flex; gap: 8px; flex-wrap: wrap; }
  .kav-btns button { min-inline-size: 52px; min-block-size: 44px; border-radius: var(--sw-r-lg); border: 1px solid var(--dv-border-strong); background: var(--dv-surface-2, transparent);
    color: var(--dv-text); font: inherit; font-weight: var(--sw-fw-bold); display: inline-flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer; }
  .kav-btns button small { font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-medium); color: var(--sw-warning-text); }
  .kav-btns button[aria-pressed='true'], .kav-press button[aria-pressed='true'] { border-color: var(--dv-accent); background: color-mix(in srgb, var(--dv-accent) 14%, transparent); color: var(--dv-accent); }
  .kav-press { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
  .kav-press button { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 10px 6px; border-radius: var(--sw-r-lg); border: 1px solid var(--dv-border-strong);
    background: var(--dv-surface-2, transparent); color: var(--dv-text); font: inherit; font-weight: var(--sw-fw-semibold); cursor: pointer; }
  .kav-press button:disabled { opacity: 0.4; cursor: not-allowed; }
  .kav-press small { font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-regular); color: var(--dv-text-2); }
  .kav-press .pi { display: inline-flex; gap: 3px; block-size: 10px; align-items: center; }
  .kav-press .pi i { inline-size: 10px; block-size: 10px; border-radius: 50%; background: currentColor; }
  .kav-press .pi.long i { inline-size: 26px; border-radius: var(--sw-r-xs); }
  /* AUTOMATION-HA2612-2590: "release after hold" is the long bar left open; a press in no family is a ring; a named button's key fits its word */
  .kav-press .pi.release i { inline-size: 26px; border-radius: var(--sw-r-xs); background: transparent; box-shadow: inset 0 0 0 2px currentColor; }
  .kav-press .pi.other i { background: transparent; box-shadow: inset 0 0 0 2px currentColor; }
  .kav-press small bdi { font-family: var(--sw-font-mono, ui-monospace, monospace); overflow-wrap: anywhere; }
  .kav-btns button.named { padding-inline: 12px; font-weight: var(--sw-fw-semibold); }
  .kav-note { font-size: var(--sw-fs-xs); color: var(--dv-text-2); }
  .kav-note a { color: var(--dv-accent); }
  .kav-srcs { display: flex; gap: 8px; flex-wrap: wrap; }
  .kav-src { display: inline-flex; align-items: center; gap: 6px; min-block-size: 34px; padding-inline: 12px; border-radius: 999px; border: 1px solid var(--dv-border-strong); font-size: var(--sw-fs-sm); }
  .kav-src[aria-pressed='true'] { border-color: var(--dv-accent); color: var(--dv-accent); }
  .kav-src[aria-disabled='true'] { opacity: 0.55; }
  .kav-src small { font-size: var(--sw-fs-xs); color: var(--dv-text-2); }
  .kav-swrow { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: var(--sw-r-lg); border: 1px solid var(--dv-border); }
  .kav-swrow > .ic { color: var(--dv-danger); }
  .kav-swrow .t { flex: 1; display: flex; flex-direction: column; font-weight: var(--sw-fw-semibold); }
  .kav-swrow .t small { font-weight: var(--sw-fw-regular); font-size: var(--sw-fs-xs); color: var(--dv-text-2); }
`;
