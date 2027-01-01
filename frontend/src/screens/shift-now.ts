import { css, html, nothing, type PropertyValues } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-avatar';
import '../components/sw-button';
import '../components/sw-icon';
import '../components/sw-page';
import '../components/sw-pager';
import '../components/sw-state-panel';
import type { IconName } from '../components/sw-icon';
import { ApiError } from '../api/client';
import { acknowledgeHandover, shiftCurrent, shiftSummary, type ShiftHandoverCurrent, type ShiftSummary } from '../api/shift-handover';
import { leadFigures } from '../api/shift-handover-logic';
import { canNav, onMeEvent } from '../api/session';
import { shiftArea, type ShiftAlert, type ShiftEnd, type ShiftEvent, type PlannedTask, type ShiftNow, type SlotPerson, type TeamHandover, type TeamNow } from '../api/shift-area';
import { ControlScreen } from '../components/control-screen';
import { ToastController } from '../components/toast-controller';
import { tr } from '../i18n/msg/shift-area';
import { figureLabel, sh } from '../i18n/shift-handover';
import { SHIFT_NOW_VIEWS } from '../shell/nav';
import { areaPartsCss, areaScreenCss } from '../shift/area-css';
import { refreshShiftAccess, shiftNeedsTeam } from '../shift/area-store';
import '../shift/team-setup';
import { clockIn, dm, failText, inOrder, runningOf, shortNames, todayIn } from '../shift/area-text';
import { handoverCss, handoverView } from '../shift/handover-view';
import { plannedRow } from '../shift/planned-row';
import { doneText, staleLine, staleText } from '../shift/stale-line';
import { refreshShift } from '../shift/store';
import '../shift/end-shift-sheet';
import '../shift/event-dialog';
import '../shift/history-sheet';
import '../shift/shift-alert';
import '../shift/task-steps';
import '../shift/team-handover';

const POLL_MS = 30_000;
const MAINTENANCE_HREF = '#/tickets/maintenance';
const ICONS: Readonly<Record<string, IconName>> = { tickets: 'ticket', alarms: 'bell', incidents: 'warning', doors: 'door', devices: 'offline', temperature: 'thermometer', elevators: 'elevator', generator: 'bolt' };
/** The end of a shift for who does not read the handovers of the site: the server gave everything the sheet needs. */
const currentOf = (e: ShiftEnd): ShiftHandoverCurrent => ({ access: 'scoped', previous: null, zone: e.zone, latest: null, pending: false, draft: { from: e.from, source: 'last_handover', default_hours: e.default_hours, items: e.items, previous_id: e.previous_id } });
type Mate = SlotPerson & { team: string; until: string };

/**
 * SHIFT-SCREENS-2820: משמרת › עכשיו (`#/shift/now`), the shift while it runs: an alert that waits for one of them, who is on it and who
 * comes next, the events, the last handover, and the figures of the summary. A phone opens on "המשמרת שלי". The whole summary is the page
 * of SHIFT-HANDOVER-2640 (`?view=full`); without a team the shell draws that page here. The end of the shift takes the open events along.
 */
@customElement('shift-now')
export class ShiftNowScreen extends ControlScreen {
  protected readonly tabGroup = 'area';
  @state() private data: ShiftNow | null = null;
  @state() private alerts: readonly ShiftAlert[] = [];
  @state() private cur: ShiftHandoverCurrent | null = null;
  @state() private summary: ShiftSummary | null = null;
  /** The last read of the shift failed: what is drawn is from `data.at`. */
  @state() private stale = false;
  /** Whether the alerts are known: "nothing waits for you" is said only when they were read. */
  @state() private alertsRead: 'wait' | 'ok' | 'failed' = 'wait';
  @state() private handFailed = false;
  @state() private error = '';
  @state() private denied = false;
  @state() private view = '';
  @state() private writing = false;
  @state() private event: ShiftEvent | null = null;
  @state() private end: ShiftEnd | null = null;
  @state() private history = false;
  @state() private handed: { h: TeamHandover; head: string } | null = null;
  @state() private calling = false;
  @state() private setup = false;
  /** Which of the open alerts is drawn, by its id, from the first moment on: a new one does not push away the one that is read. Not states:
   * the drawing itself settles them. `known`: those that were drawn, or stood there when the page opened. */
  private alertId = '';
  private readonly known = new Set<string>();
  private readonly reads = { now: 0, alerts: 0, hand: 0 };
  private summing = false;
  @state() private steps: PlannedTask | null = null;
  @state() private busy = false;
  /** SCREEN-FIXES-2880: the list of who is on shift always shows a person. What the cards under it gave up for that: 0 nothing, 1 they are short, 2 only a handover that
   * waits for this reader is left, in one line, 3 none (one that waits is then a sign in the list's head). `gaveFor`: the drawing it was measured for; in another one they start whole again. */
  @state() private gave = 0;
  private gaveFor = '';
  private readonly toaster = new ToastController(this, { ms: 3200 });
  private timer = 0;
  private edge = 0;
  private off?: () => void;
  private readonly seen = () => { if (document.visibilityState === 'visible') void this.load(false); };

