import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { toggled } from '../components/sw-toggle';
import { settingsLadderStyles } from '../styles/settings';
import '../components/sw-page';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import '../components/sw-card';
import '../components/sw-badge';
import '../components/sw-button';
import '../components/sw-icon';
import '../components/sw-state-panel';
import '../components/sw-dialog';
import '../components/update-run';
import '../components/restarts-card';
import { describeError } from '../api/client';
import { patchSettings } from '../api/media';
import { invalidateSettings } from '../api/prefs';
import { t, uiLang } from '../i18n/he';
import { applyUpdate, classifyRunError, newIdempotencyKey, runFailureRequestText, type RunView } from '../api/system-update-runs';
import { productSettings } from '../api/prefs';
import { can, isApi } from '../api/session';
import {
  INTERVAL_CHOICES, checkForUpdate, classifyCheckError, getUpdateState, intervalLabel, resultLabel, setUpdateInterval,
  type CheckFailure, type UpdateNote, type UpdateState,
} from '../api/system-update';
import { noteView, splitNotes, type NoteLang } from './system-update-notes';
import { notifyUpdateState } from '../shell/update-marker';
import { dayText, dayTimeText } from '../api/day-format';
import { tr } from '../i18n/msg/system-b';

/**
 * הגדרות › עדכונים (CR-021 S2, installation scope, `system.update`: system administrators). The installed and the latest
 * version, the last check (time and result), "בדוק אם יש עדכון" (the store reload first, then the read), the automatic
 * check interval (כבוי / 1 / 3 / 6 / 12 / 24 hours) and the "מה חדש" card.
 * WHATS-NEW-2640: the card is filled from the add-on's bundled CHANGELOG (services/whats_new.py, no network): the running version's
 * own entry always, and while an update exists the newer versions the bundle carries (normally none: their details show after the
 * update) above "עדכן". The reader's language, else the other one; long lists fold behind "עוד" (system-update-notes.ts).
 * CR-021 S3: "עדכן" (a plain confirmation with a backup choice) starts a run; the run's status screen replaces the cards until its
 * outcome is closed, and is resumed after a reload (the open run from the state, or the run id kept in sessionStorage); the
 * "הפעלות מחדש" card restarts Arx or the platform. Only the class of a failure is worded here; the infrastructure's own answer never is.
 */
const RUN_KEY = 'sw.update.run';

function storedRun(): string {
  try {
    return sessionStorage.getItem(RUN_KEY) ?? '';
  } catch {
    return '';
  }
}
function keepRun(id: string): void {
  try {
    if (id) sessionStorage.setItem(RUN_KEY, id);
    else sessionStorage.removeItem(RUN_KEY);
  } catch {
    /* no storage: the open run still comes from the state */
  }
}

/** The one-time manual step while the add-on's role is still the default (CR-021 section 4; text only). */
const MANUAL_STEPS = [
  tr('בתשתית המערכת: הגדרות ‹ תוספים ‹ SmplWise Arx ‹ בדיקת עדכונים.'),
  tr('סמנו "גיבוי לפני העדכון" ולחצו על עדכון. ההתקנה נמשכת כמה דקות.'),
  tr('חזרו לכאן ולחצו "בדוק אם יש עדכון". מכאן והלאה העדכונים יתבצעו מתוך Arx.'),
];

@customElement('system-update')
export class SystemUpdate extends LitElement {
  @state() private data: UpdateState | null = null;
  @state() private loadError = '';
  @state() private checking = false;
  @state() private failure: CheckFailure | null = null;
  /** The last manual check ran without the store reload (the infrastructure refused it, the read worked). */
  @state() private degraded = false;
  @state() private savingInterval = false;
  @state() private intervalError = '';
  @state() private tz = 'Asia/Jerusalem';
  /** CR-021 S3: the run the status screen follows ('' = none) and what the caller already knew about it. */
  @state() private runId = '';
  @state() private runHint: Partial<RunView> | null = null;
  @state() private confirmOpen = false;
  @state() private backup = true;
  @state() private applying = false;
  @state() private applyError = '';
  @state() private manualOpen = false;
  /** 2.4.4: the self-update switch (`update.apply_enabled`) is being saved / its last error. */
  @state() private switchSaving = false;
  @state() private switchError = '';
  /** WHATS-NEW-2640: the versions whose "What's new" list is unfolded. */
  @state() private openNotes: ReadonlySet<string> = new Set();
  private applyKey = '';

