import type { ReactiveController, ReactiveControllerHost } from 'lit';
import { LATE_MS, type CallOptions } from '../api/client';

/**
 * METERS-LIST-SLOW-2820: a read that completes a page which is already on screen. The page says of each such part whether it is here, on its way or
 * not loaded, so what is missing is never shown as "there is none". Every `again` is a read of its own: it gives up the one before it, which may
 * be stuck, and never joins it. A round that fails leaves the value of the round before, and the part is `stale`: the page says that it is not of now.
 */
export class LateRead<T> implements ReactiveController {
  value: T | null = null;
  private lost = false;
  private asked: AbortController | null = null;

  constructor(private readonly host: ReactiveControllerHost, private readonly read: (opts: CallOptions) => Promise<T>) {
    host.addController(this);
  }
  get phase(): 'loading' | 'ready' | 'failed' | 'stale' {
    if (this.value === null) return this.lost ? 'failed' : 'loading';
    return this.lost ? 'stale' : 'ready';
  }
  hostDisconnected(): void {
    this.asked?.abort();
    this.asked = null;
  }
  /** `pressed`: the person asked for it, so the page says "loading" again; a round of the page leaves "not loaded" until there is an answer. What is
   * stale stays stale until there is one, whoever asked. */
  async again(pressed = false): Promise<void> {
    this.asked?.abort();
    const mine = (this.asked = new AbortController());
    if (pressed && this.value === null) {
      this.lost = false;
      this.host.requestUpdate();
    }
    const got = await this.read({ signal: mine.signal, timeoutMs: LATE_MS }).then((value) => ({ value }), () => null);
    if (this.asked !== mine) return; // a newer read took its place, or the page closed
    this.asked = null;
    if (got) this.value = got.value;
    this.lost = !got;
    this.host.requestUpdate();
  }
}
