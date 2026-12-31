import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import '../components/sw-drawer';
import '../components/sw-dialog';
import '../components/sw-schedule-bar';
import './schedule-lowering-dialog'; // PERF-2490: rendered by tag here, its own import now (it left the shell's entry chunk)
import { aIcon } from '../components/automation-icons';
import { automationsStyles } from '../styles/automations-glass';
import { applyAutomationsGlass } from '../styles/glass';
import { ApiError } from '../api/client';
import { isScheduleUnknown, scheduleUnknownText } from '../api/schedule-unknown';
import { isApi } from '../api/session';
import { DEMO_SUN } from '../api/schedules-mock';
import {
  MATCH_LABEL,
  RESULT_LABEL,
  copySchedule,
  deleteSchedule,
  getSchedule,
  listScheduleRuns,
  runSchedule,
  setScheduleEnabled,
  whenLabel,
  type ConditionView,
  type RunItem,
  type Schedule,
  type ScheduleStatus,
} from '../api/schedules';
import {
  conditionHolds,
  devicesLine,
  loweringSummary,
  nextRunText,
  periodLabel,
  runIsLowering,
  runNeedsConfirm,
  slotChips,
  windowText,
  type LoweringSummary,
  scheduleErrorText,
} from './schedules-logic';
import { getScheduleTarget, isMine, previewTarget, type SavedTargetNow } from '../api/schedule-targets';
import './schedule-target-section';
import { copyTexts, membersIn, notDoneText, placeUnknown, rightsText, runText } from './schedule-target-logic';
import { toneColor } from '../components/sw-schedule-bar';
import { SingleFlight } from './editor-guards';
import { tr } from '../i18n/msg/automation';
import { switchPress, toggled } from '../components/sw-toggle';

/** How an action ended, for the screen's note or the drawer's status line. */
export interface ActionResult {
  text: string;
  tone: 'ok' | 'error';
}

type Dialog =
  | { kind: 'run'; s: Schedule; slot: number | null; skip: boolean; error: string; busy: boolean }
  | { kind: 'delete'; s: Schedule; error: string; busy: boolean }
  | { kind: 'copy'; s: Schedule; name: string; error: string; busy: boolean }
  | { kind: 'lowering'; s: Schedule; op: 'enable' | 'run'; slot: number | null; summary: LoweringSummary; needsCode: boolean; error: string; busy: boolean };

/**
 * CR-014: the confirmations and calls behind a schedule's write actions - run now, enable / disable, copy, delete - in one
 * element, used by the list (its cards and rows) and by the drawer (inside its modal panel, since a dialog outside the
 * top layer is inert while the drawer is open). It owns no data: it calls the typed client, then tells its host what
 * changed (`changed`), what was deleted (`deleted`, with the trash id: the 30-day undo) or copied (`copied`), and how it
 * went (`result`). A lowering schedule (opens or disarms something) is confirmed through S4's
 * `<schedule-lowering-dialog>` (docs/architecture/SCHEDULER_API.md §12.3), by tag.
 */
@customElement('schedule-actions')
export class ScheduleActions extends LitElement {
  @state() private dialog: Dialog | null = null;
  /** What a copy of a schedule on a place changes, when another person saved it. */
  @state() private copyNote: string[] = [];
  /** Until it is known whose schedule is copied, the copy waits: the line about the rights comes before the press. */
  @state() private copyWait = false;
  private copyToken = 0;

  static styles = [...automationsStyles, css`
    :host {
      display: contents;
    }
    /* the confirmations carry the sheet material, as on the automations screen */
    sw-dialog {
      --sw-surface: var(--mm-sheet-surface);
      --sw-glass-blur: var(--mm-sheet-blur);
    }
    .dlgform {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding-block-start: 4px;
    }
    .dlgrow {
      display: flex;
      gap: 8px;
      justify-content: flex-end;
      flex-wrap: wrap;
    }
    .slots {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    label.opt {
      display: flex;
      gap: 10px;
      align-items: flex-start;
      min-block-size: 48px;
      padding: 10px 14px;
      border: 1px solid transparent;
      border-radius: var(--sw-r-md);
      background: var(--dv-surface-2);
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
      cursor: pointer;
    }
    label.opt:has(input:checked) {
      border-color: color-mix(in srgb, var(--dv-accent) 55%, transparent);
      background: var(--dv-accent-soft);
    }
    label.opt small {
      display: block;
      color: var(--dv-text-2);
      font-size: var(--sw-fs-sm);
    }
    label.check {
      display: flex;
      gap: 10px;
      align-items: center;
      min-block-size: 44px;
      font-size: var(--sw-fs-md);
    }
    input[type='radio'] {
      inline-size: 17px;
      block-size: 17px;
      accent-color: var(--dv-accent);
      margin: 2px 0 0;
    }
    p {
      margin: 0;
      font-size: var(--sw-fs-md);
      color: var(--dv-text-2);
    }
    .err {
      color: var(--dv-danger);
      font-size: var(--sw-fs-base);
      font-weight: var(--sw-fw-semibold);
    }
  `];

