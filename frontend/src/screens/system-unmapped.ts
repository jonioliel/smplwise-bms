import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-page';
import '../components/sw-card';
import '../components/sw-button';
import '../components/sw-badge';
import '../components/sw-pager';
import '../components/sw-state-panel';
import { ApiError, describeError } from '../api/client';
import { KINDS, ROWS_PER_PAGE, addItem, addWay, applyLocal, loadUnmapped, pageOf, setIgnored, truncatedKinds, visibleItems, type FoundItem, type FoundKind, type Unmapped } from '../api/unmapped';
import { umt, umtId } from '../i18n/unmapped';
import { tr } from '../i18n/msg/system-a';
import { settingsStyles } from '../styles/settings';
import { SkinController } from '../design/skin';

const PHONE_ROWS = 5;

/**
 * UNMAPPED-2610 (owner plan 2026-12-07 item 10): הגדרות › נמצא ולא ממופה (`#/system/unmapped`) - one list of what the modules' candidate
 * lists found that no module uses yet (`GET /setup/unmapped`, system.configure at the installation):
 *  - a chip per kind with its count filters the list; "ignored (n)" shows the ignored ones, each with "back to the list";
 *  - each row: the name, its kind, where it is; "add as..." through the module's own call (a meter, a water meter, a generator, a door
 *    with the module's suggestion) or a link to the module's screen when a choice is needed there (an area, a temperature unit, a
 *    manual door mapping); "ignore" (kept on the server, `PUT /setup/unmapped/ignored`);
 *  - "more places to check": the camera scan, the elevators and the wall screens (pick lists, not lists of things found);
 *  - a source that could not be read is named; the others still show.
 * A control screen: 8 rows a page (5 on a phone). The getting-started list (api/onboarding.ts) shows the open count and links here.
 */
@customElement('system-unmapped')
export class SystemUnmapped extends LitElement {
  readonly skin = new SkinController(this);
  @state() private loadState: 'loading' | 'ready' | 'forbidden' | 'error' = 'loading';
  @state() private doc: Unmapped | null = null;
  @state() private kind: FoundKind | 'all' = 'all';
  @state() private showIgnored = false;
  @state() private page = 1;
  @state() private busy: string | null = null;
  @state() private note: { tone: 'ok' | 'err'; text: string } | null = null;
  @state() private phone = false;
  private mq: MediaQueryList | null = null;
  private noteTimer = 0;
  private readonly onMq = () => { this.phone = !!this.mq?.matches; };

  static styles = [settingsStyles, css`
    :host {
      display: block;
    }
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, calc(var(--sw-s-10) * 6));
      gap: var(--sw-gap);
      align-items: start;
    }
    @media (max-width: 63.9375em) {
      .layout {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    .kinds {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-1h);
      margin-block-end: var(--sw-s-3);
    }
    .kind {
      all: unset;
      box-sizing: border-box;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-1h);
      min-block-size: var(--sw-ctl-h-sm);
      padding: 0 var(--sw-s-3);
      border: thin solid var(--sw-border);
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface);
      font-size: var(--sw-fs-sm);
    }
    .kind[aria-pressed='true'] {
      border-color: var(--sw-accent);
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
    }
    .kind:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    .kind .n {
      font-variant-numeric: tabular-nums;
      color: var(--sw-text-3);
    }
    .rows {
      display: grid;
    }
    .row {
      display: grid;
      grid-template-columns: minmax(0, 1.4fr) auto minmax(0, 1fr) auto;
      gap: var(--sw-s-2) var(--sw-s-3);
      align-items: center;
      padding: var(--sw-s-1h) var(--sw-s-1);
      border-block-end: thin solid var(--sw-border);
      font-size: var(--sw-fs-sm);
      min-inline-size: 0;
    }
    .name {
      display: grid;
      min-inline-size: 0;
    }
    .name strong {
      font-weight: var(--sw-fw-semibold);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .ref {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
      direction: ltr;
      text-align: end;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .where {
      color: var(--sw-text-2);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .acts {
      display: flex;
      gap: var(--sw-s-1);
      justify-content: end;
      flex-wrap: wrap;
    }
    .acts a {
      color: var(--sw-accent-text);
      font-size: var(--sw-fs-sm);
      align-self: center;
      padding-inline: var(--sw-s-2);
    }
    @media (max-width: 47.9375em) {
      .row {
        grid-template-columns: minmax(0, 1fr) auto;
      }
      .where {
        grid-column: 1 / -1;
      }
      .acts {
        grid-column: 1 / -1;
        justify-content: start;
      }
    }
    .foot {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-2);
      margin-block-start: var(--sw-s-2);
    }
    .side {
      display: grid;
      gap: var(--sw-gap);
    }
    .links {
      display: grid;
      gap: var(--sw-s-1);
      margin: var(--sw-s-2) 0 0;
      padding: 0;
      list-style: none;
    }
    .links a {
      color: var(--sw-accent-text);
    }
    .small {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-3);
      margin: 0;
    }
    .note {
      margin-block-end: var(--sw-s-2);
    }
  `];

