/**
 * RELEASE-2590-ALL gate run 1 (entry-chunk budget): the camera player's on-demand parts as chunks of their own.
 *
 * PLAYER-HA2612-2590 gave the live player (components/sw-live-player.ts) and the camera tile (components/sw-camera-tile.ts) three
 * elements they imported eagerly: the digital zoom (`<sw-zoom-surface>`, drawn only when the element is `zoomable` - a camera's own
 * screen) and the "how the video arrives" explanation (`<sw-player-pop>` with `<sw-arrival-panel>` inside, open only after a press on
 * its badge). The player and the tile are in the entry chunk (the home screen's camera cards), so those parts (~24 KB raw) were too.
 * Now the two components ask for them here:
 *  - the zoom when the element is zoomable. The camera screen (screens/live-camera.ts, a lazy route screen) also imports it itself,
 *    so it is defined before that screen draws a zoomable player or still;
 *  - the explanation as soon as a badge with its (closed) panel is drawn, long before a first press; the press asks again.
 * Until a chunk lands the tag is a plain unupgraded element: the closed panel has no light children and draws nothing, and the
 * definition upgrades it in place with the properties the template set (Lit keeps properties set before the upgrade). Calls into the
 * zoom go through `zoomReady`, so a call before the definition is a no-op instead of a TypeError.
 * scripts/lazy-tags-check.mjs keeps these modules out of the entry chunk (NOT_IN_ENTRY).
 */

let zoom: Promise<unknown> | null = null;
let pop: Promise<unknown> | null = null;

/** The digital zoom's chunk (once; a failed fetch - offline, a release swapped under the tab - is tried again by the next ask). */
export function loadZoomSurface(): Promise<unknown> {
  zoom ??= import('./sw-zoom-surface').catch((err: unknown) => {
    zoom = null;
    console.warn('zoom chunk failed to load', err);
  });
  return zoom;
}

/** The explanation panel's chunk: the pop-over and the panel inside it (once; a failed fetch is tried again by the next ask). */
export function loadArrivalPop(): Promise<unknown> {
  pop ??= Promise.all([import('./sw-player-pop'), import('./sw-arrival-panel')]).catch((err: unknown) => {
    pop = null;
    console.warn('arrival panel chunk failed to load', err);
  });
  return pop;
}

/** After a render: ask for the explanation's chunk once `root` draws its pop-over. Cheap on every update (nothing after the first ask). */
export function arrivalPopFor(root: ParentNode | null | undefined): void {
  if (!pop && root?.querySelector('sw-player-pop')) void loadArrivalPop();
}

/** The zoom element when its definition has landed (it is upgraded then), else undefined. */
export function zoomReady<T extends Element>(el: T | null | undefined): T | undefined {
  return el && typeof customElements !== 'undefined' && customElements.get('sw-zoom-surface') ? el : undefined;
}
