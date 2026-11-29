import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { demoRooms } from '../src/fixtures/demo';
import { demoSceneInput } from '../src/fixtures/demo-3d';
import { buildScene, type SceneDescription, type SceneZone } from '../src/map/scene-builder';
import { controlSceneInput } from '../src/map/skin-control';
import { DEFAULT_BAKE_SETTING, isoCamera, isoProject, slotName, stillDescription, type StillRenderer } from '../src/map/still-bake';
import { runBake, type BakeUpload } from '../src/map/bake-runner';
import { capFloors } from '../src/xsection/xs-mini-model';
import { presenceCounts, presenceLine, presenceOf } from '../src/home/home-presence-state';
import { newEventDefault } from '../src/home/home-calendar-defaults';
import { leavePrompt, unsavedOnLeave } from '../src/screens/plan-editor-leave';
import type { PresenceHome } from '../src/home/home-p2-api';

// FIX-MH5-2573 - the fifth deep review of maps and the home interface (docs/review/DEEP-REVIEW-2573-MAPS-HOME.md), node only:
//   MH5-02 the floor home-link dialog never saves on rows it did not read; MH5-04 a failed lease renewal does not end a bake, the renderer
//   is released on every way out; MH5-05 a failed still / mask is tried again and a failed mask is said; MH5-06 an alarming floor is never
//   cut from the building-section widget; MH5-07 the plan editor's leave guard; MH5-08 the stairs undo note; MH5-10 "who is home" unknown;
//   MH5-11 the calendar's default hour, request id and queued reload, the speaker group's re-read.
//   npx playwright test -c playwright.unit.config.ts tests/unit-fix-mh5-2573.spec.ts

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src');
const read = (f: string) => fs.readFileSync(path.join(SRC, f), 'utf8');

// ---------------------------------------------------------------- MH5-04 the bake job

const input = demoSceneInput('f0')!;
const zones: SceneZone[] = demoRooms('f0').map((r, i) => ({ id: `z${i}`, name: `חדר ${i}`, polygon: [{ x: r.x, y: r.y }, { x: r.x + r.w, y: r.y }, { x: r.x + r.w, y: r.y + r.h }, { x: r.x, y: r.y + r.h }], level_id: 'L0' }));
const base = { ...input, zones };
const off = (): SceneDescription => buildScene(controlSceneInput(base, 'all_off'));
const on = (): SceneDescription => buildScene(controlSceneInput(base, 'all_on'));

class FakeRenderer implements StillRenderer {
  readonly recipe = 'still-q2.1';
  readonly quality = 2;
  disposed = 0;
  async render(describe: (v: 'off' | 'on') => SceneDescription, req: { levelId: string; preset: string; style: string; band: string; variant: 'off' | 'on'; width: number; height: number }) {
    const key = `${req.levelId}/${req.preset}/${req.style}/${req.band}/${req.variant}`;
    return { blob: new Blob([key], { type: 'image/webp' }), project: isoProject(isoCamera(stillDescription(describe('off'), req.levelId, 'off'), req.width, req.height)), renderer: 'fake', ms: 1 };
  }
  dispose() {
    this.disposed++;
  }
}

function deps(over: Partial<Parameters<typeof runBake>[0]> = {}) {
  const uploads: BakeUpload[] = [];
  let t = 0;
  const d: Parameters<typeof runBake>[0] = {
    bakeKey: 'k'.repeat(64), levels: ['L0'], setting: { ...DEFAULT_BAKE_SETTING, styles: ['light'], bands: ['day', 'night'], size: '1280x800' },
    describe: (v) => (v === 'on' ? on() : off()), live: buildScene(base), renderer: new FakeRenderer(),
    upload: async (u) => { uploads.push(u); }, encodePng: async (w, h) => new Blob([`png ${w}x${h}`], { type: 'image/png' }), yieldNow: async () => undefined,
    lightmap: { samples: 8, maxSide: 64 }, now: () => (t += 300_000), heartbeatMs: 240_000, ...over,
  };
  return { d, uploads };
}

