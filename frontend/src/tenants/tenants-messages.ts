import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import '../components/sw-icon';
import '../components/sw-segmented';
import '../components/sw-toggle';
import '../components/sw-dialog';
import '../components/sw-field';
import '../components/sw-state-panel';
import type { SegmentedChange } from '../components/sw-segmented';
import { switchPress } from '../components/sw-toggle';
import { ApiError, describeError } from '../api/client';
import {
  messageDetail, messagePreview, messagesCompose, messagesList, remindMessage, remindPreview, sendMessage, withdrawMessage,
  type TenantMessage, type TenantMessageCompose, type TenantMessageComposeFloor, type TenantMessageDetail, type TenantMessageEstimate,
  type TenantMessageInput, type TenantMessagePreview, type TenantMessageSent, type TenantMessageTemplate, type TenantRemindPreview,
} from '../api/tenants-messages';
import { tenantsWord } from '../i18n/tenants';
import { uiLocale } from '../i18n/locale';
import { tm, tmAny } from '../i18n/tenants-messages';
import { tenantsKind } from './shell';
import { namesOf, type NotReachedGroup } from './logic';
import { unitName, unitsWord } from '../i18n/unit-name';

/** Up to this many buildings the chooser is a segmented control; more go in a list field. */
const SEGMENTED_MAX = 4;
/** Floors per page of the building picture (a control screen never scrolls: a tall building pages its floors). */
const FLOORS_PER_PAGE = 8;
/** Rows per page of the sent list and of the recipients (paged, never scrolled). */
const PAGE = 8;
const PREVIEW_DELAY_MS = 350;
const BOARD_DAYS = [1, 3, 7, 14] as const;

type Step = 'who' | 'what' | 'preview';
type SendState = 'idle' | 'confirm' | 'sending' | 'sent';

/** A WhatsApp outcome reason in words (the service's closed vocabulary; a transport code outside it reads as "another reason"). */
function waWhy(reason: string): string {
  const key = `wa.why.${reason}`;
  const said = tmAny(key);
  return said === key ? tm('wa.why.other') : said;
}

/** The estimated WhatsApp time in words (`minutes` null = no estimate). */
function waTimeText(minutes: number | null): string {
  if (minutes === null) return tm('waNoTime');
  if (minutes <= 1) return tm('time.now');
  if (minutes < 60) return tm('time.min', { n: minutes });
  if (minutes <= 24 * 60) return tm('time.hour', { n: Math.ceil(minutes / 60) });
  return tm('time.day');
}

/** The units the building picture's choice covers: every unit of a chosen floor, and the chosen units. */
function chosenUnits(floors: readonly TenantMessageComposeFloor[], floorSel: ReadonlySet<string>, unitSel: ReadonlySet<string>): Set<string> {
  const out = new Set<string>();
  for (const f of floors) for (const u of f.units) if (floorSel.has(f.id) || unitSel.has(u.id)) out.add(u.id);
  return out;
}

/**
 * TENANTS-MSG-2690: messages to residents (CR-TENANTS-2690 sections 12-13; the approved mockup's three columns). The screen answers one
 * question before anything is sent: WHO gets this. Who: a ready rule, narrowed on the building picture (a press on a floor or a unit);
 * what: a template or free text, urgency, the channels; who gets it: the server's preview - people, in the app, by WhatsApp, on the
 * board, how many will NOT get it and why (counts; names too only while the setting `messages.preview_names` is on and the sender may see
 * the residents - TENANTS-ANSWERS-B-2690 Q47), the WhatsApp count and its estimated time. The management on a site of several
 * buildings may add the boards of no building (the complex's entrance - Q21). The send
 * carries the preview's token (what is sent equals what was shown; the token is a one-time send key, so a repeated request answers the
 * first message) and asks a second press above the setting's size; a press while a send is under way does nothing. The sent messages
 * (a dialog, paged) show delivery, read receipts as the setting allows (hidden for a counts-only reader below three people), every
 * WhatsApp refusal, the reminder to those who did not read (with who it will not reach and why), and the withdrawal.
 * Wide screen: three columns; tablet and phone: one step at a time. Nothing scrolls inside it.
 */
@customElement('tenants-messages')
export class TenantsMessages extends LitElement {
  @state() private compose: TenantMessageCompose | null = null;
  @state() private error = '';
  @state() private rule = 'all';
  @state() private floorSel: Set<string> = new Set();
  @state() private unitSel: Set<string> = new Set();
  @state() private floorPage = 0;
  @state() private subject = '';
  @state() private body = '';
  @state() private template = '';
  @state() private urgent = false;
  @state() private board = false;
  @state() private boardDays = 7;
  /** Q21: also on the boards of no building (only when compose offers them) */
  @state() private siteBoards = false;
  @state() private wa = true;
  @state() private step: Step = 'who';
  @state() private preview: TenantMessagePreview | null = null;
  @state() private previewKey = '';
  @state() private previewError = '';
  @state() private sendState: SendState = 'idle';
  @state() private notice = '';
  @state() private result: TenantMessageSent | null = null;
  // the sent messages dialog
  @state() private history = false;
  @state() private list: TenantMessage[] | null = null;
  @state() private listTotal = 0;
  @state() private listOffset = 0;
  @state() private detail: TenantMessageDetail | null = null;
  @state() private recPage = 0;
  @state() private remind: TenantRemindPreview | null = null;
  @state() private act: '' | 'withdraw' | 'remind' | 'busy' = '';
  @state() private dialogError = '';
  private seq = 0;
  private previewSeq = 0;
  private timer = 0;