  connectedCallback() {
    super.connectedCallback();
    applyAutomationsGlass(this);
  }


  // ---------------------------------------------------------------------------- entry points

  /** Enable or disable. Enabling a lowering schedule first asks for the explicit confirmation (§5.3). */
  async enable(s: Schedule, on: boolean): Promise<void> {
    if (on && s.lowering) {
      this.dialog = { kind: 'lowering', s, op: 'enable', slot: null, summary: loweringSummary(s), needsCode: false, error: '', busy: false };
      return;
    }
    await this.doEnable(s, on, {});
  }

  run(s: Schedule): void {
    const only = s.slots.length === 1 ? 0 : null;
    this.dialog = { kind: 'run', s, slot: only, skip: false, error: '', busy: false };
  }

  askDelete(s: Schedule): void {
    this.dialog = { kind: 'delete', s, error: '', busy: false };
  }

  copy(s: Schedule): void {
    this.dialog = { kind: 'copy', s, name: tr('העתק של {name}', { name: s.display_name }), error: '', busy: false };
    void this.readCopy(s);
  }

  /** A copy of a schedule on a place acts by the rights of whoever makes it, and an active one is active at once. */
  private async readCopy(s: Schedule): Promise<void> {
    const token = ++this.copyToken, t = s.target;
    const say = (lines: string[]) => { if (token === this.copyToken) { this.copyNote = lines; this.copyWait = false; } };
    say([]);
    if (!t) return;
    this.copyWait = true;
    try {
      const now = await getScheduleTarget(s.id);
      if (isMine(now.saved_by)) return say([]);
      say(copyTexts(null, null));
      // asked as a new schedule, the way the server judges a copy
      const next = await previewTarget({ places: t.places.map((p) => ({ kind: p.kind, id: p.id })), kinds: t.kinds.map((k) => k.value), excluded: t.excluded, slots: t.slots, climate: t.climate });
      say(copyTexts(membersIn(now).length, membersIn(next).length));
    } catch {
      say(copyTexts(null, null)); // true for whoever saved it; without a number
    }
  }

  // ---------------------------------------------------------------------------- calls

  private emit(name: 'changed' | 'deleted' | 'copied' | 'result', detail: unknown) {
    this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
  }

  private result(text: string, tone: ActionResult['tone'] = 'ok') {
    this.emit('result', { text, tone } satisfies ActionResult);
  }

  private async doEnable(s: Schedule, on: boolean, opts: { confirm_lowering?: boolean; alarm_code?: string | null }): Promise<boolean> {
    try {
      const r = await setScheduleEnabled(s.id, on, opts);
      this.emit('changed', { schedule: r.schedule });
      this.result(on ? tr('"{name}" הופעל', { name: s.display_name }) : tr('"{name}" הושבת', { name: s.display_name }));
      return true;
    } catch (err) {
      this.emit('changed', { schedule: null });
      if (err instanceof ApiError && err.code === 'schedule_changed') this.result(tr('התזמון שונה במקום אחר. הרשימה עודכנה.'), 'error');
      else this.result(scheduleErrorText(err), 'error');
      return false;
    }
  }

