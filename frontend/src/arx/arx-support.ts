import { LitElement, html, css, nothing, unsafeCSS, type TemplateResult } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import '../components/sw-badge';
import '../components/sw-button';
import '../components/sw-dialog';
import '../components/sw-icon';
import '../components/sw-pager';
import '../components/sw-segmented';
import '../components/sw-state-panel';
import { ApiError, apiUrl, describeError } from '../api/client';
import { fmtWhen } from '../api/access';
import { Countdown, supportCheck, supportFinish, supportSession, supportTechnical, type SupportSession, type SupportTechnical } from '../api/support-window';
import { confirmDialog } from '../components/confirm-dialog';
import { PollController } from '../components/poll-controller';
import { leftText, sup } from '../i18n/support-window';
import { currentUiLang, writeMirror } from '../i18n/ui-lang-boot';
import { PHONE_MQ } from '../design/mobile-polish-css';

type Tab = 'system' | 'recorders' | 'cameras';
type Kind = 'live' | 'partial' | 'error' | 'neutral';
interface Item {
  id: string;
  title: string;
  detail: string;
  kind: Kind;
  word: string;
  camera?: boolean;
}
interface RemoteVideo {
  default_profile?: 'main' | 'sub';
  mse_fallback?: boolean;
}

const CARD_MIN_W = 280;
const CARD_H = 104;
const GAP = 12;

/**
 * SUPPORT-WINDOW-2670: the whole of the product for the installer of a support window (remote channel only; boot.ts mounts it INSTEAD of the
 * application shell when /me carries `support_window`). The state of the system, its recorders and its cameras, "check again", the
 * diagnostics file and the live picture when the manager ticked them, the time left, and "I'm done". The page never scrolls: a region of
 * equal cards, and pages when they do not fit. What may be seen is decided by the server for every request (backend
 * services/support_windows.py); nothing here hides something the server would give.
 */
@customElement('arx-support')
export class ArxSupport extends LitElement {
  /** /me.remote: how the installation plays video outside the building. */
  @property({ attribute: false }) remoteVideo: RemoteVideo | null = null;
  @state() private session: SupportSession | null = null;
  @state() private tech: SupportTechnical | null = null;
  @state() private tab: Tab = 'system';
  @state() private page = 1;
  @state() private perPage = 6;
  @state() private busy = false;
  @state() private note = '';
  @state() private offline = false;
  @state() private closed = false;
  @state() private detail: Item | null = null;
  @state() private watching: Item | null = null;
  @query('.grid') private grid?: HTMLElement;
  private readonly countdown = new Countdown();
  private readonly poll = new PollController(this);
  private ro: ResizeObserver | null = null;

  static styles = css`
    :host {
      position: fixed;
      inset: 0;
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-3);
      overflow: hidden;
      box-sizing: border-box;
      padding: max(var(--sw-s-4), env(safe-area-inset-top)) max(var(--sw-s-4), env(safe-area-inset-right))
        max(var(--sw-s-4), env(safe-area-inset-bottom)) max(var(--sw-s-4), env(safe-area-inset-left));
      font-family: var(--sw-font);
      color: var(--sw-text);
      background: var(--sw-bg);
    }
    header,
    .bar {
      display: flex;
      align-items: center;
      gap: var(--sw-s-3);
      flex-wrap: wrap;
    }
    .who {
      flex: 1 1 var(--sw-grid-min);
      min-inline-size: 0;
    }
    h1 {
      margin: 0;
      font-size: var(--sw-fs-lg);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading);
    }
    .sub {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
    .left {
      font-weight: var(--sw-fw-semibold);
      font-variant-numeric: tabular-nums;
    }
    .actions {
      display: flex;
      gap: var(--sw-s-2);
      flex-wrap: wrap;
    }
    .bar sw-segmented {
      flex: 0 1 auto;
    }
    .grow {
      flex: 1;
    }
    .grid {
      flex: 1;
      min-block-size: 0;
      overflow: hidden;
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(${CARD_MIN_W}px, 100%), 1fr));
      grid-auto-rows: ${CARD_H}px;
      align-content: start;
      gap: ${GAP}px;
    }
    .item {
      font: inherit;
      color: inherit;
      text-align: start;
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-1);
      min-inline-size: 0;
      padding: var(--sw-s-3);
      border: thin solid var(--sw-border);
      border-radius: var(--sw-card-radius, var(--sw-r-md));
      background: var(--sw-card-bg, var(--sw-surface));
      box-shadow: var(--sw-card-shadow, var(--sw-shadow-1));
      cursor: pointer;
    }
    .item:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: calc(var(--sw-focus-w) * -1);
    }
    .row {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      inline-size: 100%;
    }
    .row b {
      flex: 1;
      min-inline-size: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-weight: var(--sw-fw-semibold);
      font-size: var(--sw-fs-sm);
    }
    .d {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      line-height: 1.45;
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
      overflow: hidden;
      overflow-wrap: anywhere;
    }
    .center {
      flex: 1;
      display: grid;
      place-items: center;
    }
    .full {
      line-height: 1.6;
      overflow-wrap: anywhere;
    }
    sw-live-player {
      display: block;
      inline-size: 100%;
      aspect-ratio: 16 / 9;
    }
    @media ${unsafeCSS(PHONE_MQ)} {
      :host {
        gap: var(--sw-s-2);
      }
      .bar sw-segmented {
        flex: 1 1 100%;
      }
      .actions {
        inline-size: 100%;
      }
      .actions sw-button {
        flex: 1 1 auto;
      }
    }
  `;

