import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../../components/sw-segmented';
import type { SegmentedChange } from '../../components/sw-segmented';
import { describeError } from '../../api/client';
import { SUM_CHOICES, controlApi, type SumKey, type SumSettings } from '../../api/electricity-control';
import { SkinController } from '../../design/skin';
import { elecCss } from '../../electricity/styles';
import { mt, type MeterControlKey } from '../../i18n/meter-control';
import { bubbleChrome } from '../../styles/bubble-chrome';

/**
 * METER-SUM-SETTINGS-2800: how a sum of meters is shown on the screens: main meters nobody placed, and the numbers of the meters page when a place is
 * chosen, and whether whoever only watches sees the name of a customer or his number (OPERATOR-CUSTOMER-NAMES-2820). A choice changes what is written and never what is counted, so it is saved as it is made. It stands under "which meter feeds which", where
 * the first of them is settled for good. A server without these settings draws nothing.
 */
@customElement('elec-settings-meter-sums')
export class ElecSettingsMeterSums extends LitElement {
  readonly bubbleSkin = new SkinController(this);
  @state() private data: SumSettings | null = null;
  @state() private note: { text: string; bad: boolean } | null = null;
  @state() private saving = false;

  static styles = [
    elecCss,
    css`
      .card {
        margin-block-start: var(--sw-s-3);
      }
      .head {
        display: flex;
        align-items: baseline;
        gap: var(--sw-s-3);
      }
      .r {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: var(--sw-s-1) var(--sw-s-4);
        padding-block: var(--sw-s-1);
      }
      .who {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        column-gap: var(--sw-s-2);
      }
      .who small {
        color: var(--sw-text-3);
        font-size: var(--sw-fs-xs);
      }
      .ok {
        color: var(--sw-success-text, var(--sw-live-text));
        font-size: var(--sw-fs-sm);
      }
    `,
    bubbleChrome,
  ];

  connectedCallback() {
    super.connectedCallback();
    void controlApi().sums().then((s) => (this.data = s), () => undefined);
  }

  private async choose(key: SumKey, value: string): Promise<void> {
    if (this.saving || this.data?.values[key] === value) return;
    this.saving = true;
    this.note = null;
    try {
      this.data = await controlApi().saveSums({ [key]: value });
      this.note = { text: mt('saved'), bad: false };
    } catch (err) {
      this.note = { text: describeError(err), bad: true };
    } finally {
      this.saving = false;
    }
  }

  render() {
    const { data, note } = this;
    if (!data) return nothing;
    return html`<div class="card" data-elec="meter-sums"><div class="head"><h3>${mt('sumsTitle')}</h3>${note && !note.bad ? html`<span class="ok" role="status" data-saved>${note.text}</span>` : nothing}</div>
      ${(Object.keys(SUM_CHOICES) as SumKey[]).map((key) => html`<div class="r" data-sums=${key}><span class="who"><span>${mt(`sums_${key}` as MeterControlKey)}</span><small>${mt(`sums_${key}Hint` as MeterControlKey)}</small></span>
        <sw-segmented size="sm" label=${mt(`sums_${key}` as MeterControlKey)} .value=${data.values[key]} .options=${SUM_CHOICES[key].map((value) => ({ value, label: mt(`sums_${value}` as MeterControlKey), disabled: !data.editable }))}
          @change=${(e: CustomEvent<SegmentedChange>) => void this.choose(key, e.detail.value)}></sw-segmented></div>`)}
      ${note?.bad ? html`<div class="alert err" role="alert" data-save-error>${note.text}</div>` : nothing}</div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'elec-settings-meter-sums': ElecSettingsMeterSums;
  }
}
