/**
 * REVIEW-2600C-FIXES (review 2600c M2, M3, L5): one memoised loader for an on-demand chunk that SETTLES - true when the chunk landed,
 * false when it did not (offline for a moment, or an add-on update under an open tab: the old hashed chunk is gone, 404). It never
 * rejects, so a press never leaves an "Uncaught (in promise)" behind, and the caller can draw a visible failed state with a reload action
 * instead of an empty dialog or pane. A failed load is forgotten, so the next ask tries again (a short offline moment heals; after a
 * release swap only reloading the page helps - the failed state says so). `state()` is what the last ask came to.
 * Pure (no DOM): unit-tested in node (tests/unit-review-2600c-fixes.spec.ts).
 */
export type ChunkState = 'idle' | 'loading' | 'ok' | 'failed';

export interface ChunkLoader {
  (): Promise<boolean>;
  state(): ChunkState;
}

export function chunkLoader(load: () => Promise<unknown>, what: string): ChunkLoader {
  let pending: Promise<boolean> | null = null;
  let state: ChunkState = 'idle';
  const ask = (): Promise<boolean> => {
    if (!pending) {
      state = 'loading';
      pending = load().then(
        () => {
          state = 'ok';
          return true;
        },
        (err: unknown) => {
          state = 'failed';
          pending = null;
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
