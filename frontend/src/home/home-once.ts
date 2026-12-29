import { FRONT_SETTLE_MS } from '../components/incoming-call-logic';
import { stepUpOpen } from '../shell/step-up';

/** Longer than the server waits for a device (15 s, routers/ha.py), so a request that still answers is not given up. */
const ANSWER_MS = 20_000;
/** Turning the alarm off never waits long for an answer that does not come. */
export const DISARM_ANSWER_MS = 5_000;
const TICK_MS = 500;

interface SendOptions {
  /** One tap runs it, with no question before it: the second tap of a double tap is not a new press, whatever the answer was. */
  tap?: boolean;
  answerMs?: number;
  /** No answer came in time: the screen says that it is not known, and the next press is sent. */
  late: () => void;
}

/**
 * HOME-ONCE-2850: a physical action leaves the home interface once for each press. Every request carries a key of its own, so the server cannot tell a double tap from
 * two presses; here a second press of the SAME action is not sent while the first is on its way. Any answer - done, refused, not known, lost - ends that at once, and so
 * does an answer that never comes. A different action (disarm while arming) is never held. Nothing here is queued or sent again.
 */
export class SendOnce {
  private readonly going = new Map<string, symbol>();

  constructor(private readonly changed: () => void) {}

  busy(key: string): boolean {
    return this.going.has(key);
  }

  /** The caller asked `busy` first. */
  async run<T>(key: string, send: () => Promise<T>, o: SendOptions): Promise<T> {
    const mine = Symbol(key);
    const free = () => {
      if (this.going.get(key) !== mine) return false;
      this.going.delete(key);
      this.changed();
      return true;
    };
    this.going.set(key, mine);
    this.changed();
    const pressed = Date.now();
    const limit = o.answerMs ?? ANSWER_MS;
    let left = limit;
    const timer = window.setInterval(() => {
      left = stepUpOpen() ? limit : left - TICK_MS; // the time of the person who confirms who they are is not the server's
      if (left > 0) return;
      window.clearInterval(timer);
      if (free()) o.late();
    }, TICK_MS);
    try {
      return await send();
    } finally {
      window.clearInterval(timer);
      const rest = o.tap ? pressed + FRONT_SETTLE_MS - Date.now() : 0;
      if (rest > 0) window.setTimeout(free, rest);
      else free();
    }
  }
}
