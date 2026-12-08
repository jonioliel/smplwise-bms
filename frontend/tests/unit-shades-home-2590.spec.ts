import { test, expect } from '@playwright/test';
import { adaptOverview, type Overview } from '../src/home/home-api';
import {
  IDLE, MARK_TTL_MS, MOVE_MAX_MS, SETTLE_MS, addFav, confirmWords, ctxButton, dragValue, drawGeom, moveCmd, phaseOf, removeFav, renameFav, shownTarget,
  snap, statusOf, step, type ShadeEvent, type ShadeLike, type ShadeUi,
} from '../src/home/home-shades-logic';

// SHADES-HOME-2590: the shade card of the home interface (owner-approved mockup 2026-12-08; decisions 3, 4, 7, 8). Pure rules in Node:
// the card's state machine (idle -> target marked -> confirm -> moving -> stop / arrived), the one button, the words, tilt availability,
// favourite positions, the drawing's geometry. The drawn screen is in shades-home-2590.spec.ts.

const S = (o: Partial<ShadeLike> = {}): ShadeLike => ({ pos: 70, state: 'open', moving: false, can: true, ok: true, hasPos: true, hasTilt: false, tilt: null, favs: [], ...o });
const T0 = 1_000_000;

function run(s: ShadeLike, evs: ShadeEvent[], ui: ShadeUi = IDLE, now = T0) {
  const cmds: string[] = [];
  for (const ev of evs) {
    const r = step(ui, s, ev, now);
    ui = r.ui;
    cmds.push(...r.cmds.map((c) => `${c.action}${Object.keys(c.args).length ? ' ' + JSON.stringify(c.args) : ''}`));
  }
  return { ui, cmds };
}