  connectedCallback(): void {
    super.connectedCallback();
    this.mq = window.matchMedia('(max-width: 47.9375em)');
    this.phone = this.mq.matches;
    this.mq.addEventListener('change', this.onMq);
    void this.load();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.mq?.removeEventListener('change', this.onMq);
    window.clearTimeout(this.noteTimer);
  }

  private async load(): Promise<void> {
    try {
      this.doc = await loadUnmapped();
      this.loadState = 'ready';
    } catch (err) {
      this.loadState = err instanceof ApiError && err.status === 403 ? 'forbidden' : 'error';
    }
  }

  private flash(tone: 'ok' | 'err', text: string): void {
    this.note = { tone, text };
    window.clearTimeout(this.noteTimer);
    this.noteTimer = window.setTimeout(() => { this.note = null; }, 5000);
  }

  private async add(item: FoundItem): Promise<void> {
    if (!this.doc) return;
    this.busy = item.key;
    try {
      await addItem(item);
      this.doc = applyLocal(this.doc, [item.key], 'added');
      this.flash('ok', umt('added', { name: item.name }));
    } catch (err) {
      this.flash('err', umt('addFailed', { name: item.name, error: describeError(err) }));
    } finally {
      this.busy = null;
    }
  }

  private async toggleIgnore(item: FoundItem): Promise<void> {
    if (!this.doc) return;
    const ignore = !item.ignored;
    this.busy = item.key;
    try {
      await setIgnored([item.key], ignore);
      this.doc = applyLocal(this.doc, [item.key], ignore ? 'ignored' : 'restored');
      this.flash('ok', umt(ignore ? 'ignoredOk' : 'restoredOk', { name: item.name }));
    } catch (err) {
      this.flash('err', umt('changeFailed', { error: describeError(err) }));
    } finally {
      this.busy = null;
    }
  }

  private renderKinds(d: Unmapped): TemplateResult {
    const count = (k: string) => d.counts.find((c) => c.kind === k)?.[this.showIgnored ? 'ignored' : 'open'] ?? 0;
    const total = this.showIgnored ? d.ignored : d.open;
    const chip = (k: FoundKind | 'all', label: string, n: number) => html`<button type="button" class="kind" data-unmapped-kind=${k} aria-pressed=${this.kind === k ? 'true' : 'false'}
        @click=${() => { this.kind = k; this.page = 1; }}>${label}<span class="n">${n}</span></button>`;
    return html`<div class="kinds" role="group">${chip('all', umt('all'), total)}${KINDS.filter((k) => count(k) > 0 || this.kind === k).map((k) => chip(k, umtId('k_', k), count(k)))}</div>`;
  }

  private renderRow(i: FoundItem): TemplateResult {
    const way = addWay(i);
    const busy = this.busy === i.key;
    const where = [i.area_name, i.detail, i.kind === 'door' && i.suggestion ? umt('suggestion', { relay: i.suggestion.relay }) : null].filter(Boolean).join(' · ');
    return html`<div class="row" role="listitem" data-unmapped-row=${i.key} data-kind=${i.kind}>
      <span class="name"><strong title=${i.name}>${i.name}</strong><span class="ref" title=${i.ref}>${i.ref}</span></span>
      <sw-badge kind="neutral" label=${umtId('k_', i.kind)}></sw-badge>
      <span class="where" title=${where}>${where || '—'}</span>
      <span class="acts">
        ${i.ignored ? html`<sw-button size="sm" variant="secondary" data-unmapped-restore ?disabled=${busy} @click=${() => void this.toggleIgnore(i)}>${umt('restore')}</sw-button>`
          : html`${way.how === 'call'
            ? html`<sw-button size="sm" variant="primary" icon="plus" data-unmapped-add ?disabled=${busy} @click=${() => void this.add(i)}>${umtId('a_', i.kind)}</sw-button>`
            : html`<a href=${way.href} data-unmapped-open>${umtId('o_', i.kind)} ‹</a>`}
            <sw-button size="sm" variant="ghost" data-unmapped-ignore ?disabled=${busy} @click=${() => void this.toggleIgnore(i)}>${umt('ignore')}</sw-button>`}
      </span>
    </div>`;
  }

