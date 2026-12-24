import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  clampView,
  clampZoom,
  doubleTapView,
  dragView,
  isZoomed,
  keyView,
  minimapJump,
  minimapRect,
  panBounds,
  rubber,
  wheelZoom,
  zoomAt,
  zoomCentre,
  zoomLabel,
  ZOOM_DOUBLE_TAP,
  ZOOM_IDENTITY,
  ZOOM_MAX,
  type ZoomView,
} from '../src/components/player-zoom';
import { keepAwakePref, setKeepAwakePref, WakeKeeper, wakeSupported, wakeView, WAKE_PREF_KEY, type WakeSentinelLike } from '../src/components/player-wake';
import { pipActive, pipAvailable, togglePip } from '../src/components/player-pip';
import { arrivalFacts, arrivalLabel, arrivalMode, arrivalTone, stillCountdown } from '../src/components/player-arrival';
import { installLangPack } from '../src/i18n/lang-packs';
import { PACK as EN_PACK } from '../src/i18n/lang/en';
import { leavesNoGlobals } from './helpers/page-globals';

// PLAYER-HA2612-2590 (owner decisions 08.12, item 1 of the HA 2026.12 plan; the approved mockup mockup_player_shades_2026-12-08.html):
// the camera player's digital zoom arithmetic (x1..x6, pan bounds with edge resistance, the mini-map frame, the keys), the screen kept on
// while watching (the Screen Wake Lock API: acquire / release / re-acquire on return), picture-in-picture availability, and the
// "how the video arrives" badge in plain words (Hebrew and English) with the technical names only in its explanation panel. Node only:
//   npx playwright test -c playwright.unit.config.ts tests/unit-player-ha2612-2590.spec.ts

const HERE = path.dirname(fileURLToPath(import.meta.url));
const src = (rel: string) => readFileSync(path.join(HERE, '..', 'src', rel), 'utf8');
const W = 1600;
const H = 900;
const close = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(1e-6);

type Doc = { documentElement: { lang: string } };
const g = globalThis as unknown as { document?: Doc };
function withLang<T>(lang: string, fn: () => T): T {
  const prev = g.document;
  g.document = { documentElement: { lang } };
  try {
    return fn();
  } finally {
    if (prev === undefined) delete g.document;
    else g.document = prev;
  }
}

// ------------------------------------------------------------------------------------------------ zoom arithmetic