test.describe('the card state machine (owner decision 4: a drag only marks, the confirm moves)', () => {
  test('idle -> target marked -> confirm -> moving -> arrived', () => {
    const s = S();
    expect(phaseOf(IDLE, s)).toBe('idle');
    let r = run(s, [{ t: 'mark', v: 85 }]);
    expect(r.cmds).toEqual([]); // nothing moves while dragging
    expect(phaseOf(r.ui, s)).toBe('marked');
    expect(shownTarget(r.ui, s)).toBe(85);
    r = run(s, [{ t: 'confirm' }], r.ui);
    expect(r.cmds).toEqual(['cover.set_cover_position {"position":85}']);
    expect(phaseOf(r.ui, s)).toBe('moving');
    expect(r.ui).toMatchObject({ draft: null, target: 85, since: T0 });
    // the shade reports it is moving, then where it stopped
    const moving = S({ pos: 78, moving: true, state: 'opening' });
    expect(run(moving, [{ t: 'sync' }], r.ui, T0 + 3000).ui.target).toBe(85);
    expect(shownTarget(r.ui, moving)).toBe(85);
    const there = S({ pos: 84, moving: false });
    const done = run(there, [{ t: 'sync' }], r.ui, T0 + 6000);
    expect(done.ui.target).toBeNull();
    expect(phaseOf(done.ui, there)).toBe('idle');
  });

  test('stop while moving sends stop at once and drops the target', () => {
    const r1 = run(S(), [{ t: 'mark', v: 15 }, { t: 'confirm' }]);
    const r2 = run(S({ pos: 50, moving: true, state: 'closing' }), [{ t: 'stop' }], r1.ui);
    expect(r2.cmds).toEqual(['cover.stop_cover']);
    expect(r2.ui.target).toBeNull();
    // a movement started elsewhere (the shade reports it moves, no target here) is stopped by the same button
    const other = S({ moving: true, state: 'opening' });
    expect(phaseOf(IDLE, other)).toBe('moving');
    expect(ctxButton(IDLE, other)).toMatchObject({ icon: 'stop', strong: false });
    expect(run(other, [{ t: 'ctx' }]).cmds).toEqual(['cover.stop_cover']);
  });

  test('the one button: open / close -> confirm -> stop', () => {
    const open = S({ pos: 70 });
    expect(ctxButton(IDLE, open)).toMatchObject({ icon: 'down', strong: false }); // open -> offers close
    expect(ctxButton(IDLE, S({ pos: 0, state: 'closed' }))).toMatchObject({ icon: 'up' });
    let r = run(open, [{ t: 'ctx' }]);
    expect(r.cmds).toEqual([]); // the first press only marks the other end
    expect(r.ui.draft).toBe(0);
    expect(ctxButton(r.ui, open)).toMatchObject({ icon: 'check', strong: true });
    r = run(open, [{ t: 'ctx' }], r.ui);
    expect(r.cmds).toEqual(['cover.close_cover']); // an end is open / close, not a position
    expect(ctxButton(r.ui, open)).toMatchObject({ icon: 'stop' });
    r = run(open, [{ t: 'ctx' }], r.ui);
    expect(r.cmds).toEqual(['cover.stop_cover']);
    expect(phaseOf(r.ui, open)).toBe('idle');
  });

  test('dragging during a movement stops it and marks a new target for confirmation', () => {
    const r1 = run(S(), [{ t: 'mark', v: 20 }, { t: 'confirm' }]);
    const r2 = run(S({ pos: 50, moving: true, state: 'closing' }), [{ t: 'mark', v: 60 }], r1.ui);
    expect(r2.cmds).toEqual(['cover.stop_cover']);
    expect(r2.ui).toMatchObject({ draft: 60, target: null });
  });

  test('an unconfirmed mark expires; cancel drops it; dragging back to the current position is no mark', () => {
    const marked = run(S(), [{ t: 'mark', v: 40 }]).ui;
    expect(run(S(), [{ t: 'expire' }], marked).ui.draft).toBeNull();
    expect(run(S(), [{ t: 'cancel' }], marked).ui.draft).toBeNull();
    expect(run(S({ pos: 70 }), [{ t: 'mark', v: 70 }]).ui.draft).toBeNull();
    expect(MARK_TTL_MS).toBe(8000); // the mockup's 8 seconds
    // an expiry while moving changes nothing
    const moving = run(S(), [{ t: 'mark', v: 40 }, { t: 'confirm' }]).ui;
    expect(run(S({ moving: true }), [{ t: 'expire' }], moving).ui).toEqual(moving);
  });

  test('a movement that never starts or never arrives stops being shown', () => {
    const ui = run(S(), [{ t: 'mark', v: 40 }, { t: 'confirm' }]).ui;
    // still within the settle time: the shade may not have reported "moving" yet
    expect(run(S(), [{ t: 'sync' }], ui, T0 + SETTLE_MS - 1).ui.target).toBe(40);
    expect(run(S(), [{ t: 'sync' }], ui, T0 + SETTLE_MS + 1).ui.target).toBeNull();
    expect(run(S({ moving: true }), [{ t: 'sync' }], ui, T0 + MOVE_MAX_MS - 1).ui.target).toBe(40);
    expect(run(S({ moving: true }), [{ t: 'sync' }], ui, T0 + MOVE_MAX_MS + 1).ui.target).toBeNull();
  });

  test('a person who cannot control the shade sends nothing (stop included); an unavailable shade neither', () => {
    for (const s of [S({ can: false }), S({ ok: false })]) {
      const r = run(s, [{ t: 'mark', v: 30 }, { t: 'ctx' }, { t: 'confirm' }, { t: 'markTilt', v: 20 }, { t: 'stop' }]);
      expect(r.cmds).toEqual([]);
      expect(r.ui.draft).toBeNull();
    }
  });

  test('a shade without a position: no slider mark, the button still opens / closes with a confirm', () => {
    const gate = S({ pos: 0, state: 'closed', hasPos: false });
    expect(run(gate, [{ t: 'mark', v: 40 }]).ui.draft).toBeNull();
    let r = run(gate, [{ t: 'ctx' }]);
    expect(r.ui.draft).toBe(100);
    expect(statusOf(r.ui, gate, true).text).toBe('לפתוח? לחצו לאישור');
    r = run(gate, [{ t: 'ctx' }], r.ui);
    expect(r.cmds).toEqual(['cover.open_cover']);
    // arrival of a positionless cover is its state
    expect(run(S({ pos: 100, state: 'open', hasPos: false }), [{ t: 'sync' }], r.ui, T0 + 2000).ui.target).toBeNull();
    expect(run(S({ pos: 0, state: 'closed', hasPos: false }), [{ t: 'sync' }], r.ui, T0 + 2000).ui.target).toBe(100);
  });
});

