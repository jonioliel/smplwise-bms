/**
 * ONCE-REST-2830: one press of a button is one action on the server, also when its answer was lost and the button is pressed again. Every
 * press gets an id; the same id goes out again only while no answer came and what is asked for did not change. The server returns what it
 * did for that id instead of doing it twice. While the first request is still being worked on, the second one keeps asking for its answer.
 */
import { ApiError } from './client';
import { commandId } from './request-id';

/** The first request is still running; the server held this one for a while before it said so. */
const running = (err: unknown): boolean => err instanceof ApiError && err.code === 'backup_running';
/** The server did not say how it ended: no connection, a proxy that gave up, or "still at it". */
const open = (err: unknown): boolean => !(err instanceof ApiError) || err.status >= 500 || running(err);
/** About half an hour, at 20 seconds that the server waits each time. */
const ASKS = 90;

/** `send` gets the id with what is asked for; whoever presses gives only what is asked for, and cannot give an id of its own. */
export function askOnce<B extends { request_id: string }, A>(send: (body: B) => Promise<A>, pauseMs = 1_000): (body: Omit<B, 'request_id'>) => Promise<A> {
  let id = '';
  let of = '';
  return async (body) => {
    const now = JSON.stringify(body);
    if (!id || of !== now) [id, of] = [commandId(), now];
    const mine = id;
    const over = () => {
      if (id === mine) [id, of] = ['', ''];
    };
    for (let asked = 1; ; asked++) {
      try {
        const answer = await send({ ...body, request_id: mine } as B);
        over();
        return answer;
      } catch (err) {
        if (!open(err)) over();
        if (!running(err) || asked >= ASKS) throw err;
      }
      await new Promise((go) => setTimeout(go, pauseMs));
    }
  };
}