  connectedCallback() {
    super.connectedCallback();
    void this.load();
    this.poll.every('session', 20_000, () => this.readSession(), { when: () => !this.closed });
    this.poll.every('tech', 60_000, () => this.readTech(), { when: () => !this.closed && !this.busy });
    this.poll.every('clock', 5_000, () => this.clock(), { when: () => !this.closed });
    this.ro = new ResizeObserver(() => this.fit());
  }

  disconnectedCallback() {
    this.ro?.disconnect();
    super.disconnectedCallback();
  }

  protected updated() {
    if (this.grid) this.ro?.observe(this.grid);
  }

  /** How many whole cards the region holds: equal cards, so it is arithmetic. */
  private fit() {
    const g = this.grid;
    if (!g) return;
    const cols = Math.max(1, Math.floor((g.clientWidth + GAP) / (Math.min(CARD_MIN_W, g.clientWidth) + GAP)));
    const rows = Math.max(1, Math.floor((g.clientHeight + GAP) / (CARD_H + GAP)));
    if (cols * rows !== this.perPage) this.perPage = cols * rows;
  }

  private clock() {
    if (this.session && this.countdown.seconds <= 0) void this.readSession();
    else this.requestUpdate();
  }

  /** The server says closed (403), or the sign-in is gone (401): the page ends here. Anything else is a connection that comes back. */
  private failed(err: unknown) {
    if (err instanceof ApiError && (err.status === 401 || err.code === 'support_window_closed' || err.code === 'support_window_only')) {
      this.closed = true;
      this.watching = null;
      this.detail = null;
      this.tech = null;
      return;
    }
    if (err instanceof ApiError && err.status >= 400 && err.status < 500) this.note = describeError(err);
    else this.offline = true;
  }

  private async load() {
    await this.readSession();
    if (!this.closed) await this.readTech();
  }

  private async readSession() {
    try {
      const s = await supportSession();
      this.session = s;
      this.countdown.set(s.remaining_s);
      const back = this.offline;
      this.offline = false;
      if (back && !this.tech) void this.readTech();
    } catch (err) {
      this.failed(err);
    }
  }

  private async readTech() {
    try {
      this.tech = await supportTechnical();
      this.offline = false;
    } catch (err) {
      this.failed(err);
    }
  }

  private async run(fn: () => Promise<void>) {
    if (this.busy) return;
    this.busy = true;
    this.note = '';
    try {
      await fn();
    } catch (err) {
      this.failed(err);
    } finally {
      this.busy = false;
    }
  }

  private check() {
    void this.run(async () => {
      this.tech = await supportCheck();
    });
  }