  private async submit() {
    const d = this.dialog;
    if (!d || d.busy) return;
    this.dialog = { ...d, busy: true, error: '' } as Dialog;
    try {
      if (d.kind === 'run') {
        const r = await runSchedule(d.s.id, d.slot, { confirm: true, skip_conditions: d.skip });
        this.dialog = null;
        this.result(r.note);
        this.emit('changed', { schedule: null });
      } else if (d.kind === 'delete') {
        const r = await deleteSchedule(d.s.id, d.s.revision);
        this.dialog = null;
        this.emit('deleted', { trashId: r.trash_id, name: d.s.display_name, scheduleId: d.s.id });
      } else if (d.kind === 'copy') {
        const r = await copySchedule(d.s.id, d.name.trim() || tr('העתק של {name}', { name: d.s.display_name }));
        if (isScheduleUnknown(r)) {
          this.dialog = { ...d, busy: false, error: scheduleUnknownText() };
          this.emit('changed', { schedule: null });
          return;
        }
        this.dialog = null;
        this.emit('copied', { schedule: r.schedule });
        this.result(tr('שוכפל'));
      }
    } catch (err) {
      const stale = err instanceof ApiError && err.code === 'schedule_changed';
      const unsure = d.kind === 'copy' && isScheduleUnknown(err);
      if (stale || unsure) this.emit('changed', { schedule: null });
      const cur = this.dialog;
      if (cur) this.dialog = { ...cur, busy: false, error: unsure ? scheduleUnknownText() : stale ? tr('התזמון שונה במקום אחר. הגרסה העדכנית נטענה; בדקו ונסו שוב.') : scheduleErrorText(err) } as Dialog;
    }
  }

  private async confirmLowering(e: CustomEvent<{ alarm_code: string | null }>) {
    const d = this.dialog;
    if (!d || d.kind !== 'lowering') return;
    e.stopPropagation();
    const code = e.detail?.alarm_code ?? null;
    this.dialog = { ...d, busy: true };
    try {
      if (d.op === 'enable') {
        const r = await setScheduleEnabled(d.s.id, true, { confirm_lowering: true, alarm_code: code });
        this.dialog = null;
        this.emit('changed', { schedule: r.schedule });
        this.result(tr('"{name}" הופעל', { name: d.s.display_name }));
      } else {
        const r = await runSchedule(d.s.id, d.slot, { confirm: true, alarm_code: code });
        this.dialog = null;
        this.result(r.note);
        this.emit('changed', { schedule: null });
      }
    } catch (err) {
      // the panel wants (or refused) a code: the dialog stays, now with the code field
      if (err instanceof ApiError && (err.code === 'code_required' || err.code === 'wrong_code')) {
        this.dialog = { ...d, busy: false, needsCode: true };
        this.result(scheduleErrorText(err), 'error');
        return;
      }
      this.dialog = null;
      this.emit('changed', { schedule: null });
      this.result(scheduleErrorText(err), 'error');
    }
  }

  private close = (e?: Event) => {
    e?.stopPropagation();
    if (this.dialog?.busy) return;
    this.dialog = null;
  };


  // ---------------------------------------------------------------------------- render (the automations screen's dialog form: a line, the buttons)

  private buttons(okAttr: string, okLabel: string, busyLabel: string, d: { busy: boolean }, onOk: () => void, opts: { danger?: boolean; disabled?: boolean } = {}) {
    return html`<div class="dlgrow"><button type="button" class="btn" data-dialog-cancel @click=${this.close}>${tr('ביטול')}</button><button type="button" class=${`btn ${opts.danger ? 'danger' : 'primary'}`} data-dialog-ok data-run-confirm=${okAttr === 'run' ? '' : nothing} data-delete-confirm=${okAttr === 'delete' ? '' : nothing} data-copy-confirm=${okAttr === 'copy' ? '' : nothing} ?disabled=${!!opts.disabled || d.busy} @click=${onOk}>${d.busy ? busyLabel : okLabel}</button></div>`;
  }

  private renderRun(d: Extract<Dialog, { kind: 'run' }>) {
    const s = d.s;
    const lowering = runIsLowering(d.slot === null ? undefined : s.slots[d.slot]);
    const can = d.slot !== null;
    return html`<sw-dialog open heading=${tr('להריץ עכשיו את "{name}"?', { name: s.display_name })} data-dialog="run" @close=${this.close}><div class="dlgform">
      ${s.slots.length > 1
        ? html`<div class="slots" role="radiogroup" aria-label=${tr('משבצת להרצה')}>${s.slots.map(
            (sl) => html`<label class="opt"><input type="radio" name="slot" .checked=${d.slot === sl.index} @change=${() => (this.dialog = { ...d, slot: sl.index })} data-run-slot=${sl.index} /><span><span class="n">${windowText(sl)}</span><small>${slotChips(sl, s).map((c) => `${c.label} · ${c.devices.join(', ')}`).join(' | ')}</small></span></label>`,
          )}</div>`
        : html`<p>${s.slots[0] ? `${windowText(s.slots[0])} · ${slotChips(s.slots[0], s).map((c) => `${c.label} · ${c.devices.join(', ')}`).join(' | ')}` : ''}</p>`}
      ${s.target || runNeedsConfirm(d.slot === null ? undefined : s.slots[d.slot]) ? html`<p>${tr('הפעולה תפעיל התקנים פיזיים מיד.')}</p>` : nothing}
      ${s.conditions.items.length ? html`<label class="check"><sw-toggle size="sm" labelHidden in-label label=${tr('להריץ גם אם התנאים אינם מתקיימים')} .checked=${d.skip} @change=${(e: Event) => (this.dialog = { ...d, skip: toggled(e) })} data-run-skip></sw-toggle>${tr('להריץ גם אם התנאים אינם מתקיימים')}</label>` : nothing}
      ${d.error ? html`<div class="err" role="alert" data-actions-error>${d.error}</div>` : nothing}
      ${this.buttons('run', tr('הרץ'), tr('מריץ…'), d, () => (lowering ? this.askLoweringForRun(d) : void this.submit()), { disabled: !can })}
    </div></sw-dialog>`;
  }

