// FIX-MH4-2572 (fourth deep review of 2.57, MH4-07 / MH4-09): the request id of a press whose answer was lost. A second press of the SAME
// thing (same text and target, same candidate rooms) soon after sends the same `client_request_id`, so the server answers with the first
// request's result instead of announcing twice / creating the rooms twice; anything else, or later, is a new request with a new id.
// Never a retry: nothing is sent again by itself - only the person's own next press, and the screen says "unknown" in between.
import { commandId } from './request-id';

const KEEP_MS = 5 * 60_000; // inside the server's memory of the answer (services/recent_requests.py: 10 minutes)

export class RequestMemo {
  private last: { sig: string; id: string; at: number } | null = null;
  constructor(private readonly newId: () => string = commandId) {}

  /** The id for a press of `sig` now: the lost one's id when it is the same thing within the window, else a new one. */
  idFor(sig: string, now: number): string {
    const l = this.last;
    return l && l.sig === sig && now - l.at < KEEP_MS ? l.id : this.newId();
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
