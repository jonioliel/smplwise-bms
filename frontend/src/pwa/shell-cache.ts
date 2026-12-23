/**
 * FLAKY-LOAD-2790: how the service worker (sw.ts) answers for the app's own files and keeps a copy of them.
 *
 * The answer goes to the page as soon as the network gave it; the copy is written beside it (`later` = the event's waitUntil, so the
 * browser keeps the worker alive until it is written). It used to be written first: on a busy disk a screen stayed empty until its
 * file was stored, and a copy that could not be written (no room left) failed the file itself, or was taken for "no connection".
 * A copy that fails is only a copy that is missing: the next request asks the network again. The same goes for the store itself: one that
 * cannot be opened or read (`storeOf`) holds no copy and keeps none, and the network answers.
 *
 * What still waits, as before: a file that has a stored copy to fall back to (the page itself, fonts, icons) is answered once ALL of it
 * came, so a connection that breaks in the middle ends in the stored copy and not in half a page. And a hashed file is looked for in the
 * store before the network is asked, so it does wait for that READING; only the writing of a copy holds nobody.
 *
 * Pure (the store, the network and `later` are given), so it is tested without a browser; imported by the worker only.
 */
export interface ShellStore {
  match(key: Request | string): Promise<Response | undefined>;
  put(key: Request | string, res: Response): Promise<void>;
}
export type Later = (work: Promise<unknown>) => void;
type Fetcher = (req: Request) => Promise<Response>;

/**
 * The store as the answers use it. It is named after the release, so the first start after an update has to create it, which a full disk can
 * refuse - for every request, with the network there. A store that cannot be opened, or read, is one with no copies that keeps none.
 * Opened at once, not at the first use: an old release's store must not be made again by a copy that comes late.
 */
export function storeOf(open: () => Promise<ShellStore>): ShellStore {
  const opened = open();
  opened.catch(() => undefined); // said where it is used
  let broken = false;
  return {
    match: async (key) => {
      try {
        return await (await opened).match(key);
      } catch {
        broken = true;
        return undefined;
      }
    },
    put: async (key, res) => {
      if (!broken) await (await opened).put(key, res);
    },
  };
}

/** Keeps a copy of `res` under `key`; never throws and never makes the caller wait. Call it before the body of `res` is read. */
export function keepCopy(store: ShellStore, key: Request | string, res: Response, later: Later): void {
  later(store.put(key, res.clone()).catch(() => undefined));
}

/** Settles once the whole body of `res` came; throws when the connection broke in the middle. `res` itself stays unread. */
export async function arrived(res: Response): Promise<void> {
  await res.clone().arrayBuffer();
}

/** A hashed file: the stored one, else the network's. */
export async function cacheFirst(store: ShellStore, req: Request, fetcher: Fetcher, later: Later, key: Request | string = req): Promise<Response> {
  const hit = await store.match(key);
  if (hit) return hit;
  const res = await fetcher(req);
  if (res.ok && res.type === 'basic') keepCopy(store, key, res, later);
  return res;
}

/** A file whose name does not change with its content: the network's; the stored one only when there is no connection. */
export async function networkFirst(store: ShellStore, req: Request, fetcher: Fetcher, later: Later): Promise<Response> {
  try {
    const res = await fetcher(req);
    if (res.ok && res.type === 'basic') {
      await arrived(res);
      keepCopy(store, req, res, later);
    }
    return res;
  } catch (err) {
    const hit = await store.match(req);
    if (hit) return hit;
    throw err;
  }
}
