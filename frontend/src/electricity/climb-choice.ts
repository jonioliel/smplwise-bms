/** The choices about what an automatic bill waits for. WATER-CLIMB-WARN-2810, ELEC-CLIMB-WARN-2810: the card "an automatic bill" in the billing settings of water and of electricity: whether a bill with a large
 * doubtful climb of a meter stays a draft or is issued. The choice is saved at once, and the server keeps who changed it. */
import { html, nothing, type TemplateResult } from 'lit';
import '../components/sw-chip-choice';
import type { ChipChoiceChange } from '../components/sw-chip-choice';
import type { Medium } from './before-issue-text';
import { tr } from '../i18n/msg/electricity';

/** METER-CATCH-UP-HOLD-2820: a bill in which the number of a meter did not move for days and then came with all their use: whether it waits for a person, and
 * whether the note about it is on the customer's bill. Two choices, each saved at once; the server keeps who changed it. */
export function catchUpCard(medium: Medium, o: { hold: boolean; tell: boolean; edit: boolean; busy: boolean; save: (c: { hold: boolean } | { tell: boolean }) => void }): TemplateResult {
  const when = tr('כשהמספר במונה לא השתנה כמה ימים ואז התעדכן בבת אחת');
  const note = tr('הערה על ההשלמה');
  const off = !o.edit || o.busy;
  return html`<div class="card" data-card="catch-up"><div class="hd"><b class=${medium === 'energy' ? 'h3' : nothing}>${tr('חשבון עם השלמה של מונה')}</b></div>
    <div class="fld"><span class="lbl">${when}</span>
      <sw-chip-choice label=${when} value=${o.hold ? 'draft' : 'send'} ?disabled=${off}
        .options=${[{ value: 'send', label: tr('לשלוח כרגיל'), attrs: { 'data-catch-up': 'send' } }, { value: 'draft', label: tr('להשאיר טיוטה לבדיקה'), attrs: { 'data-catch-up': 'draft' } }]}
        @change=${(e: CustomEvent<ChipChoiceChange>) => (e.detail.value === 'draft') !== o.hold && o.save({ hold: !o.hold })}></sw-chip-choice></div>
    <div class="mut" style="margin-block-start:var(--sw-s-2)" data-catch-up-always>${tr('כמות שלא מתאימה לצריכה הרגילה, השלמה של ימים שלפני כניסת הלקוח, והשלמה שיש לצידה קפיצה נוספת, מחכות לעובד בכל מקרה.')}</div>
    <div class="fld" style="margin-block-start:var(--sw-s-3)"><span class="lbl">${note}</span>
      <sw-chip-choice label=${note} value=${o.tell ? 'bill' : 'office'} ?disabled=${off}
        .options=${[{ value: 'bill', label: tr('מופיעה בחשבון של הלקוח'), attrs: { 'data-catch-up-note': 'bill' } }, { value: 'office', label: tr('רק לצוות'), attrs: { 'data-catch-up-note': 'office' } }]}
        @change=${(e: CustomEvent<ChipChoiceChange>) => (e.detail.value === 'bill') !== o.tell && o.save({ tell: !o.tell })}></sw-chip-choice></div>
    <div class="mut" style="margin-block-start:var(--sw-s-2)">${tr('הסכום לא משתנה, והצוות רואה את ההערה בכל מקרה. הבחירה חלה על חשבונות שיונפקו מעכשיו, וכל שינוי נרשם ביומן.')}</div>
    ${o.edit ? nothing : html`<div class="mut" style="margin-block-start:var(--sw-s-2)" data-catch-up-who>${medium === 'energy' ? tr('שינוי ההגדרה זמין למי שמנהל את תעריפי החשמל.') : tr('שינוי ההגדרה זמין למי שמנהל את תעריפי המים.')}</div>`}</div>`;
}

/** BILL-SUBTRACTED-SILENT-2820: a meter that the bill subtracts did not report, so the bill may be too high. It waits for a person in any case; the choice is whether
 * the customer reads why. */
