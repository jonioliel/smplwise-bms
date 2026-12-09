import { chunkLoader } from '../components/chunk-loader';

/**
 * RELEASE-2600-ALL (entry-chunk budget, 2.60 pre-gate): the camera picker (`<devices-camera-picker>`, screens/devices-camera-picker.ts)
 * as a chunk of its own. AREA-CAMS-PAGING-2600 grew it with the multi picker (+5 KB raw, 12.4 KB in all), and it was in the entry
 * chunk only because the camera card imported it eagerly - yet it is drawn only in the area layout editor's camera dialog.
 * Asked for by the camera card when a card is connected (so any screen that holds a camera card can draw the picker a moment later,
 * as the card's definition promises) and by the layout editor when its camera dialog is drawn. Until the chunk lands the tag is a plain
 * unupgraded element; the definition upgrades it in place with the properties the template set (Lit keeps properties set before the
 * upgrade). scripts/lazy-tags-check.mjs keeps the picker out of the entry chunk (NOT_IN_ENTRY).
 * REVIEW-2600C-FIXES (review 2600c L5): the load settles true or false (components/chunk-loader.ts; once; a failed fetch - offline, a
 * release swapped under the tab - is tried again by the next ask), so the editor's dialog says the picker did not load instead of
 * staying blank.
 */
export const loadCameraPicker = chunkLoader(() => import('./devices-camera-picker'), 'camera picker');
