import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-dialog';
import '../components/sw-field';
import '../components/sw-button';
import '../components/sw-segmented';
import '../components/sw-checkbox';
import type { SegmentedChange } from '../components/sw-segmented';
import { checkedOf } from '../components/sw-checkbox-logic';
import { describeError } from '../api/client';
import type { TenantsBuilding } from '../api/generated/wire-tenants';
import type { TenantResidentRow } from '../api/generated/wire-tenants-residents';
import { tenantsWordFor } from './shell';
import { tr } from '../i18n/msg/tenants-privacy';
import { cardsPage } from './residents-api';
import { recordRequest } from './privacy-api';
import {
  BEHALF_CHANNELS, BEHALF_RESULTS, behalfBody, behalfIsFormer, behalfIsPurged, behalfMissing, behalfMore, behalfOutcome, behalfSearchBody,
  type BehalfChannel, type BehalfDraft, type BehalfKind, type BehalfScope,
} from './privacy-behalf-logic';

/** What the tab hears once a request was recorded (or the open one answered): its words and the person's name. */
export interface BehalfRecorded { outcome: ReturnType<typeof behalfOutcome>; name: string }

const SEARCH_WAIT_MS = 250;

/**
 * TENANTS-PRIVACY-ON-BEHALF: the privacy tab's dialog "a request on behalf of a resident" - for a resident who has no access to the app
 * or asked for help (design docs/changes/TENANTS-PRIVACY-ON-BEHALF.md). The manager picks the building (when there are several), finds
 * the resident (current residents only, five at most - the dialog never scrolls; a longer list asks for a narrower search), picks a copy
 * or erasure, says how the request came (in person, by phone, in writing - nothing is chosen for them) and confirms the resident asked
 * for it themself; both reach the server and its log (review M2). The dialog says what happens next: the request is logged under this
 * user, the resident is told and may cancel it, an erasure waits (the owner's M1 decision), another manager carries it out, and the
 * resident's page says it was recorded on their behalf. The server keeps every rule
 * (tenants.manage on the card's building, one open request per card and kind); an open request of that kind is the answer, said so.
 * TENANTS-FORMER-RESIDENT-UI-2730 (review F6 M2, question 3a): a second list, "former residents" - the cards that were removed (the
 * residents search's `former` status). A request for one has no wait and no notice (a resident who left has no page; the server writes it
 * so), and once the card was purged nothing is left to copy: only an erasure of what is left. The rest of the dialog is the same.
 */
@customElement('tenants-privacy-behalf')
export class TenantsPrivacyBehalf extends LitElement {
  /** The buildings this user manages (summary's `can_manage`); the first one is picked. */
  @property({ attribute: false }) buildings: TenantsBuilding[] = [];
  @state() private buildingId = '';
  @state() private scope: BehalfScope = 'current';
  @state() private q = '';
  @state() private rows: TenantResidentRow[] | null = null;
  @state() private total = 0;
  @state() private searchError = '';
  @state() private cardId = '';
  @state() private kind: BehalfKind = 'copy';
  @state() private channel: BehalfChannel | '' = '';
  @state() private confirmed = false;
  @state() private busy = false;
  @state() private error = '';
  private seq = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;

