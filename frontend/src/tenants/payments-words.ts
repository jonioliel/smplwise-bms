/**
 * TENANTS-PAY-2690: the words of the payment states and means, read at render time (the page's language). They are the export's words
 * (services/tenants/payments.py STATE_WORDS / MEANS_WORDS), so the CSV says what the screen says.
 */
import type { CellState, Means, Recurrence, Split } from './payments-logic';
import type { TenantChargePreviewUnit } from '../api/generated/wire-tenants-payments';
import type { TenantsStructure } from '../api/generated/wire-tenants';
import type { TenantUnitType } from '../api/generated/wire-tenants-unit-types';
import { tr } from '../i18n/msg/tenants-payments';
import { typeWord, wordsOfKind } from './unit-types-logic';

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

/** UNIT-TYPES-2780: a demand is priced by what a unit behaves like; people read what this building's units of the kind are called
 * (unit-types-logic.ts `wordsOfKind`). */
export function kindWord(kind: string, form: 'one' | 'many', types: readonly TenantUnitType[], building: Pick<TenantsStructure, 'floors'> | null): { text: string; full: string } {
  if (kind === 'vacant') {
    const word = form === 'many' ? tr('פנויות') : tr('יחידה פנויה');
    return { text: word, full: word };
  }
  return wordsOfKind(kind, form, types, new Set((building?.floors ?? []).flatMap((f) => f.units.filter((u) => u.kind === kind).map((u) => u.type))));
}

/** UNIT-TYPES-2780: beside a unit whose type is not the kind it is priced as: "חדר 304 · כמו דירה". */
export function behavesText(kind: string, types: readonly TenantUnitType[]): string {
  if (kind === 'vacant') return tr('יחידה פנויה');
  const word = typeWord(types, kind);
  return word && tr('כמו {kind}', { kind: word });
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
