/**
 * NN1 P2: the one table `route -> what the installation must have` (docs/architecture/CAPABILITIES.md section 4).
 * It replaces the binary NVR-less switch: navigation items whose requirements the installation lacks are not offered, and a
 * direct URL to such a screen gets a neutral panel (sw-app.ts) instead of a screen full of errors. Hidden is not
 * unprotected: the server answers 409 (`nvr_not_configured` / `capability_unavailable`) after its own permission check.
 *
 * `supported` is the installation flag, not a capability: an NVR without a media server is not a supported installation, so the
 * areas that exist for video (live overview, wall, saved views, kiosk) are not offered there either (no snapshot grid).
 */
import type { RouteState } from '../router';
import { ALL_CAPABILITIES, type Capabilities, type CapabilityName } from '../api/capabilities';

/** `events_any` (NVRLESS-295): an events source of either kind - the recorder's alert stream, or the sensors the home system reports. */
export type Need = CapabilityName | 'supported' | 'events_any';

let CAPS: Capabilities = ALL_CAPABILITIES;

/** Filled by the shell from the session (everything on without a backend). */
export function applyCapabilities(c: Capabilities | null | undefined): Capabilities {
  CAPS = c ?? ALL_CAPABILITIES;
  return CAPS;
}

const NVR: Need[] = ['nvr'];
/** NVRLESS-CAMERAS-2411 (owner decision 2א): the camera screens need cameras - an NVR, or a camera without a recorder - not an NVR. */
const CAMERAS: Need[] = ['cameras_available'];
const CAMERA_VIDEO: Need[] = ['cameras_available', 'supported'];

const EVENT_SEGMENTS = new Set(['events', 'reviews', 'rules', 'search', 'cases', 'exports']);

/** What a route needs, by its path segments (`['investigate','playback','sync']`). */
export function needsOfSegments(s: string[]): Need[] {
  switch (s[0]) {
    case 'kiosk':
      return CAMERA_VIDEO; // the wall
    case 'live':
      // the camera page needs cameras; overview, wall and saved views need video as well. Without an NVR they show the cameras
      // without a recorder only (api/camera-visibility.ts); the recorder-only areas below keep needing the recorder.
      return s[1] === 'cameras' ? CAMERAS : CAMERA_VIDEO;
    case 'investigate':
      if (s[1] === 'health') return NVR; // camera health
      // NVRLESS-295: the events LIST also serves an installation with no recorder (the sensor events list); its detail page, the
      // review windows, rules, search, cases and exports stay recorder-only.
      if (s[1] === 'events' && !s[2]) return ['events_any'];
      if (EVENT_SEGMENTS.has(s[1] ?? '')) return ['events_recorder']; // events, reviews, rules, search, cases, exports
      return ['playback']; // playback, synchronised playback, the historical map (and the bare #/investigate, which opens playback)
    case 'system':
      if (s[1] === 'devices' || (s[1] === 'security' && (s[2] === 'cameras' || s[2] === 'privacy-masks'))) return NVR; // camera health (legacy URL), camera settings
      return [];
    case 'tickets':
      return s[1] === 'recordings' ? NVR : []; // REPORTS-ACCESS-2660: the recording certificates are about the recorders' recordings
    default:
      return [];
  }
}

/** `#/investigate/playback/sync?x=1` -> `['investigate','playback','sync']` */
export function segmentsOfHref(href: string): string[] {
  return href.replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean);
}

const has = (n: Need): boolean => (n === 'supported' ? CAPS.supported : n === 'events_any' ? CAPS.events_recorder || CAPS.events_ha : CAPS[n]);

/** The events list of an installation with no recorder events: it shows the sensor events instead (investigate-ha-events). */
export const sensorEventsOnly = (): boolean => !CAPS.events_recorder && CAPS.events_ha;

/** The needs of `needs` this installation lacks. */
export function missing(needs: Need[]): Need[] {
  return needs.filter((n) => !has(n));
}

/** A navigation href the installation cannot serve: it leaves the tab rows, the rail and the phone bar. */
export function capHiddenHref(href: string): boolean {
  return missing(needsOfSegments(segmentsOfHref(href))).length > 0;
}

/** What a direct URL is missing (empty = open it). */
export function routeMissing(r: RouteState | null): Need[] {
  return r ? missing(needsOfSegments(r.segments)) : [];
}

export type BlockKind = 'no_nvr' | 'no_media';

/** Which neutral panel a blocked route gets: no recorder at all, or a recorder installation without its media server. */
export function blockKind(m: Need[]): BlockKind {
  return !CAPS.nvr || m.some((n) => n === 'nvr' || n === 'cameras_available' || n === 'events_recorder' || n === 'events_any') ? 'no_nvr' : 'no_media';
}
