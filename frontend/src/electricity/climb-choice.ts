/** WATER-CLIMB-WARN-2810, ELEC-CLIMB-WARN-2810: the card "an automatic bill" in the billing settings of water and of electricity: whether a bill with a large
 * doubtful climb of a meter stays a draft or is issued. The choice is saved at once, and the server keeps who changed it. */
import { html, nothing, type TemplateResult } from 'lit';
import '../components/sw-chip-choice';
import type { ChipChoiceChange } from '../components/sw-chip-choice';
import type { Medium } from './before-issue-text';
import { tr } from '../i18n/msg/electricity';

export function climbCard(medium: Medium, o: { hold: boolean; edit: boolean; busy: boolean; save: (hold: boolean) => void }): TemplateResult {
  const when = tr('כשמונה עלה בבת אחת וגם ירד, והעלייה היא יותר מעשירית מהחשבון');
  return html`<div class="card" data-card="climb"><div class="hd"><b class=${medium === 'energy' ? 'h3' : nothing}>${medium === 'energy' ? tr('חשבון חשמל שיוצא אוטומטית') : tr('חשבון שיוצא אוטומטית')}</b></div>
    <div class="fld"><span class="lbl">${when}</span>
      <sw-chip-choice label=${when} value=${o.hold ? 'draft' : 'send'} ?disabled=${!o.edit || o.busy}
        .options=${[{ value: 'draft', label: tr('להשאיר טיוטה לבדיקה'), attrs: { 'data-climb': 'draft' } }, { value: 'send', label: tr('לשלוח כרגיל'), attrs: { 'data-climb': 'send' } }]}
        @change=${(e: CustomEvent<ChipChoiceChange>) => o.save(e.detail.value === 'draft')}></sw-chip-choice></div>
    <div class="mut" style="margin-block-start:var(--sw-s-2)">${tr('הסכום לא משתנה, והמשרד רואה את האזהרה בשני המקרים. כל שינוי כאן נרשם ביומן.')}</div>
    ${o.edit ? nothing : html`<div class="mut" style="margin-block-start:var(--sw-s-2)" data-climb-who>${medium === 'energy' ? tr('שינוי ההגדרה זמין למי שמנהל את תעריפי החשמל.') : tr('שינוי ההגדרה זמין למי שמנהל את תעריפי המים.')}</div>`}</div>`;
}
