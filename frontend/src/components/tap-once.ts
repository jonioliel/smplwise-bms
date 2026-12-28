import { FRONT_SETTLE_MS } from './incoming-call-logic';

/**
 * OPERATE-ONCE-2850: an action that runs on one tap, with no question before it. The second tap of a double tap is not a new press, also when the first was answered in
 * between; another action, or the same one after the settle time of the call screen, always is. The button does not change.
 */
export class TapOnce {
  private readonly at = new Map<string, number>();

  /** True when `key` was pressed a moment ago; otherwise this is a press, and it counts from now. */
  again(key: string): boolean {
    const now = performance.now();
    if (now - (this.at.get(key) ?? -Infinity) < FRONT_SETTLE_MS) return true;
    this.at.set(key, now);
    return false;
  }

  /** The press asked a question and the answer was no: the next one is a new press at once. */
  forget(key: string): void {
    this.at.delete(key);
  }
}
