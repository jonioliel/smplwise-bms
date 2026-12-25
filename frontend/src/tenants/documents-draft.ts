/**
 * DOCUMENTS-OFFICE-2820: a correction of a document that somebody else may be correcting too (tests/unit-documents-draft-2820.spec.ts). The
 * form remembers what the document was when it opened; only what this person changed from that goes out, and a document that changed
 * meanwhile comes in under it. What both changed keeps the document's value until this person chooses.
 */
import type { DocumentKind } from '../api/tenants-documents';

export interface Facts { title: string; kind: DocumentKind; ask: boolean; rule: string; floors: string[]; units: string[] }
export type Field = 'title' | 'kind' | 'ask' | 'audience';
const FIELDS: readonly Field[] = ['title', 'kind', 'ask', 'audience'];

const same = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((x) => b.includes(x));
const equal = (f: Field, a: Facts, b: Facts): boolean => (f === 'title' ? a.title.trim() === b.title.trim()
  : f === 'audience' ? a.rule === b.rule && same(a.floors, b.floors) && same(a.units, b.units) : a[f] === b[f]);

export const changedFields = (from: Facts, to: Facts): Field[] => FIELDS.filter((f) => !equal(f, from, to));

/** `to` with one field of `from`; the audience is one field. */
export function take<T extends Facts>(f: Field, from: Facts, to: T): T {
  return f === 'title' ? { ...to, title: from.title } : f === 'kind' ? { ...to, kind: from.kind } : f === 'ask' ? { ...to, ask: from.ask }
    : { ...to, rule: from.rule, floors: [...from.floors], units: [...from.units] };
}

export interface Rebased<T> { draft: T; theirs: Field[]; both: Field[] }

/** This person's changes (`base` to `mine`) over the document as it is `now`. */
export function rebase<T extends Facts>(base: Facts, mine: T, now: Facts): Rebased<T> {
  const [ours, theirs] = [changedFields(base, mine), changedFields(base, now)];
  const both = ours.filter((f) => theirs.includes(f) && !equal(f, mine, now));
  const draft = FIELDS.reduce((d, f) => (ours.includes(f) && !theirs.includes(f) ? d : take(f, now, d)), mine);
  return { draft, theirs: theirs.filter((f) => !ours.includes(f)), both };
}
