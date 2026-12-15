import { test, expect } from '@playwright/test';
import { DECODE_HEALTH_POLL_MS, type TurnSeen } from '../src/api/video-policy';
import { contrastRatio, over, parseColor } from '../src/design/contrast';
import { skinTable } from '../src/design/css';
import { SKIN_IDS } from '../src/design/skins';
import { AFRESH_MS, DecodeShortage, KIOSK_ROTATE_STEPS_S, KIOSK_START_GAP_MS, rotationFits, shortestRotateS } from '../src/screens/wall-paging';
import { MAX_PER_PAGE } from '../src/wall/wall-logic';

// WALL-FOLLOWUPS-2660 (docs/changes/WALL-FOLLOWUPS-2660.md), the decisions without a browser.

test.describe('the rotation time that fits a kiosk page', () => {
  /** What the kiosk's players have seen when a page of `tiles` is left after `stayS`, on a device that decodes a fifth of every picture: the
   * streams start `gap` apart, each plays `start` later and is sampled every DECODE_HEALTH_POLL_MS (sw-live-player startDecodeWatch: the
   * first sample has nothing to compare with). */
  const seen = (tiles: number, stayS: number, gap = KIOSK_START_GAP_MS, start = 2000) => {
    const out = new Map<string, TurnSeen>();
    for (let i = 0; i < tiles; i++) {
      const from = i * gap + start;
      const samples = Math.floor((stayS * 1000 - from) / DECODE_HEALTH_POLL_MS);
      if (from > stayS * 1000) continue;
      out.set(`c${i}`, samples >= 2 ? { run: samples - 1, share: 0.2, from, at: from + samples * DECODE_HEALTH_POLL_MS } : { run: 0, share: null, from, at: null });
    }
    return out;
  };
  /** does a short device ever get an answer from pages like this one */
  const weighed = (tiles: number, stayS: number, gap = KIOSK_START_GAP_MS): boolean => {
    const s = new DecodeShortage(AFRESH_MS);
    const live = new Set(Array.from({ length: tiles }, (_, i) => `c${i}`));
    for (let page = 1; page <= 20; page++) if (s.turn(seen(tiles, stayS, gap), live, page * stayS * 1000)) return true;
    return false;
  };

  test('every layout of the kiosk: a page is weighed at the time the hint names, and not at the one before it', () => {
    const table: Record<number, number> = {};
    for (const tiles of [4, 6, 8, 9, 12, 16, 20, 24, 30, 35, 40, 48]) {
      const fit = shortestRotateS(tiles);
      table[tiles] = fit;
      expect(weighed(tiles, fit), `${tiles} tiles at ${fit} s`).toBe(true);
      const shorter = KIOSK_ROTATE_STEPS_S.filter((s) => s < fit).pop();
      if (shorter) expect(weighed(tiles, shorter), `${tiles} tiles at ${shorter} s`).toBe(false);
    }
    expect(table).toEqual({ 4: 15, 6: 15, 8: 15, 9: 15, 12: 15, 16: 15, 20: 20, 24: 20, 30: 20, 35: 30, 40: 30, 48: 30 });
  });

  test('a longer time than the one that fits also fits, for any number of live tiles', () => {
    for (let tiles = 0; tiles <= 48; tiles++) {
      const fits = KIOSK_ROTATE_STEPS_S.map((s) => rotationFits(tiles, s));
      expect(fits.lastIndexOf(false), `${tiles} tiles: ${fits}`).toBe(fits.indexOf(true) - 1);
    }
  });

  test('the wall display starts its page at once and holds few tiles: its shortest time always fits', () => {
    for (let tiles = 1; tiles <= MAX_PER_PAGE; tiles++) expect(rotationFits(tiles, 15, 0)).toBe(true);
    for (let tiles = 3; tiles <= MAX_PER_PAGE; tiles++) expect(weighed(tiles, 15, 0)).toBe(true);
  });
});

test('the system banner: both inks read at 4.5:1 or more on the soft colour over the opaque surface, every look, light and dark', () => {
  const weak: string[] = [];
  for (const id of SKIN_IDS) {
    const t = skinTable(id);
    for (const scheme of ['light', 'dark'] as const) {
      const c = (n: string) => parseColor(t[n][scheme])!;
      expect(c('--sw-surface-solid')[3], `${id} ${scheme}: the surface under the banner is opaque`).toBe(1);
      for (const tone of ['danger', 'warning']) {
        const fill = over(c(`--sw-${tone}-soft`), c('--sw-surface-solid'));
        const ratio = contrastRatio(c(`--sw-${tone}-text`), fill);
        if (ratio < 4.5) weak.push(`${id} ${scheme} ${tone}: ${ratio.toFixed(2)}`);
      }
    }
  }
  expect(weak).toEqual([]);
});