  /** Review fixes (Fable 09.12, finding 15): a kind with more open items than the server sends says so (the count chip is the full
   * number); adding or ignoring the first ones brings the next ones in. */
  private renderTruncated(d: Unmapped): TemplateResult | typeof nothing {
    const cut = this.showIgnored ? [] : truncatedKinds(d, this.kind);
    return cut.length ? html`<div class="msg warn note" role="status" data-unmapped-truncated=${cut.join(' ')}>${umt('truncated', { list: cut.map((k) => umtId('k_', k)).join(', ') })}</div>` : nothing;
  }

  private renderList(d: Unmapped): TemplateResult {
    const rows = visibleItems(d.items, this.kind, this.showIgnored);
    const p = pageOf(rows, this.page, this.phone ? PHONE_ROWS : ROWS_PER_PAGE);
    return html`<sw-card data-unmapped-list>
      ${this.note ? html`<div class="msg ${this.note.tone} note" role=${this.note.tone === 'err' ? 'alert' : 'status'} data-unmapped-note>${this.note.text}</div>` : nothing}
      ${d.failed.length ? html`<div class="msg err note" role="status" data-unmapped-failed>${umt('failed', { list: d.failed.map((k) => umtId('k_', k)).join(', ') })}</div>` : nothing}
      ${this.renderTruncated(d)}
      ${this.renderKinds(d)}
      ${p.rows.length ? html`<div class="rows" role="list">${p.rows.map((i) => this.renderRow(i))}</div>`
        : html`<sw-state-panel compact bare icon="check" state="empty" heading=${this.showIgnored ? umt('emptyIgnored') : umt('empty')} hint=${this.showIgnored ? '' : umt('emptyHint')} data-unmapped-empty></sw-state-panel>`}
      <div class="foot">
        <sw-button size="sm" variant="ghost" data-unmapped-show-ignored @click=${() => { this.showIgnored = !this.showIgnored; this.kind = 'all'; this.page = 1; }}>
          ${this.showIgnored ? umt('showOpen') : umt('showIgnored', { n: d.ignored })}</sw-button>
        ${p.pages > 1 ? html`<sw-pager data-unmapped-pager .page=${p.page} .pages=${p.pages} @page-change=${(e: CustomEvent<{ page: number }>) => { this.page = e.detail.page; }}></sw-pager>` : nothing}
      </div>
    </sw-card>`;
  }

  private renderSide(d: Unmapped): TemplateResult {
    return html`<div class="side">
      <sw-card heading=${umt('links')} data-unmapped-links>
        <p class="small">${umt('linksHint')}</p>
        <ul class="links">${d.links.map((l) => html`<li><a href=${l.href} data-unmapped-link=${l.id}>${umtId('link_', l.id)} ‹</a></li>`)}</ul>
      </sw-card>
    </div>`;
  }

  render(): TemplateResult {
    const heading = umt('title');
    if (this.loadState === 'loading') {
      return html`<sw-page crumbs=${tr('הגדרות')} heading=${heading} subheading=${umt('sub')} data-unmapped data-state="loading">
        <sw-state-panel state="loading" heading=${umt('loading')}></sw-state-panel></sw-page>`;
    }
    if (this.loadState !== 'ready' || !this.doc) {
      const forbidden = this.loadState === 'forbidden';
      return html`<sw-page crumbs=${tr('הגדרות')} heading=${heading} data-unmapped data-state=${this.loadState}>
        <sw-state-panel icon="search" state=${forbidden ? 'forbidden' : 'error'} heading=${forbidden ? umt('forbiddenTitle') : umt('errorTitle')}
          hint=${forbidden ? '' : umt('errorHint')} actionLabel=${forbidden ? '' : umt('retry')} @action=${() => { this.loadState = 'loading'; void this.load(); }}></sw-state-panel></sw-page>`;
    }
    const d = this.doc;
    return html`<sw-page wide crumbs=${tr('הגדרות')} heading=${heading} subheading=${umt('sub')} data-unmapped data-state="ready" data-open=${d.open}>
      <div class="layout">${this.renderList(d)}${this.renderSide(d)}</div>
    </sw-page>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'system-unmapped': SystemUnmapped;
  }
}
