/**
 * STATION-LIVE-TOGGLE-2770 (owner 21.12): a station's camera on the two entry screens - "תחנות ודלתות" (screens/wiskey-stations.ts) and
 * "מרכז הכניסה" (screens/wiskey-overview.ts) - as a picture or as live video. One common choice for every station; a station's own
 * choice wins over it until the next press of the common one. The choice is the user's (one browser key per signed-in user, beside the
 * screen's other view choices in localStorage - the server's /me/prefs is a closed list) and both screens read the same key.
 *
 * Live video is the station's own relay path (`GET access-control/stations/{id}/media`, CR-036 S18, behind `access.station_media`),
 * played by the product's camera tile. A card plays only while it is on screen in a visible tab and holds a slot of its screen's share
 * of the live-stream ceiling (api/camera-card.ts `CardLiveBudget`, capped like the camera cards by `liveCapOf`); never for a station
 * whose drawer plays; a stream that fails shows the picture with a small mark and is tried again after LIVE_RETRY_MS (the camera
 * card's rule for a camera shown live). Pure rules first, then the small shared state (the stored choice, the media reads).
 */
import { CardLiveBudget } from '../api/camera-card';
import { getStationMedia, startProfile, type MediaProfileId, type StationMedia, type StationMediaMode } from '../api/station-media';
import { stationPlayer, type TransportChoice } from '../api/video-policy';
import { stillRetryMs, STILL_RETRY_MAX } from '../components/still-retry';
import type { Me } from '../api/types';

export type PictureMode = 'still' | 'live';

export interface PictureChoice {
  /** The common choice (every station). */
  all: PictureMode;
  /** The stations switched on their own card since the last press of the common button. */
  own: Readonly<Record<string, PictureMode>>;
}

export const PICTURE_DEFAULT: PictureChoice = { all: 'still', own: {} };
export const PICTURE_KEY = 'sw.wiskey.stations.picture';
/** A stream that failed shows the picture this long, then is tried again (devices-camera-card.ts HA_LIVE_RETRY_MS). */
export const LIVE_RETRY_MS = 60_000;

const isMode = (v: unknown): v is PictureMode => v === 'still' || v === 'live';

/** The browser key of one user's choice (a plain key when nobody is signed in: the demo). */
export function pictureKey(userId: string | null | undefined): string {
  return userId ? `${PICTURE_KEY}.${userId}` : PICTURE_KEY;
}

/** The stored choice, tolerant: anything missing or foreign is the default (a picture). */
export function parsePictureChoice(raw: string | null | undefined): PictureChoice {
  if (!raw) return PICTURE_DEFAULT;
  try {
    const v = JSON.parse(raw) as unknown;
    if (!v || typeof v !== 'object' || Array.isArray(v)) return PICTURE_DEFAULT;
    const o = v as { all?: unknown; own?: unknown };
    const own: Record<string, PictureMode> = {};
    if (o.own && typeof o.own === 'object' && !Array.isArray(o.own)) for (const [id, m] of Object.entries(o.own as Record<string, unknown>)) if (isMode(m)) own[id] = m;
    return { all: isMode(o.all) ? o.all : 'still', own };
  } catch {
    return PICTURE_DEFAULT;
  }
}

export const serializePictureChoice = (c: PictureChoice): string => JSON.stringify({ all: c.all, own: c.own });

/** The common button: every station, and the stations of their own forget their choice. */
export const chooseAll = (_c: PictureChoice, mode: PictureMode): PictureChoice => ({ all: mode, own: {} });

/** A card's own button: this station only (the same as the common choice is no override at all). */
export function chooseOne(c: PictureChoice, id: string, mode: PictureMode): PictureChoice {
  const own = { ...c.own };
  if (mode === c.all) delete own[id];
  else own[id] = mode;
  return { all: c.all, own };
}

export const pictureOf = (c: PictureChoice, id: string): PictureMode => c.own[id] ?? c.all;

// ---------------------------------------------------------------- who gets which button

export type GeneralToggle = { kind: 'hidden' } | { kind: 'off' } | { kind: 'on' };

/** The common button: absent without the video permission anywhere or without a station that has a camera; disabled (with a short
 * reason) while the administrator setting `access.station_media` is off - the setting itself is not changed here. */
export function generalToggle(g: { mediaMode: StationMediaMode; canLive: boolean; cameras: number }): GeneralToggle {
  if (!g.canLive || g.cameras <= 0) return { kind: 'hidden' };
  return g.mediaMode === 'off' ? { kind: 'off' } : { kind: 'on' };
}

/** What a station offers as live video: its relay path in the profile a card plays, and how the player opens it. */
export interface StationVideo {
  path: string;
  profile: MediaProfileId;
  mode: TransportChoice;
  plan: string;
}

/** The video of one station read (`media`), for a card: the wall profile when offered, else the station's start profile; null when there
 * is none for this viewer - not ready, no video, `video.live` not held there, or the viewer's video choice allows nothing it offers. */