test.describe('digital zoom', () => {
  test('the level is kept within x1..x6 (owner decision 6); anything not a number is x1', () => {
    expect(ZOOM_MAX).toBe(6);
    expect(clampZoom(0.4)).toBe(1);
    expect(clampZoom(1)).toBe(1);
    expect(clampZoom(3.2)).toBe(3.2);
    expect(clampZoom(6)).toBe(6);
    expect(clampZoom(9)).toBe(6);
    expect(clampZoom(Number.NaN)).toBe(1);
    expect(clampZoom(Number.POSITIVE_INFINITY)).toBe(1);
    expect(wheelZoom(5.9, -2000)).toBe(6); // a long wheel spin never passes x6
    expect(wheelZoom(1.1, 2000)).toBe(1);
    expect(wheelZoom(2, -10)).toBeGreaterThan(2); // up zooms in
    expect(wheelZoom(2, 10)).toBeLessThan(2);
  });

  test('pan bounds: the magnified picture never shows its edge inside the box', () => {
    expect(panBounds(1, W, H)).toEqual({ minX: 0, maxX: 0, minY: 0, maxY: 0 });
    expect(panBounds(2, W, H)).toEqual({ minX: -1600, maxX: 0, minY: -900, maxY: 0 });
    expect(panBounds(10, W, H)).toEqual({ minX: -8000, maxX: 0, minY: -4500, maxY: 0 }); // clamped to x6
    expect(clampView({ z: 2, tx: 50, ty: -2000 }, W, H)).toEqual({ z: 2, tx: 0, ty: -900 });
    expect(clampView({ z: 1, tx: -300, ty: 40 }, W, H)).toEqual({ z: 1, tx: 0, ty: 0 });
  });

  test('zooming at a point keeps that point of the picture under it', () => {
    const v = zoomAt(ZOOM_IDENTITY, 400, 300, 2, W, H);
    expect(v.z).toBe(2);
    // the picture point under (400, 300) before: (400, 300); after: (400 - tx) / z
    close((400 - v.tx) / v.z, 400);
    close((300 - v.ty) / v.z, 300);
    const back = zoomAt(v, 400, 300, 1, W, H);
    expect(back).toEqual({ z: 1, tx: 0, ty: 0 });
    // the corner: zoom at (0, 0) keeps the top-left corner
    expect(zoomAt(ZOOM_IDENTITY, 0, 0, 3, W, H)).toEqual({ z: 3, tx: 0, ty: 0 });
    // the middle
    const c = zoomCentre(ZOOM_IDENTITY, 2, W, H);
    expect(c).toEqual({ z: 2, tx: -800, ty: -450 });
    expect(zoomCentre(c, 50, W, H).z).toBe(6);
  });

  test('a drag past the edge moves only 35 % of the way (edge resistance) and springs back on release', () => {
    expect(rubber(-100, -1600)).toBe(-100);
    expect(rubber(100, -1600)).toBeCloseTo(35);
    expect(rubber(-1700, -1600)).toBeCloseTo(-1635);
    const start: ZoomView = { z: 2, tx: -100, ty: -100 };
    const d = dragView(start, 300, 0, W, H); // 200 px past the left edge
    expect(d.tx).toBeCloseTo(70);
    expect(d.ty).toBe(-100);
    expect(clampView(d, W, H).tx).toBe(0); // released: back inside
    expect(dragView(start, -50, -50, W, H)).toEqual({ z: 2, tx: -150, ty: -150 }); // inside the bounds: follows the finger
  });

  test('the mini-map frame shows the part of the picture on screen; a press in the mini-map centres the view there', () => {
    expect(minimapRect(ZOOM_IDENTITY, W, H)).toEqual({ left: 0, top: 0, width: 100, height: 100 });
    const r = minimapRect({ z: 2, tx: -800, ty: -450 }, W, H);
    expect(r).toEqual({ left: 25, top: 25, width: 50, height: 50 });
    const r4 = minimapRect({ z: 4, tx: -4800, ty: -2700 }, W, H); // the bottom-right quarter of a quarter
    expect(r4).toEqual({ left: 75, top: 75, width: 25, height: 25 });
    // the frame never leaves the map, whatever the view says
    const out = minimapRect({ z: 2, tx: 500, ty: -5000 }, W, H);
    expect(out.left).toBe(0);
    expect(out.top + out.height).toBeCloseTo(100);
    // a jump to the middle of the map = the centre view; to a corner = clamped to that corner
    expect(minimapJump({ z: 2, tx: 0, ty: 0 }, 0.5, 0.5, W, H)).toEqual({ z: 2, tx: -800, ty: -450 });
    expect(minimapJump({ z: 2, tx: 0, ty: 0 }, 1, 1, W, H)).toEqual({ z: 2, tx: -1600, ty: -900 });
    expect(minimapJump({ z: 2, tx: -800, ty: -450 }, -3, 0, W, H)).toEqual({ z: 2, tx: 0, ty: 0 }); // outside the map: its edge
  });

  test('keys: + / - / 0 / Escape / arrows; a key that is not the zoom is left to the page', () => {
    const in1 = keyView('+', ZOOM_IDENTITY, W, H)!;
    expect(in1.z).toBeCloseTo(1.35);
    expect(keyView('=', ZOOM_IDENTITY, W, H)!.z).toBeCloseTo(1.35);
    expect(keyView('-', in1, W, H)!.z).toBeCloseTo(1);
    expect(keyView('0', { z: 3, tx: -100, ty: -100 }, W, H)).toEqual({ z: 1, tx: 0, ty: 0 });
    expect(keyView('Escape', { z: 3, tx: -100, ty: -100 }, W, H)).toEqual({ z: 1, tx: 0, ty: 0 });
    expect(keyView('Escape', ZOOM_IDENTITY, W, H)).toBeNull(); // a whole picture: Escape is the page's (a dialog, a drawer)
    expect(keyView('ArrowLeft', ZOOM_IDENTITY, W, H)).toBeNull(); // arrows pan only while zoomed
    expect(keyView('ArrowLeft', { z: 2, tx: -800, ty: -450 }, W, H)).toEqual({ z: 2, tx: -740, ty: -450 });
    expect(keyView('ArrowDown', { z: 2, tx: -800, ty: -890 }, W, H)).toEqual({ z: 2, tx: -800, ty: -900 }); // clamped
    expect(keyView('a', ZOOM_IDENTITY, W, H)).toBeNull();
    let v: ZoomView = ZOOM_IDENTITY;
    for (let i = 0; i < 20; i++) v = keyView('+', v, W, H)!;
    expect(v.z).toBe(6);
  });

  test('double click / double tap: a whole picture zooms in at the point, a magnified one goes back', () => {
    const v = doubleTapView(ZOOM_IDENTITY, 800, 450, W, H);
    expect(v.z).toBe(ZOOM_DOUBLE_TAP);
    expect(isZoomed(v)).toBe(true);
    expect(doubleTapView(v, 10, 10, W, H)).toEqual({ z: 1, tx: 0, ty: 0 });
    expect(zoomLabel(2.6)).toBe('2.6×');
    expect(zoomLabel(1)).toBe('1.0×');
    expect(zoomLabel(40)).toBe('6.0×');
  });
});

