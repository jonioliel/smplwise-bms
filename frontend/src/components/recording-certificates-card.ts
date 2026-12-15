import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import './sw-badge';
import './sw-button';
import './sw-card';
import './sw-dialog';
import './sw-field';
import './sw-pager';
import './sw-segmented';
import './sw-state-panel';
import type { SegmentedChange } from './sw-segmented';
import type { SwDialog } from './sw-dialog';
import { ApiError, describeError } from '../api/client';
import { dayTimeText } from '../api/day-format';
import {
  downloadRecordingCertificate,
  issueRecordingCertificate,
  recordingCertificate,
  recordingCertificates,
  verifyCertificateCode,
  verifyCertificateFile,
  verifyCertificateQr,
} from '../api/recording-certificate';
import { dayDots, defaultIssueMonth, eventsNights, hm, markWord, MARKS, monthName, normalCode, pageOf, problemsFirst, resultTone, stripDays, verifyWord } from '../api/recording-certificate-logic';
import type {
  RecordingCertificateCamera as CertCamera,
  RecordingCertificateDetail as CertDetail,
  RecordingCertificateEntry as CertEntry,
  RecordingCertificateGap as CertGap,
  RecordingCertificates as CertList,
  RecordingCertificateVerify as CertVerify,
} from '../api/generated/wire-recording-proof';
import { docLang } from '../i18n/core';
import { rpt } from '../i18n/recording-proof';
import { SkinController } from '../design/skin';
import { PhoneWidth } from '../shell/phone';
import { ltrStyles } from '../styles/fragments';

/** History rows per page, and the most cameras per page of the details and gaps per page of a camera's list - pages, never an inner
 * scroll (owner rule): three cameras with a gap list of six fit a 900-pixel-high dialog; a phone sheet holds one camera and three gaps.
 * A lower window gets smaller pages, measured in one step (`fitDetail`, review 13.12 M7): the cameras that overflow leave the page (down
 * to one), then the gap rows that overflow (down to one). The camera pager sits in the dialog's footer, always in reach; the gap pager
 * under its list. */
const HISTORY_ROWS = 6;
const CAMERA_ROWS = 3;
const CAMERA_ROWS_PHONE = 1;
const GAP_ROWS = 6;
const GAP_ROWS_PHONE = 3;
type VerifyMode = 'code' | 'qr' | 'file';

/**
 * RECORDING-CERT-2650: the signed monthly recording certificates on אחסון ותוכנית הקלטה - the history (month, the share of fine
 * camera-days, gaps, days not checked, the verification code, how it was issued), the PDF in the reader's language, the details of one
 * certificate (per camera a strip of one square per day and its gaps in local time), "issue now" for a manager and the verification of a
 * code, the text of the QR code or the PDF itself. The server builds, signs and stores; this card reads. A reader without the reports
 * right sees nothing (the card hides itself on 403).
 * REPORTS-ACCESS-2660: `reader` is the same card on סקירה ודוחות › תעודות הקלטה (screens/reports-recordings.ts), where it is the page: the
 * list, the details and the PDF only - no issuing and no verification whatever the caller holds - and a refusal says why instead of an
 * empty page.
 */