  static styles = [handoverCss, areaScreenCss, areaPartsCss, css`
    .body { grid-template: minmax(0, 1fr) auto / 22rem minmax(0, 1fr); }
    :host([data-layout='wide']) .body[data-planned] { grid-template-columns: 20rem minmax(20rem, 1fr) minmax(20rem, 24rem); }
    :host([data-layout='mid']) .body { grid-template: minmax(0, 1fr) auto / minmax(0, 1fr) 19rem; gap: var(--sw-s-3); }
    :host([data-layout='phone']) .body { grid-template: minmax(0, 1fr) / minmax(0, 1fr); }
    h2 { align-items: center; min-block-size: 2rem; }
    h2 small { flex: 1; }
    .tx small { font-size: var(--sw-fs-sm); }
    .mate { flex: none; display: flex; align-items: center; gap: var(--sw-s-3); min-inline-size: 0; }
    .next { margin: 0; padding-block-start: var(--sw-s-3); border-block-start: thin solid var(--sw-border); font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .item { flex: none; display: grid; grid-template-columns: 3rem minmax(0, 1fr) auto; gap: var(--sw-s-3); align-items: center; block-size: 3.75rem; padding: var(--sw-s-2) var(--sw-s-3); box-sizing: border-box; border-radius: var(--sw-r-md); background: var(--sw-surface-2); position: relative; }
    .item[data-open] { background: color-mix(in srgb, var(--sw-warning) 9%, var(--sw-surface)); }
    .item time { font-variant-numeric: tabular-nums; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .item .open { all: unset; display: grid; min-inline-size: 0; cursor: pointer; }
    .item .open::after { content: ''; position: absolute; inset: 0; border-radius: inherit; }
    .item .open:focus-visible::after { outline: var(--sw-focus-w) solid var(--sw-accent); outline-offset: -0.125rem; }
    .late { color: var(--sw-danger-text); font-weight: var(--sw-fw-semibold); }
    .nobody { color: var(--sw-warning-text); font-weight: var(--sw-fw-semibold); }
    .marks { position: relative; display: flex; align-items: center; gap: var(--sw-s-2); color: var(--sw-text-2); font-size: var(--sw-fs-xs); }
    :host([data-layout='phone']) .item { grid-template-columns: 2.75rem minmax(0, 1fr) auto; gap: var(--sw-s-2); }
    .strip { grid-column: 1 / -1; display: flex; align-items: center; gap: var(--sw-s-2) var(--sw-s-6); padding: var(--sw-s-3) var(--sw-s-4); border-radius: var(--sw-r-lg); background: var(--sw-surface); border: thin solid var(--sw-border); font-size: var(--sw-fs-sm); min-inline-size: 0; }
    .strip > b { color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
    .fig { display: inline-flex; align-items: center; gap: var(--sw-s-2); color: var(--sw-text-2); white-space: nowrap; }
    .fig b { font-size: var(--sw-fs-lg); font-variant-numeric: tabular-nums; color: var(--sw-heading); }
    .fig[data-tone], .fig[data-tone] b { color: var(--sw-warning-text); }
    .fig[data-tone='alarm'], .fig[data-tone='alarm'] b { color: var(--sw-danger-text); }
    .strip sw-button { margin-inline-start: auto; }
    /* two columns, so the team's handover above keeps the room of its first lines */
    :host([data-layout='phone']) .strip { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
    :host([data-layout='phone']) .strip sw-button { grid-area: 1 / 2; justify-self: end; margin: 0; }
    :host([data-layout='phone']) [data-team-hand] .fit { flex-shrink: 0; min-block-size: 3.75rem; }
    /* a small phone has room for two lines whole; a press opens the rest */
    :host([data-layout='phone']) .left { block-size: 3.75rem; }
    :host([data-layout='phone']) .left small { display: none; }
    .faces { display: flex; flex: none; }
    .faces sw-avatar + sw-avatar { margin-inline-start: calc(-1 * var(--sw-s-2)); }
    .faces sw-avatar { border-radius: 50%; box-shadow: 0 0 0 0.125rem var(--sw-surface); }
    .mine { background: var(--sw-accent-soft); border-color: color-mix(in srgb, var(--sw-accent) 40%, transparent); }
    .mine strong { font-size: var(--sw-fs-lg); }
    .more { flex: none; display: flex; align-items: center; justify-content: space-between; gap: var(--sw-s-3); }
    .left { flex: none; position: relative; box-sizing: border-box; block-size: 5rem; padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); font-size: var(--sw-fs-sm); overflow: hidden; }
    .left .open { all: unset; display: grid; inline-size: 100%; min-inline-size: 0; cursor: pointer; }
    .left .open::after { content: ''; position: absolute; inset: 0; border-radius: inherit; }
    .left .open:focus-visible::after { outline: var(--sw-focus-w) solid var(--sw-accent); outline-offset: -0.125rem; }
    .left small { color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    [data-team-hand] { flex: none; }
    [data-team-hand].grow { flex: 1; }
    [data-team-hand]:not(.grow) .fit { flex: none; block-size: calc(var(--n) * 5rem + (var(--n) - 1) * var(--sw-s-2)); }
    .hand { --hv-lines: 3; flex: none; }
    :host([data-layout='mid']) .hand { --hv-lines: 2; }
    :host .hand[data-short] { --hv-lines: 1; }
    .hand > p { margin: 0; }
    [data-hand-waits] { min-block-size: 1.75rem; box-sizing: border-box; text-decoration: none; }
    [data-hand-waits]:focus-visible { outline: var(--sw-focus-w) solid var(--sw-accent); outline-offset: 0.125rem; }
  `];