test.describe('tilt (where the cover supports it)', () => {
  test('tilt is marked and confirmed with its own command; a cover without tilt ignores it', () => {
    const slats = S({ hasTilt: true, tilt: 40 });
    let r = run(slats, [{ t: 'markTilt', v: 80 }]);
    expect(r.cmds).toEqual([]);
    expect(phaseOf(r.ui, slats)).toBe('marked');
    expect(statusOf(r.ui, slats, true).text).toBe('הטיה חדשה, ממתין לאישור');
    r = run(slats, [{ t: 'mark', v: 30 }], r.ui);
    expect(confirmWords(r.ui, slats)).toBe('30% · הטיה 80%');
    r = run(slats, [{ t: 'confirm' }], r.ui);
    expect(r.cmds).toEqual(['cover.set_cover_position {"position":30}', 'cover.set_cover_tilt_position {"tilt_position":80}']);
    // tilt alone: no movement target
    const t = run(slats, [{ t: 'markTilt', v: 10 }, { t: 'confirm' }]);
    expect(t.cmds).toEqual(['cover.set_cover_tilt_position {"tilt_position":10}']);
    expect(t.ui.target).toBeNull();
    // the same tilt as now is no mark; no tilt support -> nothing
    expect(run(slats, [{ t: 'markTilt', v: 40 }]).ui.tiltDraft).toBeNull();
    expect(run(S({ hasTilt: false }), [{ t: 'markTilt', v: 50 }]).ui.tiltDraft).toBeNull();
  });

  test('the overview adapter: tilt, kind, slider and favourites from the server; an older server gets safe defaults', () => {
    const cover = (id: string, extra: Record<string, unknown>) => ({
      entity_id: `cover.${id}`, name: id, domain: 'cover', state: 'open', available: true, active: true, can_control: true, position: 60, moving: false, ...extra,
    });
    const ov = {
      floors: [],
      rooms: [{
        id: 'r1', name: 'r1', floor_id: 'g', temperature: null, open_count: 0, can_bulk: true, lights: [], switches: [], climate: [], locks: [],
        shades: [
          cover('a', { tilt: 30, kind: 'roller', has_position: true, has_tilt: true, favourites: [{ v: 20 }, { v: 85, n: 'בוקר' }] }),
          cover('b', { position: null, state: 'closed', tilt: null, kind: 'gate', has_position: false, has_tilt: false, favourites: [] }),
          cover('c', { kind: 'window', has_position: true, has_tilt: false, tilt: null, favourites: [] }),
          cover('old', {}), // a server before 2.59
          cover('old2', { position: null, state: 'closed' }),
        ],
      }],
      can_bulk: true, modules: ['shades'], policy: {}, weather: null,
    } as unknown as Overview;
    const sh = adaptOverview(ov, []).rooms[0].shades;
    expect(sh.map((s) => [s.id, s.kind, s.hasPos, s.hasTilt, s.tilt, s.pos, s.favs.length])).toEqual([
      ['cover.a', 'roller', true, true, 30, 60, 2], ['cover.b', 'gate', false, false, null, 0, 0], ['cover.c', 'window', true, false, null, 60, 0],
      ['cover.old', 'roller', true, false, null, 60, 0], ['cover.old2', 'roller', false, false, null, 0, 0],
    ]);
  });
});