  /** A run of a slot that opens or disarms: the lowering confirmation replaces the plain one. */
  private askLoweringForRun(d: Extract<Dialog, { kind: 'run' }>) {
    this.dialog = { kind: 'lowering', s: d.s, op: 'run', slot: d.slot, summary: loweringSummary(d.s), needsCode: false, error: '', busy: false };
  }

  render() {
    const d = this.dialog;
    if (!d) return nothing;
    if (d.kind === 'run') return this.renderRun(d);
    if (d.kind === 'delete')
      return html`<sw-dialog open heading=${tr('למחוק את "{name}"?', { name: d.s.display_name })} data-dialog="delete" @close=${this.close}><div class="dlgform">
        <p>${tr('התזמון יישמר בסל המחזור 30 יום וניתן לשחזר אותו.')}</p>
        ${d.error ? html`<div class="err" role="alert" data-actions-error>${d.error}</div>` : nothing}
        ${this.buttons('delete', tr('מחיקה'), tr('מוחק…'), d, () => void this.submit(), { danger: true })}
      </div></sw-dialog>`;
    if (d.kind === 'copy')
      return html`<sw-dialog open heading=${tr('שכפול')} data-dialog="copy" @close=${this.close}><div class="dlgform">
        <label class="fld">${tr('שם העותק')}<input class="inp" type="text" maxlength="80" .value=${live(d.name)} data-copy-name @input=${(e: Event) => (this.dialog = { ...d, name: (e.target as HTMLInputElement).value })} /></label>
        ${this.copyNote.length ? html`<div role="status" data-copy-rights>${this.copyNote.map((x) => html`<p>${x}</p>`)}</div>` : nothing}
        ${d.error ? html`<div class="err" role="alert" data-actions-error>${d.error}</div>` : nothing}
        ${this.buttons('copy', tr('שכפול'), tr('משכפל…'), d, () => void this.submit(), { disabled: !d.name.trim() || this.copyWait })}
      </div></sw-dialog>`;
    // lowering: S4's dialog, by tag (the summary sentence, the checkbox and - when the panel needs it - the code field)
    return html`<schedule-lowering-dialog .open=${true} .summary=${d.summary} .needsCode=${d.needsCode} @confirm=${(e: CustomEvent<{ alarm_code: string | null }>) => void this.confirmLowering(e)} @close=${this.close}></schedule-lowering-dialog>`;
  }
}

/** A condition line of the drawer: the name, what it must be, and how it stands now (or that it is out of the caller's reach). */
function conditionLine(c: ConditionView) {
  const want = c.attribute === 'state' && (c.value === 'on' || c.value === 'off') ? (c.match_type === 'is' ? (c.value === 'on' ? tr('פעיל') : tr('כבוי')) : (c.value === 'on' ? tr('לא פעיל') : tr('לא כבוי'))) : `${MATCH_LABEL[c.match_type]} ${c.value}`;
  if (!c.readable) return html`<div class="blk locked cond" data-condition-locked><span class="bi">${aIcon('lock')}</span><span class="bt">${c.name}<small>${want}</small></span><span class="chip">${aIcon('lock')}${tr('מחוץ להרשאתך')}</span></div>`;
  const holds = conditionHolds(c);
  const now = holds === null ? tr('לא זמין כרגע') : holds ? tr('כרגע: מתקיים') : tr('כרגע: לא מתקיים');
  return html`<div class="blk cond"><span class="bi">${aIcon('help')}</span><span class="bt">${c.name}<small>${want}</small></span><span class=${holds === true ? 'chip ok' : 'chip'}>${now}</span></div>`;
}

