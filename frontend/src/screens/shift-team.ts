import { css, html, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-avatar';
import '../components/sw-button';
import '../components/sw-dialog';
import { SharedEdit, type EditFields } from '../components/shared-edit';
import '../components/sw-icon';
import '../components/sw-page';
import '../components/sw-state-panel';
import { ApiError } from '../api/client';
import { shiftArea, type Absence, type NextShift, type PersonDetail, type ShiftPeople, type ShiftPlace, type ShiftTeam, type TeamPerson } from '../api/shift-area';
import { ControlScreen } from '../components/control-screen';
import { ToastController } from '../components/toast-controller';
import { tr } from '../i18n/msg/shift-area';
import { SHIFT_TEAM_VIEWS } from '../shell/nav';
import { doneText } from '../shift/stale-line';
import { areaPartsCss, areaScreenCss } from '../shift/area-css';
import { refreshShiftAccess, shiftAccess } from '../shift/area-store';
import { SHORT_DAYS, dm, failText, isConflict, kindNames, offText, reachText, slotText, toldText, todayIn } from '../shift/area-text';
import { hasNews, newsView } from '../shift/edit-conflict';
import type { PersonAction } from '../shift/person-dialog';
import '../shift/person-dialog';
import { draftOf, emptyDraft, partName, patternOf, peopleOf, teamOf, type TeamDraft } from '../shift/team-draft';
import type { FormPart } from '../shift/team-form';
import '../shift/team-form';
import '../shift/team-setup';

type View = 'hours' | 'about' | 'alerts';
const REASONS: Readonly<Record<string, string>> = { vacation: tr('חופשה'), sick: tr('מחלה'), reserve: tr('מילואים'), other: tr('אחר') };

type Field = 'name' | 'place' | 'kinds' | 'manager' | 'backup' | 'take' | 'hours' | 'order';
const FIELDS: EditFields<TeamDraft, Field> = { name: { of: ['name'] }, place: { of: ['place'] }, kinds: { of: ['kinds'], list: true }, manager: { of: ['manager'] }, backup: { of: ['backup'] }, take: { of: ['take'] },
  hours: { of: ['parts', 'days', 'every', 'start'] }, order: { of: ['order'], ordered: true } };
const LABELS: Readonly<Record<Field, string>> = { name: tr('שם הצוות'), place: tr('איפה'), kinds: tr('אילו התראות הצוות מקבל'), manager: tr('מנהל הצוות'), backup: tr('גיבוי'), take: tr('דקות עד שההתראה עוברת לגיבוי'), hours: tr('שעות וכמות'), order: tr('סדר הסבב') };

/**
 * SHIFT-SCREENS-2820: משמרת › צוות (`#/shift/team`): the people who work in shifts, all of them or one team. Users of the system only. Each
 * row says whether WhatsApp is connected and holds the action that connects it; whom no alert reaches is said above the list. One team's
 * hours, numbers and alerts open from here (`?team=<id>&part=hours|about|alerts`).
 */
@customElement('shift-team')
export class ShiftTeamScreen extends ControlScreen {
  protected readonly tabGroup = 'area';
  @state() private data: ShiftPeople | null = null;
  @state() private detail: PersonDetail | null = null;
  @state() private error = '';
  @state() private denied = false;
  @state() private who = '';
  @state() private action: PersonAction = '';
  @state() private setup = false;
  @state() private adding: TeamDraft | null = null;
  @state() private own: ShiftTeam | null = null;
  /** One team's form: what was changed here against what is saved. */
  private edit: SharedEdit<TeamDraft, Field> | null = null;
  private places: readonly ShiftPlace[] = [];
  @state() private closing = false;
  @state() private busy = false;
  @state() private problem = '';
  private readonly toaster = new ToastController(this, { ms: 3200 });
  @state() private today = todayIn(Intl.DateTimeFormat().resolvedOptions().timeZone);
  @state() private zone = '';
  /** The day in the installation's zone, read once: a browser may stand in another one. */
  private readonly clock = shiftArea.now().then((n) => { this.zone = n.zone; this.today = todayIn(n.zone, Date.parse(n.at)); }, () => undefined);
  private asked = '';
  private read = 0;
  private teamRead = 0;

  static styles = [areaScreenCss, areaPartsCss, css`
    .body { grid-template: minmax(0, 1fr) / minmax(0, 1fr) 21rem; }
    :host([data-layout='mid']) .body { grid-template-columns: minmax(0, 1fr) 17.5rem; gap: var(--sw-s-3); }
    :host([data-layout='phone']) .body, :host([data-layout]) .body[data-one] { grid-template: minmax(0, 1fr) / minmax(0, 1fr); }
    :host([data-layout='phone']) .rows[data-form] { margin-block-end: 0; }
    .side { align-self: start; }
    :host([data-layout='phone']) .side { align-self: stretch; }
    h3 { margin: 0; font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); color: var(--sw-text-2); }
    .row { position: relative; flex: none; display: grid; grid-template-columns: auto minmax(8rem, 1.2fr) minmax(11.5rem, 1.2fr) minmax(0, 1fr) 5.5rem; align-items: center; gap: var(--sw-s-3); padding: var(--sw-s-2) var(--sw-s-3); block-size: 3.5rem; box-sizing: border-box; border-radius: var(--sw-r-md); border: thin solid transparent; background: var(--sw-surface-2); color: var(--sw-text); font-size: var(--sw-fs-sm); }
    .row[data-on] { border-color: var(--sw-accent); background: var(--sw-accent-soft); }
    .open { all: unset; cursor: pointer; display: grid; min-inline-size: 0; }
    .open::after { content: ''; position: absolute; inset: 0; border-radius: inherit; }
    .open:focus-visible::after { outline: var(--sw-focus-w) solid var(--sw-accent); outline-offset: -0.125rem; }
    .open strong { font-size: var(--sw-fs-base); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    .open small { font-size: var(--sw-fs-xs); color: var(--sw-text-2); }
    .wa { position: relative; z-index: 1; display: flex; align-items: center; gap: var(--sw-s-2); min-inline-size: 0; pointer-events: none; }
    .wa sw-button { pointer-events: auto; }
    .num { color: var(--sw-text-2); font-variant-numeric: tabular-nums; direction: ltr; }
    .n { font-variant-numeric: tabular-nums; color: var(--sw-text-2); }
    :host([data-layout='mid']) .row { grid-template-columns: auto minmax(0, 1fr) auto; }
    :host([data-layout='mid']) .row > .wide, :host([data-layout='phone']) .row > .wide { display: none; }
    :host([data-layout='phone']) .row { grid-template-columns: auto minmax(0, 1fr) auto; block-size: 3.75rem; padding-block: 0; }
    .alarm { flex: none; display: flex; align-items: center; gap: var(--sw-s-3); padding: var(--sw-s-3) var(--sw-s-4); border-radius: var(--sw-r-md); background: color-mix(in srgb, var(--sw-danger) 7%, var(--sw-surface)); color: var(--sw-text); font-size: var(--sw-fs-sm); }
    .alarm sw-icon { color: var(--sw-danger-text); flex: none; }
    .alarm b { color: var(--sw-danger-text); }
    .head { display: flex; align-items: center; gap: var(--sw-s-3); min-inline-size: 0; }
    .head strong { font-size: var(--sw-fs-lg); }
    .way { display: flex; align-items: center; gap: var(--sw-s-2); font-size: var(--sw-fs-sm); min-block-size: 2rem; }
    .way > span { flex: 1; min-inline-size: 0; }
    .way sw-icon { color: var(--sw-danger-text); }
    .way[data-on] sw-icon { color: var(--sw-success-text); }
    .side ul { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--sw-s-1); font-size: var(--sw-fs-sm); }
    .side li { display: flex; align-items: center; justify-content: space-between; gap: var(--sw-s-2); font-variant-numeric: tabular-nums; }
    .side li span { color: var(--sw-text-2); }
    .acts { display: grid; grid-template-columns: auto auto; gap: var(--sw-s-2); }
    .foot { display: flex; align-items: center; gap: var(--sw-s-3); }
  `];

  private get team(): string {
    return this.params.get('team') ?? '';
  }
  private get onePart(): View | '' {
    return SHIFT_TEAM_VIEWS.find((v) => v.id === this.params.get('part'))?.id as View | undefined ?? '';
  }
  private goTo(team: string, part: View | '' = '') {
    const q = new URLSearchParams({ ...(team ? { team } : {}), ...(part ? { part } : {}) }).toString();
    window.location.hash = `#/shift/team${q ? `?${q}` : ''}`;
  }
  protected willUpdate() {
    // a page that stays open over midnight: days off and leaving begin on the day it is now. A form keeps the day it began from
    if (this.zone && !this.onePart) this.today = todayIn(this.zone);
    const key = `${this.team} ${this.onePart ? 'form' : 'list'}`;
    if (key === this.asked) return;
    this.asked = key;
    this.who = '';
    this.problem = '';
    if (this.onePart) void this.loadTeam();
    else void this.load();
  }
  private async load(): Promise<boolean> {
    const n = ++this.read;
    try {
      const d = await shiftArea.people(this.team || null);
      if (n !== this.read) return true; // a later read answers
      this.data = d;
      this.error = '';
      this.denied = false;
      return true;
    } catch (e) {
      if (n !== this.read) return true;
      this.denied = e instanceof ApiError && (e.status === 403 || e.status === 404);
      this.data = null;
      this.error = failText(e);
      return false;
    }
  }
  /** One team's form; whether the team that is chosen was read. After somebody else saved, what was typed here stands on what they saved, and
   * what both changed waits for a choice (LOST-EDITS-2820). */
  private async loadTeam(keep = false): Promise<boolean> {
    const id = this.team;
    const n = ++this.teamRead;
    try {
      const [team] = await Promise.all([shiftArea.team(id), this.clock]);
      if (n !== this.teamRead) return false; // a later read answers
      const next = draftOf(team, this.today);
      if (keep && this.edit && this.own?.id === id) {
        this.places = (await shiftArea.places().catch(() => ({ places: [] }))).places;
        if (n !== this.teamRead) return false;
        const { edit } = this;
        edit.moved(next);
        if (edit.both.length) this.problem = ''; // the choice says it, and what to do
        edit.draft = { ...edit.draft, covers: next.covers, names: { ...next.names, ...edit.draft.names } };
      } else this.edit = new SharedEdit(FIELDS, next);
      this.own = team;
      this.error = '';
      return true;
    } catch (e) {
      if (n !== this.teamRead) return false;
      this.denied = e instanceof ApiError && (e.status === 403 || e.status === 404);
      this.error = failText(e);
      return false;
    }
  }
  /** A value of the form in words. */
  private say(k: Field, d: TeamDraft): string {
    const who = (id: string) => this.edit?.draft.names[id]?.name ?? this.edit?.base.names[id]?.name ?? '';
    if (k === 'place') return d.place.type === 'installation' ? tr('כל האתר') : this.places.find((p) => p.type === d.place.type && p.id === d.place.id)?.name ?? '';
    if (k === 'hours') return [d.parts.map((p) => `${partName(p)} ${p.start}–${p.end}, ${tr('{n} עובדים', { n: p.need })}`).join('; '), d.days.length < 7 ? [...d.days].sort().map((x) => SHORT_DAYS[x]).join(' ') : '',
      `${tr('מתחלפים כל')} ${d.every === 1 ? tr('יום') : d.every === 2 ? tr('יומיים') : tr('שבוע')}`, `${tr('מתחיל ב')} ${dm(d.start)}`].filter(Boolean).join(' · ');
    if (k === 'order') return peopleOf(d).map(who).join(', ');
    return k === 'name' ? d.name : k === 'kinds' ? kindNames(d.kinds) : k === 'take' ? (d.take === null ? tr('לפי האתר') : String(d.take)) : who(d[k]);
  }
  private async open(id: string) {
    this.who = id;
    this.detail = null;
    try {
      const d = await shiftArea.person(id);
      if (this.who === id) this.detail = d;
    } catch (e) {
      this.toaster.show(failText(e));
    }
  }
  private async call(p: TeamPerson) {
    try {
      window.location.href = `tel:${(await shiftArea.call(p.user_id)).tel}`;
    } catch (e) {
      this.toaster.show(failText(e));
    }
  }

  /** Two saves, as the server has them: the team itself, and the hours from a day on. Only what changed is sent. */
  private async saveTeam() {
    const { own, edit } = this;
    if (!own || !edit?.ready || this.busy) return;
    const { draft } = edit;
    this.busy = true;
    this.problem = '';
    try {
      const before = draftOf(own, this.today);
      const next = teamOf(draft);
      const old = teamOf(before);
      const keys = (Object.keys(next) as (keyof typeof next)[]).filter((k) => JSON.stringify(next[k]) !== JSON.stringify(old[k]));
      let team = own;
      let told = 0;
      if (keys.length) team = await shiftArea.saveTeam(own.id, { ...Object.fromEntries(keys.map((k) => [k, next[k]])), revision: team.revision });
      told += keys.length ? team.told ?? 0 : 0;
      this.own = team;
      if (JSON.stringify(patternOf(draft)) !== JSON.stringify(patternOf(before))) {
        team = await shiftArea.savePattern(own.id, { revision: team.revision, pattern: patternOf(draft) });
        told += team.told ?? 0;
      }
      this.own = team;
      const now = draftOf(team, this.today);
      const { names } = edit.draft;
      edit.saved(draft, now);
      edit.draft = { ...edit.draft, names: { ...now.names, ...names } };
      this.toaster.show(toldText(tr('נשמר.'), told));
    } catch (e) {
      this.problem = failText(e);
      if (isConflict(e)) await this.loadTeam(true);
    } finally {
      this.busy = false;
    }
  }
  private async add() {
    const { adding, own } = this;
    if (!adding || !own || this.busy) return;
    this.busy = true;
    this.problem = '';
    try {
      await shiftArea.addMembers(own.id, { revision: own.revision, user_ids: peopleOf(adding), in_order: true });
      this.adding = null;
      this.goTo(own.id, 'hours');
    } catch (e) {
      this.problem = failText(e);
      if (isConflict(e)) await this.loadTeam(true);
    } finally {
      this.busy = false;
    }
  }
  private async closeTeam() {
    const own = this.own;
    if (!own || this.busy) return;
    this.busy = true;
    try {
      await shiftArea.closeTeam(own.id, own.revision);
      this.closing = false;
      void refreshShiftAccess();
      this.goTo('');
    } catch (e) {
      this.problem = failText(e);
      if (isConflict(e)) await this.loadTeam(true);
    } finally {
      this.busy = false;
    }
  }

  private when(n: NextShift | null): string {
    return n ? (n.now ? tr('עכשיו, עד {t}', { t: n.end }) : `${slotText(n)}, ${n.start}`) : tr('אין משמרת קרובה');
  }
  private away(a: Absence): string {
    return `${a.reason ? REASONS[a.reason] ?? '' : tr('היעדרות')} ${a.from_day === a.to_day ? dm(a.from_day) : `${dm(a.from_day)} – ${dm(a.to_day)}`}`;
  }
  /** WhatsApp of one person: connected and to which number, or the action that connects it. */
  private wa(p: TeamPerson, wide: boolean) {
    if (!p.whatsapp) return nothing; // not told: not even that nothing is connected
    if (p.whatsapp === 'connected') return html`<span class="tag" data-tone="ok"><sw-icon name="check" size="14"></sw-icon><span class="cut">${wide ? tr('וואטסאפ מחובר') : tr('מחובר')}</span></span>${wide && p.whatsapp_masked && this.layout === 'wide' ? html`<span class="num">${p.whatsapp_masked}</span>` : nothing}`;
    if (p.whatsapp === 'off') return html`<span class="tag">${tr('וואטסאפ כבוי')}</span>`;
    if (p.whatsapp === 'not_chosen') return html`<span class="tag" data-tone="warn" data-not-chosen><span class="cut">${tr('לא נבחר לקבל')}</span></span>`; // chosen in the alert settings, not here
    const waiting = p.whatsapp === 'waiting' ? html`<span class="tag" data-tone="warn"><span class="cut">${tr('מחכה לאישור')}</span></span>` : nothing;
    if (!p.manage) return waiting === nothing ? html`<span class="tag">${tr('לא מחובר')}</span>` : waiting;
    return html`${wide ? waiting : nothing}<sw-button size="sm" icon="link" data-connect=${p.user_id} @click=${() => { this.who = p.user_id; this.action = 'whatsapp'; }}>${p.whatsapp === 'waiting' ? tr('שליחה חוזרת') : wide ? tr('חיבור וואטסאפ') : tr('חיבור')}</sw-button>`;
  }
  private people(d: ShiftPeople) {
    const phone = this.layout === 'phone';
    const rank = (p: TeamPerson) => (p.unlinked ? -1 : p.reach === 'none' ? 0 : p.whatsapp === 'connected' ? 2 : 1); // whoever is not connected comes first
    const list = [...d.people].sort((a, b) => rank(a) - rank(b));
    const chosen = list.find((p) => p.user_id === this.who) ?? (phone ? undefined : list[0]);
    if (phone && chosen && !this.action) return html`<div class="body"><div class="col"><div><sw-button size="sm" variant="ghost" icon="users" data-all @click=${() => { this.who = ''; }}>${tr('כל העובדים')}</sw-button></div>${this.one(d, chosen)}</div></div>`;
    const cut = list.filter((p) => p.reach === 'none' && p.active);
    const teams = (p: TeamPerson) => p.teams.map((id) => d.teams.find((t) => t.id === id)?.name ?? '').filter(Boolean).join(', ');
    return html`<div class="body"><section class="card" data-people>
        <h2>${tr('עובדים')}<small>${d.whatsapp_connected === null ? d.total : tr('{n}, מתוכם {a} עם וואטסאפ', { n: d.total, a: d.whatsapp_connected })}</small></h2>
        ${cut.length ? html`<div class="alarm" role="status" data-cut><sw-icon name="warning" size="20"></sw-icon><span><b>${cut.length === 1 ? tr('ההתראות לא מגיעות אל {n}.', { n: cut[0]?.name ?? '' }) : tr('ההתראות לא מגיעות אל {n} עובדים.', { n: cut.length })}</b>${phone ? nothing : html` ${tr('אין אפליקציה ואין וואטסאפ, ולכן ההתראה הולכת רק לשאר המשמרת ולגיבוי.')}`}</span></div>` : nothing}
        ${list.length ? this.fitList('team', list, (p) => html`<div class="row" role="listitem" data-person=${p.user_id} ?data-on=${p.user_id === chosen?.user_id && !phone}><sw-avatar name=${p.name} size="36" decorative></sw-avatar>
            <button type="button" class="open" aria-pressed=${String(p.user_id === chosen?.user_id)} @click=${() => void this.open(p.user_id)}><strong class="cut" dir="auto" title=${p.name}>${p.name}</strong><small class="cut">${!p.active ? offText(p) : p.roles.includes('manager') ? tr('מנהל הצוות: {t}', { t: teams(p) }) : p.roles.includes('member') ? teams(p) : tr('גיבוי: {t}', { t: teams(p) })}</small></button>
            <span class="wa">${this.wa(p, !phone)}</span>
            <span class="tx wide"><span class="cut">${this.when(p.next)}</span>${p.absence ? html`<small class="cut">${this.away(p.absence)}</small>` : nothing}</span>
            <span class="n wide">${p.shifts_14_days ? tr('{n} בשבועיים', { n: p.shifts_14_days }) : ''}</span></div>`) : html`<p class="note">${tr('אין עוד עובדים בצוות הזה.')}</p>`}</section>
      ${phone || !chosen ? nothing : this.one(d, chosen)}</div>`;
  }
  /** One worker: how an alert reaches them, the next shifts, days off, and the way out of the team. */
  private one(d: ShiftPeople, p: TeamPerson) {
    const more = this.detail?.user_id === p.user_id ? this.detail : null;
    const next = (more?.next_shifts ?? (p.next ? [p.next] : [])).slice(0, 4);
    const absences = (more?.absences ?? (p.absence ? [p.absence] : [])).slice(0, 2);
    const wa = p.whatsapp && { connected: tr('וואטסאפ {n}', { n: p.whatsapp_masked ?? '' }), waiting: tr('וואטסאפ, מחכה לאישור'), none: tr('וואטסאפ, אין מספר'), off: tr('וואטסאפ כבוי במערכת'), not_chosen: tr('וואטסאפ, לא נבחר לקבל') }[p.whatsapp];
    const team = this.team || (p.teams.length === 1 ? p.teams[0] : '');
    return html`<section class="card side" data-one-person=${p.user_id}>
      <div class="head"><sw-avatar name=${p.name} size="48" decorative></sw-avatar><span class="tx"><strong class="cut" dir="auto" title=${p.name}>${p.name}</strong><small class="cut">${p.teams.map((id) => d.teams.find((t) => t.id === id)?.name ?? '').join(', ')}</small></span>${p.can_call && !p.me ? html`<sw-button iconOnly icon="phone" label=${tr('חיוג אל {n}', { n: p.name })} @click=${() => void this.call(p)}></sw-button>` : nothing}</div>
      ${p.unlinked ? html`<p class="note">${tr('השם הגיע מגיבוי, ואין לו חשבון כאן. אפשר להוציא אותו מהצוות ולבחור מי נכנס במקומו.')}</p>` : nothing}
      ${p.reach ? html`<h3>${tr('איך ההתראה מגיעה')}: ${reachText(p.reach).text}</h3>
      <div><div class="way" ?data-on=${p.app}><sw-icon name=${p.app ? 'check' : 'close'} size="18"></sw-icon><span>${p.app ? tr('אפליקציה') : tr('אפליקציה, עוד לא הופעלה')}</span></div>
        <div class="way" ?data-on=${p.whatsapp === 'connected'}><sw-icon name=${p.whatsapp === 'connected' ? 'check' : 'close'} size="18"></sw-icon><span>${wa}</span></div></div>` : nothing}
      ${next.length ? html`<h3>${tr('המשמרות הבאות')}</h3><ul>${next.map((n) => html`<li>${n.now ? tr('עכשיו') : slotText(n)}<span>${n.start}–${n.end}</span></li>`)}</ul>` : nothing}
      ${absences.length ? html`<h3>${tr('היעדרות')}</h3><ul>${absences.map((a) => html`<li>${this.away(a)}${p.manage ? html`<sw-button iconOnly size="sm" variant="ghost" icon="close" label=${tr('ביטול ההיעדרות')} data-cancel-absence=${a.id} @click=${() => void this.cancelAbsence(a.id, p.user_id)}></sw-button>` : nothing}</li>`)}</ul>` : nothing}
      ${p.manage ? html`<div class="acts"><sw-button block icon="calendar" data-absence @click=${() => { this.who = p.user_id; this.action = 'absence'; }}>${tr('היעדרות')}</sw-button>${team && p.roles.includes('member') ? html`<sw-button block data-leave @click=${() => { this.who = p.user_id; this.action = 'leave'; }}>${tr('הוצאה מהצוות')}</sw-button>` : nothing}</div>` : nothing}
    </section>`;
  }
  private async cancelAbsence(id: string, who: string) {
    let done = false;
    try {
      await shiftArea.cancelAbsence(id);
      done = true;
    } catch (e) {
      this.toaster.show(failText(e));
    }
    const read = await this.load();
    if (done) this.toaster.show(doneText(tr('ההיעדרות בוטלה.'), read));
    await this.open(who);
  }

  private formPage(part: View, phone: boolean) {
    const { own, edit } = this;
    const back = `#/shift/team?team=${encodeURIComponent(this.team)}`;
    if (!own || !edit || own.id !== this.team) return html`<sw-page heading=${tr('צוות')} backHref="#/shift/team" data-shift-team>${this.error ? html`<sw-state-panel state=${this.denied ? 'forbidden' : 'error'} heading=${this.denied ? '' : tr('הצוות לא נטען')} hint=${this.denied ? '' : this.error} actionLabel=${this.denied ? '' : tr('ניסיון נוסף')} @action=${() => { this.error = ''; void this.loadTeam(); }}></sw-state-panel>` : html`<div class="body" data-one><div class="sk" role="status" aria-busy="true" aria-label=${tr('צוות')}></div></div>`}</sw-page>`;
    const parts: readonly FormPart[] = part === 'hours' ? (phone ? ['hours'] : ['hours', 'preview']) : [part];
    const { draft } = edit;
    const news = hasNews(edit);
    return html`<sw-page heading=${own.name} backHref=${back} data-shift-team>
      ${own.manage ? html`<sw-button slot="primary" variant="primary" icon="check" ?disabled=${!edit.ready || !draft.name.trim() || (!!own.manager && !draft.manager) || this.busy} data-save @click=${() => void this.saveTeam()}>${tr('שמירה')}</sw-button>` : nothing}
      <div class="rows" data-form>${this.tabRow('shift.team', SHIFT_TEAM_VIEWS, part, own.name, (id) => this.goTo(own.id, id as View))}</div>
      <div class="body" data-one><section class="card" ?inert=${!own.manage}>${this.problem ? html`<p class="err" role="alert">${this.problem}</p>` : nothing}
        ${news ? newsView(edit, { labels: LABELS, say: (k, d) => this.say(k, d), busy: this.busy, alone: phone, changed: () => { if (!hasNews(edit)) this.problem = ''; this.requestUpdate(); } }) : nothing}
        ${news && phone ? nothing : html`<shift-team-form ?phone=${phone} .parts=${parts} .draft=${draft} teamId=${own.id} today=${this.today} .administer=${own.administer} @draft=${(e: CustomEvent<TeamDraft>) => { edit.set(e.detail); this.requestUpdate(); }}></shift-team-form>
        ${part === 'about' && own.administer && !(phone && this.problem) ? html`<div class="foot"><sw-button variant="ghost" icon="trash" data-close-team @click=${() => { this.closing = true; }}>${tr('סגירת הצוות')}</sw-button></div>` : nothing}`}</section></div></sw-page>
      ${this.closing ? html`<sw-dialog open heading=${tr('סגירת הצוות')} subheading=${own.name} @close=${() => { this.closing = false; }}><p class="note">${tr('המשמרות הבאות של הצוות יימחקו מהלוח, וההתראות שלו יחזרו להגיע כמו לפני הקמת הצוות. ההיסטוריה נשמרת.')}</p>
        <sw-button slot="footer" @click=${() => { this.closing = false; }}>${tr('ביטול')}</sw-button><sw-button slot="footer" variant="danger" ?disabled=${this.busy} data-confirm @click=${() => void this.closeTeam()}>${tr('סגירת הצוות')}</sw-button></sw-dialog>` : nothing}`;
  }

  render() {
    const phone = this.layout === 'phone';
    const toast = this.toaster.text ? html`<div class="toast" role="status" aria-live="polite">${this.toaster.text}</div>` : nothing;
    if (this.onePart && this.team) return html`${this.formPage(this.onePart, phone)}${toast}`;
    const d = this.data;
    const access = shiftAccess();
    const setup = html`<shift-team-setup ?phone=${phone} .open=${this.setup} today=${this.today} @close=${() => { this.setup = false; }} @saved=${(e: CustomEvent<string>) => { this.setup = false; this.toaster.show(e.detail); void this.load(); }}></shift-team-setup>`;
    if (!d) {
      return html`<sw-page heading=${tr('צוות')} data-shift-team>${this.denied ? html`<sw-state-panel state="forbidden"></sw-state-panel>` : this.error ? html`<sw-state-panel state="error" heading=${tr('הצוות לא נטען')} hint=${this.error} actionLabel=${tr('ניסיון נוסף')} @action=${() => { this.error = ''; void this.load(); }}></sw-state-panel>`
        : html`<div class="body" data-one><div class="sk" role="status" aria-busy="true" aria-label=${tr('צוות')}></div></div>`}</sw-page>${toast}`;
    }
    const fresh = access?.can_create_team ? html`<sw-button slot="primary" variant="primary" icon="plus" data-new-team @click=${() => { this.setup = true; }}>${tr('צוות חדש')}</sw-button>` : nothing;
    if (!d.teams.length) return html`<sw-page heading=${tr('צוות')} data-shift-team>${fresh}<sw-state-panel icon="users" state="empty" heading=${tr('עוד אין צוות')} hint=${access?.can_create_team ? tr('בוחרים מי בצוות, מתי עובדים וכמה צריך בכל משמרת.') : tr('מנהל המערכת מקים את הצוות הראשון.')}></sw-state-panel></sw-page>${setup}${toast}`;
    const mine = d.teams.find((t) => t.id === this.team);
    const manage = !!mine && d.people.some((p) => p.manage && p.teams.includes(mine.id));
    const person = d.people.find((p) => p.user_id === this.who) ?? null;
    const done = (e: CustomEvent<string>) => { const who = this.who; this.action = ''; if (phone) this.who = ''; if (e.detail) { this.toaster.show(e.detail); void this.load().then(() => (who && !phone ? this.open(who) : undefined)); } };
    const startAdding = async () => {
      const read = await this.loadTeam();
      if (read && this.own?.id === this.team) { this.problem = ''; this.adding = emptyDraft(this.today); } else if (this.error) this.toaster.show(this.error);
    };
    const teams = [{ id: 'all', label: tr('כולם') }, ...d.teams.map((t) => ({ id: t.id, label: t.name }))];
    const leaveTeam = this.team || person?.teams[0] || '';
    return html`<sw-page heading=${tr('צוות')} data-shift-team>
      ${access?.can_configure && !phone ? html`<sw-button slot="actions" icon="system" data-settings @click=${() => { window.location.hash = '#/system/shift'; }}>${tr('הגדרות')}</sw-button>` : nothing}
      ${mine ? manage ? html`<sw-button slot="actions" icon="edit" data-hours @click=${() => this.goTo(mine.id, 'hours')}>${tr('שעות וכמות')}</sw-button><sw-button slot="primary" variant="primary" icon="plus" data-add @click=${() => void startAdding()}>${tr('הוספת עובד')}</sw-button>` : nothing : fresh}
      <div class="rows">${this.tabRow('shift.team.teams', teams, mine?.id ?? 'all', tr('צוות'), (id) => this.goTo(id === 'all' ? '' : id))}</div>
      ${this.people(d)}
    </sw-page>
    ${this.adding && this.own?.id === this.team ? html`<sw-dialog wide open heading=${tr('הוספת עובד')} subheading=${this.own.name} data-add-dialog @close=${() => { this.adding = null; }}><shift-team-form ?phone=${phone} .parts=${['people'] as const} .draft=${this.adding} .without=${this.own.members.map((m) => m.user_id)} @draft=${(e: CustomEvent<TeamDraft>) => { this.adding = e.detail; }}></shift-team-form>
      ${this.problem ? html`<p class="err" role="alert">${this.problem}</p>` : nothing}
      <sw-button slot="footer" @click=${() => { this.adding = null; }}>${tr('ביטול')}</sw-button><sw-button slot="footer" variant="primary" ?disabled=${!peopleOf(this.adding).length || this.busy} data-save @click=${() => void this.add()}>${tr('הוספה')}</sw-button></sw-dialog>` : nothing}
    ${setup}<shift-person-dialog ?phone=${phone} .action=${this.action} .person=${person} teamId=${leaveTeam} teamName=${d.teams.find((t) => t.id === leaveTeam)?.name ?? ''} today=${this.today} zone=${this.zone} @done=${done}></shift-person-dialog>${toast}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'shift-team': ShiftTeamScreen;
  }
}
