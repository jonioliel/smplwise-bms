import { LitElement, html, css, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-button';
import '../components/sw-checkbox';
import '../components/sw-icon';
import '../components/sw-sheet';
import '../components/sw-state-panel';
import '../components/sw-field';
import { describeError } from '../api/client';
import { isApi, session } from '../api/session';
import { timeText } from '../api/day-format';
import {
  assignIncident, incidentAssignees, listProcedures, setIncidentProcedure, tickStep,
  type AssigneeOption, type ChecklistStep, type IncidentDetail, type IncidentHandling, type ProcedureTemplate,
} from '../api/incidents';
import { CLS_KEY, it, itn } from '../i18n/incidents';
import { PROC_PAGE, procedurePage, telHref } from './procedure-logic';

/** What the panel tells the page: a fresh answer to merge into the incident (and a toast), or a message alone. */
export interface HandledDetail { handling?: IncidentHandling; message?: string }

const SHOW_ASSIGNEES = 8;
const REASON_MAX = 300;

/**
 * ALARM-PROCEDURE-2660 (idea 4, stage 1): the body of the incident page's handling column while the operator's procedure is on - who
 * handles the incident (take it / hand it over), the procedure's note for the operator, the procedure's checklist (each tick records who
 * and when; a "call" step shows who to call and the number to dial on this phone or desk - a person dials, nothing is operated) and, once
 * closed, the class of the closing.
 *
 * Never clipped and never scrolled (owner rule 2026-10-24; review H1): compact rows (the step's text in at most 2 lines, its full text
 * in the step's sheet on a tap), and when the rows do not all fit the list is PAGED - as many rows as the panel really holds (measured)
 * with "צעדים 1-5 מתוך 8" and previous / next; the required steps left on other pages are named. A merged trigger of a more severe type
 * can make the list longer than 8 (review M5): the pages carry it. Acting needs `can_ack` (events.ack at the incident's floor, checked
 * again by the server); everyone else reads. The sheets (a step, hand over, change the procedure) are pop-ups of their own. Events:
 * `incident-handled` ({ handling?, message? }) - the page merges the answer and refreshes.
 */
@customElement('incident-procedure')
export class IncidentProcedurePanel extends LitElement {
  @property({ attribute: false }) detail: IncidentDetail | null = null;

  @state() private pending = new Set<string>();
  @state() private sheet: 'assign' | 'procedure' | 'step' | null = null;
  @state() private people: AssigneeOption[] | null = null;
  @state() private peopleError = '';
  @state() private filter = '';
  @state() private templates: ProcedureTemplate[] | null = null;
  @state() private templatesError = '';
  @state() private pick = '';
  @state() private procQuery = '';
  @state() private procPageAt = 0;
  @state() private reason = '';
  @state() private busy = false;
  @state() private stepId = '';
  /** The paged checklist: the first step shown, how many from there fit (measured), the starts of the pages before (for "back"). */
  @state() private start = 0;
  @state() private fit = 8;
  /** 0 = measured; 1 = measuring every row left without the pager; 2 = measuring with the pager's row taken. */
  @state() private phase: 0 | 1 | 2 = 1;
  @state() private noteOpen = false;
  @state() private noteClamped = false;
  private back: number[] = [];
  private procId = '';
  private ro: ResizeObserver | null = null;
  private size = '';

  static styles = css`
    :host { display: flex; flex-direction: column; flex: 1; min-block-size: 0; color: var(--sw-text); font-family: var(--sw-font); }
    .num { direction: ltr; unicode-bidi: isolate; font-variant-numeric: tabular-nums; }
    .who { flex: none; display: flex; align-items: center; gap: var(--sw-s-2); padding: 0 var(--sw-s-4) var(--sw-s-2); min-inline-size: 0; }
    .who .lbl { font-size: var(--sw-fs-xs); color: var(--sw-text-3); flex: none; }
    .who .nm { font-size: var(--sw-fs-md); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .who .nm[data-none] { color: var(--sw-warning-text); }
    .who .gone { flex: none; padding: 0 var(--sw-s-1h); border-radius: var(--sw-r-pill); background: var(--sw-warning-soft); color: var(--sw-warning-text);
      font-size: var(--sw-fs-2xs); font-weight: var(--sw-fw-semibold); white-space: nowrap; }
    .who .sp { flex: 1; }
    .cls { flex: none; display: flex; align-items: center; gap: var(--sw-s-2); flex-wrap: wrap; padding: 0 var(--sw-s-4) var(--sw-s-2); font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .cls b { color: var(--sw-heading); }
    /* review M6: the procedure's note for the operator, above the steps - 2 lines, the rest on "עוד" */
    .pnote { flex: none; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: start; column-gap: var(--sw-s-2); margin: 0 var(--sw-s-3) var(--sw-s-2);
      padding: var(--sw-s-1h) var(--sw-s-2); border-radius: var(--sw-r-sm); background: var(--sw-accent-soft); color: var(--sw-text); font-size: var(--sw-fs-sm); line-height: 1.35; }
    .pnote sw-icon { color: var(--sw-accent-text); margin-block-start: 2px; }
    .pnote p { margin: 0; overflow-wrap: anywhere; }
    .pnote:not([data-open]) p { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .pnote .more { border: 0; background: none; padding: 0 var(--sw-s-1); min-block-size: 24px; color: var(--sw-accent-text); font: inherit; font-weight: var(--sw-fw-semibold); cursor: pointer; }
    /* the list takes the space left in the panel (it shrinks below its rows, never pushes the panel) and is measured into pages */
    .list { list-style: none; margin: 0; padding: 0 var(--sw-s-3) var(--sw-s-2); display: flex; flex-direction: column; gap: var(--sw-s-1); flex: 1 1 auto; min-block-size: 0; overflow: hidden; }
    .it { flex: none; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; column-gap: var(--sw-s-2); min-block-size: var(--sw-check-touch);
      padding: var(--sw-s-1) var(--sw-s-2); border-radius: var(--sw-r-sm); background: var(--sw-surface-2); transition: background-color var(--sw-t-fast, 150ms) var(--sw-ease-out); }
    .it[data-done] { background: var(--sw-success-soft); }
    .it[data-done] .t1 { color: var(--sw-text-2); }
    .txt { display: grid; gap: 1px; min-inline-size: 0; padding: var(--sw-s-1) 0; border: 0; background: none; color: inherit; font: inherit; text-align: start; cursor: pointer; border-radius: var(--sw-r-xs, 4px); }
    .t1 { font-size: var(--sw-fs-md); font-weight: var(--sw-fw-medium); color: var(--sw-heading); line-height: 1.3; overflow-wrap: anywhere;
      display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .req { display: inline-block; margin-inline-end: var(--sw-s-1h); padding: 0 var(--sw-s-1h); border-radius: var(--sw-r-pill); background: var(--sw-danger-soft);
      color: var(--sw-danger-text); font-size: var(--sw-fs-2xs); font-weight: var(--sw-fw-semibold); vertical-align: 1px; white-space: nowrap; }
    .t2 { display: block; font-size: var(--sw-fs-xs); color: var(--sw-text-3); line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .it[data-done] .t2 { color: var(--sw-success-text); }
    a.call { display: inline-flex; align-items: center; gap: var(--sw-s-1); min-block-size: var(--sw-ctl-h-lg); padding: 0 var(--sw-s-3); border-radius: var(--sw-r-pill);
      background: var(--sw-accent-soft); color: var(--sw-accent-text); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); text-decoration: none; white-space: nowrap; max-inline-size: 15em; }
    a.call .cn { min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; font-weight: var(--sw-fw-medium); }
    a.call .num { flex: none; }
    a.call:focus-visible, .opt:focus-visible, .txt:focus-visible, .pnote .more:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    @media (hover: hover) and (pointer: fine) { a.call:hover { text-decoration: underline; } .opt:hover { background: var(--sw-hover-wash); } .txt:hover .t1 { text-decoration: underline; } }
    .pager { flex: none; display: flex; align-items: center; gap: var(--sw-s-2); padding: 0 var(--sw-s-3) var(--sw-s-2); min-inline-size: 0; }
    .pager .pg { font-size: var(--sw-fs-sm); color: var(--sw-text-2); white-space: nowrap; }
    .pager .else { min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 0 var(--sw-s-1h); border-radius: var(--sw-r-pill);
      background: var(--sw-warning-soft); color: var(--sw-warning-text); font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-semibold); }
    .pager .sp { flex: 1; }
    sw-state-panel { flex: 1; min-block-size: 0; }
    .form { display: grid; gap: var(--sw-s-3); }
    .form p { margin: 0; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .opts { display: grid; gap: var(--sw-s-1); }
    .grp { margin: var(--sw-s-1) 0 0; font-size: var(--sw-fs-xs); color: var(--sw-text-3); font-weight: var(--sw-fw-semibold); }
    .opt { display: flex; align-items: center; gap: var(--sw-s-2); min-block-size: var(--sw-check-touch); padding: var(--sw-s-1) var(--sw-s-3); border: 0; border-radius: var(--sw-r-sm);
      background: var(--sw-surface-2); color: var(--sw-text); font: inherit; font-size: var(--sw-fs-md); text-align: start; cursor: pointer; }
    .opt[aria-pressed='true'] { background: var(--sw-accent-soft); color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); }
    .opt .grow { flex: 1; min-inline-size: 0; overflow-wrap: anywhere; }
    .opt .tag { font-size: var(--sw-fs-xs); color: var(--sw-text-3); white-space: nowrap; }
    .opt[aria-pressed='true'] .tag { color: inherit; }
    .spager { display: flex; align-items: center; gap: var(--sw-s-2); justify-content: center; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .why { display: grid; gap: var(--sw-s-2); padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-sm); background: var(--sw-warning-soft); color: var(--sw-warning-text); }
    .why b { display: inline-flex; align-items: center; gap: var(--sw-s-1h); font-size: var(--sw-fs-sm); }
    .why label { display: grid; gap: var(--sw-s-1); font-size: var(--sw-fs-sm); }
    .why textarea { font: inherit; font-size: var(--sw-fs-md); background: var(--sw-surface); color: var(--sw-text); border: 1px solid var(--sw-border-strong); border-radius: var(--sw-r-sm);
      padding: var(--sw-s-1h) var(--sw-s-2); min-block-size: 64px; resize: none; }
    .acts { display: flex; gap: var(--sw-s-2); justify-content: flex-end; }
    .mut { color: var(--sw-text-3); font-size: var(--sw-fs-sm); margin: 0; }
    .full { margin: 0; font-size: var(--sw-fs-lg); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); line-height: 1.4; overflow-wrap: anywhere; }
    .facts { display: grid; gap: var(--sw-s-1); font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .facts .req { justify-self: start; }
    input { font: inherit; font-size: var(--sw-fs-md); }
    @media (max-width: 767px) {
      .who { padding-inline: var(--sw-s-3); }
      .list { padding-inline: var(--sw-s-2); }
      .cls { padding-inline: var(--sw-s-3); }
      .pager { padding-inline: var(--sw-s-2); }
      a.call { max-inline-size: 11em; padding-inline: var(--sw-s-2); }
    }
    @media (pointer: coarse) { a.call { min-block-size: var(--sw-check-touch); } }
    @media (prefers-reduced-motion: reduce) { .it { transition: none; } }
  `;

  connectedCallback(): void {
    super.connectedCallback();
    if (typeof ResizeObserver === 'undefined') return;
    this.ro = new ResizeObserver(() => {
      const r = this.getBoundingClientRect();
      const size = `${Math.round(r.width)}x${Math.round(r.height)}`;
      if (size === this.size) return;
      this.size = size;
      this.phase = 1;
    });
    this.ro.observe(this);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.ro?.disconnect();
    this.ro = null;
  }

  protected willUpdate(changed: PropertyValues<this>): void {
    if (!changed.has('detail')) return;
    const p = this.detail?.procedure ?? null;
    const n = p?.steps.length ?? 0;
    if ((p?.id ?? '') !== this.procId || this.start >= n) {
      this.procId = p?.id ?? '';
      this.start = 0;
      this.back = [];
      this.noteOpen = false;
    }
    this.phase = 1; // a tick adds a "who · when" line: the rows are measured again
  }

  protected updated(): void {
    const note = this.renderRoot.querySelector<HTMLElement>('.pnote p');
    if (note && !this.noteOpen) {
      const clamped = note.scrollHeight > note.clientHeight + 1;
      if (clamped !== this.noteClamped) this.noteClamped = clamped;
    }
    if (!this.phase) return;
    const steps = this.detail?.procedure?.steps ?? [];
    const list = this.renderRoot.querySelector<HTMLElement>('.list');
    if (!list || !steps.length) {
      this.phase = 0;
      return;
    }
    const rest = steps.length - this.start;
    const fits = IncidentProcedurePanel.fitting(list);
    if (this.phase === 1) {
      if (this.start === 0 && fits >= rest) {
        this.fit = rest;
        this.phase = 0;
      } else {
        this.phase = 2; // the pager takes a row: measured again with it
      }
      return;
    }
    this.fit = Math.max(1, Math.min(fits, rest)); // at least one row a page: every step is reachable
    this.phase = 0;
  }

  /** How many rows, from the first, end inside the list's box. */
  private static fitting(list: HTMLElement): number {
    const box = list.getBoundingClientRect();
    if (!box.height) return Number.MAX_SAFE_INTEGER; // not laid out (a hidden part): measured again when it shows
    const bottom = box.bottom - (parseFloat(getComputedStyle(list).paddingBottom) || 0) + 0.5;
    let n = 0;
    for (const row of list.querySelectorAll<HTMLElement>('.it')) {
      if (row.getBoundingClientRect().bottom > bottom) break;
      n += 1;
    }
    return n;
  }

  private get canAct(): boolean {
    return !!this.detail && this.detail.status === 'open' && this.detail.can_ack;
  }

  private emit(d: HandledDetail) {
    this.dispatchEvent(new CustomEvent<HandledDetail>('incident-handled', { detail: d, bubbles: true, composed: true }));
  }

  private async run(job: () => Promise<IncidentHandling>, done?: string): Promise<boolean> {
    try {
      const h = await job();
      this.emit({ handling: h, message: h.changed ? done : undefined });
      return true;
    } catch (err) {
      this.emit({ message: describeError(err) });
      return false;
    }
  }

  private async tick(s: ChecklistStep, done: boolean) {
    const d = this.detail;
    if (!d || !this.canAct || this.pending.has(s.id)) return;
    this.pending = new Set([...this.pending, s.id]);
    await this.run(() => tickStep(d.id, s.id, done));
    const next = new Set(this.pending);
    next.delete(s.id);
    this.pending = next;
  }

  private async assignTo(userId: string | null) {
    const d = this.detail;
    if (!d || this.busy) return;
    this.busy = true;
    const ok = await this.run(() => assignIncident(d.id, userId), it('assignDone'));
    this.busy = false;
    if (ok) this.sheet = null;
  }

  private async openAssign() {
    if (!this.detail) return;
    this.sheet = 'assign';
    this.filter = '';
    this.people = null;
    this.peopleError = '';
    try {
      this.people = (await incidentAssignees(this.detail.id)).assignees;
    } catch (err) {
      this.peopleError = describeError(err);
    }
  }

  private async openProcedures() {
    if (!this.detail) return;
    this.sheet = 'procedure';
    this.pick = this.detail.procedure?.id ?? '';
    this.procQuery = '';
    this.procPageAt = 0;
    this.reason = '';
    this.templates = null;
    this.templatesError = '';
    try {
      this.templates = (await listProcedures()).procedures.filter((p) => p.active);
    } catch (err) {
      this.templatesError = describeError(err);
    }
  }

  /** Review M3: changing the procedure while required steps are open needs a reason (the server refuses it without one). */
  private get reasonNeeded(): boolean {
    return (this.detail?.procedure?.required_open ?? 0) > 0;
  }

  private async changeProcedure() {
    const d = this.detail;
    if (!d || !this.pick || this.busy || (this.reasonNeeded && !this.reason.trim())) return;
    this.busy = true;
    const ok = await this.run(() => setIncidentProcedure(d.id, this.pick, this.reasonNeeded ? this.reason : undefined), it('procChangeDone'));
    this.busy = false;
    if (ok) this.sheet = null;
  }

  /** The page's footer opens the change sheet ("החלפת נוהל"). */
  openChange() {
    void this.openProcedures();
  }

  private openStep(id: string) {
    this.stepId = id;
    this.sheet = 'step';
  }

  private page(dir: 1 | -1) {
    const n = this.detail?.procedure?.steps.length ?? 0;
    if (dir > 0 && this.start + this.fit < n) {
      this.back.push(this.start);
      this.start += this.fit;
    } else if (dir < 0 && this.start > 0) {
      this.start = this.back.pop() ?? 0;
    } else {
      return;
    }
    this.phase = 1;
  }

  render() {
    const d = this.detail;
    if (!d) return nothing;
    const p = d.procedure ?? null;
    return html`${this.renderWho(d)}${d.classification ? html`<div class="cls" data-incident-classification=${d.classification}>${it('clsLabel')}: <b>${it(CLS_KEY[d.classification])}</b>
        ${d.override_reason ? html`<span>· ${d.override_reason}</span>` : nothing}</div>` : nothing}
      ${p?.note ? html`<div class="pnote" data-incident-procedure-note ?data-open=${this.noteOpen}><sw-icon name="info" size=${14}></sw-icon>
          <p aria-label=${it('procNoteLabel')}>${p.note}</p>
          ${this.noteClamped || this.noteOpen ? html`<button type="button" class="more" data-procedure-note-toggle aria-expanded=${this.noteOpen ? 'true' : 'false'}
              @click=${() => { this.noteOpen = !this.noteOpen; this.phase = 1; }}>${this.noteOpen ? it('procNoteLess') : it('procNoteMore')}</button>` : html`<span></span>`}</div>` : nothing}
      ${p ? this.renderList(p.steps) : html`<sw-state-panel icon="list" state="empty" compact quiet heading=${it('procNone')} hint=${this.canAct ? it('procNoneHint') : ''} data-incident-no-procedure
            actionLabel=${this.canAct ? it('procPick') : ''} @action=${() => void this.openProcedures()}></sw-state-panel>`}
      ${this.renderSheets()}`;
  }

  private renderList(steps: ChecklistStep[]) {
    const n = steps.length;
    const shown = this.phase ? steps.slice(this.start) : steps.slice(this.start, this.start + this.fit);
    const paged = this.phase === 2 || (!this.phase && (this.start > 0 || this.start + this.fit < n));
    const to = Math.min(n, this.start + (this.phase ? n : this.fit));
    const elsewhere = steps.filter((s, i) => s.required && !s.done && (i < this.start || i >= to)).length;
    return html`<ol class="list" data-incident-checklist=${this.detail?.procedure?.id ?? ''} data-measuring=${this.phase ? 'true' : 'false'}>${shown.map((s) => this.renderStep(s))}</ol>
      ${paged ? html`<div class="pager" data-checklist-pager>
          <sw-button size="sm" variant="ghost" iconOnly icon="chevronBack" label=${it('procPrev')} data-checklist-prev ?disabled=${this.start === 0} @click=${() => this.page(-1)}></sw-button>
          <span class="pg" data-checklist-range=${`${this.start + 1}-${to}/${n}`}>${it('procPage', { from: this.start + 1, to, n })}</span>
          ${elsewhere ? html`<span class="else" data-required-elsewhere=${elsewhere}>${itn('procReqElsewhere', elsewhere)}</span>` : nothing}
          <span class="sp"></span>
          <sw-button size="sm" variant="ghost" iconOnly icon="chevron" label=${it('procNext')} data-checklist-next ?disabled=${to >= n} @click=${() => this.page(1)}></sw-button>
        </div>` : nothing}`;
  }

  private renderWho(d: IncidentDetail) {
    const a = d.assignee ?? null;
    const gone = a?.available === false;
    return html`<div class="who" data-incident-assignee=${a?.user_id ?? ''} ?data-assignee-gone=${gone}>
      <span class="lbl">${it('assignee')}</span>
      <span class="nm" ?data-none=${!a} title=${a?.name ?? ''}>${a ? (a.is_me ? `${a.name} · ${it('assignMeTag')}` : a.name) : it('assigneeNone')}</span>
      ${gone ? html`<span class="gone" title=${it('assigneeGoneHint')} data-assignee-unavailable>${it('assigneeGone')}</span>` : nothing}
      <span class="sp"></span>
      ${this.canAct && !a?.is_me ? html`<sw-button size="sm" variant=${a && !gone ? 'ghost' : 'primary'} data-assign-me ?disabled=${this.busy} @click=${() => void this.assignTo(this.meId())}>${it('assignMe')}</sw-button>` : nothing}
      ${this.canAct ? html`<sw-button size="sm" variant="ghost" data-assign-other @click=${() => void this.openAssign()}>${it('assignOther')}</sw-button>` : nothing}
    </div>`;
  }

  /** "I handle it": the signed-in user (the static demo's "me"). */
  private meId(): string {
    return isApi() ? session.me?.user.id ?? '' : 'demo-me';
  }

  private sub(s: ChecklistStep): string {
    return s.done ? [s.done_by, s.done_at ? timeText(s.done_at) : ''].filter(Boolean).join(' · ') : s.contact && !telHref(s.contact.phone) ? s.contact.name : s.hint;
  }

  private callChip(s: ChecklistStep) {
    const href = s.contact ? telHref(s.contact.phone) : null;
    if (!s.contact || !href) return null;
    return html`<a class="call" href=${href} data-call=${s.id} aria-label=${it('procCallAria', { name: s.contact.name, phone: s.contact.phone })} title=${s.contact.name}>
      <sw-icon name="phone" size=${14}></sw-icon>${s.contact.name ? html`<span class="cn" data-call-name>${s.contact.name}</span>` : nothing}<span class="num">${s.contact.phone}</span></a>`;
  }

  private renderStep(s: ChecklistStep) {
    const busy = this.pending.has(s.id);
    const sub = this.sub(s);
    return html`<li class="it" data-step=${s.id} ?data-done=${s.done} ?data-required=${s.required} data-kind=${s.kind}>
      <sw-checkbox .checked=${s.done} label=${it('procTickAria', { text: s.text })} labelHidden value=${s.id} ?disabled=${!this.canAct || busy}
        @change=${(e: CustomEvent<{ checked: boolean }>) => void this.tick(s, e.detail.checked)}></sw-checkbox>
      <button type="button" class="txt" data-step-open=${s.id} aria-label=${it('procStepOpen', { text: s.text })} @click=${() => this.openStep(s.id)}>
        <span class="t1">${s.required && !s.done ? html`<span class="req">${it('procRequired')}</span>` : nothing}${s.text}</span>
        ${sub ? html`<span class="t2 ${s.done ? 'num' : ''}">${sub}</span>` : nothing}</button>
      ${this.callChip(s) ?? html`<span></span>`}
    </li>`;
  }

  private renderStepSheet() {
    const s = this.detail?.procedure?.steps.find((x) => x.id === this.stepId) ?? null;
    if (!s) return nothing;
    const busy = this.pending.has(s.id);
    return html`<div class="form" data-step-sheet=${s.id}>
      <p class="full" data-step-full>${s.text}</p>
      <div class="facts">
        ${s.required ? html`<span class="req">${it('procRequired')}</span>` : nothing}
        ${s.hint ? html`<span data-step-hint>${s.hint}</span>` : nothing}
        ${s.contact?.name && !telHref(s.contact.phone) ? html`<span>${s.contact.name}</span>` : nothing}
        <span data-step-state>${s.done ? it('procStepDoneBy', { who: s.done_by ?? '', when: s.done_at ? timeText(s.done_at) : '' }) : it('procStepNotDone')}</span>
      </div>
      ${this.callChip(s) ?? nothing}
      <div class="acts"><sw-button @click=${() => (this.sheet = null)}>${it('cancel')}</sw-button>
        ${this.canAct ? html`<sw-button variant=${s.done ? 'secondary' : 'primary'} data-step-sheet-tick ?disabled=${busy}
            @click=${async () => { await this.tick(s, !s.done); this.sheet = null; }}>${s.done ? it('procStepUntick') : it('procStepTick')}</sw-button>` : nothing}</div>
    </div>`;
  }

  private renderSheets() {
    const d = this.detail;
    const current = d?.assignee?.user_id ?? null;
    const q = this.filter.trim().toLocaleLowerCase();
    const matches = (this.people ?? []).filter((x) => !q || x.name.toLocaleLowerCase().includes(q));
    const shown = matches.slice(0, SHOW_ASSIGNEES);
    const all = this.templates ?? [];
    const pg = procedurePage(all, this.procQuery, this.procPageAt);
    const firstCustom = pg.items.findIndex((t) => !t.builtin);
    const opt = (t: ProcedureTemplate, i: number) => html`${i === firstCustom && (i > 0 || pg.page > 0 || all.some((x) => x.builtin)) ? html`<p class="grp">${it('procCustom')}</p>` : nothing}
      <button type="button" class="opt" aria-pressed=${this.pick === t.id ? 'true' : 'false'} data-procedure-option=${t.id}
        @click=${() => (this.pick = t.id)}><span class="grow">${t.name}</span><span class="tag">${itn('peSteps', t.steps.length)}</span></button>`;
    const left = d?.procedure?.required_open ?? 0;
    const blocked = this.busy || !this.pick || this.pick === d?.procedure?.id || (this.reasonNeeded && !this.reason.trim());
    return html`
      <sw-sheet ?open=${this.sheet === 'step'} narrow heading=${it('procStepTitle')} data-incident-step-sheet @close=${() => (this.sheet = null)}>
        ${this.sheet === 'step' ? this.renderStepSheet() : nothing}
      </sw-sheet>
      <sw-sheet ?open=${this.sheet === 'assign'} narrow heading=${it('assignTitle')} data-incident-assign-sheet @close=${() => (this.sheet = null)}>
        <div class="form">
          ${this.peopleError ? html`<sw-state-panel state="error" compact heading=${it('assignTitle')} hint=${this.peopleError}></sw-state-panel>`
            : !this.people ? html`<sw-state-panel state="loading" compact quiet></sw-state-panel>`
            : html`
              ${this.people.length > SHOW_ASSIGNEES ? html`<sw-field label=${it('assignFilter')}><input type="search" .value=${this.filter} data-assign-filter
                  @input=${(e: Event) => (this.filter = (e.target as HTMLInputElement).value)} /></sw-field>` : nothing}
              <div class="opts" role="group" aria-label=${it('assignTitle')}>
                ${shown.map((x) => html`<button type="button" class="opt" aria-pressed=${x.user_id === current ? 'true' : 'false'} data-assign-option=${x.user_id}
                    ?disabled=${this.busy} @click=${() => void this.assignTo(x.user_id)}><span class="grow">${x.name}</span>${x.is_me ? html`<span class="tag">${it('assignMeTag')}</span>` : nothing}</button>`)}
                ${current ? html`<button type="button" class="opt" aria-pressed="false" data-assign-option="" ?disabled=${this.busy} @click=${() => void this.assignTo(null)}>
                    <span class="grow">${it('assignNobody')}</span></button>` : nothing}
              </div>
              ${matches.length > shown.length ? html`<p class="mut">${it('assignMore', { n: matches.length - shown.length })}</p>` : nothing}
              ${this.people.filter((x) => !x.is_me).length ? nothing : html`<p class="mut" data-assign-empty>${it('assignEmpty')}</p>`}`}
          <div class="acts"><sw-button @click=${() => (this.sheet = null)}>${it('cancel')}</sw-button></div>
        </div>
      </sw-sheet>
      <sw-sheet ?open=${this.sheet === 'procedure'} narrow heading=${it('procChangeTitle')} data-incident-procedure-sheet @close=${() => (this.sheet = null)}>
        <div class="form">
          <p>${it('procChangeHint')}</p>
          ${this.templatesError ? html`<sw-state-panel state="error" compact heading=${it('peError')} hint=${this.templatesError}></sw-state-panel>`
            : !this.templates ? html`<sw-state-panel state="loading" compact quiet></sw-state-panel>`
            : html`
              ${all.length > PROC_PAGE ? html`<sw-field label=${it('procSearch')}><input type="search" .value=${this.procQuery} data-procedure-search
                  @input=${(e: Event) => { this.procQuery = (e.target as HTMLInputElement).value; this.procPageAt = 0; }} /></sw-field>` : nothing}
              <div class="opts" role="group" aria-label=${it('procPick')}>${pg.items.map(opt)}</div>
              ${!pg.total ? html`<p class="mut" data-procedure-none>${it('procSearchNone')}</p>` : nothing}
              ${pg.pages > 1 ? html`<div class="spager" data-procedure-pager=${`${pg.page + 1}/${pg.pages}`}>
                  <sw-button size="sm" variant="ghost" icon="chevronBack" data-procedure-prev ?disabled=${pg.page === 0} @click=${() => (this.procPageAt = pg.page - 1)}>${it('procPrevPage')}</sw-button>
                  <span class="num">${it('procPageOf', { from: pg.page * PROC_PAGE + 1, to: pg.page * PROC_PAGE + pg.items.length, n: pg.total })}</span>
                  <sw-button size="sm" variant="ghost" icon="chevron" data-procedure-next ?disabled=${pg.page >= pg.pages - 1} @click=${() => (this.procPageAt = pg.page + 1)}>${it('procNextPage')}</sw-button>
                </div>` : nothing}`}
          ${left ? html`<div class="why" data-procedure-reason-box>
              <b><sw-icon name="warning" size=${14}></sw-icon>${itn('closeOpenReq', left)}</b>
              <label>${it('procChangeReason')}<textarea maxlength=${REASON_MAX} .value=${this.reason} placeholder=${it('procChangeReasonPh')} data-procedure-reason
                @input=${(e: Event) => (this.reason = (e.target as HTMLTextAreaElement).value)}></textarea></label>
            </div>` : nothing}
          <div class="acts"><sw-button @click=${() => (this.sheet = null)}>${it('cancel')}</sw-button>
            <sw-button variant="primary" data-procedure-change ?disabled=${blocked} @click=${() => void this.changeProcedure()}>${it('procChangeDo')}</sw-button></div>
        </div>
      </sw-sheet>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'incident-procedure': IncidentProcedurePanel;
  }
}