  static styles = css`
    :host { display: block; min-inline-size: 0; }
    .top { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2) var(--sw-s-3); margin-block-end: var(--sw-s-3); }
    .sp { flex: 1; }
    .steps { display: none; margin-block-end: var(--sw-s-3); }
    .cols { display: grid; grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.15fr) minmax(0, 0.9fr); gap: var(--sw-gap-lg); align-items: stretch; }
    .panel { display: flex; flex-direction: column; gap: var(--sw-s-3); background: var(--sw-surface-solid, var(--sw-surface)); border: thin solid var(--sw-border);
      border-radius: var(--sw-r-lg); padding: var(--sw-s-3) var(--sw-s-4); min-inline-size: 0; }
    h2 { display: flex; align-items: baseline; gap: var(--sw-s-2); margin: 0; font-size: var(--sw-fs-lg); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
    h2 small { margin-inline-start: auto; font-size: var(--sw-fs-sm); color: var(--sw-text-2); font-weight: var(--sw-fw-regular); }
    .hint { margin: 0; color: var(--sw-text-3); font-size: var(--sw-fs-sm); line-height: var(--sw-lh-normal, 1.45); }
    .pills { display: flex; flex-wrap: wrap; gap: var(--sw-s-1h); }
    button.pill { font: inherit; font-size: var(--sw-fs-sm); min-block-size: var(--sw-ctl-h-sm); padding: 0 var(--sw-s-3); border-radius: var(--sw-r-pill);
      border: thin solid var(--sw-border); background: var(--sw-surface); color: var(--sw-text); cursor: pointer; display: inline-flex; align-items: center; gap: var(--sw-s-1);
      touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
    button.pill[aria-pressed='true'] { background: var(--sw-accent); color: var(--sw-text-inverse); border-color: transparent; }
    button.pill.primary { background: var(--sw-accent); color: var(--sw-text-inverse); border-color: transparent; font-weight: var(--sw-fw-semibold); justify-content: center; }
    button.pill.danger { background: var(--sw-danger); color: var(--sw-text-inverse); border-color: transparent; }
    button.pill.big { min-block-size: var(--sw-ctl-h-lg); font-size: var(--sw-fs-base); }
    button.pill[disabled] { opacity: var(--sw-disabled-opacity); cursor: default; }
    button.pill:focus-visible, button.cell:focus-visible, button.fno:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    /* the building picture, multi-choice */
    .pic { display: grid; gap: var(--sw-s-1); }
    .fl { display: grid; grid-template-columns: calc(var(--sw-s-6) * 2) minmax(0, 1fr); gap: var(--sw-s-1); align-items: start; }
    button.fno, button.cell { font: inherit; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; min-block-size: var(--sw-ctl-h-sm);
      border-radius: var(--sw-r-sm); border: thin solid var(--sw-border-strong); background: var(--sw-surface); color: var(--sw-text-2); font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold); font-variant-numeric: tabular-nums; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 0 var(--sw-s-1); }
    button.fno { background: var(--sw-surface-2); border-color: transparent; }
    .units { display: flex; flex-wrap: wrap; gap: var(--sw-s-1); min-inline-size: 0; }
    button.cell { flex: 1 1 var(--sw-s-10); max-inline-size: calc(var(--sw-s-10) * 3); }
    button.cell[data-empty] { border-style: dashed; color: var(--sw-text-3); }
    button.fno[aria-pressed='true'], button.cell[aria-pressed='true'] { background: var(--sw-accent); color: var(--sw-text-inverse); border-color: transparent; border-style: solid; }
    .pg { display: flex; align-items: center; justify-content: space-between; gap: var(--sw-s-2); font-size: var(--sw-fs-xs); color: var(--sw-text-3); }
    /* what */
    sw-field { display: block; }
    input.in, textarea.in { font: inherit; inline-size: 100%; box-sizing: border-box; border: thin solid var(--sw-border-strong); border-radius: var(--sw-r-md);
      background: var(--sw-surface); color: var(--sw-text); padding: var(--sw-s-2) var(--sw-s-3); }
    textarea.in { min-block-size: calc(var(--sw-ctl-h-sm) * 2.6); resize: none; line-height: 1.5; }
    .well { display: flex; align-items: center; gap: var(--sw-s-2); padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; }
    .well .tx { display: grid; gap: calc(var(--sw-s-1) / 2); flex: 1; min-inline-size: 0; }
    .well b { color: var(--sw-heading); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); }
    .well small { color: var(--sw-text-2); font-size: var(--sw-fs-xs); line-height: 1.4; }
    .well.warn { background: var(--sw-warning-soft, color-mix(in srgb, var(--sw-warning) 14%, var(--sw-surface))); }
    .tag { font-size: var(--sw-fs-xs); padding: calc(var(--sw-s-1) / 2) var(--sw-s-2); border-radius: var(--sw-r-pill); background: var(--sw-accent-soft); color: var(--sw-accent-text); white-space: nowrap; }
    .tag.ok { background: var(--sw-success-soft); color: var(--sw-success-text); }
    .tag.off { background: var(--sw-surface-3); color: var(--sw-text-2); }
    .row { display: flex; align-items: center; gap: var(--sw-s-2); flex-wrap: wrap; }
    .muted { color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    /* preview */
    .hero { display: flex; align-items: baseline; gap: var(--sw-s-2); }
    .hero b { font-size: calc(var(--sw-fs-4xl) * 1.5); font-weight: 800; line-height: 1; font-variant-numeric: tabular-nums; color: var(--sw-heading); }
    .hero span { color: var(--sw-text-2); }
    .hero span strong { display: block; color: var(--sw-heading); font-size: var(--sw-fs-lg); }
    .meter { display: flex; block-size: var(--sw-s-2); border-radius: var(--sw-r-pill); overflow: hidden; background: var(--sw-surface-3); }
    .meter i { display: block; background: var(--c); }
    .legend { display: flex; flex-wrap: wrap; gap: var(--sw-s-1) var(--sw-s-3); font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .legend i { display: inline-block; inline-size: var(--sw-s-2); block-size: var(--sw-s-2); border-radius: var(--sw-r-pill); background: var(--c); margin-inline-end: var(--sw-s-1); }
    .legend i.dash { background: transparent; border: thin dashed var(--sw-text-3); }
    .miss { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); line-height: 1.5; }
    .miss b { color: var(--sw-text); font-weight: var(--sw-fw-semibold); }
    .miss p { margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } /* Q47: one line per reason - the panel never scrolls */
    .miss p span { color: var(--sw-text); }
    .msg { display: grid; gap: var(--sw-s-1); padding: var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; }
    .msg[data-urgent] { background: color-mix(in srgb, var(--sw-danger) 12%, var(--sw-surface)); }
    .msg b { color: var(--sw-heading); overflow-wrap: anywhere; }
    .msg p { margin: 0; font-size: var(--sw-fs-sm); line-height: 1.45; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; overflow: hidden; white-space: pre-line; }
    .msg small { color: var(--sw-text-2); font-size: var(--sw-fs-xs); }
    .grow { flex: 1; }
    .done { display: grid; gap: var(--sw-s-1h); justify-items: center; text-align: center; padding: var(--sw-s-3); border-radius: var(--sw-r-md);
      background: var(--sw-success-soft); color: var(--sw-success-text); }
    .note { margin: 0; padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-warning-soft, var(--sw-surface-2)); color: var(--sw-text); font-size: var(--sw-fs-sm); }
    .err { margin: 0; color: var(--sw-danger-text, var(--sw-danger)); font-size: var(--sw-fs-sm); }
    /* the sent messages dialog */
    .hist { display: grid; gap: var(--sw-s-1h); }
    .hist button.well { font: inherit; text-align: start; border: none; cursor: pointer; inline-size: 100%; }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(7rem, 1fr)); gap: var(--sw-s-2); }
    .stat { display: grid; gap: calc(var(--sw-s-1) / 2); padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); }
    .stat b { font-size: var(--sw-fs-lg); color: var(--sw-heading); font-variant-numeric: tabular-nums; }
    .stat small { color: var(--sw-text-2); font-size: var(--sw-fs-xs); }
    ul.rec { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--sw-s-1); }
    ul.rec li { display: flex; gap: var(--sw-s-2); align-items: center; font-size: var(--sw-fs-sm); padding: var(--sw-s-1) var(--sw-s-2); border-radius: var(--sw-r-sm); background: var(--sw-surface-2); }
    ul.rec li span:first-child { flex: 1; min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--sw-text); }
    @media (hover: hover) and (pointer: fine) { button.cell:hover, button.fno:hover { box-shadow: 0 0 0 var(--sw-focus-w) var(--sw-border-strong); } }
    @media (pointer: coarse) { button.pill, button.cell, button.fno { min-block-size: var(--sw-touch); } }
    /* tablet and phone: one step at a time (never three squeezed columns, never a scrolling page of panels) */
    @media (max-width: 74.9375em) {
      .steps { display: block; }
      .cols { grid-template-columns: minmax(0, 1fr); }
      .panel:not([data-on]) { display: none; }
    }
  `;

