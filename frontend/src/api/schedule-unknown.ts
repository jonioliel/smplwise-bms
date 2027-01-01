import { ApiError, ApiUnreachable, isNoConnection } from './client';
import { commandId } from './request-id';
import { tr } from '../i18n/msg/api-automation';

// SCHEDULE-CREATE-UNKNOWN-2830: a new schedule was sent and no answer says whether it was made - 202 `{status: 'unknown'}` or 504 with
// `outcome: 'unknown'`. A screen then stays as it is and says so: it is neither "saved" nor "failed". The next press is a new request
// (a new client_request_id); the server looks for the lost one first, so it does not make a second schedule.
export interface ScheduleUnknown { status: 'unknown'; op_id: string; message: string }

export function isScheduleUnknown(x: unknown): x is ScheduleUnknown {
  if (x instanceof ApiError) return x.body?.details?.outcome === 'unknown';
  return !!x && typeof x === 'object' && (x as { status?: unknown }).status === 'unknown';
}

export const scheduleUnknownText = (): string => tr('לא ידוע אם התזמון נקבע. כדאי לבדוק ברשימה.');

/** SCREEN-FIXES-2880: how long the editor waits for a check, and for a save. The server waits up to 15 seconds for each step of a save, and a split has several. */
export const CHECK_MS = 30_000;
export const SAVE_MS = 60_000;

/** SCREEN-FIXES-2880: a save that was given up on may have been done. Until the server says what became of it, it goes again as it was: under its `client_request_id` the
 * server answers with what it did the first time and never does it twice; when the server itself does not know (`unknown`), under a new one, and it looks for the first.
 * `waiting`: that answer is still owed, so nobody knows whether it was saved. */
export class SameSave<B> {
  private kept: { id: string; body: B; text: string; changed: boolean } | null = null;
  waiting = false;

  forget(): void {
    this.kept = null;
    this.waiting = false;
  }

  /** `call` gets the id, what to save under it, and whether `body` is not that any more. `settle`: a save that got no answer is ended first also when it changed since (a new
   * schedule: another save would make a second one); otherwise a changed body is a new save, and the revision it was made on keeps it from passing over the first. */
  async send<T>(body: B, call: (id: string, first: B, changed: boolean) => Promise<T>, settle = false): Promise<T> {
    const text = JSON.stringify(body);
    const again = this.kept && (settle || this.kept.text === text) ? this.kept : null;
    const now = again ?? { id: commandId(), body, text, changed: false };
    now.changed ||= now.text !== text;
    try {
      const answer = await call(now.id, now.body, now.changed);
      if (isScheduleUnknown(answer)) this.look(now, settle);
      else this.forget();
      return answer;
    } catch (e) {
      const { code, status } = e instanceof ApiError ? e : { code: '', status: 0 };
      const owed = (e instanceof ApiUnreachable && e.reason === 'timeout') || code === 'op_pending';
      if (again && code === 'op_failed') { // the first one was not done, and its id is used up
        this.forget();
        return this.send(body, call, settle);
      }
      if (isScheduleUnknown(e)) this.look(now, settle);
      else {
        this.kept = isNoConnection(e) || owed || code.startsWith('http_5') || (again && settle && status !== 422) ? now : null;
        this.waiting = !!this.kept && (owed || this.waiting);
      }
      throw e;
    }
  }

  private look(now: { body: B; text: string; changed: boolean }, settle: boolean): void {
    this.kept = settle ? { ...now, id: commandId() } : null;
    this.waiting = false;
  }
}

export const newUnansweredText = (): string => tr('השרת לא ענה בזמן, ולכן לא ידוע אם התזמון נשמר. אפשר לשמור שוב: לא ייווצר תזמון כפול.');
export const changeUnansweredText = (): string => tr('השרת לא ענה בזמן, ולכן לא ידוע אם השינויים נשמרו. אפשר לשמור שוב.');
