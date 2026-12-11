import { test, expect } from '@playwright/test';
import { FRAME, backTarget, besideCameras, besideKind, cameraForm, cameraKeyStep, dayEvents, daySpans, ownsArrowKeys, phoneBesideRows, pictureBox, recordingTarget, sidePanelFit, stackedBeside, stackedReserve, stepOrder, stripFit } from '../src/screens/camera-frame';
import { mayAddCamera } from '../src/shell/add-camera-logic';
import type { Camera } from '../src/api/types';

// CAMWALL-REDESIGN-2630 step 2 (owner decisions 1, 12-18): the pure rules of the single-camera screen (screens/camera-frame.ts) and who
// sees "הוסף מצלמה" in the user menu (shell/add-camera-logic.ts). No browser page: the modules run in Node (TZ = the installation's zone,
// playwright.config.ts).
//   npx playwright test tests/unit-camera-frame-2630.spec.ts --project=desktop

const TZ = 'Asia/Jerusalem';
const cam = (id: string, o: Partial<Camera> = {}): Camera => ({ id, recorder_id: 'r1', channel: 1, name: id, name_source: 'nvr', alias: null, enabled: true, sort_order: 0, grid_col_span: 1, main_track: 1, sub_track: 2, status: 'online', ...o }) as Camera;

test.describe('the form of the screen (decision 12)', () => {
  test('B from 1600 px, A on a laptop or a tablet, the phone form below 768 px', () => {
    expect(cameraForm(1920)).toBe('wide');
    expect(cameraForm(1600)).toBe('wide');
    expect(cameraForm(1599)).toBe('laptop');
    expect(cameraForm(1366)).toBe('laptop');
    expect(cameraForm(768)).toBe('laptop');
    expect(cameraForm(767)).toBe('phone');
    expect(cameraForm(390)).toBe('phone');
  });

  test('the picture is the largest 16:9 box inside its room, in whole pixels', () => {
    expect(pictureBox(1600, 2000)).toEqual({ w: 1600, h: 900 });
    expect(pictureBox(1600, 450)).toEqual({ w: 800, h: 450 });
    expect(pictureBox(390, 600)).toEqual({ w: 390, h: 219 });
    expect(pictureBox(0, 0)).toEqual({ w: 0, h: 0 });
    for (const [w, h] of [[1463, 836], [1090, 656], [777, 301]]) {
      const b = pictureBox(w, h);
      expect(b.w).toBeLessThanOrEqual(w);
      expect(b.h).toBeLessThanOrEqual(h);
    }
  });
});

test.describe('previous / next and back (decisions 14, 18)', () => {
  const cams = ['a', 'b', 'c', 'd'].map((id) => ({ id }));

  test('the wall order of the origin is walked, wrapping at both ends', () => {
    const origin = { ids: ['c', 'a', 'd'] };
    expect(stepOrder(origin, cams, 'c')).toEqual({ prev: 'd', next: 'a', index: 1, total: 3 });
    expect(stepOrder(origin, cams, 'd')).toEqual({ prev: 'a', next: 'c', index: 3, total: 3 });
  });

  test('a camera that is not on the origin wall, or no origin at all, walks the whole list', () => {
    expect(stepOrder({ ids: ['c', 'a'] }, cams, 'b')).toEqual({ prev: 'a', next: 'c', index: 2, total: 4 });
    expect(stepOrder(null, cams, 'a')).toEqual({ prev: 'd', next: 'b', index: 1, total: 4 });
  });

  test('a camera removed since the wall was opened is skipped; one camera has nowhere to step', () => {
    expect(stepOrder({ ids: ['a', 'gone', 'b'] }, cams, 'a')).toEqual({ prev: 'b', next: 'b', index: 1, total: 2 });
    expect(stepOrder(null, [{ id: 'a' }], 'a')).toBeNull();
    expect(stepOrder(null, cams, 'missing')).toBeNull();
  });

  test('back returns to the origin (a wall page, a saved view, the map selection); anything else is the plain wall', () => {
    expect(backTarget({ href: '#/live/wall?view=v1', ids: ['a'], label: 'כניסות' }, 'a')).toEqual({ href: '/live/wall?view=v1', label: 'כניסות' });
    expect(backTarget({ href: '#/live/wall?cameras=a,b&from=map', ids: ['a', 'b'], label: 'בחירה מהמפה' }, 'b').href).toBe('/live/wall?cameras=a,b&from=map');
    expect(backTarget({ href: '#/live/wall', ids: ['a'], label: '' }, 'zz')).toEqual({ href: '/live/wall', label: '' });
    expect(backTarget({ href: '#/system/users', ids: ['a'], label: '' }, 'a')).toEqual({ href: '/live/wall', label: '' });
    expect(backTarget(null, 'a')).toEqual({ href: '/live/wall', label: '' });
  });
});

