import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CamTrim } from '../src/screens/area-cam-pages';
import { chunkLoader } from '../src/components/chunk-loader';
import { leavesNoGlobals } from './helpers/page-globals';

// REVIEW-2600C-FIXES (docs/changes/REVIEW-2600C-FIXES.md; review private/planning/review_2600c.md): pure logic in node, plus source checks
// of the wiring (the screens and components load Lit decorators). The browser side is in evidence-recorder-push-help-2600.spec.ts
// (a failed help chunk), evidence-review-2600c-fixes.spec.ts (a failed notification detail chunk, the wall keys' hit box) and
// evidence-area-cams-paging-2600.spec.ts.
//   npx playwright test -c playwright.unit.config.ts tests/unit-review-2600c-fixes.spec.ts

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const src = (f: string) => readFileSync(path.join(ROOT, 'frontend/src', f), 'utf8');
/** The body of a class method `name() {` up to the next method at the same indent (a rough cut; enough for a wiring check). */
const methodBody = (text: string, name: string): string => {
  const at = text.indexOf(`  private ${name}() {`);
  expect(at, `${name} found`).toBeGreaterThan(-1);
  const end = text.indexOf('\n  }\n', at);
  return text.slice(at, end);
};

test('M1: the camera-page trim of area A does not survive a move to area B (same element, same viewport)', () => {
  const trim = new CamTrim(() => 624);
  expect(trim.avail).toBe(624);
  // area A on a 390 x 844 phone: the visible page area is 800 px
  trim.rebase(800);
  expect([trim.base, trim.avail, trim.last, trim.stop]).toEqual([800, 800, 0, false]);
  // one trim pass: the page overflows by 300 px, the drawn slots are 600 px, one row 192 px -> 600 - 300 - 8
  expect(trim.step(1100, 800, 600, 192)).toBe(true);
  expect(trim.avail).toBe(292);
  expect(trim.last).toBe(1100);
  // the next pass: the shrink did not lower the scroll height (a long strip overflows, not the slots) -> the trim stops
  expect(trim.step(1100, 800, 292, 192)).toBe(false);
  expect(trim.stop).toBe(true);
  expect(trim.step(1500, 800, 292, 192), 'stopped: no more trimming in area A').toBe(false);

  // the bug (before the fix): area B in the same element with the same viewport - rebase is a no-op, the stop and A's budget stay
  const stale = new CamTrim(() => 624);
  stale.rebase(800);
  stale.step(1100, 800, 600, 192);
  stale.step(1100, 800, 292, 192);
  stale.rebase(800);
  expect(stale.stop, 'without the reset the stop survives').toBe(true);
  expect(stale.step(1000, 800, 600, 192), 'and B, which overflows, is never trimmed').toBe(false);

  // the fix: resetAreaState resets the trim; the next update's rebase starts over from the whole visible area and B is trimmed
  trim.reset();
  expect([trim.base, trim.avail, trim.last, trim.stop]).toEqual([0, 624, 0, false]);
  trim.rebase(800);
  expect([trim.base, trim.avail]).toEqual([800, 800]);
  expect(trim.step(1000, 800, 600, 192), 'B overflows by 200 px: trimmed').toBe(true);
  expect(trim.avail).toBe(392);
  // B's own scroll height (1000) is below A's last (1100): the old "B >= A's last" stop cannot fire either
  expect(trim.stop).toBe(false);
});

test('M1: the trim keeps its old rules - no overflow, nothing to take, a new page size starts over', () => {
  const trim = new CamTrim(() => 500);
  trim.rebase(800);
  expect(trim.step(803, 800, 600, 192), 'an overflow of 4 px or less is none').toBe(false);
  // the budget falls to what is drawn (one row here), never under one full row
  expect(trim.step(900, 800, 192, 192)).toBe(true);
  expect(trim.avail).toBe(192);
  // already one row: nothing more to take, and a lower scroll height is no reason to stop
  expect(trim.step(850, 800, 192, 192), 'already one row: nothing to take').toBe(false);
  expect(trim.stop).toBe(false);
  // a pass whose scroll height did not drop below the last shrink's stops the trim
  expect(trim.step(900, 800, 192, 192)).toBe(false);
  expect(trim.stop).toBe(true);
  trim.rebase(806); // within 8 px: the same page size
  expect(trim.stop).toBe(true);
  trim.rebase(700); // rotation: starts over
  expect([trim.base, trim.avail, trim.last, trim.stop]).toEqual([700, 700, 0, false]);
});