export function silentCard(medium: Medium, o: { tell: boolean; edit: boolean; busy: boolean; save: (tell: boolean) => void }): TemplateResult {
  const note = tr('הערה שייתכן שהחשבון גבוה מדי');
  return html`<div class="card" data-card="silent"><div class="hd"><b class=${medium === 'energy' ? 'h3' : nothing}>${tr('חשבון שמונה שמוחסר בו לא דיווח')}</b></div>
    <div class="mut" data-silent-always>${tr('גם כשהקריאה הראשונה של המונה היא אחרי תחילת התקופה. חשבון כזה מחכה לעובד בכל מקרה.')}</div>
    <div class="fld" style="margin-block-start:var(--sw-s-3)"><span class="lbl">${note}</span>
      <sw-chip-choice label=${note} value=${o.tell ? 'bill' : 'office'} ?disabled=${!o.edit || o.busy}
        .options=${[{ value: 'bill', label: tr('מופיעה בחשבון של הלקוח'), attrs: { 'data-silent-note': 'bill' } }, { value: 'office', label: tr('רק לצוות'), attrs: { 'data-silent-note': 'office' } }]}
        @change=${(e: CustomEvent<ChipChoiceChange>) => (e.detail.value === 'bill') !== o.tell && o.save(!o.tell)}></sw-chip-choice></div>
    <div class="mut" style="margin-block-start:var(--sw-s-2)">${tr('כשההערה רק לצוות, גם תאריך הדיווח האחרון של המונה לא מופיע אצל הלקוח. הבחירה חלה על חשבונות שיונפקו מעכשיו, וכל שינוי נרשם ביומן.')}</div>
    ${o.edit ? nothing : html`<div class="mut" style="margin-block-start:var(--sw-s-2)" data-silent-who>${medium === 'energy' ? tr('שינוי ההגדרה זמין למי שמנהל את תעריפי החשמל.') : tr('שינוי ההגדרה זמין למי שמנהל את תעריפי המים.')}</div>`}</div>`;
}

/** `part`: WATER-PART-MEASURED-HOLD-2830, ELEC-PART-MEASURED-HOLD-2830 (absent from a server without it): the same choice for a bill with a meter that was measured for a part of the period. */
export function climbCard(medium: Medium, o: { hold: boolean; edit: boolean; busy: boolean; save: (hold: boolean) => void; part?: { hold: boolean; save: (hold: boolean) => void } }): TemplateResult {
  const when = tr('כשמונה עלה בבת אחת וגם ירד, והעלייה היא יותר מעשירית מהחשבון');
  const whenPart = tr('כשמונה נמדד רק בחלק מהתקופה');
  const { part } = o;
  return html`<div class="card" data-card="climb"><div class="hd"><b class=${medium === 'energy' ? 'h3' : nothing}>${medium === 'energy' ? tr('חשבון חשמל שיוצא אוטומטית') : tr('חשבון שיוצא אוטומטית')}</b></div>
    <div class="fld"><span class="lbl">${when}</span>
      <sw-chip-choice label=${when} value=${o.hold ? 'draft' : 'send'} ?disabled=${!o.edit || o.busy}
        .options=${[{ value: 'draft', label: tr('להשאיר טיוטה לבדיקה'), attrs: { 'data-climb': 'draft' } }, { value: 'send', label: tr('לשלוח כרגיל'), attrs: { 'data-climb': 'send' } }]}
        @change=${(e: CustomEvent<ChipChoiceChange>) => o.save(e.detail.value === 'draft')}></sw-chip-choice></div>
    ${part ? html`<div class="fld" style="margin-block-start:var(--sw-s-3)"><span class="lbl">${whenPart}</span>
      <sw-chip-choice label=${whenPart} value=${part.hold ? 'draft' : 'send'} ?disabled=${!o.edit || o.busy}
        .options=${[{ value: 'draft', label: tr('להשאיר טיוטה לבדיקה'), attrs: { 'data-part': 'draft' } }, { value: 'send', label: tr('לשלוח כרגיל'), attrs: { 'data-part': 'send' } }]}
        @change=${(e: CustomEvent<ChipChoiceChange>) => part.save(e.detail.value === 'draft')}></sw-chip-choice></div>` : nothing}
    <div class="mut" style="margin-block-start:var(--sw-s-2)">${tr('הסכום לא משתנה, והמשרד רואה את האזהרה בשני המקרים. כל שינוי כאן נרשם ביומן.')}</div>
    ${o.edit ? nothing : html`<div class="mut" style="margin-block-start:var(--sw-s-2)" data-climb-who>${medium === 'energy' ? tr('שינוי ההגדרה זמין למי שמנהל את תעריפי החשמל.') : tr('שינוי ההגדרה זמין למי שמנהל את תעריפי המים.')}</div>`}</div>`;
}
