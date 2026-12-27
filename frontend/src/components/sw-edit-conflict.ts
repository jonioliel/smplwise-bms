import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { tr } from '../i18n/msg/components';

/** One field in words. The host writes the values (people, hours, places), this component only shows them. */
export interface TheirChange { label: string; now: string }
interface EditConflict { key: string; label: string; mine: string; now: string }
/** About three lines of a narrow phone. */
const LONG = 60;
export interface ConflictChoice { key: string; whose: 'mine' | 'now' }

/**
 * LOST-EDITS-2820: what somebody else saved while this form was open, and what has to be chosen because both changed it (shared-edit.ts). It stands at the
 * top of the form, takes no room when there is nothing to say, and never scrolls: a long value is cut after three lines, and a key shows it whole.
 * `choose` ({ key, whose }) fires for each choice.
 */
@customElement('sw-edit-conflict')
export class SwEditConflict extends LitElement {
  @property({ attribute: false }) theirs: readonly TheirChange[] = [];
  @property({ attribute: false }) both: readonly EditConflict[] = [];
  @property({ type: Boolean }) disabled = false;
  /** A save was just refused because of this: when nothing is left to choose, say that it has to be pressed again. */
  @property({ type: Boolean }) refused = false;
  @state() private whole = false;

  static styles = css`
    :host { display: block; min-inline-size: 0; }
    .box { display: grid; gap: var(--sw-s-2); padding: var(--sw-s-3); border: thin solid var(--sw-border); border-radius: var(--sw-r-md); background: var(--sw-surface-2); color: var(--sw-text); font-size: var(--sw-fs-sm); }
    p { margin: 0; overflow-wrap: anywhere; }
    .pick { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 11rem), 1fr)); gap: var(--sw-s-2); }
    .pick > p { grid-column: 1 / -1; font-weight: var(--sw-fw-semibold); }
    button { display: grid; align-content: start; gap: var(--sw-s-1); min-block-size: var(--sw-ctl-h-md); padding: var(--sw-s-2) var(--sw-s-3); border: thin solid var(--sw-border-strong, var(--sw-border)); border-radius: var(--sw-r-md); background: var(--sw-surface); color: inherit; font: inherit; text-align: start; cursor: pointer; }
    button small { color: var(--sw-text-2); font-size: inherit; }
    button span { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; overflow-wrap: anywhere; }
    .whole button span { display: block; }
    .more { justify-self: start; border-color: transparent; background: none; color: var(--sw-accent-text, var(--sw-accent)); }
    @media (hover: hover) { button:hover:not(:disabled) { border-color: var(--sw-accent); } }
    button:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-s-1); }
    button:disabled { opacity: 0.55; cursor: default; }
    @media (pointer: coarse) { button { min-block-size: var(--sw-touch); } }
  `;

  private choice(c: EditConflict, whose: 'mine' | 'now') {
    const value = whose === 'mine' ? c.mine : c.now;
    return html`<button type="button" data-take=${whose} ?disabled=${this.disabled} @click=${() => this.dispatchEvent(new CustomEvent<ConflictChoice>('choose', { detail: { key: c.key, whose } }))}>
      <small>${whose === 'mine' ? tr('מה שבחרתם') : tr('מה שנשמר')}</small><span dir="auto">${value || tr('ריק')}</span></button>`;
  }

  render() {
    const again = this.refused && !this.both.length;
    if (!this.theirs.length && !this.both.length && !again) return html`<div role="status"></div>`;
    return html`<div role="status"><div class="box ${this.whole ? 'whole' : ''}">
      ${this.theirs.length ? html`<p data-changed-by-other>${tr('מישהו אחר שינה בינתיים:')} ${this.theirs.map((t) => `${t.label}: ${t.now || tr('ריק')}`).join('. ')}</p>` : nothing}
      ${again ? html`<p data-save-again>${tr('השינויים שלכם עוד לא נשמרו. לחצו שוב על שמירה.')}</p>` : nothing}
      ${this.both.map((c) => html`<div class="pick" role="group" aria-label=${c.label} data-conflict=${c.key}>
        <p>${tr('גם אתם וגם מישהו אחר שיניתם את "{what}". מה לשמור?', { what: c.label })}</p>${this.choice(c, 'now')}${this.choice(c, 'mine')}</div>`)}
      ${this.both.some((c) => Math.max(c.mine.length, c.now.length) > LONG) ? html`<button type="button" class="more" data-whole aria-expanded=${this.whole} @click=${() => (this.whole = !this.whole)}>${this.whole ? tr('לקצר') : tr('להציג הכול')}</button>` : nothing}</div></div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'sw-edit-conflict': SwEditConflict;
  }
}