// ------------------------------------------------------------------------------------------------ the screen stays on

class FakeSentinel implements WakeSentinelLike {
  released = false;
  private fns: (() => void)[] = [];
  async release() {
    if (this.released) return;
    this.released = true;
    this.fns.forEach((f) => f());
  }
  addEventListener(_t: 'release', fn: () => void) {
    this.fns.push(fn);
  }
}

function fakes(o: { refuse?: boolean; api?: boolean } = {}) {
  const log: string[] = [];
  const sentinels: FakeSentinel[] = [];
  let vis = 'visible';
  const listeners = new Set<() => void>();
  const nav =
    o.api === false
      ? {}
      : {
          wakeLock: {
            request: async (type: 'screen') => {
              log.push(`request ${type}`);
              if (o.refuse) throw new Error('NotAllowedError');
              const s = new FakeSentinel();
              s.addEventListener('release', () => log.push('released'));
              sentinels.push(s);
              return s;
            },
          },
        };
  const doc = {
    get visibilityState() {
      return vis;
    },
    addEventListener: (_t: 'visibilitychange', fn: () => void) => listeners.add(fn),
    removeEventListener: (_t: 'visibilitychange', fn: () => void) => listeners.delete(fn),
  };
  const setVisible = async (v: boolean) => {
    vis = v ? 'visible' : 'hidden';
    if (!v) for (const s of sentinels) await s.release(); // the browser itself drops the lock of a hidden page
    for (const fn of [...listeners]) fn();
    await new Promise((r) => setTimeout(r, 0));
  };
  return { nav, doc, log, sentinels, listeners, setVisible };
}

test.describe('the screen stays on while watching (owner decision 5)', () => {
  test('playing acquires the lock, stopping releases it; nothing is asked twice', async () => {
    const f = fakes();
    let changes = 0;
    const k = new WakeKeeper(f.nav, f.doc, () => (changes += 1));
    k.attach();
    expect(k.supported).toBe(true);
    await k.set(true);
    expect(f.log).toEqual(['request screen']);
    expect(k.held).toBe(true);
    await k.set(true);
    expect(f.log).toEqual(['request screen']);
    await k.set(false);
    expect(f.log).toEqual(['request screen', 'released']);
    expect(k.held).toBe(false);
    expect(changes).toBeGreaterThan(0);
  });

  test('a hidden page loses the lock; it is asked again when the page shows and the video still plays; leaving the camera releases it', async () => {
    const f = fakes();
    const k = new WakeKeeper(f.nav, f.doc);
    k.attach();
    await k.set(true);
    await f.setVisible(false);
    expect(k.held).toBe(false);
    expect(f.log).toEqual(['request screen', 'released']);
    await f.setVisible(true);
    expect(f.log).toEqual(['request screen', 'released', 'request screen']);
    expect(k.held).toBe(true);
    k.detach();
    await new Promise((r) => setTimeout(r, 0));
    expect(k.held).toBe(false);
    expect(f.listeners.size).toBe(0);
    // a late update of the gone screen (its video still "playing") does not take the lock back; a screen attached again does
    await k.set(true);
    expect(f.log).toEqual(['request screen', 'released', 'request screen', 'released']);
    k.attach();
    await k.set(true);
    expect(f.log).toEqual(['request screen', 'released', 'request screen', 'released', 'request screen']);
    k.detach();
    await new Promise((r) => setTimeout(r, 0));
    // stopped while hidden: no new request on return
    const f2 = fakes();
    const k2 = new WakeKeeper(f2.nav, f2.doc);
    k2.attach();
    await k2.set(true);
    await f2.setVisible(false);
    await k2.set(false);
    await f2.setVisible(true);
    expect(f2.log).toEqual(['request screen', 'released']);
  });

  test('no API: nothing is asked and the mark is grey; a refused lock is grey too; the off switch wins', async () => {
    const none = fakes({ api: false });
    const k = new WakeKeeper(none.nav, none.doc);
    await k.set(true);
    expect(k.supported).toBe(false);
    expect(k.held).toBe(false);
    expect(wakeSupported(none.nav)).toBe(false);
    expect(wakeView(true, k.supported, k.refused)).toBe('unavailable');
    const refusing = fakes({ refuse: true });
    const k2 = new WakeKeeper(refusing.nav, refusing.doc);
    await k2.set(true);
    expect(k2.refused).toBe(true);
    expect(k2.held).toBe(false);
    expect(wakeView(true, k2.supported, k2.refused)).toBe('unavailable');
    expect(wakeView(false, true, false)).toBe('off');
    expect(wakeView(true, true, false)).toBe('on');
  });

  test('the device choice: on by default, the off switch is kept', () => {
    const store = new Map<string, string>();
    const s = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    expect(keepAwakePref(s)).toBe(true);
    setKeepAwakePref(false, s);
    expect(store.get(WAKE_PREF_KEY)).toBe('false');
    expect(keepAwakePref(s)).toBe(false);
    setKeepAwakePref(true, s);
    expect(keepAwakePref(s)).toBe(true);
    const broken = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('denied'); } };
    expect(keepAwakePref(broken)).toBe(true);
    expect(() => setKeepAwakePref(false, broken)).not.toThrow();
  });
});

