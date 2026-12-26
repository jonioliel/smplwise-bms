import { LitElement, css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-button';
import '../components/sw-dialog';
import '../components/sw-steps';
import { shiftArea } from '../api/shift-area';
import { tr } from '../i18n/msg/shift-area';
import { refreshShiftAccess } from './area-store';
import { failText, toldText } from './area-text';
import { emptyDraft, patternOf, peopleOf, teamOf, type TeamDraft } from './team-draft';
import type { FormPart } from './team-form';
import './team-form';

const WIDE: readonly (readonly FormPart[])[] = [['about', 'people'], ['hours', 'preview'], ['alerts']];
const PHONE: readonly (readonly FormPart[])[] = [['about'], ['people'], ['hours'], ['preview'], ['alerts']];

/** What was typed when the page was left in the middle (the last step has links to the marked alerts): the next opening goes on from it. */
let kept: { draft: TeamDraft } | null = null;

/**
 * SHIFT-SCREENS-2820: "צוות חדש" - who is in the team, when they work with the two weeks as they will be, and by name who stops and who
 * starts being woken. Nothing is saved before the last step. Fires `close` and `saved`.
 */
@customElement('shift-team-setup')
export class ShiftTeamSetup extends LitElement {
  @property({ type: Boolean }) open = false;
  @property({ type: Boolean }) phone = false;
  @property() today = '';
  @state() private step = 0;
  @state() private draft: TeamDraft = emptyDraft('');
  @state() private error = '';
  @state() private busy = false;

  static styles = css`
    .in { display: grid; gap: var(--sw-s-4); }
    .foot { display: flex; align-items: center; gap: var(--sw-s-2); inline-size: 100%; }
    .foot span { flex: 1; min-inline-size: 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .foot [data-bad] { color: var(--sw-danger-text); }
  `;

  protected willUpdate(changed: Map<string, unknown>) {
    if (changed.has('open') && this.open) {
      Object.assign(this, { step: 0, draft: kept && kept.draft.start > this.today ? kept.draft : emptyDraft(this.today), error: '', busy: false });
      kept = null;
    } else if (changed.has('phone')) this.step = 0;
    else if (changed.has('today') && this.draft.start === emptyDraft(String(changed.get('today') ?? '')).start) this.draft = { ...this.draft, start: emptyDraft(this.today).start }; // the installation's day came after the form was opened, and nobody chose another
  }
  disconnectedCallback() {
    if (this.open && this.draft.name.trim()) kept = { draft: this.draft };
    super.disconnectedCallback();
  }
  private close() {
    this.dispatchEvent(new CustomEvent('close'));
  }
  private async save() {
    if (this.busy) return;
    this.busy = true;
    this.error = '';
    try {
      const t = await shiftArea.addTeam({ ...teamOf(this.draft), pattern: patternOf(this.draft) });
      this.dispatchEvent(new CustomEvent<string>('saved', { detail: toldText(tr('הצוות נשמר.'), t.told) }));
      void refreshShiftAccess();
    } catch (e) {
      this.error = failText(e);
    } finally {
      this.busy = false;
    }
  }

  render() {
    if (!this.open) return nothing;
    const steps = this.phone ? PHONE : WIDE;
    const names = this.phone ? [tr('הצוות'), tr('עובדים'), tr('שעות'), tr('בדיקה'), tr('התראות')] : [tr('הצוות והעובדים'), tr('המשמרות'), tr('מי מקבל התראות')];
    const parts = steps[this.step] ?? [];
    const last = this.step === steps.length - 1;
    const named = !!this.draft.name.trim();
    const led = !!this.draft.manager; // the server saves no team without one
    const ready = (!parts.includes('about') || (named && led)) && (!parts.includes('people') || !!peopleOf(this.draft).length);
    return html`<sw-dialog xl open heading=${tr('צוות חדש')} data-team-setup @close=${() => this.close()}>
      <div class="in"><sw-steps .steps=${names} .current=${this.step}></sw-steps>
        <shift-team-form ?phone=${this.phone} .parts=${parts} .draft=${this.draft} today=${this.today} @draft=${(e: CustomEvent<TeamDraft>) => { this.draft = e.detail; this.error = ''; }}></shift-team-form></div>
      <div class="foot" slot="footer"><span ?data-bad=${!!this.error} role=${this.error ? 'alert' : nothing}>${this.error || (parts.includes('about') && named && !led ? tr('צריך לבחור מי מנהל את הצוות.') : parts.includes('preview') && !this.phone ? tr('הסבב ממשיך לבד עד שמשנים אותו.') : '')}</span>
        <sw-button data-back @click=${() => { if (this.step) this.step -= 1; else this.close(); }}>${this.step ? tr('חזרה') : tr('ביטול')}</sw-button>
        <sw-button variant="primary" ?disabled=${!ready || this.busy} data-next @click=${() => { if (last) void this.save(); else this.step += 1; }}>${last ? tr('שמירת הצוות') : tr('המשך')}</sw-button></div>
    </sw-dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'shift-team-setup': ShiftTeamSetup;
  }
}