/**
 * CR-014 mockup 04: one schedule in a drawer - the switch, its 24 h bar and days, the slots with their actions, the conditions
 * (with how each stands now), the next and the last runs, the tags, and the actions (full edit, run now, copy, delete). The
 * host gives it the schedule (the list's copy first, the detail route's fresh one after); it calls the write actions
 * through `<schedule-actions>` (rendered inside the panel) and reports what changed through events.
 */
@customElement('schedule-drawer')
export class ScheduleDrawer extends LitElement {
  @property({ type: Boolean }) open = false;
  @property({ attribute: false }) schedule: Schedule | null = null;
  @property({ attribute: false }) status: ScheduleStatus | null = null;
  /** The schedule could not be loaded (it does not exist or is not visible to this person). */
  @property({ type: Boolean }) missing = false;
  @state() private runs: RunItem[] | null = null;
  @state() private note: ActionResult | null = null;
  @state() private conflict = false;
  @state() private targetNow: SavedTargetNow | null = null;
  @state() private targetFailed = false;
  private targetFor = '';
  private targetTimer = 0;
  private targetRead = 0;
  private runsFor = '';
  /** What changes without a new version of the schedule: the runs, and who is in the place. */
  private readonly rereads = new SingleFlight(async () => { await Promise.all([this.runsFor ? this.loadRuns(this.runsFor) : null, this.loadTarget(true)]); });


  static styles = [...automationsStyles, css`
    :host {
      display: contents;
    }
    sw-dialog {
      --sw-surface: var(--mm-sheet-surface);
      --sw-glass-blur: var(--mm-sheet-blur);
    }
    /* the drawer's body is a flex column with a limit (the phone's bottom sheet): nothing in it may shrink to nothing */
    .stack {
      display: flex;
      flex-direction: column;
      gap: 16px;
      flex: none;
    }
    .stack > * {
      flex: none;
    }
    /* R5-DEVICES-297: the enable row is the drawer's lead control - a raised key (shadow 1) with a heading-size label */
    .swrow {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      min-block-size: 56px;
      padding: 8px 16px;
      border-radius: var(--sw-r-md);
      background: var(--dv-surface-2);
      border: 1px solid transparent;
      box-shadow: var(--dv-shadow-1);
      font-size: var(--sw-fs-xl);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading, var(--dv-text));
      letter-spacing: -0.01em;
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      align-items: center;
    }
    /* R5-DEVICES-297: the slot's time is a display figure */
    .slot .w {
      font-weight: 800;
      font-size: var(--sw-fs-xl);
      color: var(--sw-heading, var(--dv-text));
      letter-spacing: -0.02em;
      font-variant-numeric: tabular-nums;
      direction: ltr;
      unicode-bidi: isolate;
      flex: none;
      min-inline-size: 96px;
      text-align: end;
    }
    .slot .acts {
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-inline-size: 0;
      flex: 1;
    }
    .slot .act {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      min-inline-size: 0;
    }
    .slot .act i {
      inline-size: 8px;
      block-size: 8px;
      border-radius: 50%;
      background: var(--c);
      flex: none;
    }
    .slot .act small,
    .slot .bad-note {
      display: block;
      color: var(--dv-text-3);
      font-size: var(--sw-fs-sm);
    }
    .blk.slot.bad {
      border-color: color-mix(in srgb, var(--dv-warning) 40%, transparent);
      background: linear-gradient(var(--dv-warning-soft), var(--dv-warning-soft)), var(--dv-surface);
    }
    /* R5-DEVICES-297: the next-run and last-run rows are wells; the time on them is bold */
    .li {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      min-block-size: 46px;
      padding: 8px 14px;
      border-radius: var(--sw-r-md);
      background: var(--dv-surface-2);
      border: 1px solid transparent;
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-medium);
    }
    .li span:last-child {
      color: var(--dv-text);
      font-weight: var(--sw-fw-bold);
      font-variant-numeric: tabular-nums;
      flex: none;
    }
    /* a run of a schedule on a place says why in a sentence */
    .li .when {
      flex: none;
    }
    .li span.what:last-child {
      flex: 0 1 auto;
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    .muted {
      color: var(--dv-text-3);
    }
    .by {
      font-size: var(--sw-fs-sm);
      color: var(--dv-text-3);
    }
    .foot2 {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
  `];

  connectedCallback() {
    super.connectedCallback();
    applyAutomationsGlass(this);
  }


