import { LitElement, html, css, nothing } from 'lit';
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
import { CLS_KEY, it } from '../i18n/incidents';

/** What the panel tells the page: a fresh answer to merge into the incident (and a toast), or a message alone. */
export interface HandledDetail { handling?: IncidentHandling; message?: string }

const SHOW_ASSIGNEES = 8;

/**
 * ALARM-PROCEDURE-2660 (idea 4, stage 1): the body of the incident page's handling column while the operator's procedure is on - who
 * handles the incident (take it / hand it over), the procedure's short checklist (each tick records who and when; a "call" step shows
 * the number to dial on this phone or desk - a person dials, nothing is operated) and, once closed, the class of the closing.
 *
 * Fits without scrolling (owner rule 2026-10-24): at most 8 steps (the server's limit), one row each, 44 px targets. Acting needs
 * `can_ack` (events.ack at the incident's floor, checked again by the server); everyone else reads. The sheets (hand over, change the
 * procedure) are pop-ups of their own. Events: `incident-handled` ({ handling?, message? }) - the page merges the answer and refreshes.
 */
@customElement('incident-procedure')
export class IncidentProcedurePanel extends LitElement {
  @property({ attribute: false }) detail: IncidentDetail | null = null;

  @state() private pending = new Set<string>();
  @state() private sheet: 'assign' | 'procedure' | null = null;
  @state() private people: AssigneeOption[] | null = null;
  @state() private peopleError = '';
  @state() private filter = '';
  @state() private templates: ProcedureTemplate[] | null = null;
  @state() private templatesError = '';
  @state() private pick = '';
  @state() private busy = false;

