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

/** The change-procedure sheet: options per page (review M7, like the assign sheet). */
export const PROC_PAGE = 8;
/** The `tel:` address of a phone as written (review L4): only the dialable characters, `#` encoded (a raw `#` starts a URL fragment and
 *  dialers drop it); null when nothing in it is a digit (no chip for "( ) -"). */
export function telHref(phone: string): string | null {
  const dial = phone.replace(/[^0-9+*#]/g, '');
  return /[0-9]/.test(dial) ? `tel:${dial.replace(/#/g, '%23')}` : null;
}

/** The options of the change sheet for a search and a page (review M7): the built-ins first, then the others, each as listed; 8 per page. */
export function procedurePage(all: readonly ProcedureTemplate[], query: string, page: number): { items: ProcedureTemplate[]; total: number; page: number; pages: number } {
  const q = query.trim().toLocaleLowerCase();
  const hits = [...all.filter((t) => t.builtin), ...all.filter((t) => !t.builtin)].filter((t) => !q || t.name.toLocaleLowerCase().includes(q));
  const pages = Math.max(1, Math.ceil(hits.length / PROC_PAGE));
  const at = Math.min(Math.max(0, page), pages - 1);
  return { items: hits.slice(at * PROC_PAGE, at * PROC_PAGE + PROC_PAGE), total: hits.length, page: at, pages };
}
