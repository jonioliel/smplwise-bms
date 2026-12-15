/**
 * TENANTS-PAY-2690: the words of the payment states and means, read at render time (the page's language). They are the export's words
 * (services/tenants/payments.py STATE_WORDS / MEANS_WORDS), so the CSV says what the screen says.
 */
import type { CellState, Means, Recurrence } from './payments-logic';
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
    case 'vacant': return tr('פנויות');
    default: return k;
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
