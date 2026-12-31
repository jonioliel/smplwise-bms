import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { ApiError } from '../api/client';
import { waNotify, type WaCandidate, type WaNotifyView } from '../api/notify-whatsapp';
import { nwt } from '../i18n/notify-whatsapp';
import { mediaGlassStyles } from '../styles/media-glass';
import { notifyControls, notifyKnobs } from './notify-css';
import { nIcon } from './notify-icons';
import { waLogic } from './notify-whatsapp-logic';
import './sw-segmented';
import type { SegmentedChange } from './sw-segmented';
import './sw-dialog';
import './sw-checkbox';
import './sw-avatar';
import './sw-pager';
import './sw-field';
import './sw-button';

const TONE: Record<WaCandidate['number'], string> = { confirmed: 'ok', waiting: 'warn', none: '' };
const PER_PHONE = 6;
const PER_WIDE = 12; // two columns

/**
 * WHATSAPP-WHO-GETS-2870: who receives alerts in WhatsApp - everybody who confirmed a number, or only the people chosen by name. The first
 * choice opens with everybody who receives today marked, so nobody is dropped by opening it. It says before the save who stops receiving.
 * Saves through api/notify-whatsapp.ts and hands the new view to the section (`who-saved`).
 */
@customElement('notify-whatsapp-who')
export class NotifyWhatsappWho extends LitElement {
  @property({ attribute: false }) view!: WaNotifyView;
  @property({ type: Boolean }) disabled = false;
  @state() private open = false;
  @state() private picked: ReadonlySet<string> = new Set();
  /** what the window was opened with: two administrators who save together both keep their change */
  private was: string[] | null = null;
  @state() private q = '';
  @state() private page = 1;
  @state() private busy = false;
  @state() private error = '';
  private readonly mq = window.matchMedia('(max-width: 767px)');
  private readonly onMq = () => { this.page = 1; this.requestUpdate(); };

  static styles = [
    mediaGlassStyles,
    notifyKnobs,
    notifyControls,
    css`
      :host {
        display: block;
      }
      .frow {
        display: flex;
        align-items: center;
        gap: 14px;
        min-block-size: 52px;
        padding: var(--sw-s-1) 0;
        border-block-start: 1px solid var(--sw-border);
        flex-wrap: wrap;
      }
      .l {
        flex: 1 1 180px;
        min-inline-size: 0;
        display: flex;
        flex-direction: column;
        line-height: 1.3;
      }
      .l b {
        font-size: var(--sw-fs-md);
        font-weight: 600;
      }
      .l small,
      .note {
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
        overflow-wrap: anywhere;
      }
      .l small[data-nobody],
      .err {
        color: var(--sw-danger-text);
        font-weight: 600;
      }
      .r {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
        justify-content: flex-end;
      }
      .box {
        display: flex;
        flex-direction: column;
        gap: var(--sw-s-3);
        color: var(--sw-text);
      }
      .top {
        display: flex;
        align-items: center;
        gap: var(--sw-s-3);
        flex-wrap: wrap;
      }
      .top sw-field {
        flex: 1 1 200px;
      }
      ul {
        list-style: none;
        margin: 0;
        padding: 0;
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
        column-gap: var(--sw-s-6);
      }
      li label {
        display: flex;
        align-items: center;
        gap: 10px;
        min-block-size: 56px;
        border-block-end: 1px solid var(--sw-border);
        cursor: pointer;
      }
      .who {
        flex: 1;
        min-inline-size: 0;
        display: flex;
        flex-direction: column;
        line-height: 1.3;
      }
      .who b,
      .who small {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .who b {
        display: -webkit-box; /* a long name takes a second line on a narrow phone */
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        white-space: normal;
        overflow-wrap: anywhere;
        font-size: var(--sw-fs-md);
        font-weight: 600;
      }
      .who small {
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      li .tag {
        flex: none;
      }
      .sum {
        border-radius: var(--sw-r-lg);
        padding: 10px 14px;
        position: sticky; /* seen before the save on a low screen too, where the list is longer than the window */
        inset-block-end: 0;
        background: linear-gradient(var(--sw-warning-soft), var(--sw-warning-soft)), var(--sw-surface-solid);
        color: var(--sw-warning-text);
        font-size: var(--sw-fs-base);
        font-weight: 600;
        line-height: 1.4;
      }
      @media (max-width: 767px) {
        ul {
          grid-template-columns: minmax(0, 1fr);
        }
      }
    `,
  ];

  connectedCallback(): void {
    super.connectedCallback();
    this.mq.addEventListener('change', this.onMq);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.mq.removeEventListener('change', this.onMq);
  }

  private edit() {
    this.was = this.view.people;
    this.picked = new Set(this.was ?? waLogic.receivers(this.view).map((p) => p.id));
    this.q = '';
    this.page = 1;
    this.error = '';
    this.open = true;
  }

  private toggle(id: string) {
    const next = new Set(this.picked);
    if (!next.delete(id)) next.add(id);
    this.picked = next;
  }

  private async save(people: string[] | null) {
    if (this.busy) return;
    this.busy = true;
    this.error = '';
    try {
      this.done(await waNotify().save({ people, people_was: this.open ? this.was : this.view.people, revision: this.view.revision }), true);
      this.open = false;
    } catch (err) {
      const text = err instanceof ApiError ? err.body.user_message || err.code : nwt('whoError');
      if (err instanceof ApiError && err.code === 'changed_meanwhile') await this.reload();
      this.error = text;
    } finally {
      this.busy = false;
    }
  }

