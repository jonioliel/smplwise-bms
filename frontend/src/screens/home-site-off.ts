import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import '../components/sw-dialog';
import '../components/sw-button';
import '../components/sw-icon';
import { ApiError, describeError } from '../api/client';
import { isApi } from '../api/session';
import { Latest } from '../api/latest';
import { BULK_KIND_LABEL, followBulk, previewBulk, runBulk, type BulkKind, type BulkPreview, type BulkRecord } from '../api/device-bulk';
import type { BulkTarget } from '../api/home-site';
import { ltrNum } from '../i18n/bidi';
import { tr } from '../i18n/msg/screens';
import { SiteRunError, siteFailNote, siteOffHeadline, startSiteRuns } from './site-off-run';
import { announce } from '../components/announcer';

/** FIX-MH5-2573 (fifth deep review, MH4-01 remainder): a run's follow-up (the status polling) that failed after the dialog was closed. The
 * runs went on at the server - nothing was lost - but the person was never told; the next opening of the dialog says it (amber: whether
 * every device turned off is not known). One note, kept for this page's life. */
let missedFollow: string | null = null;

/** The note of a follow-up that failed after the close, once (the next opening shows it). */
export function takeMissedFollow(): string | null {
  const m = missedFollow;
  missedFollow = null;
  return m;
}

/** One building of the dialog: its requests (api/home-site.ts bulkTargets) and the tree's hint of what is on. */
export interface SiteOffBuilding {
  id: string;
  name: string;
  shared: boolean;
  targets: BulkTarget[];
  lightsOn: number;
  activeOn: number;
}

type Phase = 'closed' | 'pick' | 'loading' | 'confirm' | 'nothing' | 'running' | 'result' | 'error';

/**
 * MULTIBUILDING-HOME-2330: "כבה הכל" on a site of several buildings. In a building it names the building; at the site level it is only
 * this dialog: the buildings with a check each ("משותף" unchecked by default - home.screen.site_off_shared), then the server's previews
 * and a STRONG confirmation (a second step with the exact count, and for more than one building an explicit "I confirm" check).
 *
 * It never sends anything of its own: every request is the existing safe bulk path (api/device-bulk.ts) - one preview per platform floor /
 * area of the chosen buildings (the server decides the entity set and the permission), then `runBulk` with that preview's digest, only
 * from the confirm button. The building-wide server scope (= the whole installation) is never used here.
 */
@customElement('home-site-off')
export class HomeSiteOff extends LitElement {
  @state() private phase: Phase = 'closed';
  @state() private kind: BulkKind = 'all_off';
  @state() private buildings: SiteOffBuilding[] = [];
  @state() private checked: Record<string, boolean> = {};
  @state() private single = false;
  @state() private ack = false;
  @state() private previews: { b: string; p: BulkPreview }[] = [];
  @state() private records: BulkRecord[] = [];
  @state() private error = '';
  /** MH2-02: a later building's request failed after earlier buildings' runs were started: what was and was not sent. */
  @state() private failNote = '';
  /** FIX-MH3-2571 (MH3-02): the failing building's request got no answer - the note / the error is amber, not a failure. */
  @state() private unknown = false;
  /** FIX-MH3-2571 (fourth review MH4-01): the page itself is still sending the buildings' requests, one after another (`i` answered of
   * `n`). Until the last one was answered the dialog cannot be closed and does not say "the action continues on the server": a closed
   * page would not send the rest, and a later building's failure would go unseen. */
  @state() private sending: { i: number; n: number } | null = null;
  /** FIX-MH5-2573 (MH4-01 remainder): the earlier run's follow-up failed after its dialog was closed - shown on this opening. */
  @state() private missed = '';
  /** Every run still being followed (a run left behind by a close goes on until it ends); all stop when the dialog leaves the page. */
  private follows = new Set<{ stopped: boolean }>();
  /** FIX-MH3-2571 (MH3-03, the single dialog's SCR-19 rule): the run this dialog still shows. Closing it while it runs, or opening it again,
   * makes the earlier run stale: that run goes on (on the server, and here only to tell the screen to reload), but it never rewrites or
   * reopens the dialog. */
  private runs = new Latest();