  static styles = [settingsLadderStyles, css`
    :host {
      display: block;
    }
    .rows {
      display: grid;
    }
    /* R5-SYSTEM-297: a fact row is a well (surface-2) with a 17/700 value in the heading ink */
    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      padding: 12px 14px;
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
      min-inline-size: 0;
    }
    .row + .row {
      margin-block-start: 6px;
    }
    .lbl {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-medium);
    }
    .val {
      font-size: var(--sw-fs-xl);
      font-weight: var(--sw-fw-bold);
      letter-spacing: -0.01em;
      color: var(--sw-heading, var(--sw-text));
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    .ver {
      direction: ltr;
      unicode-bidi: isolate;
      font-variant-numeric: tabular-nums;
    }
    .col {
      display: grid;
      gap: 12px;
    }
    /* status as a filled field, not a coloured word */
    .status {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-block-size: 30px;
      padding: 2px 12px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-bold);
    }
    .status.up {
      background: var(--sw-success-soft);
      color: var(--sw-success-text);
    }
    .status.avail {
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
    }
    .msg {
      margin: 0;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .msg.err {
      color: var(--sw-danger);
    }
    .foot {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      margin-block-start: 12px;
    }
    /* SEG-MODULE-LOOK-2480 (owner Q5 / Q6, 22.11): the update page's keys are sw-segmented in its default, the module look - 28 px on
       a desktop like every settings page, 44 px under a finger on a phone (the page's own 44 px desktop key went) */
    /* WHATS-NEW-2640: one version's entry of the "What's new" card - version, date, summary, grouped lines, "עוד" */
    .note {
      display: grid;
      gap: 0.5rem;
      min-inline-size: 0;
    }
    .note + .note,
    .apply + .note,
    .foot + .note,
    .msg + .note {
      margin-block-start: 0.875rem;
      padding-block-start: 0.875rem;
      border-block-start: thin solid var(--sw-border);
    }
    .note-head {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
    .note h4 {
      margin: 0;
      font-size: var(--sw-fs-lg);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading, var(--sw-text));
    }
    .note .day {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-3);
      font-variant-numeric: tabular-nums;
    }
    .note .sum {
      margin: 0;
      font-size: var(--sw-fs-md);
      line-height: 1.55;
      color: var(--sw-text);
      overflow-wrap: anywhere;
    }
    .grp h5 {
      margin: 0 0 0.25rem;
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text-3);
    }
    .grp ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 0.375rem;
    }
    .grp li {
      position: relative;
      padding-inline-start: 1rem;
      font-size: var(--sw-fs-sm);
      line-height: 1.5;
      color: var(--sw-text-2);
      overflow-wrap: anywhere;
    }
    .grp li::before {
      content: '';
      position: absolute;
      inset-inline-start: 0.25rem;
      inset-block-start: 0.6em;
      inline-size: 0.3rem;
      block-size: 0.3rem;
      border-radius: var(--sw-r-pill);
      background: var(--sw-text-3);
    }
    .grp li .topic {
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text);
    }
    .note-foot {
      display: flex;
    }
    .note .txt {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .apply {
      display: grid;
      gap: 8px;
      margin-block-start: 12px;
    }
    ol.how {
      margin: 0;
      padding-inline-start: 22px;
      display: grid;
      gap: 6px;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    /* the backup row is one 44 px target: a press on the row flips its switch (HAND-SWITCH-2480: was a drawn check box) */
    .chk {
      position: relative;
      display: flex;
      align-items: center;
      gap: 10px;
      min-block-size: 44px;
      cursor: pointer;
      font-size: var(--sw-fs-md);
    }
    /* touch layouts: every button of this screen is a 44 px target (the inner button stretches to the host) */
    @media (max-width: 1100px) {
      sw-button {
        min-block-size: 44px;
      }
    }
  `];

  connectedCallback() {
    super.connectedCallback();
    if (this.notHolder()) return; // CR-021 S3: the page offers nothing (and asks nothing) without system.update
    void this.load();
    void productSettings()
      .then((s) => (this.tz = (s['time.zone'] as string | undefined) ?? this.tz))
      .catch(() => undefined);
  }

  private async load() {
    this.loadError = '';
    try {
      const d = await getUpdateState();
      this.data = d;
      notifyUpdateState(d.update_available, d.requires_platform_restart === true);
      const open = d.run?.run_id ?? d.run?.id ?? '';
      if (open && !this.runId) {
        this.runId = open;
        keepRun(open);
      } else if (!this.runId && storedRun()) {
        this.runId = storedRun(); // a reload: the status screen shows the outcome of the run this tab started
      }
    } catch (err) {
      this.loadError = describeError(err);
    }
  }

