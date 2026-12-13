/**
 * ALARM-PROCEDURE-2660: the procedure editor's rules without a custom element (the node unit spec imports them): whether a draft can be
 * saved (the server checks the same rules and the lengths again) and a template as an editable copy.
 */
import type { ProcedureDraft, ProcedureTemplate } from '../api/incidents';
import { it } from '../i18n/incidents';

/** The draft is valid when the name and every step's text are filled, and every call step names a contact or a number. */
export function draftProblem(d: ProcedureDraft, maxSteps: number): string {
  if (!d.name.trim() || !d.steps.length || d.steps.length > maxSteps) return it('peInvalid');
  for (const s of d.steps) {
    if (!s.text.trim()) return it('peInvalid');
    if (s.kind === 'call' && !(s.contact?.name.trim() || s.contact?.phone.trim())) return it('peInvalid');
    if (s.kind === 'call' && s.contact?.phone && !/^[0-9+*#() -]*$/.test(s.contact.phone)) return it('peInvalid');
  }
  return '';
}

/** A template as an editable draft (a copy: the list is never changed in place). */
export function toDraft(p: ProcedureTemplate): ProcedureDraft {
  return { name: p.name, note: p.note, active: p.active, steps: p.steps.map((s) => ({ ...s, contact: s.contact ? { ...s.contact } : null })) };
}