// ------------------------------------------------------------------------------------------------ picture-in-picture

test.describe('picture-in-picture', () => {
  test('available only where the browser can float this video', () => {
    const video = { requestPictureInPicture: async () => ({}) };
    expect(pipAvailable({ pictureInPictureEnabled: true }, video)).toBe(true);
    expect(pipAvailable({ pictureInPictureEnabled: false }, video)).toBe(false); // a page / policy that forbids it
    expect(pipAvailable({}, video)).toBe(false); // Firefox: no document flag
    expect(pipAvailable({ pictureInPictureEnabled: true }, {})).toBe(false); // no request method on the element
    expect(pipAvailable({ pictureInPictureEnabled: true }, { ...video, disablePictureInPicture: true })).toBe(false);
    expect(pipAvailable(null, video)).toBe(false);
    expect(pipAvailable({ pictureInPictureEnabled: true }, null)).toBe(false);
  });

  test('toggle: float, bring back, and a refusal changes nothing', async () => {
    const log: string[] = [];
    const doc: { pictureInPictureEnabled: boolean; pictureInPictureElement: unknown; exitPictureInPicture: () => Promise<void> } = {
      pictureInPictureEnabled: true,
      pictureInPictureElement: null,
      exitPictureInPicture: async () => {
        log.push('exit');
        doc.pictureInPictureElement = null;
      },
    };
    const video = {
      requestPictureInPicture: async () => {
        log.push('request');
        doc.pictureInPictureElement = video;
        return {};
      },
    };
    expect(await togglePip(doc as never, video)).toBe('entered');
    expect(pipActive(doc as never, video)).toBe(true);
    expect(await togglePip(doc as never, video)).toBe('left');
    expect(pipActive(doc as never, video)).toBe(false);
    expect(log).toEqual(['request', 'exit']);
    const refusing = { requestPictureInPicture: async () => { throw new Error('NotAllowedError: no user gesture'); } };
    expect(await togglePip(doc as never, refusing)).toBe('failed');
    expect(await togglePip({ pictureInPictureEnabled: false }, video)).toBe('failed');
  });
});

// ------------------------------------------------------------------------------------------------ the arrival badge

