// FIX-MH4-2572 (fourth deep review of 2.57, MH4-02): the plan editor's "restore structure". The server publishes the archived structure
// AND makes it the draft - unpublished work in the draft is kept in no history row. So the editor saves what is waiting in the autosave
// first, asks whether the draft holds unpublished changes, says so in the confirmation (the danger style: "they are deleted and not
// kept in the history"), and only then asks the server to discard them. The server refuses on its own (409 `draft_pending`) when the
// draft changed meanwhile (another window): the person is asked again with the warning, never silently.
import { ApiError } from '../api/client';
import { tr } from '../i18n/msg/plan-editor';

interface RollbackDeps {
  /** Saves the edit still waiting in the autosave; false = it could not be saved (nothing is restored). */
  flush(): Promise<boolean>;
  /** Whether the draft differs from the published structure (`geometry/diff` `same` false). Throws when it cannot be read. */
  draftDiffers(): Promise<boolean>;
  // RELEASE-2570-TRAIN: a property, not a method signature - the design ratchet reads a method signature named like the native
  // dialog, after a line ending in a semicolon, as a bare native call
  confirm: (o: { body: string; danger: boolean }) => Promise<boolean>;
  rollback(discardDraft: boolean): Promise<unknown>;
}

type RollbackResult = 'restored' | 'cancelled' | 'not_saved';

function rollbackBody(when: string, draftLost: boolean): string {
  return draftLost
    ? tr('לשחזר את המבנה שפורסם ב-{fmtWhen}? המבנה המפורסם כעת נשמר בהיסטוריה. בטיוטה יש שינויים שלא פורסמו - הם יימחקו ולא יישמרו בהיסטוריה.', { fmtWhen: when })
    : tr('לשחזר את המבנה שפורסם ב-{fmtWhen}? המבנה הנוכחי נשמר בהיסטוריה.', { fmtWhen: when });
}

export async function runRollback(when: string, d: RollbackDeps): Promise<RollbackResult> {
  if (!(await d.flush())) return 'not_saved';
  // a draft that cannot be checked is treated as one that holds changes: the warning is shown rather than a loss hidden
  const differs = await d.draftDiffers().catch(() => true);
  if (!(await d.confirm({ body: rollbackBody(when, differs), danger: differs }))) return 'cancelled';
  try {
    await d.rollback(differs);
  } catch (err) {
    if (!(err instanceof ApiError && err.code === 'draft_pending')) throw err;
    if (!(await d.confirm({ body: rollbackBody(when, true), danger: true }))) return 'cancelled';
    await d.rollback(true);
  }
  return 'restored';
}