  private openConfirm() {
    this.backup = true;
    this.applyError = '';
    this.applyKey = newIdempotencyKey();
    this.confirmOpen = true;
  }

  private async confirmApply() {
    const target = this.data?.latest;
    if (this.applying || !target) return;
    this.applying = true;
    this.applyError = '';
    try {
      const run = await applyUpdate({ target_version: target, backup: this.backup, idempotency_key: this.applyKey });
      this.confirmOpen = false;
      this.startRun(run);
    } catch (err) {
      const f = classifyRunError(err);
      this.applyError = runFailureRequestText(f, 'update');
      if (f.kind === 'not_available' || f.kind === 'version_mismatch' || f.kind === 'in_progress') void this.load();
    } finally {
      this.applying = false;
    }
  }

  private startRun(run: RunView) {
    this.runHint = run;
    this.runId = run.run_id;
    keepRun(run.run_id);
  }

  private endRun() {
    this.runId = '';
    this.runHint = null;
    keepRun('');
    void this.load();
  }

  private async check() {
    if (this.checking) return;
    this.checking = true;
    this.failure = null;
    this.degraded = false;
    try {
      const r = await checkForUpdate();
      this.degraded = !r.refreshed || r.check_result === 'refresh_failed_read_ok';
      this.data = { ...(this.data ?? { update_available: false }), installed: r.installed, latest: r.latest, update_available: r.update_available, checked_at: r.checked_at, check_result: r.check_result, permitted: 'yes' };
      notifyUpdateState(r.update_available);
    } catch (err) {
      this.failure = classifyCheckError(err);
      // the server records a failed check too (time and result): read it back, quietly
      void getUpdateState().then((d) => (this.data = d)).catch(() => undefined);
    } finally {
      this.checking = false;
    }
  }

  private async pickInterval(h: number) {
    if (this.savingInterval || !this.data || this.data.interval_hours === h) return;
    this.savingInterval = true;
    this.intervalError = '';
    try {
      const r = await setUpdateInterval(h);
      this.data = { ...this.data, interval_hours: r.interval_hours };
    } catch (err) {
      this.intervalError = describeError(err);
    } finally {
      this.savingInterval = false;
    }
  }

  /** 2.4.4: the self-update switch lives in the product settings (system.configure), never behind the update path itself. */
  private async setApplyEnabled(on: boolean) {
    if (this.switchSaving || !this.data) return;
    this.switchSaving = true;
    this.switchError = '';
    try {
      const r = await patchSettings({ 'update.apply_enabled': on ? 'true' : 'false' });
      invalidateSettings();
      this.data = { ...this.data, apply_enabled: r.settings['update.apply_enabled'] !== 'false' };
    } catch (err) {
      this.switchError = describeError(err);
    } finally {
      this.switchSaving = false;
    }
  }

  private renderSwitch(d: UpdateState) {
    const on = d.apply_enabled !== false;
    const canSet = !isApi() || can('system.configure');
    return html`<sw-card heading=${t('selfUpdate.heading')} data-update-switch-card>
      <div class="row">
        <span class="lbl" id="sw-update-switch-lbl">${t('selfUpdate.switchLabel')}</span>
        <sw-segmented label=${t('selfUpdate.switchLabel')} data-update-switch data-on=${on ? 'true' : 'false'} value=${on ? 'on' : 'off'} ?disabled=${!canSet || this.switchSaving}
          @change=${(e: CustomEvent<SegmentedChange>) => { const v = e.detail.value === 'on'; if (on !== v) void this.setApplyEnabled(v); }}
          .options=${([true, false] as const).map((v) => ({ value: v ? 'on' : 'off', label: v ? t('selfUpdate.on') : t('selfUpdate.off'), attrs: { 'data-update-switch-option': v ? 'on' : 'off' } }))}></sw-segmented>
      </div>
      <p class="msg" data-update-switch-hint>${t('selfUpdate.switchHint')}</p>
      ${canSet ? nothing : html`<p class="msg" data-update-switch-ro>${t('selfUpdate.needsConfigure')}</p>`}
      ${this.switchError ? html`<p class="msg err" role="alert" data-update-switch-error>${this.switchError}</p>` : nothing}
    </sw-card>`;
  }

