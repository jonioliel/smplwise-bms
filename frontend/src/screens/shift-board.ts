import { css, html, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-avatar';
import '../components/sw-button';
import '../components/sw-icon';
import '../components/sw-page';
import '../components/sw-pager';
import '../components/sw-state-panel';
import { ApiError } from '../api/client';
import { shiftArea, type BoardTeam, type MissingSlot, type PartHours, type ShiftBoard, type Slot, type SlotRef, type Swap } from '../api/shift-area';
import { ControlScreen } from '../components/control-screen';
import { ToastController } from '../components/toast-controller';
import { tr } from '../i18n/msg/shift-area';
import { SHIFT_BOARD_VIEWS } from '../shell/nav';
import { areaPartsCss, areaScreenCss } from '../shift/area-css';
import { doneText, staleLine, staleText } from '../shift/stale-line';
import { shiftAccess } from '../shift/area-store';
import { DAYS, SHORT_DAYS, addDays, clockIn, dm, failText, hoursText, kindNames, offText, sameSlot, shortNames, slotText, swapText, todayIn, weekday } from '../shift/area-text';
import { linesOf, packTeams, partsOf } from '../shift/board-fit';
import '../shift/slot-dialog';
import '../shift/team-setup';

const POLL_MS = 60_000;
type View = 'week' | 'changes';

/**
 * SHIFT-SCREENS-2820: משמרת › לוח (`#/shift/board`), the plan of a week.
 *
 * A block per team, a lane per part of its day, and in each day everybody who works in it. A slot that misses a worker is drawn in red with
 * its numbers ("2 of 3") and stands in the list beside the board, with the swaps. A press on a slot opens it (shift/slot-dialog.ts).
 * A tablet shows one team at a time and a phone one day; the rows follow the tab settings (`shift.board`). Nothing scrolls: the board plans
 * its lines by the height it has, and teams that do not fit stand on the next page. No team yet: one button (shift/team-setup.ts).
 */
@customElement('shift-board')
export class ShiftBoardScreen extends ControlScreen {
  protected readonly tabGroup = 'area';
  @state() private data: ShiftBoard | null = null;
  @state() private error = '';
  @state() private denied = false;
  /** The last read failed: what is drawn is older. */
  @state() private stale = false;
  @state() private from: string | null = null;
  @state() private view: View = 'week';
  /** The team that is on the screen: the one of the tab row, or (SCREEN-FIXES-2880) the first one of the page of the wide week. */
  @state() private team = '';
  /** Where that team stands among the teams: when it is not there any more, the one that took its place is shown. */
  private teamAt = 0;
  @state() private day = '';
  @state() private open: SlotRef | null = null;
  @state() private swap = false;
  @state() private setup = false;
  @state() private busy = '';
  private readonly toaster = new ToastController(this, { ms: 3200 });
  private timer = 0;
  private read = 0;
  private address = '';

  static styles = [areaScreenCss, areaPartsCss, css`
    .body { grid-template: minmax(0, 1fr) / 23rem minmax(0, 1fr); }
    :host([data-layout='mid']) .body, :host([data-layout='phone']) .body { grid-template-columns: minmax(0, 1fr); }
    .week { --name: 6.5rem; position: relative; display: grid; grid-template-columns: var(--name) minmax(0, 1fr); column-gap: var(--sw-s-3); padding-block-end: var(--sw-s-4); }
    :host([data-layout='mid']) .week { --name: 5.25rem; }
    .days { grid-column: 2; display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); }
    .days span { font-size: var(--sw-fs-sm); color: var(--sw-text-2); padding-block-end: var(--sw-s-2); padding-inline-start: var(--sw-s-2); border-inline-start: thin solid var(--sw-border); white-space: nowrap; }
    .days span[data-today] { color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); }
    .tname { grid-column: 1 / -1; display: flex; align-items: center; gap: var(--sw-s-2); min-block-size: 2.5rem; font-size: var(--sw-fs-sm); color: var(--sw-text-2); border-block-start: thin solid var(--sw-border); min-inline-size: 0; }
    .tname b { color: var(--sw-heading); font-size: var(--sw-fs-base); font-weight: var(--sw-fw-semibold); }
    .tname sw-button { margin-inline-start: auto; }
    .lname { align-self: center; font-size: var(--sw-fs-sm); color: var(--sw-text-2); min-inline-size: 0; }
    .lname small { font-size: var(--sw-fs-xs); font-variant-numeric: tabular-nums; }
    .lane { z-index: 3; display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); block-size: calc(var(--lines) * 1.25rem + 0.875rem); margin-block-end: var(--sw-s-1); }
    .slot { margin: 0.1875rem 0.0625rem; box-sizing: border-box; display: grid; align-content: center; padding: 0 var(--sw-s-2); border-radius: var(--sw-r-sm); border: thin solid var(--sw-border-strong, var(--sw-border)); background: var(--sw-surface-2); color: var(--sw-text); font: inherit; font-size: var(--sw-fs-sm); line-height: 1.25rem; text-align: center; cursor: pointer; overflow: hidden; container-type: inline-size; min-inline-size: 0; }
    .slot:focus-visible { outline: var(--sw-focus-w) solid var(--sw-accent); outline-offset: 0.0625rem; }
    .slot span { display: block; }
    .slot .p { display: flex; justify-content: center; align-items: center; gap: var(--sw-s-1); min-inline-size: 0; }
    .slot .n1 { display: none; }
    @container (max-width: 6.25rem) { .slot .n1 { display: block; } .slot .n2 { display: none; } }
    .slot[data-state='past'] { color: var(--sw-text-3); background: var(--sw-surface); cursor: default; }
    .slot[data-state='now'] { background: var(--sw-accent-soft); border-color: var(--sw-accent); color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); }
    .slot [data-asked] { color: var(--sw-warning-text); font-weight: var(--sw-fw-semibold); }
    .slot[data-short] { border: 0.125rem dashed var(--sw-danger); background: color-mix(in srgb, var(--sw-danger) 5%, var(--sw-surface)); }
    .slot .miss { color: var(--sw-danger-text); font-weight: var(--sw-fw-semibold); font-variant-numeric: tabular-nums; }
    .slot .more { color: var(--sw-text-2); }
    @media (hover: hover) and (pointer: fine) { .slot[data-state='future']:not([data-short]):hover { background: var(--sw-surface-3); } }
    .backup { grid-column: 2; display: flex; align-items: center; gap: var(--sw-s-2); min-block-size: 2.25rem; margin-block-end: var(--sw-s-1); padding-inline: var(--sw-s-3); border-radius: var(--sw-r-sm); background: var(--sw-surface-2); font-size: var(--sw-fs-sm); min-inline-size: 0; }
    .nowline { position: absolute; inset-block: 0; inline-size: 0.125rem; background: var(--sw-danger); }
    .nowline span { position: absolute; inset-block-start: 100%; inset-inline-start: 0; margin-inline-start: -2.5rem; inline-size: 5rem; text-align: center; font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-semibold); color: var(--sw-danger-text); white-space: nowrap; }
    .track { z-index: 2; position: absolute; inset-block: 1.75rem var(--sw-s-4); inset-inline: calc(var(--name) + var(--sw-s-3)) 0; pointer-events: none; }

    .item { flex: none; display: flex; align-items: center; gap: var(--sw-s-3); padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; }
    .item b { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    .item .tx .tag { justify-self: start; margin-block-start: var(--sw-s-1); }
    .item .tx span:not(.tag) { font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .item .count { font-weight: var(--sw-fw-semibold); color: var(--sw-danger-text); white-space: nowrap; font-variant-numeric: tabular-nums; }
    .item[data-mine] { background: var(--sw-warning-soft); flex-wrap: wrap; }
    .yes { display: flex; gap: var(--sw-s-2); flex-basis: 100%; }
    .yes sw-button { flex: 1; }
    .calm { display: flex; align-items: center; gap: var(--sw-s-2); color: var(--sw-text-2); }

    .week7 { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: var(--sw-s-1); }
    .week7 button { position: relative; display: grid; justify-items: center; align-content: center; min-block-size: 3.25rem; padding: 0; border-radius: var(--sw-r-md); border: thin solid var(--sw-border); background: var(--sw-surface); color: var(--sw-text-2); font: inherit; font-size: var(--sw-fs-xs); cursor: pointer; font-variant-numeric: tabular-nums; }
    .week7 button b { font-size: var(--sw-fs-base); color: var(--sw-text); font-weight: var(--sw-fw-semibold); }
    .week7 button[aria-pressed='true'] { border-color: var(--sw-accent); background: var(--sw-accent-soft); color: var(--sw-accent-text); box-shadow: inset 0 0 0 0.0625rem var(--sw-accent); }
    .week7 button[aria-pressed='true'] b { color: var(--sw-accent-text); }
    .week7 button[data-short]::after { content: ''; position: absolute; inset-block-start: 0.3125rem; inset-inline-end: 0.3125rem; inline-size: 0.5rem; block-size: 0.5rem; border-radius: 50%; background: var(--sw-danger); }
    .week7 button:focus-visible, .dayshift:focus-visible { outline: var(--sw-focus-w) solid var(--sw-accent); outline-offset: 0.0625rem; }
    .dayshift { flex: none; display: grid; gap: var(--sw-s-2); padding: var(--sw-s-3); border-radius: var(--sw-r-md); border: thin solid transparent; background: var(--sw-surface-2); color: var(--sw-text); font: inherit; text-align: start; cursor: pointer; min-inline-size: 0; }
    .dayshift[data-state='now'] { background: var(--sw-accent-soft); }
    .dayshift[data-state='now'] sw-avatar { border-radius: 50%; background: var(--sw-surface); }
    .dayshift[data-short] { border: 0.125rem dashed var(--sw-danger); background: color-mix(in srgb, var(--sw-danger) 5%, var(--sw-surface)); }
    .dayshift .h { display: flex; align-items: baseline; gap: var(--sw-s-2); font-size: var(--sw-fs-sm); color: var(--sw-text-2); font-variant-numeric: tabular-nums; }
    .dayshift .h b { font-size: var(--sw-fs-base); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
    .dayshift .h em { margin-inline-start: auto; font-style: normal; font-weight: var(--sw-fw-semibold); }
    .dayshift[data-short] .h em { color: var(--sw-danger-text); }
    .dayshift .names { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-1) var(--sw-s-3); min-inline-size: 0; }
    .dayshift .names > span { display: flex; align-items: center; gap: var(--sw-s-2); min-inline-size: 0; }
  `];

  connectedCallback() {
    super.connectedCallback();
    this.follow();
    void this.load();
    this.timer = window.setInterval(() => { if (document.visibilityState === 'visible' && !this.open) void this.load(); }, POLL_MS);
  }
  disconnectedCallback() {
    window.clearInterval(this.timer);
    super.disconnectedCallback();
  }
  protected willUpdate() {
    if (this.follow()) void this.load();
  }
  /** What the address asks for: the swaps, and the week of a day (`?view=changes&from=2027-01-03`). True when it changed since it was read. */
  private follow(): boolean {
    const [view, from] = [this.params.get('view') ?? '', this.params.get('from') ?? ''];
    const key = `${view} ${from}`;
    if (key === this.address) return false;
    this.address = key;
    if (view === 'changes') this.view = 'changes';
    if (/^\d{4}-\d{2}-\d{2}$/.test(from)) { this.from = addDays(from, -weekday(from)); this.day = ''; }
    return true;
  }
  /** Whether the week that is drawn was read just now. */
  private async load(): Promise<boolean> {
    const n = ++this.read;
    try {
      const d = await shiftArea.board(this.from);
      if (n !== this.read) return true; // a later read answers
      this.data = d;
      this.error = '';
      this.stale = false;
      this.denied = false;
      return true;
    } catch (e) {
      if (n !== this.read) return true;
      this.denied = e instanceof ApiError && (e.status === 403 || e.status === 404);
      if (this.denied || !this.data) { this.data = null; this.error = failText(e); } else this.stale = true;
      return false;
    }
  }
  private go(weeks: number) {
    if (!this.data) return;
    const today = todayIn(this.data.zone);
    this.from = weeks ? addDays(this.from ?? addDays(today, -weekday(today)), weeks * 7) : null; // from the week that was asked for, also before it is drawn
    this.day = '';
    void this.load();
  }
  private async act(id: string, run: () => Promise<unknown>, text: string) {
    if (this.busy) return;
    this.busy = id;
    let done = false;
    try {
      await run();
      done = true;
    } catch (e) {
      this.toaster.show(failText(e));
    } finally {
      this.busy = '';
    }
    const read = await this.load();
    if (done) this.toaster.show(doneText(text, read));
  }

  private shown(d: ShiftBoard): BoardTeam {
    const asked = this.team || this.params.get('team');
    const at = d.teams.findIndex((t) => t.team.id === asked);
    if (at >= 0) this.teamAt = at;
    return d.teams[at >= 0 ? at : asked ? Math.min(this.teamAt, d.teams.length - 1) : 0] as BoardTeam;
  }
  private teamRow(d: ShiftBoard) {
    return this.tabRow('shift.board.teams', d.teams.map((t) => ({ id: t.team.id, label: t.team.name })), this.shown(d).team.id, tr('צוות'), (id) => { this.team = id; });
  }
  private asked(d: ShiftBoard, s: Slot, user: string): boolean {
    return d.swaps.some((x) => x.state === 'waiting' && sameSlot(x, s) && x.from_user.user_id === user);
  }
  private openSlot(s: SlotRef, swap = false) {
    this.swap = swap;
    this.open = { team_id: s.team_id, day: s.day, part: s.part };
  }

  private weekCard(d: ShiftBoard) {
    const days = Array.from({ length: 7 }, (_x, i) => addDays(d.from, i));
    const today = todayIn(d.zone, Date.parse(d.at));
    const wide = this.layout === 'wide';
    const room = this.height - (wide ? 210 : 270); // the page's head, the card's own head, the days, the pager
    const shown = this.shown(d);
    const pages = wide ? packTeams(d.teams, room) : [[shown]];
    const at = Math.max(0, pages.findIndex((p) => p.includes(shown))) + 1;
    const teams = pages[at - 1] ?? [];
    const cap = linesOf(teams, room);
    const short = shortNames(d.teams.flatMap((t) => t.slots.flatMap((s) => s.people.map((p) => p.name))));
    const now = Date.parse(d.at);
    const inside = days.includes(today);
    const minutes = Number(clockIn(d.zone, now).slice(0, 2)) * 60 + Number(clockIn(d.zone, now).slice(3));
    return html`<section class="card grow" data-week>
      ${wide ? nothing : this.teamRow(d)}
      <div class="week">
        <div class="days">${days.map((x, i) => html`<span ?data-today=${x === today}>${wide ? DAYS[weekday(x)] : SHORT_DAYS[weekday(x)]} ${dm(days[i] ?? '')}</span>`)}</div>
        ${teams.map((t) => html`<div class="tname" data-team=${t.team.id}><sw-icon name="users" size="16"></sw-icon><b class="cut" dir="auto">${t.team.name}</b><span class="cut">${kindNames(t.team.kinds)}</span>
            ${t.team.manage ? html`<sw-button size="sm" variant="ghost" icon="edit" @click=${() => { window.location.hash = `#/shift/team?team=${encodeURIComponent(t.team.id)}&part=hours`; }}>${tr('שעות וכמות')}</sw-button>` : nothing}</div>
          ${partsOf(t).map((p) => this.lane(d, t, p, days, cap, short))}
          ${t.backup ? html`<span class="lname">${tr('גיבוי')}</span><div class="backup"><sw-avatar name=${t.backup.name} size="24" decorative></sw-avatar><span class="cut" dir="auto">${t.backup.name}</span>${t.backup.active ? nothing : html`<span class="bad">${offText(t.backup)}</span>`}</div>` : nothing}`)}
        ${inside ? html`<div class="track"><div class="nowline" style=${`inset-inline-start:${((days.indexOf(today) + minutes / 1440) / 7) * 100}%`}><span>${tr('עכשיו {t}', { t: clockIn(d.zone, now) })}</span></div></div>` : nothing}
      </div>${pages.length > 1 ? html`<sw-pager .page=${at} .pages=${pages.length} @page-change=${(e: CustomEvent<{ page: number }>) => { this.team = pages[e.detail.page - 1]?.[0]?.team.id ?? ''; }}></sw-pager>` : nothing}</section>`;
  }

  /** One part of a team: a slot per day with its people, as many lines as it needs and the height allows. */
  private lane(d: ShiftBoard, t: BoardTeam, p: PartHours, days: readonly string[], cap: number, shorten: (n: string) => string) {
    const lines = Math.min(cap, Math.max(1, p.need));
    return html`<span class="lname cut">${p.name} <small>${p.start}</small></span><div class="lane" style=${`--lines:${lines}`} data-lane=${`${t.team.id}-${p.key}`}>${days.map((day) => {
      const s = t.slots.find((x) => x.day === day && x.part === p.key);
      if (!s) return html`<span></span>`;
      const miss = s.missing > 0 && s.state !== 'past';
      const people = s.people;
      const room = lines - (miss && lines > 1 ? 1 : 0);
      const seen = miss && lines === 1 ? [] : people.slice(0, people.length > room ? Math.max(0, room - (miss || lines === 1 ? 0 : 1)) : room);
      const rest = people.length - seen.length;
      const tip = `${p.name}, ${DAYS[weekday(day)] ?? ''} ${dm(day)}: ${people.map((x) => x.name).join(', ') || tr('אין עובדים')}${miss ? `. ${tr('{a} מתוך {b}', { a: s.have, b: s.need })}` : ''}`;
      return html`<button type="button" class="slot" title=${tip} aria-label=${tip} data-state=${s.state} data-day=${day} ?data-short=${miss} ?disabled=${s.state === 'past'} @click=${() => this.openSlot(s)}>
        ${seen.map((x) => html`<span class="p" ?data-asked=${this.asked(d, s, x.user_id)}>${x.via !== 'rotation' || this.asked(d, s, x.user_id) ? html`<sw-icon name="refresh" size="12"></sw-icon>` : nothing}<span class="cut n2" dir="auto">${x.name}</span><span class="cut n1" dir="auto">${shorten(x.name)}</span></span>`)}
        ${miss ? html`<span class="miss">${s.need === 1 ? tr('חסר') : tr('{a} מתוך {b}', { a: s.have, b: s.need })}</span>` : rest ? html`<span class="more">${seen.length ? tr('ועוד {n}', { n: rest }) : tr('{n} עובדים', { n: rest })}</span>` : nothing}</button>`;
    })}</div>`;
  }

  /** The phone: seven days in a row, a red dot where somebody is missing, and the shifts of the chosen day with their people. */
  private dayCard(d: ShiftBoard) {
    const t = this.shown(d);
    const days = Array.from({ length: 7 }, (_x, i) => addDays(d.from, i));
    const today = todayIn(d.zone, Date.parse(d.at));
    const runs = t.slots.find((s) => s.state === 'now')?.day ?? today; // a night shift belongs to the day it began
    const day = days.includes(this.day) ? this.day : [runs, today].find((x) => days.includes(x)) ?? days[0] ?? '';
    const slots = t.slots.filter((s) => s.day === day);
    return html`<section class="card grow" data-day-view>${this.teamRow(d)}
      <div class="week7" role="group" aria-label=${tr('יום')}>${days.map((x) => html`<button type="button" aria-pressed=${String(x === day)} aria-label=${`${DAYS[weekday(x)] ?? ''} ${dm(x)}`} ?data-short=${t.slots.some((s) => s.day === x && s.missing > 0 && s.state !== 'past')} @click=${() => { this.day = x; }}>${SHORT_DAYS[weekday(x)]}<b>${dm(x)}</b></button>`)}</div>
      ${slots.length ? this.fitList(`day ${t.team.id} ${day}`, slots, (s) => {
        const miss = s.missing > 0 && s.state !== 'past';
        const seen = s.people.slice(0, s.people.length > 4 ? 3 : 4);
        return html`<button type="button" class="dayshift" data-state=${s.state} ?data-short=${miss} ?disabled=${s.state === 'past'} @click=${() => this.openSlot(s)}><span class="h"><b>${s.part_name}</b>${s.start}–${s.end}<em>${tr('{a} מתוך {b}', { a: s.have, b: s.need })}</em></span>
          <span class="names">${seen.map((x) => html`<span><sw-avatar name=${x.name} size="24" decorative></sw-avatar><span class="cut" dir="auto">${x.name}</span></span>`)}${s.people.length > seen.length ? html`<span>${tr('ועוד {n}', { n: s.people.length - seen.length })}</span>` : nothing}${s.people.length ? nothing : html`<span>${tr('אין עובדים')}</span>`}</span></button>`;
      }) : html`<span class="calm">${tr('ביום הזה הצוות לא עובד.')}</span>`}
      ${t.backup ? html`<span class="calm"><sw-icon name="shield" size="16"></sw-icon><span class="cut">${tr('גיבוי: {n}', { n: t.backup.name })}</span></span>` : nothing}</section>`;
  }

  private missingCard(d: ShiftBoard) {
    const can = (m: MissingSlot) => !!d.teams.find((t) => t.team.id === m.team_id)?.team.manage;
    return html`<section class="card ${d.missing.length ? 'grow' : ''}" data-missing-card><h2>${tr('חסרים עובדים')}${d.missing.length ? html`<small>${d.missing.length}</small>` : nothing}</h2>
      ${d.missing.length ? this.fitList('missing', d.missing, (m) => html`<div class="item" role="listitem" data-missing><span class="tx"><b class="cut">${m.team_name}, ${m.part_name}</b><span class="cut">${DAYS[weekday(m.day)]} ${dm(m.day)}, ${m.start}</span></span><span class="count">${tr('{a} מתוך {b}', { a: m.have, b: m.need })}</span>${can(m) ? html`<sw-button size="sm" @click=${() => this.openSlot(m)}>${tr('שיבוץ')}</sw-button>` : nothing}</div>`)
        : html`<span class="calm"><sw-icon name="check" size="18"></sw-icon>${tr('כל המשמרות מלאות')}</span>`}</section>`;
  }
  private swapsCard(d: ShiftBoard) {
    const warned = (s: Swap) => (s.warnings ?? []).flatMap((w) => (w.code === 'overlap' ? [tr('במשמרת אחרת בשעות האלה')] : w.code === 'rest' ? [w.hours ? tr('רק {h} שעות מנוחה', { h: hoursText(w.hours) }) : tr('אין שעות מנוחה')] : []));
    const why = (s: Swap) => [[s.from_user.user_id, s.to_user.user_id].includes(s.asked_by.user_id) ? '' : tr('הבקשה של {n}', { n: s.asked_by.name }), s.note].filter(Boolean).join(' · ');
    const row = (s: Swap) => html`<div class="item" role="listitem" data-swap=${s.id} ?data-mine=${s.can_answer}><sw-avatar name=${s.to_user.name} size="32" decorative></sw-avatar>
      <span class="tx"><b>${tr('{a} במקום {b}', { a: s.to_user.name, b: s.from_user.name })}</b><span>${s.team_name}, ${slotText(s)}</span>${why(s) ? html`<span class="cut" title=${why(s)}>${why(s)}</span>` : nothing}
        ${s.can_answer ? warned(s).map((x) => html`<span class="tag" data-tone="warn" data-warned>${x}</span>`) : html`<span class="tag" data-tone=${s.state === 'waiting' ? 'warn' : s.state === 'agreed' ? 'ok' : nothing}>${swapText[s.state]}</span>`}</span>
      ${s.can_answer ? html`<span class="yes"><sw-button block size="sm" ?disabled=${!!this.busy} data-no @click=${() => void this.act(s.id, () => shiftArea.answerSwap(s.id, false), tr('ענית שלא. המבקש קיבל הודעה.'))}>${tr('לא יכול')}</sw-button><sw-button block size="sm" variant="primary" icon="check" ?disabled=${!!this.busy} data-yes @click=${() => void this.act(s.id, () => shiftArea.answerSwap(s.id, true), tr('החילוף נקבע. הלוח עודכן.'))}>${tr('מסכים')}</sw-button></span>`
        : s.can_cancel && s.state === 'waiting' ? html`<sw-button iconOnly size="sm" variant="ghost" icon="close" label=${tr('ביטול הבקשה')} ?disabled=${!!this.busy} @click=${() => void this.act(s.id, () => shiftArea.cancelSwap(s.id), tr('הבקשה בוטלה.'))}></sw-button>` : nothing}</div>`;
    const list = [...d.swaps].sort((a, b) => Number(b.can_answer) - Number(a.can_answer) || Number(b.state === 'waiting') - Number(a.state === 'waiting'));
    return html`<section class="card grow" data-swaps-card><h2>${tr('חילופים')}</h2>${list.length ? this.fitList('swaps', list, row) : html`<span class="calm">${tr('אין חילופים השבוע')}</span>`}</section>`;
  }

  render() {
    const d = this.data;
    const phone = this.layout === 'phone';
    const toast = this.toaster.text ? html`<div class="toast" role="status" aria-live="polite">${this.toaster.text}</div>` : nothing;
    const setup = html`<shift-team-setup ?phone=${phone} .open=${this.setup} today=${d ? todayIn(d.zone, Date.parse(d.at)) : ''} @close=${() => { this.setup = false; }} @saved=${(e: CustomEvent<string>) => { this.setup = false; this.toaster.show(e.detail); void this.load(); }}></shift-team-setup>`;
    if (!d) {
      return html`<sw-page heading=${tr('לוח')} data-shift-board>${this.denied ? html`<sw-state-panel state="forbidden"></sw-state-panel>`
        : this.error ? html`<sw-state-panel state="error" heading=${tr('הלוח לא נטען')} hint=${this.error} actionLabel=${tr('ניסיון נוסף')} @action=${() => { this.error = ''; void this.load(); }}></sw-state-panel>`
          : html`<div class="body"><div class="sk" role="status" aria-busy="true" aria-label=${tr('לוח')}></div></div>`}</sw-page>${toast}`;
    }
    if (!d.teams.length) {
      const can = !!shiftAccess()?.can_create_team;
      return html`<sw-page heading=${tr('לוח')} data-shift-board><sw-state-panel icon="users" state="empty" heading=${tr('עוד אין צוות')} hint=${can ? tr('בוחרים מי בצוות, מתי עובדים וכמה צריך בכל משמרת. הלוח מתמלא לבד, וההתראות מגיעות למי שבמשמרת.') : tr('מנהל המערכת מקים את הצוות הראשון.')}
        actionLabel=${can ? tr('הצוות הראשון') : ''} @action=${() => { this.setup = true; }}></sw-state-panel></sw-page>${setup}${toast}`;
    }
    const has = (s: Slot) => s.people.some((p) => p.me);
    const mineAsked = (s: Slot) => s.people.some((p) => p.me && this.asked(d, s, p.user_id)); // a request of one's own already waits on it
    // one's own shifts first; a manager asks for the people of the team as well
    const shifts = d.teams.flatMap((t) => t.slots.filter((s) => s.state === 'future' && ((has(s) && !mineAsked(s)) || (t.team.manage && s.people.some((p) => p.active)))).map((s) => ({ s, label: `${t.team.name}, ${slotText(s)}` })))
      .sort((a, b) => Number(has(b.s)) - Number(has(a.s)) || a.s.from.localeCompare(b.s.from));
    const first = shifts[0]?.s;
    const changes = html`${this.missingCard(d)}${this.swapsCard(d)}`;
    const wide = this.layout === 'wide';
    const body = wide ? html`<div class="col">${changes}</div><div class="col">${this.weekCard(d)}</div>` : html`<div class="col">${this.view === 'changes' ? changes : phone ? this.dayCard(d) : this.weekCard(d)}</div>`;
    const arrow = (weeks: number, label: string, icon: 'chevron' | 'chevronBack') => html`<sw-button slot="actions" iconOnly icon=${icon} label=${label} data-week=${weeks} @click=${() => this.go(weeks)}></sw-button>`;
    const here = d.from <= todayIn(d.zone, Date.parse(d.at)) && todayIn(d.zone, Date.parse(d.at)) < addDays(d.from, 7);
    return html`<sw-page heading=${tr('לוח')} subheading=${`${dm(d.from)} – ${dm(addDays(d.from, 6))}`} data-shift-board>
      ${arrow(-1, tr('השבוע הקודם'), 'chevronBack')}${here ? nothing : html`<sw-button slot="actions" data-week="0" @click=${() => this.go(0)}>${tr('השבוע')}</sw-button>`}${arrow(1, tr('השבוע הבא'), 'chevron')}
      ${first ? html`<sw-button slot="primary" variant="primary" icon="refresh" data-new-swap @click=${() => this.openSlot(first, true)}>${tr('חילוף חדש')}</sw-button>` : nothing}
      ${wide ? nothing : html`<div class="rows">${this.tabRow('shift.board', SHIFT_BOARD_VIEWS, this.view, tr('לוח'), (id) => { this.view = id as View; })}</div>`}
      ${this.stale ? staleLine(staleText(d.zone, d.at), () => void this.load()) : nothing}<div class="body">${body}</div></sw-page>${setup}
      <shift-slot-dialog ?phone=${phone} .of=${this.open} ?swap=${this.swap} .shifts=${this.swap ? shifts.map(({ s, label }) => ({ team_id: s.team_id, day: s.day, part: s.part, label })) : []} @which=${(e: CustomEvent<SlotRef>) => this.openSlot(e.detail, true)} team=${d.teams.find((t) => t.team.id === this.open?.team_id)?.team.name ?? ''} @done=${(e: CustomEvent<string>) => { this.open = null; if (e.detail) { this.toaster.show(e.detail); void this.load(); } }}></shift-slot-dialog>${toast}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'shift-board': ShiftBoardScreen;
  }
}