test.describe('words, favourites, drawing', () => {
  test('status words: the card without numbers, the panel with the arrow', () => {
    expect(statusOf(IDLE, S({ pos: 0 }), false).text).toBe('סגור');
    expect(statusOf(IDLE, S({ pos: 100 }), false).text).toBe('פתוח');
    expect(statusOf(IDLE, S({ pos: 45 }), false).text).toBe('פתוח 45%');
    expect(statusOf(IDLE, S({ ok: false }), false).text).toBe('לא זמין כרגע');
    expect(statusOf(IDLE, S({ pos: null }), false).text).toBe('מצב לא ידוע');
    const marked = run(S(), [{ t: 'mark', v: 85 }]).ui;
    expect(statusOf(marked, S(), false)).toEqual({ text: 'ממתין לאישור', arrow: null });
    expect(statusOf(marked, S(), true)).toEqual({ text: 'ממתין לאישור:', arrow: [70, 85] });
    const moving = run(S(), [{ t: 'mark', v: 15 }, { t: 'confirm' }]).ui;
    expect(statusOf(moving, S({ pos: 50, moving: true, state: 'closing' }), true)).toEqual({ text: 'נסגר ·', arrow: [50, 15] });
    expect(statusOf(moving, S({ pos: 50, moving: true, state: 'closing' }), false)).toEqual({ text: 'נסגר', arrow: null });
    expect(statusOf(IDLE, S({ pos: 20, moving: true, state: 'opening' }), true).text).toBe('נפתח');
  });

  test('ends are open / close; the slider snaps to a favourite near it', () => {
    expect(moveCmd(100).action).toBe('cover.open_cover');
    expect(moveCmd(0).action).toBe('cover.close_cover');
    expect(moveCmd(37)).toEqual({ action: 'cover.set_cover_position', args: { position: 37 } });
    const favs = [{ v: 47 }, { v: 85 }];
    expect(snap(45, favs)).toBe(47);
    expect(snap(50, favs)).toBe(47);
    expect(snap(55, favs)).toBe(55);
    expect(snap(140, favs)).toBe(100);
  });

  test('favourite positions (owner decision 7): the percent only, sorted, up to 4, a name added when editing', () => {
    let f = addFav([], 50)!;
    f = addFav(f, 20)!;
    expect(f).toEqual([{ v: 20 }, { v: 50 }]);
    expect(addFav(f, 50)).toBeNull(); // the same position twice
    f = addFav(addFav(f, 85)!, 100)!;
    expect(f.map((x) => x.v)).toEqual([20, 50, 85, 100]);
    expect(addFav(f, 60)).toBeNull(); // the fifth
    expect(renameFav(f, 2, '  בוקר   טוב ')[2]).toEqual({ v: 85, n: 'בוקר טוב' });
    expect(renameFav(f, 2, '   ')[2]).toEqual({ v: 85 });
    expect(renameFav(f, 0, 'x'.repeat(40))[0].n).toHaveLength(24);
    expect(removeFav(f, 0).map((x) => x.v)).toEqual([50, 85, 100]);
  });

  test('the drawing: a roller drops from the top, a window and a gate slide; the big drawing drags along its own axis', () => {
    expect(drawGeom('roller', 100, 0)).toMatchObject({ hgt: 0, slats: 0 });
    expect(drawGeom('roller', 0, 0)).toMatchObject({ hgt: 62, slats: 9 });
    expect(drawGeom('roller', 0, 100).slat).toBeLessThan(drawGeom('roller', 0, 0).slat); // tilted slats let light through
    expect(drawGeom('window', 0, 0).x).toBeLessThan(drawGeom('window', 100, 0).x);
    expect(drawGeom('gate', 100, 0).x).toBeCloseTo(54);
    expect(dragValue('roller', 0.5, 0.22)).toBe(100);
    expect(dragValue('roller', 0.5, 0.84)).toBe(0);
    expect(dragValue('window', 0.3, 0.9)).toBe(0);
    expect(dragValue('gate', 0.7, 0.1)).toBe(100);
  });
});