test.describe('the cameras beside the picture (decision 12)', () => {
  const list = [
    cam('me', { area_id: 'gate', floor_ids: ['f1'] }),
    cam('far', { area_id: 'roof', floor_ids: ['f9'] }),
    cam('floor', { area_id: 'lobby', floor_ids: ['f1'] }),
    cam('area2', { area_id: 'gate', floor_ids: ['f1'] }),
    cam('area1', { area_id: 'gate', floor_ids: ['f1'] }),
  ];

  test('the same area first, then the same floor, then the rest; never the camera itself', () => {
    expect(besideCameras(list, list[0]).map((c) => c.id)).toEqual(['area2', 'area1', 'floor', 'far']);
    expect(besideKind(list, list[0])).toBe('area');
  });

  test('inside a group the wall order of the origin rules', () => {
    expect(besideCameras(list, list[0], ['area1', 'far', 'area2']).map((c) => c.id)).toEqual(['area1', 'area2', 'floor', 'far']);
  });

  test('a camera without an area falls back to its floor, one without a place to the others', () => {
    const noArea = [cam('me', { floor_ids: ['f1'] }), cam('x', { floor_ids: ['f1'] }), cam('y', { floor_ids: ['f2'] })];
    expect(besideKind(noArea, noArea[0])).toBe('floor');
    expect(besideCameras(noArea, noArea[0]).map((c) => c.id)).toEqual(['x', 'y']);
    const bare = [cam('me'), cam('x'), cam('y')];
    expect(besideKind(bare, bare[0])).toBe('other');
    expect(besideCameras(bare, bare[0]).map((c) => c.id)).toEqual(['x', 'y']);
  });
});

test.describe('the day timeline (decision 16)', () => {
  // 2026-12-10 in Asia/Jerusalem is UTC+2: 06:00Z = 08:00 local
  const DATE = '2026-12-10';

  test('recorded spans become minutes of the installation day; continuous is the low band, the rest the tall one', () => {
    const spans = daySpans([
      { start_at: '2026-12-10T06:00:00Z', end_at: '2026-12-10T07:30:00Z', kind: 'continuous' },
      { start_at: '2026-12-10T08:00:00Z', end_at: '2026-12-10T08:05:00Z', kind: 'motion' },
      { start_at: '2026-12-10T09:00:00Z', end_at: '2026-12-10T09:01:00Z', kind: 'alarm' },
    ], DATE, TZ);
    expect(spans).toEqual([
      { startMin: 480, endMin: 570, kind: 'continuous' },
      { startMin: 600, endMin: 605, kind: 'motion' },
      { startMin: 660, endMin: 661, kind: 'motion' },
    ]);
  });

  test('a span that began yesterday starts at midnight; one that runs past midnight or past now is clipped; another day is left out', () => {
    const spans = daySpans([
      { start_at: '2026-12-09T20:00:00Z', end_at: '2026-12-09T23:00:00Z', kind: 'continuous' }, // 22:00 -> 01:00 local
      { start_at: '2026-12-10T19:00:00Z', end_at: '2026-12-10T23:30:00Z', kind: 'continuous' }, // 21:00 -> 01:30 next day
      { start_at: '2026-12-08T06:00:00Z', end_at: '2026-12-08T07:00:00Z', kind: 'continuous' },
      { start_at: 'bad', end_at: 'worse', kind: 'continuous' },
    ], DATE, TZ);
    expect(spans).toEqual([{ startMin: 0, endMin: 60, kind: 'continuous' }, { startMin: 1260, endMin: 1440, kind: 'continuous' }]);
    expect(daySpans([{ start_at: '2026-12-10T06:00:00Z', end_at: '2026-12-10T12:00:00Z', kind: 'continuous' }], DATE, TZ, 600)).toEqual([{ startMin: 480, endMin: 600, kind: 'continuous' }]);
  });

  test('the events of the day, newest first, with the wall clock of the installation', () => {
    const evs = dayEvents([
      { id: 'e1', occurred_at: '2026-12-10T06:05:30Z', type: 'motion' },
      { id: 'e2', occurred_at: '2026-12-10T12:21:00Z', type: 'person' },
      { id: 'old', occurred_at: '2026-12-09T12:21:00Z', type: 'person' },
      { id: 'bad', occurred_at: 'x', type: 'motion' },
    ], DATE, TZ);
    expect(evs).toEqual([{ id: 'e2', minute: 861, type: 'person', time: '14:21' }, { id: 'e1', minute: 485, type: 'motion', time: '08:05' }]);
  });

  test('a press on the timeline opens the recording at the start of that hour; an event a few seconds before it', () => {
    expect(recordingTarget('c 1', DATE, 861, TZ, 'hour')).toEqual({ path: '/investigate/playback', params: { camera: 'c 1', t: '2026-12-10T12:00:00.000Z' } });
    expect(recordingTarget('c1', DATE, 5, TZ, 'hour').params.t).toBe('2026-12-09T22:00:00.000Z');
    expect(recordingTarget('c1', DATE, 2000, TZ, 'hour').params.t).toBe('2026-12-10T21:00:00.000Z');
    expect(recordingTarget('c1', DATE, 861, TZ, 'event').params.t).toBe('2026-12-10T12:20:45.000Z');
    expect(recordingTarget('c1', DATE, 0, TZ, 'event').params.t).toBe('2026-12-09T22:00:00.000Z');
  });
});

