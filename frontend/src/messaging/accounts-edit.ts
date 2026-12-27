import type { Pacing } from '../api/messaging-accounts';
import { SharedEdit, type EditFields } from '../components/shared-edit';
import type { Draft, DraftAccount } from './accounts-model';

/** LOST-EDITS-REST-2830: the draft of the messaging accounts as one flat form (components/shared-edit.ts): each use, and each setting of each
 * account, is a field of its own. A key is `use|<use>` or `acc|<account>|<setting>`; an account without its `kind` is not in the draft. */
export type FlatDraft = Record<string, string | number | boolean | null | undefined>;
export type DraftEdit = SharedEdit<FlatDraft, string>;

export function flatDraft(d: Draft): FlatDraft {
  const out: FlatDraft = {};
  for (const { key, pacing, ...rest } of d.accounts) {
    for (const [k, v] of Object.entries(rest)) out[`acc|${key}|${k}`] = v;
    for (const [k, v] of Object.entries(pacing)) out[`acc|${key}|pacing.${k}`] = v;
  }
  for (const [k, v] of Object.entries(d.uses)) out[`use|${k}`] = v;
  return out;
}

/** Back to a draft; the accounts in the order of `like`, then the rest. */
export function draftOf(v: FlatDraft, like: Draft): Draft {
  const [accounts, uses] = [new Map<string, DraftAccount>(), {} as Draft['uses']];
  for (const [id, x] of Object.entries(v)) {
    const [part, key, k] = id.split('|');
    if (part === 'use') uses[key] = (x as string | null | undefined) ?? null;
    else if (v[`acc|${key}|kind`] !== undefined && x !== undefined) {
      const a = accounts.get(key) ?? ({ key, pacing: {} as Pacing } as DraftAccount);
      accounts.set(key, k.startsWith('pacing.') ? { ...a, pacing: { ...a.pacing, [k.slice(7)]: x } } : { ...a, [k]: x });
    }
  }
  const at = (a: DraftAccount) => { const i = like.accounts.findIndex((b) => b.key === a.key); return i < 0 ? like.accounts.length : i; };
  return { accounts: [...accounts.values()].sort((a, b) => at(a) - at(b)), uses };
}

/** What the person sees now. An account that is not in the draft is a removed one: its fields are emptied, not passed over. */
export const typed = (edit: DraftEdit, d: Draft): void => edit.set({ ...Object.fromEntries(Object.keys(edit.draft).filter((k) => k.startsWith('acc|')).map((k) => [k, undefined])), ...flatDraft(d) });

const fieldsOf = (...all: FlatDraft[]): EditFields<FlatDraft, string> => Object.fromEntries([...new Set(all.flatMap((v) => Object.keys(v)))].map((k) => [k, { of: [k] }]));

export const beginEdit = (saved: Draft): DraftEdit => new SharedEdit(fieldsOf(flatDraft(saved)), flatDraft(saved));

/** The same edit with the fields of accounts that joined since it began. */
export function widen(edit: DraftEdit, ...more: Draft[]): DraftEdit {
  const out: DraftEdit = new SharedEdit(fieldsOf(edit.base, edit.draft, ...more.map(flatDraft)), edit.base);
  return Object.assign(out, { draft: edit.draft, mine: edit.mine, theirs: edit.theirs, both: edit.both });
}