  connectedCallback() {
    super.connectedCallback();
    void this.load();
  }

  disconnectedCallback() {
    window.clearTimeout(this.timer);
    super.disconnectedCallback();
  }

  private get kind() {
    return tenantsKind();
  }

  private words() {
    return { people: tenantsWord('residents', this.kind), units: unitsWord((this.compose?.floors ?? []).flatMap((f) => f.units), this.kind) };
  }

  private async load(buildingId?: string) {
    const mine = ++this.seq;
    this.error = '';
    try {
      const c = await messagesCompose(buildingId);
      if (mine !== this.seq) return;
      this.compose = c;
      this.floorSel = new Set();
      this.unitSel = new Set();
      this.floorPage = 0;
      this.board = !!(c.boards && c.boards.length);
      this.siteBoards = false;
      this.wa = c.whatsapp ? c.whatsapp.mode !== 'never' : true;
      if (!c.may_urgent) this.urgent = false;
      this.list = null;
      this.schedulePreview(true);
    } catch (err) {
      if (mine === this.seq) this.error = describeError(err) || tm('loadError');
    }
  }

  // ---------------------------------------------------------------- the input and its preview

  private input(): TenantMessageInput | null {
    const c = this.compose;
    if (!c?.building_id) return null;
    return {
      building_id: c.building_id, audience: { rule: this.rule, floors: [...this.floorSel].sort(), units: [...this.unitSel].sort() },
      title: this.subject.trim() || tm('noSubject'), body: this.body, urgent: this.urgent, board: this.board, whatsapp: this.wa, board_days: this.boardDays,
      ...(c.site_boards?.length ? { site_boards: this.board && this.siteBoards } : {}),
    };
  }

  private changed() {
    if (this.sendState === 'confirm' || this.sendState === 'sent') this.sendState = 'idle';
    this.notice = '';
    this.schedulePreview();
  }