test.describe('MH5-04 a bake job and its lease', () => {
  test('one failed renewal (a network blip) does not end the job: every slot is still drawn and uploaded', async () => {
    let beats = 0;
    const r = deps({ heartbeat: async () => { if (++beats === 1) throw new Error('network'); }, leaseLost: () => false });
    const out = await runBake(r.d);
    expect(out.cancelled).toBe(false);
    expect(out.failed).toEqual([]);
    expect(out.leaseLost).toBeUndefined();
    expect(r.uploads.map((u) => slotName(u.slot))).toEqual(['still/L0/iso/light/day/off', 'mask/L0/iso', 'still/L0/iso/light/day/on', 'still/L0/iso/light/night/off', 'still/L0/iso/light/night/on', 'lightmap/L0']);
    expect(beats).toBeGreaterThan(1); // tried again at the next slot
    expect((r.d.renderer as FakeRenderer).disposed).toBe(1);
  });

  test('the server saying the lease is someone else\'s stops the job, keeps what was uploaded, releases the renderer', async () => {
    const r = deps({ heartbeat: async () => { throw new Error('דפדפן אחר מכין כעת את התמונות של הקומה.'); }, leaseLost: () => true });
    const out = await runBake(r.d);
    expect(out.cancelled).toBe(true);
    expect(out.leaseLost).toBe('דפדפן אחר מכין כעת את התמונות של הקומה.');
    expect(r.uploads.length).toBe(1);
    expect((r.d.renderer as FakeRenderer).disposed).toBe(1);
  });

  test('a throw out of the job (an upload that rejects outside a slot) still releases the WebGL context', async () => {
    const fr = new FakeRenderer();
    const r = deps({ renderer: fr, levels: ['L0'], heartbeat: async () => { throw new Error('boom'); }, leaseLost: (e) => { throw e; } });
    await expect(runBake(r.d)).rejects.toThrow('boom');
    expect(fr.disposed).toBe(1);
  });

  test('the floor bake reports a lost lease and does not close a request that is no longer its own', () => {
    const src = read('screens/floor-stills.ts');
    expect(src).toContain('leaseLost: (err) => err instanceof ApiError && (err.status === 404 || err.status === 409)');
    expect(src).toMatch(/if \(outcome\.leaseLost\) \{\s*open = null;/);
  });
});

// ---------------------------------------------------------------- MH5-05 the prepared still

test('MH5-05 a failed still is tried again (per URL, after a delay) and a failed mask is not cached and is said', () => {
  const src = read('map/sw-plan-stills.ts');
  expect(src).not.toMatch(/@state\(\) private failed = false/);
  expect(src).toContain('if (this.failedUrl === base.url)');
  expect(src).toMatch(/pictureFailed\(url: string\)[\s\S]*?setTimeout\(\(\) => \{ if \(this\.failedUrl === url\) this\.failedUrl = null; \}, STILL_RETRY_MS\)/);
  expect(src).toMatch(/if \(m === null && maskCache\.get\(url\) === p\) maskCache\.delete\(url\)/);
  expect(src).toMatch(/this\.maskFailed \? html`<div class="live-off" role="status" data-stills-live-off>/);
});

// ---------------------------------------------------------------- MH5-06 the building-section widget

test('MH5-06 a floor in alarm takes the place of a quiet floor under the cap (top first, order kept)', () => {
  const floors = Array.from({ length: 12 }, (_, i) => ({ id: `f${11 - i}`, alarm: false, fire: false }));
  floors[11].alarm = true; // the lowest floor (the parking) is in alarm
  const shown = capFloors(floors, 5);
  expect(shown.map((f) => f.id)).toEqual(['f11', 'f10', 'f9', 'f8', 'f0']);
  expect(capFloors(floors.slice(0, 4), 5).length).toBe(4);
  const fire = floors.map((f, i) => ({ ...f, alarm: false, fire: i >= 6 })); // more alarming floors than slots: the alarming ones
  expect(capFloors(fire, 3).every((f) => f.fire)).toBe(true);
  const w = read('xsection/xs-mini-widget.ts');
  expect(w).toMatch(/it\.size === 's'\s*\?\s*t\.alarms \?/); // the small size says the alarm too
  expect(w).toContain('data-xs-mini-more-alarm');
});

// ---------------------------------------------------------------- MH5-10 who is home

test('MH5-10 unknown is not "not home", and "nobody is home" needs every exit recorded', () => {
  const person = (name: string, home: boolean | null, me = false) => ({ user_id: name, name, me, home, at: null });
  const d = (people: ReturnType<typeof person>[], hidden = false): PresenceHome => ({ enabled: true, me_hidden: hidden, people });
  expect(presenceOf({ home: null })).toBeNull();
  expect(presenceOf({ home: undefined })).toBe(false); // an older server
  expect(presenceLine(d([person('a', false), person('b', null)]))).toBe('unknown');
  expect(presenceLine(d([person('a', false), person('b', false)]))).toBe('nobody');
  expect(presenceLine(d([person('a', true), person('b', null)]))).toBe('home');
  expect(presenceLine(d([]))).toBe('nodata');
  expect(presenceCounts(d([person('me', true, true), person('b', null), person('c', false)], true))).toEqual({ home: 0, away: 1, unknown: 1 });
  const src = read('home/home-presence.ts');
  expect(src).toContain("k === null ? tr('לא ידוע') : tr('לא בבית')");
  expect(src).toContain("tr('דיווח אחרון ')");
});

// ---------------------------------------------------------------- MH5-11 calendar and media

test('MH5-11 the new event never opens on an hour that has passed', () => {
  expect(newEventDefault(9 * 60 + 10)).toEqual({ plusDays: 0, from: 10 * 60 }); // 09:10 -> 10:00
  expect(newEventDefault(22 * 60 + 20)).toEqual({ plusDays: 0, from: 23 * 60 }); // 22:20 -> 23:00-24:00 today
  expect(newEventDefault(22 * 60 + 50)).toEqual({ plusDays: 1, from: 18 * 60 }); // 22:50 -> tomorrow 18:00 (was 22:00 today)
  expect(newEventDefault(23 * 60 + 55)).toEqual({ plusDays: 1, from: 18 * 60 });
  for (let m = 0; m < 24 * 60; m += 7) {
    const x = newEventDefault(m);
    if (!x.plusDays) expect(x.from).toBeGreaterThan(m);
  }
});

test('MH5-11 a new event carries the draft\'s request id; a forced reload during a read is queued; the group change re-reads', () => {
  const cal = read('home/home-calendar.ts');
  expect(cal).toMatch(/rid: commandId\(\) \};\s*ovlOpen\(h, 'calNew'\)/);
  expect(cal).toContain("client_request_id: rid })");
  expect(cal).toMatch(/if \(has\('calendar'\) && st\.loading && force\) st\.again = true;/);
  expect(cal).toMatch(/if \(st\.again\) \{\s*st\.again = false;\s*load\(h, true\);/);
  expect(cal).not.toContain('Math.min(22 * 60, Math.ceil((h.now.getHours()');
  const media = read('home/home-p3-media.ts');
  const run = media.slice(media.indexOf('async function runGroup('));
  expect(run).toMatch(/\} finally \{\s*if \(reread\) window\.setTimeout\(\(\) => void p\.loadMedia\(false\), 1500\);/);
  expect(run).toContain("tr('נשלחה בקשה לנגן יחד ב-{n} חדרים'");
  expect(run).not.toContain("tr('חדרים מנגנים יחד')");
});

// ---------------------------------------------------------------- MH5-02 home-link dialog

test('MH5-02 the home-link dialog: no save on rows that were not read, re-seeded when they arrive, the list only when changed', () => {
  const src = read('xsection/sw-floor-home-link.ts');
  expect(src).toMatch(/\(!this\.seededWithRows && this\.links !== null\)/);
  expect(src).toMatch(/private get rowsUnknown\(\): boolean \{\s*return !this\.demo && this\.links === null;/);
  expect(src).toMatch(/if \(this\.rowsUnknown\) \{[\s\S]*?data-home-links-unknown[\s\S]*?data-home-links-retry/);
  const save = src.slice(src.indexOf('private async save()'));
  expect(save).not.toContain('ha_floor_ids: this.haFloors, areas: this.modes');
  expect(save).toMatch(/if \(changed\) \{\s*body\.ha_floor_ids = this\.haFloors;\s*if \(!this\.haFloors\.length\) body\.clear_ha_floors = true;/);
});

// ---------------------------------------------------------------- MH5-07 / MH5-08 plan editor

test('MH5-07 the plan editor asks before the tab closes with anything unsaved and keeps a failed leave save', () => {
  expect(unsavedOnLeave({ hasUnsaved: false }, null, 0)).toBe(false);
  expect(unsavedOnLeave({ hasUnsaved: true }, null, 0)).toBe(true);
  expect(unsavedOnLeave({ hasUnsaved: false }, [[0, 0]], 0)).toBe(true); // a wall being drawn
  expect(unsavedOnLeave({ hasUnsaved: false }, [], 2)).toBe(true); // pin moves not saved
  let dirty = true;
  const h = leavePrompt(() => dirty);
  const ev = { prevented: false, returnValue: 'x', preventDefault() { this.prevented = true; } };
  h(ev as unknown as BeforeUnloadEvent);
  expect(ev.prevented).toBe(true);
  dirty = false;
  const ev2 = { prevented: false, returnValue: 'x', preventDefault() { this.prevented = true; } };
  h(ev2 as unknown as BeforeUnloadEvent);
  expect(ev2.prevented).toBe(false);
  const ed = read('screens/explore-plan-editor.ts');
  expect(ed).toContain("window.addEventListener('beforeunload', this.onBeforeUnload);");
  expect(ed).toContain("window.removeEventListener('beforeunload', this.onBeforeUnload);");
  expect(ed).toContain('void flushOnLeave(this.studio, this.bundle?.floorId ?? null);');
  expect(ed).toMatch(/const f = takeLeaveFailure\(\);\s*if \(f && this\.isConnected\) this\.error = f\.text;/);
  expect(read('map/studio-controller.ts')).toMatch(/get hasUnsaved\(\): boolean \{\s*return this\.dirty \|\| this\.inflight !== null;/);
});

test('MH5-08 an undo of a cross-floor stairs removal says the other floor\'s copy is not back', () => {
  const ed = read('screens/explore-plan-editor.ts');
  expect(ed).toMatch(/this\.twinsDropped\.set\(id, other\);[^\n]*\n\s*void this\.dropTwin\(id, other\);/);
  expect(ed).toMatch(/this\.twinsDropped\.set\(t\.id, t\.floorId\);[^\n]*\n\s*void this\.dropTwin\(t\.id, t\.floorId\);/);
  expect(ed).toMatch(/this\.dropOrphanGhost\(\);\s*this\.noteTwinUndo\(\);/);
  expect(ed).toContain("tr('המדרגות חזרו בקומה הזו בלבד; קשר אותן מחדש לקומה השנייה.')");
});