  static styles = css`
    .lead {
      margin: 0 0 6px;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-base);
    }
    .list {
      display: flex;
      flex-direction: column;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .list li + li {
      border-block-start: 1px solid var(--sw-border);
    }
    label.b {
      display: flex;
      align-items: center;
      gap: 10px;
      min-block-size: 44px;
      cursor: pointer;
      font-size: var(--sw-fs-base);
      color: var(--sw-text);
    }
    label.b input {
      inline-size: 18px;
      block-size: 18px;
      accent-color: var(--sw-accent);
    }
    label.b.shared .nm {
      color: var(--sw-shared-text);
    }
    label.b.shared input {
      accent-color: var(--sw-shared);
    }
    .nm {
      font-weight: var(--sw-fw-semibold);
    }
    .hint {
      margin-inline-start: auto;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      font-variant-numeric: tabular-nums;
    }
    .note {
      margin-block-start: 10px;
      padding: 8px 12px;
      border-radius: var(--sw-r-md);
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
      font-size: var(--sw-fs-sm);
    }
    .big {
      font-size: var(--sw-fs-2xl);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading, var(--sw-text));
      letter-spacing: -0.02em;
      line-height: 1.2;
      margin-block-end: 6px;
    }
    .ack {
      display: flex;
      gap: 8px;
      align-items: center;
      margin-block-start: 12px;
      font-size: var(--sw-fs-base);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-danger-text);
      cursor: pointer;
    }
    .ack input {
      inline-size: 18px;
      block-size: 18px;
      accent-color: var(--sw-danger);
    }
    .muted {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-base);
    }
    .err {
      color: var(--sw-danger-text, var(--sw-danger));
      font-weight: var(--sw-fw-semibold);
    }
    /* FIX-MH3-2571 (MH3-02): a request with no answer is unknown - amber, never the failure red */
    .err.unknown {
      color: var(--sw-warning-text, var(--sw-warning));
    }
    .actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      padding-block-start: 10px;
      border-block-start: 1px solid var(--sw-border);
      margin-block-start: 12px;
    }
    .headline {
      font-size: var(--sw-fs-2xl);
      font-weight: var(--sw-fw-bold);
    }
    .headline.ok {
      color: var(--sw-success-text, var(--sw-success));
    }
    .headline.partial {
      color: var(--sw-warning-text, var(--sw-warning));
    }
    .bar {
      block-size: 12px;
      border-radius: 999px;
      background: var(--sw-surface-3);
      overflow: hidden;
      margin-block: 8px;
    }
    .bar > div {
      block-size: 100%;
      background: var(--sw-success);
      transition: inline-size var(--sw-t-med) var(--sw-ease);
    }
  `;

  get running(): boolean {
    return this.phase === 'running' || this.phase === 'loading';
  }

  /** Open for one building (`single`: no list, the building is named) or for the site (the list with checks). */
  show(o: { kind: BulkKind; buildings: SiteOffBuilding[]; checked: Record<string, boolean>; single: boolean }) {
    if (this.running) return;
    this.runs.cancel(); // MH3-03: a run left behind by a close never writes into the new request's pages
    this.unknown = false;
    this.kind = o.kind;
    this.buildings = o.buildings;
    this.checked = { ...o.checked };
    this.single = o.single;
    this.ack = false;
    this.previews = [];
    this.records = [];
    this.error = '';
    this.failNote = '';
    this.missed = takeMissedFollow() ?? '';
    this.phase = 'pick';
    if (o.single) void this.load();
  }

