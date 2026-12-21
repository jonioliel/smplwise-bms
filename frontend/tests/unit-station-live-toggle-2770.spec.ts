import { test, expect } from '@playwright/test';
import type { StationMedia } from '../src/api/station-media';
import type { Me } from '../src/api/types';
import { CardLiveBudget } from '../src/api/camera-card';
import {
  LIVE_RETRY_MS,
  PICTURE_DEFAULT,
  PICTURE_KEY,
  cardLive,
  chooseAll,
  chooseOne,
  generalToggle,
  lockFact,
  parsePictureChoice,
  pictureKey,
  pictureOf,
  serializePictureChoice,
  stillPhase,
  stillRetryAfter,
  StillWatch,
  videoOf,
  type CardLiveInput,
} from '../src/wiskey/station-picture';

// STATION-LIVE-TOGGLE-2770 (owner 21.12): the two entry screens ("תחנות ודלתות", "מרכז הכניסה") show each station's camera as a picture
// or as live video - one choice for every station, a station's own choice over it until the next press of the common one, kept per user
// and shared by both screens. The pure rules (src/wiskey/station-picture.ts): the stored choice, who gets which button, when a card
// plays, the still's loading / failed / retry phases, and the card's lock line. No browser, no server.
//   npx playwright test -c playwright.unit.config.ts tests/unit-station-live-toggle-2770.spec.ts --workers=1

const LOCAL = { channel: 'local', remote: null } as unknown as Me;

function media(over: Partial<StationMedia> & { allowed?: boolean; profiles?: ('sub' | 'main')[]; transports?: ('webrtc' | 'mse')[] } = {}): StationMedia {
  const ids = over.profiles ?? ['sub', 'main'];
  const allowed = over.allowed ?? true;
  const transports = over.transports ?? ['webrtc', 'mse'];
  return {
    station_id: 'gate',
    mode: 'video',
    state: 'ready',
    reason: null,
    talk: null,
    listen: false,
    expires_at: null,
    video: {
      profiles: ids.map((id) => ({ id, codec: 'h264', transports, width: null, height: null, fps: null })),
      default_profile: ids[0],
      allowed,
      paths: allowed ? Object.fromEntries(ids.map((id) => [id, `api/v1/access-control/stations/gate/live/ws?profile=${id}`])) : {},
      max_viewers: 2,
      viewers: 0,
    },
    ...over,
  } as StationMedia;
}

const card = (over: Partial<CardLiveInput> = {}): CardLiveInput => ({
  mediaMode: 'video',
  canLive: true,
  hasCamera: true,
  online: true,
  capsVideo: true,
  video: undefined,
  drawer: false,
  failedAt: 0,
  now: 1_000_000,
  ...over,
});

test.describe('the stored choice', () => {
  test('the default is a picture for every station; garbage reads as the default', () => {
    expect(PICTURE_DEFAULT).toEqual({ all: 'still', own: {} });
    expect(parsePictureChoice(null)).toEqual(PICTURE_DEFAULT);
    expect(parsePictureChoice('not json')).toEqual(PICTURE_DEFAULT);
    expect(parsePictureChoice('{"all":"video","own":{"a":"live","b":"zoom"}}')).toEqual({ all: 'still', own: { a: 'live' } });
    expect(parsePictureChoice('[1,2]')).toEqual(PICTURE_DEFAULT);
    expect(pictureOf(PICTURE_DEFAULT, 'gate')).toBe('still');
  });

  test('the common button switches every station and forgets the stations of their own', () => {
    let c = chooseOne(PICTURE_DEFAULT, 'gate', 'live');
    expect(pictureOf(c, 'gate')).toBe('live');
    expect(pictureOf(c, 'lobby')).toBe('still');
    c = chooseAll(c, 'live');
    expect(c).toEqual({ all: 'live', own: {} });
    expect(pictureOf(c, 'lobby')).toBe('live');
    c = chooseAll(chooseOne(c, 'lobby', 'still'), 'still');
    expect(c).toEqual({ all: 'still', own: {} });
  });

  test("a station's own choice wins until the next press of the common button; the same as the common one is no override", () => {
    let c = chooseAll(PICTURE_DEFAULT, 'live');
    c = chooseOne(c, 'lobby', 'still');
    expect(pictureOf(c, 'lobby')).toBe('still');
    expect(pictureOf(c, 'gate')).toBe('live');
    c = chooseOne(c, 'lobby', 'live');
    expect(c.own).toEqual({});
    expect(parsePictureChoice(serializePictureChoice(chooseOne(c, 'park', 'still')))).toEqual({ all: 'live', own: { park: 'still' } });
  });

  test('the choice is kept per user (one key for each signed-in user, a plain one without a user)', () => {
    expect(pictureKey('u-17')).toBe(`${PICTURE_KEY}.u-17`);
    expect(pictureKey(null)).toBe(PICTURE_KEY);
    expect(pictureKey('')).toBe(PICTURE_KEY);
    expect(pictureKey('u-17')).not.toBe(pictureKey('u-18'));
  });
});

