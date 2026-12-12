import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import './sw-badge';
import './sw-button';
import './sw-card';
import './sw-field';
import './sw-state-panel';
import { describeError } from '../api/client';
import { dayText, dayTimeText } from '../api/day-format';
import { checkRecordingProof, downloadCertificate, recordingProof } from '../api/recording-proof';
import { daysOf, hoursOf, minutesOf, previousMonth, reasonWord, sortCameras, stateTone, stateWord, type ProofCamera } from '../api/recording-proof-logic';
import type { RecordingProofResults as ProofResults } from '../api/generated/wire-recording-proof';
import { docLang } from '../i18n/core';
import { rpt } from '../i18n/recording-proof';
import { SkinController } from '../design/skin';
import { ltrStyles } from '../styles/fragments';

/** Rows shown before "more" (a page, not a scrolling list). */
const FIRST_ROWS = 8;

/**
 * RECORDING-PROOF-2640: the recording proof on אחסון ותוכנית הקלטה - the newest night per camera (recorded hours, gaps, days kept
 * against the target), the night's counts, "check yesterday again" for a manager and the monthly certificate (PDF) for whoever may read
 * the building report. The server reads the recorder at night; this card only reads the stored results. Short labels only.
 */
@customElement('recording-proof-card')
export class RecordingProofCard extends LitElement {
  readonly skin = new SkinController(this);
  @state() private data: ProofResults | null = null;
  @state() private error = '';
  @state() private busy = false;
  @state() private certBusy = false;
  @state() private msg: { tone: 'ok' | 'err'; text: string } | null = null;
  @state() private month = previousMonth();
  @state() private all = false;

  connectedCallback() {
    super.connectedCallback();
    void this.load();
  }

  private async load() {
    try {
      this.data = await recordingProof();
      this.error = '';
    } catch (err) {
      this.error = describeError(err);
    }
  }

  private async check() {
    this.busy = true;
    this.msg = null;
    try {
      const r = await checkRecordingProof();
      this.data = r;
      this.msg = { tone: 'ok', text: r.checked ? rpt('checkQueued') : rpt('checkSkipped') };
    } catch (err) {
      this.msg = { tone: 'err', text: describeError(err) };
    } finally {
      this.busy = false;
    }
  }

  private async certificate() {
    if (!/^\d{4}-\d{2}$/.test(this.month)) return;
    this.certBusy = true;
    this.msg = null;
    try {
      await downloadCertificate(this.month, docLang(['en']));
    } catch (err) {
      this.msg = { tone: 'err', text: describeError(err) };
    } finally {
      this.certBusy = false;
    }
  }

  static styles = css`
    :host {
      display: block;
    }
    .kpis {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, calc(var(--sw-s-10) * 3)), 1fr));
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
    .kpi[data-tone='warn'] {
      border-color: var(--sw-stale);
    }
    .tbl {
      display: grid;
    }
    .r {
      display: grid;
      grid-template-columns: minmax(0, 2fr) minmax(0, 1.4fr) minmax(0, 0.8fr) minmax(0, 1.3fr) minmax(0, 1fr);
      gap: var(--sw-s-1) var(--sw-s-3);
      align-items: center;
      padding-block: var(--sw-s-2);
      border-block-end: thin solid var(--sw-border);
      font-size: var(--sw-fs-sm);
    }
    .r.h {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-medium);
      padding-block: var(--sw-s-1);
    }
    .r small {
      display: block;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
    }
    .nm {
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    .num {
      font-variant-numeric: tabular-nums;
    }
    .more {
      margin-block-start: var(--sw-s-2);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      gap: var(--sw-s-3) var(--sw-s-3h);
      margin-block-start: var(--sw-s-3);
    }
    .cert {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      gap: var(--sw-s-2);
    }
    .cert input {
      min-block-size: var(--sw-touch);
      box-sizing: border-box;
    }
    .note,
    .ok {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      margin-block-start: var(--sw-s-2);
    }
    .err {
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-xs);
    }
    .lab {
      display: none;
    }
    /* the phone: two lines per camera - the name and the state, then recorded / gaps / days kept in three small columns */
    @media (max-width: 47.9375em) {
      .r.h {
        display: none;
      }
      .r {
        grid-template-columns: repeat(3, minmax(0, 1fr));
        row-gap: var(--sw-s-1h);
      }
      .r > .nm {
        grid-column: 1 / 3;
      }
      .r > .st {
        justify-self: end;
      }
      .r .cell {
        display: flex;
        flex-direction: column;
      }
      .lab {
        display: block;
        color: var(--sw-text-2);
        font-size: var(--sw-fs-xs);
      }
    }
    ${ltrStyles}
    :host([data-skin='bubble']) .cert input {
      min-block-size: var(--sw-touch-desktop);
    }
  `;