  connectedCallback() {
    super.connectedCallback();
    void this.load(true);
    this.timer = window.setInterval(() => { if (document.visibilityState === 'visible') void this.load(false); }, POLL_MS);
    document.addEventListener('visibilitychange', this.seen);
    this.off = onMeEvent((env) => { if (env.type === 'notification' || env.type === 'notification_state') void this.loadAlerts(); });
  }
  disconnectedCallback() {
    window.clearInterval(this.timer);
    window.clearTimeout(this.edge);
    document.removeEventListener('visibilitychange', this.seen);
    this.off?.();
    super.disconnectedCallback();
  }
  protected willUpdate(changed: PropertyValues) {
    super.willUpdate(changed);
    const d = this.data;
    const latest = this.cur?.latest;
    const key = JSON.stringify([this.height, this.layout, latest?.id, latest?.can_read, this.alerts.length > 0, d && [this.mates(d).length, !!this.planned(d), d.teams.map((t) => [t.handovers?.length, !!t.next])]]);
    if (key === this.gaveFor) return;
    this.gaveFor = key;
    this.gave = 0;
  }
  protected updated() {
    super.updated();
    this.makeRoom();
    requestAnimationFrame(() => this.makeRoom()); // the pager draws itself a moment later and takes room from the rows
  }
  private makeRoom() {
    const box = this.renderRoot.querySelector<HTMLElement>('[data-fit="mates"]');
    const row = box?.firstElementChild as HTMLElement | null | undefined;
    if (box && row?.offsetHeight && box.clientHeight < row.offsetHeight && this.gave < 3) this.gave += 1;
  }

  /** A shift that ends before the next read is read again when it ends. */
  private watchEnd(d: ShiftNow) {
    window.clearTimeout(this.edge);
    const ends = d.teams.flatMap((t) => (t.slot ? [t.slot, ...t.also] : t.also)).map((s) => Date.parse(s.to) - Date.parse(d.at)).filter((ms) => ms > 0 && ms < POLL_MS);
    if (ends.length) this.edge = window.setTimeout(() => void this.load(false), Math.min(...ends) + 1000);
  }
  /** Whether the shift that is drawn was read just now. An answer that a later read passed is not drawn: it is from before what was done here. */
  private async load(first: boolean): Promise<boolean> {
    const n = ++this.reads.now;
    void this.loadAlerts();
    if (canNav('reports.shift')) void this.loadHandover(first || !this.summary); // figures that did not come are asked for again
    else this.cur = null;
    try {
      const d = await shiftArea.now();
      if (n !== this.reads.now) return true;
      this.data = d;
      this.watchEnd(d);
      this.stale = false;
      this.error = '';
      this.denied = false;
      return true;
    } catch (e) {
      if (n !== this.reads.now) return true;
      this.denied = e instanceof ApiError && (e.status === 403 || e.status === 404);
      if (this.denied) this.data = null;
      if (this.data) this.stale = true;
      else this.error = failText(e);
      return false;
    }
  }
  /** The alerts are a part of their own (the row SHIFT-ALERT-2820): a server without them shows the shift all the same. */
  private async loadAlerts() {
    const n = ++this.reads.alerts;
    try {
      const { items } = await shiftArea.alerts();
      if (n !== this.reads.alerts) return;
      this.alerts = items;
      this.alertsRead = 'ok';
    } catch (e) {
      if (n !== this.reads.alerts) return;
      const none = e instanceof ApiError && e.status === 404;
      if (none) this.alerts = [];
      this.alertsRead = none ? 'ok' : 'failed';
    }
  }
  private async loadHandover(summary: boolean) {
    const n = ++this.reads.hand;
    const figures = summary && !this.summing; // one that is slower than the refresh is waited for, never asked for again meanwhile
    if (figures) this.summing = true;
    try {
      const cur = await shiftCurrent().catch((e: unknown) => {
        if (n === this.reads.hand && e instanceof ApiError && (e.status === 403 || e.status === 404)) this.cur = null; // the screen follows the answer of the server
        throw e;
      });
      if (n === this.reads.hand) this.cur = cur; // else a later read answered already
      if (figures) this.summary = await shiftSummary({ from: cur.draft.from });
      if (n === this.reads.hand) this.handFailed = false;
    } catch {
      if (n !== this.reads.hand) return;
      this.handFailed = true; // the shift itself is drawn without the figures
    } finally {
      if (figures) this.summing = false;
    }
  }
  private async act(run: () => Promise<unknown>, text: string) {
    if (this.busy) return;
    this.busy = true;
    let done = false;
    try {
      await run();
      done = true;
    } catch (e) {
      this.toaster.show(failText(e));
    } finally {
      this.busy = false;
    }
    const read = await this.load(false);
    if (done) this.toaster.show(doneText(text, read));
  }
  private async call(p: Pick<SlotPerson, 'user_id'>) {
    try {
      window.location.href = `tel:${(await shiftArea.call(p.user_id)).tel}`;
    } catch (e) {
      const refused = e instanceof ApiError && (e.status === 403 || e.status === 404);
      this.toaster.show(refused ? tr('אפשר לחייג רק למי שבאותה משמרת, או כשמנהלים את הצוות.') : failText(e));
    }
  }
  private async endShift(team: string | null = null) {
    if (this.busy) return;
    this.busy = true;
    try {
      const [cur, end] = await Promise.all([canNav('reports.shift') ? shiftCurrent() : null, shiftArea.end(team)]);
      if (cur) this.cur = cur;
      this.end = end;
    } catch (e) {
      this.toaster.show(failText(e));
    } finally {
      this.busy = false;
    }
  }