test.describe('"how the video arrives" in plain words (owner decision 2)', () => {
  const base = { status: 'playing', transport: 'webrtc' as const, mode: 'auto', directFailed: false, still: false };

  test('the mode: direct, server, switched, still, trying', () => {
    expect(arrivalMode(base)).toBe('direct');
    expect(arrivalMode({ ...base, transport: 'mse', mode: 'mse' })).toBe('server'); // chosen
    expect(arrivalMode({ ...base, transport: 'mse', mode: 'auto' })).toBe('server'); // the plan's own order (H.265 on MSE)
    expect(arrivalMode({ ...base, transport: 'mse', mode: 'auto', directFailed: true })).toBe('switched');
    expect(arrivalMode({ ...base, transport: 'mse', mode: 'mse', directFailed: true })).toBe('server'); // an explicit choice never "switched"
    expect(arrivalMode({ ...base, status: 'connecting', transport: '' })).toBe('trying');
    expect(arrivalMode({ ...base, status: 'error', still: true })).toBe('still');
    expect(arrivalTone('direct')).toBe('ok');
    expect(arrivalTone('server')).toBe('warn');
    expect(arrivalTone('switched')).toBe('warn');
    expect(arrivalTone('still')).toBe('still');
  });

  test('Hebrew: the badge never carries a technical name; the panel does', () => {
    expect(arrivalLabel('direct', 'main', 'full')).toBe('קו ישיר · איכות גבוהה');
    expect(arrivalLabel('direct', 'sub', 'full')).toBe('קו ישיר · איכות חסכונית');
    expect(arrivalLabel('server', 'sub', 'full')).toBe('דרך השרת · איכות חסכונית');
    expect(arrivalLabel('switched', 'main', 'full')).toBe('עבר לערוץ הרגיל');
    expect(arrivalLabel('still', 'sub', 'full')).toBe('תמונה מתרעננת');
    expect(arrivalLabel('direct', 'main', 'short')).toBe('ישיר');
    expect(arrivalLabel('server', 'main', 'short')).toBe('דרך השרת');
    expect(arrivalLabel('switched', 'main', 'short')).toBe('עבר לחלופה');
    expect(arrivalLabel('trying', 'main', 'short')).toBe('מתחבר…');
    expect(stillCountdown(7)).toBe('עוד 7 שנ׳');
    for (const m of ['direct', 'server', 'switched', 'still', 'trying'] as const)
      for (const form of ['full', 'short'] as const) for (const p of ['main', 'sub']) expect(arrivalLabel(m, p, form)).not.toMatch(/WebRTC|MSE|main|sub/i);
    const d = arrivalFacts('direct', { profile: 'main' });
    expect(d.method).toBe('WebRTC · main');
    expect(d.quality).toBe('גבוהה (הזרם הראשי)');
    expect(d.actions).toEqual([]);
    const s = arrivalFacts('switched', { profile: 'main', why: 'network', mode: 'auto', canEconomy: true });
    expect(s.method).toBe('MSE · main');
    expect(s.why).toBe('למה: הקו הישיר לא נפתח ברשת הזו.');
    expect(s.actions.map((a) => a.action)).toEqual(['retry-direct', 'economy']);
    expect(arrivalFacts('switched', { profile: 'sub', why: 'decode', mode: 'auto', canEconomy: true }).actions.map((a) => a.action)).toEqual(['retry-direct']);
    expect(arrivalFacts('server', { profile: 'main', mode: 'mse' }).actions).toEqual([]); // the viewer chose MSE: no "try the direct line"
    expect(arrivalFacts('server', { profile: 'main', mode: 'mse' }).why).toBe('');
    const st = arrivalFacts('still', { profile: 'sub', stillSeconds: 5 });
    expect(st.delay).toBe('תמונה כל 5 שניות');
    expect(st.lead).toContain('כל 5 שניות');
    expect(st.actions.map((a) => a.action)).toEqual(['refresh']);
  });

  test('English: the same plain words from the language pack', () => {
    installLangPack('en', EN_PACK);
    withLang('en', () => {
      expect(arrivalLabel('direct', 'main', 'full')).toBe('Direct · high quality');
      expect(arrivalLabel('server', 'sub', 'full')).toBe('Via the server · economy quality');
      expect(arrivalLabel('switched', 'main', 'full')).toBe('Switched to the regular channel');
      expect(arrivalLabel('still', 'sub', 'full')).toBe('Refreshing picture');
      expect(arrivalLabel('direct', 'main', 'short')).toBe('Direct');
      expect(arrivalLabel('server', 'main', 'short')).toBe('Via server');
      expect(arrivalLabel('switched', 'main', 'short')).toBe('Switched');
      expect(stillCountdown(3)).toBe('in 3 s');
      const HEB = /[֐-׿]/;
      for (const m of ['direct', 'server', 'switched', 'still', 'trying'] as const) {
        const f = arrivalFacts(m, { profile: 'main', why: 'network', mode: 'auto', canEconomy: true, stillSeconds: 10 });
        for (const t of [f.heading, f.lead, f.link, f.quality, f.delay, f.method, f.why, ...f.actions.map((a) => a.label)]) expect(t, `${m}: ${t}`).not.toMatch(HEB);
        for (const form of ['full', 'short'] as const) expect(arrivalLabel(m, 'sub', form)).not.toMatch(HEB);
      }
    });
  });
});