test.describe('what fits without a scroll (owner rule: a control screen never scrolls)', () => {
  test('the side panel: up to six event rows, the neighbours in the room left; never more than the height holds', () => {
    for (const h of [240, 400, 560, 700, 836, 926, 1200]) {
      for (const [events, beside] of [[0, 0], [2, 3], [9, 12], [40, 62]]) {
        const f = sidePanelFit(h, events, beside);
        expect(f.eventRows).toBeLessThanOrEqual(Math.min(6, events));
        expect(f.tileRows).toBeLessThanOrEqual(Math.ceil(beside / 2));
        const used = 32 + FRAME.head + Math.max(1, f.eventRows) * FRAME.eventRow + FRAME.link + 2 * FRAME.gap + (f.tileRows ? FRAME.head + FRAME.gap + f.tileRows * (FRAME.tile + FRAME.gap) - FRAME.gap : 0);
        if (f.eventRows > 0 || f.tileRows > 0) expect(used, `h ${h}, ${events} events, ${beside} beside`).toBeLessThanOrEqual(h);
      }
    }
    expect(sidePanelFit(926, 40, 62)).toEqual({ eventRows: 6, tileRows: 4 });
    expect(sidePanelFit(240, 40, 62).tileRows).toBe(0);
  });

  test('the laptop strip and the phone rows hold what their height allows, and nothing in no room', () => {
    expect(stripFit(656, 62)).toBe(5);
    expect(stripFit(656, 2)).toBe(2);
    expect(stripFit(100, 62)).toBe(0);
    expect(phoneBesideRows(660, 219, true, 62)).toBeGreaterThanOrEqual(1);
    expect(phoneBesideRows(660, 219, true, 1)).toBe(1);
    expect(phoneBesideRows(380, 219, true, 62)).toBe(0);
    expect(phoneBesideRows(660, 219, true, 0)).toBe(0);
  });
});

test.describe('WALL-ROOMS-2630: the neighbours prefer the same room before the same floor', () => {
  const c = (id: string, room_id: string | null, floor: string, area_id: string | null = null) => ({ id, name: id, room_id, area_id, floor_ids: [floor] }) as unknown as Parameters<typeof besideCameras>[1];
  test('the room of the server comes first, then the floor, then the rest; a camera without a room keeps the floor rule', () => {
    const cams = [c('a', 'lobby', 'f1'), c('b', 'yard', 'f1'), c('d', 'lobby', 'f2'), c('e', null, 'f1'), c('g', 'yard', 'f2')];
    expect(besideCameras(cams, cams[0]).map((x) => x.id)).toEqual(['d', 'b', 'e', 'g']);
    expect(besideKind(cams, cams[0])).toBe('area');
    expect(besideCameras(cams, cams[3]).map((x) => x.id)).toEqual(['a', 'b', 'd', 'g']);
    expect(besideKind(cams, cams[3])).toBe('floor');
    // the area of a camera without a recorder still counts as its room
    const alone = [c('s1', null, 'f9', 'gate'), c('s2', null, 'f8', 'gate'), c('s3', null, 'f9')];
    expect(besideCameras(alone, alone[0]).map((x) => x.id)).toEqual(['s2', 's3']);
    expect(besideKind(alone, alone[0])).toBe('area');
  });
});

