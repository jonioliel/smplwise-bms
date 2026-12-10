/**
 * REVIEW-2600C-FIXES (review 2600c M2, M3, L5): one memoised loader for an on-demand chunk that SETTLES - true when the chunk landed,
 * false when it did not (offline for a moment, or an add-on update under an open tab: the old hashed chunk is gone, 404). It never
 * rejects, so a press never leaves an "Uncaught (in promise)" behind, and the caller can draw a visible failed state with a reload action
 * instead of an empty dialog or pane. A failed load is forgotten, so the next ask tries again (after a release swap only reloading the
 * page helps - the failed state says so). `state()` is what the last ask came to.
 * REVIEW-2610-LOWS (review 2.61 L2): a browser keeps a failed module fetch in its module map, so asking `import()` for the same address
 * again fails at once without a request (Chromium) - a "try again" never reached the network. A loader given `landed` (how to tell the
 * chunk really arrived, e.g. its custom element is defined) re-asks for the address the browser named in the failure - same origin and
 * `.js` only - with a fresh query, so the retry is a real request; it counts as landed only when `landed()` says so.
 * What it heals (branch review 2620 M2, checked in Chromium): a failure of the chunk's OWN file (the common brief-offline case). When a
 * static DEPENDENCY of the chunk failed, the message still names the chunk, and the fresh-query retry re-fetches the chunk but not the
 * dependency, which stays failed in the module map - only a page reload helps; the callers' failed state offers it after one failed
 * retry and they stop retrying by themselves (shell/settings-chrome-lazy.ts). The service worker stores a `?retry=` answer under the
 * clean address (pwa/sw.ts). Without `landed`, or without an address in the message (Safari names none), the retry is the plain `load()`.
 * Use `landed` only for a chunk nothing else imports: a browser that does not keep failures could otherwise evaluate it twice (once
 * under the clean address, once under the retry address).
 * Pure (no DOM besides `location` when there is one): unit-tested in node (tests/unit-review-2600c-fixes.spec.ts,
 * tests/unit-review-2610-lows.spec.ts).
 */
export type ChunkState = 'idle' | 'loading' | 'ok' | 'failed';

interface ChunkLoader {
  (): Promise<boolean>;
  state(): ChunkState;
}

/** The same-origin `.js` address a failed dynamic import names in its message ("Failed to fetch dynamically imported module: <url>"), or ''. */
function failedChunkUrl(err: unknown, here: string | undefined): string {
  if (!here) return '';
  const m = /(https?:\/\/[^\s"'()?#]+?\.js)(?=$|[\s"'()?#])/.exec(err instanceof Error ? err.message : String(err ?? ''));
  if (!m) return '';
  try {
    const u = new URL(m[1]);
    return u.origin === new URL(here).origin ? u.origin + u.pathname : '';
  } catch {
    return '';
  }
}

let fresh = 0;

export function chunkLoader(load: () => Promise<unknown>, what: string, landed?: () => boolean): ChunkLoader {
  let pending: Promise<boolean> | null = null;
  let state: ChunkState = 'idle';
  let retryUrl = '';
  const attempt = (): Promise<unknown> => {
    if (!landed || !retryUrl) return load();
    fresh += 1;
    return import(/* @vite-ignore */ `${retryUrl}?retry=${Date.now().toString(36)}-${fresh}`).then((m: unknown) => {
      if (!landed()) throw new Error(`${what}: the retried module loaded, the chunk did not`);
      return m;
    });
  };
  const ask = (): Promise<boolean> => {
    if (!pending) {
      state = 'loading';
      pending = attempt().then(
        () => {
          state = 'ok';
          return true;
        },
        (err: unknown) => {
          state = 'failed';
          pending = null;
          retryUrl = failedChunkUrl(err, typeof location === 'undefined' ? undefined : location.href) || retryUrl;
          console.warn(`${what} chunk failed to load`, err);
          return false;
        },
      );
    }
    return pending;
  };
  return Object.assign(ask, { state: () => state });
}

/** The failed states' action: a new page load fetches the current build's chunks. */
export function reloadPage(): void {
  window.location.reload();
}