  /** When a slot ends, with its day when it is not today. */
  private until(d: ShiftNow, iso: string): string {
    const day = todayIn(d.zone, Date.parse(iso));
    return day === todayIn(d.zone, Date.parse(d.at)) ? clockIn(d.zone, iso) : `${dm(day)} ${clockIn(d.zone, iso)}`;
  }
  private mates(d: ShiftNow): Mate[] {
    return d.teams.flatMap((t) => runningOf(t).map(({ person, slot }) => ({ ...person, team: t.team.name, until: this.until(d, slot.to) })));
  }
  private left(min: number): string {
    const h = Math.round(min / 6) / 10;
    return min < 60 ? (min === 1 ? tr('נשארה דקה') : tr('נשארו {n} דקות', { n: min })) : h === 1 ? tr('נשארה שעה') : tr('נשארו {h} שעות', { h });
  }
  private nextOf(t: TeamNow): string {
    return t.next?.people.length ? t.next.people.map((p) => p.name).join(', ') : '';
  }

  private onShift(d: ShiftNow, left = false) {
    const mates = this.mates(d);
    const next = d.teams.find((t) => t.team.id === d.mine?.team_id && t.next) ?? d.teams.find((t) => t.next);
    const short = d.teams.reduce((n, t) => n + (t.slot?.missing ?? 0) + t.also.reduce((k, s) => k + s.missing, 0), 0);
    return html`<section class="card grow" data-on-shift><h2>${tr('עכשיו במשמרת')}<small>${mates.length || ''}</small>${short ? html`<span class="tag" data-tone="bad">${short === 1 ? tr('חסר עובד אחד') : tr('{n} עובדים חסרים', { n: short })}</span>` : nothing}${(left || this.gave > 2) && this.due ? this.waits(!!short) : nothing}</h2>
      ${mates.length ? this.fitList('mates', mates, (m) => html`<div class="mate" role="listitem"><sw-avatar name=${m.name} size="36" decorative></sw-avatar><span class="tx"><strong class="cut" dir="auto">${m.me ? tr('אני') : m.name}</strong><small class="cut">${tr('{t}, עד {h}', { t: m.team, h: m.until })}</small></span>
        ${m.me ? nothing : html`<sw-button iconOnly size="sm" icon="phone" label=${tr('חיוג אל {n}', { n: m.name })} @click=${() => void this.call(m)}></sw-button>`}</div>`) : html`<p class="note">${tr('אין עכשיו אף אחד במשמרת.')}</p>`}
      ${next?.next && this.gave < 3 ? html`<p class="next cut" title=${this.nextOf(next)}>${tr('הבאים ב{t}, {h}: {n}', { t: next.team.name, h: this.until(d, next.next.from), n: this.nextOf(next) || tr('עוד לא שובץ') })}</p>` : nothing}</section>`;
  }
  /** A handover that waits for this reader and has no room of its own: a sign that leads to the page where it is read and acknowledged. `tight`: beside another sign, its picture alone. */
  private waits(tight: boolean) {
    const said = `${sh('handoverTitle')}: ${sh('stWaiting')}`;
    return html`<a class="tag" data-tone="warn" data-hand-waits href="#/shift/now?view=full" title=${said} aria-label=${said}><sw-icon name="clock" size="16"></sw-icon>${tight ? nothing : sh('handoverTitle')}</a>`;
  }
  /** The same sign where the list of who is on shift is not drawn: the two other parts of a phone, and a shift that could not be read. */
  private waitsAlone() {
    return this.due ? html`<div class="rows">${this.waits(false)}</div>` : nothing;
  }
  /** An event opens on a press; who may close it closes it on its own line. */
  private eventRow(d: ShiftNow, e: ShiftEvent, todo = false) {
    const phone = this.layout === 'phone';
    const day = todayIn(d.zone, Date.parse(e.at));
    const where = [e.place?.name ?? '', e.from_earlier_shift ? tr('מהמשמרת הקודמת') : todo ? '' : e.handler?.name ?? ''].filter(Boolean).join(' · ');
    const close = () => void this.act(() => shiftArea.saveEvent(e.id, { revision: e.revision, state: 'done' }), tr('האירוע נסגר.'));
    const open = e.state === 'open';
    return html`<div class="item" role="listitem" data-event=${e.id} ?data-open=${open}><time>${day === todayIn(d.zone, Date.parse(d.at)) ? clockIn(d.zone, e.at) : dm(day)}</time>
      <button type="button" class="open" @click=${() => { this.event = e; this.writing = true; }}><span class="tx"><strong class="cut" dir="auto">${e.title}</strong><small class="cut">${where}</small></span></button>
      <span class="marks">${e.photo && !phone ? html`<span title=${tr('יש תמונה')}><sw-icon name="image" size="16"></sw-icon></span>` : nothing}${e.ticket_id && !phone ? html`<span title=${tr('נפתחה פנייה')}><sw-icon name="ticket" size="16"></sw-icon></span>` : nothing}
        ${todo && e.can_close ? html`<sw-button size="sm" icon="check" ?disabled=${this.busy} data-close @click=${close}>${tr('טופל')}</sw-button>` : html`<span class="tag" data-tone=${open ? 'warn' : 'ok'}>${open ? tr('פתוח') : tr('טופל')}</span>${open && e.can_close && !phone ? html`<sw-button iconOnly size="sm" icon="check" label=${tr('סימון כטופל')} ?disabled=${this.busy} data-close @click=${close}></sw-button>` : nothing}`}</span></div>`;
  }
  private eventsCard(d: ShiftNow) {
    return html`<section class="card grow" data-events><h2>${tr('אירועים')}<small>${d.events.open ? tr('{n} פתוחים', { n: d.events.open }) : ''}</small></h2>
      ${d.events.items.length ? this.fitList('events', inOrder(d.events.items), (e) => this.eventRow(d, e)) : html`<p class="note">${tr('עוד לא נרשם אירוע במשמרת הזו.')}</p>`}</section>`;
  }
  /** What the maintenance planned for this shift; no card without the module or without the right to it. */
  private planned(d: ShiftNow) {
    return d.planned?.available ? d.planned : null;
  }
  private readonly showSteps = (t: PlannedTask) => { this.steps = t; };
  /** One line for the whole list: it says something about the people of a team, and is the same for each of its tasks. */
  private noReminder(items: readonly PlannedTask[]) {
    return items.some((t) => t.no_reminder) ? html`<p class="note" data-no-reminder>${tr('עובד בלי הרשאת תחזוקה רואה את המשימה במסך המשמרת, ולא מקבל עליה תזכורת.')}</p>` : nothing;
  }
  private plannedCard(d: ShiftNow) {
    const p = this.planned(d);
    if (!p) return nothing;
    const today = todayIn(d.zone, Date.parse(d.at));
    return html`<section class="card grow" data-planned><h2>${tr('מתוכנן למשמרת')}<small></small>${p.can_add && this.layout !== 'phone' ? html`<sw-button size="sm" variant="ghost" icon="plus" data-add-task @click=${() => { window.location.hash = MAINTENANCE_HREF; }}>${tr('משימה')}</sw-button>` : nothing}</h2>
      ${p.items.length ? this.fitList('planned', p.items, (t) => plannedRow(t, d.zone, today, this.showSteps)) : html`<p class="note">${tr('אין משימות שמתוכננות למשמרת הזו.')}</p>`}
      ${this.noReminder(p.items)}${p.more ? html`<p class="note">${p.items.some((t) => t.link) ? html`<a href=${MAINTENANCE_HREF}>${tr('ועוד {n} בתחזוקה', { n: p.more })}</a>` : tr('ועוד {n} משימות', { n: p.more })}</p>` : nothing}</section>`;
  }
  /** The last handover of the site waits for this reader. */
  private get due(): boolean {
    return this.cur?.access === 'site' && !!this.cur.latest?.can_read;
  }
  private get siteHand() {
    return this.cur?.access === 'site' ? this.cur.latest : null;
  }
  private handCard() {
    const h = this.siteHand;
    if (!h || !this.cur || this.gave > (h.can_read ? 2 : 1)) return nothing;
    // on a tablet it stands over the list of who is on shift: while it waits its key is in its head, and who read it already waits for the next drawing
    const tight = (this.layout === 'mid' || this.gave > 0) && h.can_read;
    const ack = h.can_read ? html`<sw-button ?block=${!tight} variant="primary" icon="check" ?disabled=${this.busy} data-shift-ack @click=${() => void this.act(async () => { await acknowledgeHandover(h.id); void refreshShift(); await this.loadHandover(false); }, sh('acked'))}>${sh('ack')}</sw-button>` : nothing;
    return html`<section class="card hand" data-hand ?data-short=${this.gave > 0}><h2>${sh('handoverTitle')}${tight ? html`<small></small>${ack}` : nothing}</h2>${this.gave > 1 ? html`<p class="cut" dir="auto">${h.notes || (h.items.length ? `${sh('itemsTitle')}: ${h.items.length}` : sh('noNotes'))}</p>` : handoverView(h, this.cur.zone, { maxItems: this.gave ? 0 : 2, brief: tight || this.gave > 0 })}
      ${tight ? nothing : ack}</section>`;
  }
  /** Every handover of the team's last two shifts. The one that is drawn above as the handover of the whole site is not said twice. */
  private teamHand(d: ShiftNow, gave = 0) {
    if (gave > 1) return nothing;
    const site = this.siteHand;
    const own = d.mine?.team_id;
    const all = d.teams.flatMap((t) => t.handovers ?? []).filter((h) => !site || h.notes !== site.notes || Math.abs(Date.parse(h.at) - Date.parse(site.created_at)) > 60_000)
      .sort((a, b) => Number(b.team_id === own) - Number(a.team_id === own) || Date.parse(b.at) - Date.parse(a.at));
    if (!all.length) return nothing;
    const phone = this.layout === 'phone';
    const teamOf = (h: TeamHandover) => d.teams.find((t) => t.team.id === h.team_id)?.team.name ?? '';
    const many = new Set(all.map((h) => h.team_id)).size > 1;
    const head = (h: TeamHandover) => [many ? teamOf(h) : '', h.part_name, h.by?.name, this.until(d, h.at)].filter(Boolean).join(', ');
    const rows = Math.min(all.length, this.layout === 'wide' && !site && !gave ? 2 : 1);
    return html`<section class="card ${phone ? 'grow' : ''}" data-team-hand style=${phone ? nothing : `--n: ${rows}`}><h2>${many || !all[0] ? tr('מסירות של הצוותים') : tr('המסירה של {t}', { t: teamOf(all[0]) })}<small>${all.length > 1 ? all.length : ''}</small></h2>
      ${this.fitList('hands', all, (h) => {
        const open = h.open_events.filter((e) => e.state === 'open').map((e) => e.title).join(', ');
        return html`<div class="left" role="listitem" data-handover=${h.id}><button type="button" class="open" @click=${() => { this.handed = { h, head: head(h) }; }}><strong class="cut">${head(h)}</strong>
          <span class="cut" dir=${h.notes ? 'auto' : nothing}>${h.notes.split('\n')[0] || tr('בלי הערות')}</span>${open ? html`<small class="cut">${tr('נשארו פתוחים: {n}', { n: open })}</small>` : nothing}</button></div>`;
      })}</section>`;
  }
  private noSummary(d: ShiftNow) {
    if (this.cur || this.summary || this.teamHand(d) !== nothing) return nothing;
    if (!canNav('reports.shift')) return html`<p class="note">${tr('עוד אין מסירה של הצוות.')}</p>`;
    return this.handFailed ? staleLine(tr('הסיכום לא נטען.'), () => void this.loadHandover(true)) : html`<div class="sk" role="status" aria-busy="true" aria-label=${tr('הסיכום המלא')}></div>`;
  }
  /** What could not be read, said until it is read again. */
  private unread(d: ShiftNow) {
    const alerts = this.alertsRead === 'failed';
    if (!this.stale && !alerts) return nothing;
    return staleLine([this.stale ? staleText(d.zone, d.at) : '', alerts ? tr('לא הצלחנו לבדוק אם יש התראות.') : ''].filter(Boolean).join(' '), () => void this.load(false), alerts);
  }
  private strip() {
    const s = this.summary;
    if (!s) return nothing;
    const figs = s.sections.filter((x) => x.attention > 0).flatMap((x) => leadFigures(x, 1).filter((f) => f.n > 0).map((f) => ({ ...f, section: x.key }))).slice(0, 4);
    return html`<div class="strip" data-summary><b>${tr('מה קרה במערכת')}</b>${figs.length ? figs.map((f) => html`<span class="fig" data-tone=${f.tone || nothing}><sw-icon name=${ICONS[f.section] ?? 'info'} size="18"></sw-icon>${s.sections.find((x) => x.key === f.section)?.title}: ${figureLabel(f.section, f.key, false)}<b>${f.minutes ? Math.round(f.n / 6) / 10 : f.n}</b></span>`) : html`<span class="fig">${tr('משמרת שקטה')}</span>`}
      <sw-button size="sm" data-full @click=${() => { window.location.hash = '#/shift/now?view=full'; }}>${tr('הסיכום המלא')}</sw-button></div>`;
  }
  private alertBox(zone: string) {
    const rank = (a: ShiftAlert) => (a.can_take ? 0 : a.taken_by?.me ? 1 : a.state === 'waiting' ? 2 : 3);
    const open = this.alerts.filter((a) => a.state === 'waiting' || a.state === 'taken').sort((a, b) => rank(a) - rank(b) || b.first_at.localeCompare(a.first_at));
    const at = Math.max(0, open.findIndex((a) => a.notification_id === this.alertId));
    const top = open[at];
    if (!top) return nothing;
    for (const a of this.known.size ? [top] : open) this.known.add(a.notification_id);
    this.alertId = top.notification_id;
    const fresh = open.find((a) => !this.known.has(a.notification_id));
    const see = (id = '') => { this.alertId = id; this.requestUpdate(); };
    return html`<shift-alert ?phone=${this.layout === 'phone'} .alert=${top} zone=${zone} @call=${(e: CustomEvent<string>) => void this.call({ user_id: e.detail })} @say=${(e: CustomEvent<string>) => this.toaster.show(e.detail)}
        @changed=${(e: CustomEvent<ShiftAlert | null>) => { const next = e.detail; if (next) this.alerts = this.alerts.map((a) => (a.notification_id === next.notification_id ? next : a)); void this.loadAlerts(); void refreshShiftAccess(); }}></shift-alert>
      ${open.length > 1 ? html`<div class="more" data-more-alerts><span class="note" role="status">${fresh ? html`<sw-button size="sm" icon="bell" data-new-alert @click=${() => see(fresh.notification_id)}>${tr('הגיעה התראה חדשה')}</sw-button>` : tr('התראות פתוחות: {n}', { n: open.length })}</span><sw-pager .page=${at + 1} .pages=${open.length} @page-change=${(e: CustomEvent<{ page: number }>) => see(open[e.detail.page - 1]?.notification_id)}></sw-pager></div>` : nothing}`;
  }
  /** Two columns, two cards in a column beside what is open: with a third one the list of who is on shift had no whole row. What was planned, or
   * the team's handover beside the one of the site, stands under the events; an open alert takes that room. A handover that this reader has to
   * acknowledge comes before the one of the team. */
  private mid(d: ShiftNow) {
    const box = this.alertBox(d.zone);
    const plan = this.plannedCard(d);
    const calm = box === nothing;
    const bare = !this.planned(d)?.items.length; // "nothing was planned" does not take the place of what waits for this reader
    const site = !!this.siteHand && (plan === nothing || (this.due && (calm || bare))); // its place is kept also when it gave its room up
    const under = !calm ? nothing : plan !== nothing ? plan : site ? this.teamHand(d) : nothing;
    const third = site ? this.handCard() : !calm && plan !== nothing ? (this.gave > 2 ? nothing : plan) : this.teamHand(d, this.gave);
    return html`<div class="col">${box}${this.eventsCard(d)}${under}</div><div class="col">${this.onShift(d, !site)}${third}</div>`; // left out for the plan: the sign says that it waits
  }
  /** A wide screen has room for the third card in the first column; any other (up to a full screen of 1080) puts it under the events. An open alert takes that room: the card
   * then stays in the first column, and only a laptop leaves it out. */
  private wide(d: ShiftNow) {
    const box = this.alertBox(d.zone);
    const low = !!this.siteHand && window.matchMedia(box === nothing ? '(max-height: 66em)' : '(max-height: 53em)').matches;
    return html`<div class="col">${this.onShift(d)}${this.handCard()}${low || this.due ? nothing : this.teamHand(d, this.gave)}</div><div class="col">${box}${this.eventsCard(d)}${low && !this.due && box === nothing ? this.teamHand(d) : nothing}</div>`;
  }
  /** The worker's phone: my shift and who is with me, then what is mine to do. */
  private mine(d: ShiftNow) {
    const m = d.mine;
    const mates = this.mates(d).filter((x) => !x.me);
    const shorten = shortNames(mates.map((x) => x.name));
    const team = d.teams.find((t) => t.team.id === m?.team_id)?.team.name ?? '';
    const box = this.alertBox(d.zone);
    const today = todayIn(d.zone, Date.parse(d.at));
    const todo = [...(this.planned(d)?.items ?? []).filter((t) => t.state !== 'done' && (t.can_do || (!t.link && t.unassigned))).map((t) => () => plannedRow(t, d.zone, today, this.showSteps)),
      ...inOrder(d.events.items).filter((e) => e.state === 'open' && (e.from_earlier_shift || e.handler?.me)).map((e) => () => this.eventRow(d, e, true))];
    return html`<div class="col">${box}
      <section class="card mine" data-mine><span class="tx"><strong class="cut">${!m ? tr('אין לך משמרת עכשיו') : m.role === 'backup' ? tr('גיבוי של {t}', { t: team }) : `${m.part_name}, ${m.start}–${m.end}`}</strong><small class="cut">${m ? [this.stale ? '' : this.left(m.remaining_min), m.next_people.length ? tr('הבאים: {n}', { n: m.next_people.join(', ') }) : ''].filter(Boolean).join('. ') : tr('המשמרות הבאות נמצאות בלוח')}</small></span></section>
      ${mates.length ? html`<section class="card" data-with><h2>${m ? tr('איתי במשמרת') : tr('במשמרת עכשיו')}<small>${mates.length}</small></h2><div class="mate"><span class="faces">${mates.slice(0, 4).map((x) => html`<sw-avatar name=${x.name} size="36" decorative></sw-avatar>`)}</span><span class="tx"><small class="cut">${mates.map((x) => shorten(x.name)).join(', ')}</small></span><sw-button iconOnly icon="phone" label=${tr('חיוג לאחד מהמשמרת')} aria-expanded=${String(this.calling)} data-call @click=${() => { this.calling = !this.calling; }}></sw-button></div>
        ${this.calling ? html`<div class="pick" role="group" aria-label=${tr('חיוג לאחד מהמשמרת')}>${mates.slice(0, 6).map((x) => html`<button type="button" @click=${() => void this.call(x)}><sw-icon name="phone" size="16"></sw-icon><span class="cut" dir="auto">${x.name}</span></button>`)}</div>` : nothing}</section>` : nothing}
      ${box !== nothing || this.calling ? nothing : html`<section class="card grow" data-todo><h2>${tr('מה עליי')}</h2>${todo.length ? html`${this.fitList('todo', todo, (draw) => draw())}${this.noReminder(this.planned(d)?.items ?? [])}` : html`<p class="note">${this.stale || this.alertsRead === 'failed' ? tr('לא הצלחנו לבדוק מה מחכה לך.') : this.alertsRead === 'wait' ? tr('בודקים מה מחכה לך.') : tr('אין כרגע משהו שמחכה לך.')}</p>`}</section>`}</div>`;
  }