test.describe('step 4: a tall window in the laptop form stacks the neighbours under the timeline', () => {
  test('a tablet held upright: rows of tiles across the width; a laptop, a tablet on its side and a desktop keep the strip', () => {
    // 820 x 1180 (the frame about 764 x 940): beside the strip the picture would be 544 x 306 with 540 px empty under it
    expect(stackedBeside(764, 940, true, 62)).toEqual({ cols: 3, rows: 3 });
    expect(stackedBeside(764, 940, true, 2)).toEqual({ cols: 3, rows: 1 });
    expect(stackedBeside(764, 940, true, 0)).toBeNull();
    // 1024 x 768, 1366 x 768, 1440 x 900: the picture is as tall as the room - the strip stays
    expect(stackedBeside(950, 540, true, 62)).toBeNull();
    expect(stackedBeside(1290, 540, true, 62)).toBeNull();
    expect(stackedBeside(1290, 660, true, 62)).toBeNull();
    // a camera without a recorder has no timeline: the same rule on the taller room
    expect(stackedBeside(764, 940, false, 62)).not.toBeNull();
    expect(stackedBeside(0, 0, true, 5)).toBeNull();
    // the rows always fit under the picture and the timeline
    for (const [w, h] of [[764, 940], [700, 1000], [900, 1300], [800, 760]]) {
      const s = stackedBeside(w, h, true, 62);
      if (!s) continue;
      const pic = pictureBox(w, h - (FRAME.timeline + FRAME.gap) - stackedReserve(s.rows));
      expect(pic.h + FRAME.timeline + FRAME.gap + stackedReserve(s.rows), `${w}x${h}`).toBeLessThanOrEqual(h);
      expect(pic.w, `${w}x${h}: the picture keeps most of the width`).toBeGreaterThanOrEqual(w * 0.6);
    }
  });
});

test.describe('step 4: previous / next by the keyboard', () => {
  test('the arrows follow the page direction, Page Down / Page Up are next / previous, nothing else is a step', () => {
    expect([cameraKeyStep('ArrowLeft', true), cameraKeyStep('ArrowRight', true)]).toEqual([1, -1]);
    expect([cameraKeyStep('ArrowLeft', false), cameraKeyStep('ArrowRight', false)]).toEqual([-1, 1]);
    for (const rtl of [true, false]) expect([cameraKeyStep('PageDown', rtl), cameraKeyStep('PageUp', rtl)]).toEqual([1, -1]);
    for (const k of ['Home', 'End', 'ArrowUp', 'ArrowDown', 'Enter', ' ', 'a', 'Escape', 'Tab']) expect(cameraKeyStep(k, true), k).toBe(0);
  });

  test('a field, a choice, the timeline, the drawer, a menu or a dialog keeps the arrows to itself', () => {
    const el = (tag: string, role: string | null = null, editable = false) => ({ tag, role, editable });
    for (const tag of ['input', 'SELECT', 'textarea', 'sw-dialog', 'sw-player-pop', 'sw-drawer', 'sw-segmented', 'sw-timeline', 'sw-dropdown', 'sw-cast-picker', 'video']) expect(ownsArrowKeys(el(tag)), tag).toBe(true);
    for (const role of ['listbox', 'radiogroup', 'slider', 'tablist', 'menu', 'dialog', 'grid', 'tree']) expect(ownsArrowKeys(el('div', role)), role).toBe(true);
    expect(ownsArrowKeys(el('div', null, true))).toBe(true);
    for (const tag of ['button', 'div', 'live-camera', 'sw-page', 'sw-camera-tile', 'body', 'a']) expect(ownsArrowKeys(el(tag)), tag).toBe(false);
    expect(ownsArrowKeys(el('div', 'toolbar'))).toBe(false);
    expect(ownsArrowKeys(el('div', 'group'))).toBe(false);
  });
});

test.describe('"הוסף מצלמה" in the user menu (owner decision 1)', () => {
  const has = (...p: string[]) => (x: string) => p.includes(x);

  test('only a user holding both sources.configure and system.configure, and only with an installation behind the app', () => {
    expect(mayAddCamera(true, has('sources.configure', 'system.configure'))).toBe(true);
    expect(mayAddCamera(true, has('sources.configure'))).toBe(false);
    expect(mayAddCamera(true, has('system.configure'))).toBe(false);
    expect(mayAddCamera(true, has('video.live', 'events.read'))).toBe(false);
    expect(mayAddCamera(false, has('sources.configure', 'system.configure'))).toBe(false);
  });
});
