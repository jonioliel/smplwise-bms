import type { ReactiveController, ReactiveControllerHost } from 'lit';

/** ROW-UNDER-FINGER-2880: how long a press that was already on its way is not for the item that just came to its place. */
export const SETTLE_MS = 700;

/**
 * ROW-UNDER-FINGER-2880: a list that is read again by itself may put another item under the finger. For a short time after that, a press on an item that took the place
 * of another one does nothing: nothing is sent, the item stays as it is, and the next press works. The list itself is never held back - a new alert is shown at once.
 * A press that is still held when the list changes counts from its release. The keyboard is not held: its focus follows the item (the rows are drawn by key).
 * `draw`: the host draws the time itself (a disabled key), so it is drawn again when the time ends, and a held press does not make it longer.
 */
export class PressSettle implements ReactiveController {
  private at: readonly string[] = [];
  private chosen = '';
  private readonly moved = new Set<string>();
  private timer = 0;
  private held = false;

  constructor(private readonly host: ReactiveControllerHost & HTMLElement, private readonly draw = false) {
    host.addController(this);
  }

  hostConnected() {
    if (this.draw) return;
    this.host.addEventListener('pointerdown', this.press, true);
    window.addEventListener('pointerup', this.release, true);
    window.addEventListener('pointercancel', this.release, true);
  }
  hostDisconnected() {
    this.host.removeEventListener('pointerdown', this.press, true);
    window.removeEventListener('pointerup', this.release, true);
    window.removeEventListener('pointercancel', this.release, true);
    window.clearTimeout(this.timer);
    this.moved.clear();
    this.held = false;
  }
  private press = () => { this.held = true; };
  private release = () => {
    this.held = false;
    if (this.moved.size) this.count();
  };
  private count() {
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      if (this.held) return; // counted again from the release
      this.moved.clear();
      if (this.draw) this.host.requestUpdate();
    }, SETTLE_MS);
  }

  /** The items in the order they are drawn now. `chosen`: what the person chose (a filter): another choice is a new list, not a list that moved. */
  sync(ids: readonly string[], chosen = '') {
    const was = chosen === this.chosen ? this.at : [];
    this.at = ids;
    this.chosen = chosen;
    const came = ids.filter((id, i) => was[i] !== undefined && was[i] !== id);
    if (!came.length) return;
    for (const id of came) this.moved.add(id);
    this.count();
  }

  /** The item just took the place of another one, and this press (of a finger or a mouse) is not for it. A click of the keyboard has no `detail`. */
  late(id: string, press?: Event): boolean {
    return this.moved.has(id) && (press as UIEvent | undefined)?.detail !== 0;
  }

  /** For an element with keys of its own (`@click=${settle.keep(id)}`): a late press does not reach them. An open menu stands still, so a choice in it is always meant. */
  keep(id: string) {
    return { capture: true, handleEvent: (e: Event) => {
      if (this.late(id, e) && !e.composedPath().some((x) => x instanceof HTMLElement && x.getAttribute('role') === 'menu')) e.stopPropagation();
    } };
  }
}