@customElement('recording-certificates-card')
export class RecordingCertificatesCard extends LitElement {
  readonly skin = new SkinController(this);
  private readonly phone = new PhoneWidth(this);
  @property({ type: Boolean, reflect: true }) reader = false;
  @state() private data: CertList | null = null;
  @state() private error = '';
  @state() private hidden403 = false;
  @state() private page = 1;
  @state() private month = '';
  @state() private busy = '';
  @state() private msg: { tone: 'ok' | 'err'; text: string } | null = null;
  @state() private detail: CertDetail | null = null;
  @state() private camPage = 1;
  @state() private openGaps = '';
  @state() private gapPage = 1;
  /** the page sizes the measurement chose for this window (0 = the most, see CAMERA_ROWS / GAP_ROWS) */
  @state() private camFit = 0;
  @state() private gapFit = 0;
  private fitFrame = 0;
  /** the window height and width class the page sizes were chosen for: a window that grew taller (or changed class) chooses again; a
   * smaller one only measures again (a phone's URL bar showing and hiding does not reset the pages) */
  private fitAt = 0;
  private fitPhone = false;
  /** REPORTS-ACCESS-2660: the certificates a page holds on the reader's page (0 = not measured yet: HISTORY_ROWS) and the window it was measured in */
  @state() private histFit = 0;
  private histFrame = 0;
  private histWin = { w: 0, h: 0 };
  private readonly onResize = () => {
    if (this.reader && (window.innerWidth !== this.histWin.w || window.innerHeight > this.histWin.h + 96)) this.setHistory(0);
    else this.measureHistory();
    if (!this.detail) return;
    if (window.innerHeight > this.fitAt + 96 || this.phone.matches !== this.fitPhone) {
      const first = (this.camPage - 1) * this.camPer; // the first camera of the page stays on it
      const firstGap = (this.gapPage - 1) * this.gapPer;
      this.camFit = 0;
      this.gapFit = 0;
      this.camPage = Math.floor(first / this.camPer) + 1;
      this.gapPage = Math.floor(firstGap / this.gapPer) + 1;
    } else if (!this.fitFrame) this.fitFrame = requestAnimationFrame(() => void this.fitDetail());
  };
  @state() private verifyOpen = false;
  @state() private mode: VerifyMode = 'code';
  @state() private code = '';
  @state() private qr = '';
  @state() private file: File | null = null;
  @state() private result: CertVerify | null = null;
  @state() private verifyError = '';

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('resize', this.onResize);
    void this.load();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('resize', this.onResize);
    cancelAnimationFrame(this.fitFrame);
    cancelAnimationFrame(this.histFrame);
    this.fitFrame = this.histFrame = 0;
  }

  private get histPer(): number {
    return this.histFit || HISTORY_ROWS;
  }

  /** Another page size, with the first certificate of the page kept on it. */
  private setHistory(rows: number): void {
    const first = (this.page - 1) * this.histPer;
    this.histFit = rows;
    this.page = Math.floor(first / this.histPer) + 1;
  }

  private measureHistory(): void {
    if (this.reader && !this.histFrame) this.histFrame = requestAnimationFrame(() => this.fitHistory());
  }

  /** The reader's page is the history, and it never scrolls: while the shell's scroller runs over, the certificates that overflow leave the
   * page (down to one). The next render measures again until it fits. */
  private fitHistory(): void {
    this.histFrame = 0;
    const rows = [...this.renderRoot.querySelectorAll<HTMLElement>('[data-rc-row]')];
    this.histWin = { w: window.innerWidth, h: window.innerHeight };
    if (rows.length < 2) return;
    let box: Element | null = this;
    while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) {
      const root: Node = box.getRootNode();
      box = box.parentElement ?? (root instanceof ShadowRoot ? root.host : null);
    }
    box ??= document.scrollingElement;
    const over = box ? box.scrollHeight - box.clientHeight : 0;
    if (over > 1) this.setHistory(Math.max(1, rows.length - Math.ceil(over / Math.max(...rows.map((r) => r.offsetHeight), 1))));
  }

  private get camPer(): number {
    const most = this.phone.matches ? CAMERA_ROWS_PHONE : CAMERA_ROWS;
    return this.camFit ? Math.min(most, this.camFit) : most;
  }

  private get gapPer(): number {
    const most = this.phone.matches ? GAP_ROWS_PHONE : GAP_ROWS;
    return this.gapFit ? Math.min(most, this.gapFit) : most;
  }

  updated() {
    this.measureHistory();
    if (this.detail && !this.fitFrame) this.fitFrame = requestAnimationFrame(() => void this.fitDetail());
  }

  /** Smaller pages when the open details dialog would scroll, chosen from the measured overflow in one step: the cameras at the end of the
   * page whose height covers the overflow leave it (the first camera of the page stays on it, down to one camera), then, at one camera on
   * the page, the gap rows that overflow (down to one row). The next render measures again until it fits or both are at their least. */
  private async fitDetail() {
    const dlg = this.renderRoot.querySelector<SwDialog>('sw-dialog[data-rc-detail]');
    if (dlg) await dlg.updateComplete;
    this.fitFrame = 0;
    if (!dlg || !this.detail?.model) return;
    this.fitAt = window.innerHeight;
    this.fitPhone = this.phone.matches;
    const over = dlg.bodyOverflow;
    if (over <= 1) return;
    const per = this.camPer;
    const cams = [...this.renderRoot.querySelectorAll<HTMLElement>('[data-rc-camera]')];
    if (per > 1 && cams.length > 1) {
      let drop = 0;
      for (let i = cams.length - 1, freed = 0; i > 0 && freed < over; i--, drop++) freed += cams[i].getBoundingClientRect().height;
      const next = Math.max(1, Math.min(per, cams.length) - Math.max(1, drop));
      // the page keeps its first camera - or the camera whose gap list is open, which must not vanish under the reader
      const order = problemsFirst(this.detail.model.cameras);
      const open = this.openGaps ? order.findIndex((c) => c.id === this.openGaps) : -1;
      const keep = open >= 0 ? open : (this.camPage - 1) * per;
      this.camFit = next;
      this.camPage = Math.floor(keep / next) + 1;
      return;
    }
    const gapPer = this.gapPer;
    if (this.openGaps && gapPer > 1) {
      const head = this.renderRoot.querySelector<HTMLElement>('[data-rc-gaplist] .h');
      const rowH = Math.max(12, (head?.getBoundingClientRect().height ?? 16) + 4); // a row and the grid's row gap
      const next = Math.max(1, gapPer - Math.max(1, Math.ceil(over / rowH)));
      const first = (this.gapPage - 1) * gapPer;
      this.gapFit = next;
      this.gapPage = Math.floor(first / next) + 1;
    }
  }

  private get uiLang(): 'he' | 'en' {
    return docLang(['en']) === 'en' ? 'en' : 'he';
  }

  private async load() {
    try {
      const d = await recordingCertificates();
      this.data = d;
      this.error = '';
      if (!this.month || !d.months.includes(this.month)) this.month = defaultIssueMonth(d.months);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) this.hidden403 = true;
      else this.error = describeError(err);
    }
  }

  private async issue() {
    if (!this.month) return;
    this.busy = 'issue';
    this.msg = null;
    try {
      const d = await issueRecordingCertificate(this.month);
      this.msg = { tone: 'ok', text: rpt('cIssuedNow') };
      await this.load();
      this.page = 1;
      void this.openDetail(d.id, d);
    } catch (err) {
      this.msg = { tone: 'err', text: describeError(err) };
    } finally {
      this.busy = '';
    }
  }

  private async pdf(c: { id: string; month: string }) {
    this.busy = `pdf:${c.id}`;
    this.msg = null;
    try {
      await downloadRecordingCertificate(c.id, c.month, this.uiLang);
    } catch (err) {
      this.msg = { tone: 'err', text: describeError(err) };
    } finally {
      this.busy = '';
    }
  }

  private async openDetail(id: string, known?: CertDetail) {
    this.camPage = 1;
    this.openGaps = '';
    this.gapPage = 1;
    this.camFit = 0;
    this.gapFit = 0;
    this.detail = known ?? null;
    if (known) return;
    this.busy = `detail:${id}`;
    try {
      this.detail = await recordingCertificate(id);
    } catch (err) {
      this.msg = { tone: 'err', text: describeError(err) };
    } finally {
      this.busy = '';
    }
  }

  private openVerify() {
    this.verifyOpen = true;
    this.result = null;
    this.verifyError = '';
  }

  private get canCheck(): boolean {
    if (this.mode === 'code') return normalCode(this.code) !== null;
    if (this.mode === 'qr') return this.qr.trim().startsWith('SWRC1|');
    return this.file !== null;
  }

  private async check() {
    if (!this.canCheck) return;
    this.busy = 'verify';
    this.result = null;
    this.verifyError = '';
    try {
      this.result =
        this.mode === 'code' ? await verifyCertificateCode(this.code) : this.mode === 'qr' ? await verifyCertificateQr(this.qr.trim()) : await verifyCertificateFile(this.file as File);
    } catch (err) {
      this.verifyError = describeError(err);
    } finally {
      this.busy = '';
    }
  }

  static styles = css`
    :host {
      display: block;
    }
    .num {
      font-variant-numeric: tabular-nums;
    }
    .note {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
    .ok {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
    }
    .err {
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-xs);
    }
    /* the history: one row per certificate */
    .hist {
      display: grid;
    }
    .row {
      display: grid;
      grid-template-columns: minmax(0, 1.5fr) minmax(0, 1.6fr) minmax(0, 1.2fr) auto;
      gap: var(--sw-s-1) var(--sw-s-4);
      align-items: center;
      padding-block: var(--sw-s-3);
      border-block-end: thin solid var(--sw-border);
    }
    .row:last-child {
      border-block-end: 0;
    }
    .mo b {
      display: block;
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text);
    }
    .mo small,
    .res small,
    .meta small {
      display: block;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      margin-block-start: var(--sw-s-1);
    }
    .tags {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-1);
      margin-block-start: var(--sw-s-1);
    }
    .res {
      display: flex;
      align-items: baseline;
      gap: var(--sw-s-2);
      flex-wrap: wrap;
    }
    .pct {
      font-size: var(--sw-fs-xl);
      font-weight: var(--sw-fw-semibold);
      line-height: 1;
      color: var(--sw-text);
    }
    .pct[data-tone='stale'] {
      color: var(--sw-stale-text);
    }
    .pct[data-tone='recorded'] {
      color: var(--sw-success-text);
    }
    .pct[data-tone='invalid'] {
      color: var(--sw-danger-text);
    }
    .meta {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text);
    }
    .meta .warn {
      color: var(--sw-stale-text);
    }
    .acts {
      display: flex;
      gap: var(--sw-s-1);
      justify-content: flex-end;
    }
    .foot {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: space-between;
      gap: var(--sw-s-3);
      margin-block-start: var(--sw-s-3);
    }
    .issue {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      gap: var(--sw-s-2);
    }
    select,
    input,
    textarea {
      min-block-size: var(--sw-touch);
      box-sizing: border-box;
      font: inherit;
    }
    /* the details */
    .sig {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--sw-s-2);
      margin-block-end: var(--sw-s-3);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
    }
    .kpis {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, calc(var(--sw-s-10) * 2.6)), 1fr));
      gap: var(--sw-s-2);
      margin-block-end: var(--sw-s-3);
    }
    .kpi {
      border: thin solid var(--sw-border);
      border-radius: var(--sw-r-md);
      padding: var(--sw-s-2) var(--sw-s-3);
      background: var(--sw-surface);
    }
    .kpi b {
      display: block;
      font-size: var(--sw-fs-lg);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text);
    }
    .kpi span {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
    }
    .kpi[data-tone='stale'] {
      border-color: var(--sw-stale);
    }
    .kpi[data-tone='stale'] b {
      color: var(--sw-stale-text);
    }
    /* cameras taken out of the check during the month: named next to the totals, as on page 1 of the document */
    .left-note {
      color: var(--sw-stale-text);
      font-size: var(--sw-fs-xs);
      margin-block-end: var(--sw-s-2);
    }
    /* the legend, and on the same line the nights that were not checked for gaps within the day (PROOF-FIX-2641): no height of its own */
    .under {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: var(--sw-s-1) var(--sw-s-3);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      margin-block-end: var(--sw-s-2);
    }
    .legend {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-1) var(--sw-s-3);
    }
    .legend span {
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-1);
    }
    .sq {
      display: inline-block;
      inline-size: 0.75rem;
      block-size: 0.75rem;
      border-radius: 2px;
      box-sizing: border-box;
    }
    .sq[data-m='O'] {
      background: var(--sw-success);
    }
    .sq[data-m='W'] {
      background: color-mix(in srgb, var(--sw-accent) 55%, var(--sw-surface));
    }
    .sq[data-m='G'] {
      background: var(--sw-warning);
    }
    .sq[data-m='B'] {
      background: var(--sw-stale-text);
    }
    .sq[data-m='X'] {
      background: color-mix(in srgb, var(--sw-warning) 50%, var(--sw-danger));
    }
    .sq[data-m='U'] {
      background: var(--sw-unknown);
    }
    .sq[data-m='N'] {
      background: transparent;
      border: 1px dashed var(--sw-border-strong);
    }
    .sq[data-m='-'] {
      background: var(--sw-surface-3);
    }
    .cam {
      padding-block: var(--sw-s-2);
      border-block-start: thin solid var(--sw-border);
    }
    .cam-h {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      justify-content: space-between;
      gap: var(--sw-s-1) var(--sw-s-3);
    }
    .cam-h b {
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text);
      overflow-wrap: anywhere;
    }
    .cam-h small {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
    }
    .strip {
      display: grid;
      grid-template-columns: repeat(var(--days, 30), minmax(0, 1fr));
      gap: 2px;
      margin-block: var(--sw-s-1h);
    }
    .strip .sq {
      inline-size: auto;
      block-size: 0.875rem;
    }
    .daynums {
      display: grid;
      grid-template-columns: repeat(var(--days, 30), minmax(0, 1fr));
      gap: 2px;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-2xs);
      text-align: center;
    }
    .facts {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-1) var(--sw-s-3);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
    }
    .facts .warn {
      color: var(--sw-stale-text);
    }
    .gaps {
      display: grid;
      grid-template-columns: auto auto auto auto;
      justify-content: start;
      gap: var(--sw-s-1) var(--sw-s-4);
      margin-block-start: var(--sw-s-1h);
      font-size: var(--sw-fs-xs);
    }
    .gaps .h {
      color: var(--sw-text-2);
    }
    .gaps .whole {
      grid-column: span 2;
      color: var(--sw-stale-text);
    }
    .pg {
      display: flex;
      justify-content: flex-end;
      margin-block-start: var(--sw-s-2);
    }
    /* the details' camera pager: first in the dialog's footer, the actions after it */
    .cam-pager {
      margin-inline-end: auto;
    }
    .gap-pg {
      display: flex;
      justify-content: flex-start;
      margin-block-start: var(--sw-s-1);
    }
    /* a label and its code or key id never part at a line end; the value itself is an LTR isolate */
    /* "Code" and the code: one atomic box (an inline run of mixed directions is split into several boxes by the bidi order, and a plain
       nowrap still lets the line end fall before the box) - never parted at a line end */
    .pair {
      display: inline-block;
      white-space: nowrap;
    }
    /* verify */
    .vform {
      display: grid;
      gap: var(--sw-s-3);
    }
    .vform textarea {
      inline-size: 100%;
      min-block-size: calc(var(--sw-touch) * 2);
      resize: vertical;
    }
    .vform input[type='text'] {
      inline-size: 100%;
      letter-spacing: 0.04em;
    }
    .answer {
      border-radius: var(--sw-r-md);
      padding: var(--sw-s-2) var(--sw-s-3);
      font-size: var(--sw-fs-sm);
      line-height: 1.5;
    }
    .answer[data-tone='ok'] {
      background: var(--sw-success-soft);
      color: var(--sw-success-text);
    }
    .answer[data-tone='warn'] {
      background: var(--sw-stale-soft);
      color: var(--sw-stale-text);
    }
    .answer[data-tone='bad'] {
      background: var(--sw-danger-soft);
      color: var(--sw-danger-text);
    }
    .answer small {
      display: block;
      margin-block-start: var(--sw-s-1);
      color: inherit;
      opacity: 0.85;
    }
    /* the phone: a certificate is two lines - the month and the result, then the meta and the actions */
    @media (max-width: 47.9375em) {
      .row {
        grid-template-columns: minmax(0, 1fr) auto;
      }
      .row .meta {
        grid-column: 1 / -1;
        grid-row: 3;
      }
      .row .acts {
        grid-column: 2;
        grid-row: 1;
      }
      .row .res {
        grid-column: 1 / -1;
      }
      .daynums span:not([data-show]) {
        visibility: hidden;
      }
      /* the details sheet holds one camera without scrolling: the six counts in two rows of three, tighter tiles and gap columns */
      .kpis {
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: var(--sw-s-1h);
        margin-block-end: var(--sw-s-2);
      }
      .kpi {
        padding: var(--sw-s-1h) var(--sw-s-2);
      }
      .kpi b {
        font-size: var(--sw-fs-md);
      }
      .sig {
        margin-block-end: var(--sw-s-2);
      }
      .gaps {
        column-gap: var(--sw-s-2);
      }
    }
    ${ltrStyles}
    :host([data-skin='bubble']) select,
    :host([data-skin='bubble']) input {
      min-block-size: var(--sw-touch-desktop);
    }
  `;

  private gapsWord(n: number) {
    return n === 0 ? rpt('cGapsNone') : n === 1 ? rpt('cGapsOne') : rpt('cGaps', { n });
  }

  /** The gaps of a certificate in words. PROOF-FIX-2641: never "no gaps" while some of its nights were not checked for gaps within the day
   * (`weak`: how many camera-days; null = some, a certificate of an older version did not count them) - then that is what it says. */
  private gapsCell(n: number, weak: number | null) {
    const said = n > 0 || weak === 0;
    return html`${said ? html`<span class=${n ? 'warn' : ''} data-rc-gaps>${this.gapsWord(n)}</span>` : nothing}${weak === 0
      ? nothing
      : html`${said ? ' · ' : nothing}<span data-rc-weak>${this.weakWord(weak)}</span>`}`;
  }

  /** "12 of 480 camera-days fine"; with partly checked days: "fully checked and fine", so they do not read as faults. */
  private fineWord(t: { ok_days: number; camera_days: number; weaker_days: number }) {
    return rpt(t.weaker_days ? 'cFineFull' : 'cFine', { a: t.ok_days, b: t.camera_days });
  }

  private weakWord(weak: number | null) {
    return weak === null ? rpt('cWeakSome') : rpt('cWeak', { n: weak });
  }

  private dur(seconds: number) {
    const { h, m } = hm(seconds);
    return h && m ? rpt('durHm', { h, m }) : h ? rpt('durH', { h }) : rpt('durM', { m });
  }

  /** One certificate of the history. A certificate that failed the server's integrity check (review 13.12 H2) carries no numbers: it
   * reads "not valid", offers its details (which say why) and no PDF. */
  private historyRow(c: CertEntry) {
    const t = c.valid ? c.totals : null;
    const tone = t ? resultTone(t) : 'invalid';
    const how = c.trigger === 'auto' ? rpt('cAuto') : c.issued_by ? rpt('cBy', { name: c.issued_by }) : rpt('cByAnon');
    return html`<div class="row" data-rc-row=${c.id} data-rc-month=${c.month} data-rc-tone=${tone}>
      <div class="mo">
        <b>${monthName(c.month, this.uiLang)}</b>
        <small class="ltr num">${dayDots(c.first_day)} – ${dayDots(c.last_day)}</small>
        ${!c.complete || !c.newest || !t
          ? html`<div class="tags">
              ${!t ? html`<sw-badge kind="error" label=${rpt('cInvalid')} title=${rpt('cInvalidTip')} data-rc-invalid></sw-badge>` : nothing}
              ${!c.complete ? html`<sw-badge kind="partial" label=${rpt('cInterim')} title=${rpt('cInterimTip', { d: dayDots(c.last_day) })} data-rc-interim></sw-badge>` : nothing}
              ${!c.newest ? html`<sw-badge kind="neutral" label=${rpt('cReplaced')} data-rc-replaced></sw-badge>` : nothing}
            </div>`
          : nothing}
      </div>
      <div class="res">
        ${t
          ? html`<span class="pct num" data-tone=${tone} data-rc-pct>${t.ok_pct}%</span>
              <small class="num">${this.fineWord(t)}</small>`
          : html`<span class="pct" data-tone="invalid" data-rc-pct>—</span>`}
      </div>
      <div class="meta">
        ${t
          ? html`${this.gapsCell(t.gaps, t.events_days)}${t.not_checked_days ? html` · <span class="warn" data-rc-notchecked>${rpt('cNotChecked', { n: t.not_checked_days })}</span>` : nothing}`
          : nothing}
        <small><span class="pair">${rpt('cCode')} <span class="ltr num" data-rc-code>${c.code}</span></span> · ${how}</small>
      </div>
      <div class="acts">
        <sw-button size="sm" variant="ghost" icon="list" data-rc-details ?disabled=${this.busy === `detail:${c.id}`} @click=${() => void this.openDetail(c.id)}>${rpt('cDetails')}</sw-button>
        ${t
          ? html`<sw-button size="sm" icon="download" data-rc-pdf ?disabled=${this.busy === `pdf:${c.id}`} @click=${() => void this.pdf(c)}>${this.busy === `pdf:${c.id}` ? rpt('cPdfBusy') : rpt('cPdf')}</sw-button>`
          : nothing}
      </div>
    </div>`;
  }

  private subheading(d: CertList): string {
    if (!d.enabled) return rpt('cSubCheckOff');
    if (!d.auto.on) return rpt(this.reader ? 'rSubOff' : 'cSubOff'); // a reader cannot issue by hand
    return rpt('cSubAuto', { month: monthName(d.auto.month, this.uiLang), at: dayTimeText(d.auto.at) });
  }

  /** "Issue now" (a manager) and the verification - not on the reader's page. */
  private renderFoot(d: CertList) {
    return html`<div class="foot">
      ${d.can_issue
        ? html`<div class="issue" data-rc-issue>
            ${d.months.length
              ? html`<sw-field label=${rpt('cIssueMonth')}><select data-rc-month @change=${(e: Event) => (this.month = (e.target as HTMLSelectElement).value)}>
                    ${d.months.map((m) => html`<option value=${m} .selected=${m === this.month}>${monthName(m, this.uiLang)}</option>`)}
                  </select></sw-field>
                  <sw-button size="sm" variant="primary" data-rc-issue-btn ?disabled=${this.busy === 'issue' || !this.month} @click=${() => void this.issue()}>${this.busy === 'issue' ? rpt('cIssuing') : rpt('cIssue')}</sw-button>`
              : html`<span class="note" data-rc-nomonths>${rpt('cNoMonths')}</span>`}
          </div>`
        : html`<span></span>`}
      <sw-button size="sm" variant="ghost" icon="shield" data-rc-verify @click=${() => this.openVerify()}>${rpt('cVerify')}</sw-button>
    </div>`;
  }

  render() {
    if (this.hidden403)
      return this.reader ? html`<sw-card data-rc-card><sw-state-panel state="forbidden" heading=${rpt('rForbidden')} hint=${rpt('rForbiddenHint')} data-rc-forbidden></sw-state-panel></sw-card>` : nothing;
    const head = this.reader ? '' : rpt('cTitle'); // the page's own title names it
    if (this.error && !this.data)
      return html`<sw-card heading=${head} data-rc-card><sw-state-panel compact state="error" heading=${rpt('cTitle')} hint=${this.error} actionLabel=${rpt('cRetry')} @action=${() => void this.load()} data-rc-error></sw-state-panel></sw-card>`;
    const d = this.data;
    if (!d) return html`<sw-card heading=${head} data-rc-card><sw-state-panel compact state="loading" heading=${rpt('cLoading')}></sw-state-panel></sw-card>`;
    const hist = pageOf(d.certificates, this.page, this.histPer);
    return html`<sw-card heading=${head} subheading=${this.subheading(d)} data-rc-card>
        ${this.reader ? html`<div class="note" data-rc-when>${this.subheading(d)}</div>` : nothing}
        ${d.certificates.length ? html`<div class="hist" data-rc-history>${hist.rows.map((c) => this.historyRow(c))}</div>` : html`<div class="note" data-rc-empty>${rpt('cEmpty')}</div>`}
        ${hist.pages > 1 ? html`<div class="pg"><sw-pager .page=${hist.page} .pages=${hist.pages} data-rc-pager @page-change=${(e: CustomEvent<{ page: number }>) => (this.page = e.detail.page)}></sw-pager></div>` : nothing}
        ${this.reader ? nothing : this.renderFoot(d)}
        ${this.msg ? html`<div class=${this.msg.tone} role="status" data-rc-msg>${this.msg.text}</div>` : nothing}
      </sw-card>
      ${this.renderDetail()} ${this.renderVerify()}`;
  }

  // ---------------------------------------------------------------- one certificate

  private camera(c: CertCamera, first: string, days: number, periodFirst: string): TemplateResult {
    const strip = stripDays(c.marks, first);
    const open = this.openGaps === c.id;
    const notes: string[] = [];
    if (c.in_service_from > periodFirst) notes.push(rpt('dAdded', { d: dayDots(c.in_service_from) }));
    if (c.status === 'removed') notes.push(rpt('dRemoved', { d: dayDots(c.in_service_to) }));
    if (c.status === 'excluded' && c.left) notes.push(rpt('dLeftExcluded', { d: dayDots(c.in_service_to) }));
    else if (c.excluded_now) notes.push(rpt('dExcludedNow'));
    const weak = eventsNights(c);
    if (weak === null || weak > 0) notes.push(weak === null ? rpt('dEventsSome') : rpt('dEventsN', { n: weak }));
    if (c.days_filling) notes.push(rpt('dFilling', { n: c.days_filling }));
    if (c.gaps_capped) notes.push(rpt('dCapped'));
    return html`<div class="cam" data-rc-camera=${c.id}>
      <div class="cam-h">
        <span><b>${c.name}</b>${c.recorder ? html` <small>· ${c.recorder}</small>` : nothing}</span>
        <span class="num" data-rc-cam-pct>${c.ok_pct}%</span>
      </div>
      <div class="strip" style=${`--days:${days}`} role="img" aria-label=${`${c.name}: ${rpt('kOf', { a: c.days_ok, b: c.days_in_service })}`} data-rc-strip=${c.marks}>
        ${strip.map((s) => html`<span class="sq" data-m=${s.mark} title=${rpt('dayTip', { d: dayDots(s.day), w: rpt(markWord(s.mark)) })}></span>`)}
      </div>
      <div class="daynums" style=${`--days:${days}`} aria-hidden="true">
        ${strip.map((s, i) => html`<span ?data-show=${i === 0 || i === strip.length - 1 || s.n % 5 === 0}>${i === 0 || i === strip.length - 1 || s.n % 5 === 0 ? s.n : ''}</span>`)}
      </div>
      <div class="facts">
        <span>${rpt('dInService', { n: c.days_in_service })}</span>
        <span>${rpt('kFine')}: <span class="num">${c.days_ok}</span></span>
        ${c.days_below ? html`<span class="warn">${rpt('kBelow')}: <span class="num">${c.days_below}</span></span>` : nothing}
        ${c.days_not_checked ? html`<span class="warn">${rpt('kNotChecked')}: <span class="num">${c.days_not_checked}</span></span>` : nothing}
        ${notes.map((n) => html`<span>${n}</span>`)}
        ${c.gaps_count
          ? html`<sw-button size="sm" variant="ghost" data-rc-gaps-toggle=${c.id} @click=${() => ((this.openGaps = open ? '' : c.id), (this.gapPage = 1))}>${open ? rpt('dHideGaps') : rpt('dShowGaps', { n: c.gaps_count })}</sw-button>`
          : html`<span data-rc-nogaps>${rpt(weak === 0 ? 'cGapsNone' : 'dNoEmptyDay')}</span>`}
      </div>
      ${open ? this.gapList(c.gaps, c.gaps_more) : nothing}
    </div>`;
  }

  private gapList(gaps: CertGap[], more: number) {
    const pg = pageOf(gaps, this.gapPage, this.gapPer);
    return html`<div class="gaps" data-rc-gaplist>
        <span class="h">${rpt('gDay')}</span><span class="h">${rpt('gStart')}</span><span class="h">${rpt('gEnd')}</span><span class="h">${rpt('gLen')}</span>
        ${pg.rows.map((g) =>
          g.whole_day
            ? html`<span class="ltr num">${dayDots(g.day)}</span><span class="whole">${rpt('gWhole')}</span><span class="num">${this.dur(g.s)}</span>`
            : html`<span class="ltr num">${dayDots(g.day)}</span><span class="ltr num">${g.start_local}</span><span class="ltr num">${g.end_local}</span><span class="num">${this.dur(g.s)}</span>`,
        )}
      </div>
      ${pg.pages > 1
        ? html`<div class="gap-pg"><sw-pager .page=${pg.page} .pages=${pg.pages} data-rc-gap-pager @page-change=${(e: CustomEvent<{ page: number }>) => (e.stopPropagation(), (this.gapPage = e.detail.page))}></sw-pager></div>`
        : nothing}
      ${more ? html`<div class="ok" data-rc-more-gaps>${rpt('dMoreGaps', { n: more })}</div>` : nothing}`;
  }

  private renderDetail() {
    const c = this.detail;
    if (!c) return nothing;
    const m = c.valid ? c.model : null;
    const t = c.totals; // the signed totals and the result's one word (a valid certificate always has them)
    if (!m || !t) return this.renderInvalid(c);
    const tone = resultTone(t);
    const weak = t.events_days;
    const cams = pageOf(problemsFirst(m.cameras), this.camPage, this.camPer);
    return html`<sw-dialog open xl heading=${rpt('dHeading', { month: monthName(c.month, this.uiLang) })}
      subheading=${rpt('dSub', { a: dayDots(m.first_day), b: dayDots(m.last_day), zone: m.zone })} data-rc-detail=${c.id}
      @close=${() => (this.detail = null)}>
      <div class="sig" data-rc-sig=${c.signature.valid ? 'valid' : 'invalid'}>
        <sw-badge kind=${c.signature.valid ? 'recorded' : 'error'} label=${c.signature.valid ? rpt('dSigOk') : rpt('dSigBad')}></sw-badge>
        <span class="pair">${rpt('cCode')} <span class="ltr num" data-rc-detail-code>${c.code}</span></span>
        <span class="pair">${rpt('dSigKey')} <span class="ltr num">${c.kid}</span></span>
        <span>${rpt('cIssued', { at: dayTimeText(c.issued_at) })} · ${c.trigger === 'auto' ? rpt('cAuto') : c.issued_by ? rpt('cBy', { name: c.issued_by }) : rpt('cByAnon')}</span>
        ${!c.complete ? html`<sw-badge kind="partial" label=${rpt('cInterim')}></sw-badge>` : nothing}
      </div>
      <div class="kpis" data-rc-kpis>
        <div class="kpi" data-tone=${tone}><b class="num">${t.ok_pct}%</b><span>${rpt(t.weaker_days ? 'kPctFull' : 'kPct')}</span></div>
        <div class="kpi"><b class="num">${rpt('kOf', { a: t.ok_days, b: t.camera_days })}</b><span>${rpt('kFine')}</span></div>
        <div class="kpi" data-tone=${t.gaps ? 'stale' : 'none'}><b class="num">${t.gaps}</b><span>${rpt(weak === 0 ? 'kGaps' : 'kGapsFound')}</span></div>
        <div class="kpi" data-tone=${t.below_days ? 'stale' : 'none'}><b class="num">${t.below_days}</b><span>${rpt('kBelow')}</span></div>
        <div class="kpi"><b class="num">${t.unknown_days}</b><span>${rpt('kUnknownD')}</span></div>
        <div class="kpi" data-tone=${t.not_checked_days ? 'stale' : 'none'}><b class="num">${t.not_checked_days}</b><span>${rpt('kNotChecked')}</span></div>
      </div>
      ${m.left.length ? html`<div class="left-note" data-rc-left>${rpt('dLeft', { names: m.left.join(', ') })}</div>` : nothing}
      <div class="under">
        <div class="legend" aria-hidden="true">${MARKS.map((mk) => html`<span><i class="sq" data-m=${mk}></i>${rpt(markWord(mk))}</span>`)}</div>
        ${weak === 0 ? nothing : html`<span data-rc-weak-note>${this.weakWord(weak)}</span>`}
      </div>
      ${cams.rows.map((cam) => this.camera(cam, m.first_day, m.days, m.first_day))}
      ${m.excluded.length ? html`<div class="ok" data-rc-excluded>${rpt('dExcluded', { names: m.excluded.join(', ') })}</div>` : nothing}
      ${cams.pages > 1 ? html`<sw-pager slot="footer" class="cam-pager" .page=${cams.page} .pages=${cams.pages} data-rc-cam-pager @page-change=${(e: CustomEvent<{ page: number }>) => ((this.camPage = e.detail.page), (this.openGaps = ''), (this.gapPage = 1))}></sw-pager>` : nothing}
      <sw-button slot="footer" size="sm" icon="download" data-rc-detail-pdf ?disabled=${this.busy === `pdf:${c.id}`} @click=${() => void this.pdf(c)}>${this.busy === `pdf:${c.id}` ? rpt('cPdfBusy') : rpt('cPdf')}</sw-button>
      <sw-button slot="footer" size="sm" variant="ghost" data-rc-close @click=${() => (this.detail = null)}>${rpt('dClose')}</sw-button>
    </sw-dialog>`;
  }

  /** The details of a certificate that failed the integrity check: why, and nothing to read or print from it. */
  private renderInvalid(c: CertDetail) {
    return html`<sw-dialog open heading=${rpt('dHeading', { month: monthName(c.month, this.uiLang) })} data-rc-detail=${c.id} @close=${() => (this.detail = null)}>
      <div class="sig" data-rc-sig="invalid">
        <sw-badge kind="error" label=${rpt('dSigBad')}></sw-badge>
        <span class="pair">${rpt('cCode')} <span class="ltr num" data-rc-detail-code>${c.code}</span></span>
      </div>
      <div class="answer" data-tone="bad" role="status" data-rc-invalid-note>${rpt('dInvalid')}</div>
      <sw-button slot="footer" size="sm" variant="ghost" data-rc-close @click=${() => (this.detail = null)}>${rpt('dClose')}</sw-button>
    </sw-dialog>`;
  }

  // ---------------------------------------------------------------- verification

  private answer() {
    if (this.verifyError) return html`<div class="answer" data-tone="bad" role="status" data-rc-answer="error">${this.verifyError}</div>`;
    const r = this.result;
    if (!r) return nothing;
    const { word, tone } = verifyWord(r);
    const cert = r.certificate;
    const month = cert ? monthName(cert.month, this.uiLang) : r.statement?.month ? monthName(r.statement.month, this.uiLang) : '';
    const about = month ? (r.site ? rpt('vFor', { month, site: r.site }) : rpt('vForNoSite', { month })) : '';
    return html`<div class="answer" data-tone=${tone} role="status" data-rc-answer=${word}>
      ${rpt(word, { code: r.newer?.code ?? '' })}
      ${about ? html`<small>${about}${cert ? html` · <span class="ltr num">${cert.code}</span>` : nothing}</small>` : nothing}
      ${cert?.totals ? html`<small>${this.fineWord(cert.totals)} · ${cert.totals.ok_pct}% · ${this.gapsCell(cert.totals.gaps, cert.totals.events_days)}</small>` : nothing}
    </div>`;
  }

  private renderVerify() {
    if (!this.verifyOpen) return nothing;
    const modes = [
      { value: 'code' as const, label: rpt('vByCode') },
      { value: 'qr' as const, label: rpt('vByQr') },
      { value: 'file' as const, label: rpt('vByFile') },
    ];
    return html`<sw-dialog open heading=${rpt('vHeading')} subheading=${rpt('vSub')} data-rc-verify-dialog @close=${() => (this.verifyOpen = false)}>
      <div class="vform">
        <sw-segmented radio block size="sm" label=${rpt('vHeading')} .options=${modes} value=${this.mode} data-rc-mode
          @change=${(e: CustomEvent<SegmentedChange>) => ((this.mode = e.detail.value as VerifyMode), (this.file = null), (this.result = null), (this.verifyError = ''))}></sw-segmented>
        ${this.mode === 'code'
          ? html`<sw-field label=${rpt('vCodeLabel')}><input type="text" class="ltr num" dir="ltr" autocomplete="off" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX" data-rc-code-input
              .value=${this.code} @input=${(e: Event) => ((this.code = (e.target as HTMLInputElement).value), (this.result = null))}
              @keydown=${(e: KeyboardEvent) => e.key === 'Enter' && void this.check()} /></sw-field>`
          : this.mode === 'qr'
            ? html`<sw-field label=${rpt('vQrLabel')}><textarea class="ltr" dir="ltr" spellcheck="false" data-rc-qr-input .value=${this.qr}
                @input=${(e: Event) => ((this.qr = (e.target as HTMLTextAreaElement).value), (this.result = null))}></textarea></sw-field>`
            : html`<sw-field label=${rpt('vFileLabel')}><input type="file" accept="application/pdf,.pdf" data-rc-file-input
                @change=${(e: Event) => ((this.file = (e.target as HTMLInputElement).files?.[0] ?? null), (this.result = null))} /></sw-field>`}
        ${this.answer()}
      </div>
      <sw-button slot="footer" size="sm" variant="primary" data-rc-check ?disabled=${!this.canCheck || this.busy === 'verify'} @click=${() => void this.check()}>${this.busy === 'verify' ? rpt('vChecking') : rpt('vCheck')}</sw-button>
      <sw-button slot="footer" size="sm" variant="ghost" data-rc-close @click=${() => (this.verifyOpen = false)}>${rpt('dClose')}</sw-button>
    </sw-dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'recording-certificates-card': RecordingCertificatesCard;
  }
}