test('M1 wired: resetAreaState resets the trim, the trim pass and the update use CamTrim', () => {
  const area = src('screens/devices-area.ts');
  const reset = methodBody(area, 'resetAreaState');
  expect(reset).toMatch(/this\.camTrim\.reset\(\);\s*this\.camAvail = this\.camTrim\.avail;/);
  expect(area).toMatch(/this\.camTrim\.rebase\(base\);/);
  expect(area).toMatch(/if \(this\.camTrim\.step\(sc\.scrollHeight, sc\.clientHeight, this\.camSlotsPx, this\.camRowPx\)\) this\.camAvail = this\.camTrim\.avail;/);
  // the loose fields of before are gone (they were the state the reset missed)
  expect(area).not.toMatch(/camTrimStop|camTrimLast|camBase/);
});

test('M2 / M3 / L5: a chunk loader settles true or false, never rejects; a failed load is tried again by the next ask', async () => {
  const warn = console.warn;
  const warned: unknown[] = [];
  console.warn = (...a: unknown[]) => void warned.push(a);
  try {
    let calls = 0;
    let fail = true;
    const load = chunkLoader(async () => {
      calls += 1;
      if (fail) throw new TypeError('Failed to fetch dynamically imported module: /assets/x-old.js');
      return {};
    }, 'test');
    expect(load.state()).toBe('idle');
    const first = load();
    expect(load.state()).toBe('loading');
    expect(load(), 'one fetch at a time').toBe(first);
    await expect(first).resolves.toBe(false);
    expect(load.state()).toBe('failed');
    expect(warned.length).toBe(1);
    expect(calls).toBe(1);
    // the next ask tries again (a short offline moment heals)
    fail = false;
    await expect(load()).resolves.toBe(true);
    expect(calls).toBe(2);
    expect(load.state()).toBe('ok');
    // once it landed it is never fetched again
    await expect(load()).resolves.toBe(true);
    expect(calls).toBe(2);
  } finally {
    console.warn = warn;
  }
});