test.describe('who gets which button', () => {
  test('the common button: on with the setting, disabled with the setting off, absent without the video permission or a camera', () => {
    expect(generalToggle({ mediaMode: 'video', canLive: true, cameras: 3 })).toEqual({ kind: 'on' });
    expect(generalToggle({ mediaMode: 'video_talk', canLive: true, cameras: 1 })).toEqual({ kind: 'on' });
    expect(generalToggle({ mediaMode: 'off', canLive: true, cameras: 3 })).toEqual({ kind: 'off' });
    expect(generalToggle({ mediaMode: 'video', canLive: false, cameras: 3 })).toEqual({ kind: 'hidden' });
    expect(generalToggle({ mediaMode: 'off', canLive: false, cameras: 3 })).toEqual({ kind: 'hidden' });
    expect(generalToggle({ mediaMode: 'video', canLive: true, cameras: 0 })).toEqual({ kind: 'hidden' });
  });

  test("a card's button: only where a live picture can be had", () => {
    expect(cardLive('live', card()).button).toBe(true);
    expect(cardLive('still', card()).button).toBe(true);
    expect(cardLive('live', card({ hasCamera: false })).button).toBe(false); // no camera: the card as today
    expect(cardLive('live', card({ mediaMode: 'off' })).button).toBe(false); // the setting off: nothing to switch
    expect(cardLive('live', card({ canLive: false })).button).toBe(false); // no video permission: no buttons
    expect(cardLive('live', card({ capsVideo: false })).button).toBe(false); // the station reports no video
    expect(cardLive('live', card({ online: false })).button).toBe(false); // offline: nothing to play
    expect(cardLive('live', card({ video: null })).button).toBe(false); // read: a picture-only station
    expect(cardLive('live', card({ video: { path: 'p', profile: 'sub', mode: 'auto', plan: '' } })).button).toBe(true);
  });
});

test.describe('when a card plays', () => {
  const ready = { path: 'api/v1/access-control/stations/gate/live/ws?profile=sub', profile: 'sub' as const, mode: 'auto' as const, plan: '' };

  test('a card plays live only when it was switched to live and can play', () => {
    expect(cardLive('live', card({ video: ready })).show).toBe('live');
    expect(cardLive('live', card()).show).toBe('live'); // not read yet: the card asks (the still shows meanwhile, as the poster)
    expect(cardLive('still', card({ video: ready })).show).toBe('still');
    expect(cardLive('live', card({ hasCamera: false })).show).toBe('none');
  });

  test('a picture-only station stays a picture when everything is live, without a mark', () => {
    const r = cardLive('live', card({ video: null }));
    expect(r.show).toBe('still');
    expect(r.mark).toBe('');
    expect(cardLive('live', card({ capsVideo: false })).show).toBe('still');
    expect(cardLive('live', card({ mediaMode: 'off' })).show).toBe('still');
    expect(cardLive('live', card({ canLive: false })).show).toBe('still');
  });

  test("no second channel: a station whose drawer plays shows its picture on the card", () => {
    expect(cardLive('live', card({ video: ready, drawer: true })).show).toBe('still');
    expect(cardLive('live', card({ video: ready, drawer: true })).button).toBe(true);
  });

  test('a failed stream falls back to the picture with a small mark, and is tried again after the wait', () => {
    const now = 5_000_000;
    const failed = cardLive('live', card({ video: ready, failedAt: now - 1000, now }));
    expect(failed.show).toBe('still');
    expect(failed.mark).toBe('failed');
    const later = cardLive('live', card({ video: ready, failedAt: now - LIVE_RETRY_MS, now }));
    expect(later.show).toBe('live');
    expect(later.mark).toBe('');
    expect(LIVE_RETRY_MS).toBe(60_000);
  });

  test('the shared ceiling: the card budget of the camera cards grants the slots in order, up to the cap', () => {
    const b = new CardLiveBudget({ set: () => 0 as unknown as ReturnType<typeof setTimeout>, clear: () => undefined });
    const got: Record<string, boolean> = {};
    for (const id of ['a', 'b', 'c']) b.register(id, (live) => (got[id] = live));
    b.setCap(2);
    for (const id of ['a', 'b', 'c']) b.setVisible(id, true);
    expect(got).toEqual({ a: true, b: true, c: false });
  });
});

