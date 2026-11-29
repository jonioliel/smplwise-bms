/**
 * FIX-VD4-2572: the coverage words of the export estimate on חקירה › הקלטות. The server now says WHY an estimate is partial
 * (`coverage_reason`, FIX-VIDEO3-2571's repeated-hour answers); the screen showed only "partial". Pure (no DOM, no network):
 * tests/unit-fix-vd4-2572.spec.ts.
 */
import type { ExportEstimate } from '../api/exports';
import { tr } from '../i18n/msg/investigate';

/** "Coverage complete" / "coverage partial", and for a partial one with a known reason, why (null when there is nothing to add). */
export function exportCoverageText(est: Pick<ExportEstimate, 'coverage' | 'coverage_reason'>): { label: string; reason: string | null } {
  const label = tr('כיסוי {coverage}', { coverage: est.coverage === 'complete' ? tr('מלא') : tr('חלקי') });
  if (est.coverage === 'complete') return { label, reason: null };
  if (est.coverage_reason === 'repeated_hour') {
    return { label, reason: tr('חלק מהקבצים בשעה שחוזרת במעבר לשעון חורף: המקליט מציין אותם בשעון קיר בלבד, ולכן זמניהם בייצוא משוערים ועשויים לסטות בשעה.') };
  }
  if (est.coverage_reason === 'repeated_window') {
    return { label, reason: tr('הטווח מתחיל או מסתיים בשעה שחוזרת במעבר לשעון חורף: המקליט אינו מבחין בין שני המופעים שלה, ולכן אי אפשר לקבוע אם יש בה הקלטה.') };
  }
  return { label, reason: null };
}
