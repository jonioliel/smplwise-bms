/**
 * ENTRY-SLIM-2860: the part of api/maps.ts that the first screen needs, in the entry chunk. The rest of that module stays out of it
 * (scripts/lazy-tags-check.mjs, NOT_IN_ENTRY): a module of the entry chunk imports from here, every other one from ./maps.
 */
import { get } from './client';
import { cap, isApi } from './session';
import { visibleCameras, visibleRecorderGroups } from './camera-visibility';
import { markStillCameras } from './frigate-entry';
import type { Camera } from './types';
import type * as CamWire from './generated/wire-cameras';

// ---- cameras ----

/** CR-024: `recorders` names the recorders of the visible cameras (a recorder filter is shown only with two or more). */
export const listCameras = () => get<Omit<CamWire.CameraList, 'cameras' | 'recorders' | 'media'> & { cameras: Camera[]; recorders?: CamWire.CameraList['recorders'] }>('cameras')
  // NN5-F1B: cameras of a Frigate recorder without a restream are stills (live_kind), so the live screens do not open a stream for them
  .then(async (r) => {
    await markStillCameras(r.cameras);
    // NVRLESS-CAMERAS-2411: without an NVR the leftover rows of a removed NVR stay invisible (NN1 D5); cameras without a recorder show
    if (isApi() && !cap('nvr')) return { ...r, cameras: visibleCameras(r.cameras, false), recorders: r.recorders ? visibleRecorderGroups(r.recorders, false) : r.recorders, recorder: null };
    return r;
  });