  private close = () => {
    if (this.phase === 'loading' || this.sending) return;
    if (this.phase === 'running') this.runs.cancel(); // MH3-03: "you may close this window" - the run's end no longer reopens it
    this.phase = 'closed';
  };

  private chosen(): SiteOffBuilding[] {
    return this.buildings.filter((b) => this.checked[b.id]);
  }

  /** The server's preview of every request of the chosen buildings (what it would send, by its own rules). */
  private async load() {
    const chosen = this.chosen();
    this.phase = 'loading';
    if (!isApi()) {
      // the static demo has no server: the numbers are the tree's hint and nothing can be sent
      this.previews = [];
      this.phase = chosen.some((b) => b.activeOn > 0) ? 'confirm' : 'nothing';
      return;
    }
    try {
      const out: { b: string; p: BulkPreview }[] = [];
      for (const b of chosen) for (const t of b.targets) out.push({ b: b.id, p: await previewBulk(t.scope, t.id, this.kind, undefined, undefined, undefined, t.building) });
      this.previews = out.filter((x) => x.p.count > 0);
      this.phase = this.previews.length ? 'confirm' : 'nothing';
    } catch (err) {
      this.error = err instanceof ApiError && err.status === 403 ? tr('אין לך הרשאה לפעולות מרוכזות בהיקף הזה.') : describeError(err);
      this.phase = 'error';
    }
  }

  private async confirm() {
    if (this.phase !== 'confirm' || !isApi() || (!this.single && this.chosen().length > 1 && !this.ack)) return;
    this.phase = 'running';
    this.failNote = '';
    this.unknown = false;
    const current = this.runs.begin();
    const done = () => this.dispatchEvent(new CustomEvent('bulk-done', { bubbles: true, composed: true }));
    const previews = this.previews;
    const action = BULK_KIND_LABEL[this.kind]; // MH4-01 remainder: named in a note written after a later opening changed the kind
    let first: BulkRecord[];
    this.sending = { i: 0, n: previews.length };
    try {
      first = await startSiteRuns(previews, (p) => runBulk(p.scope, p.id, this.kind, p.digest, undefined, undefined, undefined, p.building_id), (r) => {
        if (!current()) return;
        this.records = r;
        this.sending = { i: r.length, n: previews.length };
      });
    } catch (err) {
      this.sending = null;
      if (!current()) return done(); // MH3-03: closed meanwhile - the screen reloads, the dialog stays as it is
      const why = err instanceof SiteRunError ? err.reason : err;
      const text = why instanceof ApiError && why.code === 'target_changed'
        ? tr('רשימת ההתקנים השתנתה מאז שנפתח החלון, ולכן חלק מהפקודות לא נשלחו. פתחו את הפעולה מחדש.')
        : describeError(why);
      const note = err instanceof SiteRunError ? siteFailNote(err, previews, (ids) => this.namesOf(ids), text) : { text, unknown: false };
      this.unknown = note.unknown;
      if (!(err instanceof SiteRunError) || !err.started.length) {
        this.error = note.text;
        this.phase = 'error';
        return done();
      }
      // MH2-02: earlier buildings' runs are already on their way on the server - they are shown and followed to the end; the buildings
      // after the failed one got nothing (no retry, no queue); the failed one itself is "failed" (refused) or "unknown" (no answer, MH3-02)
      first = err.started;
      this.failNote = note.text;
    }
    this.sending = null;
    const follow = { stopped: false };
    this.follows.add(follow);
    try {
      await Promise.all(first.map((r, i) => followBulk(r, (n) => { if (current()) this.records = this.records.map((o, j) => (j === i ? n : o)); }, follow)));
      if (current()) this.phase = 'result';
    } catch (err) {
      if (current()) {
        this.error = [this.failNote, describeError(err)].filter(Boolean).join(' ');
        this.phase = 'error';
      } else if (!follow.stopped) {
        // MH4-01 remainder: closed meanwhile - the runs go on at the server, but whether they ended is not known: kept for the next opening
        missedFollow = tr('המעקב אחרי "{action}" הקודם נקטע אחרי שהחלון נסגר ({error}). הפקודות נשלחו, אבל לא ידוע אם כל ההתקנים כובו - בדקו במסך.',
          { action, error: describeError(err) });
        announce(missedFollow);
      }
    } finally {
      this.follows.delete(follow);
    }
    done();
  }

