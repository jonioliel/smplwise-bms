/**
 * I18N-EN-SWITCH-2438 (owner round 32, Q-SYS-8): source-text catalogues for the texts that were written into the templates in
 * Hebrew. The Hebrew text itself is the key (`tr('מערכת')`), and each module's English sits in its own table under
 * `src/i18n/msg/<module>.ts` (Hebrew -> English; CR-I18N-LAZY-LANG-2443: the texts themselves are in the English pack,
 * `src/i18n/lang/en/i18n/msg/<module>.ts`, fetched only for an English page - i18n/lang-packs.ts). Hebrew screens are byte-for-byte unchanged: `tr` returns its argument, then
 * fills `{name}` placeholders. In English the table's text is used, and a text the table lacks stays Hebrew - the missing-keys
 * report (scripts/i18n_missing_keys.mjs) lists every `tr('...')` whose module table has no English.
 *
 * Rules (docs/i18n/GLOSSARY_EN.md): the first argument is a plain string literal (no `${}`), the same text in the same module
 * has one English, and run-time values go through `{name}` placeholders - `tr('עוד {n} פריטים', { n })`, never
 * `tr(\`עוד ${n} פריטים\`)`. The language is the document's (`<html lang>`, set before the first render by i18n/ui-lang.ts and
 * changed only by a reload), so a table may also be read while a module initialises (tab lists, option lists).
 */
import { docLang, fill, registerCatalogue, type Vars } from './core';

/** The Arabic and Russian tables of a module that has them (SCHEDULE-AREA-CLIMATE). Every one is an initial translation, not reviewed yet, and is registered as such. */
type MoreTables = Readonly<Record<'ar' | 'ru', Record<string, string>>>;

/** A module's translator: `tr(hebrew, vars?)`. */
export interface Translator {
  (he: string, vars?: Vars | null): string;
  /** The module's English table (Hebrew -> English). */
  readonly en: Readonly<Record<string, string>>;
}

/** The translator of one module. `name` is the table's module (`msg/shell` ...). */
export function msgCatalogue(name: string, en: Record<string, string>, more?: MoreTables): Translator {
  // registered with an empty Hebrew table: the Hebrew keys are the `tr('...')` calls in the sources, collected by the report
  registerCatalogue(name, { he: {}, en, ...more }, more ? ['ar', 'ru'] : []);
  const tables: Partial<Record<string, Record<string, string>>> = { en, ...more };
  const langs = Object.keys(tables);
  const tr = ((he: string, vars?: Vars | null) => fill(tables[docLang(langs)]?.[he] ?? he, vars)) as Translator;
  Object.defineProperty(tr, 'en', { value: en });
  return tr;
}

