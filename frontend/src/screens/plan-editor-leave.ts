// FIX-MH5-2573 (fifth deep review MH5-07): leaving the plan editor never loses an edit silently.
// - Closing or reloading the tab while something is unsaved (an edit younger than the autosave delay, a save in flight, a save that
//   failed or is held back by a conflict, a wall being drawn, pin moves not saved yet) asks the browser's own "leave the page?" prompt.
// - Leaving to another screen saves first (the autosave flush); when that save fails or a conflict holds it, the failure is kept and the
//   editor shows it the next time it opens (the screen it happened on is gone), and a screen reader hears it at once.
import { announce } from '../components/announcer';
import { tr } from '../i18n/msg/plan-editor';

export interface LeaveStudio {
  readonly hasUnsaved: boolean;
  readonly error: string;
  flush(): Promise<boolean>;
}

/** Whether leaving now would lose something: the studio's draft, a wall being drawn, pin moves not saved. */
export function unsavedOnLeave(studio: Pick<LeaveStudio, 'hasUnsaved'>, wallDraft: readonly unknown[] | null, pinsDirty: number): boolean {
  return studio.hasUnsaved || (wallDraft?.length ?? 0) > 0 || pinsDirty > 0;
}

/** The `beforeunload` handler of an editor: the browser asks before the tab closes while `unsaved()` is true. */
export function leavePrompt(unsaved: () => boolean): (e: BeforeUnloadEvent) => void {
  return (e) => {
    if (!unsaved()) return;
    e.preventDefault();
    e.returnValue = '';
  };
}

let failure: { floorId: string | null; text: string } | null = null;

/** The in-app leave: save and wait; a failure is remembered for the next opening. Never throws. */
export async function flushOnLeave(studio: LeaveStudio, floorId: string | null): Promise<boolean> {
  let ok = false;
  try {
    ok = await studio.flush();
  } catch {
    ok = false;
  }
  if (!ok) {
    const text = tr('השינוי האחרון במבנה לא נשמר כשיצאת מהעורך: {error}', { error: studio.error || tr('השמירה לא הצליחה') });
    failure = { floorId, text };
    announce(text, 'assertive');
  }
  return ok;
}

/** The failure of the last leave (once), for the editor that opens next. */
export function takeLeaveFailure(): { floorId: string | null; text: string } | null {
  const f = failure;
  failure = null;
  return f;
}
