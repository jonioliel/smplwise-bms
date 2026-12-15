import { LitElement, html, css, nothing, unsafeCSS, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-card';
import '../components/sw-badge';
import '../components/sw-button';
import '../components/sw-dialog';
import '../components/sw-field';
import '../components/sw-segmented';
import '../components/sw-checkbox';
import { checkedOf } from '../components/sw-checkbox-logic';
import { PHONE_MQ } from '../design/mobile-polish-css';
import type { SegmentedChange } from '../components/sw-segmented';
import { confirmDialog } from '../components/confirm-dialog';
import { copyText } from '../components/architect-request';
import { ApiError, describeError } from '../api/client';
import { preserveCaseItem, type CaseItem } from '../api/cases';
import { formatBytes } from '../api/exports';
import { dayTimeText } from '../api/day-format';
import {
  createEvidenceLink, evidenceLinkDetail, listEvidenceLinks, newEvidenceCode, withdrawEvidenceLink,
  type EvidenceLink, type EvidenceLinkCreated, type EvidenceLinkDetail, type EvidenceLinkList,
} from '../api/evidence-links';
import { el } from '../i18n/evidence-links';
import { canPreserve, endedText, eventText, formReady, groupCode, isLive, missingText, deviceText, ordered, pageOf, pickable, preselected, shortSha, STATE_KIND, stateText } from './logic';

const SHOWN = 4; // links in the card before "show all": the card never scrolls
const ITEMS_PAGE = 6; // items per page in the new-link dialog
const EVENTS_PAGE = 8; // log lines per page in the log dialog
type Hours = 24 | 72 | 168;
interface Draft { recipient: string; title: string; message: string; hours: Hours; downloadsRaw: string; items: string[] }

/**
 * EVIDENCE-LINK-2680 stage 3 (docs/changes/EVIDENCE-LINK-2680.md section 13): the sender's card in the investigation file - hand the file
 * over by a temporary, protected link. Off, or not reachable from outside: one quiet line with the reason and the hand-delivery button.
 * On: the links with their state, "new link", and per link its log, a new code and the withdrawal. The card never scrolls (the latest
 * SHOWN links, then "show all"); the dialogs page their lists.
 *
 * Shown only to a holder of `cases.share` (the server says `can_share`); every action is checked again by the server. The access code
 * is in the answer dialog once and is forgotten when it closes - never stored, never logged, never put in the same text as the link.
 */
@customElement('evidence-links-card')
export class EvidenceLinksCard extends LitElement {
  @property() caseId = '';
  @property() caseTitle = '';
  @property({ attribute: false }) items: CaseItem[] = [];
  /** The reader may edit the file (cases.manage): the "preserve a copy" offer. */
  @property({ type: Boolean }) canManage = false;
  @property() tz = 'Asia/Jerusalem';
  /** The hand-delivery button (the signed package of the bundle card); hidden when the page gives none. */
  @property({ attribute: false }) handDelivery: (() => void) | null = null;

  @state() private data: EvidenceLinkList | null = null;
  @state() private error = '';
  @state() private info = '';
  @state() private busy = false;
  @state() private all = false;
  @state() private draft: Draft | null = null;
  @state() private draftError = '';
  @state() private itemsPage = 1;
  @state() private answer: { kind: 'link' | 'code'; got: EvidenceLinkCreated } | null = null;
  @state() private copied: '' | 'link' | 'code' | 'failed' = '';
  @state() private detail: EvidenceLinkDetail | null = null;
  @state() private eventsPage = 1;
  private loadedFor = '';

  static styles = css`
    :host { display: block; }
    :host([hidden]) { display: none; }
    .quiet { display: flex; flex-direction: column; gap: var(--sw-s-2); font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .quiet .hint, .hint { font-size: var(--sw-fs-xs); color: var(--sw-text-3); }
    .quiet sw-button { align-self: flex-start; }
    .bar { display: flex; align-items: center; gap: var(--sw-s-2); flex-wrap: wrap; margin-block-end: var(--sw-s-2); }
    .bar .count { flex: 1; font-size: var(--sw-fs-xs); color: var(--sw-text-3); font-variant-numeric: tabular-nums; }
    .links { display: flex; flex-direction: column; gap: var(--sw-s-2); }
    .lk { display: flex; flex-direction: column; gap: var(--sw-s-1h); padding: var(--sw-s-2) var(--sw-s-2); border: thin solid var(--sw-border); border-radius: var(--sw-r-md); background: var(--sw-surface); min-inline-size: 0; }
    .lk[data-state='blocked'] { border-color: var(--sw-danger); }
    .lk .head { display: flex; align-items: center; gap: var(--sw-s-1h); flex-wrap: wrap; min-inline-size: 0; }
    .lk .head strong { font-size: var(--sw-fs-sm); color: var(--sw-heading); overflow-wrap: anywhere; min-inline-size: 0; }
    .meta { font-size: var(--sw-fs-xs); color: var(--sw-text-3); font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
    .acts { display: flex; gap: var(--sw-s-1); flex-wrap: wrap; justify-content: flex-end; }
    .more { margin-block-start: var(--sw-s-1h); }
    .err { color: var(--sw-danger-text); font-size: var(--sw-fs-sm); }
    .ok { color: var(--sw-success-text); font-size: var(--sw-fs-sm); }
    .ltr { direction: ltr; unicode-bidi: isolate; }
    /* the dialogs */
    .form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-2) var(--sw-s-3); }
    .form .wide { grid-column: 1 / -1; }
    .form input, .form textarea { inline-size: 100%; box-sizing: border-box; }
    .row { display: flex; align-items: center; gap: var(--sw-s-2); flex-wrap: wrap; }
    .row .lbl { font-size: var(--sw-fs-xs); color: var(--sw-text-2); }
    input[type='number'] {
      font: inherit; font-size: var(--sw-fs-sm); background: var(--sw-surface); color: var(--sw-text); border: thin solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm); padding: var(--sw-s-1) var(--sw-s-2); min-block-size: var(--sw-s-8); inline-size: 5.5rem; font-variant-numeric: tabular-nums;
    }
    input[type='number']:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    input[aria-invalid='true'] { border-color: var(--sw-danger); }
    .picks { display: flex; flex-direction: column; gap: var(--sw-s-1); }
    .pick { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: var(--sw-s-2); align-items: center; min-block-size: var(--sw-touch); padding: var(--sw-s-1) var(--sw-s-1h); border-radius: var(--sw-r-sm); background: var(--sw-surface-2); font-size: var(--sw-fs-sm); }
    .pick[data-pickable='false'] { color: var(--sw-text-3); }
    .pick .what { min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .pager { display: flex; align-items: center; gap: var(--sw-s-2); justify-content: space-between; font-size: var(--sw-fs-xs); color: var(--sw-text-3); }
    .pager .num { font-variant-numeric: tabular-nums; }
    .block { display: flex; flex-direction: column; gap: var(--sw-s-1h); padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); }
    .block b { font-size: var(--sw-fs-sm); color: var(--sw-heading); }
    .url { font-family: var(--sw-font-mono); font-size: var(--sw-fs-xs); overflow-wrap: anywhere; user-select: all; }
    .code { font-family: var(--sw-font-mono); font-size: var(--sw-fs-2xl); letter-spacing: 0.12em; color: var(--sw-heading); user-select: all; }
    .warn { font-size: var(--sw-fs-sm); color: var(--sw-warning-text); font-weight: var(--sw-fw-semibold); }
    .stack { display: flex; flex-direction: column; gap: var(--sw-s-2); }
    .grid2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-2); }
    .lines { display: flex; flex-direction: column; gap: var(--sw-s-1); }
    .line { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--sw-s-2); font-size: var(--sw-fs-xs); padding: var(--sw-s-1) 0; border-block-end: thin solid var(--sw-border); }
    .line:last-child { border-block-end: 0; }
    .line .t { color: var(--sw-text-3); font-variant-numeric: tabular-nums; white-space: nowrap; }
    h4 { margin: 0; font-size: var(--sw-fs-xs); color: var(--sw-text-2); font-weight: var(--sw-fw-semibold); }
    @media ${unsafeCSS(PHONE_MQ)} {
      .form, .grid2 { grid-template-columns: 1fr; }
    }
  `;

  updated(changed: Map<string, unknown>) {
    if (changed.has('caseId') && this.caseId && this.loadedFor !== this.caseId) void this.load();
  }

  private async load() {
    const id = this.caseId;
    this.loadedFor = id;
    try {
      const d = await listEvidenceLinks(id);
      if (this.caseId !== id) return;
      this.data = d;
      this.error = '';
      this.hidden = !d.can_share;
    } catch (err) {
      if (this.caseId !== id) return;
      this.error = describeError(err) || el('loadError');
    }
  }

  private when(iso: string | null | undefined): string {
    if (!iso) return '—';
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? iso : dayTimeText(d, { timeZone: this.tz });
  }

  private async act(work: () => Promise<void>) {
    this.busy = true;
    this.error = '';
    try {
      await work();
    } catch (err) {
      this.error = describeError(err);
      if (err instanceof ApiError && (err.status === 409 || err.status === 404)) await this.load();
    } finally {
      this.busy = false;
    }
  }

  // ---------------------------------------------------------------- new link

  private openNew() {
    const d = this.data;
    if (!d) return;
    const h = d.defaults.hours;
    this.draft = { recipient: '', title: this.caseTitle.slice(0, 120), message: '', hours: (h === 24 || h === 168 ? h : 72) as Hours, downloadsRaw: String(d.defaults.downloads),
      items: this.items.filter(preselected).map((i) => i.id) };
    this.draftError = '';
    this.itemsPage = 1;
  }

  private toggleItem(id: string, on: boolean) {
    if (!this.draft) return;
    const set = new Set(this.draft.items);
    if (on) set.add(id);
    else set.delete(id);
    this.draft = { ...this.draft, items: this.items.filter((i) => set.has(i.id)).map((i) => i.id) }; // the order of the file
  }

  private async preserve(it: CaseItem) {
    await this.act(async () => {
      await preserveCaseItem(this.caseId, it.id);
      this.dispatchEvent(new CustomEvent('case-changed', { bubbles: true, composed: true }));
    });
  }

  private async create() {
    const f = this.draft;
    const d = this.data;
    if (!f || !d) return;
    const downloads = Number(f.downloadsRaw);
    if (!formReady({ ...f, downloads }, d.ranges.downloads)) {
      this.draftError = f.items.length ? '' : el('nEmpty');
      return;
    }
    this.busy = true;
    this.draftError = '';
    try {
      const got = await createEvidenceLink(this.caseId, { recipient: f.recipient.trim(), title: f.title.trim(), message: f.message.trim(), hours: f.hours, downloads, items: f.items });
      this.draft = null;
      this.answer = { kind: 'link', got };
      this.copied = '';
      await this.load();
    } catch (err) {
      this.draftError = describeError(err);
      if (err instanceof ApiError && err.status === 409) await this.load();
    } finally {
      this.busy = false;
    }
  }

  // ---------------------------------------------------------------- one link

  private async openLog(l: EvidenceLink) {
    await this.act(async () => {
      this.detail = await evidenceLinkDetail(this.caseId, l.id);
      this.eventsPage = 1;
    });
  }

  private async reissue(l: EvidenceLink) {
    if (!(await confirmDialog({ heading: el('cCodeTitle'), body: el('cCodeBody'), confirmLabel: el('cCodeOk'), focusCancel: true }))) return;
    await this.act(async () => {
      const got = await newEvidenceCode(this.caseId, l.id);
      this.detail = null;
      this.answer = { kind: 'code', got };
      this.copied = '';
      await this.load();
    });
  }

  private async withdraw(l: EvidenceLink) {
    if (!(await confirmDialog({ heading: el('cWithdrawTitle'), body: el('cWithdrawBody'), confirmLabel: el('cWithdrawOk'), danger: true, focusCancel: true }))) return;
    await this.act(async () => {
      await withdrawEvidenceLink(this.caseId, l.id);
      this.detail = null;
      this.info = el('withdrawn');
      setTimeout(() => (this.info = ''), 4000);
      await this.load();
    });
  }

  private async copy(kind: 'link' | 'code', text: string) {
    this.copied = (await copyText(text)) ? kind : 'failed';
  }

  // ---------------------------------------------------------------- render

  private renderLink(l: EvidenceLink): TemplateResult {
    const live = isLive(l);
    const when = live ? el('until', { time: this.when(l.expires_at) }) : el('endedAt', { time: this.when(l.ended_at ?? l.expires_at) });
    const why = !live && l.ended_reason && l.ended_reason !== 'expired' ? ` · ${endedText(l.ended_reason)}` : '';
    return html`<div class="lk" data-evidence-link=${l.id} data-state=${l.state}>
      <div class="head"><strong dir="auto">${l.title}</strong><sw-badge kind=${STATE_KIND[l.state]} label=${stateText(l.state)}></sw-badge></div>
      <div class="meta"><span dir="auto">${el('forRecipient', { name: l.recipient })}</span> · ${when}${why} · ${el('files', { n: l.files, size: formatBytes(l.bytes) })}</div>
      <div class="acts">
        <sw-button size="sm" variant="ghost" icon="history" data-evidence-log ?disabled=${this.busy} @click=${() => void this.openLog(l)}>${el('log')}</sw-button>
        ${live ? html`<sw-button size="sm" icon="lock" data-evidence-code ?disabled=${this.busy} @click=${() => void this.reissue(l)}>${el('code')}</sw-button>
          <sw-button size="sm" variant="ghost" icon="close" data-evidence-withdraw ?disabled=${this.busy} @click=${() => void this.withdraw(l)}>${el('withdraw')}</sw-button>` : nothing}
      </div>
    </div>`;
  }

  private renderBody(): TemplateResult {
    if (!this.data && this.error) {
      return html`<div class="quiet" data-evidence-error><span class="err" role="alert">${el('loadError')}: ${this.error}</span>
        <sw-button size="sm" icon="refresh" @click=${() => void this.load()}>${el('retry')}</sw-button></div>`;
    }
    const d = this.data;
    if (!d) return html`<div class="hint" role="status" data-evidence-loading>${el('loading')}</div>`;
    const hand = this.handDelivery;
    if (!d.enabled || d.missing.length) {
      return html`<div class="quiet" data-evidence-quiet=${d.enabled ? 'unreachable' : 'off'}>
        <span>${d.enabled ? el('unreachable', { reason: missingText(d.missing) }) : el('off')}</span>
        ${hand ? html`<sw-button size="sm" icon="download" data-evidence-hand ?disabled=${this.busy} @click=${() => hand()}>${el('hand')}</sw-button><span class="hint">${el('handHint')}</span>` : nothing}
      </div>`;
    }
    const links = ordered(d.links);
    const open = links.filter(isLive).length;
    const shown = this.all ? links : links.slice(0, SHOWN);
    return html`
      <div class="bar">
        <span class="count" aria-live="polite">${open ? el('openCount', { n: open }) : ''}</span>
        <sw-button size="sm" variant="primary" icon="link" data-evidence-new ?disabled=${this.busy} @click=${() => this.openNew()}>${el('newLink')}</sw-button>
      </div>
      ${this.error ? html`<div class="err" role="alert" data-evidence-action-error>${this.error}</div>` : nothing}
      ${this.info ? html`<div class="ok" role="status">${this.info}</div>` : nothing}
      ${links.length ? html`<div class="links" data-evidence-links>${shown.map((l) => this.renderLink(l))}</div>` : html`<div class="hint" data-evidence-none>${el('none')}</div>`}
      ${links.length > SHOWN
        ? html`<sw-button class="more" size="sm" variant="ghost" data-evidence-all @click=${() => (this.all = !this.all)}>${this.all ? el('showLess') : el('showAll', { n: links.length })}</sw-button>`
        : nothing}`;
  }

  private itemWhat(it: CaseItem): string {
    const kind = it.kind === 'clip' ? el('kClip') : it.kind === 'snapshot' ? el('kSnapshot') : it.kind === 'event' ? el('kEvent') : el('kNote');
    const at = it.from_at ?? it.event?.occurred_at ?? null;
    const text = it.kind === 'note' ? (it.note || '').replace(/\s+/g, ' ').slice(0, 60) : '';
    return [kind, it.camera_name, at ? this.when(at) : '', text].filter(Boolean).join(' · ');
  }

  private renderNew(): TemplateResult | typeof nothing {
    const f = this.draft;
    const d = this.data;
    if (!f || !d) return nothing;
    const r = d.ranges.downloads;
    const downloads = Number(f.downloadsRaw);
    const okDownloads = Number.isInteger(downloads) && downloads >= r.min && downloads <= r.max;
    const pg = pageOf(this.items, this.itemsPage, ITEMS_PAGE);
    const chosen = new Set(f.items);
    const ready = formReady({ ...f, downloads }, r);
    const hours: Hours[] = (d.ranges.hours.filter((h) => h === 24 || h === 72 || h === 168) as Hours[]);
    const hasNote = this.items.some((i) => i.kind === 'note');
    return html`<sw-dialog open wide heading=${el('nTitle')} subheading=${el('nSub')} data-evidence-new-dialog @close=${() => (this.draft = null)}>
      <div class="stack">
        <div class="form">
          <sw-field label=${el('nRecipient')}><input maxlength="120" data-evidence-recipient placeholder=${el('nRecipientPh')} .value=${f.recipient}
            @input=${(e: Event) => (this.draft = { ...f, recipient: (e.target as HTMLInputElement).value })} /></sw-field>
          <sw-field label=${el('nHeading')}><input maxlength="120" dir="auto" data-evidence-title .value=${f.title}
            @input=${(e: Event) => (this.draft = { ...f, title: (e.target as HTMLInputElement).value })} /></sw-field>
          <sw-field class="wide" label=${el('nMessage')}><textarea rows="2" maxlength="1000" dir="auto" data-evidence-message .value=${f.message}
            @input=${(e: Event) => (this.draft = { ...f, message: (e.target as HTMLTextAreaElement).value })}></textarea></sw-field>
          <div class="row wide">
            <span class="lbl">${el('nHours')}</span>
            <sw-segmented size="sm" label=${el('nHours')} value=${String(f.hours)} data-evidence-hours
              .options=${hours.map((h) => ({ value: String(h), label: el(h === 24 ? 'h24' : h === 72 ? 'h72' : 'h168'), attrs: { 'data-hours': String(h) } }))}
              @change=${(e: CustomEvent<SegmentedChange>) => (this.draft = { ...f, hours: Number(e.detail.value) as Hours })}></sw-segmented>
            <span class="lbl">${el('nDownloads')}</span>
            <input type="number" inputmode="numeric" min=${r.min} max=${r.max} step="1" aria-label=${el('nDownloads')} data-evidence-downloads .value=${f.downloadsRaw}
              aria-invalid=${okDownloads ? 'false' : 'true'} @input=${(e: Event) => (this.draft = { ...f, downloadsRaw: (e.target as HTMLInputElement).value })} />
          </div>
        </div>
        <div class="row"><h4>${el('nItems')}</h4><span class="hint" data-evidence-chosen>${el('nItemsCount', { n: f.items.length })}</span>
          <sw-button size="sm" variant="ghost" data-evidence-pick-all @click=${() => (this.draft = { ...f, items: this.items.filter(preselected).map((i) => i.id) })}>${el('nAll')}</sw-button>
          <sw-button size="sm" variant="ghost" data-evidence-pick-none @click=${() => (this.draft = { ...f, items: [] })}>${el('nNone')}</sw-button></div>
        <div class="picks" data-evidence-picks>
          ${pg.rows.map((it) => {
            const can = pickable(it);
            return html`<label class="pick" data-evidence-pick=${it.id} data-pickable=${String(can)} data-kind=${it.kind}>
              <sw-checkbox in-label labelHidden label=${this.itemWhat(it)} .checked=${chosen.has(it.id)} ?disabled=${!can || this.busy} @change=${(e: Event) => this.toggleItem(it.id, checkedOf(e))}></sw-checkbox>
              <span class="what" dir="auto" title=${this.itemWhat(it)}>${this.itemWhat(it)}</span>
              ${can ? nothing : it.preservation === 'preserving' ? html`<span class="hint">${el('preserving')}</span>`
                : this.canManage && canPreserve(it) ? html`<sw-button size="sm" variant="ghost" icon="download" data-evidence-preserve ?disabled=${this.busy} @click=${(e: Event) => { e.preventDefault(); void this.preserve(it); }}>${el('preserve')}</sw-button>`
                : html`<span class="hint">${el('notPreserved')}</span>`}
            </label>`;
          })}
        </div>
        ${pg.pages > 1 ? html`<div class="pager" data-evidence-pager>
            <sw-button size="sm" variant="ghost" ?disabled=${pg.page <= 1} @click=${() => (this.itemsPage = pg.page - 1)}>${el('nPrev')}</sw-button>
            <span class="num">${el('nPage', { page: pg.page, pages: pg.pages })}</span>
            <sw-button size="sm" variant="ghost" ?disabled=${pg.page >= pg.pages} @click=${() => (this.itemsPage = pg.page + 1)}>${el('nNext')}</sw-button></div>` : nothing}
        ${hasNote ? html`<div class="hint">${el('noteHint')}</div>` : nothing}
        ${this.draftError ? html`<div class="err" role="alert" data-evidence-new-error>${this.draftError}</div>` : nothing}
      </div>
      <sw-button slot="footer" variant="ghost" @click=${() => (this.draft = null)}>${el('nCancel')}</sw-button>
      <sw-button slot="footer" variant="primary" icon="link" data-evidence-create ?disabled=${this.busy || !ready} @click=${() => void this.create()}>${this.busy ? el('nCreating') : el('nCreate')}</sw-button>
    </sw-dialog>`;
  }

  private renderAnswer(): TemplateResult | typeof nothing {
    const a = this.answer;
    if (!a) return nothing;
    const { got } = a;
    const close = () => { this.answer = null; this.copied = ''; }; // the code is forgotten with the dialog
    return html`<sw-dialog open wide heading=${a.kind === 'link' ? el('rTitle') : el('rCodeTitle')} subheading=${got.link.title} data-evidence-answer=${a.kind} @close=${close}>
      <div class="stack">
        <div class="block" data-evidence-url-block>
          <b>${el('rLink')}</b>
          <span class="url ltr" data-evidence-url>${got.url}</span>
          <sw-button size="sm" icon="copy" data-evidence-copy-link @click=${() => void this.copy('link', got.url)}>${this.copied === 'link' ? el('rCopied') : el('rCopyLink')}</sw-button>
        </div>
        <div class="block" data-evidence-code-block>
          <b>${el('rCode')}</b>
          <span class="code ltr" data-evidence-code-value aria-label=${got.code.split('').join(' ')}>${groupCode(got.code)}</span>
          <sw-button size="sm" icon="copy" data-evidence-copy-code @click=${() => void this.copy('code', got.code)}>${this.copied === 'code' ? el('rCopied') : el('rCopyCode')}</sw-button>
        </div>
        <div class="warn" role="note">${el('rNever')}</div>
        ${this.copied === 'failed' ? html`<div class="err" role="alert">${el('rCopyFailed')}</div>` : nothing}
        <div class="hint" data-evidence-proof title=${got.link.sha256}>${el('rProof', { sha: shortSha(got.link.sha256), kid: got.link.key_id })}</div>
      </div>
      <sw-button slot="footer" variant="primary" icon="check" data-evidence-done @click=${close}>${el('rDone')}</sw-button>
    </sw-dialog>`;
  }

  private renderLog(): TemplateResult | typeof nothing {
    const g = this.detail;
    if (!g) return nothing;
    const l = g.link;
    const live = isLive(l);
    const pg = pageOf(g.events, this.eventsPage, EVENTS_PAGE);
    const dev = l.device;
    return html`<sw-dialog open wide heading=${el('gTitle')} subheading=${l.title} data-evidence-log-dialog @close=${() => (this.detail = null)}>
      <div class="stack">
        <div class="lines">
          <div class="meta"><sw-badge kind=${STATE_KIND[l.state]} label=${stateText(l.state)}></sw-badge> <span dir="auto">${el('forRecipient', { name: l.recipient })}</span></div>
          <div class="meta">${el('gCreated', { time: this.when(l.created_at), name: l.created_by })} · ${live ? el('until', { time: this.when(l.expires_at) }) : `${el('endedAt', { time: this.when(l.ended_at ?? l.expires_at) })}${l.ended_reason ? ` · ${endedText(l.ended_reason)}` : ''}`}</div>
          ${dev ? html`<div class="meta" data-evidence-device>${el('gDevice', { device: deviceText(dev.device) || '—', time: this.when(dev.at), name: dev.name ?? '—' })}${dev.open ? '' : ` · ${el('gDeviceClosed')}`}</div>` : nothing}
          <div class="meta" title=${l.sha256}>${el('rProof', { sha: shortSha(l.sha256), kid: l.key_id })}</div>
        </div>
        <div class="grid2">
          <div class="lines" data-evidence-files>
            <h4>${el('gFiles')}</h4>
            ${g.files.map((f) => html`<div class="line" data-evidence-file=${f.file}><span dir="auto">${f.kind === 'package' ? el('gWhole') : `${f.name}${f.camera ? ` · ${f.camera}` : ''}`}</span>
              <span class="t">${formatBytes(f.bytes)} · ${el('downloadsOf', { n: f.downloads, max: l.max_downloads })}</span></div>`)}
          </div>
          <div class="lines" data-evidence-events>
            <h4>${el('gEvents')}</h4>
            ${pg.rows.length ? pg.rows.map((e) => html`<div class="line" data-evidence-event=${e.kind}><span dir="auto">${eventText(e)}${e.file ? ` · ${e.file}` : ''}${e.name ? ` · ${e.name}` : ''}${e.device ? ` · ${deviceText(e.device)}` : ''}</span><span class="t">${this.when(e.at)}</span></div>`)
              : html`<div class="hint">${el('gNoEvents')}</div>`}
            ${pg.pages > 1 ? html`<div class="pager"><sw-button size="sm" variant="ghost" ?disabled=${pg.page <= 1} @click=${() => (this.eventsPage = pg.page - 1)}>${el('nPrev')}</sw-button>
              <span class="num">${el('nPage', { page: pg.page, pages: pg.pages })}</span>
              <sw-button size="sm" variant="ghost" ?disabled=${pg.page >= pg.pages} @click=${() => (this.eventsPage = pg.page + 1)}>${el('nNext')}</sw-button></div>` : nothing}
          </div>
        </div>
        ${this.error ? html`<div class="err" role="alert">${this.error}</div>` : nothing}
      </div>
      ${live ? html`<sw-button slot="footer" variant="ghost" icon="close" data-evidence-log-withdraw ?disabled=${this.busy} @click=${() => void this.withdraw(l)}>${el('withdraw')}</sw-button>
        <sw-button slot="footer" icon="lock" data-evidence-log-code ?disabled=${this.busy} @click=${() => void this.reissue(l)}>${el('code')}</sw-button>` : nothing}
      <sw-button slot="footer" variant="primary" @click=${() => (this.detail = null)}>${el('rDone')}</sw-button>
    </sw-dialog>`;
  }

  render() {
    if (this.data && !this.data.can_share) return nothing;
    return html`<sw-card heading=${el('title')} subheading=${el('sub')} data-evidence-card>${this.renderBody()}</sw-card>
      ${this.renderNew()}${this.renderAnswer()}${this.renderLog()}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'evidence-links-card': EvidenceLinksCard;
  }
}
