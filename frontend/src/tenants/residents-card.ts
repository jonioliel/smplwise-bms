import { LitElement, html, css, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-icon';
import '../components/sw-pager';
import './tenants-invite'; // TENANTS-LINK-2690: the card's "send the link" key
import { confirmDialog } from '../components/confirm-dialog';
import { ApiError, describeError } from '../api/client';
import { can } from '../api/session';
import { LongListsController, perPageFor } from '../api/long-lists';
import type { TenantCardDetail } from '../api/generated/wire-tenants';
import { confirmSamePerson, deviceSource, makeJoinCode, resumePairing, revealPhone } from './residents-api';
import {
  appState, COMMITTEE_ROLES, dayText, deviceKeys, instantDay, instantDayTime, instantTime, isoToday, liveDevices, NO_PAIRING, numberWatchState,
  joinCodeHeldUntil, joinCodeSpent, pageCountOf, pairingHeldUntil, phoneCell, REVEAL_MS, statusOf, type DeviceView, type TenantDevice, type TenantPairing,
} from './residents-logic';
import { CONSENT_TEXT, CONSENT_VIA_TEXT, ROLE_TEXT, STATUS_TEXT } from './residents-words';
import { residentsCss } from './residents-styles';
import '../customer-card/new-number';
import type { NewNumberSaid } from '../customer-card/new-number';
import { tr } from '../i18n/msg/tenants-residents';
import { unitName } from '../i18n/unit-name';

const DEVICES_PER_PAGE = 2;
/** LOW-SCREEN-CUTS-2810: how tight the card may get before its lines are paged - 0 as designed, 1 and 2 lower lines (`data-fit` in the styles). */
const TIGHTEST = 2;
/** RESIDENT-CARD-LOW-PHONE-2850: in pages, and one line with the keys of the pages is still higher than the card: the air of the card and of the unit's panel around it goes. */
const NO_AIR = 3;
/** What may change without a change in the height of a line: the paging itself and the keys that are busy. */
const SAME_LINES = new Set<PropertyKey>(['split', 'linePage', 'linePages', 'busyDevice', 'revealing', 'resuming', 'joinBusy', 'sameBusy', 'resumeBusy']);

/**
 * TENANTS-RESIDENTS-2690 `<tenants-resident-card>`: one resident CARD (a resident is a card of the list, never a user of the system).
 * Name, role and status; the number masked to its last two digits with "show" (the core's POST .../phone/reveal writes its activity and
 * audit rows before the number leaves; the number goes back behind the dots after 20 seconds, a new "show" is a new log row); the
 * WhatsApp consent and where it came from; the dates; the residents' app: the link never sent / sent, or the PAIRED PHONES with their
 * version and last use, each with "end pairing". The paired phones come from the gate row (TENANTS-GATE-2690) through the device source
 * of residents-api.ts and are asked for only when the card counts one (`app.devices`), so the panel is whole before the gate merges.
 * A committee holder sees what the settings allow: no number at all when "committee sees numbers" is off, and no editing.
 * A manager's keys (edit / move / remove) sit in the card's title row as named icon keys (the card keeps its rows for the data).
 * Events (bubbling, composed): `card-edit`, `card-move`, `card-remove` (the screen opens its dialog), `card-changed` (a pairing ended).
 */
@customElement('tenants-resident-card')
export class TenantsResidentCard extends LitElement {
  @property({ attribute: false }) card: TenantCardDetail | null = null;
  @property({ type: Boolean }) seesPhones = false;
  @property({ type: Boolean }) canManage = false;
  /** TENANTS-MULTI-UNIT: the unit the screen shows the card in (its home unit or one of its extra units) and the word for a unit. */
  @property() contextUnitId = '';
  /** TENANTS-FILE-2690: the address of this resident's file (empty: no file key - the caller may not open one, or the card is in the file). */
  @property() fileHref = '';
  @state() private shown = '';
  @state() private revealError = '';
  @state() private revealing = false;
  @state() private devices: TenantDevice[] | null = null;
  @state() private devicesError = '';
  @state() private devPage = 1;
  @state() private busyDevice = '';
  /** TENANTS-CARD-DEVICE-BUTTONS-2730: the number's pairing state (paused?) and the busy mark of "lift the pause" */
  @state() private pairing: TenantPairing = NO_PAIRING;
  @state() private resuming = false;
  /** TENANTS-ANSWERS-A-2690 Q58: the join code just made - in memory only, shown once, gone with the card or after its minutes */
  @state() private joinCode: { card: string; code: string; minutes: number } | null = null;
  @state() private joinError = '';
  @state() private joinBusy = false;
  @state() private sameBusy = false;
  @state() private sameError = '';
  /** RESIDENT-BILLS-PHONE-OK-2800: the row of the earlier bills is drawn, or not known yet: the word is there, after its question, and not on this
   *  card's row of the watch week */
  @state() private wordBelow = false;
  /** RESIDENT-BILLS-PHONE-OK-2800: the row of the earlier bills is drawn: the lines of the card stand closer, so its last one is still seen. */
  @state() private numberRow = false;
  /** TENANTS-GATE-PAIR-RESUME-2730: "resume pairing" - busy, its refusal, and the card it lifted (hidden until the card is read again) */
  @state() private resumeBusy = false;
  @state() private resumeError = '';
  @state() private resumed = '';
  /** LOW-SCREEN-CUTS-2810: the card is too low for its lines even at its tightest - they are paged, with one pager for all of them */
  @state() private split = false;
  @state() private linePage = 1;
  @state() private linePages = 2;
  /** RETRY-KEEPS-FOCUS-2820: the lines have just gone into pages, and the page that was open before one was opened for the keyboard (0: none was) */
  private turned = false;
  private pageBefore = 0;
  private ro: ResizeObserver | null = null;
  private lineRo: ResizeObserver | null = null;
  private frame = 0;
  private room = '';
  private joinTimer = 0;
  private lists = new LongListsController(this, () => (this.devPage = 1));
  private hideTimer = 0;
  private loadedFor = '';
  /** UNIT-STRIP-ONE-FRAME-2820: lines of the card that are still being read. The line of the customer above does not open into the room they will take. */
  private onWay = new Set<'phones' | 'number'>();
  private phonesRead = 0;

  static styles = [residentsCss, css`
    :host { display: flex; padding: 0; gap: 0; block-size: auto; flex: 1; min-block-size: 0; overflow: hidden; }
    .rcard { display: flex; flex-direction: column; gap: var(--sw-s-1); padding: var(--sw-s-3) var(--sw-s-3h); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; flex: 1; min-block-size: 0; overflow: hidden; }
    .rcard.close { gap: 0; padding-block: var(--sw-s-2); }
    .rcard.close h3 { margin: 0; }
    .rcard.close .kv:not(:has(button)) { min-block-size: calc(var(--sw-ctl-h-lg) * 2 / 3); }
    .rcard.close new-number-bills { display: block; flex: none; } /* with a height that the line of the customer above counts */
    .rcard.close [data-watch-row] { grid-template-columns: calc(var(--sw-s-10) * 2) minmax(0, 1fr); }
    .rcard.close [data-watch-row] > span:empty { display: none; }
    /* the row of the week is taller with its two dates, and on a small screen the card is as tall as the screen */
    @media (max-width: 45em), (max-height: 50em) {
      .rcard.week { gap: 0; padding-block: var(--sw-s-2); }
      .rcard.week h3 { margin: 0; }
      .rcard.week .kv:not(:has(button)) { min-block-size: calc(var(--sw-ctl-h-lg) * 2 / 3); }
    }
    h3 { margin: 0 0 var(--sw-s-1); display: flex; align-items: center; gap: var(--sw-s-1h); font-size: var(--sw-fs-lg); color: var(--sw-heading); min-inline-size: 0; flex: none; }
    h3 .nm { flex: 1; min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .kv { display: grid; grid-template-columns: calc(var(--sw-s-10) * 2) minmax(0, 1fr) auto; align-items: center; gap: var(--sw-s-2); min-block-size: var(--sw-ctl-h-lg); font-size: var(--sw-fs-sm); border-block-start: thin solid color-mix(in srgb, var(--sw-border) 60%, transparent); flex: none; }
    .kv .k { color: var(--sw-text-2); line-height: 1.2; }
    .kv .v { min-inline-size: 0; color: var(--sw-heading); font-weight: var(--sw-fw-semibold); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .kv .v.muted { font-weight: var(--sw-fw-regular); color: var(--sw-text-2); }
    .kv .v.ph { font-variant-numeric: tabular-nums; unicode-bidi: isolate; direction: ltr; text-align: end; justify-self: start; letter-spacing: 0.04em; }
    .kv .v.note { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; font-weight: var(--sw-fw-regular); }
    /* GATE-JOIN-CODE-EXHAUSTED-HINT-2750: the spent warning wraps (two short lines at most, inside the row's height) in a narrow column
       rather than being cut - the phone's card column is narrower than the sentence */
    .kv .v.wrap { white-space: normal; }
    /* until when, to its end. With lines this tight the letters reach a pixel or two past the line box, and the value hides what is past its
       edge: the padding gives them that room */
    [data-watch-row] .v { white-space: normal; line-height: 1.2; padding-block: calc(var(--sw-s-1) / 2); }
    .kv .v.all { grid-column: 2 / -1; white-space: normal; line-height: 1.2; }
    .kv .v.wrap .tag { flex: 0 1 auto; min-inline-size: 0; white-space: normal; text-wrap: balance; line-height: 1.25; padding-block: calc(var(--sw-s-1) / 2); border-radius: var(--sw-r-md); }
    .devs { display: flex; flex-direction: column; min-block-size: 0; flex: 0 1 auto; }
    .dev { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; column-gap: var(--sw-s-2); padding-block: var(--sw-s-1); border-block-start: thin solid color-mix(in srgb, var(--sw-border) 60%, transparent); }
    .dev sw-icon { color: var(--sw-text-2); }
    .dev b { display: block; min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--sw-fs-sm); color: var(--sw-heading); unicode-bidi: plaintext; }
    .dev small { display: block; color: var(--sw-text-2); font-size: var(--sw-fs-xs); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .acts { display: inline-flex; gap: var(--sw-s-1); flex: none; margin-inline-start: var(--sw-s-1); }
    .pill.icon { padding: 0; inline-size: var(--sw-ctl-h-md); justify-content: center; }
    .err { color: var(--sw-danger-text); font-size: var(--sw-fs-sm); }
    .dpager { display: flex; justify-content: flex-end; flex: none; }
    /* LOW-SCREEN-CUTS-2810: a line never gives its height away (the phones used to shrink under the note); a card that is too low draws its
       lines lower (data-fit, set by the measured height), and pages them when that is not enough. A phone keeps its touch keys. */
    .kv, .dev, .err { flex: none; }
    /* the name keeps a readable width: where the role, the state and the keys leave less, the keys take a second row (they used to be cut at the end of the card) */
    h3 { flex-wrap: wrap; row-gap: var(--sw-s-1); }
    h3 .nm { flex: 1 1 calc(var(--sw-s-10) * 2); unicode-bidi: plaintext; text-align: -webkit-match-parent; text-align: match-parent; } /* a name in another direction loses its end, not its first name */
    h3 .acts { margin-inline-start: auto; }
    .kv .v.held .tag { white-space: normal; line-height: 1.2; border-radius: var(--sw-r-md); padding-block: 0; } /* until when the pairing is held: two short lines, never a cut hour */
    .devs { flex: none; }
    :host([data-long-lists='scroll']) .devs { flex: 0 1 auto; min-block-size: calc(var(--sw-ctl-h-lg) * 1.25); }
    :host([data-fit='1']) .rcard, :host([data-fit='2']) .rcard { gap: 0; padding-block: var(--sw-s-2); }
    :host([data-fit='3']) .rcard { gap: 0; padding-block: calc(var(--sw-s-1) / 2); } /* PAGER-TOUCH-2850: the keys of the pages are higher on a phone, and one line still fits over them */
    :host([data-fit='3']) h3 { margin: 0; }
    :host([data-fit='1']) .kv { min-block-size: var(--sw-ctl-h-md); }
    :host([data-fit='2']) .kv, :host([data-fit='3']) .kv { min-block-size: var(--sw-ctl-h-sm); }
    :host([data-fit='2']) .kv .v.note, :host([data-fit='3']) .kv .v.note { -webkit-line-clamp: 1; }
    :host([data-fit='2']) .dev, :host([data-fit='3']) .dev { padding-block: calc(var(--sw-s-1) / 2); line-height: 1.25; }
    .split .devs { display: contents; }
    [data-off] { display: none !important; }
    .lpager { margin-block-start: auto; min-block-size: var(--sw-ctl-h-md); }
    .units { display: flex; flex-wrap: nowrap; gap: var(--sw-s-1); min-inline-size: 0; overflow: hidden; }
    .units .tag { display: inline-flex; align-items: center; gap: calc(var(--sw-s-1) / 2); flex: none; }
    .units .tag button { all: unset; cursor: pointer; display: inline-flex; border-radius: var(--sw-r-pill); color: var(--sw-text-2); }
    .units .tag button:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); }
    @media (max-width: 45em), (max-height: 50em) { .rcard.close .dev { padding-block: 0; } }
    @media (max-width: 45em) {
      .rcard.close [data-watch-row] { grid-template-columns: auto minmax(0, 1fr); }
      .rcard.close [data-watch-row] .v { white-space: normal; line-height: 1.2; }
    }
  `];

  connectedCallback(): void {
    super.connectedCallback();
    // a new height is fitted inside the observer's own callback: after the layout and before the paint, so nothing is painted cut
    this.ro = new ResizeObserver(() => this.resized());
    this.ro.observe(this);
    this.lineRo = new ResizeObserver(() => {
      cancelAnimationFrame(this.frame);
      this.frame = requestAnimationFrame(() => this.fit());
    });
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.ro?.disconnect();
    this.lineRo?.disconnect();
    this.ro = this.lineRo = null;
    cancelAnimationFrame(this.frame);
    window.clearTimeout(this.hideTimer);
    window.clearTimeout(this.joinTimer);
    this.joinCode = null;
  }

  // ------------------------------------------------------------------------------------- LOW-SCREEN-CUTS-2810: the lines by the height

  protected updated(): void {
    this.fit();
    this.lineRo?.disconnect();
    for (const l of this.lines()) this.lineRo?.observe(l);
  }

  private resized(): void {
    const room = `${Math.round(this.clientWidth)}x${Math.round(this.clientHeight)}`;
    if (room === this.room) return;
    this.room = room;
    if (this.split) this.split = false; // drawn on one page and measured in `updated`, still before the paint
    else this.fit();
  }

  /** The lines under the name, in their order; a refusal belongs to the line above it. */
  private lines(): HTMLElement[] {
    const card = this.renderRoot.querySelector('.rcard');
    if (!card) return [];
    return [...card.children].flatMap((el) => (el.matches('h3, .lpager') ? [] : this.split && el.matches('.devs') ? [...el.children] : [el])) as HTMLElement[];
  }

  private fit(): void {
    const card = this.renderRoot.querySelector<HTMLElement>('.rcard');
    if (!card || !card.clientHeight) return;
    const lines = this.lines();
    for (const l of lines) l.removeAttribute('data-off');
    const fits = () => card.scrollHeight <= card.clientHeight + 1;
    if (!this.split) {
      for (let tight = 0; tight <= TIGHTEST; tight++) {
        this.dataset.fit = String(tight);
        if (!fits()) continue;
        if (this.pageBefore) this.linePage = this.pageBefore; // whole again: the page that was opened for the keyboard alone is forgotten
        this.pageBefore = 0;
        return;
      }
      if (this.lists.paged) this.split = this.turned = true; // with the long lists set to scroll the card scrolls instead, inside itself
      return;
    }
    this.dataset.fit = String(TIGHTEST);
    const pager = card.querySelector<HTMLElement>('.lpager');
    const first = lines[0];
    if (!pager || !first) return;
    // UNIT-STRIP-ONE-FRAME-2820: the keys of the pager are drawn just after the card, and until then it is lower than it will be
    const keys = pager.querySelector<LitElement>('sw-pager');
    if (keys && keys.hasUpdated === false) return void keys.updateComplete.then(() => this.split && this.fit());
    const roomNow = () => card.getBoundingClientRect().bottom - (Number.parseFloat(getComputedStyle(card).paddingBottom) || 0) - first.getBoundingClientRect().top - pager.offsetHeight;
    const groups: HTMLElement[][] = [];
    for (const l of lines) {
      if (l.matches('.err') && groups.length) groups[groups.length - 1].push(l);
      else groups.push([l]);
    }
    const heightOf = (group: HTMLElement[]) => group.reduce((sum, l) => sum + l.getBoundingClientRect().height, 0);
    let room = roomNow();
    if (groups.some((group) => heightOf(group) > room + 0.5)) {
      this.dataset.fit = String(NO_AIR);
      room = roomNow();
    }
    const pages: HTMLElement[][] = [[]];
    let used = 0;
    for (const group of groups) {
      const height = heightOf(group);
      if (used && used + height > room + 0.5) {
        pages.push([]);
        used = 0;
      }
      pages[pages.length - 1].push(...group);
      used += height;
    }
    if (this.turned) {
      // the line that has the keyboard stays drawn: a button that is not drawn loses it, also when the card is whole again a moment later. Only as
      // the card goes into pages, so whoever turns a page is not taken back.
      this.turned = false;
      const held = 1 + pages.findIndex((page) => page.some((l) => l.matches(':focus-within')));
      if (held && held !== this.linePage) {
        this.pageBefore ||= this.linePage;
        this.linePage = held;
      }
    }
    const at = Math.min(this.linePage, pages.length);
    pages.forEach((page, i) => page.forEach((l) => l.toggleAttribute('data-off', i !== at - 1)));
    this.linePages = pages.length;
    this.linePage = at;
  }

  private turnTo(page: number): void {
    this.pageBefore = 0; // his own choice stays, also after the card was whole
    this.linePage = page;
  }

  /** TENANTS-ANSWERS-A-2690 (owner Q58): the system administrator's one-time join code for a number that refused WhatsApp. */
  private async makeJoin(c: TenantCardDetail) {
    const body = tr('המספר הזה סירב לקבל וואטסאפ, ולכן קוד החיבור לא נשלח אליו. אפשר ליצור קוד חד־פעמי ולמסור אותו לדייר באופן אישי. הקוד יוצג פעם אחת בלבד ויירשם ביומן. הסירוב לוואטסאפ נשאר בתוקף.');
    // GATE-JOIN-CODE-EDGES: while the card shows the number's hold, the administrator is told before the code is made - until when, that
    // the code gets past it, and that the resident starts over (an attempt begun while the number was held and before the code was made
    // does not take the code). The dialog carries it: the card itself has no room for another line on every screen size.
    const until = this.heldUntil(c);
    const ok = await confirmDialog({
      heading: tr('קוד חיבור ידני'),
      body: until
        ? `${body}\n\n${tr('הצימוד של המספר מושהה עד {time}. הקוד עוקף את ההשהיה: הדייר מתחיל מחדש בדף ומקליד אותו.', { time: instantDayTime(until) })}`
        : body,
      confirmLabel: tr('יצירת קוד'),
    });
    if (!ok) return;
    this.joinBusy = true;
    this.joinError = '';
    try {
      const r = await makeJoinCode(c.id);
      if (this.card?.id !== c.id) return;
      this.joinCode = { card: c.id, code: r.code, minutes: r.minutes };
      // GATE-JOIN-CODE-EXHAUSTED-HINT-2750 (security review J-3): the reason is the server's - the card reads the devices view again
      // rather than clearing it: a code made in the same second as the spent attempt is already spent (gate_join_codes.passes)
      void this.refreshPairing(c);
      window.clearTimeout(this.joinTimer);
      this.joinTimer = window.setTimeout(() => (this.joinCode = null), r.minutes * 60_000);
      // GATE-JOIN-CODE-EDGES: the answer names the hold as it is now; a card read before the hold began does not show it in its own row
      // ("paused until", with "resume pairing"), so the screen reads the card again and the row appears beside the code
      if (joinCodeHeldUntil(r) && !this.heldUntil(this.card ?? c)) this.fire('card-changed');
    } catch (e) {
      this.joinError = describeError(e);
    } finally {
      this.joinBusy = false;
    }
  }

  private joinRow(c: TenantCardDetail) {
    if (c.wa_consent !== 'no' || !c.phone_masked || !can('system.configure')) return nothing;
    // GATE-JOIN-CODE-EXHAUSTED-HINT-2750: the devices view (read after any code shown here, or cleared when one is made) says the live
    // code's tries through the hold are spent - the row says so in place of its general text or the code, beside the same "make" key
    const spent = joinCodeSpent(this.pairing);
    const made = !spent && this.joinCode?.card === c.id ? this.joinCode : null;
    const spentText = tr('הניסיונות נוצלו, צרו קוד חדש');
    const value = spent
      ? html`<span class="v wrap"><span class="tag warn" data-join-spent>${spentText}</span></span>`
      : made
        ? html`<span class="v ph" data-join-code>${made.code}</span>`
        : html`<span class="v muted">${tr('לדייר שסירב לוואטסאפ')}</span>`;
    const action = made
      ? html`<span class="muted" data-join-valid>${tr('בתוקף {n} דקות', { n: made.minutes })}</span>`
      : html`<button type="button" class="pill mini" data-join-make ?disabled=${this.joinBusy} @click=${() => void this.makeJoin(c)}><sw-icon name="lock" size="14"></sw-icon>${tr('יצירה')}</button>`;
    return html`<div class="kv" data-join-row><span class="k">${tr('קוד חיבור ידני')}</span>${value}${action}</div>
      ${this.joinError ? html`<div class="err" role="alert">${this.joinError}</div>` : nothing}`;
  }

  /** TENANTS-PRIVACY-PHONE-SWAP-2730: the week after the management changed the card's number (the management's view only) - until
   * when it runs and, for another manager than the one who changed it, "the same resident" (the new number's phone then sees the
   * card's earlier inquiries; the privacy requests keep their wait). The day of the change is said here while no bill waits for the word, and
   * after the week by the row below (CUSTOMER-NUMBER-CHANGED-2810). */
  private watchRow(c: TenantCardDetail) {
    const w = c.number_watch;
    const st = numberWatchState(w, this.canManage);
    if (!w || st === 'none') return nothing;
    const closed = st === 'closed' && !this.wordBelow; // who confirms is said after the date, over the room of the button that is not there
    const value = st === 'same'
      ? html`<span class="v muted" data-number-watch="same">${tr('אושר שזה אותו דייר')}</span>`
      : html`<span class="v muted ${closed ? 'all' : ''}" data-number-watch="open">${tr('השגחה על בקשות פרטיות עד {d}', { d: instantDay(w.until) })}${closed ? ` · ${tr('הנהלת החשבונות מאשרת')}` : nothing}</span>`;
    const action = this.wordBelow ? html`<span></span>` : closed ? nothing : st === 'mine' ? html`<span class="muted" data-same-other>${tr('מנהל אחר מאשר')}</span>`
      : st === 'confirm' ? html`<button type="button" class="pill mini" data-same-person ?disabled=${this.sameBusy} @click=${() => void this.samePerson(c)}>${tr('זה אותו דייר')}</button>`
        : html`<span></span>`;
    return html`<div class="kv" data-watch-row><span class="k">${this.wordBelow ? tr('המספר שונה') : tr('המספר שונה ב־{d}', { d: instantDay(w.changed_at) })}</span>${value}${action}</div>
      ${this.sameError ? html`<div class="err" role="alert">${this.sameError}</div>` : nothing}`;
  }

  private reads(what: 'phones' | 'number', on: boolean) {
    if (on) this.onWay.add(what);
    else this.onWay.delete(what);
    this.toggleAttribute('data-reading', this.onWay.size > 0);
  }

  private numberSaid({ reading, read, shown, written }: NewNumberSaid) {
    this.reads('number', reading);
    this.wordBelow = reading || shown;
    if (reading) return;
    this.numberRow = shown;
    // written here, or on another screen since this card was read
    if (written || (read && read.revision !== this.card?.revision)) this.fire('card-changed');
  }

  private async samePerson(c: TenantCardDetail) {
    this.sameBusy = true;
    this.sameError = '';
    try {
      await confirmSamePerson(c.id, c.revision);
      this.fire('card-changed');
    } catch (e) {
      if (this.card?.id !== c.id) return;
      this.sameError = describeError(e);
      if (e instanceof ApiError && e.status === 409) this.fire('card-changed'); // somebody else wrote on the card: the next press is of what there is now
    } finally {
      this.sameBusy = false;
    }
  }

  /** TENANTS-GATE-PAIR-RESUME-2730: lift the number's pairing hold through the gate's existing route (`tenants.manage`, audited). */
  private async resumeHold(c: TenantCardDetail) {
    const ok = await confirmDialog({
      heading: tr('חידוש צימוד'),
      body: tr('הצימוד של המספר הזה מושהה אחרי ניסיונות חוזרים, אולי של מישהו אחר. אחרי החידוש אפשר לנסות שוב מיד. הפעולה נרשמת ביומן.'),
      confirmLabel: tr('חידוש'),
    });
    if (!ok) return;
    this.resumeBusy = true;
    this.resumeError = '';
    try {
      await resumePairing(c.id);
      if (this.card?.id !== c.id) return;
      this.resumed = c.id;
      // RELEASE-2730-TRAIN: the devices area's pairing state is read again too, so its pause row (CARD-DEVICE-BUTTONS-2730) does not
      // come back from the state read before the resume
      void this.loadDevices();
      this.fire('card-changed'); // the screen reads the card again: its hold is gone
    } catch (e) {
      this.resumeError = describeError(e);
    } finally {
      this.resumeBusy = false;
    }
  }

  /** TENANTS-GATE-PAIR-RESUME-2730: until when the card's number is held, as the card shows it (none once lifted here, until the card is
   * read again). RELEASE-2730-TRAIN: while this row shows, the devices area's pause row (CARD-DEVICE-BUTTONS-2730, the same route) does
   * not - one row and one key for a held number. */
  private heldUntil(c: TenantCardDetail): string | null {
    return this.resumed === c.id ? null : pairingHeldUntil(c, this.canManage);
  }

  /** TENANTS-GATE-PAIR-RESUME-2730: while new pairings of the number are held, until when, and "resume pairing" (the management only). */
  private holdRow(c: TenantCardDetail) {
    const until = this.heldUntil(c);
    if (!until) return nothing;
    const text = tr('מושהה עד {time}', { time: instantDayTime(until) });
    return html`<div class="kv" data-pairing-held><span class="k">${tr('צימוד')}</span>
        <span class="v held"><span class="tag warn" data-pairing-held-until title=${text}>${text}</span></span>
        <button type="button" class="pill mini" data-pairing-resume ?disabled=${this.resumeBusy} @click=${() => void this.resumeHold(c)}>${tr('חידוש צימוד')}</button></div>
      ${this.resumeError ? html`<div class="err" role="alert">${this.resumeError}</div>` : nothing}`;
  }

  protected willUpdate(changed: PropertyValues<this>): void {
    if ([...changed.keys()].some((k) => !SAME_LINES.has(k))) this.split = false; // LOW-SCREEN-CUTS-2810: there may be fewer lines now, so they are first tried on one page again
    if (changed.has('card') || changed.has('canManage')) {
      const key = this.card ? `${this.card.id}:${this.card.revision}:${this.card.app.devices}:${this.canManage ? 'm' : ''}` : '';
      const prev = changed.get('card') as TenantCardDetail | null | undefined;
      if (changed.has('card') && (!prev || !this.card || prev.id !== this.card.id)) {
        this.reads('number', false); // the row says it again when it reads for this card
        this.shown = '';
        this.revealError = '';
        this.sameError = '';
        this.resumeError = '';
        this.devPage = 1;
        this.linePage = 1;
        this.pageBefore = 0;
        window.clearTimeout(this.hideTimer);
      }
      if (this.card?.number_watch?.same_person_at) this.sameError = ''; // what was asked for is there: somebody else said it first
      this.resumed = ''; // a card read again shows the server's hold, whatever it is now
      if (key !== this.loadedFor) {
        this.loadedFor = key;
        void this.loadDevices();
      }
    }
  }

  private fire(name: string) {
    this.dispatchEvent(new CustomEvent(name, { detail: { card: this.card }, bubbles: true, composed: true }));
  }

  /** The paired phones and the number's pairing state - when the card counts a paired phone, and, for the management, when the card has
   * a number (a phone may wait for approval and a number may be paused with no paired phone: the card's count is of active phones). */
  private async loadDevices() {
    const c = this.card;
    const turn = ++this.phonesRead;
    this.reads('phones', false);
    this.devicesError = '';
    this.pairing = NO_PAIRING;
    if (!c || (c.app.devices <= 0 && !(this.canManage && c.phone_masked))) {
      this.devices = null;
      return;
    }
    this.reads('phones', true);
    try {
      const view = await deviceSource().view(c.id);
      if (this.card?.id === c.id) this.take(view);
    } catch (e) {
      if (this.card?.id === c.id) {
        this.devices = [];
        this.devicesError = describeError(e);
      }
    } finally {
      if (turn === this.phonesRead) this.reads('phones', false);
    }
  }

  /** The number's pairing state read again without clearing what the card shows meanwhile (a failed read keeps it: the next read of the
   * card shows the server's state). */
  private async refreshPairing(c: TenantCardDetail) {
    try {
      const view = await deviceSource().view(c.id);
      if (this.card?.id === c.id) this.take(view);
    } catch {
      /* the card keeps what it shows until it is read again */
    }
  }

  private take(view: DeviceView) {
    this.devices = liveDevices(view.devices);
    this.pairing = view.pairing;
  }

  /** TENANTS-CARD-DEVICE-BUTTONS-2730: approve a phone that waits for the management. The server audits it (`device.approved`) and
   * answers the phones again; the card's count of paired phones changes, so the screen reads the card again (`card-changed`). */
  private async approve(d: TenantDevice) {
    const c = this.card;
    if (!c) return;
    const ok = await confirmDialog({
      heading: tr('אישור מכשיר'),
      body: tr('הטלפון "{label}" ממתין לאישור ההנהלה. אחרי האישור הוא יקבל את עדכוני הבניין. אם הדייר כבר הגיע למספר המכשירים המותר, המכשיר שלא נעשה בו שימוש הכי הרבה זמן ינותק. האישור יירשם ביומן.', { label: d.label }),
      confirmLabel: tr('אישור'),
    });
    if (!ok) return;
    this.busyDevice = d.id;
    this.devicesError = '';
    try {
      const view = await deviceSource().approve(c.id, d.id);
      if (this.card?.id === c.id) this.take(view);
      this.fire('card-changed');
    } catch (e) {
      this.devicesError = describeError(e);
    } finally {
      this.busyDevice = '';
    }
  }

  /** TENANTS-CARD-DEVICE-BUTTONS-2730: lift the pause of the number (and its code caps). Audited by the server (`pair.resumed`). */
  private async resume() {
    const c = this.card;
    if (!c || this.resuming) return;
    const ok = await confirmDialog({
      heading: tr('ביטול השהיה'),
      body: tr('חיבור טלפונים למספר הזה הושהה אחרי ניסיונות כושלים. ביטול ההשהיה מאפס את הניסיונות, והדייר יוכל לבקש קוד חדש מיד. הפעולה תירשם ביומן.'),
      confirmLabel: tr('ביטול השהיה'),
    });
    if (!ok) return;
    this.resuming = true;
    this.devicesError = '';
    try {
      const view = await deviceSource().resume(c.id);
      if (this.card?.id === c.id) this.take(view);
    } catch (e) {
      this.devicesError = describeError(e);
    } finally {
      this.resuming = false;
    }
  }

  private async reveal() {
    const c = this.card;
    if (!c || this.revealing) return;
    this.revealing = true;
    this.revealError = '';
    try {
      const r = await revealPhone(c.id);
      if (this.card?.id !== c.id) return;
      this.shown = r.display;
      window.clearTimeout(this.hideTimer);
      this.hideTimer = window.setTimeout(() => (this.shown = ''), REVEAL_MS);
    } catch (e) {
      this.revealError = describeError(e);
    } finally {
      this.revealing = false;
    }
  }

  private async revoke(d: TenantDevice) {
    const ok = await confirmDialog({
      heading: tr('ניתוק טלפון מצומד'),
      body: tr('הטלפון "{label}" יפסיק לקבל את עדכוני הבניין מהבקשה הבאה שלו. כדי לחזור, הדייר יתחבר שוב עם מספר הטלפון וקוד חד־פעמי.', { label: d.label }),
      confirmLabel: tr('ניתוק'),
      danger: true,
    });
    if (!ok) return;
    this.busyDevice = d.id;
    this.devicesError = '';
    try {
      await deviceSource().revoke(d.id);
      this.devices = (this.devices ?? []).filter((x) => x.id !== d.id);
      this.fire('card-changed');
    } catch (e) {
      this.devicesError = describeError(e);
    } finally {
      this.busyDevice = '';
    }
  }

  private phoneRow(c: TenantCardDetail) {
    const shown = this.shown || c.phone_shown || '';
    const cell = phoneCell(c, this.seesPhones);
    let value;
    let action: unknown = nothing;
    if (shown) {
      value = html`<span class="v ph" data-phone-shown>${shown}</span>`;
      action = this.shown ? html`<span class="tag" data-reveal-logged>${tr('החשיפה נרשמה ביומן')}</span>` : html`<span class="tag">${tr('מוצג לפי ההגדרות')}</span>`;
    } else if (cell.kind === 'masked') {
      value = html`<span class="v ph" data-phone-masked>${cell.text}</span>`;
      action = html`<button type="button" class="pill mini" data-reveal ?disabled=${this.revealing} @click=${() => this.reveal()}><sw-icon name="eye" size="14"></sw-icon>${tr('הצגה')}</button>`;
    } else if (cell.kind === 'hidden') {
      value = html`<span class="v muted" data-phone-hidden>${tr('מוסתר לפי הגדרות הוועד')}</span>`;
    } else {
      value = html`<span class="v muted" data-phone-none>${tr('אין מספר')}</span>`;
    }
    return html`<div class="kv"><span class="k">${tr('נייד')}</span>${value}${action}</div>
      ${this.revealError ? html`<div class="err" role="alert">${this.revealError}</div>` : nothing}`;
  }

  private appRows(c: TenantCardDetail) {
    const st = appState(c.app);
    const all = this.devices;
    const keys = deviceKeys(all, this.pairing, this.canManage);
    const pausedRow = keys.resume && !this.heldUntil(c) // RELEASE-2730-TRAIN: the card's hold row shows it (and its key) instead
      ? html`<div class="kv" data-pairing-paused><span class="k">${tr('חיבור טלפונים')}</span>
          <span class="v">${this.pausedText()}</span>
          <button type="button" class="pill mini" data-resume ?disabled=${this.resuming} @click=${() => void this.resume()}>${tr('ביטול השהיה')}</button></div>`
      : nothing;
    const error = this.devicesError ? html`<div class="err" role="alert">${this.devicesError}</div>` : nothing;
    if (st.kind !== 'paired') {
      const text = st.kind === 'link_sent'
        ? tr('קישור נשלח {date} · אין טלפון מצומד', { date: instantDay(st.at) || '—' })
        : tr('הקישור לאפליקציה עוד לא נשלח');
      return html`<div class="kv" data-app-state=${st.kind}><span class="k">${tr('אפליקציה')}</span><span class="v muted">${text}</span>${this.canManage ? html`<tenants-invite-card .card=${c}></tenants-invite-card>` : html`<span></span>`}</div>
        ${all?.length ? this.deviceList(all) : nothing}${pausedRow}${error}`;
    }
    return html`<div class="kv" data-app-state="paired"><span class="k">${tr('אפליקציה')}</span>
        <span class="v">${tr('{n} טלפונים מצומדים', { n: all ? all.filter((d) => d.state === 'active').length : st.devices })}</span><span></span></div>
      ${this.deviceList(all)}${pausedRow}${error}`;
  }

  private pausedText(): string {
    const at = this.pairing.paused_until;
    const day = instantDay(at);
    const time = instantTime(at);
    return day ? tr('מושהה עד {date} {time}', { date: day, time }) : tr('מושהה');
  }

  /** The phones of the card, two to a page; a phone that waits for the management carries the "approve phone" key (management only). */
  private deviceList(all: TenantDevice[] | null) {
    const per = perPageFor(this.lists.paged && !this.split, DEVICES_PER_PAGE, all?.length ?? 0); // a split card has one pager for every line
    const pages = pageCountOf(all?.length ?? 0, per);
    const page = Math.min(this.devPage, pages);
    const slice = (all ?? []).slice((page - 1) * per, page * per);
    const approvable = new Set(deviceKeys(all, this.pairing, this.canManage).approve);
    return html`<div class="devs scrollable" data-devices role="list" aria-label=${tr('טלפונים מצומדים')}>
        ${all === null ? html`<div class="dev"><span></span><small>${tr('טוען…')}</small><span></span></div>` : nothing}
        ${all && !all.length && !this.devicesError ? html`<div class="dev"><span></span><small>${tr('אין טלפון מצומד פעיל.')}</small><span></span></div>` : nothing}
        ${slice.map((d) => html`<div class="dev" role="listitem" data-device=${d.id}>
          <sw-icon name=${d.kind === 'browser' ? 'globe' : 'phone'} size="15"></sw-icon>
          <span><b title=${d.label}>${d.label}</b><small>${this.deviceLine(d)}</small></span>
          ${this.canManage
            ? html`<span class="acts">${approvable.has(d.id)
                ? html`<button type="button" class="pill mini" data-approve=${d.id} ?disabled=${this.busyDevice === d.id} @click=${() => void this.approve(d)}>${tr('אישור מכשיר')}</button>`
                : nothing}
              <button type="button" class="pill mini danger" data-revoke=${d.id} ?disabled=${this.busyDevice === d.id} @click=${() => this.revoke(d)}>${tr('ניתוק')}</button></span>`
            : html`<span></span>`}
        </div>`)}
      </div>
      ${pages > 1 ? html`<div class="dpager"><sw-pager .page=${page} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => (this.devPage = e.detail.page)}></sw-pager></div>` : nothing}`;
  }

  /** TENANTS-MULTI-UNIT: the card's extra units - a chip each (with "remove" for the management) and "add" for the management; shown
   * for every reader who sees the card (the committee sees the labels only). */
  private unitsRow(c: TenantCardDetail) {
    // only when the card holds one (the add is the header's link button: a card without extra units stays as short as before)
    const extras = c.extra_units ?? [];
    if (!extras.length) return nothing;
    return html`<div class="kv" data-extra-units><span class="k">${tr('יחידות נוספות')}</span>
      <span class="v units">${extras.map((u) => html`<span class="tag acc" data-extra-unit=${u.unit_id}>${unitName(u)}
        ${this.canManage ? html`<button type="button" data-remove-unit=${u.unit_id} aria-label=${tr('הסרת {unit} מהכרטיס', { unit: unitName(u) })}
          @click=${() => this.dispatchEvent(new CustomEvent('card-unit-remove', { detail: { card: c, unitId: u.unit_id, unit: unitName(u) }, bubbles: true, composed: true }))}><sw-icon name="close" size="12"></sw-icon></button>` : nothing}</span>`)}</span>
      <span></span></div>`;
  }

  private deviceLine(d: TenantDevice): string {
    const parts: string[] = [];
    if (d.state === 'pending_approval') parts.push(tr('ממתין לאישור ההנהלה'));
    parts.push(d.kind === 'browser' ? tr('בדפדפן') : d.app_version ? tr('גרסה {v}', { v: d.app_version }) : tr('אפליקציה'));
    if (d.update_available) parts.push(tr('יש עדכון'));
    if (d.last_seen_at) parts.push(tr('פעיל {date}', { date: instantDay(d.last_seen_at) }));
    parts.push(tr('צומד {date}', { date: instantDay(d.paired_at) }));
    return parts.join(' · ');
  }

  render() {
    const c = this.card;
    if (!c) return nothing;
    const status = statusOf(c, isoToday());
    const dates = c.lives_from || c.lives_until;
    return html`<div class="rcard scrollable ${this.split ? 'split' : ''} ${this.numberRow ? 'close' : numberWatchState(c.number_watch, this.canManage) !== 'none' ? 'week' : ''}" data-tenants-card=${c.id}>
      <h3><span class="nm" title=${c.name}>${c.name}</span><span class="tag ${COMMITTEE_ROLES.has(c.role) ? 'warn' : ''}">${ROLE_TEXT()[c.role]}</span>
        ${status !== 'current' ? html`<span class="tag ${status === 'former' ? 'bad' : 'acc'}" data-status=${status}>${STATUS_TEXT()[status]}</span>` : nothing}
        ${this.contextUnitId && this.contextUnitId !== c.unit_id ? html`<span class="tag" data-extra-here>${tr('יחידה נוספת')}</span>` : nothing}
        ${this.fileHref ? html`<a class="pill mini icon" data-open-file href=${this.fileHref} aria-label=${tr('תיק הדייר')} title=${tr('תיק הדייר')}><sw-icon name="case" size="15"></sw-icon></a>` : nothing}
        ${this.canManage ? html`<span class="acts">
          <button type="button" class="pill mini icon" data-edit aria-label=${tr('עריכה')} title=${tr('עריכה')} @click=${() => this.fire('card-edit')}><sw-icon name="edit" size="15"></sw-icon></button>
          <button type="button" class="pill mini icon" data-move aria-label=${tr('העברה')} title=${tr('העברה')} @click=${() => this.fire('card-move')}><sw-icon name="move" size="15"></sw-icon></button>
          <button type="button" class="pill mini icon" data-add-unit aria-label=${tr('הוספת יחידה נוספת')} title=${tr('הוספת יחידה נוספת')} @click=${() => this.fire('card-unit-add')}><sw-icon name="link" size="15"></sw-icon></button>
          <button type="button" class="pill mini icon danger" data-remove aria-label=${tr('הסרה')} title=${tr('הסרה')} @click=${() => this.fire('card-remove')}><sw-icon name="trash" size="15"></sw-icon></button>
        </span>` : nothing}</h3>
      ${this.phoneRow(c)}
      ${this.watchRow(c)}
      ${this.canManage ? html`<new-number-bills card-id=${c.id} .revision=${c.revision} ?watched=${!!c.number_watch} @new-number=${(e: CustomEvent<NewNumberSaid>) => this.numberSaid(e.detail)}></new-number-bills>` : nothing}
      ${c.wa_consent ? html`<div class="kv"><span class="k">${tr('וואטסאפ')}</span>
        <span class="v"><span class="tag ${c.wa_consent === 'yes' ? 'ok' : c.wa_consent === 'no' ? 'bad' : ''}" data-consent=${c.wa_consent}>${CONSENT_TEXT()[c.wa_consent]}</span></span>
        <span class="muted">${c.wa_consent_via ? CONSENT_VIA_TEXT()[c.wa_consent_via] : ''}</span></div>` : nothing}
      ${dates ? html`<div class="kv"><span class="k">${tr('מגורים')}</span><span class="v muted">${c.lives_from ? tr('מ־{d}', { d: dayText(c.lives_from) }) : ''}${c.lives_from && c.lives_until ? ' · ' : ''}${c.lives_until ? tr('עד {d}', { d: dayText(c.lives_until) }) : ''}</span><span></span></div>` : nothing}
      ${this.unitsRow(c)}
      ${this.joinRow(c)}
      ${this.holdRow(c)}
      ${this.appRows(c)}
      ${c.note ? html`<div class="kv"><span class="k">${tr('הערה')}</span><span class="v note" title=${c.note}>${c.note}</span><span></span></div>` : nothing}
      ${this.split ? html`<div class="dpager lpager" data-card-pager><sw-pager .page=${this.linePage} .pages=${this.linePages} @page-change=${(e: CustomEvent<{ page: number }>) => this.turnTo(e.detail.page)}></sw-pager></div>` : nothing}
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tenants-resident-card': TenantsResidentCard;
  }
}