  private namesOf(ids: readonly string[]): string {
    return ids.map((id) => this.buildings.find((b) => b.id === id)?.name ?? id).join(', ');
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    for (const f of this.follows) f.stopped = true;
  }

  render() {
    if (this.phase === 'closed') return html`<sw-dialog data-site-off="closed"></sw-dialog>`;
    const chosen = this.chosen();
    const heading = this.single ? tr('{action} ב{place}', { action: BULK_KIND_LABEL[this.kind], place: chosen[0]?.name ?? '' }) : tr('{action} באתר?', { action: BULK_KIND_LABEL[this.kind] });
    return html`<sw-dialog open ?locked=${this.phase === 'loading' || !!this.sending} data-site-off=${this.phase} heading=${heading} @close=${this.close}>${this.body(chosen)}</sw-dialog>`;
  }

  private body(chosen: SiteOffBuilding[]) {
    const cancel = (label = tr('ביטול')) => html`<sw-button data-site-off-cancel autofocus ?disabled=${!!this.sending} @click=${this.close}>${label}</sw-button>`;
    const missed = this.missed ? html`<div class="note" role="status" data-site-off-missed data-unknown="true">${this.missed}</div>` : nothing;
    if (this.phase === 'pick') {
      const total = this.buildings.reduce((s, b) => s + b.activeOn, 0);
      const sharedOff = this.buildings.some((b) => b.shared && !this.checked[b.id]);
      return html`${missed}<p class="lead">${tr('תאורה, מתגים, מיזוג, תריסים ומסכים - {n} פעילים ב־{buildings} בניינים. בחרו מה נכלל:', { n: ltrNum(total), buildings: ltrNum(this.buildings.length) })}</p>
        <ul class="list" data-site-off-list>
          ${this.buildings.map((b) => html`<li><label class=${classMap({ b: true, shared: b.shared })}>
            <input type="checkbox" data-site-off-building=${b.id} .checked=${!!this.checked[b.id]} @change=${(e: Event) => (this.checked = { ...this.checked, [b.id]: (e.target as HTMLInputElement).checked })} />
            <span class="nm">${b.name}</span><span class="hint">${tr('{n} דולקות', { n: ltrNum(b.lightsOn) })} · ${tr('{n} פעילים', { n: ltrNum(b.activeOn) })}</span>
          </label></li>`)}
        </ul>
        ${sharedOff ? html`<div class="note" data-site-off-shared-note>${tr('"משותף" (חניון, שער, חדר חשמל) לא נכלל כברירת מחדל - הגדרה בהגדרות המסך הראשי.')}</div>` : nothing}
        <div class="actions">${cancel()}<sw-button variant="danger" icon="bolt" data-site-off-next ?disabled=${!chosen.length} @click=${() => void this.load()}>${tr('המשך')} · ${tr('{n} בניינים', { n: ltrNum(chosen.length) })}</sw-button></div>`;
    }
    if (this.phase === 'loading') return html`<div class="muted" data-site-off-loading>${tr('בודק מה דולק…')}</div><div class="actions">${cancel()}</div>`;
    if (this.phase === 'error') return html`<div class=${classMap({ err: true, unknown: this.unknown })} data-site-off-error data-unknown=${this.unknown ? 'true' : nothing}>${this.error}</div><div class="actions">${cancel(tr('סגור'))}</div>`;
    if (this.phase === 'nothing') return html`<div class="big" data-site-off-nothing>${tr('אין מה לכבות')}</div><div class="muted">${tr('בבחירה הזאת הכול כבר כבוי או שאין התקנים שאושרו לפעולה קבוצתית.')}</div><div class="actions">${cancel(tr('סגור'))}</div>`;
    if (this.phase === 'confirm') {
      const demo = !isApi();
      const count = demo ? chosen.reduce((s, b) => s + b.activeOn, 0) : this.previews.reduce((s, x) => s + x.p.count, 0);
      const many = !this.single && chosen.length > 1;
      const where = this.single ? chosen[0]?.name ?? '' : tr('{n} בניינים', { n: ltrNum(chosen.length) });
      return html`${missed}<div class="big" data-site-off-question data-count=${count}>${this.single ? tr('{action} ב{place}: {n} התקנים', { action: BULK_KIND_LABEL[this.kind], place: where, n: ltrNum(count) }) : tr('{action} ב־{place}: {n} התקנים', { action: BULK_KIND_LABEL[this.kind], place: where, n: ltrNum(count) })}</div>
        <ul class="list">${chosen.map((b) => {
          const n = demo ? b.activeOn : this.previews.filter((x) => x.b === b.id).reduce((s, x) => s + x.p.count, 0);
          return html`<li class="muted" data-site-off-sum=${b.id}>${b.name} · ${tr('{n} התקנים', { n: ltrNum(n) })}</li>`;
        })}</ul>
        ${many ? html`<label class="ack"><input type="checkbox" data-site-off-ack .checked=${this.ack} @change=${(e: Event) => (this.ack = (e.target as HTMLInputElement).checked)} />${tr('אני מאשר כיבוי ב־{n} בניינים', { n: ltrNum(chosen.length) })}</label>` : nothing}
        ${demo ? html`<div class="note">${tr('נתוני הדגמה: אין שרת מחובר, לא יישלח דבר.')}</div>` : nothing}
        <div class="actions">${cancel()}<sw-button variant="danger" icon="bolt" data-site-off-confirm ?disabled=${demo || (many && !this.ack)} @click=${() => void this.confirm()}>${BULK_KIND_LABEL[this.kind]} (${ltrNum(count)})</sw-button></div>`;
    }
    const total = this.records.reduce((s, r) => s + r.counts.total, 0);
    const ok = this.records.reduce((s, r) => s + r.counts.confirmed + (r.counts.sent ?? 0), 0);
    const done = this.phase === 'result';
    const pct = total ? Math.round((ok / total) * 100) : 0;
    const head = siteOffHeadline(this.records, done);
    return html`<div class=${classMap({ headline: true, ok: head.tone === 'ok', partial: head.tone === 'partial' || head.tone === 'none' })} data-site-off-result=${done ? (head.tone === 'ok' ? 'ok' : 'partial') : 'running'}>
        ${head.text}
      </div>
      <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax=${total} aria-valuenow=${ok} aria-label=${tr('אושרו')}><div style=${`inline-size:${pct}%`}></div></div>
      ${this.failNote ? html`<div class=${classMap({ err: true, unknown: this.unknown })} data-site-off-not-sent data-unknown=${this.unknown ? 'true' : nothing}>${this.failNote}</div>` : nothing}
      <div class="muted" data-site-off-sending=${this.sending ? `${this.sending.i}/${this.sending.n}` : nothing}>${done
        ? tr('התקן ייחשב כבוי רק כשיתקבל דיווח על כך.')
        : this.sending
          ? tr('שולח את הבקשות לבניינים… {i} מתוך {n}. אפשר יהיה לסגור את החלון כשכולן יישלחו.', { i: ltrNum(this.sending.i), n: ltrNum(this.sending.n) })
          : tr('אפשר לסגור את החלון; הפעולה ממשיכה בשרת.')}</div>
      <div class="actions">${cancel(tr('סגור'))}</div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'home-site-off': HomeSiteOff;
  }
}