  private when(iso: string | null | undefined): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return dayTimeText(d, { timeZone: this.tz });
  }

  private failureText(f: CheckFailure): string {
    switch (f.kind) {
      case 'rate_limited':
        return f.wait ? tr('הבדיקה בוצעה זה עתה. נסו שוב בעוד {n} שניות.', { n: f.wait }) : tr('הבדיקה בוצעה זה עתה. נסו שוב בעוד רגע.');
      case 'not_permitted':
        return tr('חסרה הרשאה בתשתית המערכת, ולכן אי אפשר לבדוק עדכונים.');
      case 'unreachable':
        return tr('תשתית המערכת אינה זמינה כרגע.');
      default:
        return f.message || tr('הבדיקה נכשלה. נסו שוב.');
    }
  }

  private renderStatus(d: UpdateState) {
    if (!d.checked_at) return html`<span class="status" data-update-status="never">${tr('טרם בוצעה בדיקה')}</span>`;
    if (d.update_available) return html`<span class="status avail" data-update-status="available"><sw-icon name="info" size=${16}></sw-icon>${tr('יש גרסה חדשה')}</span>`;
    if (d.check_result === 'not_permitted') return html`<span class="status" data-update-status="not-permitted">${tr('אין הרשאה לבדוק')}</span>`;
    if (d.check_result === 'unreachable' || d.check_result === 'error') return html`<span class="status" data-update-status="failed">${tr('לא ניתן לבדוק')}</span>`;
    return html`<span class="status up" data-update-status="current"><sw-icon name="check" size=${16}></sw-icon>${tr('הגרסה מעודכנת')}</span>`;
  }

  /** WHATS-NEW-2640: "מה חדש" - while an update exists, the bundled newer entries (or the line saying their details come with the
   * update) and "עדכן"; always the running version's own entry. No card when there is neither. */
  private renderNotes(d: UpdateState) {
    const { newer, own } = splitNotes(d.notes);
    if (!d.update_available && !own) return nothing;
    const latest = d.latest ?? '';
    const covered = newer.some((n) => n.version === latest);
    const mode = d.update_available ? 'update' : 'installed';
    return html`<sw-card heading=${d.update_available ? tr('מה חדש') : tr('מה חדש בגרסה הזו')} data-update-notes data-update-notes-mode=${mode}>
      ${d.update_available
        ? html`${newer.map((n) => this.renderNote(n))}
            ${covered ? nothing : html`<p class="msg" data-update-notes-empty>${latest ? tr('הפירוט של גרסה {v} יוצג כאן אחרי העדכון.', { v: latest }) : tr('אין פירוט זמין')}</p>`}
            ${this.renderApply(d)}`
        : nothing}
      ${own ? this.renderNote(own) : nothing}
    </sw-card>`;
  }

  private kindLabel = (kind: string): string => {
    switch (kind) {
      case 'new':
        return tr('חדש');
      case 'improved':
        return tr('שופר');
      case 'fixed':
        return tr('תוקן');
      case 'changed':
        return tr('השתנה');
      case 'security':
        return tr('אבטחה');
      default:
        return '';
    }
  };

  private toggleNote(version: string) {
    const next = new Set(this.openNotes);
    if (next.has(version)) next.delete(version);
    else next.add(version);
    this.openNotes = next;
  }

  /** One version: the version and its day, the summary, the lines grouped by kind (folded behind "עוד"), the platform-restart line.
   * Every text is plain text in its own language and direction, isolated inside a line that keeps the page's direction: an English
   * line in the Hebrew page reads left to right but keeps its bullet and its edge on the right, like its neighbours. */
  private renderNote(n: UpdateNote) {
    const lang: NoteLang = uiLang();
    const open = this.openNotes.has(n.version);
    const v = noteView(n, lang, open, this.kindLabel);
    const day = v.date ? dayText(v.date, { lang }) : '';
    const dir = (l: NoteLang) => (l === 'he' ? 'rtl' : 'ltr');
    return html`<section class="note" data-update-note data-version=${v.version} data-installed=${v.installed ? 'true' : 'false'}>
      <div class="note-head">
        <h4 class="ver">${v.version}</h4>
        ${v.installed ? html`<sw-badge kind="neutral" label=${tr('מותקנת')} data-update-note-installed></sw-badge>` : nothing}
        ${day ? html`<span class="day" data-update-note-date>${day}</span>` : nothing}
      </div>
      ${v.summary
        ? html`<p class="sum" data-update-note-summary data-lang=${v.summary.lang}><span lang=${v.summary.lang} dir=${dir(v.summary.lang)}>${v.summary.text}</span></p>`
        : nothing}
      ${v.groups.map(
        (g) => html`<div class="grp" data-update-note-group=${g.kind}>
          ${g.label ? html`<h5>${g.label}</h5>` : nothing}
          <ul>
            ${g.items.map(
              (it) =>
                html`<li data-update-note-item data-lang=${it.lang}><span lang=${it.lang} dir=${dir(it.lang)}>${it.topic ? html`<span class="topic">${it.topic}:</span> ` : nothing}${it.rest}</span></li>`,
            )}
          </ul>
        </div>`,
      )}
      ${open && v.more ? html`<p class="msg" data-update-note-more-server>${tr('ועוד {n} שינויים שלא מוצגים כאן.', { n: v.more })}</p>` : nothing}
      ${v.folds
        ? html`<div class="note-foot"><sw-button size="sm" variant="ghost" data-update-note-toggle aria-expanded=${open ? 'true' : 'false'} @click=${() => this.toggleNote(v.version)}>${open ? tr('פחות') : tr('עוד ({n})', { n: v.hidden })}</sw-button></div>`
        : nothing}
      ${v.restart ? html`<div class="txt" data-update-note-restart>${tr('דורש הפעלה מחדש של תשתית המערכת')}</div>` : nothing}
    </section>`;
  }

  /** "עדכן" - or, while the add-on's role is still the default, the one-time manual step instead of a button that cannot work. */
  private renderApply(d: UpdateState) {
    const blocked = d.permitted === 'no' || this.failure?.kind === 'not_permitted' || (!this.failure && d.check_result === 'not_permitted');
    if (blocked) {
      return html`<div class="apply" data-update-blocked>
        <p class="msg err">${tr('ל-Arx אין הרשאה לעדכן את עצמו. נדרש שינוי חד-פעמי בהגדרות ההתקנה.')}</p>
        <div class="foot"><sw-button size="sm" data-update-manual-open aria-expanded=${this.manualOpen ? 'true' : 'false'} @click=${() => (this.manualOpen = !this.manualOpen)}>${tr('הוראות')}</sw-button></div>
        ${this.manualOpen ? html`<ol class="how" data-update-manual>${MANUAL_STEPS.map((s) => html`<li>${s}</li>`)}</ol>` : nothing}
      </div>`;
    }
    if (d.apply_enabled === false) {
      // 2.4.4: switched off by an administrator - no button that cannot work; the manual path stays described
      return html`<div class="apply" data-update-disabled><p class="msg" role="status">${t('selfUpdate.disabledNotice')}</p></div>`;
    }
    return html`<div class="foot"><sw-button variant="primary" icon="download" data-update-apply @click=${() => this.openConfirm()}>${tr('עדכן')}</sw-button></div>`;
  }

  private renderConfirm(d: UpdateState) {
    return html`<sw-dialog ?open=${this.confirmOpen} ?locked=${this.applying} heading=${tr('לעדכן את SmplWise Arx?')} data-update-dialog @close=${() => (this.confirmOpen = false)}>
      <div class="col">
        <div class="msg ver-line" data-update-dialog-versions>${tr('מגרסה')} <span class="ver">${d.installed ?? '—'}</span> ${tr('לגרסה')} <span class="ver">${d.latest ?? '—'}</span></div>
        <div class="msg">${tr('המערכת לא תהיה זמינה כמה דקות')}</div>
        <label class="chk"><sw-toggle size="sm" labelHidden in-label label=${tr('צור גיבוי לפני העדכון')} data-update-backup .checked=${this.backup} ?disabled=${this.applying} @change=${(e: Event) => (this.backup = toggled(e))}></sw-toggle><span>${tr('צור גיבוי לפני העדכון')}</span></label>
        ${this.applyError ? html`<p class="msg err" role="alert" data-update-apply-error>${this.applyError}</p>` : nothing}
      </div>
      <div slot="footer">
        <sw-button variant="primary" data-update-confirm ?disabled=${this.applying} @click=${() => void this.confirmApply()}>${tr('עדכן עכשיו')}</sw-button>
        <sw-button variant="ghost" data-update-cancel ?disabled=${this.applying} @click=${() => (this.confirmOpen = false)}>${tr('ביטול')}</sw-button>
      </div>
    </sw-dialog>`;
  }

  private notHolder(): boolean {
    return isApi() && !can('system.update');
  }

  render() {
    if (this.notHolder()) {
      return html`<sw-page crumbs=${tr('הגדרות')} heading=${tr('עדכונים')}><sw-state-panel state="forbidden" data-update-forbidden></sw-state-panel></sw-page>`;
    }
    const d = this.data;
    if (!d) {
      return html`<sw-page crumbs=${tr('הגדרות')} heading=${tr('עדכונים')}>
        ${this.loadError
          ? html`<sw-state-panel state="error" heading=${tr('לא ניתן לטעון את מצב העדכונים')} hint=${this.loadError} actionLabel=${tr('נסו שוב')} data-update-load-error @action=${() => void this.load()}></sw-state-panel>`
          : html`<sw-state-panel state="loading" data-update-loading></sw-state-panel>`}
      </sw-page>`;
    }
    if (this.runId) {
      return html`<sw-page crumbs=${tr('הגדרות')} heading=${tr('עדכונים')}>
        <div class="col" data-system-update data-update-run-page>
          <sw-update-run .runId=${this.runId} .initial=${this.runHint} @run-dismiss=${() => this.endRun()}></sw-update-run>
        </div>
      </sw-page>`;
    }
    const interval = d.interval_hours ?? 6;
    const notPermitted = this.failure?.kind === 'not_permitted' || (!this.failure && d.check_result === 'not_permitted');
    const last = d.checked_at ? `${this.when(d.checked_at)} · ${resultLabel(d.check_result, d.update_available)}` : tr('טרם בוצעה בדיקה');
    return html`<sw-page crumbs=${tr('הגדרות')} heading=${tr('עדכונים')}>
      <div class="col" data-system-update>
        <sw-card heading=${tr('גרסה')}>
          <div class="rows">
            <div class="row"><span class="lbl">${tr('גרסה מותקנת')}</span><span class="val ver" data-update-installed>${d.installed ?? '—'}</span></div>
            <div class="row"><span class="lbl">${tr('הגרסה האחרונה')}</span><span class="val ver" data-update-latest>${d.latest ?? '—'}</span></div>
            <div class="row"><span class="lbl">${tr('בדיקה אחרונה')}</span><span class="val" data-update-last>${last}</span></div>
            <div class="row">${this.renderStatus(d)}</div>
          </div>
          <div class="foot">
            <sw-button variant="primary" size="sm" icon="refresh" data-update-check ?disabled=${this.checking} @click=${() => void this.check()}>${this.checking ? tr('בודק…') : tr('בדוק אם יש עדכון')}</sw-button>
          </div>
          ${this.failure
            ? html`<p class="msg err" role="alert" data-update-failure=${this.failure.kind}>${this.failureText(this.failure)}</p>`
            : notPermitted
              ? html`<p class="msg err" data-update-failure="not_permitted">${this.failureText({ kind: 'not_permitted' })}</p>`
              : this.degraded
                ? html`<p class="msg" role="status" data-update-degraded>${tr('הרשימה לא רועננה, והבדיקה נעשתה לפי המצב הנוכחי. ייתכן שגרסה חדשה עוד לא מופיעה.')}</p>`
                : nothing}
        </sw-card>
        <sw-card heading=${tr('בדיקה אוטומטית')} data-update-interval-card>
          <sw-segmented label=${tr('תדירות בדיקה אוטומטית')} data-update-interval value=${String(interval)} ?disabled=${this.savingInterval}
            @change=${(e: CustomEvent<SegmentedChange>) => { const h = INTERVAL_CHOICES.find((x) => String(x) === e.detail.value); if (h !== undefined) void this.pickInterval(h); }}
            .options=${INTERVAL_CHOICES.map((h) => ({ value: String(h), label: intervalLabel(h), attrs: { 'data-update-interval-option': String(h) } }))}></sw-segmented>
          ${this.intervalError ? html`<p class="msg err" role="alert" data-update-interval-error>${this.intervalError}</p>` : nothing}
        </sw-card>
        ${this.renderSwitch(d)}
        ${this.renderNotes(d)}
        <sw-restarts-card ?required=${d.requires_platform_restart === true} .reasons=${d.platform_restart_reasons ?? []} @run-started=${(e: CustomEvent<RunView>) => this.startRun(e.detail)}></sw-restarts-card>
      </div>
      ${this.renderConfirm(d)}
    </sw-page>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'system-update': SystemUpdate;
  }
}
