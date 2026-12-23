import { css, html, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-page';
import '../components/sw-avatar';
import '../components/sw-button';
import '../components/sw-dialog';
import '../components/sw-field';
import '../components/sw-icon';
import '../components/sw-state-panel';
import { ToastController } from '../components/toast-controller';
import { tr } from '../i18n/msg/mockup-2820';
import { ControlScreen } from '../mockup-2820/screen';
import { ONCALL_VIEWS } from '../shell/nav';
import { OPEN_ALERT, onCallData, type DataSet, type OnCall } from '../shift/on-call-data';
import { at, barsOf, chainOf, gapsOf, nowOf, type Duty, type Gap, type Person, type Slot, type Swap, type Team } from '../shift/on-call-model';

const DAY = 86_400_000;
const DAYS = [tr('ראשון'), tr('שני'), tr('שלישי'), tr('רביעי'), tr('חמישי'), tr('שישי'), tr('שבת')];
const SHORT = [tr('א׳'), tr('ב׳'), tr('ג׳'), tr('ד׳'), tr('ה׳'), tr('ו׳'), tr('ש׳')];
const two = (n: number): string => String(n).padStart(2, '0');
const clock = (ms: number): string => `${two(new Date(ms).getHours())}:${two(new Date(ms).getMinutes())}`;
const dayMonth = (ms: number): string => `${new Date(ms).getDate()}.${new Date(ms).getMonth() + 1}`;
/** "רביעי 08:00" inside the week, "3.1 07:00" after it. */
const when = (iso: string, now: number): string => (at(iso) - now < 6 * DAY ? tr('{day} {time}', { day: DAYS[new Date(iso).getDay()] ?? '', time: clock(at(iso)) }) : `${dayMonth(at(iso))} ${clock(at(iso))}`);
const slotName = (s: Slot): string => (s === 'main' ? tr('תורן') : tr('גיבוי'));

type View = 'now' | 'week' | 'swaps';

/**
 * MOCKUP-2820 (for the owner's approval; invented people, nothing is saved or sent): ביטחון › חי › תורנות, beside "משמרת".
 *
 * Who is on call now, per team, and until when; the open alert and who it goes to next; the week as bars over the days (a shift may cross
 * midnight), where a span nobody covers is an empty dashed field; the swaps that wait for an answer. A wide screen holds all of it, a
 * tablet two parts, a phone one part at a time (the row `security.live.on-call` of the tab settings). Nothing scrolls.
 * Query: `view` (now | week | swaps), `me` (who looks), `dlg` (swap), `data` (demo | worst | empty).
 */
@customElement('live-on-call')
export class LiveOnCall extends ControlScreen {
  protected readonly tabGroup = 'security';
  @state() private view: View | '' = '';
  @state() private team = 'care';
  @state() private swapFor: Duty | null = null;
  @state() private taker = '';
  @state() private acked = false;
  private readonly now = Date.now();
  private readonly toaster = new ToastController(this, { ms: 2800 });

  static styles = css`
    :host { display: flex; flex-direction: column; inline-size: 100%; block-size: 100%; min-block-size: 0; box-sizing: border-box; }
    sw-page { flex: 1; min-block-size: 0; display: flex; flex-direction: column; }
    .rows { margin-block-end: var(--sw-s-3); }
    .body { flex: 1; min-block-size: 0; display: grid; gap: var(--sw-s-4); grid-template: minmax(0, 1fr) / 23rem minmax(0, 1fr); }
    :host([data-layout='mid']) .body { grid-template: auto minmax(0, 1fr) / minmax(0, 1fr); gap: var(--sw-s-3); }
    :host([data-layout='phone']) .body { grid-template: minmax(0, 1fr) / minmax(0, 1fr); }
    .col { display: flex; flex-direction: column; gap: var(--sw-s-3); min-block-size: 0; min-inline-size: 0; }
    .card { background: var(--sw-surface); border: thin solid var(--sw-border); border-radius: var(--sw-r-lg); box-shadow: var(--sw-shadow-1); padding: var(--sw-s-3) var(--sw-s-4) var(--sw-s-4); display: flex; flex-direction: column; gap: var(--sw-s-3); min-inline-size: 0; }
    .grow { flex: 1; min-block-size: 0; }
    h2 { margin: 0; display: flex; align-items: baseline; gap: var(--sw-s-2); font-size: var(--sw-fs-lg); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    h2 small { font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-regular); color: var(--sw-text-2); }
    .fit { flex: 1; min-block-size: 0; display: flex; flex-direction: column; gap: var(--sw-s-2); overflow: hidden; }

    /* now: one line per team - the person, until when, the way to him; the backup under him */
    .now { display: grid; gap: var(--sw-s-3); }
    :host([data-layout='mid']) .now { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .duty { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: var(--sw-s-1) var(--sw-s-3); align-items: center; }
    .duty + .duty { border-block-start: thin solid var(--sw-border); padding-block-start: var(--sw-s-3); }
    :host([data-layout='mid']) .duty { border: 0; padding: 0; align-content: start; }
    :host([data-layout='mid']) .duty + .duty { border-inline-start: thin solid var(--sw-border); padding-inline-start: var(--sw-s-3); }
    .duty .team { grid-column: 1 / -1; display: flex; align-items: center; gap: var(--sw-s-2); color: var(--sw-text-2); font-size: var(--sw-fs-sm); min-inline-size: 0; }
    .duty .team b { color: var(--sw-text); font-weight: var(--sw-fw-semibold); }
    .cut { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-inline-size: 0; }
    /* a name in the other script loses its end, not its beginning, and still stands at the line's start */
    .cut[dir='auto'] { text-align: match-parent; }
    .duo { display: flex; gap: 0.35em; min-inline-size: 0; white-space: nowrap; }
    .duo > :not(.cut) { flex: none; }
    .who { min-inline-size: 0; display: grid; }
    .who strong { font-size: var(--sw-fs-lg); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
    .who span { font-size: var(--sw-fs-sm); color: var(--sw-text-2); font-variant-numeric: tabular-nums; }
    .tools { display: flex; gap: var(--sw-s-1); }
    .second { grid-column: 2 / -1; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .none strong { color: var(--sw-danger-text); }
    .blank { inline-size: 40px; block-size: 40px; border-radius: 50%; border: 2px dashed var(--sw-danger); color: var(--sw-danger-text); display: grid; place-items: center; box-sizing: border-box; }
    .tag { display: inline-flex; align-items: center; gap: var(--sw-s-1); padding: 1px var(--sw-s-2); border-radius: var(--sw-r-pill); font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-semibold); white-space: nowrap; background: var(--sw-surface-3); color: var(--sw-text-2); }
    .tag[data-tone='warn'] { background: var(--sw-warning-soft); color: var(--sw-warning-text); }
    .tag[data-tone='ok'] { background: var(--sw-success-soft); color: var(--sw-success-text); }

    /* the open alert: where it is on its way */
    .alert { background: color-mix(in srgb, var(--sw-danger) 6%, var(--sw-surface)); border-color: color-mix(in srgb, var(--sw-danger) 45%, transparent); }
    .alert .where { display: grid; }
    .alert .where b { font-size: var(--sw-fs-base); color: var(--sw-heading); }
    .alert .where span { font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    ol { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--sw-s-2); }
    ol li { display: grid; grid-template-columns: 3rem 14px minmax(0, 1fr); gap: var(--sw-s-2); align-items: baseline; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .st { display: flex; min-inline-size: 0; }
    .st span + span { flex: none; white-space: pre; }
    ol time { font-variant-numeric: tabular-nums; }
    ol i { inline-size: 10px; block-size: 10px; border-radius: 50%; border: 2px solid var(--sw-text-3); box-sizing: border-box; align-self: center; }
    ol li[data-done] i { background: var(--sw-danger); border-color: var(--sw-danger); }
    ol li[data-next] { color: var(--sw-text); font-weight: var(--sw-fw-semibold); }
    ol li[data-next] i { border-color: var(--sw-danger); }
    .acts { display: flex; flex-wrap: wrap; gap: var(--sw-s-2); }
    .acts sw-button:first-child { flex: 1; }

    /* the week */
    .week { --name: 6.5rem; position: relative; display: grid; grid-template-columns: var(--name) minmax(0, 1fr); column-gap: var(--sw-s-3); padding-block-end: var(--sw-s-4); }
    :host([data-layout='mid']) .week { --name: 4rem; }
    .days { grid-column: 2; display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); }
    .days span { font-size: var(--sw-fs-sm); color: var(--sw-text-2); padding-block-end: var(--sw-s-2); padding-inline-start: var(--sw-s-2); border-inline-start: thin solid var(--sw-border); white-space: nowrap; }
    .days span[data-today] { color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); }
    .tname { grid-column: 1 / -1; display: flex; align-items: center; gap: var(--sw-s-2); padding-block: var(--sw-s-3) var(--sw-s-1); font-size: var(--sw-fs-sm); color: var(--sw-text-2); border-block-start: thin solid var(--sw-border); min-inline-size: 0; }
    .tname b { color: var(--sw-heading); font-size: var(--sw-fs-base); font-weight: var(--sw-fw-semibold); }
    .lname { align-self: center; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .lane { position: relative; block-size: clamp(2.25rem, 5.2vh, 3.25rem); margin-block-end: var(--sw-s-1); background: repeating-linear-gradient(to left, transparent 0 calc(100% / 7 - 1px), var(--sw-border) calc(100% / 7 - 1px) calc(100% / 7)); }
    :host([data-layout='mid']) .lane { block-size: clamp(2rem, 4.4vh, 3.25rem); }
    :host([data-layout='mid']) .tname { padding-block-start: var(--sw-s-2); }
    .bar, .hole { z-index: 1; position: absolute; inset-block: 3px; box-sizing: border-box; border-radius: var(--sw-r-sm); display: flex; align-items: center; gap: var(--sw-s-1); padding-inline: var(--sw-s-2); font: inherit; font-size: var(--sw-fs-sm); text-align: start; min-inline-size: 0; overflow: hidden; }
    .bar { border: thin solid var(--sw-border-strong, var(--sw-border)); background: var(--sw-surface-2); color: var(--sw-text); cursor: pointer; box-shadow: 0 0 0 2px var(--sw-surface); transition: transform var(--sw-t-fast) var(--sw-ease); }
    .bar:active { transform: scale(0.98); }
    .bar:focus-visible, .hole:focus-visible { outline: 2px solid var(--sw-accent); outline-offset: 1px; }
    .bar[data-now] { background: var(--sw-accent-soft); border-color: var(--sw-accent); color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); }
    .bar[data-past] { color: var(--sw-text-3); background: var(--sw-surface); }
    .bar[data-asked] { border-style: dashed; border-color: var(--sw-warning); background: var(--sw-warning-soft); color: var(--sw-warning-text); }
    @media (hover: hover) and (pointer: fine) { .bar:not([data-now]):hover { background: var(--sw-surface-3); } }
    .hole { border: 2px dashed var(--sw-danger); background: var(--sw-surface); color: var(--sw-danger-text); font-weight: var(--sw-fw-semibold); cursor: pointer; }
    .nowline { position: absolute; inset-block: 0; inline-size: 2px; background: var(--sw-danger); pointer-events: none; }
    .track { z-index: 2; position: absolute; inset-block: 1.75rem var(--sw-s-4); inset-inline: calc(var(--name) + var(--sw-s-3)) 0; pointer-events: none; }
    .nowline span { position: absolute; inset-block-start: 100%; inset-inline-start: 0; margin-inline-start: -2.5rem; inline-size: 5rem; text-align: center; font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-semibold); color: var(--sw-danger-text); white-space: nowrap; }

    .pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-4); flex: 1; min-block-size: 0; }
    .item { display: flex; align-items: center; gap: var(--sw-s-3); padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; }
    .item .tx { flex: 1; min-inline-size: 0; display: grid; }
    .item b { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    .item span:not(.tag) { font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .item[data-mine] { background: var(--sw-warning-soft); }
    :host([data-layout='phone']) .item[data-mine] { flex-wrap: wrap; }
    .yes { display: flex; gap: var(--sw-s-2); }
    :host([data-layout='phone']) .yes { flex-basis: 100%; }
    :host([data-layout='phone']) .yes sw-button { flex: 1; }
    .calm { display: flex; align-items: center; gap: var(--sw-s-2); color: var(--sw-text-2); }

    /* the phone's week: one team, a line per day */
    .line { display: grid; grid-template-columns: 3.5rem minmax(0, 1fr) minmax(0, 1fr); gap: var(--sw-s-2); align-items: center; padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-block-size: 3rem; box-sizing: border-box; }
    .line[data-today] { background: var(--sw-accent-soft); }
    .line b { font-weight: var(--sw-fw-semibold); }
    .line small { display: block; color: var(--sw-text-2); font-size: var(--sw-fs-xs); font-variant-numeric: tabular-nums; }
    .line .no { color: var(--sw-danger-text); font-weight: var(--sw-fw-semibold); }

    /* the swap */
    .form { display: grid; gap: var(--sw-s-4); }
    .give { display: flex; align-items: center; gap: var(--sw-s-3); padding: var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); }
    .people { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(13.5rem, 100%), 1fr)); gap: var(--sw-s-2); }
    .people button { display: flex; align-items: center; gap: var(--sw-s-2); padding: var(--sw-s-2) var(--sw-s-3); min-block-size: 3rem; border-radius: var(--sw-r-md); border: thin solid var(--sw-border); background: var(--sw-surface); color: var(--sw-text); font: inherit; text-align: start; cursor: pointer; min-inline-size: 0; }
    .people button[aria-pressed='true'] { border-color: var(--sw-accent); background: var(--sw-accent-soft); box-shadow: inset 0 0 0 1px var(--sw-accent); }
    .people button:disabled { opacity: 0.6; cursor: default; }
    .people .tx { min-inline-size: 0; display: grid; }
    .people small { color: var(--sw-text-2); font-size: var(--sw-fs-xs); }
    .toast { position: fixed; inset-block-end: calc(var(--sw-bottomnav-h, 0rem) + var(--sw-s-5)); inset-inline: 0; margin-inline: auto; inline-size: max-content; max-inline-size: 90vw; background: var(--sw-toast-bg); color: var(--sw-toast-text); border-radius: var(--sw-r-pill); padding: var(--sw-s-2) var(--sw-s-4); z-index: var(--sw-z-toast); box-shadow: var(--sw-shadow-2); }
  `;

  private get data(): OnCall {
    const d = this.params.get('data');
    return onCallData((d === 'worst' || d === 'empty' ? d : 'demo') as DataSet);
  }
  private get week(): number {
    const d = new Date(this.now);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay()).getTime();
  }
  private name(d: OnCall, id: string | null | undefined): string {
    return d.people.find((p) => p.id === id)?.name ?? '';
  }

  private nowCard(d: OnCall) {
    return html`<section class="card" data-on-call-now><h2>${tr('עכשיו בתורנות')}</h2><div class="now">${d.teams.map((t) => this.teamNow(d, t))}</div></section>`;
  }
  private call(p: Person) {
    return p.phone ? html`<sw-button iconOnly size="sm" icon="phone" label=${tr('חיוג אל {n}', { n: p.name })}></sw-button>` : html`<span class="tag" data-tone="warn">${tr('בלי טלפון')}</span>`;
  }
  private teamNow(d: OnCall, t: Team) {
    const main = nowOf(d.duties, t.id, 'main', this.now);
    const backup = t.slots.includes('backup') ? nowOf(d.duties, t.id, 'backup', this.now) : null;
    const p = d.people.find((x) => x.id === main?.who);
    const team = html`<span class="team"><sw-icon name=${t.icon} size="16"></sw-icon><b class="cut">${t.name}</b>${this.layout === 'mid' ? nothing : html`<span class="cut">${t.covers}</span>`}</span>`;
    const phone = this.layout === 'phone';
    if (phone && main && p) return html`<div class="duty" data-team=${t.id}><sw-avatar name=${p.name} size="40" decorative></sw-avatar>
      <span class="who"><span class="cut">${t.name}</span><strong class="cut" dir="auto" title=${p.name}>${p.name}</strong><span class="duo"><span>${tr('עד {t}', { t: when(main.to, this.now) })}</span>${t.slots.includes('backup') ? backup ? html`<span>· ${tr('גיבוי:')}</span><span class="cut" dir="auto">${this.name(d, backup.who)}</span>` : html`<span>· ${tr('אין גיבוי')}</span>` : nothing}</span></span>
      <span class="tools">${this.call(p)}</span></div>`;
    if (!main || !p) return html`<div class="duty none">${phone ? nothing : team}<span class="blank"><sw-icon name="user" size="18"></sw-icon></span><span class="who">${phone ? html`<span class="cut">${t.name}</span>` : nothing}<strong>${tr('אין תורן')}</strong><span>${tr('התראות הולכות למנהלי ההתראות')}</span></span></div>`;
    return html`<div class="duty" data-team=${t.id}>${team}
      <sw-avatar name=${p.name} size="40" decorative></sw-avatar>
      <span class="who"><strong class="cut" dir="auto" title=${p.name}>${p.name}</strong><span>${tr('עד {t}', { t: when(main.to, this.now) })}</span></span>
      <span class="tools">${this.call(p)}</span>
      ${t.slots.includes('backup') ? html`<span class="second duo">${backup ? html`<span>${tr('גיבוי:')}</span><span class="cut" dir="auto" title=${this.name(d, backup.who)}>${this.name(d, backup.who)}</span>` : html`<span class="tag" data-tone="warn">${tr('אין גיבוי')}</span>`}</span>` : nothing}</div>`;
  }

  private alertCard(d: OnCall) {
    if (!d.duties.length) return nothing;
    const from = at(OPEN_ALERT.at);
    const lines = chainOf(d.steps, d.duties, OPEN_ALERT.team, this.now);
    const next = lines.findIndex((l) => from + l.minute * 60_000 > this.now);
    if (this.acked) return html`<section class="card" data-alert="acked"><h2>${tr('אין התראה שמחכה לאישור')}</h2></section>`;
    return html`<section class="card alert" data-alert="open">
      <h2>${tr('מחכה לאישור')}</h2>
      <span class="where"><b>${OPEN_ALERT.title}</b><span>${OPEN_ALERT.place}</span></span>
      <ol>${lines.map((l, i) => {
        const t = from + l.minute * 60_000;
        const who = l.who ? `${this.name(d, l.who)}, ${l.to === 'on_call' ? tr('תורן') : tr('גיבוי')}` : tr('מנהלי ההתראות');
        return html`<li ?data-done=${t <= this.now} ?data-next=${i === next}><time>${clock(t)}</time><i></i><span class="st"><span class="cut" dir="auto" title=${who}>${who}</span><span>${i === next ? html` · ${tr('בעוד {n} דק׳', { n: Math.ceil((t - this.now) / 60_000) })}` : t <= this.now ? html` · ${tr('לא אישר עדיין')}` : nothing}</span></span></li>`;
      })}</ol>
      <div class="acts"><sw-button block variant="primary" icon="check" @click=${() => { this.acked = true; this.toaster.show(tr('אושר. ההסלמה נעצרה.')); }}>${tr('אישור')}</sw-button>
        ${next > 0 ? html`<sw-button @click=${() => this.toaster.show(tr('נשלח עכשיו לבא בתור.'))}>${tr('לבא בתור עכשיו')}</sw-button>` : nothing}</div>
    </section>`;
  }

  private weekCard(d: OnCall) {
    const gaps = gapsOf(d.duties, d.teams, this.week, this.now);
    const asked = new Set(d.swaps.filter((s) => s.state === 'asked').map((s) => s.duty));
    const days = Array.from({ length: 7 }, (_x, i) => new Date(this.week + i * DAY + 12 * 3_600_000).getTime());
    const today = new Date(this.now).getDay();
    const narrow = this.layout !== 'wide';
    return html`<section class="card ${this.layout === 'mid' ? 'grow' : ''}" data-on-call-week>
      <h2>${tr('השבוע')}<small>${dayMonth(days[0] ?? 0)} – ${dayMonth(days[6] ?? 0)}</small></h2>
      <div class="week">
        <div class="days">${days.map((x, i) => html`<span ?data-today=${i === today}>${narrow ? SHORT[i] : DAYS[i]} ${dayMonth(x)}</span>`)}</div>
        ${d.teams.map((t) => html`<div class="tname"><sw-icon name=${t.icon} size="16"></sw-icon><b class="cut">${t.name}</b><span class="cut">${t.covers}</span></div>
          ${t.slots.map((s) => this.lane(d, t, s, gaps, asked))}`)}
        <div class="track"><div class="nowline" style=${`inset-inline-start:${((this.now - this.week) / (7 * DAY)) * 100}%`}><span>${tr('עכשיו {t}', { t: clock(this.now) })}</span></div></div>
      </div></section>`;
  }
  private lane(d: OnCall, t: Team, s: Slot, gaps: readonly Gap[], asked: ReadonlySet<string>) {
    const place = (from: number, to: number) => `inset-inline-start:${((from - this.week) / (7 * DAY)) * 100}%;inline-size:${((to - from) / (7 * DAY)) * 100}%`;
    return html`<span class="lname">${slotName(s)}</span><div class="lane" data-lane=${`${t.id}-${s}`}>
      ${barsOf(d.duties, t.id, s, this.week, this.now).map((b) => {
        const n = this.name(d, b.duty.who);
        const tip = `${n}, ${when(b.duty.from, this.now)} – ${when(b.duty.to, this.now)}${b.duty.instead ? ` · ${tr('במקום {n}', { n: this.name(d, b.duty.instead) })}` : ''}`;
        return html`<button type="button" class="bar" style=${`inset-inline-start:${b.start}%;inline-size:${b.size}%`} ?data-now=${b.now} ?data-past=${b.past} ?data-asked=${asked.has(b.duty.id)} title=${tip} aria-label=${tip} ?disabled=${b.past}
          @click=${() => this.ask(b.duty)}>${b.duty.instead || asked.has(b.duty.id) ? html`<sw-icon name="refresh" size="14"></sw-icon>` : nothing}<span class="cut" dir="auto">${n}</span></button>`;
      })}
      ${gaps.filter((g) => g.team === t.id && g.slot === s).map((g) => html`<button type="button" class="hole" style=${place(at(g.from), at(g.to))} @click=${() => this.toaster.show(tr('בחירת תורן לשעות האלה.'))}><sw-icon name="plus" size="14"></sw-icon><span class="cut">${s === 'main' ? tr('אין תורן') : tr('אין גיבוי')}</span></button>`)}
    </div>`;
  }

  /** The phone's week: a line per day of one team. */
  private weekLines(d: OnCall) {
    const t = d.teams.find((x) => x.id === this.team) ?? (d.teams[0] as Team);
    const today = new Date(this.now).getDay();
    const cell = (slot: Slot, i: number) => {
      const noon = this.week + i * DAY + 12 * 3_600_000;
      const x = nowOf(d.duties, t.id, slot, noon);
      if (!x) return html`<span class="no">${slot === 'main' ? tr('אין תורן') : tr('אין גיבוי')}</span>`;
      const starts = at(x.from) >= this.week + i * DAY;
      return html`<span class="cut"><b class="cut" dir="auto">${this.name(d, x.who)}</b><small class="cut">${x.instead ? tr('במקום {n}', { n: this.name(d, x.instead) }) : starts ? tr('מ־{t}', { t: clock(at(x.from)) }) : slotName(slot)}</small></span>`;
    };
    return html`<section class="card grow" data-on-call-week>
      ${this.tabRow('security.live.on-call', d.teams.map((x) => ({ id: x.id, label: x.name })), t.id, tr('צוות'), (id) => { this.team = id; })}
      ${this.fitList('days', DAYS.map((_n, i) => i), (i) => html`<div class="line" role="listitem" ?data-today=${i === today}><span><b>${DAYS[i]}</b><small>${dayMonth(this.week + i * DAY + 12 * 3_600_000)}</small></span>${cell('main', i)}${t.slots.includes('backup') ? cell('backup', i) : html`<span></span>`}</div>`)}
    </section>`;
  }

  private swapsCard(d: OnCall) {
    const text = (s: Swap) => (s.state === 'asked' ? tr('מחכה לתשובה') : s.state === 'agreed' ? tr('הוסכם') : tr('סורב'));
    return html`<section class="card grow" data-on-call-swaps><h2>${tr('חילופים')}<small>${tr('השבוע')}</small></h2>
      ${d.swaps.length ? this.fitList('swaps', d.swaps, (s) => {
        const x = d.duties.find((y) => y.id === s.duty);
        const team = d.teams.find((y) => y.id === x?.team);
        const mine = s.state === 'asked' && s.to === this.params.get('me');
        return html`<div class="item" role="listitem" ?data-mine=${mine}><sw-avatar name=${this.name(d, s.to)} size="32" decorative></sw-avatar><span class="tx"><b class="cut">${tr('{a} במקום {b}', { a: this.name(d, s.to), b: this.name(d, s.from) })}</b>
          <span class="cut">${team?.name ?? ''}, ${x ? when(x.from, this.now) : ''}</span></span>${mine ? html`<span class="yes"><sw-button ?block=${this.layout === 'phone'} size="sm" @click=${() => this.toaster.show(tr('ענית שלא. המבקש קיבל הודעה.'))}>${tr('לא יכול')}</sw-button><sw-button ?block=${this.layout === 'phone'} size="sm" variant="primary" icon="check" @click=${() => this.toaster.show(tr('החילוף נקבע. הלוח עודכן.'))}>${tr('מסכים')}</sw-button></span>` : html`<span class="tag" data-tone=${s.state === 'asked' ? 'warn' : 'ok'}>${text(s)}</span>`}</div>`;
      }) : html`<span class="calm">${tr('אין חילופים השבוע')}</span>`}</section>`;
  }
  private gapsCard(d: OnCall) {
    const gaps = gapsOf(d.duties, d.teams, this.week, this.now);
    return html`<section class="card ${this.layout === 'phone' ? '' : 'grow'}" data-on-call-gaps><h2>${tr('חסר שיבוץ')}${gaps.length ? html`<small>${gaps.length}</small>` : nothing}</h2>
      ${gaps.length ? this.fitList('gaps', gaps, (g) => html`<div class="item" role="listitem"><sw-icon name="warning" size="20"></sw-icon><span class="tx"><b class="cut">${d.teams.find((t) => t.id === g.team)?.name ?? ''}, ${slotName(g.slot)}</b>
        <span class="cut">${when(g.from, this.now)} – ${at(g.to) >= this.week + 7 * DAY ? tr('שבת 24:00') : when(g.to, this.now)}</span></span><sw-button size="sm" icon="plus">${tr('שיבוץ')}</sw-button></div>`)
        : html`<span class="calm"><sw-icon name="check" size="18"></sw-icon>${tr('כל השבוע מכוסה')}</span>`}</section>`;
  }

  private ask(x: Duty) {
    this.swapFor = x;
    this.taker = '';
  }
  private swapDialog(d: OnCall) {
    const x = this.swapFor ?? (this.params.get('dlg') === 'swap' ? d.duties.find((y) => y.team === 'guard' && y.slot === 'main' && at(y.from) > this.now) ?? null : null);
    const team = d.teams.find((t) => t.id === x?.team);
    const close = () => { this.swapFor = null; this.params = new URLSearchParams(); };
    const busy = (id: string) => !!x && d.duties.find((y) => y.who === id && y.id !== x.id && at(y.from) < at(x.to) && at(y.to) > at(x.from));
    const taker = this.taker || this.params.get('taker') || '';
    return html`<sw-dialog ?open=${!!x} wide heading=${tr('חילוף חדש')} subheading=${team && x ? `${team.name}, ${slotName(x.slot)}` : ''} @close=${close}>
      ${x ? html`<div class="form">
        <div class="give"><sw-avatar name=${this.name(d, x.who)} size="40" decorative></sw-avatar><span class="who"><strong class="cut">${this.name(d, x.who)}</strong><span>${when(x.from, this.now)} – ${when(x.to, this.now)}</span></span></div>
        <sw-field label=${tr('מי מחליף')}><div class="people" role="group" aria-label=${tr('מי מחליף')}>${d.people.filter((p) => p.id !== x.who).slice(0, 6).map((p) => {
          const b = busy(p.id);
          const near = d.duties.some((y) => y.who === p.id && (at(y.to) === at(x.from) || at(y.from) === at(x.to)));
          const why = b ? tr('בתורנות אחרת: {t}', { t: d.teams.find((t) => t.id === b.team)?.name ?? '' }) : !p.push ? tr('בלי התראות בטלפון') : near ? tr('צמוד לתורנות שלו') : tr('פנוי');
          return html`<button type="button" aria-pressed=${String(taker === p.id)} ?disabled=${!!b} @click=${() => { this.taker = p.id; }}><sw-avatar name=${p.name} size="28" decorative></sw-avatar><span class="tx"><span class="cut">${p.name}</span><small class="cut">${why}</small></span></button>`;
        })}</div></sw-field>
        <sw-field label=${tr('הערה (לא חובה)')}><input maxlength="120" .value=${tr('יש לי אירוע משפחתי בערב')}></sw-field>
      </div>` : nothing}
      <sw-button slot="footer" @click=${close}>${tr('ביטול')}</sw-button>
      <sw-button slot="footer" variant="primary" ?disabled=${!taker} @click=${() => { close(); this.toaster.show(tr('הבקשה נשלחה. עד התשובה התורן לא משתנה.')); }}>${taker ? tr('שליחת בקשה אל {n}', { n: this.name(d, taker) }) : tr('שליחת בקשה')}</sw-button>
    </sw-dialog>`;
  }

  render() {
    const d = this.data;
    const asked = this.view || (this.params.get('view') as View | null) || 'now';
    const view: View = asked === 'week' || asked === 'swaps' ? asked : 'now';
    const phone = this.layout === 'phone';
    const coming = d.duties.find((x) => x.slot === 'main' && at(x.from) > this.now); // nothing to swap on an empty roster
    const parts = this.layout === 'wide'
      ? html`<div class="col">${this.nowCard(d)}${this.alertCard(d)}</div><div class="col">${this.weekCard(d)}<div class="pair">${this.swapsCard(d)}${this.gapsCard(d)}</div></div>`
      : phone
        ? html`<div class="col">${view === 'now' ? html`${this.alertCard(d)}${this.nowCard(d)}` : view === 'week' ? this.weekLines(d) : html`${this.swapsCard(d)}${this.gapsCard(d)}`}</div>`
        : view === 'swaps' ? html`${this.nowCard(d)}<div class="pair">${this.swapsCard(d)}${this.gapsCard(d)}</div>` : html`${this.nowCard(d)}${this.weekCard(d)}`;
    const views = this.layout === 'mid' ? ONCALL_VIEWS.filter((v) => v.id !== 'now') : ONCALL_VIEWS;
    return html`<sw-page heading=${tr('תורנות')} data-on-call-page>
      ${phone && view !== 'week' ? nothing : html`<sw-button slot="actions" icon="calendar" label=${tr('השבוע הבא')}>${phone ? tr('הבא') : tr('השבוע הבא')}</sw-button>`}
      ${!coming || (phone && view !== 'swaps') ? nothing : html`<sw-button slot="primary" variant="primary" icon="refresh" @click=${() => this.ask(coming)}>${tr('חילוף חדש')}</sw-button>`}
      ${this.layout === 'wide' ? nothing : html`<div class="rows">${this.tabRow('security.live.on-call', views, this.layout === 'mid' && view === 'now' ? 'week' : view, tr('תורנות'), (id) => { this.view = id as View; })}</div>`}
      <div class="body">${parts}</div>
    </sw-page>
    ${this.swapDialog(d)}
    ${this.toaster.text ? html`<div class="toast" role="status" aria-live="polite">${this.toaster.text}</div>` : nothing}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'live-on-call': LiveOnCall;
  }
}
