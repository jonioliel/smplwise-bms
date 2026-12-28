import type { ReactiveController, ReactiveControllerHost } from 'lit';
import { FRONT_SETTLE_MS } from './incoming-call-logic';

/**
 * HOME-CONFIRM-DOUBLE-2830: a "yes" counts only once its question has stood on the screen for the settle time of the call screen (FRONT_SETTLE_MS), so the second tap
 * of a double tap never answers a question the first one opened or replaced. One rule for the home interface and for both call screens.
 *
 * The host says which question is on the screen (null: none; another value: another question, and the time starts again), refuses a "yes" while `ready` is false, and
 * says so on the button: `aria-disabled="true"` until then (`waiting` on a wk-action-button). The look does not change, and "no" never waits.
 */
export class QuestionSettle implements ReactiveController {
  ready = false;
  private shown: unknown = null;
  private timer = 0;

  constructor(private readonly host: ReactiveControllerHost, private readonly question: () => unknown) {
    host.addController(this);
  }

  hostUpdate(): void {
    const q = this.question() ?? null;
    if (q === this.shown) return;
    window.clearTimeout(this.timer);
    this.shown = q;
    this.ready = false;
    if (q !== null) this.timer = window.setTimeout(() => { this.ready = true; this.host.requestUpdate(); }, FRONT_SETTLE_MS);
  }

  hostDisconnected(): void {
    window.clearTimeout(this.timer);
    this.shown = null;
    this.ready = false;
  }
}
