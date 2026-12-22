import { html, nothing, type ReactiveController, type ReactiveControllerHost, type TemplateResult } from 'lit';
import './sw-state-panel';
import { tr } from '../i18n/msg/components';

/**
 * SCREEN-FIXES-2780: the result of an action is announced only with the state that proves it.
 *
 * Many screens save, read their data again and say "done". Their `load()` keeps a failed read to itself (it sets the screen's error), so
 * the caller went on and said "done" beside the state of before - "Arx users were turned on" next to "Arx users are off". With this
 * controller the screen says what it knows: the action was sent, the state is not confirmed, and a key that reads again (it never sends
 * the action again).
 *
 *     private readonly back = new ReadBack(this, () => this.load());      // load(): '' when it read, else why it did not
 *     ...
 *     await patch(...);
 *     await this.back.confirm(() => (this.message = tr('...')), () => this.data?.enabled === on);
 *     ...
 *     ${this.message ? ... : nothing}${this.back.note()}
 *
 *  - `confirm(say, holds)`: reads, and announces when the read succeeded; `holds` (a switch): only if the state read is the one asked for;
 *  - `landed()`: the screen's `load()` calls it whenever it read well, so any later read settles what still waits;
 *  - a new `confirm` replaces the one that waits; a refused action leaves it (what is on the screen is still not confirmed).
 */
export class ReadBack implements ReactiveController {
  private waits: { say: () => void; holds: () => boolean } | null = null;
  /** why the state is not confirmed: the read failed (its words), or it answered the state of before */
  private why = '';
  private open = false;
  private reading: Promise<void> | null = null;

  constructor(private readonly host: ReactiveControllerHost, private readonly read: () => Promise<string>) {
    host.addController(this);
  }

  hostDisconnected(): void {
    this.waits = null; // a screen that comes back reads anew
    this.open = false;
  }

  /** The action was answered: read, and announce the result with the state that proves it. */
  async confirm(say: () => void, holds: () => boolean = () => true): Promise<void> {
    await this.reading; // a read asked for before the action proves nothing about it
    this.waits = { say, holds };
    this.open = false;
    await this.again();
  }

  /** The screen read its data (by any path): what waits for it is announced, or the state read says otherwise. */
  landed(): void {
    const w = this.waits;
    if (!w) return;
    if (w.holds()) {
      this.waits = null;
      this.open = false;
      w.say();
    } else {
      this.why = tr('השרת עדיין מציג את המצב הקודם.');
      this.open = true;
    }
    this.host.requestUpdate();
  }

  /** Read once: a second press while the key reads asks nothing more. */
  private again(): Promise<void> {
    this.reading ??= this.readOnce().finally(() => {
      this.reading = null;
      this.host.requestUpdate();
    });
    this.host.requestUpdate();
    return this.reading;
  }

  private async readOnce(): Promise<void> {
    const failed = await this.read();
    if (!failed || !this.waits) return;
    const cause = failed.replace(/[.\s]+$/, '');
    this.why = `${cause}. ${tr('הנתונים לא נטענו מחדש, ולכן ייתכן שמוצג כאן המצב שלפני הפעולה.')}`;
    this.open = true;
  }

  /** The row, for the screen's messages: nothing while everything said is confirmed. */
  note(): TemplateResult | typeof nothing {
    if (!this.open) return nothing;
    return html`<sw-state-panel state="stale" compact data-unverified heading=${tr('הפעולה נשלחה, אבל המצב לא אומת')} hint=${this.why}
      actionLabel=${this.reading ? tr('בודק…') : tr('נסה שוב')} @action=${() => void this.again()}></sw-state-panel>`;
  }
}
