import { LitElement, css, html, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-dialog';
import '../components/sw-icon';
import '../components/sw-pager';
import { intakeApi, type IntakeDraft, type IntakeReport } from '../api/tickets-intake';
import { tr } from '../i18n/msg/stickers';
import { fmtInstant } from '../maintenance/model';
import { kindIcon } from '../maintenance/stickers-model';
import { byDanger, dangerAnswer, dangerCounts, inDanger, otherProblem, stickerProblem } from './sticker-words';

/**
 * REPORT-STICKER-2820 (approved mockup, picture 6): the head of a draft that came from a sticker, in the approval queue - what and where as
 * facts the manager typed, how many people reported it, and what they added, one report at a time (no scrolling). Their words are text nodes,
 * the telephone is its last digits, and a photo is fetched as this person's own request and shown from memory.
 */
@customElement('tickets-sticker-report')
export class TicketsStickerReport extends LitElement {
  @property({ attribute: false }) draft!: IntakeDraft;
  @state() private at = 1;
  @state() private photo: { id: string; url: string } | null = null;
  @state() private failed = '';
  @state() private large = false;

  static styles = css`
    :host { display: grid; gap: var(--sw-s-2); min-inline-size: 0; }
    .from { display: grid; grid-template-columns: 2.75rem minmax(0, 1fr) auto; gap: 0.125rem var(--sw-s-3); align-items: center; padding: var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-accent-soft); }
    .ic { grid-row: 1 / 3; inline-size: 2.75rem; block-size: 2.75rem; border-radius: var(--sw-r-md); background: var(--sw-surface); color: var(--sw-accent-text); display: grid; place-items: center; }
    .from > b, .pl { justify-self: start; }
    b { font-size: var(--sw-fs-lg); color: var(--sw-heading); align-self: end; overflow-wrap: anywhere; }
    .pl { color: var(--sw-text-2); align-self: start; overflow-wrap: anywhere; }
    .side { grid-row: 1 / 3; grid-column: 3; display: grid; justify-items: end; gap: var(--sw-s-1); font-size: var(--sw-fs-sm); color: var(--sw-text-2); font-variant-numeric: tabular-nums; text-align: end; }
    .tag { display: inline-flex; align-items: center; gap: var(--sw-s-1); font-size: var(--sw-fs-xs); padding: 0.0625rem var(--sw-s-2); border-radius: var(--sw-r-pill); border: thin solid var(--sw-accent); color: var(--sw-accent-text); background: var(--sw-surface); white-space: nowrap; }
    .rep { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--sw-s-3); align-items: start; padding: var(--sw-s-2) var(--sw-s-3); border: thin solid var(--sw-border); border-radius: var(--sw-r-sm); }
    .rep .meta { display: flex; flex-wrap: wrap; gap: var(--sw-s-1) var(--sw-s-3); font-size: var(--sw-fs-sm); color: var(--sw-text-2); font-variant-numeric: tabular-nums; }
    .rep[data-danger] { border-color: var(--sw-danger-text); background: var(--sw-danger-soft); }
    .answer { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-1) var(--sw-s-3); margin: 0; }
    .answer strong { display: inline-flex; align-items: center; gap: var(--sw-s-1); }
    .answer[data-answer='yes'] strong { color: var(--sw-danger-text); }
    .answer[data-answer='unanswered'] strong { color: var(--sw-warning-text); }
    .answer span { font-size: var(--sw-fs-sm); color: var(--sw-text-2); font-variant-numeric: tabular-nums; }
    .danger { display: inline-flex; align-items: center; gap: var(--sw-s-1); color: var(--sw-danger-text); }
    .what { margin: var(--sw-s-1) 0 0; font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    .words { margin: var(--sw-s-1) 0 0; white-space: pre-wrap; overflow-wrap: anywhere; }
    .pic { inline-size: 7.5rem; block-size: 5.5rem; padding: 0; border: thin solid var(--sw-border); border-radius: var(--sw-r-sm); background: var(--sw-surface-2); color: var(--sw-text-3); display: grid; place-items: center; overflow: hidden; font: inherit; font-size: var(--sw-fs-xs); }
    button.pic { cursor: zoom-in; }
    button.pic:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    .pic img { inline-size: 100%; block-size: 100%; object-fit: cover; display: block; }
    .more { margin: 0; color: var(--sw-danger-text); font-weight: var(--sw-fw-semibold); }
    .full { display: block; margin-inline: auto; max-inline-size: 100%; max-block-size: 70vh; object-fit: contain; }
    @media (max-width: 35rem) { .from { grid-template-columns: 2.75rem minmax(0, 1fr); } .side { grid-row: 3; grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; } }
  `;

  private get reports(): IntakeReport[] {
    return byDanger(this.draft.reports ?? []);
  }

  private get report(): IntakeReport | undefined {
    return this.reports[Math.min(this.at, this.reports.length) - 1];
  }

  protected willUpdate(changed: PropertyValues<this>) {
    const was = changed.get('draft');
    if (changed.has('draft') && was?.id !== this.draft.id) this.at = 1;
    else if (was) { // read again: a danger that joined meanwhile is the one that is shown
      const i = this.reports.findIndex((r) => inDanger(r) && !was.reports?.some((x) => x.id === r.id));
      if (i >= 0) this.at = i + 1;
    }
    const r = this.report;
    if (this.photo && this.photo.id !== r?.id) this.drop();
  }

  protected updated() {
    const r = this.report;
    if (r?.has_photo && this.photo?.id !== r.id && this.failed !== r.id && this.loading !== r.id) void this.fetchPhoto(r.id);
  }

  disconnectedCallback() {
    this.drop();
    super.disconnectedCallback();
  }

  private loading = '';
  private async fetchPhoto(id: string): Promise<void> {
    this.loading = id;
    try {
      const url = URL.createObjectURL(await intakeApi.photo(this.draft.id, id));
      if (this.isConnected && this.report?.id === id) {
        this.drop();
        this.photo = { id, url };
      } else URL.revokeObjectURL(url);
    } catch {
      this.failed = id;
    } finally {
      if (this.loading === id) this.loading = '';
    }
  }

  private drop() {
    if (this.photo) URL.revokeObjectURL(this.photo.url);
    this.photo = null;
    this.large = false;
  }

  /** What people answered to "is a person in danger now?", over all the reports: one without words is not in the list below. */
  private answer() {
    const v = this.draft.sticker?.in_danger;
    const text = dangerAnswer(v);
    const counts = dangerCounts(this.draft.danger_answers);
    return text ? html`<p class="answer" data-answer=${v ?? ''} data-sticker-answer><strong>${v === 'no' ? nothing : html`<sw-icon name="warning" size="16"></sw-icon>`}${text}</strong>${counts ? html`<span data-sticker-answers>${counts}</span>` : nothing}</p>` : nothing;
  }

  private one(r: IntakeReport) {
    const said = dangerCounts(this.draft.danger_answers) ? dangerAnswer(r.in_danger) : ''; // a single report's answer is already said above
    const other = otherProblem(r, this.draft.sticker?.problem ?? '');
    const pic = !r.has_photo ? nothing : this.photo?.id === r.id
      ? html`<button type="button" class="pic" aria-label=${tr('הגדלת התמונה')} data-sticker-photo @click=${() => { this.large = true; }}><img src=${this.photo.url} alt=${tr('תמונה מהדיווח')}></button>`
      : html`<div class="pic" role="status">${this.failed === r.id ? tr('התמונה לא נטענה') : html`<sw-icon name="image" size="24"></sw-icon>`}</div>`;
    return html`<div class="rep" ?data-danger=${inDanger(r)} data-sticker-one=${r.id}><div><div class="meta">${r.danger && r.in_danger !== 'yes' ? html`<strong class="danger"><sw-icon name="warning" size="14"></sw-icon>${tr('ייתכן שיש סכנה')}</strong>` : nothing}${said ? html`<span class=${r.in_danger === 'yes' ? 'danger' : ''} data-sticker-said=${r.in_danger ?? ''}>${said}</span>` : nothing}<span>${fmtInstant(r.at)}</span>${r.phone_masked ? html`<span>${tr('טלפון')} <bdi dir="ltr">${r.phone_masked}</bdi></span>` : nothing}</div>
      ${other ? html`<p class="what" data-sticker-other>${other}</p>` : nothing}
      ${r.details ? html`<p class="words" dir="auto">${r.details}</p>` : nothing}</div>${pic}</div>`;
  }

  render() {
    const s = this.draft.sticker;
    if (!s) return nothing;
    const n = this.draft.report_count ?? 1;
    const r = this.report;
    const all = this.reports.length;
    const more = this.draft.danger_more ?? 0;
    return html`<div class="from" data-intake-sticker><span class="ic"><sw-icon name=${kindIcon(s.kind)} size="24"></sw-icon></span>
        <b dir="auto">${[s.name, stickerProblem(s.problem)].filter(Boolean).join(' · ')}</b><span class="pl" dir="auto">${s.place}</span>
        <span class="side"><span class="tag"><sw-icon name="qr" size="12"></sw-icon>${tr('ממדבקה')}</span>
          <span>${n > 1 ? tr('{n} דיווחים, האחרון {t}', { n, t: fmtInstant(this.draft.last_message_at) }) : fmtInstant(this.draft.received_at)}</span></span></div>
      ${this.answer()}
      ${r ? this.one(r) : nothing}
      ${all > 1 ? html`<sw-pager label=${tr('פרטים מהמדווחים')} .page=${Math.min(this.at, all)} .pages=${all} @page-change=${(e: CustomEvent<{ page: number }>) => { this.at = e.detail.page; }}></sw-pager>` : nothing}
      ${more > 0 ? html`<p class="more" data-sticker-danger-more>${more === 1 ? tr('ועוד דיווח סכנה אחד בלי טקסט') : tr('ועוד {n} דיווחי סכנה בלי טקסט', { n: more })}</p>` : nothing}
      ${this.large && this.photo ? html`<sw-dialog open wide heading=${tr('תמונה מהדיווח')} @close=${(e: Event) => { e.stopPropagation(); this.large = false; }}><img class="full" src=${this.photo.url} alt=${tr('תמונה מהדיווח')}></sw-dialog>` : nothing}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tickets-sticker-report': TicketsStickerReport;
  }
}