export function videoOf(media: StationMedia | null | undefined, wall: MediaProfileId, choice: TransportChoice, me?: Me | null): StationVideo | null {
  const v = media?.state === 'ready' ? media.video : null;
  if (!v || !v.allowed || !v.profiles.length) return null;
  const ids = v.profiles.map((p) => p.id);
  const profile = ids.includes(wall) ? wall : startProfile(v);
  const path = profile ? v.paths[profile] : undefined;
  if (!profile || !path) return null;
  const offered = Object.fromEntries(v.profiles.map((p) => [p.id, p.transports]));
  const run = stationPlayer(v.transport?.choice ?? choice, profile, offered, v.transport?.plans?.[profile] ?? null, me ?? undefined);
  if (run.blocked) return null;
  return { path, profile, mode: run.mode, plan: run.plan };
}

export interface CardLiveInput {
  mediaMode: StationMediaMode;
  /** `video.live` somewhere (the server decides per station: `video.allowed` of the read). */
  canLive: boolean;
  hasCamera: boolean;
  online: boolean;
  /** STATION-CAPS-2600: the station reports video (today's behaviour while not reported). */
  capsVideo: boolean;
  /** The station's video: undefined = not read yet, null = it offers none to this viewer (a picture-only station). */
  video: StationVideo | null | undefined;
  /** The station's drawer is open (it plays there: no second channel from its card). */
  drawer: boolean;
  /** When this card's stream last failed (0 = it has not). */
  failedAt: number;
  now: number;
}

/** A card: whether it has its own button, and what it shows - `live` (it asks for a stream; the still is the poster until the first
 * frame), `still` (a picture; `mark` = `failed` after a stream that failed) or `none` (no camera: the card as before). */
export function cardLive(mode: PictureMode, s: CardLiveInput): { button: boolean; show: 'live' | 'still' | 'none'; mark: '' | 'failed' } {
  if (!s.hasCamera) return { button: false, show: 'none', mark: '' };
  const button = s.canLive && s.mediaMode !== 'off' && s.capsVideo && s.online && s.video !== null;
  if (!button || mode !== 'live' || s.drawer) return { button, show: 'still', mark: '' };
  if (s.failedAt && s.now - s.failedAt < LIVE_RETRY_MS) return { button, show: 'still', mark: 'failed' };
  return { button, show: 'live', mark: '' };
}

// ---------------------------------------------------------------- the still (owner 21.12: a grey square labelled "צילום", no picture)

/** One station's still: the cache-buster of the last picture that loaded (`ok`) and of the last that failed (`bad`), and the tries
 * made after a failure (reset when a picture loads). */
export interface StillRecord {
  ok: number;
  bad: number;
  tries: number;
}

/** `loading` until the station's first picture arrived (a calm shimmer, no "picture" tag over an empty box), `image` once one did - a
 * refresh keeps drawing the last picture until the next one is here - and `failed` when the picture of this round did not load. */
export function stillPhase(r: StillRecord | undefined, bust: number): 'loading' | 'image' | 'failed' {
  if (r && r.bad === bust) return 'failed';
  return r && r.ok ? 'image' : 'loading';
}

/** After a failed picture: how long until it is asked again by itself (doubling, a few times - components/still-retry.ts), or null
 * (the screen's next refresh round asks again). */
export function stillRetryAfter(tries: number, id: string): number | null {
  return tries < STILL_RETRY_MAX ? stillRetryMs(tries, null, id) : null;
}

// ---------------------------------------------------------------- the entry center card's lock line

/** "דלת מנוהלת" (with the count of locks), "מצלמה בלבד" only for a station that has a camera, else "ללא דלת מנוהלת". */
export function lockFact(s: { lock_enabled: boolean; lock_count: number; has_camera: boolean; camera_entity: string | null }): { key: 'lock_enabled' | 'camera_only' | 'no_lock'; count: number } {
  if (s.lock_enabled) return { key: 'lock_enabled', count: s.lock_count };
  return { key: s.has_camera || !!s.camera_entity ? 'camera_only' : 'no_lock', count: 0 };
}

// ---------------------------------------------------------------- the shared state (both screens)

/** Fired on `window` when the choice or a station's video read changed (both screens re-render). */
export const PICTURE_EVENT = 'sw-station-picture';

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function emit(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(PICTURE_EVENT));
}

/** The signed-in user's stored choice. */
export function readPicture(userId: string | null | undefined): PictureChoice {
  try {
    return parsePictureChoice(storage()?.getItem(pictureKey(userId)));
  } catch {
    return PICTURE_DEFAULT;
  }
}

/** Store the user's choice (storage unavailable: it lasts for this visit) and tell both screens. */
export function savePicture(userId: string | null | undefined, c: PictureChoice): void {
  try {
    const s = storage();
    if (c.all === 'still' && !Object.keys(c.own).length) s?.removeItem(pictureKey(userId));
    else s?.setItem(pictureKey(userId), serializePictureChoice(c));
  } catch {
    /* storage unavailable */
  }
  memo.set(pictureKey(userId), c);
  emit();
}

const memo = new Map<string, PictureChoice>();

/** The choice now: this visit's last one (storage may be unavailable), else the stored one. */
export function currentPicture(userId: string | null | undefined): PictureChoice {
  return memo.get(pictureKey(userId)) ?? readPicture(userId);
}

