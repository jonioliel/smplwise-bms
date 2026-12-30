// FIX-MH4-2572 (fourth deep review of 2.57, MH4-07 / MH4-09): the request id of a press whose answer was lost. A second press of the SAME
// thing (same text and target, same candidate rooms) soon after sends the same `client_request_id`, so the server answers with the first
// request's result instead of announcing twice / creating the rooms twice; anything else, or later, is a new request with a new id.
// Never a retry: nothing is sent again by itself - only the person's own next press, and the screen says "unknown" in between.
import { ApiError } from './client';
import { commandId } from './request-id';

export const KEEP_MS = 5 * 60_000; // inside the server's memory of the answer (services/recent_requests.py: 10 minutes)

const STORED_KEEP_MS = 12 * 3_600_000; // SEND-ONCE-2820: inside the server's stored ids (services/sent_once.py: 24 hours)

export class RequestMemo {
  private last: { sig: string; id: string; at: number } | null = null;
  constructor(private readonly newId: () => string = commandId, private readonly keepMs: number = KEEP_MS) {}

  /** The id for a press of `sig` now: the lost one's id when it is the same thing within the window, else a new one. */
  idFor(sig: string, now: number): string {
    const l = this.last;
    return l && l.sig === sig && now - l.at < this.keepMs ? l.id : this.newId();
  }

  /** The press got no answer: its outcome is unknown, its id is kept for a second press of the same thing. */
  unknown(sig: string, id: string, now: number): void {
    this.last = { sig, id, at: now };
  }

  /** The press got an answer (done or refused): the next press is a new request. */
  answered(): void {
    this.last = null;
  }
}

const lost = new Map<string, RequestMemo>(); // by route: only the sends whose answer never came

/** SEND-ONCE-2820: one press of a send whose id the server stores (services/sent_once.py). When no answer came, the next press of the same
 * content on the same route carries the same id and the server answers with the message that left. Other content is a new message. A press
 * without words of its own ("send the link again") passes the short `KEEP_MS`: hours later it is meant as another send. */
export async function sendOnce<T>(route: string, content: unknown, send: (requestId: string) => Promise<T>, keepMs = STORED_KEEP_MS): Promise<T> {
  const sig = JSON.stringify(content);
  const memo = lost.get(route) ?? new RequestMemo(commandId, keepMs);
  const id = memo.idFor(sig, Date.now());
  try {
    const answer = await send(id);
    lost.delete(route);
    return answer;
  } catch (err) {
    if (err instanceof ApiError && err.status < 500) lost.delete(route);
    else {
      memo.unknown(sig, id, Date.now());
      lost.set(route, memo);
    }
    throw err;
  }
}