  static styles = css`
    :host { display: flex; flex-direction: column; flex: 1; min-block-size: 0; color: var(--sw-text); font-family: var(--sw-font); }
    .num { direction: ltr; unicode-bidi: isolate; font-variant-numeric: tabular-nums; }
    .who { flex: none; display: flex; align-items: center; gap: var(--sw-s-2); padding: 0 var(--sw-s-4) var(--sw-s-2); min-inline-size: 0; }
    .who .lbl { font-size: var(--sw-fs-xs); color: var(--sw-text-3); flex: none; }
    .who .nm { font-size: var(--sw-fs-md); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); min-inline-size: 0; overflow-wrap: anywhere; }
    .who .nm[data-none] { color: var(--sw-warning-text); }
    .who .sp { flex: 1; }
    .cls { flex: none; display: flex; align-items: center; gap: var(--sw-s-2); flex-wrap: wrap; padding: 0 var(--sw-s-4) var(--sw-s-2); font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .cls b { color: var(--sw-heading); }
    .list { list-style: none; margin: 0; padding: 0 var(--sw-s-3) var(--sw-s-2); display: flex; flex-direction: column; gap: var(--sw-s-1); flex: 1; min-block-size: 0; }
    .it { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; column-gap: var(--sw-s-2); min-block-size: var(--sw-check-touch);
      padding: var(--sw-s-1) var(--sw-s-2); border-radius: var(--sw-r-sm); background: var(--sw-surface-2); transition: background-color var(--sw-t-fast, 150ms) var(--sw-ease-out); }
    .it[data-done] { background: var(--sw-success-soft); }
    .it[data-done] .t1 { color: var(--sw-text-2); }
    .t1 { font-size: var(--sw-fs-md); font-weight: var(--sw-fw-medium); color: var(--sw-heading); line-height: 1.3; overflow-wrap: anywhere; }
    .req { display: inline-block; margin-inline-start: var(--sw-s-1h); padding: 0 var(--sw-s-1h); border-radius: var(--sw-r-pill); background: var(--sw-danger-soft);
      color: var(--sw-danger-text); font-size: var(--sw-fs-2xs); font-weight: var(--sw-fw-semibold); vertical-align: middle; white-space: nowrap; }
    .t2 { display: block; font-size: var(--sw-fs-xs); color: var(--sw-text-3); line-height: 1.3; overflow-wrap: anywhere; }
    .it[data-done] .t2 { color: var(--sw-success-text); }
    a.call { display: inline-flex; align-items: center; gap: var(--sw-s-1); min-block-size: var(--sw-ctl-h-lg); padding: 0 var(--sw-s-3); border-radius: var(--sw-r-pill);
      background: var(--sw-accent-soft); color: var(--sw-accent-text); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); text-decoration: none; white-space: nowrap; }
    a.call:focus-visible, .opt:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    @media (hover: hover) and (pointer: fine) { a.call:hover { text-decoration: underline; } .opt:hover { background: var(--sw-hover-wash); } }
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
    .acts { display: flex; gap: var(--sw-s-2); justify-content: flex-end; }
    .mut { color: var(--sw-text-3); font-size: var(--sw-fs-sm); margin: 0; }
    input { font: inherit; font-size: var(--sw-fs-md); }
    @media (max-width: 767px) {
      .who { padding-inline: var(--sw-s-3); }
      .list { padding-inline: var(--sw-s-2); }
      .cls { padding-inline: var(--sw-s-3); }
    }
    @media (pointer: coarse) { a.call { min-block-size: var(--sw-check-touch); } }
    @media (prefers-reduced-motion: reduce) { .it { transition: none; } }
  `;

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
    this.templates = null;
    this.templatesError = '';
    try {
      this.templates = (await listProcedures()).procedures.filter((p) => p.active);
    } catch (err) {
      this.templatesError = describeError(err);
    }
  }

  private async changeProcedure() {
    const d = this.detail;
    if (!d || !this.pick || this.busy) return;
    this.busy = true;
    const ok = await this.run(() => setIncidentProcedure(d.id, this.pick), it('procChangeDone'));
    this.busy = false;
    if (ok) this.sheet = null;
  }

  /** The page's footer opens the change sheet ("החלפת נוהל"). */
  openChange() {
    void this.openProcedures();
  }

  render() {
    const d = this.detail;
    if (!d) return nothing;
    const p = d.procedure ?? null;
    return html`${this.renderWho(d)}${d.classification ? html`<div class="cls" data-incident-classification=${d.classification}>${it('clsLabel')}: <b>${it(CLS_KEY[d.classification])}</b>
        ${d.override_reason ? html`<span>· ${d.override_reason}</span>` : nothing}</div>` : nothing}
      ${p ? html`<ol class="list" data-incident-checklist=${p.id}>${p.steps.map((s) => this.renderStep(s))}</ol>`
        : html`<sw-state-panel icon="list" state="empty" compact quiet heading=${it('procNone')} hint=${this.canAct ? it('procNoneHint') : ''} data-incident-no-procedure
            actionLabel=${this.canAct ? it('procPick') : ''} @action=${() => void this.openProcedures()}></sw-state-panel>`}
      ${this.renderSheets()}`;
  }

  private renderWho(d: IncidentDetail) {
    const a = d.assignee ?? null;
    return html`<div class="who" data-incident-assignee=${a?.user_id ?? ''}>
      <span class="lbl">${it('assignee')}</span>
      <span class="nm" ?data-none=${!a}>${a ? (a.is_me ? `${a.name} · ${it('assignMeTag')}` : a.name) : it('assigneeNone')}</span>
      <span class="sp"></span>
      ${this.canAct && !a?.is_me ? html`<sw-button size="sm" variant=${a ? 'ghost' : 'primary'} data-assign-me ?disabled=${this.busy} @click=${() => void this.assignTo(this.meId())}>${it('assignMe')}</sw-button>` : nothing}
      ${this.canAct ? html`<sw-button size="sm" variant="ghost" data-assign-other @click=${() => void this.openAssign()}>${it('assignOther')}</sw-button>` : nothing}
    </div>`;
  }

  /** "I handle it": the signed-in user (the static demo's "me"). */
  private meId(): string {
    return isApi() ? session.me?.user.id ?? '' : 'demo-me';
  }

  private renderStep(s: ChecklistStep) {
    const busy = this.pending.has(s.id);
    const sub = s.done ? [s.done_by, s.done_at ? timeText(s.done_at) : ''].filter(Boolean).join(' · ') : s.contact && !s.contact.phone ? s.contact.name : s.hint;
    return html`<li class="it" data-step=${s.id} ?data-done=${s.done} ?data-required=${s.required} data-kind=${s.kind}>
      <sw-checkbox .checked=${s.done} label=${it('procTickAria', { text: s.text })} labelHidden value=${s.id} ?disabled=${!this.canAct || busy}
        @change=${(e: CustomEvent<{ checked: boolean }>) => void this.tick(s, e.detail.checked)}></sw-checkbox>
      <div><span class="t1">${s.text}</span>${s.required && !s.done ? html`<span class="req">${it('procRequired')}</span>` : nothing}
        ${sub ? html`<span class="t2 ${s.done ? 'num' : ''}">${sub}</span>` : nothing}</div>
      ${s.contact?.phone ? html`<a class="call" href=${`tel:${s.contact.phone.replace(/[^0-9+*#]/g, '')}`} data-call=${s.id}
          aria-label=${it('procCallAria', { name: s.contact.name, phone: s.contact.phone })} title=${s.contact.name}>
          <sw-icon name="phone" size=${14}></sw-icon><span class="num">${s.contact.phone}</span></a>` : html`<span></span>`}
    </li>`;
  }

  private renderSheets() {
    const d = this.detail;
    const current = d?.assignee?.user_id ?? null;
    const q = this.filter.trim().toLocaleLowerCase();
    const matches = (this.people ?? []).filter((x) => !q || x.name.toLocaleLowerCase().includes(q));
    const shown = matches.slice(0, SHOW_ASSIGNEES);
    const builtin = (this.templates ?? []).filter((t) => t.builtin);
    const custom = (this.templates ?? []).filter((t) => !t.builtin);
    const opt = (t: ProcedureTemplate) => html`<button type="button" class="opt" aria-pressed=${this.pick === t.id ? 'true' : 'false'} data-procedure-option=${t.id}
        @click=${() => (this.pick = t.id)}><span class="grow">${t.name}</span><span class="tag">${it('peSteps', { n: t.steps.length })}</span></button>`;
    return html`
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
            : html`<div class="opts" role="group" aria-label=${it('procPick')}>${builtin.map(opt)}
                ${custom.length ? html`<p class="grp">${it('procCustom')}</p>${custom.map(opt)}` : nothing}</div>`}
          <div class="acts"><sw-button @click=${() => (this.sheet = null)}>${it('cancel')}</sw-button>
            <sw-button variant="primary" data-procedure-change ?disabled=${this.busy || !this.pick || this.pick === d?.procedure?.id} @click=${() => void this.changeProcedure()}>${it('procChangeDo')}</sw-button></div>
        </div>
      </sw-sheet>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'incident-procedure': IncidentProcedurePanel;
  }
}