/** Another tab changed it: drop this visit's copy and tell the screens. */
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key && e.key.startsWith(PICTURE_KEY)) {
      memo.delete(e.key);
      emit();
    }
  });
}

/** The live streams of the cards of the entry screens (one screen at a time is mounted): the camera cards' budget, its own instance. */
export const stationBudget = new CardLiveBudget();

/** The station reads for the cards (the drawer keeps its own): one request per station while one is out, kept MEDIA_TTL_MS. */
const MEDIA_TTL_MS = 30_000;
const reads = new Map<string, { at: number; media: StationMedia | null; pending: Promise<StationMedia | null> | null }>();

/** The read of one station: undefined while it was never answered (it is asked now), the answer (null = the read failed) otherwise. */
export function stationMediaFor(id: string, now = Date.now()): StationMedia | null | undefined {
  const r = reads.get(id);
  if (r && (r.pending || now - r.at < MEDIA_TTL_MS)) return r.pending && !r.at ? undefined : r.media;
  const pending = getStationMedia(id)
    .then((m) => m)
    .catch(() => null)
    .then((m) => {
      reads.set(id, { at: Date.now(), media: m, pending: null });
      emit();
      return m;
    });
  reads.set(id, { at: r?.at ?? 0, media: r?.media ?? null, pending });
  return r?.at ? r.media : undefined;
}

/** Forget the reads (the setting changed, or a spec starts over). */
export function forgetStationMedia(): void {
  reads.clear();
}

/**
 * The stills of one screen's cards (owner 21.12: "a grey square labelled צילום, and no picture"): which picture of each station loaded
 * (`ok`) or failed (`bad`), and the station's own cache-buster after a retry that worked. A failed picture is asked again by itself -
 * a probe outside the page (`new Image()`), so the card keeps its "no picture" words meanwhile and never flickers - after
 * `stillRetryAfter`, a few times; when the probe loads, the card shows that very picture (the browser has it). "נסה שוב" probes at once.
 * The screen's own refresh round (a new common cache-buster every minute) starts over by itself.
 */
export class StillWatch {
  recs: Readonly<Record<string, StillRecord>> = {};
  private own: Record<string, number> = {};
  private timers = new Map<string, number>();
  private live = true;

  constructor(
    private changed: () => void,
    private url: (id: string, bust: number) => string,
    private probe: (src: string, done: (ok: boolean) => void) => void = (src, done) => {
      const img = new Image();
      img.onload = () => done(true);
      img.onerror = () => done(false);
      img.src = src;
    },
  ) {}

  /** The station's cache-buster now: the screen's round, or a newer one a retry proved. */
  bust(id: string, round: number): number {
    return Math.max(round, this.own[id] ?? 0);
  }

  phase(id: string, round: number): 'loading' | 'image' | 'failed' {
    return stillPhase(this.recs[id], this.bust(id, round));
  }

  loaded(id: string, bust: number): void {
    const r = this.recs[id];
    if (r?.ok === bust && !r.tries) return;
    // a failure of an older (or this very) picture is over once a picture loaded
    this.recs = { ...this.recs, [id]: { ok: bust, bad: r && r.bad > bust ? r.bad : 0, tries: 0 } };
    this.clear(id);
    this.changed();
  }

  failed(id: string, bust: number): void {
    const r = this.recs[id];
    if (r?.bad === bust) return;
    this.recs = { ...this.recs, [id]: { ok: r?.ok ?? 0, bad: bust, tries: r?.tries ?? 0 } };
    this.changed();
    this.schedule(id);
  }

  /** "נסה שוב": ask now. */
  retryNow(id: string): void {
    this.clear(id);
    this.try(id);
  }

  dispose(): void {
    this.live = false;
    for (const t of this.timers.values()) clearTimeout(t);
    this.timers.clear();
  }

  private clear(id: string): void {
    const t = this.timers.get(id);
    if (t !== undefined) clearTimeout(t);
    this.timers.delete(id);
  }

  private schedule(id: string): void {
    if (this.timers.has(id)) return;
    const wait = stillRetryAfter(this.recs[id]?.tries ?? 0, id);
    if (wait === null) return;
    this.timers.set(id, setTimeout(() => this.try(id), wait) as unknown as number);
  }

  private try(id: string): void {
    this.timers.delete(id);
    if (!this.live) return;
    const r = this.recs[id];
    // a fresh address every try (never the one that failed, even within one millisecond or under a held clock)
    const b = Math.max(Date.now(), (r?.bad ?? 0) + 1, (r?.ok ?? 0) + 1, (this.own[id] ?? 0) + 1);
    this.recs = { ...this.recs, [id]: { ok: r?.ok ?? 0, bad: r?.bad ?? 0, tries: (r?.tries ?? 0) + 1 } };
    this.probe(this.url(id, b), (ok) => {
      if (!this.live) return;
      if (ok) {
        this.own = { ...this.own, [id]: b };
        this.loaded(id, b);
      } else this.schedule(id);
    });
  }
}
