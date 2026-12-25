/**
 * LOST-EDITS-2820: a form that somebody else may be saving too (tests/unit-shared-edit-2820.spec.ts; begun as tenants/documents-draft.ts of
 * DOCUMENTS-OFFICE-2820). The form remembers what was saved when its edit began (`base`). Only what this person changed from that goes out, and when
 * the server says that somebody saved meanwhile, what is saved now comes in under the form (`moved`). What both changed keeps the SAVED value until
 * this person chooses (sw-edit-conflict.ts), so a second press never overwrites unseen.
 */
export interface EditField<T> {
  /** The keys of the form that are one thing to a person: the audience is a rule, floors and units together. */
  of: readonly (keyof T)[];
  /** One list of independent ids (members, recipients): both people's additions and removals hold, and there is nothing to choose. */
  list?: boolean;
  same?: (a: T, b: T) => boolean;
}
export type EditFields<T, F extends string> = Readonly<Record<F, EditField<T>>>;
export interface Rebased<T, F extends string> { draft: T; theirs: F[]; both: F[] }

const keysOf = <T, F extends string>(fields: EditFields<T, F>): F[] => Object.keys(fields) as F[];

/** Text without the spaces around it, a list of ids in any order, anything else as it is written. */
export function sameValue(a: unknown, b: unknown): boolean {
  if (typeof a === 'string' && typeof b === 'string') return a.trim() === b.trim();
  if (Array.isArray(a) && Array.isArray(b) && [...a, ...b].every((x) => typeof x !== 'object')) {
    const [x, y] = [new Set(a), new Set(b)];
    return x.size === y.size && [...x].every((v) => y.has(v));
  }
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}

export const listChange = (from: readonly string[], to: readonly string[]): { add: string[]; remove: string[] } => ({ add: to.filter((x) => !from.includes(x)), remove: from.filter((x) => !to.includes(x)) });

function equal<T, F extends string>(fields: EditFields<T, F>, f: F, a: T, b: T): boolean {
  const { of, same } = fields[f];
  return same ? same(a, b) : of.every((k) => sameValue(a[k], b[k]));
}

export const changedFields = <T, F extends string>(fields: EditFields<T, F>, from: T, to: T): F[] => keysOf(fields).filter((f) => !equal(fields, f, from, to));

/** `to` with one field of `from`. */
export const take = <T, F extends string>(fields: EditFields<T, F>, f: F, from: T, to: T): T => ({ ...to, ...Object.fromEntries(fields[f].of.map((k) => [k, structuredClone(from[k])])) });

function mergeLists<T>(field: EditField<T>, base: T, mine: T, now: T): Partial<T> {
  return Object.fromEntries(field.of.map((k) => {
    const [b, m, n] = [base[k], mine[k], now[k]] as unknown as string[][];
    const { add, remove } = listChange(b!, m!);
    return [k, [...new Set([...n!.filter((x) => !remove.includes(x)), ...add])]];
  })) as Partial<T>;
}

/** This person's changes (`base` to `mine`) over what is saved `now`. */
export function rebase<T, F extends string>(fields: EditFields<T, F>, base: T, mine: T, now: T): Rebased<T, F> {
  const [ours, moved] = [changedFields(fields, base, mine), changedFields(fields, base, now)];
  const isList = (f: F): boolean => fields[f].list === true;
  const both = ours.filter((f) => !isList(f) && moved.includes(f) && !equal(fields, f, mine, now));
  const draft = keysOf(fields).reduce((d, f) => (isList(f) ? { ...d, ...mergeLists(fields[f], base, mine, now) }
    : ours.includes(f) && !moved.includes(f) ? d : take(fields, f, now, d)), mine);
  return { draft, theirs: moved.filter((f) => isList(f) || !ours.includes(f)), both };
}

/** One open form. The host keeps it, asks for an update after every call, and saves only when `ready`. */
export class SharedEdit<T, F extends string> {
  /** what is saved, as far as this form knows */
  base: T;
  draft: T;
  /** this person's values of what both changed, while `both` waits for a choice */
  mine: T;
  /** changed by somebody else only: it is in the draft already, and is said */
  theirs: F[] = [];
  both: F[] = [];

  constructor(readonly fields: EditFields<T, F>, start: T) {
    this.base = this.draft = this.mine = start;
  }

  get changed(): F[] {
    return changedFields(this.fields, this.base, this.draft);
  }
  get ready(): boolean {
    return !this.both.length && this.changed.length > 0;
  }

  /** The person's own edit; a field that waited for a choice and was set by hand is chosen. */
  set(part: Partial<T>): void {
    const was = this.draft;
    this.draft = { ...was, ...part };
    if (this.both.length) this.both = this.both.filter((f) => equal(this.fields, f, was, this.draft));
  }

  /** What is saved now, read after the server refused (or whenever it is read again). */
  moved(now: T): void {
    const r = rebase(this.fields, this.base, this.draft, now);
    this.mine = r.both.reduce((m, f) => take(this.fields, f, this.draft, m), this.mine);
    this.both = [...new Set([...this.both, ...r.both])];
    this.theirs = [...new Set([...this.theirs, ...r.theirs])].filter((f) => !this.both.includes(f));
    this.draft = r.draft;
    this.base = now;
  }

  choose(f: F, whose: 'mine' | 'now'): void {
    if (!this.both.includes(f)) return;
    this.both = this.both.filter((x) => x !== f);
    if (whose === 'mine') this.draft = take(this.fields, f, this.mine, this.draft);
  }
}
