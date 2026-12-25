/** LOST-EDITS-2820: <sw-edit-conflict> of one open form (shared-edit.ts), with the words of its host. */
import { html, type TemplateResult } from 'lit';
import './sw-edit-conflict';
import type { ConflictChoice } from './sw-edit-conflict';
import type { SharedEdit } from './shared-edit';

export function conflictBox<T, F extends string>(e: SharedEdit<T, F>, o: { label: (f: F) => string; value: (f: F, of: T) => string; disabled?: boolean; refused?: boolean; chosen: () => void }): TemplateResult {
  const now = (f: F) => ({ label: o.label(f), now: o.value(f, e.base) });
  return html`<sw-edit-conflict ?disabled=${!!o.disabled} ?refused=${!!o.refused && e.changed.length > 0} .theirs=${e.theirs.map(now)} .both=${e.both.map((f) => ({ key: f, ...now(f), mine: o.value(f, e.mine) }))}
    @choose=${(c: CustomEvent<ConflictChoice>) => { e.choose(c.detail.key as F, c.detail.whose); o.chosen(); }}></sw-edit-conflict>`;
}
