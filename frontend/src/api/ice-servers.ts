/**
 * The ICE servers of the live player (components/sw-live-player.ts) and of the video connection test (api/video-conn-test.ts).
 *
 * RELEASE-2590-ALL gate run 1 (entry-chunk budget): a module of its own. The player used to import this constant from
 * api/video-conn-test.ts, and because the player is in the entry chunk, Rollup kept the whole connection test there with it
 * (~14.5 KB raw) although only the settings page runs it. The test's chunk now carries the test alone.
 */
export const LIVE_ICE_SERVERS: RTCIceServer[] = [{ urls: 'stun:stun.l.google.com:19302' }];
