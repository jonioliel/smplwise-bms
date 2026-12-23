import { LitElement, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-button';
import '../components/sw-dialog';
import '../components/sw-field';
import { ApiError, describeError } from '../api/client';
import { controlApi } from '../api/electricity-control';
import { getMeter, setSilentAfter, type Meter } from '../api/electricity-meters';
import { SkinController } from '../design/skin';
import { bubbleChrome } from '../styles/bubble-chrome';
import { tr } from '../i18n/msg/electricity';
import { elecCss } from './styles';
import { silentText, silentTimes } from './silent-time';
import { spotOf } from './unit-name';

/**
 * METER-SETTINGS-2790: the time after which one meter counts as not reporting. From the meter itself (`meters` holds that one), and from the settings,
 * where the meter is chosen first. `saved` when it was stored, `close` when it was left.
 */
@customElement('elec-silent-dialog')
export class ElecSilentDialog extends LitElement {
  readonly bubbleSkin = new SkinController(this);
  /** The meters to choose from; one = the time of that meter. */
  @property({ attribute: false }) meters: readonly Meter[] = [];
  /** The time of all the meters, in minutes; null = the dialog asks for it. */
  @property({ attribute: false }) general: number | null = null;
  @state() private pick = '';
  @state() private time = '';
  /** The person chose a time: it stays when another meter is chosen. */
  private chose = false;
  @state() private busy = false;
  @state() private error = '';

  static styles = [elecCss, bubbleChrome];

  connectedCallback() {
    super.connectedCallback();
    const one = this.meters.length === 1 ? this.meters[0] : undefined;
    this.pick = one?.id ?? '';
    this.time = one?.silent_after ? String(one.silent_after) : '';
    // without an answer the first line says the same words with no number
    if (this.general === null) void controlApi().limits().then((l) => (this.general = l.values.stale_after_minutes), () => undefined);
  }

  private get meter(): Meter | undefined {
    return this.meters.find((m) => m.id === this.pick);
  }
  private choose(id: string): void {
    this.pick = id;
    if (!this.chose) this.time = this.meter?.silent_after ? String(this.meter.silent_after) : '';
  }
  private async save(): Promise<void> {
    const m = this.meter;
    if (!m || this.busy) return;
    this.busy = true;
    this.error = '';
    const minutes = this.time ? Number(this.time) : null;
    try {
      try {
        await setSilentAfter(m, minutes);
      } catch (err) {
        // somebody changed another thing of the meter meanwhile: this time is still what the person chose
        if (!(err instanceof ApiError && err.code === 'revision_conflict')) throw err;
        await setSilentAfter(await getMeter(m.id), minutes);
      }
      this.dispatchEvent(new CustomEvent('saved'));
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  render() {
    const many = this.meters.length !== 1;
    const same = (this.meter?.silent_after ?? null) === (this.time ? Number(this.time) : null);
    return html`<sw-dialog open heading=${many ? tr('זמן אחר למונה') : tr('מתי המונה נחשב לא מדווח')} data-silent-dialog @close=${() => this.dispatchEvent(new CustomEvent('close'))}>
      ${many
        ? html`<sw-field class="fld" label=${tr('מונה')}><select data-silent-meter @change=${(e: Event) => this.choose((e.target as HTMLSelectElement).value)}>
            <option value="" ?selected=${!this.pick}>${tr('בחירת מונה')}</option>${this.meters.map((m) => html`<option value=${m.id} ?selected=${m.id === this.pick}>${m.name}${spotOf(m).name && spotOf(m).name !== m.name ? ` · ${spotOf(m).name}` : ''}</option>`)}</select></sw-field>`
        : nothing}
      <sw-field class="fld" label=${tr('לא מדווח אחרי')}><select data-silent-time @change=${(e: Event) => { this.chose = true; this.time = (e.target as HTMLSelectElement).value; }}>
        <option value="" ?selected=${!this.time}>${this.general ? tr('כמו כל המונים, {t}', { t: silentText(this.general) }) : tr('כמו כל המונים')}</option>
        ${silentTimes(this.meter?.silent_after).map((t) => html`<option value=${t.minutes} ?selected=${String(t.minutes) === this.time}>${t.text}</option>`)}</select></sw-field>
      ${this.error ? html`<div class="alert err" role="alert" data-silent-error>${this.error}</div>` : nothing}
      <sw-button slot="footer" variant="primary" data-silent-save ?disabled=${this.busy || !this.meter || same} @click=${() => void this.save()}>${tr('שמירה')}</sw-button>
      <sw-button slot="footer" @click=${() => this.dispatchEvent(new CustomEvent('close'))}>${tr('ביטול')}</sw-button>
    </sw-dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'elec-silent-dialog': ElecSilentDialog;
  }
}