  protected willUpdate(changed: Map<string, unknown>) {
    if (changed.has('schedule') && this.schedule?.id !== this.runsFor) {
      this.runsFor = this.schedule?.id ?? '';
      this.runs = null;
      this.note = null;
      this.conflict = false;
      if (this.runsFor) void this.loadRuns(this.runsFor);
    }
    if (changed.has('schedule')) {
      const was = changed.get('schedule') as Schedule | null | undefined;
      // the list screen reads the schedule again at each update of the schedules: the same version may have a new run
      if (this.schedule && was?.id === this.schedule.id && was.revision === this.schedule.revision) void this.rereads.run();
      else {
        void this.loadTarget();
        if (this.runsFor && was?.id === this.runsFor) void this.loadRuns(this.runsFor);
      }
    }
    if (changed.has('open') && !this.open) {
      this.note = null;
      this.conflict = false;
    }
  }

  /** SCHEDULE-AREA-SCREEN-2850: who is in the place now and its last runs. `again`: also for a version that was read, and what is shown stays until the answer. */
  private async loadTarget(again = false) {
    const s = this.schedule;
    const key = s?.target ? `${s.id}|${s.revision}` : '';
    if (key === this.targetFor && !again) return;
    if (key !== this.targetFor) this.targetNow = null;
    this.targetFor = key;
    const read = ++this.targetRead;
    window.clearTimeout(this.targetTimer);
    this.targetFailed = false;
    if (!s?.target) return;
    try {
      const now = await getScheduleTarget(s.id);
      if (this.targetRead !== read) return;
      this.targetNow = now;
    } catch {
      if (this.targetRead !== read) return;
      this.targetFailed = true;
    }
    // a large place goes out in parts: read again until the run has ended, also after a reading that failed
    if (this.targetNow?.runs[0]?.detail?.open) this.targetTimer = window.setTimeout(() => { if (this.targetRead === read && this.isConnected && this.open) void this.loadTarget(true); }, 10_000);
  }

  /** The last runs of a schedule on a place say what was sent and why one was not. */
  private targetRuns(now: SavedTargetNow) {
    return now.runs.length ? now.runs.slice(0, 10).map((r) => html`<div class="li" data-target-run><span class="when">${whenLabel(r.started_at)}${r.detail?.manual ? ` · ${tr('הרצה ידנית')}` : ''}</span><span class="what">${runText(r)}</span></div>`) : html`<div class="li"><span class="muted">${tr('אין הרצות')}</span></div>`;
  }

  private async loadRuns(id: string) {
    try {
      const r = await listScheduleRuns({ schedule_id: id, limit: 10 });
      if (this.runsFor === id) this.runs = r.items;
    } catch {
      if (this.runsFor === id) this.runs ??= []; // a later reading that fails takes nothing off the window
    }
  }

  private emit(name: string, detail?: unknown) {
    this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
  }

  private onResult = (e: CustomEvent<ActionResult>) => {
    e.stopPropagation();
    this.note = e.detail;
  };

  /** After a write: take the answer's schedule when it has one, else fetch it again (a stale revision shows the banner). */
  private onChanged = async (e: CustomEvent<{ schedule: Schedule | null }>) => {
    e.stopPropagation();
    const id = this.schedule?.id;
    if (e.detail.schedule) this.emit('changed', { schedule: e.detail.schedule });
    else if (id) {
      try {
        const fresh = await getSchedule(id);
        if (this.schedule && fresh.revision !== this.schedule.revision) this.conflict = true;
        this.emit('changed', { schedule: fresh });
      } catch {
        this.emit('changed', { schedule: null });
      }
    }
    if (id) void this.rereads.run();
  };

  private onDeleted = (e: CustomEvent) => {
    e.stopPropagation();
    this.emit('deleted', e.detail);
  };

  private onCopied = (e: CustomEvent) => {
    e.stopPropagation();
    this.emit('copied', e.detail);
  };

  private get actions(): ScheduleActions | null {
    return this.renderRoot.querySelector('schedule-actions');
  }

  private disabledWhy(s: Schedule, flag: 'edit' | 'run' | 'copy' | 'delete' | 'toggle'): string {
    if (s.can[flag]) return '';
    return s.read_only?.reasons[0]?.message ?? tr('אין הרשאה לפעולה זו.');
  }