  private schedulePreview(now = false) {
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.runPreview(), now ? 0 : PREVIEW_DELAY_MS);
  }

  private async runPreview() {
    const input = this.input();
    if (!input) return;
    const mine = ++this.previewSeq;
    const key = JSON.stringify(input);
    try {
      const p = await messagePreview(input);
      if (mine !== this.previewSeq) return;
      this.preview = p;
      this.previewKey = key;
      this.previewError = '';
    } catch (err) {
      if (mine === this.previewSeq) this.previewError = describeError(err) || tm('previewError');
    }
  }

  private fresh(): boolean {
    const input = this.input();
    return !!input && !!this.preview && this.previewKey === JSON.stringify(input);
  }

  private async send(confirm: boolean) {
    if (this.sendState === 'sending') return; // one send at a time: a second press (or a fast double click) never sends twice
    const input = this.input();
    const p = this.preview;
    if (!input || !p || !this.subject.trim() || !this.fresh()) return;
    if (p.confirm_needed && !confirm) {
      this.sendState = 'confirm';
      return;
    }
    this.sendState = 'sending';
    try {
      this.result = await sendMessage(input, p.token, confirm);
      this.sendState = 'sent';
      this.list = null;
    } catch (err) {
      this.sendState = 'idle';
      if (err instanceof ApiError && err.status === 409 && err.body.code === 'tenants_preview_changed') {
        const next = (err.body.details as { preview?: TenantMessagePreview }).preview;
        if (next) {
          this.preview = next;
          this.previewKey = JSON.stringify(input);
        }
        this.notice = tm('changed');
        return;
      }
      this.notice = describeError(err) || tm('previewError');
    }
  }

  private newMessage() {
    this.subject = '';
    this.body = '';
    this.template = '';
    this.urgent = false;
    this.result = null;
    this.sendState = 'idle';
    this.step = 'who';
    this.changed();
  }

  // ---------------------------------------------------------------- who

  private applyRule(id: string) {
    this.rule = id;
    this.changed();
  }

  private pickFloor(f: TenantMessageComposeFloor) {
    const floors = new Set(this.floorSel);
    const units = new Set(this.unitSel);
    if (floors.has(f.id)) floors.delete(f.id);
    else {
      floors.add(f.id);
      for (const u of f.units) units.delete(u.id); // the floor covers its units
    }
    this.floorSel = floors;
    this.unitSel = units;
    this.changed();
  }

  private pickUnit(f: TenantMessageComposeFloor, id: string) {
    const floors = new Set(this.floorSel);
    const units = new Set(this.unitSel);
    if (floors.has(f.id)) { // un-choosing one unit of a chosen floor: the floor's other units stay chosen
      floors.delete(f.id);
      for (const u of f.units) if (u.id !== id) units.add(u.id);
    } else if (units.has(id)) units.delete(id);
    else units.add(id);
    this.floorSel = floors;
    this.unitSel = units;
    this.changed();
  }

  private chooser() {
    const c = this.compose!;
    if (c.buildings.length < 2) return nothing;
    if (c.buildings.length <= SEGMENTED_MAX) {
      return html`<sw-segmented size="sm" label=${tm('building')} value=${c.building_id ?? ''} data-building-chooser
        .options=${c.buildings.map((b) => ({ value: b.id, label: b.name, attrs: { 'data-building': b.id } }))}
        @change=${(e: CustomEvent<SegmentedChange>) => void this.load(String(e.detail.value))}></sw-segmented>`;
    }
    return html`<sw-field label=${tm('building')}><select data-building-chooser .value=${live(c.building_id ?? '')} @change=${(e: Event) => void this.load((e.target as HTMLSelectElement).value)}>
      ${c.buildings.map((b) => html`<option value=${b.id} ?selected=${b.id === c.building_id}>${b.name}</option>`)}</select></sw-field>`;
  }

  private picture() {
    const floors = this.compose?.floors ?? [];
    const w = this.words();
    if (!floors.some((f) => f.units.length)) return html`<p class="hint" data-tenants-state="no-units">${tm('noUnits', { units: w.units })}</p>`;
    const pages = Math.max(1, Math.ceil(floors.length / FLOORS_PER_PAGE));
    const page = Math.min(this.floorPage, pages - 1);
    const rows = floors.slice(page * FLOORS_PER_PAGE, page * FLOORS_PER_PAGE + FLOORS_PER_PAGE);
    const covered = chosenUnits(floors, this.floorSel, this.unitSel);
    return html`<div class="pic" data-picture>
      ${rows.map((f) => html`<div class="fl" data-floor=${f.id}>
        <button type="button" class="fno" aria-pressed=${this.floorSel.has(f.id) ? 'true' : 'false'} aria-label=${tm('floorPick', { name: f.name })} title=${tm('floor', { name: f.name })}
          data-floor-pick=${f.id} @click=${() => this.pickFloor(f)}>${f.name}</button>
        <div class="units">${f.units.map((u) => html`<button type="button" class="cell" ?data-empty=${!u.cards} aria-pressed=${covered.has(u.id) ? 'true' : 'false'}
          aria-label=${unitName(u)} title=${unitName(u)} data-unit=${u.id} @click=${() => this.pickUnit(f, u.id)}>${u.label}</button>`)}</div>
      </div>`)}
      ${pages > 1 ? html`<div class="pg"><button type="button" class="pill" ?disabled=${page === 0} @click=${() => (this.floorPage = page - 1)}>${tm('floorsUp')}</button>
        <span>${tm('floorsPage', { from: page * FLOORS_PER_PAGE + 1, to: Math.min(floors.length, (page + 1) * FLOORS_PER_PAGE), n: floors.length })}</span>
        <button type="button" class="pill" ?disabled=${page >= pages - 1} @click=${() => (this.floorPage = page + 1)}>${tm('floorsDown')}</button></div>` : nothing}
    </div>`;
  }

  private who() {
    const c = this.compose!;
    const w = this.words();
    const n = chosenUnits(c.floors ?? [], this.floorSel, this.unitSel).size;
    return html`<section class="panel" data-step="who" ?data-on=${this.step === 'who'} data-tenants-who>
      <h2>${tm('who')}<small data-chosen>${n ? tm('chosen', { n, units: w.units }) : tm('chosenAll')}</small></h2>
      <div class="pills" role="group" aria-label=${tm('rules')}>${c.rules.map((r) => html`<button type="button" class="pill" data-rule=${r}
        aria-pressed=${this.rule === r ? 'true' : 'false'} @click=${() => this.applyRule(r)}>${tmAny(`rule.${r}`)}</button>`)}</div>
      ${this.picture()}
      <div class="row"><p class="hint" style="flex:1">${tm('pictureHint')}</p>
        ${n ? html`<button type="button" class="pill" data-clear @click=${() => { this.floorSel = new Set(); this.unitSel = new Set(); this.changed(); }}>${tm('clearPick')}</button>` : nothing}</div>
    </section>`;
  }

  // ---------------------------------------------------------------- what

  private applyTemplate(t: TenantMessageTemplate) {
    this.template = t.id;
    this.subject = t.title;
    this.body = t.body;
    if (this.compose?.may_urgent) this.urgent = t.urgent;
    this.changed();
  }

  private what() {
    const c = this.compose!;
    const lim = c.limits;
    const boards = c.boards ?? [];
    const site = c.site_boards ?? [];
    const boardUsable = !!c.notices_on && (boards.length > 0 || site.length > 0);
    const waMode = c.whatsapp?.mode ?? 'never';
    const waUsable = waMode !== 'never' && !!c.whatsapp?.mapped;
    const waHint = !c.whatsapp?.mapped ? tm('wa.unmapped') : tmAny(`wa.${waMode}`);
    return html`<section class="panel" data-step="what" ?data-on=${this.step === 'what'} data-tenants-what>
      <h2>${tm('what')}</h2>
      ${c.templates.length ? html`<div class="pills" role="group" aria-label=${tm('templates')}>${c.templates.map((t) => html`<button type="button" class="pill"
        data-template=${t.id} aria-pressed=${this.template === t.id ? 'true' : 'false'} @click=${() => this.applyTemplate(t)}>${t.label}</button>`)}</div>` : nothing}
      <sw-field label=${tm('subject')}><input class="in" data-subject .value=${live(this.subject)} maxlength=${lim.title}
        @input=${(e: Event) => { this.subject = (e.target as HTMLInputElement).value; this.template = ''; this.changed(); }} /></sw-field>
      <sw-field label=${tm('body')}><textarea class="in" data-body .value=${live(this.body)} maxlength=${lim.body}
        @input=${(e: Event) => { this.body = (e.target as HTMLTextAreaElement).value; this.template = ''; this.changed(); }}></textarea></sw-field>
      <div class="well" data-urgent-row><sw-icon name="warning" size="18"></sw-icon><div class="tx"><b>${tm('urgent')}</b>
        <small>${c.may_urgent ? tm('urgentHint') : tm('urgentNo')}</small></div>
        <sw-toggle label=${tm('urgent')} labelHidden data-urgent .checked=${live(this.urgent)} ?disabled=${!c.may_urgent}
          @change=${switchPress(this.urgent, () => { this.urgent = !this.urgent; this.changed(); })}></sw-toggle></div>
      <div class="well"><sw-icon name="phone" size="18"></sw-icon><div class="tx"><b>${tm('app')}</b><small>${tm('appHint')}</small></div><span class="tag">${tm('always')}</span></div>
      <div class="well" data-board-row><sw-icon name="pin" size="18"></sw-icon><div class="tx"><b>${tm('board')}</b>
        <small>${!c.notices_on ? tm('boardOff') : !boards.length && !site.length ? tm('boardNone') : tm('boardHint', { n: boards.length, days: this.boardDays })}</small></div>
        <sw-toggle label=${tm('board')} labelHidden data-board .checked=${live(this.board && boardUsable)} ?disabled=${!boardUsable}
          @change=${switchPress(this.board, () => { this.board = !this.board; this.changed(); })}></sw-toggle></div>
      ${this.board && boardUsable ? html`<div class="row"><span class="muted">${tm('boardDays')}</span><span class="sp"></span>
        <sw-segmented size="sm" label=${tm('boardDays')} value=${String(this.boardDays)} data-board-days
          .options=${BOARD_DAYS.map((d) => ({ value: String(d), label: tm('days', { n: d }) }))}
          @change=${(e: CustomEvent<SegmentedChange>) => { this.boardDays = Number(e.detail.value); this.changed(); }}></sw-segmented></div>` : nothing}
      ${this.board && boardUsable && site.length ? html`<div class="row" data-site-boards-row title=${site.map((b) => b.name).join(' · ')}>
        <span class="muted">${tm('siteBoards', { n: site.length })}</span><span class="sp"></span>
        <sw-toggle label=${tm('siteBoards', { n: site.length })} labelHidden data-site-boards .checked=${live(this.siteBoards)}
          @change=${switchPress(this.siteBoards, () => { this.siteBoards = !this.siteBoards; this.changed(); })}></sw-toggle></div>` : nothing}
      <div class="well" data-wa-row><sw-icon name="share" size="18"></sw-icon><div class="tx"><b>${tm('whatsapp')}</b><small>${waHint}</small></div>
        <sw-toggle label=${tm('whatsapp')} labelHidden data-wa .checked=${live(this.wa && waUsable)} ?disabled=${!waUsable}
          @change=${switchPress(this.wa, () => { this.wa = !this.wa; this.changed(); })}></sw-toggle></div>
    </section>`;
  }

  // ---------------------------------------------------------------- who gets it

  /** Who will not get it: counts per reason; with `names` (Q47: the setting on and a sender who sees residents) the first few names of
   * each reason, the rest as "and N more" (the panel never scrolls). */
  private missLine(groups: readonly NotReachedGroup[], names = false) {
    const total = groups.reduce((a, g) => a + g.n, 0);
    if (!total) return nothing;
    if (!names) return html`<p class="miss" data-not-reached=${total}><b>${tm('missTitle')}</b> ${whyLine(groups)}</p>`;
    return html`<div class="miss" data-not-reached=${total} data-not-reached-names><b>${tm('missTitle')}</b>
      ${namesOf(groups).map((g) => html`<p data-miss-reason=${g.reason}><span>${tmAny(`why.${g.reason}`)} ${g.n}:</span>
        ${g.names.map((p) => tm('missPerson', { name: p.name, unit: unitName(p) })).join(' · ')}${g.more ? ` ${tm('missMore', { n: g.more })}` : ''}</p>`)}</div>`;
  }

  private waLine(e: TenantMessageEstimate) {
    if (!e.count) return nothing;
    const w = this.words();
    return html`<div class="well ${e.late ? 'warn' : ''}" data-wa-estimate=${e.minutes ?? ''}><sw-icon name="clock" size="16"></sw-icon><div class="tx">
      <b>${tm('waLine', { n: e.count, time: waTimeText(e.minutes) })}</b>
      <small>${e.urgent ? tm('waUrgent') : tm('waShare', { people: w.people, pct: e.share_pct })}</small>
      ${e.late ? html`<small data-wa-late>${tm('waLate')}</small>` : nothing}</div></div>`;
  }

  private previewPanel() {
    const p = this.preview;
    const w = this.words();
    const c = this.compose!;
    const from = tmAny(`from.${c.author ?? 'management'}`);
    let main;
    if (this.previewError && !p) main = html`<p class="err" data-preview-error>${this.previewError}</p>`;
    else if (!p) main = html`<sw-state-panel state="loading" compact></sw-state-panel>`;
    else {
      const none = p.not_reached.reduce((a, g) => a + g.n, 0);
      main = html`
        <div class="hero" data-recipients=${p.people}><b>${p.people}</b><span><strong>${w.people}</strong>${tm('inUnits', { n: p.units, units: w.units })}</span></div>
        <div class="meter" role="img" aria-label=${tm('meter', { app: p.in_app, wa: p.by_whatsapp, none })}>
          <i style=${`flex:${p.in_app};--c:var(--sw-accent)`}></i><i style=${`flex:${Math.max(0, p.by_whatsapp - countBoth(p))};--c:var(--sw-success)`}></i><i style=${`flex:${none};--c:var(--sw-text-3)`}></i></div>
        <div class="legend"><span data-in-app=${p.in_app}><i style="--c:var(--sw-accent)"></i>${tm('inApp', { n: p.in_app })}</span>
          <span data-by-wa=${p.by_whatsapp}><i style="--c:var(--sw-success)"></i>${tm('byWa', { n: p.by_whatsapp })}</span>
          <span data-none=${none}><i class="dash"></i>${tm('notReached', { n: none })}</span></div>
        ${this.waLine(p.whatsapp)}
        ${p.on_board ? html`<div class="well" data-on-board=${p.on_board}><sw-icon name="pin" size="16"></sw-icon><div class="tx"><b>${tm('onBoard', { n: p.on_board })}</b>
          <small>${p.boards.map((b) => b.name).join(' · ')}</small></div></div>` : nothing}
        ${this.missLine(p.not_reached, !!p.names)}`;
    }
    const ready = !!p && this.fresh() && !!this.subject.trim() && p.people > 0;
    return html`<section class="panel" data-step="preview" ?data-on=${this.step === 'preview'} data-tenants-preview aria-live="polite">
      <h2>${tm('preview')}</h2>
      ${main}
      <div class="grow"></div>
      <div class="msg" ?data-urgent=${this.urgent}><small>${tm('looks')}${this.urgent ? ` · ${tm('urgent')}` : ''}</small>
        <b>${this.subject.trim() || tm('noSubject')}</b>${this.body ? html`<p>${this.body}</p>` : nothing}<small>${from}</small></div>
      ${this.notice ? html`<p class="note" data-notice>${this.notice}</p>` : nothing}
      ${this.sendArea(ready)}
    </section>`;
  }

  private sendArea(ready: boolean) {
    const p = this.preview;
    const w = this.words();
    if (this.sendState === 'sent' && this.result) {
      const m = this.result.message;
      return html`<div class="done" data-sent=${m.id}><b>${tm('sent', { n: m.people, people: w.people })}</b>
        <span>${tm('sentDetail', { app: m.in_app, wa: m.by_whatsapp })}${m.on_board ? ` · ${tm('sentBoard')}` : ''}</span>
        <button type="button" class="pill" data-new @click=${() => this.newMessage()}>${tm('newMessage')}</button></div>`;
    }
    if (this.sendState === 'confirm' && p) {
      return html`<div class="row"><button type="button" class="pill primary big" style="flex:1" data-send-confirm ?disabled=${!ready || this.sendState !== 'confirm'} @click=${() => void this.send(true)}>
        ${tm('sendConfirm', { n: p.people })}</button><button type="button" class="pill big" data-send-cancel @click=${() => (this.sendState = 'idle')}>${tm('cancel')}</button></div>`;
    }
    const hint = !this.subject.trim() ? tm('needTitle') : p && !p.people ? tm('nobody') : '';
    return html`${hint ? html`<p class="hint" data-send-hint>${hint}</p>` : nothing}
      <button type="button" class="pill primary big" data-send ?disabled=${!ready || this.sendState === 'sending'} @click=${() => void this.send(false)}>
        <sw-icon name="share" size="18"></sw-icon>${this.sendState === 'sending' ? tm('sending') : tm('send', { n: p?.people ?? 0, people: w.people })}</button>`;
  }

  // ---------------------------------------------------------------- the sent messages

  private async openHistory(offset = 0) {
    const b = this.compose?.building_id;
    if (!b) return;
    this.history = true;
    this.detail = null;
    this.dialogError = '';
    try {
      const r = await messagesList(b, offset, PAGE);
      this.list = r.messages;
      this.listTotal = r.total;
      this.listOffset = r.offset;
    } catch (err) {
      this.dialogError = describeError(err) || tm('loadError');
    }
  }

  private async openDetail(id: string) {
    this.dialogError = '';
    this.remind = null;
    this.act = '';
    this.recPage = 0;
    try {
      this.detail = await messageDetail(id);
    } catch (err) {
      this.dialogError = describeError(err) || tm('loadError');
    }
  }

  private async doWithdraw() {
    const d = this.detail;
    if (!d) return;
    this.act = 'busy';
    try {
      this.detail = await withdrawMessage(d.message.id, d.message.revision);
      this.list = null;
    } catch (err) {
      this.dialogError = describeError(err) || tm('loadError');
    }
    this.act = '';
  }

  private async askRemind() {
    const d = this.detail;
    if (!d) return;
    this.act = 'busy';
    try {
      this.remind = await remindPreview(d.message.id);
      this.act = 'remind';
    } catch (err) {
      this.dialogError = describeError(err) || tm('loadError');
      this.act = '';
    }
  }

  private async doRemind() {
    const d = this.detail;
    const r = this.remind;
    if (!d || !r) return;
    this.act = 'busy';
    try {
      this.detail = await remindMessage(d.message.id, d.message.revision, r.token);
      this.remind = null;
    } catch (err) {
      this.dialogError = describeError(err) || tm('loadError');
    }
    this.act = '';
  }

  private histRow(m: TenantMessage) {
    const when = fmtWhen(m.sent_at);
    return html`<button type="button" class="well" data-history-row=${m.id} @click=${() => void this.openDetail(m.id)}><div class="tx"><b>${m.title}</b>
      <small>${tm('sentAt', { when })} · ${tm('inApp', { n: m.in_app })} · ${tm('byWa', { n: m.by_whatsapp })}</small></div>
      ${m.state === 'withdrawn' ? html`<span class="tag off">${tm('withdrawn')}</span>`
        : m.read !== null ? html`<span class="tag ok">${tm('readOf', { read: m.read, n: m.people })}</span>` : nothing}</button>`;
  }

  private historyBody() {
    if (this.dialogError && !this.list && !this.detail) return html`<p class="err">${this.dialogError}</p>`;
    if (this.detail) return this.detailBody(this.detail);
    if (!this.list) return html`<sw-state-panel state="loading" compact></sw-state-panel>`;
    if (!this.list.length) return html`<p class="hint" data-history-empty>${tm('sentEmpty')}</p>`;
    const from = this.listOffset + 1;
    const to = this.listOffset + this.list.length;
    return html`<div class="hist" data-history-list>${this.list.map((m) => this.histRow(m))}</div>
      ${this.listTotal > PAGE ? html`<div class="pg"><button type="button" class="pill" ?disabled=${this.listOffset === 0} @click=${() => void this.openHistory(Math.max(0, this.listOffset - PAGE))}>${tm('prev')}</button>
        <span>${tm('page', { from, to, n: this.listTotal })}</span>
        <button type="button" class="pill" ?disabled=${to >= this.listTotal} @click=${() => void this.openHistory(this.listOffset + PAGE)}>${tm('next')}</button></div>` : nothing}`;
  }

  private detailBody(d: TenantMessageDetail) {
    const m = d.message;
    const wa = m.whatsapp;
    const states = (['sent', 'queued', 'refused', 'not_sent', 'undelivered', 'unknown', 'cancelled', 'interrupted'] as const).filter((s) => wa[s] > 0);
    const why = Object.entries(m.whatsapp_refused_why).map(([k, n]) => `${waWhy(k)} (${n})`).join(' · ');
    const recs = d.recipients.slice(this.recPage * PAGE, this.recPage * PAGE + PAGE);
    return html`<div class="hist" data-detail=${m.id}>
      <div class="row"><button type="button" class="pill" data-back @click=${() => { this.detail = null; if (!this.list) void this.openHistory(this.listOffset); }}>${tm('back')}</button>
        <span class="sp"></span>${m.state === 'withdrawn' ? html`<span class="tag off" data-withdrawn>${tm('withdrawn')}</span>` : nothing}</div>
      <div class="msg" ?data-urgent=${m.urgent}><small>${tm('sentAt', { when: fmtWhen(m.sent_at) })} · ${tmAny(`from.${m.author}`)}</small><b>${m.title}</b>${m.body ? html`<p>${m.body}</p>` : nothing}</div>
      <div class="stats">
        <div class="stat"><b>${m.people}</b><small>${this.words().people}</small></div>
        ${d.receipts === 'none' ? html`<div class="stat" data-receipts-off><small>${tm('receiptsOff')}</small></div>`
          : d.receipts === 'small' ? html`<div class="stat" data-receipts-small><small>${tm('receiptsSmall')}</small></div>`
          : html`<div class="stat" data-delivered=${m.delivered ?? 0}><b>${m.delivered ?? 0}</b><small>${tm('delivered')}</small></div>
            <div class="stat" data-read=${m.read ?? 0}><b>${m.read ?? 0}</b><small>${tm('read')}</small></div>`}
        ${states.map((s) => html`<div class="stat" data-wa-state=${s}><b>${wa[s]}</b><small>${tm('whatsapp')} · ${tmAny(`wa.state.${s}`)}</small></div>`)}
      </div>
      ${why ? html`<p class="hint" data-refused-why>${tm('refusedWhy', { why })}</p>` : nothing}
      ${d.receipts === 'names' && d.recipients.length ? html`<b class="muted">${tm('recipients')}</b><ul class="rec" data-recipients-list>
        ${recs.map((r) => html`<li data-recipient=${r.card_id}><span>${r.name} · ${unitName(r)}</span><span class="tag ${r.read_at ? 'ok' : 'off'}">${r.read_at ? tm('readYes') : tm('readNo')}</span>
          <span class="muted">${tmAny(`reach.${r.reach}`)}</span></li>`)}</ul>
        ${d.recipients.length > PAGE ? html`<div class="pg"><button type="button" class="pill" ?disabled=${this.recPage === 0} @click=${() => (this.recPage -= 1)}>${tm('prev')}</button>
          <span>${tm('page', { from: this.recPage * PAGE + 1, to: Math.min(d.recipients.length, (this.recPage + 1) * PAGE), n: d.recipients.length })}</span>
          <button type="button" class="pill" ?disabled=${(this.recPage + 1) * PAGE >= d.recipients.length} @click=${() => (this.recPage += 1)}>${tm('next')}</button></div>` : nothing}` : nothing}
      ${this.dialogError ? html`<p class="err">${this.dialogError}</p>` : nothing}
      ${this.actions(d)}
    </div>`;
  }

  private actions(d: TenantMessageDetail) {
    if (!d.may_withdraw && !d.may_remind) return nothing;
    const busy = this.act === 'busy';
    if (this.act === 'withdraw') {
      return html`<p class="hint">${tm('withdrawHint')}</p><div class="row"><button type="button" class="pill danger" data-withdraw-confirm ?disabled=${busy} @click=${() => void this.doWithdraw()}>${tm('withdrawConfirm')}</button>
        <button type="button" class="pill" @click=${() => (this.act = '')}>${tm('cancel')}</button></div>`;
    }
    if (this.act === 'remind' && this.remind) {
      const r = this.remind;
      if (!r.unread) return html`<p class="hint" data-remind-none>${tm('remindNone')}</p>`;
      const missed = r.not_reached.reduce((a, g) => a + g.n, 0);
      const reached = Math.max(0, r.people - missed);
      const miss = missed ? html`<p class="hint" data-remind-miss=${missed}>${tm('remindMiss', { why: whyLine(r.not_reached) })}</p>` : nothing;
      const cancel = html`<button type="button" class="pill" @click=${() => { this.act = ''; this.remind = null; }}>${tm('cancel')}</button>`;
      if (!reached) return html`<p class="hint" data-remind-nobody>${tm('remindNobody')}</p>${miss}<div class="row">${cancel}</div>`;
      return html`<p class="hint" data-remind-line>${tm('remindLine', { n: r.unread, app: r.in_app, wa: r.by_whatsapp })} · ${tm('remindLeft', { n: r.limit - r.reminders })}</p>
        ${miss}<div class="row"><button type="button" class="pill primary" data-remind-confirm ?disabled=${busy} @click=${() => void this.doRemind()}>${tm('remindConfirm', { n: reached })}</button>
        ${cancel}</div>`;
    }
    return html`<div class="row">${d.may_remind ? html`<button type="button" class="pill" data-remind ?disabled=${busy} @click=${() => void this.askRemind()}><sw-icon name="bell" size="16"></sw-icon>${tm('remind')}</button>` : nothing}
      <span class="sp"></span>${d.may_withdraw ? html`<button type="button" class="pill" data-withdraw ?disabled=${busy} @click=${() => (this.act = 'withdraw')}>${tm('withdraw')}</button>` : nothing}</div>`;
  }

  // ---------------------------------------------------------------- page

  render() {
    if (this.error && !this.compose) return html`<sw-state-panel state="error" heading=${tm('loadError')} hint=${this.error} actionLabel=${tm('retry')} @action=${() => void this.load()}></sw-state-panel>`;
    if (!this.compose) return html`<sw-state-panel state="loading"></sw-state-panel>`;
    if (!this.compose.buildings.length) return html`<sw-state-panel icon="building" state="empty" heading=${tm('noBuildings')} hint=${tm('noBuildingsHint')} data-tenants-state="no-buildings"></sw-state-panel>`;
    const steps = (['who', 'what', 'preview'] as const).map((s) => ({ value: s, label: tm(`step.${s}`), attrs: { 'data-step-key': s } }));
    return html`<div class="top">${this.chooser()}<span class="sp"></span>
        <button type="button" class="pill" data-history @click=${() => void this.openHistory(0)}><sw-icon name="history" size="16"></sw-icon>${tm('sentList')}</button></div>
      <sw-segmented class="steps" block size="sm" label=${tm('steps')} .options=${steps} value=${this.step} data-steps
        @change=${(e: CustomEvent<SegmentedChange>) => (this.step = e.detail.value as Step)}></sw-segmented>
      <div class="cols">${this.who()}${this.what()}${this.previewPanel()}</div>
      ${this.history ? html`<sw-dialog open heading=${tm('sentList')} data-history-dialog @close=${() => { this.history = false; this.detail = null; }}>${this.historyBody()}</sw-dialog>` : nothing}`;
  }
}

/** "Who will not get it" in words: each reason with its count. */
function whyLine(groups: readonly { reason: string; n: number }[]): string {
  return groups.map((g) => `${tmAny(`why.${g.reason}`)} ${g.n}`).join(' · ');
}

/** A person counted both in the app and by WhatsApp is drawn once in the meter (the app part). */
function countBoth(p: TenantMessagePreview): number {
  return Math.max(0, p.in_app + p.by_whatsapp - (p.people - p.not_reached.reduce((a, g) => a + g.n, 0)));
}

function fmtWhen(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(uiLocale(), { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
}

declare global {
  interface HTMLElementTagNameMap {
    'tenants-messages': TenantsMessages;
  }
}
