import { LitElement, css, html, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-button';
import '../components/sw-checkbox';
import '../components/sw-chip';
import '../components/sw-dialog';
import '../components/sw-field';
import '../components/sw-icon';
import '../components/sw-pager';
import '../components/sw-state-panel';
import '../components/sw-steps';
import { describeError } from '../api/client';
import { addClocks, checkConnect, foundMeters, saveConnect, type ClockMeter, type ConnectCheck, type ConnectResults, type FoundMeter, type FoundMeters } from '../api/electricity-connect';
import { focusIfLost } from '../components/focus-return';
import { checkedOf } from '../components/sw-checkbox-logic';
import { SkinController } from '../design/skin';
import { VISUALLY_HIDDEN_STYLE } from '../design/visually-hidden';
import { RowFit } from '../incidents/row-fit';
import { tr } from '../i18n/msg/electricity';
import { approve, byTrouble, draftOf, failedRefs, inFilter, isPending, itemOf, kindOf, matches, nameErrors, pageRows, pagesOf, ratioOf, type Draft, type FoundFilter } from './connect-logic';
import { checkText, closedText, doubtText, measuresText, placeGroups, placeKeyText, problemText, type PlaceGroup } from './connect-words';
import { fmtDateTime, fmtKwh } from './format';
import './place-gap';
import { elecCss } from './styles';

/** METER-PLACE-EMPTY-2790: what was chosen and named, kept while the person is away to add floors (place-gap.ts); taken up once, by the next opening. */
let kept: { picked: ReadonlySet<string>; drafts: ReadonlyMap<string, Draft> } | null = null;

const STEPS = [tr('בחירה'), tr('שם ומיקום'), tr('בדיקה וחיבור')];
/** The lowest a row can be on each step (wide screen, phone): the page's first guess; RowFit takes rows away when they are taller. */
const ROW_MIN = [[56, 60], [60, 108], [54, 60]] as const;

/**
 * METERS-EASY-CONNECT-2780: connecting several meters in three steps - choose among the meters that were found, name and place them (the
 * suggestions wait for one approval), look at the reading each gives now and connect. The lists are split into pages: nothing scrolls,
 * whether 3 meters were found or 107. Every meter is saved whole or not at all; the ones that failed stay for another try.
 * Fires `connected` (something was saved: the list reloads), `manual` (choose one sensor by hand) and `close`.
 */
@customElement('elec-connect-wizard')
export class ElecConnectWizard extends LitElement {
  readonly bubbleSkin = new SkinController(this);
  /** The names the electricity meters of the page already have. */
  @property({ attribute: false }) taken: string[] = [];

  @state() private phase: 'loading' | 'ready' | 'error' = 'loading';
  @state() private error = '';
  @state() private data: FoundMeters | null = null;
  @state() private step = 0;
  @state() private page = 1;
  @state() private q = '';
  @state() private filter: FoundFilter = 'new';
  @state() private picked: ReadonlySet<string> = new Set();
  @state() private drafts: ReadonlyMap<string, Draft> = new Map();
  @state() private approved = 0;
  @state() private onlyPending = false;
  @state() private checks: ConnectCheck[] | null = null;
  @state() private noReadingToo = false;
  @state() private busy = false;
  @state() private actionError = '';
  @state() private result: ConnectResults | null = null;
  /** The side view of the first step: meters connected earlier that can get their reading clock; `clocksDone` = how many just got it. */
  @state() private clocksOpen = false;
  @state() private clocksDone = 0;
  @state() private phone = false;
  /** The height the list got in the last layout (what is left after the lines around it): the page is guessed from it. */
  private boxH = 340;
  private groups: PlaceGroup[] = [];
  private seq = 0;
  private mq?: MediaQueryList;
  private readonly onMq = () => {
    this.phone = !!this.mq?.matches;
    this.fit.reset();
  };
  private readonly onSize = () => {
    this.fit.reset();
    this.requestUpdate();
  };
  private readonly fit = new RowFit(this, {
    box: () => this.renderRoot.querySelector<HTMLElement>('[data-connect-list]'),
    rows: () => [...this.renderRoot.querySelectorAll<HTMLElement>('[data-connect-row]')],
    page: () => this.page,
    setPage: (p) => (this.page = p),
  });

  static styles = [
    elecCss,
    css`
      :host {
        display: contents;
      }
      /* the whole of the dialog's body: what is left of the screen after the dialog's head, foot and margins; the list takes the rest */
      .cw {
        display: flex;
        flex-direction: column;
        gap: var(--sw-s-3);
        block-size: min(calc(var(--sw-s-10) * 19), calc(100dvh - var(--sw-s-10) * 4.75));
        min-inline-size: 0;
        outline: 0;
      }
      .pick {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: var(--sw-s-1) var(--sw-s-4);
      }
      .clk {
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        color: var(--sw-text-2);
        text-wrap: balance;
      }
      .bar {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: var(--sw-s-2) var(--sw-s-3);
        min-block-size: var(--elec-key-md);
      }
      .bar sw-field {
        flex: 0 1 calc(var(--sw-s-10) * 6.5);
      }
      .rows {
        flex: 1 1 0;
        min-block-size: 0;
        overflow: hidden;
        display: flex;
        flex-direction: column;
      }
      .r {
        flex: none;
        display: grid;
        align-items: center;
        gap: var(--sw-s-1) var(--sw-s-3);
        padding: var(--sw-s-2) var(--sw-s-1);
        border-block-end: thin solid var(--sw-border);
        min-inline-size: 0;
      }
      .r:last-child {
        border-block-end: 0;
      }
      .s0 .r {
        grid-template-columns: auto minmax(0, 1.5fr) minmax(0, 1.1fr) calc(var(--sw-s-10) * 3.75) minmax(0, calc(var(--sw-s-10) * 6.75));
        min-block-size: calc(var(--sw-s-8) + var(--sw-s-6));
        cursor: pointer;
      }
      .s0 .r[data-closed] {
        cursor: default;
      }
      .s1 .r {
        grid-template-columns: minmax(0, 1.3fr) minmax(0, 1.2fr) auto;
        min-block-size: calc(var(--sw-s-10) + var(--sw-s-5));
        align-items: start;
        align-content: center;
      }
      /* beside the controls, not beside what is written under them; always the last column, also in a row with no ratio */
      .s1 sw-checkbox {
        grid-column: -2 / -1;
        min-block-size: max(var(--sw-ctl-h-lg), var(--elec-touch));
        align-content: center;
      }
      .s1[data-ratio] .r {
        grid-template-columns: minmax(0, 1.3fr) minmax(0, 1.2fr) calc(var(--sw-s-10) * 3) auto;
      }
      .s2 .r {
        grid-template-columns: minmax(0, 1.5fr) calc(var(--sw-s-10) * 3.75) calc(var(--sw-s-10) * 2.75) minmax(0, 1.2fr);
        min-block-size: calc(var(--sw-s-8) + var(--sw-s-6));
      }
      .sc .r {
        grid-template-columns: minmax(0, 1fr) auto;
        min-block-size: calc(var(--sw-s-8) + var(--sw-s-6));
      }
      .two {
        min-inline-size: 0;
      }
      .t1,
      .t2 {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        /* a Latin name in the Hebrew page is cut at its end, not at its start; whatever its language, it stands at the start of the page */
        unicode-bidi: plaintext;
        text-align: left;
      }
      .cw:dir(rtl) .t1,
      .cw:dir(rtl) .t2 {
        text-align: right;
      }
      .t1 {
        color: var(--sw-heading);
        font-weight: var(--sw-fw-semibold);
      }
      .t2 {
        color: var(--sw-text-3);
        font-size: var(--sw-fs-sm);
      }
      .val {
        text-align: end;
        white-space: nowrap;
      }
      .say {
        display: flex;
        justify-content: flex-end;
        min-inline-size: 0;
      }
      .say .chip {
        display: block;
        min-inline-size: 0;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .say .chip::before {
        display: none;
      }
      .hint {
        display: flex;
        align-items: center;
        gap: var(--sw-s-1);
        min-inline-size: 0;
      }
      .r input,
      .r select {
        min-block-size: max(var(--sw-ctl-h-lg), var(--elec-touch));
      }
      button.take {
        flex: 0 1 auto;
        min-inline-size: 0;
        display: inline-flex;
        align-items: center;
        gap: var(--sw-s-1);
        min-block-size: var(--sw-s-6);
        padding: 0;
        border: 0;
        background: transparent;
        color: var(--sw-accent-text);
        font: inherit;
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-semibold);
        cursor: pointer;
        touch-action: manipulation;
        transition: transform var(--sw-t-press) var(--sw-ease-out);
      }
      button.take:active {
        transform: scale(var(--sw-press-scale));
      }
      button.take:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        outline-offset: var(--sw-focus-offset);
      }
      button.take span {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .msg {
        color: var(--sw-danger-text);
        font-size: var(--sw-fs-sm);
      }
      .foot {
        display: flex;
        align-items: center;
        gap: var(--sw-s-3);
        min-block-size: var(--sw-ctl-h-md);
      }
      .grow {
        flex: 1;
        min-inline-size: 0;
      }
      .alert {
        align-items: center;
      }
      .done {
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: var(--sw-s-3);
        min-block-size: 0;
      }
      @media (max-width: 63.9375em) {
        .s0 .r {
          grid-template-columns: auto minmax(0, 1fr) auto minmax(0, calc(var(--sw-s-10) * 5.75));
        }
        .s0 .what {
          display: none;
        }
        .s2 .r {
          grid-template-columns: minmax(0, 1.4fr) calc(var(--sw-s-10) * 3.25) minmax(0, 1fr);
        }
        .s2 .pow {
          display: none;
        }
      }
      @media (max-width: 47.9375em) {
        .cw {
          gap: var(--sw-s-2);
          block-size: calc(100dvh - var(--sw-s-10) * 4.4);
        }
        .bar sw-field {
          flex: 1 1 100%;
        }
        .s0 .r,
        .s2 .r {
          grid-template-columns: auto minmax(0, 1fr) auto;
          min-block-size: calc(var(--sw-s-10) + var(--sw-s-5));
        }
        .s2 .r {
          grid-template-columns: minmax(0, 1fr) auto;
        }
        .s0 .say,
        .s2 .say {
          grid-column: 2 / -1;
          justify-content: flex-start;
        }
        .s2 .say {
          grid-column: 1 / -1;
        }
        .say:empty {
          display: none;
        }
        .s1 .r,
        .s1[data-ratio] .r {
          grid-template-columns: minmax(0, 1fr) auto;
        }
        .s1 .name {
          grid-column: 1 / -1;
        }
        .s1 .ratio {
          grid-column: 1 / 2;
        }
      }
      @media (pointer: coarse) {
        button.take {
          min-block-size: var(--elec-touch);
        }
      }
    `,
  ];

  connectedCallback() {
    super.connectedCallback();
    this.mq = globalThis.matchMedia?.('(max-width: 47.9375em)');
    this.mq?.addEventListener('change', this.onMq);
    this.onMq();
    window.addEventListener('resize', this.onSize);
    void this.load();
  }

  disconnectedCallback() {
    this.mq?.removeEventListener('change', this.onMq);
    window.removeEventListener('resize', this.onSize);
    super.disconnectedCallback();
  }

  protected updated(changed: Map<string, unknown>) {
    // the button that was pressed is gone with its step (or waits for the answer): the focus goes to the step, by its name
    if (changed.has('step') || changed.has('result') || changed.has('checks') || changed.has('approved') || changed.has('clocksOpen') || changed.has('clocksDone')) {
      if (this.phase === 'ready') void this.updateComplete.then(() => focusIfLost(this.renderRoot.querySelector<HTMLElement>('.cw')));
    }
    const h = this.renderRoot.querySelector<HTMLElement>('[data-connect-list]')?.clientHeight;
    if (!h || h === this.boxH) return;
    this.boxH = h;
    this.fit.reset();
    this.requestUpdate();
  }

  private fire(name: string) {
    this.dispatchEvent(new CustomEvent(name, { bubbles: true, composed: true }));
  }

  private async load() {
    this.phase = 'loading';
    try {
      const data = await foundMeters();
      this.data = data;
      this.groups = placeGroups(data);
      this.drafts = new Map(data.items.map((m) => [m.counter.ref, draftOf(m)]));
      this.resume(data.items);
      this.phase = 'ready';
    } catch (err) {
      this.error = describeError(err);
      this.phase = 'error';
    }
  }

  /** Back from adding floors: the same meters and names, with the places that can be suggested now. */
  private resume(items: readonly FoundMeter[]) {
    const old = kept;
    kept = null;
    const here = items.filter((m) => old?.picked.has(m.counter.ref) && kindOf(m) === 'new').map((m) => m.counter.ref);
    if (!old || !here.length) return;
    this.picked = new Set(here);
    this.drafts = new Map([...this.drafts].map(([ref, fresh]) => [ref, { ...fresh, ...old.drafts.get(ref), suggestPlace: fresh.suggestPlace }]));
    this.step = 1;
  }

  // ---------------------------------------------------------------- what the steps work on

  private get chosen(): FoundMeter[] {
    return (this.data?.items ?? []).filter((m) => this.picked.has(m.counter.ref));
  }

  private listed(): FoundMeter[] {
    return (this.data?.items ?? []).filter((m) => inFilter(m, this.filter) && matches(m, this.q));
  }

  private draft(ref: string): Draft {
    return this.drafts.get(ref) as Draft;
  }

  private setDraft(ref: string, patch: Partial<Draft>) {
    this.drafts = new Map(this.drafts).set(ref, { ...this.draft(ref), ...patch });
  }

  private errors(): Map<string, string> {
    const items = this.data?.items ?? [];
    const existing = { electricity: this.taken, water: items.filter((m) => m.medium === 'water' && m.already_name).map((m) => m.already_name as string) };
    return nameErrors(this.chosen.map((m) => ({ ref: m.counter.ref, medium: m.medium, name: this.draft(m.counter.ref).name })), existing);
  }

  private go(step: number) {
    this.step = step;
    this.page = 1;
    this.onlyPending = false;
    this.actionError = '';
    this.fit.reset();
    if (step === 2) void this.check();
  }

  private toggle(refs: readonly string[], on: boolean) {
    const next = new Set(this.picked);
    for (const r of refs) if (on) next.add(r);
    else next.delete(r);
    this.picked = next;
  }

  private approveAll() {
    const next = new Map(this.drafts);
    let n = 0;
    for (const m of this.chosen) {
      const d = this.draft(m.counter.ref);
      if (!isPending(d)) continue;
      next.set(m.counter.ref, approve(d));
      n += 1;
    }
    this.drafts = next;
    this.approved = n;
    this.onlyPending = false;
    this.page = 1;
    this.fit.reset(); // the rows are lower without the suggestion under them
  }

  private async check() {
    const my = ++this.seq;
    this.checks = null;
    this.actionError = '';
    try {
      const checks = await checkConnect(this.items(this.chosen));
      if (my === this.seq) this.checks = byTrouble(checks);
    } catch (err) {
      if (my === this.seq) this.actionError = describeError(err);
    }
  }

  private items(rows: readonly FoundMeter[]) {
    const data = this.data as FoundMeters;
    const by = new Map((this.checks ?? []).map((c) => [c.ref, c]));
    return rows.map((m) => itemOf(m, this.draft(m.counter.ref), data, this.noReadingToo, by.get(m.counter.ref)));
  }

  private async save() {
    const ok = new Set((this.checks ?? []).filter((c) => c.ok).map((c) => c.ref));
    if (!ok.size || this.busy) return;
    this.busy = true;
    this.actionError = '';
    try {
      const result = await saveConnect(this.items(this.chosen.filter((m) => ok.has(m.counter.ref))));
      this.result = result;
      // the list knows what is connected now: a person who tries again and goes back does not see it as new
      const now = new Map(result.items.filter((i) => i.status !== 'failed').map((i) => [i.ref, i.meter_id]));
      const data = this.data as FoundMeters;
      this.data = { ...data, items: data.items.map((m) => (now.has(m.counter.ref) ? { ...m, already_meter_id: now.get(m.counter.ref) as string, already_name: this.draft(m.counter.ref).name.trim() } : m)) };
      this.page = 1;
      this.fit.reset();
      if (result.created) this.fire('connected');
    } catch (err) {
      this.actionError = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private showClocks(on: boolean) {
    this.clocksOpen = on;
    this.clocksDone = 0;
    this.actionError = '';
    this.page = 1;
    this.fit.reset();
  }

  private async saveClocks() {
    const data = this.data as FoundMeters;
    if (this.busy || !data.clocks.length) return;
    this.busy = true;
    this.actionError = '';
    try {
      this.clocksDone = await addClocks(data.clocks.map((c) => c.meter_id));
      this.data = { ...data, clocks: [] };
      this.page = 1;
      this.fit.reset();
      this.fire('connected');
    } catch (err) {
      this.actionError = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  /** Another try for what did not go in: the meters that failed, and the ones the check held back. */
  private retry() {
    const res = this.result as ConnectResults;
    const saved = new Set(res.items.filter((i) => i.status !== 'failed').map((i) => i.ref));
    this.picked = new Set([...this.picked].filter((r) => !saved.has(r)));
    this.result = null;
    this.go(2);
  }

  // ---------------------------------------------------------------- the parts

  private value(v: number | null, unit: string): TemplateResult {
    return v == null ? html`<span class="mut">-</span>` : html`<span class="num b">${fmtKwh(v)}</span> <span class="mut">${unit === 'm3' ? tr('מ״ק') : tr('קוט״ש')}</span>`;
  }

  /** The rows of the page on screen and the pager under them. */
  private list<T>(cls: string, rows: readonly T[], row: (r: T) => TemplateResult, empty: string, note: TemplateResult | typeof nothing | ((shown: readonly T[], per: number) => TemplateResult) = nothing, ratio = false): TemplateResult {
    const per = this.fit.take(Math.max(1, Math.floor(this.boxH / ROW_MIN[this.step][this.phone ? 1 : 0])));
    const pages = pagesOf(rows.length, per);
    const shown = pageRows(rows, this.page, per);
    return html`<div class="rows ${cls}" data-connect-list ?data-ratio=${ratio}>${rows.length ? shown.map(row) : html`<div class="mut" style="margin:auto" data-connect-none>${empty}</div>`}</div>
      <div class="foot"><div class="grow mut">${typeof note === 'function' ? note(shown, per) : note}</div><sw-pager .page=${Math.min(this.page, pages)} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => (this.page = e.detail.page)}></sw-pager></div>`;
  }

  private filterChip(f: FoundFilter, label: string): TemplateResult | typeof nothing {
    const n = (this.data?.items ?? []).filter((m) => inFilter(m, f)).length;
    if (!n && f !== 'new') return nothing;
    return html`<sw-chip data-connect-filter=${f} ?selected=${this.filter === f} .count=${n} @click=${() => { this.filter = f; this.page = 1; }}>${label}</sw-chip>`;
  }

  private renderChoose(): TemplateResult {
    const rows = this.listed();
    const open = rows.filter((m) => kindOf(m) === 'new').map((m) => m.counter.ref);
    const on = open.filter((r) => this.picked.has(r)).length;
    return html`<div class="bar">
        <sw-field type="search" data-connect-search placeholder=${tr('חיפוש לפי שם, דגם או אזור')} .value=${this.q} @input=${(e: Event) => { this.q = (e.target as HTMLInputElement).value; this.page = 1; }}></sw-field>
        ${this.filterChip('new', tr('אפשר לחבר'))}${this.filterChip('doubt', tr('כדאי לבדוק'))}${this.filterChip('connected', tr('כבר מחוברים'))}${this.filterChip('blocked', tr('לא זמינים'))}
      </div>
      ${open.length || this.data?.clocks.length ? html`<div class="pick">${open.length ? html`<sw-checkbox data-connect-all label=${this.q || this.filter !== 'new' ? tr('לבחור את כל {n} המונים ברשימה', { n: open.length }) : tr('לבחור את כל {n} המונים', { n: open.length })}
        ?checked=${on === open.length} ?indeterminate=${on > 0 && on < open.length} @change=${(e: Event) => this.toggle(open, checkedOf(e))}></sw-checkbox>` : nothing}
        ${this.data?.clocks.length ? html`<div class="clk" data-connect-clocks><span>${tr('מונים קיימים שאפשר להשלים להם שעון קריאה: {n}', { n: this.data.clocks.length })}</span>
          <sw-button size="sm" data-connect-clocks-open @click=${() => this.showClocks(true)}>${tr('פרטים')}</sw-button></div>` : nothing}</div>` : nothing}
      ${this.list('s0', rows, (m) => this.chooseRow(m), this.q ? tr('לא נמצא מונה מתאים לחיפוש') : tr('אין כאן מונים'),
        html`<span data-connect-count>${this.picked.size === 1 ? tr('נבחר מונה אחד') : this.picked.size ? tr('נבחרו {n} מונים', { n: this.picked.size }) : ''}</span>`)}`;
  }

  private renderClocks(): TemplateResult {
    if (this.clocksDone) {
      return html`<div class="done" data-connect-clocks-done=${this.clocksDone}><div class="alert ok" role="status"><div class="grow">${this.clocksDone === 1 ? tr('שעון הקריאה הושלם למונה אחד.') : tr('שעון הקריאה הושלם ל-{n} מונים.', { n: this.clocksDone })}</div></div></div>`;
    }
    return html`<div class="alert info"><div class="grow">${tr('שעון הקריאה אומר מתי המונה נקרא באמת. אחרי ההשלמה, מונה שלא נקרא זמן רב יופיע כלא מדווח, גם אם הערך האחרון שלו עדיין מוצג. קריאות, צריכה וחשבונות לא משתנים.')}</div></div>
      ${this.list('sc', this.data?.clocks ?? [], (c) => this.clockRow(c), tr('אין כאן מונים'), this.actionError ? html`<span class="msg" role="alert" data-connect-error>${this.actionError}</span>` : nothing)}`;
  }

  private clockRow(c: ClockMeter): TemplateResult {
    const text = c.state_after === c.state ? tr('בלי שינוי במצב') : tr('יופיע כלא מדווח');
    return html`<div class="r" data-connect-row=${c.meter_id}>
      <div class="two"><div class="t1" title=${c.name}>${c.name}</div><div class="t2">${tr('נקרא לאחרונה: {when}', { when: fmtDateTime(c.read_at) })}</div></div>
      <div class="say"><span class="chip ${c.state_after === c.state ? 'c-mut' : 'c-warn'}">${text}</span></div>
    </div>`;
  }

  private chooseRow(m: FoundMeter): TemplateResult {
    const ref = m.counter.ref;
    const closed = closedText(m);
    const doubt = closed ? '' : doubtText(m);
    const what = measuresText(m);
    const name = m.already_name ?? m.name;
    const sub = [m.model, m.area_name].filter(Boolean).join(' · ');
    return html`<label class="r" data-connect-row=${ref} ?data-closed=${!!closed} title=${name}>
      <sw-checkbox in-label label=${name} labelHidden ?checked=${this.picked.has(ref)} ?disabled=${!!closed} @change=${(e: Event) => this.toggle([ref], checkedOf(e))}></sw-checkbox>
      <div class="two"><div class="t1">${name}</div>${sub ? html`<div class="t2">${sub}</div>` : nothing}</div>
      <div class="t2 what" title=${what.full || nothing}>${what.short}</div>
      <div class="val">${this.value(m.counter.value, m.counter.unit)}</div>
      <div class="say">${closed ? html`<span class="chip c-mut" title=${closed}>${closed}</span>` : doubt ? html`<span class="chip c-warn" data-doubt title=${doubt}>${doubt}</span>` : nothing}</div>
    </label>`;
  }

  private renderPlace(): TemplateResult {
    const all = this.chosen;
    const pending = all.filter((m) => isPending(this.draft(m.counter.ref)));
    const errors = this.errors();
    const bad = all.filter((m) => errors.get(m.counter.ref) || this.ratioBad(m));
    const rows = this.onlyPending && pending.length ? pending : all;
    // for a reader only: the rows of a page are counted from the room this line leaves, so what it draws must not depend on the page
    const elsewhere = (shown: readonly FoundMeter[], per: number) => {
      const at = shown.some((m) => bad.includes(m)) ? -1 : rows.findIndex((m) => bad.includes(m));
      return at < 0 ? nothing : html`<span style=${VISUALLY_HIDDEN_STYLE} data-connect-bad-page> · ${tr('עמוד {page} ברשימה', { page: Math.floor(at / per) + 1 })}</span>`;
    };
    const mains = pending.filter((m) => this.draft(m.counter.ref).suggestMain).length;
    const placed = pending.length - mains;
    const parts = [placed ? (placed === 1 ? tr('מיקום למונה אחד') : tr('מיקום ל-{n} מונים', { n: placed })) : '', mains ? (mains === 1 ? tr('מונה ראשי אחד') : tr('{n} מונים ראשיים', { n: mains })) : ''].filter(Boolean);
    return html`${pending.length
        ? html`<div class="alert info" role="status" data-connect-suggest><div class="grow">${tr('הצעה: {what}.', { what: parts.join(', ') })}</div>
            ${pending.length < all.length ? html`<sw-chip data-connect-pending ?selected=${this.onlyPending} @click=${() => { this.onlyPending = !this.onlyPending; this.page = 1; }}>${tr('רק ההצעות')}</sw-chip>` : nothing}
            <sw-button size="sm" variant="primary" data-connect-approve @click=${() => this.approveAll()}>${pending.length === 1 ? tr('אישור ההצעה') : tr('אישור {n} ההצעות', { n: pending.length })}</sw-button></div>`
        : this.approved
          ? html`<div class="alert ok" role="status" data-connect-approved><div class="grow">${tr('ההצעות אושרו. אפשר לשנות כל מונה ברשימה.')}</div></div>`
          : nothing}
      <elec-place-gap .places=${this.data} back=${tr('חזרה לחיבור המונים')} @leave=${() => (kept = { picked: this.picked, drafts: this.drafts })}></elec-place-gap>
      ${this.list('s1', rows, (m) => this.placeRow(m, errors.get(m.counter.ref) ?? ''), '', bad.length
        // beside its row the fault is said by the row; one that is on another page is said here with its page, since "next" is locked for it
        ? (shown, per) => html`<span class="msg" role=${shown.some((m) => bad.includes(m)) ? nothing : 'alert'} data-connect-bad>${bad.length === 1 ? tr('מונה אחד צריך תיקון: {name}', { name: this.draft(bad[0].counter.ref).name || bad[0].name }) : tr('{n} מונים צריכים תיקון', { n: bad.length })}${elsewhere(shown, per)}</span>`
        : html`${this.phone ? '' : tr('מונה ראשי מודד גם את המונים שאחריו, ולכן לא נספר בסך הכול. מונה בלי יחידה הוא משותף.')}`, all.some((m) => !m.ratio_included && m.medium === 'electricity'))}`;
  }

  /** The button goes with the suggestion it took: the focus stays on the row, at the place that was just filled. */
  private take(ref: string, e: Event) {
    const row = (e.currentTarget as HTMLElement).closest('.r');
    this.setDraft(ref, approve(this.draft(ref)));
    void this.updateComplete.then(() => focusIfLost(row?.querySelector<HTMLElement>('select')));
  }

  private ratioBad(m: FoundMeter): boolean {
    return !m.ratio_included && m.medium === 'electricity' && ratioOf(this.draft(m.counter.ref).ratio) == null;
  }

  private placeRow(m: FoundMeter, error: string): TemplateResult {
    const ref = m.counter.ref;
    const d = this.draft(ref);
    const suggested = d.suggestPlace ? placeKeyText(d.suggestPlace, this.data as FoundMeters) : '';
    const label = [d.suggestMain ? tr('מונה ראשי') : '', suggested].filter(Boolean).join(' · ');
    const ratio = !m.ratio_included && m.medium === 'electricity';
    return html`<div class="r" role="group" aria-label=${m.name} data-connect-row=${ref}>
      <div class="two name"><input data-connect-name dir="auto" aria-label=${tr('שם המונה')} aria-describedby=${error ? `why-${ref}` : nothing} title=${d.name} maxlength="120" autocomplete="off" class=${error ? 'err' : ''} aria-invalid=${error ? 'true' : 'false'} .value=${d.name}
        @input=${(e: Event) => this.setDraft(ref, { name: (e.target as HTMLInputElement).value })} />${error ? html`<div class="msg t2" style="color:var(--sw-danger-text)" title=${error} role="alert" id=${`why-${ref}`} data-connect-name-error>${error}</div>` : nothing}</div>
      <div class="two"><sw-field><select data-connect-place ?disabled=${!this.groups.length} aria-label=${tr('מיקום של {name}', { name: d.name })} @change=${(e: Event) => this.setDraft(ref, { place: (e.target as HTMLSelectElement).value, suggestPlace: '' })}>
        <option value="" ?selected=${!d.place}>${tr('בלי מיקום')}</option>
        ${this.groups.map((g) => html`<optgroup label=${g.label}>${g.options.map((o) => html`<option value=${o.key} ?selected=${o.key === d.place}>${o.label}</option>`)}</optgroup>`)}</select></sw-field>
        ${label ? html`<div class="hint"><button type="button" class="take" data-connect-take title=${tr('הצעה: {what}', { what: label })} @click=${(e: Event) => this.take(ref, e)}><sw-icon name="check" size="14"></sw-icon><span>${tr('הצעה: {what}', { what: label })}</span></button></div>` : nothing}</div>
      ${ratio
        ? html`<label class="ratio two"><input data-connect-ratio inputmode="decimal" dir="ltr" placeholder="200/5" class=${this.ratioBad(m) ? 'err' : ''} aria-invalid=${this.ratioBad(m) ? 'true' : 'false'} .value=${d.ratio} @input=${(e: Event) => this.setDraft(ref, { ratio: (e.target as HTMLInputElement).value })} /><span class="t2">${tr('יחס שנאי')}</span></label>`
        : nothing}
      <sw-checkbox data-connect-main label=${tr('מונה ראשי')} ?checked=${d.main} @change=${(e: Event) => this.setDraft(ref, { main: checkedOf(e), suggestMain: false })}></sw-checkbox>
    </div>`;
  }

  private renderCheck(): TemplateResult {
    if (this.result) return this.renderResult(this.result);
    const checks = this.checks;
    if (!checks) {
      return this.actionError
        ? html`<sw-state-panel state="error" heading=${tr('הבדיקה נכשלה')} hint=${this.actionError} actionLabel=${tr('נסה שוב')} @action=${() => void this.check()}></sw-state-panel>`
        : html`<div class="rows" aria-busy="true" data-connect-checking>${Array.from({ length: 6 }, () => html`<div class="r" style="grid-template-columns:1fr 8em"><div class="skl" style="inline-size:46%"></div><div class="skl"></div></div>`)}</div>`;
    }
    const ok = checks.filter((c) => c.ok).length;
    const held = checks.length - ok;
    const silent = checks.filter((c) => [...c.problems, ...c.warnings].includes('no_reading')).length;
    const loose = this.chosen.filter((m) => isPending(this.draft(m.counter.ref))).length;
    return html`<div class="alert ${held ? 'warn' : 'ok'}" role="status" data-connect-summary=${`${ok}/${checks.length}`}><div class="grow">
          ${held ? (ok ? tr('{ok} מונים מוכנים לחיבור, {held} לא יחוברו עכשיו.', { ok, held }) : tr('אף מונה לא מוכן לחיבור.')) : ok === 1 ? tr('המונה מוכן לחיבור.') : tr('כל {n} המונים מוכנים לחיבור.', { n: ok })}
          ${loose ? html` <span data-connect-loose>${loose === 1 ? tr('הצעת מיקום אחת לא אושרה ולא תישמר.') : tr('{n} הצעות מיקום לא אושרו ולא יישמרו.', { n: loose })}</span>` : nothing}</div>
        <sw-button size="sm" icon="refresh" data-connect-recheck @click=${() => void this.check()}>${tr('בדיקה חוזרת')}</sw-button></div>
      ${silent ? html`<sw-checkbox data-connect-silent label=${silent === 1 ? tr('לחבר גם מונה אחד שאין לו קריאה עכשיו') : tr('לחבר גם {n} מונים שאין להם קריאה עכשיו', { n: silent })} ?checked=${this.noReadingToo}
        @change=${(e: Event) => { this.noReadingToo = checkedOf(e); void this.check(); }}></sw-checkbox>` : nothing}
      ${this.list('s2', checks, (c) => this.checkRow(c), '', this.actionError ? html`<span class="msg" role="alert" data-connect-error>${this.actionError}</span>` : html`${tr('הקריאה שמוצגת כאן היא נקודת ההתחלה של המונה.')}`)}`;
  }

  private checkRow(c: ConnectCheck): TemplateResult {
    const d = this.draft(c.ref);
    const place = d.place ? placeKeyText(d.place, this.data as FoundMeters) : '';
    const sub = [d.main ? tr('מונה ראשי') : '', place || (d.main ? '' : tr('בלי מיקום'))].filter(Boolean).join(' · ');
    const text = checkText(c);
    return html`<div class="r" data-connect-row=${c.ref} data-ok=${c.ok ? 'true' : 'false'}>
      <div class="two"><div class="t1" title=${d.name}>${d.name}</div><div class="t2">${sub}</div></div>
      <div class="val">${this.value(c.value, c.unit)}</div>
      <div class="val pow">${c.power_kw == null ? nothing : html`<span class="num">${fmtKwh(c.power_kw)}</span> <span class="mut">${tr('קילוואט')}</span>`}</div>
      <div class="say">${c.ok && !text ? html`<span class="chip c-ok">${tr('מוכן')}</span>` : html`<span class="chip ${c.ok ? 'c-warn' : 'c-err'}" title=${text} data-connect-why>${text}</span>`}</div>
    </div>`;
  }

  private renderResult(r: ConnectResults): TemplateResult {
    const failed = failedRefs(r);
    const rows = r.items.filter((i) => failed.has(i.ref));
    const held = (this.checks ?? []).filter((c) => !c.ok).length;
    return html`<div class="done" data-connect-result=${`${r.created}/${r.existing}/${r.failed}`}>
      <div class="alert ${r.failed ? 'warn' : 'ok'}" role="status"><div class="grow">
        <b>${r.created === 1 ? tr('מונה אחד חובר.') : tr('{n} מונים חוברו.', { n: r.created })}</b>
        ${r.existing ? html` ${r.existing === 1 ? tr('מונה אחד כבר היה מחובר.') : tr('{n} כבר היו מחוברים.', { n: r.existing })}` : nothing}
        ${r.failed ? html` ${r.failed === 1 ? tr('מונה אחד לא נשמר.') : tr('{n} לא נשמרו.', { n: r.failed })}` : nothing}
        ${held ? html` ${held === 1 ? tr('מונה אחד לא היה מוכן ונשאר בחוץ.') : tr('{n} לא היו מוכנים ונשארו בחוץ.', { n: held })}` : nothing}</div></div>
      ${rows.length
        ? this.list('s2', rows, (i) => html`<div class="r" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr)" data-connect-row=${i.ref}><div class="t1">${this.draft(i.ref).name}</div><div class="say"><span class="chip c-err">${problemText(i.problem)}</span></div></div>`, '')
        : html`<div class="mut">${tr('הקריאות נאספות מעכשיו. הצריכה הראשונה תופיע אחרי הקריאה הבאה של כל מונה.')}</div>`}
    </div>`;
  }

  // ---------------------------------------------------------------- the frame

  private renderBody(): TemplateResult {
    if (this.phase === 'loading') return html`<div class="rows" aria-busy="true" data-connect-loading>${Array.from({ length: 7 }, () => html`<div class="r" style="grid-template-columns:1fr 8em"><div class="skl" style="inline-size:42%"></div><div class="skl"></div></div>`)}</div>`;
    if (this.phase === 'error') return html`<sw-state-panel state="error" heading=${tr('לא ניתן לחפש מונים')} hint=${this.error} actionLabel=${tr('נסה שוב')} @action=${() => void this.load()}></sw-state-panel>`;
    if (!this.data?.items.length) {
      return html`<sw-state-panel icon="bolt" state="empty" heading=${tr('לא נמצאו מונים')} hint=${tr('מונה מופיע כאן אחרי שהמכשיר שלו מחובר ומדווח צריכה. אפשר גם לבחור חיישן ידנית.')} data-connect-empty></sw-state-panel>`;
    }
    if (this.clocksOpen) return this.renderClocks();
    return this.step === 0 ? this.renderChoose() : this.step === 1 ? this.renderPlace() : this.renderCheck();
  }

  private renderFooter(): TemplateResult {
    const ready = this.phase === 'ready' && !!this.data?.items.length;
    const manual = html`<sw-button slot="footer" variant="ghost" data-connect-manual @click=${() => this.fire('manual')}>${tr('בחירה ידנית')}</sw-button>`;
    const cancel = html`<sw-button slot="footer" data-connect-cancel @click=${() => this.fire('close')}>${tr('ביטול')}</sw-button>`;
    const back = html`<sw-button slot="footer" data-connect-back ?disabled=${this.busy} @click=${() => this.go(this.step - 1)}>${tr('חזרה')}</sw-button>`;
    if (!ready) return html`${manual}${cancel}`;
    if (this.result) {
      const left = this.result.failed + (this.checks ?? []).filter((c) => !c.ok).length;
      return html`${left ? html`<sw-button slot="footer" data-connect-retry @click=${() => this.retry()}>${left === 1 ? tr('ניסיון נוסף למונה שנשאר') : tr('ניסיון נוסף ל-{n} שנשארו', { n: left })}</sw-button>` : nothing}
        <sw-button slot="footer" variant="primary" data-connect-done @click=${() => this.fire('close')}>${tr('סיום')}</sw-button>`;
    }
    if (this.clocksOpen) {
      const n = this.data?.clocks.length ?? 0;
      return html`${n ? html`<sw-button slot="footer" variant="primary" data-connect-clocks-save ?disabled=${this.busy} @click=${() => void this.saveClocks()}>${this.busy ? tr('שומר…') : n === 1 ? tr('השלמה למונה אחד') : tr('השלמה ל-{n} מונים', { n })}</sw-button>` : nothing}
        <sw-button slot="footer" data-connect-back ?disabled=${this.busy} @click=${() => this.showClocks(false)}>${tr('חזרה')}</sw-button>`;
    }
    if (this.step === 0) return html`<sw-button slot="footer" variant="primary" data-connect-next ?disabled=${!this.picked.size} @click=${() => this.go(1)}>${tr('המשך')}</sw-button>${manual}${cancel}`;
    if (this.step === 1) {
      const errors = this.errors();
      const bad = this.chosen.some((m) => errors.get(m.counter.ref) || this.ratioBad(m));
      return html`<sw-button slot="footer" variant="primary" data-connect-next ?disabled=${bad} @click=${() => this.go(2)}>${tr('המשך לבדיקה')}</sw-button>${back}`;
    }
    const ok = (this.checks ?? []).filter((c) => c.ok).length;
    return html`<sw-button slot="footer" variant="primary" data-connect-save ?disabled=${!ok || this.busy} @click=${() => void this.save()}>${this.busy ? tr('מחבר…') : ok === 1 ? tr('חיבור המונה') : tr('חיבור {n} מונים', { n: ok })}</sw-button>${back}`;
  }

  render() {
    const steps = this.phase === 'ready' && !!this.data?.items.length && !this.result && !this.clocksOpen;
    return html`<sw-dialog open xl heading=${this.clocksOpen ? tr('השלמת שעון קריאה') : tr('חיבור מונים')} subheading=${steps && this.phone ? tr('שלב {n} מתוך 3: {name}', { n: this.step + 1, name: STEPS[this.step] }) : ''} ?locked=${this.busy} data-connect-dialog @close=${(e: Event) => { e.stopPropagation(); this.fire('close'); }}>
      <div class="cw" role="group" aria-label=${steps ? tr('שלב {n} מתוך 3: {name}', { n: this.step + 1, name: STEPS[this.step] }) : this.clocksOpen ? tr('השלמת שעון קריאה') : tr('חיבור מונים')} data-connect-step=${this.clocksOpen ? 'clocks' : this.result ? 'done' : this.step + 1}>
        ${steps && !this.phone ? html`<sw-steps .steps=${STEPS} .current=${this.step}></sw-steps>` : nothing}
        ${this.renderBody()}
      </div>
      ${this.renderFooter()}
    </sw-dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'elec-connect-wizard': ElecConnectWizard;
  }
}
