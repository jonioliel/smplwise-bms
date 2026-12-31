import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-button';
import '../components/sw-icon';
import './schedule-target-panel';
import type { PlaceRef, SavedTargetNow, TargetKind, TargetNow } from '../api/schedule-targets';
import { countNow, joinedOf, joinedText, kindWords, leftOutText, membersIn, playersText, stateText, takeoverTexts, targetLine, type Takeover } from './schedule-target-logic';
import { tr } from '../i18n/msg/schedule-targets';

/**
 * SCHEDULE-AREA-SCREEN-2850: what a schedule on a place says about itself, in the editor's side column and in the details drawer: the place and the kinds, how many
 * devices are in now, who is not and why, who joined since the save, and a place that was deleted.
 *
 *   edit             "change" was pressed
 *   members          "who is in" was pressed (a read-only section opens the list itself)
 *   remove-place     { place } take a deleted place off the schedule
 *   retry            ask again who is in, after a check that failed
 */
@customElement('schedule-target-section')
export class ScheduleTargetSection extends LitElement {
  @property({ attribute: false }) places: (PlaceRef & { name: string; state?: string })[] = [];
  @property({ attribute: false }) kinds: TargetKind[] = [];
  @property({ attribute: false }) now: TargetNow | SavedTargetNow | null = null;
  /** The list could not be read: said instead of a number. */
  @property({ type: Boolean }) failed = false;
  /** Why the server refused the choice: said instead of `failed`, and asking again would not help. */
  @property() refusal = '';
  /** Whose rights the schedule acts by, in words; '' while that is not known. */
  @property() by = '';
  /** What a save would change, when another person saved the place before. */
  @property({ attribute: false }) takes: Takeover | null = null;
  @property({ type: Boolean, attribute: 'readonly' }) readOnly = false;
  /** Without a drawer to open, the list of who is in opens here. */
  @state() private shown = false;

  static styles = css`
    :host {
      display: block;
      color: var(--sw-text);
      font-size: var(--sw-fs-sm);
    }
    .place {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      font-weight: var(--sw-fw-semibold);
      overflow-wrap: anywhere;
    }
    .place sw-icon {
      flex: none;
    }
    p {
      margin: var(--sw-s-1) 0 var(--sw-s-2);
      color: var(--sw-text-2);
      line-height: 1.5;
    }
    .new {
      color: var(--sw-success-text);
    }
    .gone {
      color: var(--sw-warning-text);
    }
    .btns {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-2);
    }
  `;

  private fire(name: string, detail?: unknown) {
    this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
  }

  private counts(now: TargetNow) {
    const words = kindWords(this.kinds.map((k) => k.value), this.kinds);
    const state = stateText(now);
    const head = state || `${countNow(membersIn(now).length)}.`;
    return html`<p data-target-now>${head} ${leftOutText(now.left_out)}
        ${now.state === 'ready' && words ? tr('התקן חדש מהסוג הזה ({kinds}) יצטרף לבד.', { kinds: words }) : nothing}</p>
      ${playersText(now) ? html`<p class="gone" data-target-players><sw-icon name="warning" size="14"></sw-icon> ${playersText(now)}</p>` : nothing}
      ${joinedOf(now).length ? html`<p class="new" data-target-joined>${joinedText(joinedOf(now).length)}</p>` : nothing}`;
  }

  private stateOf(p: PlaceRef & { state?: string }): string {
    return this.now?.places.find((x) => x.kind === p.kind && x.id === p.id)?.state ?? p.state ?? 'ready';
  }

  private people() {
    return this.takes
      ? html`<p class="gone" role="status" data-target-takes>${takeoverTexts(this.takes).map((x) => html`<span>${x} </span>`)}</p>`
      : this.by ? html`<p data-target-by>${this.by}</p>` : nothing;
  }

  private checked() {
    if (!this.places.length) return html`<p data-target-none>${tr('עוד לא נבחר מקום')}</p>`;
    if (this.now) return this.counts(this.now);
    if (this.refusal) return html`<p class="gone" role="alert" data-target-failed>${this.refusal}</p>`;
    if (this.failed) return html`<p data-target-failed>${tr('לא הצלחנו לבדוק מי נכלל עכשיו.')}</p>`;
    return html`<p aria-busy="true">${tr('בודקים מי נכלל…')}</p>`;
  }

  render() {
    const gone = this.places.filter((p) => this.stateOf(p) === 'gone');
    const held = this.places.filter((p) => !gone.includes(p));
    const canList = !!this.now && (this.now.members.length > 0 || this.now.left_out.length > 0);
    return html`${held.length ? html`<div class="place" data-target-line><sw-icon name="layers" size="16"></sw-icon>${targetLine(held, this.kinds)}</div>` : nothing}
      ${!held.length && gone.length ? nothing : this.checked()}
      ${this.people()}
      ${gone.map((p) => html`<div class="place gone" data-target-gone=${p.id}><sw-icon name="warning" size="16"></sw-icon>${p.name}</div>
        <p>${p.kind === 'floor' ? tr('הקומה נמחקה, ולכן התזמון לא מפעיל בה דבר.') : p.kind === 'sub_area' ? tr('המקום נמחק, ולכן התזמון לא מפעיל בו דבר.') : tr('החדר נמחק, ולכן התזמון לא מפעיל בו דבר.')}
          ${held.length ? tr('שאר המקומות ממשיכים כרגיל.') : nothing}</p>`)}
      <div class="btns">
        ${this.readOnly ? nothing : html`<sw-button size="sm" icon="edit" data-open-picker @click=${() => this.fire('edit')}>${tr('שינוי')}</sw-button>`}
        ${this.failed && !this.now && !this.refusal ? html`<sw-button size="sm" icon="refresh" data-target-retry @click=${() => this.fire('retry')}>${tr('ניסיון נוסף')}</sw-button>` : nothing}
        ${canList ? html`<sw-button size="sm" icon="list" data-open-members @click=${() => (this.readOnly ? (this.shown = !this.shown) : this.fire('members'))}>${this.shown ? tr('הסתרת הרשימה') : tr('מי נכלל')}</sw-button>` : nothing}
        ${this.readOnly ? nothing : gone.map((p) => html`<sw-button size="sm" icon="trash" data-remove-place=${p.id} @click=${() => this.fire('remove-place', { place: p })}>${tr('הסרת {name}', { name: p.name })}</sw-button>`)}
      </div>
      ${this.readOnly && this.shown && canList ? html`<schedule-target-panel members readonly .now=${this.now}></schedule-target-panel>` : nothing}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'schedule-target-section': ScheduleTargetSection;
  }
}