  private renderBody(s: Schedule) {
    const upcoming = s.upcoming.slice(0, 5);
    const readOnly = s.read_only?.reasons ?? [];
    const period = periodLabel(s);
    return html`<div class="stack" data-drawer-detail>
      ${readOnly.length ? html`<div class="banner info" data-drawer-readonly>${aIcon(s.sensitive ? 'lock' : 'eye')}<div>${readOnly[0].message}</div></div>` : nothing}
      ${this.conflict ? html`<div class="banner bad" role="alert" data-drawer-conflict>${aIcon('warning')}<div><b>${tr('התזמון שונה במקום אחר')}</b><small>${tr('מוצגת הגרסה העדכנית')}</small></div></div>` : nothing}
      ${s.warnings.map((w) => html`<div class="banner warn" data-drawer-warning>${aIcon('warning')}<div>${w.message}</div></div>`)}
      ${this.note ? html`<div class=${`banner ${this.note.tone === 'error' ? 'bad' : 'info'}`} role="status" data-drawer-status>${aIcon(this.note.tone === 'error' ? 'warning' : 'check')}<div>${this.note.text}</div></div>` : nothing}
      <div class="swrow"><span>${tr('פעיל')}</span>${s.can.toggle
        ? html`<sw-toggle .checked=${live(s.enabled)} label=${tr('פעיל')} labelHidden data-drawer-toggle @change=${switchPress(s.enabled, () => void this.actions?.enable(s, !s.enabled))}></sw-toggle>`
        : html`<span class=${`chip ${s.enabled ? 'ok' : ''}`} data-drawer-toggle-state title=${this.disabledWhy(s, 'toggle')}>${s.enabled ? tr('פעיל') : tr('מושבת')}</span>`}</div>
      <section class="sect" data-section="when">
        <h4>${aIcon('clock')}${tr('מתי')}</h4>
        <sw-schedule-bar .slots=${s.slots} .target=${s.target ?? null} .sun=${isApi() ? null : DEMO_SUN}></sw-schedule-bar>
        <div class="chips">
          <sw-day-chips .days=${s.days}></sw-day-chips>
          ${period ? html`<span class="chip info" data-period>${aIcon('calendar')}${period}</span>` : nothing}
          <schedule-condition-chip .conditions=${s.conditions}></schedule-condition-chip>
          <sw-schedule-markers .sensitive=${s.sensitive} .lowering=${s.lowering}></sw-schedule-markers>
        </div>
      </section>
      ${s.target
        ? html`<section class="sect" data-section="target"><h4>${aIcon('layers')}${tr('התקנים')}</h4>
            <schedule-target-section readonly .places=${s.target.places} .kinds=${s.target.kinds} .now=${this.targetNow} ?failed=${this.targetFailed} .by=${this.targetNow ? rightsText(this.targetNow.saved_by, isMine(this.targetNow.saved_by)) : ''}
              @retry=${() => { this.targetFor = ''; void this.loadTarget(); }}></schedule-target-section></section>`
        : nothing}
      <section class="sect" data-section="slots">
        <h4>${aIcon('play')}${tr('משבצות')} <span class="num">${s.slots.length}</span></h4>
        <div class="stack" style="gap:8px" data-drawer-slots>
          ${s.slots.map(
            (sl) => html`<div class=${sl.supported ? 'blk slot' : 'blk slot bad'} data-slot-row=${sl.index}>
              <span class="w">${windowText(sl)}</span>
              <span class="acts">${slotChips(sl, s).map(
                (c) => html`<span class="act"><i style=${`--c:${toneColor(c.tone)}`}></i><span>${c.label}<small>${c.devices.join(', ')}</small></span></span>`,
              )}${placeUnknown(s) ? nothing : sl.unsupported.map((u) => html`<small class="bad-note">${u.message}</small>`)}</span>
            </div>`,
          )}
        </div>
      </section>
      ${s.conditions.items.length
        ? html`<section class="sect" data-section="conditions"><h4>${aIcon('help')}${tr('תנאים')}${s.conditions.items.length > 1 ? (s.conditions.type === 'and' ? ` · ${tr('כולם')}` : ` · ${tr('אחד מהם')}`) : ''}</h4>
            <div class="stack" style="gap:8px" data-drawer-conditions>${s.conditions.items.map((c) => conditionLine(c))}${s.conditions.track ? html`<small class="muted">${tr('ממשיך לבדוק עד סוף החלון')}</small>` : nothing}</div></section>`
        : nothing}
      <section class="sect" data-section="upcoming">
        <h4>${aIcon('calendar')}${tr('ההרצות הבאות')}</h4>
        <div class="stack" style="gap:6px" data-drawer-upcoming>
          ${upcoming.length
            ? upcoming.map((u) => html`<div class="li"><span>${s.slots[u.slot_index] ? slotChips(s.slots[u.slot_index], s).map((c) => `${c.label} · ${c.devices.join(', ')}`).join(' | ') : ''}</span><span>${whenLabel(u.at)}${s.conditions.items.length ? ` · ${tr('בתנאי')}` : ''}</span></div>`)
            : html`<div class="li"><span class="muted">${nextRunText(s)}</span></div>`}
        </div>
      </section>
      <section class="sect" data-section="runs">
        <h4>${aIcon('history')}${tr('הרצות אחרונות')}</h4>
        <div class="stack" style="gap:6px" data-drawer-runs>
          ${s.target && this.targetNow ? this.targetRuns(this.targetNow) : this.runs === null
            ? html`<div class="li"><span class="muted">${tr('טוען…')}</span></div>`
            : this.runs.length
              ? this.runs.map((r) => html`<div class="li"><span>${whenLabel(r.started_at)}${r.via === 'run_now' ? ` · ${tr('הרצה ידנית')}` : ''}</span><span class="what">${r.detail.not_done ? notDoneText(r.detail.not_done) : RESULT_LABEL[r.result]}</span></div>`)
              : html`<div class="li"><span class="muted">${tr('אין הרצות')}</span></div>`}
        </div>
      </section>
      ${s.tags.length ? html`<div class="chips">${s.tags.map((t) => html`<span class="chip">${aIcon('list')}${t}</span>`)}</div>` : nothing}
      ${s.owner || s.updated_at ? html`<div class="by">${s.owner ? tr('עודכן על ידי {name}', { name: s.owner.display_name }) : tr('נוצר מחוץ למערכת')}${s.updated_at ? ` · ${whenLabel(s.updated_at)}` : ''}</div>` : nothing}
    </div>`;
  }

