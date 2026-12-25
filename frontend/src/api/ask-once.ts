/**
 * ONCE-REST-2830: one press of a button is one action on the server, also when its answer was lost and the button is pressed again. Every
 * press gets an id; the same id goes out again only while no answer came and what is asked for did not change. The server returns what it
 * did for that id instead of doing it twice.
 */
import { ApiError } from './client';
import { commandId } from './request-id';

/** The server did not say how it ended: no connection, a proxy that gave up, or "still at it". */
const open = (err: unknown): boolean => !(err instanceof ApiError) || err.status >= 500 || err.code === 'backup_running';

export function askOnce<B, A>(send: (body: B & { request_id: string }) => Promise<A>): (body: B) => Promise<A> {
  let id = '';
  let of = '';
  return async (body) => {
    const now = JSON.stringify(body);
    if (!id || of !== now) [id, of] = [commandId(), now];
    const mine = id;
    const over = () => {
      if (id === mine) [id, of] = ['', ''];
    };
    try {
      const answer = await send({ ...body, request_id: mine });
      over();
      return answer;
    } catch (err) {
      if (!open(err)) over();
      throw err;
    }
  };
}