test('M2 wired: the three "איך מגדירים?" hosts share one loader and show a failed line with "רענן את הדף"', () => {
  const lazy = src('components/recorder-push-help-lazy.ts');
  expect(lazy).toMatch(/chunkLoader\(\(\) => import\('\.\/recorder-push-help'\)/);
  expect(lazy).toMatch(/data-push-help-failed/);
  expect(lazy).toMatch(/tr\('רענן את הדף'\)/);
  expect(lazy).toMatch(/@action=\$\{reloadPage\}/);
  for (const f of ['components/recorder-health-panel.ts', 'components/nvr-push-setup.ts', 'components/nvr-connection-form.ts']) {
    const s = src(f);
    expect(s, f).not.toMatch(/import\('\.\/recorder-push-help'\)/);
    expect(s, f).toMatch(/loadPushHelp\(\)\.then\(/);
    expect(s, f).toMatch(/pushHelpFailedPanel\(\)/);
  }
  const en = src('i18n/lang/en/i18n/msg/components.ts');
  for (const he of ['ההסבר לא נטען', 'רעננו את הדף ונסו שוב', 'רענן את הדף', 'לא ניתן להציג את הפרטים']) expect(en, he).toContain(`'${he}':`);
});

test('M3 wired: the notification detail has a failed state with a reload action, and is not asked for again in a loop', () => {
  const nc = src('components/notify-center.ts');
  expect(nc).toMatch(/const loadDetail = chunkLoader\(\(\) => import\('\.\/notify-detail'\)/);
  expect(nc).toMatch(/data-detail-chunk-failed/);
  expect(nc).toMatch(/tr\('לא ניתן להציג את הפרטים'\)/);
  expect(nc).toMatch(/@action=\$\{reloadPage\}/);
  // the failed state does not call the loader from render again (a render loop of failed fetches)
  expect(nc).toMatch(/if \(this\.open && this\.detailChunk !== 'failed'\) this\.askDetail\(\);/);
  expect(nc).not.toMatch(/render\(\) \{\s*if \(this\.open\) loadDetail\(\);/);
});

test('L5 wired: the camera picker dialog draws a failed state instead of a blank dialog', () => {
  expect(src('screens/camera-picker-lazy.ts')).toMatch(/export const loadCameraPicker = chunkLoader\(\(\) => import\('\.\/devices-camera-picker'\)/);
  const lay = src('screens/devices-layout.ts');
  expect(lay).toMatch(/data-layout-camera-pick-failed/);
  expect(lay).toMatch(/@action=\$\{reloadPage\}/);
  const en = src('i18n/lang/en/i18n/msg/devices.ts');
  for (const he of ['בחירת המצלמות לא נטענה', 'רעננו את הדף ונסו שוב', 'רענן את הדף']) expect(en, he).toContain(`'${he}':`);
});

test('M4: the wall keys keep a 38 px drawn key inside a hit box of at least the touch target, without moving the row', () => {
  // CAMWALL-REDESIGN-2630 step 4: the keys' rules are one sheet the wall and the single-camera screen share
  const wall = src('screens/cam-toolbar-css.ts');
  expect(src('screens/live-wall.ts')).toMatch(/static styles = \[camToolbarStyles, css`/);
  expect(src('screens/live-camera.ts')).toMatch(/static styles = \[\.\.\.liveCameraStyles, camToolbarStyles, liveCameraFrameStyles\];/);
  expect(wall).toMatch(/--_key: calc\(var\(--sw-s-10\) - var\(--sw-s-1\) \/ 2\);/);
  expect(wall).toMatch(/--_hit: max\(var\(--sw-touch-desktop\), var\(--_key\)\);/);
  expect(wall).toMatch(/--_hit: max\(var\(--sw-check-touch\), var\(--_key\)\);/); // a coarse pointer: always 44
  // the negative margin keeps the layout footprint at the drawn size (the one-row fit is unchanged)
  expect(wall).toMatch(/margin: calc\(\(var\(--_key\) - var\(--_hit\)\) \/ 2\);/);
  expect(wall).toMatch(/\.tbkey::before,\s*\.pager\.tb \.pg::before \{/);
  expect(wall).toMatch(/\.tbkey:focus-visible::before,\s*\.pager\.tb \.pg:focus-visible::before \{/);
  // sw-page measures an action by its margin box (what the flex row lays out), not by its border box
  expect(src('components/sw-page.ts')).toMatch(/px\(cs\.marginInlineStart\) \+ px\(cs\.marginInlineEnd\)/);
});

test('L1 / L2: sw-page fits its actions in the next frame, never inside its ResizeObserver callback, and watches again on reconnect', () => {
  const page = src('components/sw-page.ts');
  expect(page).toMatch(/new ResizeObserver\(\(\) => this\.scheduleFit\(\)\)/);
  expect(page).not.toMatch(/new ResizeObserver\(\(\) => this\.fitActions\(\)\)/);
  expect(page).toMatch(/this\.fitRaf = requestAnimationFrame\(/);
  expect(page).toMatch(/cancelAnimationFrame\(this\.fitRaf\)/);
  expect(page).toMatch(/connectedCallback\(\): void \{\s*super\.connectedCallback\(\);\s*if \(this\.hasUpdated && this\.actionsInline\) \{\s*this\.actionsSeen = \[\];\s*this\.watchActions\(\);/);
});

test('L6: the link buttons of the push help are 44 px targets under a coarse pointer', () => {
  for (const f of ['components/recorder-health-panel.ts', 'components/recorder-push-help.ts', 'components/nvr-push-setup.ts']) {
    expect(src(f), f).toMatch(/@media \(pointer: coarse\) \{\s*\.linkbtn \{\s*min-block-size: var\(--sw-check-touch\);/);
  }
});

test('L7: the small capsule draws a real outline on focus in forced colours (box-shadow is not painted there)', () => {
  const field = src('components/sw-field.ts');
  expect(field).toMatch(/@media \(forced-colors: active\) \{\s*:host\(\[capsule\]\[dd-size='sm'\]\) \.box:focus-within::before \{\s*outline: var\(--sw-focus-w\) solid Highlight;/);
});

leavesNoGlobals();
