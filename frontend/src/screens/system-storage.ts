import { LitElement, html, css, svg, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-page';
import '../components/sw-card';
import '../components/sw-kpi';
import '../components/sw-badge';
import '../components/sw-button';
import '../components/sw-chip';
import '../components/sw-icon';
import '../components/sw-state-panel';
import '../components/recording-proof-card'; // RECORDING-PROOF-2640: the nightly recording proof (stored results)
import '../components/recording-certificates-card'; // RECORDING-CERT-2650: the signed monthly recording certificates (hides itself without the reports right)
import { isApi, nvrLess } from '../api/session';
import { describeError } from '../api/client';
import { productSettings } from '../api/prefs';
import { fmtMb, getStorage, getStorageLocal, resumeExports, type StorageLocal, type StorageReport } from '../api/storage';
import { getSigning, rotateSigning, type SigningInfo } from '../api/cases';
import { formatBytes } from '../api/exports';
import { bidi } from '../i18n/bidi';
import { SkinController } from '../design/skin';
import { bubbleChrome } from '../styles/bubble-chrome';
import { settingsLadderStyles } from '../styles/settings';
import { dayText, dayTimeText } from '../api/day-format';
import { tr } from '../i18n/msg/system-b';
import {
  bytesText, cameraName, cameraUsage, getRecordingsByCamera, getStorageDatabase, hoursText, recError, recomputeStorageDatabase, recReason, rowsText, tableBars,
  type StorageDatabase, type StorageRecordingsByCamera,
} from '../api/storage-usage';

/** RECDB-CARD-2600: the add-on's data folders as the database card names them. */
const FOLDER_LABEL: Record<string, () => string> = {
  plans: () => tr('תוכניות קומה'),
  thumbs: () => tr('תמונות אירועים'),
  backups: () => tr('גיבויים'),
  exports: () => tr('ייצוא קטעים'),
  imported: () => tr('ראיות מיובאות'),
};
// RECDB-CARD-2600 review fixes (Fable 09.12, finding 17): the reason / error codes and a camera without a name are put in words by
// api/storage-usage.ts (recReason, recError, cameraName) - never shown raw, never Hebrew built on the server

const PER_CAMERA = [
  { name: tr('כניסה ראשית'), gb: 320 },
  { name: tr('אולם'), gb: 410 },
  { name: tr('חצר אחורית'), gb: 380 },
  { name: tr('לובי'), gb: 180 },
  { name: tr('מחסן'), gb: 96 },
];

/** SC20 — storage analytics (board 2 screen 11, Beta): range pills, three stat cards, usage forecast with a "projected full" marker, per-camera bars, recording policy. */
@customElement('system-storage')
export class SystemStorage extends LitElement {
  /** 0.1.157: the bubble skin's chrome keys on the host's data-skin (styles/bubble-chrome.ts). */
  readonly bubbleSkin = new SkinController(this);
  @state() private range = '30D';
  @state() private data: StorageReport | null = null;
  @state() private error = '';
  @state() private loading = false;
  @state() private tz = 'Asia/Jerusalem';

  static styles = [settingsLadderStyles, css`
    .kpis {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px;
    }
    /* R5-SYSTEM-297: the three counters are the hero row - a 32/800 figure in the heading ink, a 13 px label in the secondary ink; the
       icon square steps back (28 px, quiet) so the number is the object (taste §5) */
    .kpi {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 14px 16px;
    }
    .kpi .v {
      font-size: var(--sw-fs-4xl);
      font-weight: var(--sw-fw-bold);
      letter-spacing: -0.03em;
      line-height: 1.05;
      color: var(--sw-heading, var(--sw-text));
      font-variant-numeric: tabular-nums;
    }
    .kpi .l {
      margin-block-start: 4px;
      font-size: var(--sw-fs-base);
      color: var(--sw-text-2);
    }
    .kpi .ic {
      display: grid;
      place-items: center;
      inline-size: 28px;
      block-size: 28px;
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
      margin-inline-start: auto;
    }
    .kpi svg {
      inline-size: 40px;
      block-size: 40px;
      margin-inline-start: auto;
    }
    .trend {
      inline-size: 100%;
      block-size: 200px;
      direction: ltr;
      display: block;
    }
    .grid {
      display: grid;
      grid-template-columns: minmax(0, 1.4fr) minmax(280px, 1fr);
      gap: 12px;
      align-items: start;
    }
    .cam {
      display: grid;
      grid-template-columns: 110px minmax(0, 1fr) 64px;
      align-items: center;
      gap: 10px;
      padding: 7px 0;
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-medium);
      color: var(--sw-heading, var(--sw-text));
    }
    .cam .bar {
      block-size: 8px;
      border-radius: var(--sw-r-2xs);
      background: var(--sw-surface-3);
      overflow: hidden;
    }
    .cam .bar i {
      display: block;
      block-size: 100%;
      inline-size: var(--p);
      background: var(--sw-accent);
      border-radius: var(--sw-r-2xs);
    }
    .cam.usage {
      grid-template-columns: minmax(0, calc(var(--sw-s-10) * 4.5)) minmax(0, 1fr) calc(var(--sw-s-10) * 2.2);
    }
    .cam .nm {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .cam small {
      display: block;
      white-space: normal;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-regular);
    }
    .top {
      display: flex;
      flex-wrap: wrap;
      gap: calc(var(--sw-s-1) * 1.5);
      margin-block-start: calc(var(--sw-s-1) * 1.5);
    }
    .top span {
      padding: calc(var(--sw-s-1) * 0.75) var(--sw-s-2);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-3);
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
    }
    .gap-s {
      margin-block-start: calc(var(--sw-s-1) * 1.5);
    }
    .gap-m {
      margin-block-start: var(--sw-s-2);
    }
    .gap-l {
      margin-block-start: var(--sw-s-3);
    }
    .acts {
      display: flex;
      align-items: center;
      gap: var(--sw-s-3);
      flex-wrap: wrap;
    }
    .top b {
      color: var(--sw-heading, var(--sw-text));
      font-weight: var(--sw-fw-bold);
    }
    .cam .gb {
      text-align: end;
      font-variant-numeric: tabular-nums;
      color: var(--sw-heading, var(--sw-text));
      font-weight: var(--sw-fw-bold);
      font-size: var(--sw-fs-sm);
    }
    .policy {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 0;
      border-block-end: 1px solid var(--sw-border);
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading, var(--sw-text));
    }
    .policy:last-child {
      border-block-end: 0;
    }
    .policy .ic {
      display: grid;
      place-items: center;
      inline-size: 28px;
      block-size: 28px;
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
    }
    .policy small {
      display: block;
      color: var(--sw-text-2);
      font-weight: var(--sw-fw-regular);
      font-size: var(--sw-fs-sm);
    }
    .hint {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    .tbl {
      display: flex;
      flex-direction: column;
    }
    .tbl .r {
      display: grid;
      gap: 8px;
      align-items: center;
      padding: 7px 0;
      border-block-end: 1px solid var(--sw-border);
      font-size: var(--sw-fs-sm);
    }
    .tbl .r:last-child {
      border-block-end: 0;
    }
    .tbl .h {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
      border-block-end: 1px solid var(--sw-border-strong);
    }
    .tbl.disks .r {
      grid-template-columns: minmax(0, 1.2fr) 70px 90px 90px 90px 50px;
    }
    .tbl.cams .r {
      grid-template-columns: minmax(0, 1.2fr) minmax(0, 1.6fr) 90px 130px 150px 80px;
    }
    .tbl small {
      display: block;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .num {
      font-variant-numeric: tabular-nums;
      direction: ltr;
      unicode-bidi: isolate;
      text-align: end;
    }
    .ret {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }
    .ret .v {
      font-size: var(--sw-fs-2xl);
      font-weight: var(--sw-fw-bold);
      line-height: 1.1;
    }
    .ret .l {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      margin-block-start: 4px;
    }
    .limits li {
      font-size: var(--sw-fs-sm);
      margin-block-end: 4px;
    }
    .err {
      color: var(--sw-danger);
      font-size: var(--sw-fs-sm);
    }
    @media (max-width: 767px) {
      .tbl.disks .r,
      .tbl.cams .r {
        grid-template-columns: 1fr 1fr;
      }
      .tbl .h {
        display: none;
      }
      .ret {
        grid-template-columns: 1fr;
      }
    }
    @media (max-width: 1023px) {
      .grid {
        grid-template-columns: 1fr;
      }
    }
    @media (max-width: 767px) {
      .kpis {
        grid-template-columns: 1fr;
      }
      /* RECDB-CARD-2600: on a phone the bar takes its own full-width line under the name and the figure */
      .cam.usage {
        grid-template-columns: minmax(0, 1fr) auto;
        row-gap: var(--sw-s-1);
      }
      .cam.usage .bar {
        grid-column: 1 / -1;
        order: 3;
      }
    }
  `, bubbleChrome];

  connectedCallback() {
    super.connectedCallback();
    if (isApi()) {
      void this.load();
      void this.loadSigning();
      void this.loadLocal();
      void this.loadDb();
      if (!nvrLess()) void this.loadRec();
    }
  }

  // RECDB-CARD-2600: the database card (live unused pages, the kept breakdown) and the recording storage per camera
  @state() private db: StorageDatabase | null = null;
  @state() private dbError = '';
  @state() private dbBusy = false;
  @state() private rec: StorageRecordingsByCamera | null = null;
  @state() private recError = '';
  @state() private recBusy = false;

  private async loadDb(recompute = false) {
    this.dbBusy = true;
    try {
      this.db = recompute ? await recomputeStorageDatabase() : await getStorageDatabase();
      this.dbError = '';
    } catch (err) {
      this.dbError = describeError(err);
    } finally {
      this.dbBusy = false;
    }
  }

  private async loadRec(fresh = false) {
    this.recBusy = true;
    try {
      this.rec = await getRecordingsByCamera(fresh);
      this.recError = '';
    } catch (err) {
      this.recError = describeError(err);
    } finally {
      this.recBusy = false;
    }
  }

  private renderDatabase() {
    const db = this.db;
    if (!db) return html`<sw-card heading=${tr('מסד הנתונים')} data-storage-db>${this.dbError ? html`<div class="err">${this.dbError}</div>` : html`<div class="note">${tr('טוען…')}</div>`}</sw-card>`;
    const bars = tableBars(db);
    const val = (v: number | null, unit: 'bytes' | 'rows') => (unit === 'bytes' ? bytesText(v) : tr('{n} שורות', { n: rowsText(v) }));
    const topName = (t: { kind: string; name: string }) => (t.kind === 'folder' ? (FOLDER_LABEL[t.name]?.() ?? t.name) : t.kind === 'database' ? tr('מסד הנתונים כולו') : t.name);
    return html`<sw-card heading=${tr('מסד הנתונים')} subheading=${tr('קובץ המסד של המערכת בדיסק של התוסף · שטח שלא בשימוש נמדד בכל טעינה')} data-storage-db>
      ${this.dbError ? html`<div class="err">${this.dbError}</div>` : nothing}
      <div class="ret">
        <div><div class="v" data-db-size>${bidi(bytesText(db.db_bytes + db.wal_bytes))}</div><div class="l">${tr('גודל המסד')}${db.wal_bytes ? ` · ${bidi(tr('יומן כתיבה {n}', { n: bytesText(db.wal_bytes) }))}` : ''}</div></div>
        <div><div class="v" data-db-unused>${bidi(bytesText(db.unused_bytes))}</div><div class="l">${tr('שטח שלא בשימוש · {pct}% מהמסד', { pct: db.unused_pct })}</div></div>
      </div>
      <div class="hint gap-l">${db.method === 'dbstat' ? tr('פירוק לפי טבלה (כולל האינדקסים שלה)') : tr('פירוק לפי מספר שורות: גרסת מסד הנתונים כאן אינה מודדת גודל לכל טבלה')}</div>
      <div data-db-tables>
        ${bars.map((b) => html`<div class="cam usage" data-db-table><span class="nm ltr">${b.name}</span><span class="bar"><i style="--p:${b.pct}%"></i></span><span class="gb">${bidi(val(b.value, b.unit))}</span></div>`)}
      </div>
      ${db.other.tables ? html`<div class="hint">${tr('ועוד {n} טבלאות', { n: db.other.tables })} · ${bidi(db.method === 'dbstat' ? bytesText(db.other.bytes) : tr('{n} שורות', { n: rowsText(db.other.rows) }))}</div>` : nothing}
      <div class="hint gap-l"><strong>${tr('מה תופס הכי הרבה')}</strong></div>
      <div class="top" data-db-top>${db.top.map((t) => html`<span>${topName(t)} <b>${bidi(bytesText(t.bytes))}</b></span>`)}</div>
      <div class="gap-l acts">
        <sw-button size="sm" icon="refresh" data-db-recompute ?disabled=${this.dbBusy} @click=${() => void this.loadDb(true)}>${this.dbBusy ? tr('מחשב…') : tr('חשב מחדש')}</sw-button>
        <span class="hint">${tr('הפירוק חושב {time}', { time: this.fmt(db.computed_at) })}</span>
      </div>
    </sw-card>`;
  }

  private renderRecordings() {
    const r = this.rec;
    const head = tr('שימוש באחסון לפי מצלמה');
    if (!r) return html`<sw-card heading=${head} data-storage-rec>${this.recError ? html`<div class="err">${this.recError}</div>` : html`<div class="note">${tr('טוען…')}</div>`}</sw-card>`;
    const u = cameraUsage(r);
    return html`<sw-card heading=${head} subheading=${tr('נמדד מרשימת הקבצים של המקליט · אתמול, {day}', { day: this.fmtDay(r.window.from) })} data-storage-rec>
      ${this.recError ? html`<div class="err">${this.recError}</div>` : nothing}
      ${u.measured.length
        ? html`${u.measured.map((c) => html`<div class="cam usage" data-rec-camera data-coverage=${c.coverage}>
              <span class="nm">${cameraName(c)}<small>${tr('{h} שעות הוקלטו · {n} קבצים', { h: hoursText(c.recorded_s), n: c.files })}${c.coverage === 'partial' ? ` · ${tr('חלקי')}${c.reason ? `: ${recReason(c.reason)}` : ''}` : ''}</small>${c.held_estimate_bytes !== null ? html`<small data-rec-estimate>${bidi(tr('≈ {n} מוחזק (אומדן)', { n: bytesText(c.held_estimate_bytes) }))}</small>` : nothing}</span>
              <span class="bar"><i style="--p:${c.pct}%"></i></span>
              <span class="gb">${bidi(bytesText(c.bytes))}<small>${tr('ליום')}</small></span>
            </div>`)}
            <div class="hint gap-s" data-rec-total>${bidi(tr('סה״כ אתמול {n} ב־{c} מצלמות', { n: bytesText(r.total_bytes), c: r.measured_cameras }))}${r.partial ? ` · ${tr('חלק מהימים חלקיים')}` : ''}</div>`
        : html`<div class="note" data-rec-empty>${tr('אין מצלמה שהמקליט שלה מדווח גודל קבצים.')}</div>`}
      ${u.other.length ? html`<div class="hint gap-s" data-rec-other>${tr('לא נמדדו:')} ${u.other.map((c) => `${cameraName(c)} (${c.status === 'error' ? tr('שגיאה: {e}', { e: recError(c.reason) }) : recReason(c.reason)})`).join(' · ')}</div>` : nothing}
      <div class="hint gap-s">${tr('גודל הקבצים כפי שהמקליט מדווח אותם. "מוחזק" הוא אומדן: הגודל של אתמול כפול ימי השמירה שנמדדו.')}</div>
      <div class="gap-m"><sw-button size="sm" icon="refresh" data-rec-refresh ?disabled=${this.recBusy} @click=${() => void this.loadRec(true)}>${this.recBusy ? tr('שואל את המקליט…') : tr('קרא שוב מהמקליט')}</sw-button></div>
    </sw-card>`;
  }

  private fmtDay(iso: string) {
    return dayText(new Date(iso), { timeZone: this.tz });
  }

  // T068: the add-on's own data disk (exports live there) and the export queue - independent of the NVR's answer
  @state() private local: StorageLocal | null = null;
  @state() private localError = '';
  @state() private resuming = false;

  private async loadLocal() {
    try {
      this.local = await getStorageLocal();
      this.localError = '';
    } catch (err) {
      this.localError = describeError(err);
    }
  }

  private async resume() {
    this.resuming = true;
    try {
      this.local = await resumeExports();
      this.localError = '';
    } catch (err) {
      this.localError = describeError(err);
      void this.loadLocal();
    } finally {
      this.resuming = false;
    }
  }

  private renderDiskGuard() {
    const l = this.local;
    if (!l) return this.localError ? html`<div class="err">${this.localError}</div>` : nothing;
    const d = l.data_disk;
    const paused = l.exports.paused_disk_full;
    const c = l.exports.counters;
    return html`<sw-card heading=${tr('הדיסק של התוסף')} subheading=${tr('ייצואים, תמונות אירועים וגיבויים נשמרים כאן · ייצוא חדש נדחה מתחת ל־{min} פנויים, וייצוא שרץ מושהה עד שיתפנה מקום', { min: fmtMb(d.min_free_mb) })} data-storage-disk-guard>
      ${this.localError ? html`<div class="err">${this.localError}</div>` : nothing}
      <div class="ret">
        <div><div class="v" data-local-free>${bidi(fmtMb(d.free_mb))}</div><div class="l">${bidi(tr('פנויים מתוך {total} · מינימום {min}', { total: fmtMb(d.total_mb), min: fmtMb(d.min_free_mb) }))}</div></div>
        <div>
          <div><sw-badge kind=${d.low ? 'error' : paused ? 'stale' : 'recorded'} label=${d.low ? tr('מתחת למינימום · ייצוא חדש נדחה') : paused ? tr('{n} ייצואים מושהים', { n: paused }) : tr('תקין')} data-local-state></sw-badge></div>
          <div class="l">${tr('בתור {n} מתוך {max}', { n: l.exports.waiting, max: l.exports.max_waiting })} · ${tr('נדחו בגלל מקום {n}', { n: c.refused_disk })} · ${tr('הושהו {n}', { n: c.paused_disk_full })} · ${tr('חודשו {n}', { n: c.resumed })}${c.refused_queue_full ? ` · ${tr('נדחו בתור מלא {n}', { n: c.refused_queue_full })}` : ''}</div>
          ${paused ? html`<div style="margin-block-start:6px"><sw-button size="sm" icon="refresh" data-local-resume ?disabled=${this.resuming || d.low} @click=${() => this.resume()}>${this.resuming ? tr('ממשיך…') : tr('המשך ייצואים מושהים')}</sw-button></div>` : nothing}
        </div>
      </div>
      ${l.ingest_queue.dropped || l.ingest_queue.coalesced ? html`<div class="hint" style="margin-block-start:6px">${tr('תור קליטת ההתראות מה־NVR: {merged} התראות אוחדו לרצף אחד · {dropped} התראות נזרקו כשהמסד היה איטי (שיא {peak} מתוך {max})', { merged: l.ingest_queue.coalesced, dropped: l.ingest_queue.dropped, peak: l.ingest_queue.high_water, max: l.ingest_queue.max })}</div>` : nothing}
      ${l.portal_start?.dropped ? html`<div class="hint" style="margin-block-start:6px" data-local-portal-dropped>${tr('בקשות קוד בפורטל הספקים: {dropped} בקשות נזרקו כשהתור היה מלא (מתוך {total})', { dropped: l.portal_start.dropped, total: l.portal_start.accepted + l.portal_start.dropped })}</div>` : nothing}
    </sw-card>`;
  }

  private async load(fresh = false) {
    this.loading = true;
    this.error = '';
    try {
      const [s, d] = await Promise.all([productSettings(), getStorage(fresh)]);
      this.tz = s['time.zone'] ?? this.tz;
      this.data = d;
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.loading = false;
    }
  }

  private fmt(iso: string | null) {
    return iso ? dayTimeText(new Date(iso), { timeZone: this.tz }) : '—';
  }

  @state() private signing: SigningInfo | null = null;
  @state() private signingError = '';
  @state() private signingBusy = false;
  @state() private rotateConfirm = false;

  private async loadSigning() {
    try {
      this.signing = await getSigning();
      this.signingError = '';
    } catch (err) {
      this.signingError = describeError(err);
    }
  }

  private async rotateKey() {
    this.signingBusy = true;
    try {
      this.signing = await rotateSigning();
      this.rotateConfirm = false;
    } catch (err) {
      this.signingError = describeError(err);
    } finally {
      this.signingBusy = false;
    }
  }

  private renderLocal(d: StorageReport) {
    const l = d.local;
    if (!l) return nothing;
    const mb = formatBytes;
    return html`<sw-card heading=${tr('אחסון התוסף (/data)')} subheading=${tr('נמדד בכל טעינה · הקבצים שהמערכת שומרת אצלה, לא ב־NVR')} data-storage-local>
      <div class="kv">
        <div><span>${tr('פנוי')}</span><strong>${bidi(tr('{free} מתוך {total}', { free: mb(l.free_bytes), total: mb(l.total_bytes) }))}</strong></div>
        <div><span>${tr('ייצוא קטעים')}</span><strong>${mb(l.exports_bytes)}</strong></div>
        <div><span>${tr('תיקים (תמונות וחבילות)')}</span><strong>${mb(l.cases_bytes)}</strong></div>
        <div><span>${tr('ראיות מיובאות')}</span><strong data-storage-imported data-bytes=${String(l.imported.bytes)}>${mb(l.imported.bytes)} · ${tr('{n} תיקים מיובאים', { n: l.imported.cases })}</strong></div>
      </div>
      <div class="note" style="margin-block-start:6px">${tr('קבצי ראיות מיובאות נשמרים לכל תיק מיובא בנפרד ונמחקים יחד עם התיק.')}</div>
    </sw-card>`;
  }

  private renderSigning() {
    const s = this.signing;
    const fmt = (iso: string | null) => (iso ? iso.replace('T', ' ').replace('Z', ' UTC') : '—');
    return html`<sw-card heading=${tr('חתימת ראיות')} subheading=${tr('כל חבילת ראיות חתומה ב־Ed25519 במפתח הפעיל של המתקן; החלק הפרטי נשאר ב־/data/keys ואינו נכלל בגיבוי')} data-signing>
      ${this.signingError ? html`<div class="note">${this.signingError}</div>` : nothing}
      ${s
        ? html`<div class="kv">
              <div><span>${tr('מפתח פעיל')}</span><strong class="ltr" data-signing-active>${s.active ?? '—'}</strong></div>
              <div><span>${tr('נוצר')}</span><strong>${fmt(s.keys.find((k) => k.kid === s.active)?.created_at ?? null)}</strong></div>
              <div><span>${tr('מפתחות שהוחלפו')}</span><strong>${s.keys.filter((k) => k.retired_at).length}</strong></div>
              <div><span>${tr('מפתח ציבורי (base64)')}</span><strong class="ltr" style="word-break:break-all;font-size:var(--sw-fs-xs)">${s.keys.find((k) => k.kid === s.active)?.public_key ?? '—'}</strong></div>
            </div>
            ${s.keys.filter((k) => k.retired_at).length ? html`<div class="note">${tr('מפתחות שהוחלפו נשמרים לאימות חבילות ישנות:')} ${s.keys.filter((k) => k.retired_at).map((k) => `${k.kid} (${tr('עד {time}', { time: fmt(k.retired_at) })})`).join(', ')}</div>` : nothing}
            <div class="note" style="margin-block-start:6px">${s.trust} ${tr('אימות מחוץ למערכת:')} <span class="ltr">scripts/verify_bundle.py bundle.zip --keyring keyring.json</span></div>
            ${s.can_rotate
              ? this.rotateConfirm
                ? html`<div class="note" style="margin-block-start:6px">${tr('החלפת מפתח: חבילות חדשות ייחתמו במפתח חדש; הישן נשאר בטבעת לאימות. הפעולה נרשמת באודיט.')} <sw-button size="sm" variant="danger" data-signing-rotate-confirm ?disabled=${this.signingBusy} @click=${() => this.rotateKey()}>${tr('החלף עכשיו')}</sw-button> <sw-button size="sm" variant="ghost" @click=${() => (this.rotateConfirm = false)}>${tr('ביטול')}</sw-button></div>`
                : html`<div style="margin-block-start:8px"><sw-button size="sm" icon="refresh" data-signing-rotate @click=${() => (this.rotateConfirm = true)}>${tr('החלפת מפתח חתימה')}</sw-button></div>`
              : nothing}`
        : html`<div class="note">${tr('טוען…')}</div>`}
    </sw-card>`;
  }

  /** NVR-less mode: only the add-on's own disk - there are no recordings, disks or schedules to read. */
  private renderNvrLess() {
    const d = this.data;
    return html`<sw-page crumbs=${tr('הגדרות')} heading=${tr('אחסון')} subheading=${tr('האחסון המקומי של ה־Add-on (/data) · מצב ללא NVR')}>
      <sw-button slot="actions" icon="refresh" data-storage-refresh ?disabled=${this.loading} @click=${() => { void this.load(true); void this.loadLocal(); }}>${this.loading ? tr('בודק…') : tr('רענון')}</sw-button>
      ${this.error ? html`<div class="err">${this.error}</div>` : nothing}
      ${this.renderDiskGuard()}
      ${d ? this.renderLocal(d) : nothing}
      ${this.renderDatabase()}
      <sw-state-panel icon="storage" data-storage-nvr-less state="empty" heading=${tr('מצב ללא NVR')} hint=${tr('ההתקנה פועלת ללא NVR: אין הקלטות, דיסקים או תוכנית הקלטה לקרוא.')}></sw-state-panel>
    </sw-page>`;
  }

  private renderApi() {
    if (nvrLess()) return this.renderNvrLess();
    if (this.error && !this.data) return html`<sw-page crumbs=${tr('הגדרות')} heading=${tr('אחסון ותוכנית הקלטה')}><sw-state-panel state="error" hint=${this.error} actionLabel=${tr('נסה שוב')} @action=${() => this.load()}></sw-state-panel>${this.renderDiskGuard()}</sw-page>`;
    const d = this.data;
    if (!d) return html`<sw-page crumbs=${tr('הגדרות')} heading=${tr('אחסון ותוכנית הקלטה')}>${this.renderDiskGuard()}<sw-state-panel state="loading"></sw-state-panel></sw-page>`;
    const t = d.totals;
    const r = d.retention;
    const ring = 16;
    const circ = 2 * Math.PI * ring;
    const pct = t?.used_pct ?? 0;
    const measured = r.measured_days_min == null ? '—' : r.measured_days_min === r.measured_days_max ? `${r.measured_days_min}` : `${r.measured_days_min}–${r.measured_days_max}`;
    return html`
      <sw-page crumbs=${tr('הגדרות')} heading=${tr('אחסון ותוכנית הקלטה')} subheading=${tr('קריאה בלבד מה־NVR · נמדד לעומת אומדן, עם הסיבה לכל מספר · אין format, RAID או מחיקה מכאן')}>
        <sw-button slot="actions" icon="refresh" data-storage-refresh ?disabled=${this.loading} @click=${() => { void this.load(true); void this.loadLocal(); }}>${this.loading ? tr('שואל את ה־NVR…') : tr('רענון מול ה־NVR')}</sw-button>
        ${this.error ? html`<div class="err">${this.error}</div>` : nothing}
        ${this.renderDiskGuard()}
        ${this.renderLocal(d)}
        ${!d.nvr.configured
          ? html`<sw-state-panel icon="storage" state="empty" heading=${tr('ה־NVR לא מוגדר')} hint=${tr('הגדר את פרטי ה־NVR בהגדרות התוסף; המסך קורא ממנו בלבד.')}></sw-state-panel>`
          : !d.nvr.reachable
            ? html`<sw-state-panel state="error" heading=${tr('אין תשובה מה־NVR')} hint=${d.nvr.error ?? ''} actionLabel=${tr('נסה שוב')} @action=${() => this.load(true)}></sw-state-panel>
                ${this.renderSigning()}`
            : html`
                <div class="kpis" data-storage-kpis>
                  <sw-card flush class="kpi"><div><div class="v">${fmtMb(t?.used_mb)}</div><div class="l">${tr('בשימוש (נמדד מה־NVR)')}</div></div><div class="ic"><sw-icon name="storage" size=${16}></sw-icon></div></sw-card>
                  <sw-card flush class="kpi"><div><div class="v">${fmtMb(t?.capacity_mb)}</div><div class="l">${tr('קיבולת')} · ${tr('{n} דיסקים', { n: t?.disks ?? 0 })}${t?.nas ? ` · ${t.nas} NAS` : ''} · ${tr('מצב {mode}', { mode: d.work_mode ?? '?' })}</div></div><div class="ic"><sw-icon name="cpu" size=${16}></sw-icon></div></sw-card>
                  <sw-card flush class="kpi"><div><div class="v">${t?.used_pct == null ? '—' : `${t.used_pct}%`}</div><div class="l">${tr('ניצולת')} · ${tr('פנוי {n}', { n: fmtMb(t?.free_mb) })}</div></div><svg viewBox="0 0 40 40" aria-hidden="true">${svg`<circle cx="20" cy="20" r=${ring} fill="none" stroke="var(--sw-surface-3)" stroke-width="6" /><circle cx="20" cy="20" r=${ring} fill="none" stroke="var(--sw-accent)" stroke-width="6" stroke-linecap="round" stroke-dasharray=${`${(circ * pct) / 100} ${circ}`} transform="rotate(-90 20 20)" />`}</svg></sw-card>
                </div>
                <sw-card heading=${tr('שמירת הקלטות (retention)')} subheading=${tr('שני מספרים שונים בכוונה: מה שנמדד מול מה שמוערך')} data-storage-retention>
                  <div class="ret">
                    <div><div class="v">${measured}<span style="font-size:var(--sw-fs-sm);font-weight:400"> ${tr('ימים')}</span></div><div class="l"><strong>${tr('נמדד')}</strong> · ${r.measured_reason}</div></div>
                    <div><div class="v">${r.estimated_days == null ? '—' : `≈ ${r.estimated_days}`}<span style="font-size:var(--sw-fs-sm);font-weight:400"> ${tr('ימים')}</span></div><div class="l"><strong>${tr('אומדן')}</strong> · ${r.estimated_reason}</div></div>
                  </div>
                </sw-card>
                ${this.renderRecordings()}
                <div class="grid">
                  <sw-card heading=${tr('תוכנית הקלטה לפי מצלמה')} subheading=${d.schedule_error ?? tr('נקרא מ־ISAPI record/tracks · pre/post בשניות · ההקלטה המוקדמת ביותר שנמצאה')}>
                    <div class="tbl cams" data-storage-cameras>
                      <div class="r h"><span>${tr('מצלמה')}</span><span>${tr('מצב הקלטה')}</span><span>pre / post</span><span>${tr('זרם')}</span><span>${tr('הקלטה מוקדמת ביותר')}</span><span class="num">${tr('ימים')}</span></div>
                      ${d.cameras.map((c) => html`<div class="r" data-storage-camera><span>${c.name}<small>${tr('ערוץ')} ${c.channel}${c.track_id ? ` · track ${c.track_id}` : ''}</small></span><span>${c.summary}${c.expiry && c.expiry !== 'P0DT0H' ? html`<small>${tr('תפוגה {value}', { value: c.expiry })}</small>` : nothing}</span><span class="num">${c.pre_s ?? '—'} / ${c.post_s ?? '—'}</span><span class="num">${c.bitrate_kbps ? `${c.bitrate_kbps} kbps` : '—'}${c.resolution ? html`<small class="num">${c.resolution}${c.fps ? ` · ${c.fps} fps` : ''}</small>` : nothing}</span><span>${this.fmt(c.oldest_recording_at)}<small>${c.retention_reason}</small></span><span class="num">${c.retention_days ?? '—'}</span></div>`)}
                    </div>
                  </sw-card>
                  <div>
                    <sw-card heading=${tr('דיסקים')} subheading=${tr('{ok} מתוך {total} תקינים', { ok: t?.disks_ok ?? 0, total: (t?.disks ?? 0) + (t?.nas ?? 0) })}>
                      <div class="tbl disks" data-storage-disks>
                        <div class="r h"><span>${tr('שם')}</span><span>${tr('סוג')}</span><span>${tr('מצב')}</span><span class="num">${tr('קיבולת')}</span><span class="num">${tr('פנוי')}</span><span>${tr('גישה')}</span></div>
                        ${[...d.disks, ...d.nas].map((x) => html`<div class="r" data-storage-disk><span>${x.name}${x.path ? html`<small>${x.path}</small>` : nothing}</span><span>${x.kind}</span><span><sw-badge kind=${x.status === 'ok' ? 'recorded' : 'error'} label=${x.status}></sw-badge></span><span class="num">${fmtMb(x.capacity_mb)}</span><span class="num">${fmtMb(x.free_mb)}</span><span>${x.property}</span></div>`)}
                      </div>
                    </sw-card>
                    ${this.renderSigning()}
                    <sw-card heading=${tr('מה המערכת לא עושה ב־NVR')} subheading=${tr('גבולות הפיילוט')} data-storage-limits>
                      <ul class="limits">${d.limits.notes.map((n) => html`<li>${n}</li>`)}</ul>
                      <div style="margin-block-start:6px"><sw-button size="sm" disabled icon="edit">${tr('עריכת מדיניות הקלטה (לא בפיילוט)')}</sw-button></div>
                    </sw-card>
                  </div>
                </div>
                <div class="hint">${tr('נקרא {time}', { time: this.fmt(d.generated_at) })}${d.cached ? ` · ${tr('מהמטמון (עד 10 דקות)')}` : ` · ${tr('עכשיו')}`} · ${tr('חיפוש ההקלטה המוקדמת: {n} ימים אחורה, שאילתה אחת לכל מצלמה.', { n: r.lookback_days })}</div>
              `}
        ${d.nvr.configured ? html`<recording-proof-card></recording-proof-card><recording-certificates-card></recording-certificates-card>` : nothing}
        ${this.renderDatabase()}
      </sw-page>
    `;
  }

  render() {
    if (isApi()) return this.renderApi();
    const points = [0.3, 0.36, 0.45, 0.5, 0.58, 0.63, 0.7];
    const W = 600;
    const H = 200;
    const px = (i: number) => (i / (points.length - 1)) * 420;
    const py = (p: number) => 170 - p * 150;
    const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${px(i)} ${py(p)}`).join(' ');
    const forecast = `M${px(points.length - 1)} ${py(0.7)} L520 ${py(0.86)} L${W} ${py(1)}`;
    const r = 16;
    const c = 2 * Math.PI * r;
    const max = 410;
    return html`
      <sw-page crumbs=${tr('הגדרות')} heading=${tr('אנליטיקת אחסון')} subheading=${tr('Beta · ניטור שימוש, תכנון קדימה ושליטה · נתון נמדד לעומת אומדן מסומן · אין format או RAID · נתוני הדגמה')}>
        <div slot="actions" style="display:flex;gap:4px">${['7D', '30D', '90D', '1Y'].map((x) => html`<sw-chip ?selected=${this.range === x} @click=${() => (this.range = x)}>${x}</sw-chip>`)}</div>
        <div class="kpis">
          <sw-card flush class="kpi"><div><div class="v">1.3 TB</div><div class="l">${tr('אחסון בשימוש (נמדד)')}</div></div><div class="ic"><sw-icon name="storage" size=${16}></sw-icon></div></sw-card>
          <sw-card flush class="kpi"><div><div class="v">1.9 TB</div><div class="l">${tr('קיבולת כוללת')}</div></div><div class="ic"><sw-icon name="cpu" size=${16}></sw-icon></div></sw-card>
          <sw-card flush class="kpi"><div><div class="v">68%</div><div class="l">${tr('ניצולת')} · ${tr('≈ {n} ימים נשמרים', { n: 11 })}</div></div><svg viewBox="0 0 40 40" aria-hidden="true">${svg`<circle cx="20" cy="20" r=${r} fill="none" stroke="var(--sw-surface-3)" stroke-width="6" /><circle cx="20" cy="20" r=${r} fill="none" stroke="var(--sw-accent)" stroke-width="6" stroke-linecap="round" stroke-dasharray=${`${c * 0.68} ${c}`} transform="rotate(-90 20 20)" />`}</svg></sw-card>
        </div>
        <sw-card heading=${tr('תחזית שימוש באחסון')} subheading=${tr('עד הקו: נתון נמדד · אחרי הקו: אומדן (אינו תחזית פשוטה של דיסק מתמלא)')}>
          <svg class="trend" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label=${tr('תחזית אחסון')}>
            ${svg`
              ${[0.25, 0.5, 0.75, 1].map((g) => svg`<line x1="0" x2=${W} y1=${py(g)} y2=${py(g)} stroke="var(--sw-border)" />`)}
              <path d="${path} L${px(points.length - 1)} 170 L0 170 Z" fill="var(--sw-accent-soft)" />
              <path d="${path}" fill="none" stroke="var(--sw-accent)" stroke-width="2.5" />
              <path d="${forecast}" fill="none" stroke="var(--sw-accent)" stroke-width="2" stroke-dasharray="5 5" opacity="0.7" />
              <line x1=${px(points.length - 1)} x2=${px(points.length - 1)} y1="10" y2="170" stroke="var(--sw-stale)" stroke-dasharray="4 4" />
              <rect x="470" y="18" width="110" height="34" rx="6" fill="var(--sw-surface)" stroke="var(--sw-border)" />
              <text x="525" y="32" font-size="10.5" text-anchor="middle" fill="var(--sw-text-3)" font-family="var(--sw-font)">${tr('אומדן מילוי')}</text>
              <text x="525" y="46" font-size="11" font-weight="600" text-anchor="middle" fill="var(--sw-text)" font-family="var(--sw-font)">≈ 25.09.2026</text>
              ${[tr('ינו'), tr('פבר'), tr('מרץ'), tr('אפר'), tr('מאי'), tr('יונ'), tr('יול')].map((m, i) => svg`<text x=${px(i)} y="190" font-size="10" text-anchor="middle" fill="var(--sw-text-3)" font-family="var(--sw-font)">${m}</text>`)}
              ${['0.5 TB', '1 TB', '1.5 TB', '1.9 TB'].map((t, i) => svg`<text x="4" y=${py(0.25 * (i + 1)) - 3} font-size="9.5" fill="var(--sw-text-3)" font-family="var(--sw-font)">${t}</text>`)}
            `}
          </svg>
        </sw-card>
        <div class="grid">
          <sw-card heading=${tr('שימוש באחסון לפי מצלמה')} subheading=${tr('נמדד · לפני retention')}>
            ${PER_CAMERA.map((cam) => html`<div class="cam"><span>${cam.name}</span><span class="bar"><i style="--p:${(cam.gb / max) * 100}%"></i></span><span class="gb ltr">${cam.gb} GB</span></div>`)}
            <div class="hint" style="margin-block-start:6px">${tr('מחיקת הקלטות לפי retention מבטלת cache בהתאם.')}</div>
          </sw-card>
          <sw-card heading=${tr('מדיניות הקלטה')} subheading=${tr('קריאה מה־NVR')}>
            <div class="policy"><span class="ic"><sw-icon name="history" size=${14}></sw-icon></span><span>${tr('רציפה')}<small>${tr('{n} מצלמות', { n: 5 })}</small></span></div>
            <div class="policy"><span class="ic"><sw-icon name="activity" size=${14}></sw-icon></span><span>${tr('לפי תנועה')}<small>${tr('{n} מצלמות', { n: 4 })}</small></span></div>
            <div class="policy"><span class="ic"><sw-icon name="calendar" size=${14}></sw-icon></span><span>${tr('מתוזמנת')}<small>${tr('{n} מצלמות', { n: 0 })}</small></span></div>
            <div class="policy"><span class="ic"><sw-icon name="bell" size=${14}></sw-icon></span><span>${tr('לפי אירוע')}<small>${tr('{n} מצלמה', { n: 1 })} · pre/post 5s / 10s</small></span></div>
            <div style="margin-block-start:10px"><sw-button size="sm" disabled icon="edit">${tr('עריכת מדיניות (לא בפיילוט)')}</sw-button></div>
          </sw-card>
        </div>
      </sw-page>
    `;
  }
}