  private row(c: ProofCamera) {
    const word = stateWord(c);
    const reason = reasonWord(c);
    const judged = c.state !== 'off' && c.state !== 'excluded' && !!c.day;
    const longest = minutesOf(c.longest_gap_s);
    const some = longest >= 120 ? rpt('gapsSomeH', { n: c.gaps.length, h: hoursOf(c.longest_gap_s) }) : rpt('gapsSome', { n: c.gaps.length, m: longest });
    const gaps = !judged || c.gap_state === 'unknown' ? '—' : c.gaps.length ? some : rpt('gapsNone');
    const kept = judged && c.days_kept !== null ? rpt('keptOf', { d: daysOf(c.days_kept), t: c.target_days }) : '—';
    return html`<div class="r" data-rp-camera=${c.id} data-rp-state=${c.state}>
      <span class="nm">${c.name}${c.expect === 'events' && judged ? html`<small>${rpt('byEvents')}</small>` : nothing}${reason ? html`<small data-rp-reason=${reason}>${rpt(reason)}</small>` : nothing}</span>
      <span class="st"><sw-badge kind=${stateTone(c)} label=${rpt(word)} data-rp-word=${word}></sw-badge></span>
      <span class="cell num"><span class="lab">${rpt('colRecorded')}</span>${judged && c.recorded_s !== null ? rpt('hours', { h: hoursOf(c.recorded_s) }) : '—'}</span>
      <span class="cell"><span class="lab">${rpt('colGaps')}</span><span class="num" data-rp-gaps>${gaps}</span></span>
      <span class="cell"><span class="lab">${rpt('colKept')}</span><span class="num" data-rp-kept>${kept}</span></span>
    </div>`;
  }

  render() {
    const head = rpt('title');
    if (this.error && !this.data) return html`<sw-card heading=${head} data-rp-card><sw-state-panel compact state="error" heading=${head} hint=${this.error} actionLabel=${rpt('checkAgain')} @action=${() => void this.load()} data-rp-error></sw-state-panel></sw-card>`;
    const d = this.data;
    if (!d) return html`<sw-card heading=${head} data-rp-card><sw-state-panel compact state="loading" heading=${rpt('loading')}></sw-state-panel></sw-card>`;
    const sub = d.enabled
      ? [d.progress.checked ? rpt('night', { day: dayText(`${d.day}T12:00:00`) }) : rpt('noNight'), rpt('progress', { c: d.progress.checked, t: d.progress.total }), rpt('nextCheck', { t: dayTimeText(d.next_check_at) })].join(' · ')
      : rpt('sub');
    const cams = sortCameras(d.cameras);
    const shown = this.all ? cams : cams.slice(0, FIRST_ROWS);
    return html`<sw-card heading=${head} subheading=${sub} data-rp-card data-rp-enabled=${d.enabled ? 'true' : 'false'}>
      ${!d.enabled
        ? html`<div class="note" data-rp-off>${rpt('off')}</div>`
        : html`<div class="kpis" data-rp-kpis>
            <div class="kpi" data-rp-kpi="ok"><b class="num">${d.counts.ok}</b><span>${rpt('kOk')}</span></div>
            <div class="kpi" data-rp-kpi="warn" data-tone=${d.counts.warn ? 'warn' : 'none'}><b class="num">${d.counts.warn}</b><span>${rpt('kWarn')}</span></div>
            <div class="kpi" data-rp-kpi="unknown"><b class="num">${d.counts.unknown}</b><span>${rpt('kUnknown')}</span></div>
            <div class="kpi" data-rp-kpi="target"><b class="num">${d.required_days}</b><span>${rpt('kTarget')}</span></div>
          </div>
          ${cams.length
            ? html`<div class="tbl" data-rp-table>
                <div class="r h"><span>${rpt('colCamera')}</span><span>${rpt('colState')}</span><span>${rpt('colRecorded')}</span><span>${rpt('colGaps')}</span><span>${rpt('colKept')}</span></div>
                ${shown.map((c) => this.row(c))}
              </div>
              ${cams.length > FIRST_ROWS ? html`<div class="more"><sw-button size="sm" variant="ghost" data-rp-more @click=${() => (this.all = !this.all)}>${this.all ? rpt('less') : rpt('more', { n: cams.length - FIRST_ROWS })}</sw-button></div>` : nothing}`
            : html`<div class="note" data-rp-empty>${rpt('empty')}</div>`}
          <div class="note">${rpt('note')}</div>`}
      <div class="actions">
        ${d.can_manage && d.enabled ? html`<sw-button size="sm" icon="refresh" data-rp-check ?disabled=${this.busy} @click=${() => void this.check()}>${this.busy ? rpt('checking') : rpt('checkAgain')}</sw-button>` : nothing}
        ${d.can_certificate ? html`<div class="cert" data-rp-cert>
          <sw-field label=${rpt('certMonth')}><input class="ltr" type="month" data-rp-month .value=${this.month} @input=${(e: Event) => (this.month = (e.target as HTMLInputElement).value)} /></sw-field>
          <sw-button size="sm" icon="download" data-rp-download ?disabled=${this.certBusy || !/^\d{4}-\d{2}$/.test(this.month)} @click=${() => void this.certificate()}>${this.certBusy ? rpt('certBusy') : rpt('certDownload')}</sw-button>
        </div>` : nothing}
        ${this.msg ? html`<span class=${this.msg.tone} role="status" data-rp-msg>${this.msg.text}</span>` : nothing}
      </div>
    </sw-card>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'recording-proof-card': RecordingProofCard;
  }
}