  /** The footer: the automation drawer's buttons (עריכה first, primary); a control the caller may not use stays, disabled with the reason. */
  private footer(s: Schedule) {
    return html`<div class="foot2" slot="footer">
      <button type="button" class="btn primary" data-drawer-edit ?disabled=${!s.can.edit} title=${this.disabledWhy(s, 'edit')} @click=${() => this.emit('edit', { id: s.id })}>${aIcon('edit')}${tr('עריכה')}</button>
      <button type="button" class="btn" data-drawer-run ?disabled=${!s.can.run} title=${this.disabledWhy(s, 'run')} @click=${() => this.actions?.run(s)}>${aIcon('play')}${tr('הרץ עכשיו')}</button>
      <button type="button" class="btn quiet" data-drawer-copy ?disabled=${!s.can.copy} title=${this.disabledWhy(s, 'copy')} @click=${() => this.actions?.copy(s)}>${aIcon('copy')}${tr('שכפול')}</button>
      <button type="button" class="btn quiet dz" data-drawer-delete ?disabled=${!s.can.delete} title=${this.disabledWhy(s, 'delete')} @click=${() => this.actions?.askDelete(s)}>${aIcon('trash')}${tr('מחיקה')}</button>
    </div>`;
  }

  render() {
    const s = this.schedule;
    return html`<sw-drawer modal ?open=${this.open} heading=${s?.display_name ?? tr('תזמון')} subheading=${s ? devicesLine(s) : ''} @close=${(e: Event) => {
      // the drawer's own close only: a nested confirmation's `close` stops at its dialog
      if (e.target !== e.currentTarget) return;
      e.stopPropagation();
      this.emit('drawer-close');
    }}>
      ${s
        ? html`${this.renderBody(s)}
            <schedule-actions .status=${this.status} @result=${this.onResult} @changed=${this.onChanged} @deleted=${this.onDeleted} @copied=${this.onCopied}></schedule-actions>
            ${this.footer(s)}`
        : this.missing
          ? html`<div class="statebox" data-drawer-missing>${aIcon('search', 30)}<b>${tr('התזמון לא נמצא')}</b></div>`
          : html`<div class="stack" data-drawer-state="loading" aria-busy="true"><span class="skl" style="block-size:52px"></span><span class="skl" style="block-size:96px"></span><span class="skl" style="block-size:52px"></span></div>`}
    </sw-drawer>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'schedule-actions': ScheduleActions;
    'schedule-drawer': ScheduleDrawer;
  }
}
