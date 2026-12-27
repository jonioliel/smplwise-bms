import { LitElement, css, html, nothing } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import '../components/sw-button';
import '../components/sw-dialog';
import '../components/sw-pager';
import '../components/sw-state-panel';
import '../maintenance/round-run';
import type { MaintRoundRun } from '../maintenance/round-run';
import { ApiError, describeError } from '../api/client';
import type { Run, RunSource } from '../api/maintenance';
import { shiftTasks, type PlannedTask, type ShiftTaskRun } from '../api/shift-area';
import { tr } from '../i18n/msg/shift-area';

const PER_PAGE = 6;
const ACCESS = { enabled: true, view: true, perform: true, manage: false, request: false, ticketsOn: false, roundView: 'step' as const };

/** The round as the maintenance's own screen of a round takes it: no requests, no history, nothing about the task but its name. */
function asRun(r: ShiftTaskRun): Run {
  return {
    ...r, kind: 'run', finished_at: null, performed_on: null, due_before: null, due_after: null, valid_until: null, note: '', result: null, ticket_ids: [],
    checklist: r.checklist.map(({ min, max, ...p }) => ({ ...p, ...(min === null ? {} : { min }), ...(max === null ? {} : { max }) })), answers: r.answers as unknown as Run['answers'],
    task: { id: r.task_id, title: r.title, entity_id: null }, can: { write: r.status === 'open', open_request: false },
  };
}

/**
 * SHIFT-MAINTENANCE-2820: a task that was given to the team, on the page of the shift. Whoever is on shift walks the round, one point at a
 * time, or marks a preventive task as done; the team's manager reads the checklist. The server decides on every call: when the shift ends in
 * the middle the dialog says so, and what was saved waits for the next shift. Nothing scrolls: a long checklist turns pages.
 */
@customElement('shift-task-steps')
export class ShiftTaskSteps extends LitElement {
  @property({ attribute: false }) task!: PlannedTask;
  @state() private page = 1;
  @state() private run = '';
  @state() private gone = false;
  @state() private busy = false;
  @state() private error = '';
  @query('maint-round-run') private round?: MaintRoundRun | null;
  private first: ShiftTaskRun | null = null;

  static styles = css`
    h3 { margin: 0 0 var(--sw-s-3); font-size: var(--sw-fs-md); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    ol { margin: 0; padding: 0; list-style: none; display: grid; gap: var(--sw-s-2); }
    li { display: grid; grid-template-columns: 1.75rem minmax(0, 1fr); padding: var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); color: var(--sw-text); overflow-wrap: anywhere; }
    li > span:first-child { color: var(--sw-text-2); font-variant-numeric: tabular-nums; }
    sw-pager { display: block; margin-block-start: var(--sw-s-3); }
    p { margin: var(--sw-s-4) 0 0; color: var(--sw-text-2); }
    p:first-child { margin-block-start: 0; }
    .err { color: var(--sw-danger-text); }
  `;

  firstUpdated() {
    if (this.task.by_shift && this.task.kind === 'round') void this.begin();
  }

  /** A refusal of the server is said in the dialog's own words; anything else stays an error of the call. */
  private async ask<T>(call: () => Promise<T>): Promise<T> {
    try {
      return await call();
    } catch (e) {
      if (e instanceof ApiError && (e.status === 404 || e.code === 'run_closed' || e.code === 'task_moved')) this.gone = true;
      throw e;
    }
  }

  private readonly source: RunSource = {
    run: async () => asRun(this.first ?? await this.ask(() => shiftTasks.run(this.task.id))),
    answers: (id, answers, revision) => this.ask(async () => {
      try {
        return asRun(await shiftTasks.answers(id, revision ?? 0, answers));
      } catch (e) {
        if (!(e instanceof ApiError) || e.code !== 'revision_conflict') throw e;
        // two people of the shift walk the same round: only the points marked here are written, on top of what the other one saved
        return asRun(await shiftTasks.answers(id, (await shiftTasks.run(this.task.id)).revision, answers));
      }
    }),
    finish: async (id, note) => asRun(await this.ask(() => shiftTasks.finish(id, note))),
  };

  private async begin() {
    this.error = '';
    try {
      this.first = await this.ask(() => shiftTasks.run(this.task.id));
      this.run = this.first.id;
    } catch (e) {
      this.error = describeError(e);
    }
  }

  private async markDone() {
    const due = this.task.due_day;
    if (!due) return; // a task that is offered to be done always has its day
    this.busy = true;
    this.error = '';
    try {
      await this.ask(() => shiftTasks.done(this.task.id, due));
      this.finished();
    } catch (e) {
      this.error = describeError(e);
    } finally {
      this.busy = false;
    }
  }

  private finished() {
    this.dispatchEvent(new CustomEvent('say', { detail: tr('המשימה בוצעה') }));
    this.close();
  }

  private close() {
    this.dispatchEvent(new CustomEvent('close'));
  }

  /** Closing in the middle keeps the point that was just marked; if it cannot be saved the dialog stays and says why. */
  private async leave() {
    if (!this.gone && this.round && !(await this.round.leave())) return;
    this.close();
  }

  private list(t: PlannedTask) {
    const pages = Math.ceil(t.steps.length / PER_PAGE);
    const from = (this.page - 1) * PER_PAGE;
    return t.steps.length ? html`<h3>${tr('מה בודקים')}</h3>
      <ol start=${from + 1}>${t.steps.slice(from, from + PER_PAGE).map((s, i) => html`<li><span>${from + i + 1}</span><span dir="auto">${s}</span></li>`)}</ol>
      ${pages > 1 ? html`<sw-pager .page=${this.page} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => { this.page = e.detail.page; }}></sw-pager>` : nothing}` : nothing;
  }

  private body(t: PlannedTask) {
    if (this.gone) return html`<p role="alert" data-gone>${tr('המשימה כבר לא פתוחה לך: המשמרת הסתיימה, או שמישהו אחר סיים אותה. סימונים שנשמרו לא נמחקו.')}</p>`;
    if (!t.by_shift) return html`${this.list(t)}<p>${tr('מי שבמשמרת מבצע את המשימה.')}</p>`;
    if (t.kind === 'preventive') return html`${this.list(t)}${this.error ? html`<p class="err" role="alert">${this.error}</p>` : nothing}`;
    if (this.error) return html`<sw-state-panel state="error" heading=${this.error} actionLabel=${tr('ניסיון נוסף')} @action=${() => void this.begin()}></sw-state-panel>`;
    return this.run ? html`<maint-round-run .runId=${this.run} .source=${this.source} .access=${ACCESS} @done=${() => this.finished()}></maint-round-run>` : html`<sw-state-panel state="loading"></sw-state-panel>`;
  }

  render() {
    const t = this.task;
    return html`<sw-dialog open heading=${t.title} subheading=${[t.time, t.place_name].filter(Boolean).join(' · ')} data-task-steps @beforeclose=${(e: Event) => { e.preventDefault(); void this.leave(); }}>
      ${this.body(t)}
      ${!this.gone && t.by_shift && t.kind === 'preventive' ? html`<sw-button slot="footer" variant="primary" ?disabled=${this.busy} data-done @click=${() => void this.markDone()}>${tr('סימון כבוצע')}</sw-button>` : nothing}
    </sw-dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'shift-task-steps': ShiftTaskSteps;
  }
}