  render() {
    const d = this.data;
    const phone = this.layout === 'phone';
    const toast = this.toaster.text ? html`<div class="toast" role="status" aria-live="polite">${this.toaster.text}</div>` : nothing;
    if (shiftNeedsTeam()) {
      return html`<sw-page heading=${tr('עכשיו')} data-shift-now><sw-state-panel icon="users" state="empty" heading=${tr('עוד אין צוות')} hint=${tr('בוחרים מי בצוות, מתי עובדים וכמה צריך בכל משמרת. הלוח מתמלא לבד, וההתראות מגיעות למי שבמשמרת.')}
        actionLabel=${tr('הצוות הראשון')} @action=${() => { this.setup = true; }}></sw-state-panel></sw-page>
        <shift-team-setup ?phone=${phone} .open=${this.setup} today=${d ? todayIn(d.zone, Date.parse(d.at)) : todayIn(Intl.DateTimeFormat().resolvedOptions().timeZone)} @close=${() => { this.setup = false; }} @saved=${(e: CustomEvent<string>) => { this.setup = false; this.toaster.show(e.detail); void refreshShiftAccess().then(() => this.load(true)); }}></shift-team-setup>${toast}`;
    }
    if (!d) {
      return html`<sw-page heading=${tr('עכשיו')} data-shift-now>${this.error || this.denied ? this.waitsAlone() : nothing}${this.error && !this.denied ? this.alertBox(Intl.DateTimeFormat().resolvedOptions().timeZone) : nothing}${this.denied ? html`<sw-state-panel state="forbidden"></sw-state-panel>` : this.error ? html`<sw-state-panel state="error" heading=${tr('המשמרת לא נטענה')} hint=${this.error} actionLabel=${tr('ניסיון נוסף')} @action=${() => { this.error = ''; void this.load(true); }}></sw-state-panel>`
        : html`<div class="body"><div class="sk" role="status" aria-busy="true" aria-label=${tr('עכשיו')}></div>${phone ? nothing : html`<div class="sk"></div>`}</div>`}</sw-page>${toast}`;
    }
    const asked = SHIFT_NOW_VIEWS.find((v) => v.id === (this.view || this.params.get('view')))?.id ?? 'mine';
    const parts = this.layout === 'wide' ? html`${this.wide(d)}${this.planned(d) ? html`<div class="col">${this.plannedCard(d)}</div>` : nothing}${this.strip()}`
      : phone ? (asked === 'events' ? html`<div class="col">${this.eventsCard(d)}</div>` : asked === 'summary' ? html`<div class="col">${this.handCard()}${this.due ? nothing : this.teamHand(d)}${this.strip()}${this.noSummary(d)}</div>` : this.mine(d))
        : html`${this.mid(d)}${this.strip()}`;
    const m = d.mine;
    const site = this.cur?.access === 'site';
    const ends = site || !!d.can_end;
    return html`<sw-page heading=${tr('עכשיו')} subheading=${m && !phone ? `${m.part_name}, ${m.start}–${m.end}${this.stale ? '' : ` · ${this.left(m.remaining_min)}`}` : ''} data-shift-now>
      ${site && !phone ? html`<sw-button slot="actions" icon="history" data-history @click=${() => { this.history = true; }}>${sh('history')}</sw-button>` : nothing}
      ${ends ? html`<sw-button slot="actions" icon="check" data-end @click=${() => void this.endShift()}>${sh('endShift')}</sw-button>` : nothing}
      ${d.events.can_record ? html`<sw-button slot="primary" variant="primary" icon="plus" data-new-event @click=${() => { this.event = null; this.writing = true; }}>${tr('אירוע חדש')}</sw-button>` : nothing}
      ${this.unread(d)}${phone && asked !== 'summary' ? this.waitsAlone() : nothing}${phone ? html`<div class="rows">${this.tabRow('shift.now', SHIFT_NOW_VIEWS, asked, tr('עכשיו'), (id) => { this.view = id; })}</div>` : nothing}
      <div class="body" ?data-planned=${!!this.planned(d)}>${parts}</div></sw-page>
      <shift-team-handover ?phone=${phone} .handover=${this.handed?.h ?? null} .head=${this.handed?.head ?? ''} @close=${() => { this.handed = null; }}></shift-team-handover>
      <shift-event-dialog ?phone=${phone} .open=${this.writing} .event=${this.event} .now=${d} @done=${(e: CustomEvent<string>) => { this.writing = false; if (e.detail) { this.toaster.show(e.detail); } void this.load(false); }}></shift-event-dialog>
      ${this.steps ? html`<shift-task-steps .task=${this.steps} @close=${() => { this.steps = null; void this.load(false); }} @say=${(e: CustomEvent<string>) => this.toaster.show(e.detail)}></shift-task-steps>` : nothing}
      ${ends || this.end ? html`<shift-end-sheet .alert=${this.alerts.find((a) => a.state === 'taken' && a.taken_by?.me) ?? null} @alerts=${() => void this.loadAlerts()} .open=${!!this.end} .current=${this.end && (this.end.site === false || !this.cur) ? currentOf(this.end) : this.cur} .area=${this.end} .tasks=${(this.planned(d)?.items ?? []).filter((t) => t.state !== 'done').map((t) => (t.time ? `${t.title}, ${t.time}` : t.title))} @close=${() => { this.end = null; }} @moved=${() => void this.endShift(this.end?.team?.id ?? null)} @team=${(e: CustomEvent<string>) => void this.endShift(e.detail)} @sent=${() => { this.end = null; this.toaster.show(sh('esSent')); void refreshShift(); void this.load(true); }}></shift-end-sheet>` : nothing}${site ? html`<shift-history-sheet .open=${this.history} @close=${() => { this.history = false; }} @show-summary=${() => { this.history = false; window.location.hash = '#/shift/now?view=full'; }}></shift-history-sheet>` : nothing}${toast}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'shift-now': ShiftNowScreen;
  }
}
