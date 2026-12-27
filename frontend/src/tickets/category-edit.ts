/** LOST-EDITS-REST-C-2830: the settings of one category as a form that another manager may be saving too, free of Lit. */
import type { AdminCategory, CategoryPatch } from '../api/tickets';
import { SharedEdit, type EditFields } from '../components/shared-edit';

/** `domains` as it is typed: "climate, fan". */
export interface CategoryForm { parent: string; prio: string; domains: string }
export type CategoryField = keyof CategoryForm;
export type CategoryEdit = SharedEdit<CategoryForm, CategoryField>;

export const domainList = (text: string): string[] => text.split(',').map((x) => x.trim()).filter(Boolean);
const kept = (text: string): string => [...new Set(domainList(text))].sort().join();
const FIELDS: EditFields<CategoryForm, CategoryField> = { parent: { of: ['parent'] }, prio: { of: ['prio'] }, domains: { of: ['domains'], same: (a, b) => kept(a.domains) === kept(b.domains) } };

export const categoryForm = (c: AdminCategory): CategoryForm => ({ parent: c.parent_id ?? '', prio: c.default_priority_id ?? '', domains: (c.domains ?? []).join(', ') });
export const openCategoryEdit = (c: AdminCategory): CategoryEdit => new SharedEdit(FIELDS, categoryForm(c));

const SEND: Record<CategoryField, (f: CategoryForm) => CategoryPatch> = {
  parent: (f) => ({ parent_id: f.parent || null }), prio: (f) => ({ default_priority_id: f.prio || null }), domains: (f) => ({ domains: domainList(f.domains) }),
};
/** Only what was changed, and what each of it was when the form was opened. */
export function categoryBody(e: CategoryEdit): CategoryPatch & { was: CategoryPatch } {
  const of = (form: CategoryForm): CategoryPatch => Object.assign({}, ...e.changed.map((f) => SEND[f](form))) as CategoryPatch;
  return { ...of(e.draft), was: of(e.base) };
}