  /** somebody else changed the same: the window shows what is stored now */
  private async reload() {
    try {
      this.view = await waNotify().view();
      this.done(this.view, false);
      if (this.open) this.edit();
    } catch {
      /* the refusal itself is shown */
    }
  }

  private done(view: WaNotifyView, saved: boolean) {
    this.dispatchEvent(new CustomEvent('who-saved', { detail: { view, saved } }));
  }

  private onMode(mode: string) {
    if (mode === 'some') this.edit();
    else if (this.view.people !== null) void this.save(null);
  }

  private list() {
    const all = this.view.candidates;
    const q = this.q.trim().toLocaleLowerCase();
    const found = q ? all.filter((p) => p.name.toLocaleLowerCase().includes(q)) : all;
    const per = this.mq.matches ? PER_PHONE : PER_WIDE;
    const pages = Math.max(1, Math.ceil(found.length / per));
    const page = Math.min(this.page, pages);
    return html`<div class="top">
        <sw-field type="search" data-who-search placeholder=${nwt('whoSearch')} aria-label=${nwt('whoSearch')} .value=${this.q}
          @input=${(e: Event) => { this.q = (e.target as HTMLInputElement).value; this.page = 1; }}></sw-field>
        <span class="tag" data-who-count>${nwt('whoCount', { n: this.picked.size, m: all.length })}</span></div>
      ${found.length ? html`<ul>${found.slice((page - 1) * per, page * per).map((p) => {
        const under = [p.roles.join(', '), p.on_shift ? nwt('whoShift') : ''].filter(Boolean).join(' · ');
        return html`<li><label><sw-checkbox in-label labelHidden label=${p.name} data-who=${p.id} .checked=${this.picked.has(p.id)} ?disabled=${this.busy} @change=${() => this.toggle(p.id)}></sw-checkbox>
          <sw-avatar decorative name=${p.name} .size=${32}></sw-avatar><span class="who"><b dir="auto" title=${p.name}>${p.name}</b>${under ? html`<small title=${under}>${under}</small>` : nothing}</span>
          <span class="tag ${TONE[p.number]}" data-who-number=${p.number}>${nwt(`who_${p.number}`)}</span></label></li>`;
      })}</ul>` : html`<div class="note" data-who-none>${nwt('whoNotFound')}</div>`}
      ${pages > 1 ? html`<sw-pager .page=${page} .pages=${pages} label=${nwt('whoPick')} @page-change=${(e: CustomEvent<{ page: number }>) => { this.page = e.detail.page; }}></sw-pager>` : nothing}
      <div class="note">${nwt('whoNote')}</div>
      ${this.summary()}
      ${this.error ? html`<div class="err" role="alert" data-who-error>${this.error}</div>` : nothing}`;
  }

  private summary() {
    if (!waLogic.receivers(this.view, this.picked).length) return html`<div class="sum" role="alert" data-who-sum="nobody">${nwt('whoNobody')}</div>`;
    const text = waLogic.stopText(waLogic.stopping(this.view, this.picked));
    return text ? html`<div class="sum" role="status" data-who-sum="stop">${text}</div>` : nothing;
  }

  render() {
    const v = this.view;
    const some = v.people !== null;
    const now = waLogic.receivers(v);
    const names = now.slice(0, 3).map((p) => p.name).join(', ') + (now.length > 3 ? ` ${nwt('whoMore', { n: now.length - 3 })}` : '');
    const line = !some ? (now.length === 0 ? nwt('whoOkNone') : now.length === 1 ? nwt('whoOkOne') : nwt('whoOk', { n: now.length })) : now.length ? nwt('whoWill', { names }) : nwt('whoNobody');
    const mode = some || this.open ? 'some' : 'all';
    return html`<div class="frow"><div class="l"><b>${nwt('whoTitle')}</b><small data-who-line ?data-nobody=${some && !now.length}>${line}</small>${this.error && !this.open ? html`<small class="err" role="alert" data-who-error>${this.error}</small>` : nothing}</div>
        <div class="r">${some ? html`<button type="button" class="btn quiet sm" data-who-edit ?disabled=${this.disabled || this.busy} @click=${() => this.edit()}>${nIcon('list')}${nwt('whoPick')}</button>` : nothing}
          <sw-segmented size="sm" label=${nwt('whoTitle')} value=${mode} ?disabled=${this.disabled || this.busy} .options=${[{ value: 'all', label: nwt('whoAll'), attrs: { 'data-who-mode': 'all' } }, { value: 'some', label: nwt('whoSome'), attrs: { 'data-who-mode': 'some' } }]}
            @change=${(e: CustomEvent<SegmentedChange>) => this.onMode(e.detail.value)}></sw-segmented></div></div>
      <sw-dialog wide .open=${this.open} .locked=${this.busy} heading=${nwt('whoTitle')} @close=${() => { this.open = false; this.error = ''; }}><div class="box">${this.open ? this.list() : nothing}</div>
        <sw-button slot="footer" variant="ghost" data-who-cancel ?disabled=${this.busy} @click=${() => { this.open = false; this.error = ''; }}>${nwt('whoCancel')}</sw-button>
        <sw-button slot="footer" variant="primary" data-who-save ?disabled=${this.busy || !this.picked.size} @click=${() => void this.save([...this.picked])}>${nwt('whoSave')}</sw-button></sw-dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'notify-whatsapp-who': NotifyWhatsappWho;
  }
}