// ------------------------------------------------------------------------------------------------ the screens (by their source)

test.describe('the screens', () => {
  test('the PTZ zoom pair without an action is gone: the camera screen draws the digital zoom group, wired to the picture', () => {
    const cam = src('screens/live-camera.ts');
    expect(cam).not.toContain("tr('זום פנימה')");
    expect(cam).not.toContain("tr('זום החוצה')");
    expect(cam).toMatch(/data-zoom-out[\s\S]{0,300}?@click=/);
    expect(cam).toMatch(/data-zoom-in[\s\S]{0,300}?@click=/);
    expect(cam).toMatch(/data-zoom-value[\s\S]{0,300}?@click=/);
    expect(cam).toContain('zoomable no-mute arrival="full" canEconomy'); // step 4: one audio control - the key on the picture
    expect(cam).toContain('noDemo zoomable arrival="full"');
    expect(cam).toContain('data-demo-zoom');
    // the floating window's key only where the browser can float the video
    expect(cam).toMatch(/\(this\.player\?\.canPip \|\| this\.pipOn\)\s*\? html`<button type="button" data-pip-button/);
  });

  test('the wall passes its badge form to every tile; the player keeps its old look where no badge is asked', () => {
    // CAMWALL-REDESIGN-2630 (owner decision 11): the wall's form is `issue` (the short badge on a problem only) unless
    // ui.wall_arrival_badge = always (the short badge on every tile)
    expect(src('screens/live-wall.ts')).toContain("arrival=${wallArrivalForm(this.settings?.['ui.wall_arrival_badge'])}");
    const p = src('components/sw-live-player.ts');
    expect(p).toContain("${this.arrival ? this.renderArrival() : this.laddered ? this.renderPlan() : nothing}");
    expect(p).toContain('${this.zoomable ? html`<div class="hudrow">${statusPill}${mute}</div>` : statusPill}');
  });

  test('touch targets of 44 px and reduced motion in the new parts', () => {
    // 44 px on the token scale (the design ratchet counts px literals): --sw-s-10 (40 px) + --sw-s-1 (4 px)
    const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const hit = (sel: string, prop: string) => new RegExp(`\\n\\s*${esc(sel)} \\{[^}]*${prop}: ${esc('calc(var(--sw-s-10) + var(--sw-s-1))')};`, 's');
    const pop = src('components/sw-player-pop.ts');
    expect(pop).toMatch(hit('.x', 'inline-size'));
    expect(pop).toMatch(hit('.x', 'block-size'));
    expect(pop).toContain('prefers-reduced-motion: reduce');
    expect(src('components/sw-arrival-panel.ts')).toMatch(hit('button', 'min-block-size'));
    expect(src('components/sw-zoom-surface.ts')).toContain('prefers-reduced-motion: reduce');
    // CAMWALL-REDESIGN-2630 step 4: the round key deck is gone (its dead rules left screens/live-camera-css.ts). The keys on the
    // picture are 44 px under a coarse pointer, the phone's previous / next keys and the toolbar keys are 44 px
    const frame = src('screens/live-camera-frame-css.ts');
    expect(frame).toMatch(hit('.vbar button', 'min-inline-size'));
    expect(frame).toMatch(hit('.vbar button', 'block-size'));
    expect(frame).toMatch(hit('.vnav', 'inline-size'));
    expect(frame).toMatch(hit('.vnav', 'block-size'));
    expect(src('screens/cam-toolbar-css.ts')).toMatch(hit('.tbkey', 'block-size'));
    expect(src('screens/live-camera-css.ts')).not.toMatch(/\.round\b/);
    const tile = src('components/sw-camera-tile.ts');
    expect(tile).toMatch(/@media \(prefers-reduced-motion: reduce\) \{[^@]*img\.poster\.blink,\s*img\.poster\.blink2 \{\s*animation: none;/s);
    expect(src('components/sw-live-player.ts')).toMatch(/\.vbadge\.arr::after \{[^}]*inset: calc\(var\(--sw-s-1\) \* -2\.25\);/s); // the 44 px hit area of the 26 px badge
  });

  test('the mini-map and the picture are never mirrored by RTL', () => {
    const z = src('components/sw-zoom-surface.ts');
    expect(z).toMatch(/:host \{[^}]*direction: ltr;/s);
    expect(z).toContain(':host([page-rtl]) .minimap');
  });
});

leavesNoGlobals();