test.describe('what a station offers as video', () => {
  test('the wall profile when offered, else the first; nothing when video is not allowed, not ready, or the viewer choice allows nothing', () => {
    expect(videoOf(media(), 'sub', 'auto', LOCAL)).toEqual({ path: 'api/v1/access-control/stations/gate/live/ws?profile=sub', profile: 'sub', mode: 'auto', plan: '' });
    expect(videoOf(media(), 'main', 'auto', LOCAL)?.profile).toBe('main');
    expect(videoOf(media({ profiles: ['main'] }), 'sub', 'auto', LOCAL)?.profile).toBe('main');
    expect(videoOf(media({ allowed: false }), 'sub', 'auto', LOCAL)).toBeNull();
    expect(videoOf(media({ state: 'unavailable', video: null }), 'sub', 'auto', LOCAL)).toBeNull();
    expect(videoOf(media({ video: null }), 'sub', 'auto', LOCAL)).toBeNull();
    expect(videoOf(null, 'sub', 'auto', LOCAL)).toBeNull();
    expect(videoOf(media({ transports: ['mse'] }), 'sub', 'webrtc', LOCAL)).toBeNull(); // blocked by the viewer's own choice
  });
});

test.describe("the still's phases (the empty grey square)", () => {
  test('loading until the first picture arrives; a later refresh keeps the last picture; a failure says so', () => {
    expect(stillPhase(undefined, 100)).toBe('loading');
    expect(stillPhase({ ok: 0, bad: 0, tries: 0 }, 100)).toBe('loading');
    expect(stillPhase({ ok: 100, bad: 0, tries: 0 }, 100)).toBe('image');
    expect(stillPhase({ ok: 100, bad: 0, tries: 0 }, 200)).toBe('image'); // the browser keeps drawing it until the next one is here
    expect(stillPhase({ ok: 0, bad: 100, tries: 1 }, 100)).toBe('failed');
    expect(stillPhase({ ok: 100, bad: 200, tries: 1 }, 200)).toBe('failed');
    expect(stillPhase({ ok: 0, bad: 100, tries: 1 }, 200)).toBe('loading'); // the next round tries again
  });

  test('a failed picture is asked again by itself, a few times, sooner than the minute of the refresh', () => {
    const first = stillRetryAfter(0, 'gate');
    expect(first).not.toBeNull();
    expect(first!).toBeGreaterThanOrEqual(2000);
    expect(first!).toBeLessThan(60_000);
    expect(stillRetryAfter(1, 'gate')!).toBeGreaterThan(first!);
    expect(stillRetryAfter(4, 'gate')).toBeNull();
  });

  test('the screens\' watch: a failed picture shows "failed", is probed again by itself and the card then shows the probed picture', async () => {
    let changes = 0;
    const asked: string[] = [];
    let answer = false;
    const w = new StillWatch(
      () => (changes += 1),
      (id, bust) => `still/${id}?t=${bust}`,
      (src, done) => {
        asked.push(src);
        setTimeout(() => done(answer), 1);
      },
    );
    try {
      expect(w.phase('gate', 100)).toBe('loading');
      w.loaded('gate', 100);
      expect(w.phase('gate', 100)).toBe('image');
      expect(w.phase('gate', 200)).toBe('image'); // the next round keeps the last picture
      w.failed('gate', 200);
      expect(w.phase('gate', 200)).toBe('failed');
      expect(changes).toBe(2);
      // "נסה שוב": probed at once; the probe fails - still failed, the next try is scheduled
      w.retryNow('gate');
      await expect.poll(() => asked.length).toBe(1);
      expect(w.phase('gate', 200)).toBe('failed');
      // the next probe works: the card shows that very picture (its own cache-buster, newer than the round)
      answer = true;
      w.retryNow('gate');
      await expect.poll(() => w.phase('gate', 200)).toBe('image');
      expect(w.bust('gate', 200)).toBeGreaterThan(200);
      expect(asked.at(-1)).toBe(`still/gate?t=${w.bust('gate', 200)}`);
      expect(w.recs.gate.tries).toBe(0);
    } finally {
      w.dispose();
    }
  });
});

test.describe("the card's lock line", () => {
  test('"camera only" only where there is a camera; no lock and no camera says no lock', () => {
    expect(lockFact({ lock_enabled: true, lock_count: 1, has_camera: true, camera_entity: 'camera.gate' })).toEqual({ key: 'lock_enabled', count: 1 });
    expect(lockFact({ lock_enabled: true, lock_count: 2, has_camera: false, camera_entity: null })).toEqual({ key: 'lock_enabled', count: 2 });
    expect(lockFact({ lock_enabled: false, lock_count: 0, has_camera: true, camera_entity: 'camera.park' })).toEqual({ key: 'camera_only', count: 0 });
    expect(lockFact({ lock_enabled: false, lock_count: 0, has_camera: true, camera_entity: null })).toEqual({ key: 'camera_only', count: 0 });
    expect(lockFact({ lock_enabled: false, lock_count: 0, has_camera: false, camera_entity: null })).toEqual({ key: 'no_lock', count: 0 });
  });
});
