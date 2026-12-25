/**
 * LOST-EDITS-REST-B-2830: a form of one or more lists of rows (places, message templates, news sources) that somebody else may be saving too. Every row is a
 * field of `SharedEdit`, found by its id: two people who changed, added or removed different rows both keep what they did, and only a row that both changed
 * waits for a choice. The server judges the same way (services/shared_rows.py). A field is named "<list>:<id>", the order of a list "<list>/order".
 */
import { SharedEdit, changedFields, type EditField, type EditFields } from './shared-edit';

export type RowLists<N extends string, R> = Record<N, readonly R[]>;
export type RowForm = Record<string, unknown>;

export interface RowRules<N extends string, R> {
  /** The id of a row, also of one that was never saved. */
  key: (row: R) => string;
  /** The row as it is sent; two rows that are sent the same are the same. */
  send: (row: R, list: N) => object;
  /** Lists whose order is a choice of its own. */
  ordered?: readonly N[];
  /** The other fields of the same form, when it has any. */
  plain?: EditFields<RowForm, string>;
}

const written = (v: unknown): string => JSON.stringify(v, (_k, x: unknown) => (x !== null && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x)) ?? '';

/** What is saved now, whenever it is read. Under a draft it comes in and is said; a form without one begins from it. The answer to its own save, read once
 * more, changes nothing that was said. */
export function readAgain<T, F extends string>(form: SharedEdit<T, F>, now: T): void {
  if (form.changed.length || form.both.length) return form.moved(now);
  if (changedFields(form.fields, form.base, now).length) form.theirs = [];
  form.base = form.draft = form.mine = now;
}

export class SharedRows<N extends string, R extends object> extends SharedEdit<RowForm, string> {
  private readonly known: Record<string, EditField<RowForm>>;
  private readonly seen = new Map<string, R>();

  constructor(private readonly rules: RowRules<N, R>, start: RowLists<N, R>, plain: RowForm = {}) {
    const fields: Record<string, EditField<RowForm>> = { ...rules.plain };
    super(fields, {});
    this.known = fields;
    this.base = this.draft = this.mine = this.form(start, plain);
  }

  /** The lists as one form. A row that is seen for the first time becomes a field. */
  private form(lists: RowLists<N, R>, plain: RowForm = {}): RowForm {
    const out: RowForm = { ...plain };
    for (const [list, rows] of Object.entries(lists) as [N, readonly R[]][]) {
      const order = `${list}/order`;
      out[order] = rows.map(this.rules.key);
      if (this.rules.ordered?.includes(list)) this.known[order] ??= { of: [order], same: (a, b) => written(this.common(list, a, b)) === written(this.common(list, b, a)) };
      for (const row of rows) {
        const f = `${list}:${this.rules.key(row)}`;
        out[f] = row;
        this.seen.set(f, row);
        this.known[f] ??= { of: [f], same: (a, b) => this.sent(list, a[f]) === this.sent(list, b[f]) };
      }
    }
    return out;
  }
  private sent(list: N, row: unknown): string {
    return row === undefined ? '' : written(this.rules.send(row as R, list));
  }
  /** The order in `a` of the rows that `a` and `b` both have: a row that was added or taken off is no change of the order. */
  private common(list: N, a: RowForm, b: RowForm): string[] {
    return ((a[`${list}/order`] ?? []) as string[]).filter((id) => a[`${list}:${id}`] !== undefined && b[`${list}:${id}`] !== undefined);
  }

  /** The rows of a list as they are on the screen, or as they are `of` another state of the form. */
  rows(list: N, of: RowForm = this.draft): R[] {
    const first = (of[`${list}/order`] ?? []) as string[];
    const all = Object.keys(of).filter((k) => k.startsWith(`${list}:`)).map((k) => k.slice(list.length + 1));
    return [...new Set([...first, ...all])].map((id) => of[`${list}:${id}`] as R | undefined).filter((r) => r !== undefined);
  }
  isPlain(field: string): boolean {
    return this.rules.plain?.[field] !== undefined;
  }
  row(field: string, of: RowForm = this.draft): R | undefined {
    return of[field] as R | undefined;
  }

  /** The row a message is about, also when it was taken off: as it was last seen. */
  named(field: string): R | undefined {
    return this.row(field) ?? this.seen.get(field);
  }

  /** The person's own edit of a list: all its rows, as they are now on the screen. */
  setRows(list: N, rows: readonly R[]): void {
    const gone = Object.fromEntries(this.rows(list).map((r) => [`${list}:${this.rules.key(r)}`, undefined]));
    this.set({ ...gone, ...this.form({ [list]: rows } as unknown as RowLists<N, R>) });
  }
  rowsRead(now: RowLists<N, R>, plain: RowForm = {}): void {
    readAgain(this, this.form(now, plain));
  }
  rowsSaved(sent: RowForm, now: RowLists<N, R>, plain: RowForm = {}): void {
    this.saved(sent, this.form(now, plain));
  }

  /** What is sent: the fields that were changed, and the lists in which something was, whole; and what each was when the form was opened. */
  body(): { changes: RowForm; was: RowForm } {
    const [plain, rows] = [this.changed.filter((f) => this.isPlain(f)), this.changed.filter((f) => !this.isPlain(f))];
    const lists = [...new Set(rows.map((f) => f.split(/[:/]/, 1)[0] as N))];
    const of = (form: RowForm): RowForm => ({ ...Object.fromEntries(plain.map((f) => [f, form[f]])), ...Object.fromEntries(lists.map((l) => [l, this.rows(l, form).map((r) => this.rules.send(r, l))])) });
    return { changes: of(this.draft), was: of(this.base) };
  }
}