  static styles = css`
    :host { display: contents; }
    .form { display: grid; gap: var(--sw-s-3); min-inline-size: 0; }
    .form p { margin: 0; }
    select { font: inherit; }
    .picks { display: grid; gap: var(--sw-s-1); margin: 0; padding: 0; border: 0; min-inline-size: 0; }
    .picks legend { padding: 0; margin-block-end: var(--sw-s-1); color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    label.pick { display: flex; align-items: center; gap: var(--sw-s-2); min-block-size: 2.5rem; padding: 0 var(--sw-s-3); border-radius: var(--sw-r-md);
      background: var(--sw-surface-2); border: thin solid transparent; cursor: pointer; min-inline-size: 0; }
    label.pick:hover { border-color: var(--sw-border); }
    label.pick[data-picked] { border-color: var(--sw-accent); }
    label.pick input { accent-color: var(--sw-accent); margin: 0; flex: none; }
    label.pick b { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-inline-size: 0; }
    label.pick span { color: var(--sw-text-2); font-size: var(--sw-fs-sm); white-space: nowrap; }
    label.pick .grow { flex: 1 1 auto; }
    .tag { display: inline-flex; align-items: center; padding: 0 var(--sw-s-2); border-radius: var(--sw-r-pill); font-size: var(--sw-fs-xs, 0.75rem);
      white-space: nowrap; border: thin solid var(--sw-border); color: var(--sw-text-2); }
    .hint { color: var(--sw-text-3); font-size: var(--sw-fs-sm); }
    .warn { color: var(--sw-danger-text, var(--sw-warning-text)); font-size: var(--sw-fs-sm); }
    .note { color: var(--sw-text-2); font-size: var(--sw-fs-sm); padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); }
    .error { color: var(--sw-danger-text, var(--sw-warning-text)); font-size: var(--sw-fs-sm); }
  `;

  connectedCallback() {
    super.connectedCallback();
    this.buildingId = this.buildings[0]?.id ?? '';
    void this.search();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    clearTimeout(this.timer);
    this.seq++;
  }

  private building(): TenantsBuilding | undefined {
    return this.buildings.find((b) => b.id === this.buildingId);
  }

  /** The site kind's word (resident / business), lower case inside an English sentence (Hebrew has no case). */
  private resident(): string {
    return tenantsWordFor('resident', this.building()?.kind).toLowerCase();
  }

  private pickScope(scope: BehalfScope) {
    if (scope === this.scope) return;
    this.scope = scope;
    this.cardId = '';
    this.confirmed = false;
    this.kind = 'copy';
    this.error = '';
    void this.search();
  }

  /** The picked row, and whether it is a resident who left / a purged card. */
  private picked(): TenantResidentRow | undefined {
    return this.rows?.find((r) => r.id === this.cardId);
  }

  /** A purged card has no name: the vocabulary's "former resident" stands for it. */
  private nameOf(r: TenantResidentRow): string {
    return r.name || tenantsWordFor('formerResident', this.building()?.kind);
  }

  private pickBuilding(id: string) {
    this.buildingId = id;
    this.cardId = '';
    this.confirmed = false;
    void this.search();
  }