  private diagnostics() {
    void this.run(async () => {
      const res = await fetch(apiUrl('support-window/diagnostics'), { method: 'POST', credentials: 'same-origin', cache: 'no-store' });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { code?: string; user_message?: string } | null;
        if (res.status === 401 || body?.code === 'support_window_closed') this.closed = true;
        else this.note = body?.user_message ?? '';
        return;
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(await res.blob());
      a.download = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? 'arx-diagnostics.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    });
  }

  private async finish() {
    if (!(await confirmDialog({ heading: sup('pFinishTitle'), body: sup('pFinishBody'), danger: true, confirmLabel: sup('pFinish') }))) return;
    await this.run(async () => {
      await supportFinish();
      this.closed = true;
      this.watching = null;
      this.tech = null;
    });
  }

  private switchLang() {
    if (writeMirror(currentUiLang() === 'he' ? 'en' : 'he')) window.location.reload();
  }

  private items(t: SupportTechnical): Item[] {
    const state: Record<string, { kind: Kind; word: string }> = {
      ok: { kind: 'live', word: sup('st_ok') },
      warn: { kind: 'partial', word: sup('st_warn') },
      error: { kind: 'error', word: sup('st_error') },
    };
    const of = (s: string) => state[s] ?? { kind: 'neutral' as const, word: sup('st_unknown') };
    if (this.tab === 'system') return t.checks.map((c) => ({ id: c.id, title: c.label, detail: c.detail, ...of(c.status) }));
    if (this.tab === 'recorders') {
      return t.recorders.map((r) => {
        const parts = [[r.vendor, r.model].filter(Boolean).join(' '), r.firmware ?? '', r.api.text ?? ''];
        if (r.channels.total !== null) parts.push(sup('pConnected', { a: r.channels.connected ?? 0, b: r.channels.total }));
        if (r.recording.expected !== null) parts.push(sup('pRecording', { a: r.recording.recording ?? 0, b: r.recording.expected }));
        if (r.disks.free_pct !== null) parts.push(sup('pDisk', { n: Math.round(r.disks.free_pct) }));
        if (r.clock.drift_s !== null && Math.abs(r.clock.drift_s) >= 1) parts.push(sup('pDrift', { n: Math.round(Math.abs(r.clock.drift_s)) }));
        return { id: r.id, title: r.name, detail: parts.filter(Boolean).join(' · '), ...of(r.status) };
      });
    }
    return t.cameras.map((c) => {
      const s: { kind: Kind; word: string } = !c.enabled
        ? { kind: 'neutral', word: sup('pOff') }
        : c.status === 'online'
          ? { kind: 'live', word: sup('st_online') }
          : c.status === 'offline'
            ? { kind: 'error', word: sup('st_offline') }
            : { kind: 'neutral', word: sup('st_unknown') };
      return { id: c.id, title: c.name, detail: [c.channel === null ? '' : sup('pChannel', { n: c.channel }), c.recorder_name].filter(Boolean).join(' · '), ...s, camera: c.enabled };
    });
  }

  private openItem(i: Item) {
    if (i.camera && this.session?.live) {
      void import('../components/sw-live-player');
      this.watching = i;
    } else {
      this.detail = i;
    }
  }

  /** The installation's own choice for outside the building (the player asks for nothing else here). */
  private get plan(): { profile: 'main' | 'sub'; plan: string } {
    const profile = this.remoteVideo?.default_profile ?? 'sub';
    return { profile, plan: this.remoteVideo?.mse_fallback === false ? `${profile}:webrtc` : `${profile}:webrtc,${profile}:mse` };
  }

  private renderBody(t: SupportTechnical): TemplateResult {
    const items = this.items(t);
    const pages = Math.max(1, Math.ceil(items.length / this.perPage));
    const page = Math.min(this.page, pages);
    const bad = t.checks.filter((c) => c.status === 'warn' || c.status === 'error').length;
    const tabs = [{ value: 'system', label: sup('pSystem') }, { value: 'recorders', label: sup('pRecorders') }, { value: 'cameras', label: sup('pCameras') }];
    const empty = this.tab === 'recorders' ? sup('pNoRecorders') : sup('pNoCameras');
    return html`<div class="bar">
        <sw-segmented .options=${tabs} .value=${this.tab} label=${sup('pTitle')} data-support-tabs
          @change=${(e: CustomEvent<{ value: Tab }>) => { this.tab = e.detail.value; this.page = 1; }}></sw-segmented>
        <span class="sub" data-support-state>${bad === 0 ? sup('pAllOk') : bad === 1 ? sup('pIssue1') : sup('pIssues', { n: bad })} · ${sup('pVersion', { v: t.version })} · ${sup('pCheckedAt', { t: fmtWhen(t.checked_at) })}</span>
        <span class="grow"></span>
        <sw-pager .page=${page} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => (this.page = e.detail.page)}></sw-pager>
      </div>
      <div class="grid" data-support-grid>${items.slice((page - 1) * this.perPage, page * this.perPage).map((i) => html`<button type="button" class="item" data-support-item=${i.id} @click=${() => this.openItem(i)}>
          <span class="row"><b title=${i.title}>${i.title}</b>${i.camera && this.session?.live ? html`<sw-icon name="live" size=${16} aria-label=${sup('pWatch')}></sw-icon>` : nothing}<sw-badge kind=${i.kind} label=${i.word}></sw-badge></span>
          <span class="d">${i.detail}</span></button>`)}
        ${items.length ? nothing : html`<span class="sub">${empty}</span>`}</div>`;
  }

  render() {
    if (this.closed) {
      return html`<div class="center"><sw-state-panel state="forbidden" heading=${sup('pClosed')} hint=${sup('pClosedHint')} data-support-ended></sw-state-panel></div>`;
    }
    const s = this.session;
    return html`<header>
        <div class="who"><h1>${sup('pTitle')}${s ? html` · <bdi>${s.name}</bdi>` : nothing}</h1>
          ${s ? html`<span class="sub"><span class="left" data-support-left>${sup('left', { t: leftText(this.countdown.seconds) })}</span> · ${sup('until', { t: fmtWhen(s.ends_at) })}</span>` : nothing}</div>
        <div class="actions">
          <sw-button variant="ghost" icon="globe" data-support-lang @click=${() => this.switchLang()}>${currentUiLang() === 'he' ? 'English' : 'עברית'}</sw-button> <!-- i18n-keep: the other language's own name (as UI_LANG_NAMES in shell/sw-lang-prefs.ts) -->
          ${s?.diagnostics ? html`<sw-button icon="download" ?disabled=${this.busy} data-support-file @click=${() => this.diagnostics()}>${sup('pDiag')}</sw-button>` : nothing}
          <sw-button icon="refresh" ?disabled=${this.busy || !s} data-support-check @click=${() => this.check()}>${this.busy ? sup('pChecking') : sup('pCheck')}</sw-button>
          <sw-button variant="primary" icon="check" ?disabled=${this.busy || !s} data-support-finish @click=${() => void this.finish()}>${sup('pFinish')}</sw-button>
        </div>
      </header>
      ${this.offline ? html`<div class="sub" role="status" data-support-offline>${sup('pOffline')}</div>` : nothing}
      ${this.note ? html`<div class="sub" role="alert" data-support-note>${this.note}</div>` : nothing}
      ${this.tech ? this.renderBody(this.tech) : html`<div class="center"><sw-state-panel state="loading" compact></sw-state-panel></div>`}
      ${this.detail
        ? html`<sw-dialog open heading=${this.detail.title} data-support-detail @close=${() => (this.detail = null)}><div class="full">${this.detail.detail || this.detail.word}</div>
            <sw-button slot="footer" variant="ghost" @click=${() => (this.detail = null)}>${sup('close')}</sw-button></sw-dialog>`
        : nothing}
      ${this.watching
        ? html`<sw-dialog open wide heading=${this.watching.title} data-support-watch @close=${() => (this.watching = null)}>
            <sw-live-player .cameraId=${this.watching.id} .profile=${this.plan.profile} .preferred=${this.plan.profile} .plan=${this.plan.plan} mode="auto"></sw-live-player>
            <sw-button slot="footer" variant="ghost" @click=${() => (this.watching = null)}>${sup('close')}</sw-button></sw-dialog>`
        : nothing}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'arx-support': ArxSupport;
  }
}
