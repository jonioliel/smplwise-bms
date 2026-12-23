/**
 * UNIT-TYPES-2780 (docs/changes/UNIT-TYPES-2780.md): the pure rules of the unit types on the screens (no element, so
 * tests/unit-unit-types-2780.spec.ts runs them in Node): the words of a kind, the form of a type and what it sends, the answers to the
 * unknown words of an import. The server checks and decides everything again.
 */
import type { TenantUnitType } from '../api/generated/wire-tenants-unit-types';
import type { TenantsImportPreview } from '../api/generated/wire-tenants-structure';
import type { OtherNames, UnitBase, UnitTypeInput } from '../api/tenants-unit-types';
import { inLang } from '../i18n/unit-name';

export const BASES: readonly UnitBase[] = ['apartment', 'shop', 'office', 'storage', 'parking'];
/** The languages a type may also be named in (Hebrew is the type's own name). */
export const OTHER_LANGS = ['en', 'ar', 'ru'] as const;
export type OtherLang = (typeof OTHER_LANGS)[number];

/** How many of a kind's words are told before "+N". */
const WORDS_SHOWN = 2;

/**
 * What the units of a kind are called here. A kind (apartment, shop, office, storage, parking) is what a unit behaves like; people read
 * its type. The words are those of the types in use (`used`) that behave like the kind - "דירות, חדרים" - or of the kind's own built-in
 * type when none is. `full`: every name; `text`: the first two and how many more.
 */
export function wordsOfKind(kind: string, form: 'one' | 'many', types: readonly TenantUnitType[], used: ReadonlySet<string | null | undefined>): { text: string; full: string } {
  const here = types.filter((t) => t.base === kind && used.has(t.key));
  const names = (here.length ? here : types.filter((t) => t.key === kind)).map((t) => inLang(t[form]));
  const full = names.join(', ');
  return { text: names.length > WORDS_SHOWN ? `${names.slice(0, WORDS_SHOWN).join(', ')} +${names.length - WORDS_SHOWN}` : full, full };
}

/** A type's word by its key ('' while the types are not here yet, or for a unit without a type). */
export function typeWord(types: readonly TenantUnitType[], key: string | null | undefined, form: 'one' | 'many' = 'one'): string {
  const t = key ? types.find((x) => x.key === key) : undefined;
  return t ? inLang(t[form]) : '';
}

/** The form of one type. `builtin`: only its words and icon can change; an empty name gives it the product's words back. */
export interface TypeForm {
  key: string;
  revision: number;
  builtin: boolean;
  name: string;
  plural: string;
  base: UnitBase;
  icon: string;
  names: Record<OtherLang, { one: string; many: string }>;
}

const noNames = (): TypeForm['names'] => ({ en: { one: '', many: '' }, ar: { one: '', many: '' }, ru: { one: '', many: '' } });

/** An empty form for a new type (`word`: a word of an import's file). */
export const newTypeForm = (word = ''): TypeForm => ({ key: '', revision: 0, builtin: false, name: word, plural: '', base: 'apartment', icon: 'home', names: noNames() });

/** The form of a type as it is stored: what the administrator wrote, never the product's words. */
export function typeForm(t: TenantUnitType): TypeForm {
  const names = noNames();
  for (const l of OTHER_LANGS) if (t.own[l]) names[l] = { one: t.own[l].one, many: t.own[l].many };
  return { key: t.key, revision: t.revision, builtin: t.builtin, name: t.own.he?.one ?? '', plural: t.own.he?.many ?? '', base: t.base, icon: t.icon, names };
}

/** Whether the form can be sent: an added type has a name; a language with a plural has its singular too. */
export const typeFormValid = (f: TypeForm): boolean =>
  (f.builtin || !!f.name.trim()) && !(f.plural.trim() && !f.name.trim()) && OTHER_LANGS.every((l) => !f.names[l].many.trim() || !!f.names[l].one.trim());

/** What the form sends: every word (an emptied one is cleared), and for an added type what it behaves like. */
export function typeInput(f: TypeForm): Partial<UnitTypeInput> & Pick<UnitTypeInput, 'name' | 'plural' | 'icon' | 'names'> {
  const names: OtherNames = {};
  for (const l of OTHER_LANGS) names[l] = { one: f.names[l].one.trim(), many: f.names[l].many.trim() };
  return { name: f.name.trim(), plural: f.plural.trim(), icon: f.icon, names, ...(f.builtin ? {} : { base: f.base }) };
}

/** The words of an import's type column that still wait for an answer: no type chosen for them, and not left out. */
export const unanswered = (p: Pick<TenantsImportPreview, 'unknown_kinds'> | null, left: ReadonlySet<string>): string[] =>
  (p?.unknown_kinds ?? []).filter((u) => u.type === null && !left.has(u.word)).map((u) => u.word);
