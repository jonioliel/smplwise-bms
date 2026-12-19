/**
 * TENANTS-PAY-2690: the words of the payment states and means, read at render time (the page's language). They are the export's words
 * (services/tenants/payments.py STATE_WORDS / MEANS_WORDS), so the CSV says what the screen says.
 */
import type { CellState, Means, Recurrence, Split } from './payments-logic';
import type { TenantChargePreviewUnit } from '../api/generated/wire-tenants-payments';
import { tr } from '../i18n/msg/tenants-payments';

export function stateText(s: CellState): string {
  switch (s) {
    case 'paid': return tr('שולם');
    case 'reported': return tr('דווח');
    case 'late': return tr('באיחור');
    case 'exempt': return tr('פטור');
    case 'unpaid': return tr('לא שולם');
    default: return tr('לא בדרישה');
  }
}

export function meansText(m: Means | null | undefined): string {
  switch (m) {
    case 'cash': return tr('מזומן');
    case 'cheque': return tr("צ'ק");
    case 'transfer': return tr('העברה בנקאית');
    case 'app': return tr('אפליקציית תשלום');
    case 'other': return tr('אחר');
    default: return '';
  }
}

export function recurrenceText(r: Recurrence): string {
  return r === 'monthly' ? tr('חודשית') : tr('חד-פעמית');
}

export function kindText(k: string): string {
  switch (k) {
    case 'apartment': return tr('דירות');
    case 'shop': return tr('חנויות');
    case 'office': return tr('משרדים');
    case 'storage': return tr('מחסנים');
    case 'parking': return tr('חניות');
    case 'vacant': return tr('פנויות');
    default: return k;
  }
}

/** TENANTS-PAY-BY-SIZE-2730: one unit of a kind ("דירה"), for the amount of each kind. */
export function kindOne(k: string): string {
  switch (k) {
    case 'apartment': return tr('דירה');
    case 'shop': return tr('חנות');
    case 'office': return tr('משרד');
    case 'storage': return tr('מחסן');
    case 'parking': return tr('חניה');
    case 'vacant': return tr('יחידה פנויה');
    default: return k;
  }
}

/** TENANTS-PAY-BY-SIZE-2730: the three ways of a demand's amount, as the form offers them. */
export function splitText(s: Split): string {
  return s === 'kind' ? tr('לפי סוג יחידה') : s === 'area' ? tr('לפי שטח (מ"ר)') : tr('אותו סכום לכולם');
}

/** TENANTS-PAY-BY-SIZE-2730: the words of payments-logic.ts `splitLabelOf` (read at render time). */
export const SPLIT_WORDS = { byKind: () => tr('לפי סוג יחידה'), perSqm: (rate: string) => tr('{rate} למ"ר', { rate }) };

/** TENANTS-PAY-BY-SIZE-2730: why the preview has no amount for a unit. */
export function problemText(p: TenantChargePreviewUnit['problem']): string {
  switch (p) {
    case 'no_amount': return tr('אין סכום לסוג הזה');
    case 'no_area': return tr('אין שטח');
    case 'zero': return tr('אפס אחרי העיגול');
    case 'too_high': return tr('גבוה מהמותר');
    default: return '';
  }
}

/** The tag colour class of a state (the shared `.tag` look of the tenants screens). */
export function stateTag(s: CellState): string {
  return s === 'paid' ? 'ok' : s === 'reported' ? 'acc' : s === 'late' ? 'bad' : '';
}

/** The legend's swatch of a state (the picture's fill). */
export const STATE_SWATCH: Record<Exclude<CellState, 'none'>, string> = {
  late: 'color-mix(in srgb, var(--sw-danger) 22%, var(--sw-surface))',
  unpaid: 'var(--sw-surface-3)',
  reported: 'color-mix(in srgb, var(--sw-accent) 26%, var(--sw-surface))',
  paid: 'color-mix(in srgb, var(--sw-success) 30%, var(--sw-surface))',
  exempt: 'transparent',
};