  private typed(q: string) {
    this.q = q;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.search(), SEARCH_WAIT_MS);
  }

  private async search() {
    const mine = ++this.seq;
    this.searchError = '';
    if (!this.buildingId) return;
    this.rows = null;
    try {
      const page = await cardsPage(this.buildingId, behalfSearchBody(this.q, this.scope));
      if (mine !== this.seq) return;
      this.rows = page.rows.slice(0, BEHALF_RESULTS);
      this.total = page.total;
      // the picked resident left the results: nothing is recorded for a person no longer shown
      if (this.cardId && !this.rows.some((r) => r.id === this.cardId)) {
        this.cardId = '';
        this.confirmed = false;
      }
    } catch (err) {
      if (mine !== this.seq) return;
      this.rows = [];
      this.total = 0;
      this.searchError = describeError(err) || tr('לא ניתן לחפש כרגע. נסו שוב.');
    }
  }

  /** Cancel: the same `close` the dialog's own ✕, Escape and backdrop raise (sw-dialog's event bubbles out of this element). */
  private close() {
    this.dispatchEvent(new CustomEvent('close', { bubbles: true, composed: true }));
  }

  private draft(): BehalfDraft {
    const card = this.picked();
    return { buildingId: this.buildingId, cardId: this.cardId, kind: this.kind, channel: this.channel, confirmed: this.confirmed, busy: this.busy,
      purged: !!card && behalfIsPurged(card) };
  }

  private async submit() {
    const card = this.picked();
    const body = behalfBody(this.draft());
    if (!card || !body) return;
    this.busy = true;
    this.error = '';
    try {
      const answer = await recordRequest(body);
      const detail: BehalfRecorded = { outcome: behalfOutcome(answer), name: this.nameOf(card) };
      this.dispatchEvent(new CustomEvent<BehalfRecorded>('recorded', { detail, bubbles: true, composed: true }));
    } catch (err) {
      this.error = describeError(err) || tr('לא ניתן היה לרשום את הבקשה. נסו שוב.');
    } finally {
      this.busy = false;
    }
  }

  private results() {
    const rows = this.rows;
    if (this.searchError) return html`<p class="error" role="alert" data-behalf-search-error>${this.searchError}</p>`;
    if (!rows) return html`<p class="hint" data-behalf-searching>${tr('מחפשים…')}</p>`;
    const kind = this.building()?.kind;
    const former = this.scope === 'former';
    if (!rows.length) return html`<p class="hint" data-behalf-none>${this.q.trim()
      ? tr('לא נמצא {resident} בשם או בדירה האלה.', { resident: tenantsWordFor(former ? 'formerResident' : 'resident', kind).toLowerCase() })
      : tr('אין {residents} בבניין הזה.', { residents: tenantsWordFor(former ? 'formerResidents' : 'residents', kind).toLowerCase() })}</p>`;
    const unit = tenantsWordFor('unit', this.building()?.kind); // first in its part of the line: keeps its capital
    return html`<fieldset class="picks" data-behalf-results>
      <legend>${tr('בחירת {resident}', { resident: tenantsWordFor(former ? 'formerResident' : 'resident', kind).toLowerCase() })}</legend>
      ${rows.map((r) => html`<label class="pick" data-card=${r.id} ?data-picked=${r.id === this.cardId}>
        <input type="radio" name="behalf-card" .checked=${r.id === this.cardId} @change=${() => { this.cardId = r.id; this.confirmed = false; this.error = ''; if (behalfIsPurged(r)) this.kind = 'erase'; }}>
        <b>${this.nameOf(r)}</b><span>${unit} ${r.unit_label}${r.floor_name ? ` · ${r.floor_name}` : ''}</span><span class="grow"></span>
        ${behalfIsFormer(r) ? html`<span class="tag" data-former>${behalfIsPurged(r) ? tr('הפרטים נמחקו') : tenantsWordFor('formerResident', kind)}</span>`
          : r.app.state === 'paired' ? html`<span class="tag" data-has-app>${tr('יש אפליקציה')}</span>` : nothing}
      </label>`)}
      ${behalfMore(this.total, rows.length) ? html`<p class="hint" data-behalf-more>${tr('יש עוד {n}. אפשר לחדד את החיפוש.', { n: this.total - rows.length })}</p>` : nothing}
    </fieldset>`;
  }

  render() {
    const resident = this.resident();
    const card = this.picked();
    const former = !!card && behalfIsFormer(card);
    const purged = !!card && behalfIsPurged(card);
    const missing = behalfMissing(this.draft());
    const b = this.building();
    return html`<sw-dialog open heading=${tr('בקשה בשם {resident}', { resident })} subheading=${this.buildings.length === 1 ? (b?.name ?? '') : ''}
      data-behalf-dialog>
      <div class="form">
        ${this.buildings.length > 1 ? html`<sw-field label=${tr('בניין')}><select data-behalf-building .value=${this.buildingId}
          @change=${(e: Event) => this.pickBuilding((e.target as HTMLSelectElement).value)}>
          ${this.buildings.map((x) => html`<option value=${x.id} ?selected=${x.id === this.buildingId}>${x.name}</option>`)}</select></sw-field>` : nothing}
        <sw-segmented size="sm" block label=${tr('מי ברשימה')} value=${this.scope} data-behalf-scope
          .options=${[{ value: 'current', label: tenantsWordFor('residents', b?.kind), attrs: { 'data-scope': 'current' } },
            { value: 'former', label: tenantsWordFor('formerResidents', b?.kind), attrs: { 'data-scope': 'former' } }]}
          @change=${(e: CustomEvent<SegmentedChange>) => this.pickScope(String(e.detail.value) as BehalfScope)}></sw-segmented>
        <sw-field type="search" .value=${this.q} label=${tr('חיפוש {resident}', { resident })} placeholder=${tr('שם או דירה')} data-behalf-search
          @input=${(e: Event) => this.typed((e.target as HTMLElement & { value: string }).value)} @search-clear=${() => this.typed('')}></sw-field>
        ${this.results()}
        <sw-segmented size="sm" block label=${tr('סוג הבקשה')} value=${this.kind} data-behalf-kind
          .options=${[{ value: 'copy', label: tr('עותק של המידע'), disabled: purged, attrs: { 'data-kind': 'copy' } }, { value: 'erase', label: tr('מחיקה'), attrs: { 'data-kind': 'erase' } }]}
          @change=${(e: CustomEvent<SegmentedChange>) => (this.kind = String(e.detail.value) as BehalfKind)}></sw-segmented>
        ${purged ? html`<p class="note" data-behalf-purged-note>${tr('פרטי הכרטיס כבר נמחקו, ואין מה להעתיק. אפשר לבקש רק מחיקה של מה שנשאר: פניות, הודעות ושליחות.')}</p>` : nothing}
        ${this.kind === 'erase' && former ? html`<p class="warn" data-behalf-erase-note data-former-note>${tr('המחיקה לא מתבצעת עכשיו: מנהל נוסף יבצע אותה אחרי הקלדת ERASE. אין המתנה ואין הודעה, כי אין דף ל{former}.', { former: tenantsWordFor('formerResident', b?.kind).toLowerCase() })}</p>`
        : this.kind === 'erase' ? html`<p class="warn" data-behalf-erase-note>${tr('המחיקה לא מתבצעת עכשיו: ה{resident} יקבל הודעה ויוכל לבטל אותה, ומנהל נוסף יבצע אותה אחרי זמן ההמתנה ואחרי הקלדת ERASE.', { resident })}</p>` : nothing}
        <sw-segmented size="sm" block label=${tr('איך הבקשה הגיעה')} value=${this.channel} data-behalf-channel radio
          .options=${BEHALF_CHANNELS.map((c) => ({ value: c, label: c === 'in_person' ? tr('באופן אישי') : c === 'phone' ? tr('בטלפון') : tr('בכתב'), attrs: { 'data-channel': c } }))}
          @change=${(e: CustomEvent<SegmentedChange>) => (this.channel = String(e.detail.value) as BehalfChannel)}></sw-segmented>
        <sw-checkbox data-behalf-confirm .checked=${this.confirmed} ?disabled=${!card}
          label=${card ? tr('אישור: הבקשה התקבלה ישירות מ{name}', { name: this.nameOf(card) }) : tr('אישור: הבקשה התקבלה ישירות מה{resident}', { resident })}
          @change=${(e: Event) => (this.confirmed = checkedOf(e))}></sw-checkbox>
        ${former ? html`<p class="note" data-behalf-transparency>${tr('הבקשה תירשם ביומן הפעולות על שמך, עם השעה והכרטיס. מנהל נוסף או מנהל המערכת יטפל בה. לא תישלח הודעה, כי אין דף ל{former}.', { former: tenantsWordFor('formerResident', b?.kind).toLowerCase() })}</p>`
        : html`<p class="note" data-behalf-transparency>${tr('הבקשה תירשם ביומן הפעולות על שמך, עם השעה ושם ה{resident}. ה{resident} יקבל הודעה, מנהל נוסף או מנהל המערכת יטפל בה, וה{resident} יראה בדף שלו שהיא הוגשה בשמו על ידי ההנהלה.', { resident })}</p>`}
        ${this.error ? html`<p class="error" role="alert" data-behalf-error>${this.error}</p>` : nothing}
      </div>
      <sw-button slot="footer" @click=${() => this.close()}>${tr('ביטול')}</sw-button>
      <sw-button slot="footer" variant="primary" data-behalf-run ?disabled=${missing !== ''} @click=${() => void this.submit()}>${tr('לרשום את הבקשה')}</sw-button>
    </sw-dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tenants-privacy-behalf': TenantsPrivacyBehalf;
  }
}
