import { onLayersChange, topLayer } from '../components/modal-stack';

/**
 * XBROWSER-FIX-2620 (cross-browser run of 2.61.0, finding D1): whether a sheet, a dialog, a modal drawer or the phone's user menu is open
 * (a layer of the shared modal stack, components/modal-stack.ts). The PWA's install cards (arx-pwa-hints) only READ this to step aside
 * while one is open; they never join the stack themselves (they are not modal: no scrim, no Escape, the page stays in use).
 */
export function layerOpen(): boolean {
  return topLayer() !== null;
}

/** `fn` runs whenever a layer opens or closes; returns the stop function. */
export function onLayerOpenChange(fn: () => void): () => void {
  return onLayersChange(fn);
}
