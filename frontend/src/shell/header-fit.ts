import type { ReactiveController, ReactiveControllerHost } from 'lit';
import { DD_ROOM_EVENT } from '../components/page-actions-fit';
import { textFontsIn } from '../design/fonts-in';
import { DD_CHIPS, DD_COLLIDE_MS, DD_FIT_FRAMES, DD_FIT_STABLE, DD_GAP, DD_TITLE_WAIT_MS, DD_UNDER_WAIT_MS, afterTitle, ddHeader, squeezedTitle, textBox, textLines, type DdBox } from './dd-place-fit';

/**
 * CR-SHELL-TIMERS-2439 (review 07:F14, 07:F24): the header-fit logic of the shell (`fitDd` and its bookkeeping), moved out of
 * shell/sw-app.ts into one controller, and no longer measured every 1.2 s for the life of the page.
 *
 * What it does is unchanged (FIX2231C-295, 2.7.2, CR-WAVE1B-COMBINED-2436): placements 2-4 of the header dropdown put the chips on the
 * page's first row; `fit()` measures that row (the title as a text range, every control of the screen's top rows through the shadow roots,
 * the floating corner), publishes --sw-dd-float-end / --sw-dd-end / --sw-dd-title-offset, marks the row fitted (data-dd-fit), and when a
 * chip still covers something for DD_COLLIDE_MS the route falls back to the own row (data-dd-fallback="collision").
 *
 * When it measures (the change):
 *  - after every render of the shell (one animation frame later, as before) and every frame of the burst after a route / placement change;
 *  - when the screen, the tab row or the floating corner changes size (ResizeObserver; a window resize included);
 *  - every DD_TICK_MS (1.2 s, as before) only until the row is settled: fitted, nothing pending (no collision being timed, no title being
 *    waited for) and DD_SETTLE_PASSES clear passes in a row; then a slow re-check every DD_IDLE_CHECK_MS, so a control a screen draws late
 *    (its data arrived after the row settled) is still caught - any pass that finds something pending goes back to the 1.2 s tick;
 *  - never while the page is hidden; once on return, followed by the 1.2 s tick until settled again.
 */

export const DD_TICK_MS = 1200;
/** Clear passes in a row (after data-dd-fit) before the 1.2 s tick gives way to the slow re-check. */
export const DD_SETTLE_PASSES = 4;
/** The slow re-check of a settled row. */
export const DD_IDLE_CHECK_MS = 6000;

/** What one measurement found: nothing to fit here, a clear row, something still pending (wait / collision timer), or the fallback taken. */
export type FitPass = 'idle' | 'clear' | 'pending' | 'fallback';

export interface FitEnv {
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(h: unknown): void;
  visible(): boolean;
  /** Registers the "page became visible" listener; returns the unregister function. */
  onVisible(fn: () => void): () => void;
}

function browserFitEnv(): FitEnv {
  return {
    setTimeout: (fn, ms) => window.setTimeout(fn, ms),
    clearTimeout: (h) => window.clearTimeout(h as number),
    visible: () => document.visibilityState !== 'hidden',
    onVisible(fn) {
      const vis = () => {
        if (document.visibilityState !== 'hidden') fn();
      };
      document.addEventListener('visibilitychange', vis);
      return () => document.removeEventListener('visibilitychange', vis);
    },
  };
}

/** The timing of the re-measurement, without the DOM (unit-tested with a fake clock). */
export class FitScheduler {
  private readonly env: FitEnv;
  private timer: unknown = null;
  private off: (() => void) | null = null;
  private running = false;
  private quiet = 0;

  constructor(
    private readonly pass: () => FitPass,
    private readonly fitted: () => boolean,
    env: Partial<FitEnv> = {},
  ) {
    this.env = { ...browserFitEnv(), ...env };
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.off = this.env.onVisible(() => {
      this.report(this.pass());
      this.wake();
    });
    this.wake();
  }

  stop(): void {
    this.running = false;
    this.off?.();
    this.off = null;
    this.env.clearTimeout(this.timer);
    this.timer = null;
  }

  /** Something moved (a route, a placement, a size, the page back in view): measure at the 1.2 s rate until settled again. */
  wake(): void {
    this.quiet = 0;
    this.arm(DD_TICK_MS);
  }

  /** A measurement made outside the tick (after a render, a resize): something pending brings the 1.2 s tick back. */
  report(r: FitPass): void {
    if (r === 'pending' && (this.quiet > 0 || this.timer === null)) this.wake();
  }

  /** True while the slow re-check is armed (the row is settled). */
  idle(): boolean {
    return this.quiet >= DD_SETTLE_PASSES && this.fitted();
  }

  private arm(ms: number): void {
    this.env.clearTimeout(this.timer);
    this.timer = null;
    if (!this.running) return;
    this.timer = this.env.setTimeout(() => this.tick(), ms);
  }

  private tick(): void {
    this.timer = null;
    if (!this.running || !this.env.visible()) return; // hidden: nothing; the visibility listener measures and wakes on return
    const r = this.pass();
    this.quiet = r === 'pending' ? 0 : this.quiet + 1;
    this.arm(this.idle() ? DD_IDLE_CHECK_MS : DD_TICK_MS);
  }
}

type FitHost = ReactiveControllerHost & HTMLElement & { renderRoot: HTMLElement | DocumentFragment };

/** The floating corner with the incident pill that hangs beside it (ALARM-FOLLOWUPS-2641: outside the corner's own box). */
function cornerBox(corner: HTMLElement): DdBox {
  const c = corner.getBoundingClientRect();
  const p = corner.querySelector('.evpill')?.getBoundingClientRect();
  if (!p?.width) return { left: c.left, right: c.right, top: c.top, bottom: c.bottom };
  return { left: Math.min(c.left, p.left), right: Math.max(c.right, p.right), top: Math.min(c.top, p.top), bottom: Math.max(c.bottom, p.bottom) };
}

/** The shell's header fit: `sync()` from the shell's updated(), everything else runs by itself while the shell is connected. */
export class HeaderFit implements ReactiveController {
  /** The route (hash) on which the measured header layout still collided with the chips: that route falls back to the own-row placement. */
  collideRoute = '';
  /** When the current collision was first seen: a collision has to persist for DD_COLLIDE_MS before the route falls back (a loading
   * screen draws a provisional header for a moment). */
  private missSince = 0;
  /** CR-WAVE1B-COMBINED-2436: when placement 3 first found no title on this route (it waits DD_TITLE_WAIT_MS for the heading). */
  private titleWaitSince = 0;
  private route = '';
  /** HEADER-ORDER-2620 (2.62.1, review M3): the routes whose title placement 4 squeezed (it wrapped beside the start-edge chips), per window
   * width and language. A squeezed title is a fact of the layout, not a provisional header: it falls back in the frame it was measured
   * (no DD_COLLIDE_MS wait with the wrapped title on screen), and the next visit of that route at that width starts on the own row. */
  private readonly squeezedAt = new Set<string>();
  /** a squeezed title measured while its web font was still loading: measure again the moment the fonts are in (M3) */
  private fontWait = false;

  /** FIX2231C-295: first paint of the hanging chips. Placements 2 and 3 are MEASURED (the floating corner's extent, the title's far edge), so
   * the first frame after a route / placement change used to draw the chips at the CSS defaults and the next frame moved them (a visible
   * jump, over the title on the way). Until a measurement came out clear (data-dd-fit), the CSS keeps those chips invisible (visibility:
   * hidden - they keep their box, so nothing else moves and the content is not delayed). sync() measures once synchronously (before
   * paint: enough for placement 2, which needs only the shell's own pieces) and then every frame for DD_FIT_FRAMES (placement 3 waits for the
   * screen's heading and follows it while its data loads); when the burst ends the chips are shown in any case. */
  private fitKey = '';
  private fitFrames = 0;
  private fitPump = 0;
  private fitOffset = '';
  private fitStable = 0;
  /** HEADER-ORDER-2620: placement 3 on the row under the title - the page that keeps that row free (its <sw-page>, --sw-dd-under-room),
   * the chips' drop below their own hang (--sw-dd-drop), and whether the route chose that row (kept until the width or the route changes:
   * the room it opens moves the page's actions, which must not flip the choice back). */
  private underPage: HTMLElement | null = null;
  private drop = 0;
  private stickUnder = false;
  private stickWidth = 0;
  /** when the title's row was first seen without room after the title (DD_UNDER_WAIT_MS) */
  private blockSince = 0;
  /** M3: placement 4 has not seen the screen's title yet (a screen draws its heading when its data arrives) */
  private awaitTitle = false;
  /** M3: the title placement 4 measured - observed for size changes, so a title that wraps after it was first drawn (its block
   * narrowed by a control that arrived) is measured again before that frame is painted */
  private titleObs: Element | null = null;

  private readonly sched: FitScheduler;
  private ro: ResizeObserver | null = null;
  private observed: Element[] = [];

  constructor(private readonly host: FitHost) {
    this.sched = new FitScheduler(
      () => this.pass(),
      () => this.host.hasAttribute('data-dd-fit'),
    );
    host.addController(this);
  }

  hostConnected(): void {
    this.sched.start();
  }

  hostDisconnected(): void {
    this.sched.stop();
    if (this.fitPump) cancelAnimationFrame(this.fitPump);
    this.fitPump = 0;
    this.ro?.disconnect();
    this.ro = null;
    this.observed = [];
    this.titleObs = null;
  }

  /** A new route: a collision or a title wait seen on the previous screen does not count here. `asked`: the placement the settings ask
   * for - a route whose title placement 4 squeezed at this width before starts on the own row (M3). */
  enterRoute(route: string, asked?: string): void {
    if (route !== this.collideRoute) this.collideRoute = '';
    if (route !== this.route) {
      this.route = route;
      this.missSince = 0;
      this.titleWaitSince = 0;
      if (asked === '4' && this.squeezedAt.has(this.squeezeKey(route))) this.collideRoute = route;
    }
  }

  private squeezeKey(route: string): string {
    return `${route}|${window.innerWidth}|${document.documentElement.lang}`;
  }

  /** After every render of the shell: a new route / placement / chip count starts the first-paint burst; one measurement a frame later;
   * the measured pieces are observed for size changes. */
  sync(fitKey: string): void {
    if (fitKey !== this.fitKey) {
      this.fitKey = fitKey;
      this.startFit();
      this.sched.wake();
    }
    requestAnimationFrame(() => this.fit());
    this.observe();
  }

  /** One measurement (the old fitDd, re-run after every render); something pending keeps the 1.2 s tick going. */
  fit(): FitPass {
    const r = this.pass();
    this.sched.report(r);
    return r;
  }

  private markFitted(): void {
    if (!this.host.hasAttribute('data-dd-fit')) this.host.setAttribute('data-dd-fit', '');
  }

  private startFit(): void {
    this.host.removeAttribute('data-dd-fit');
    this.fitFrames = DD_FIT_FRAMES;
    this.fitOffset = '';
    this.fitStable = 0;
    this.stickUnder = false;
    this.blockSince = 0;
    this.pass();
    if (this.fitPump) return;
    const step = () => {
      this.fitPump = 0;
      if (!this.host.isConnected) return;
      this.pass();
      // GATE-REDS-2660: while placement 3 waits for the screen's heading (at most DD_TITLE_WAIT_MS: a screen whose code or data comes late)
      // the burst keeps at least half its frames, so they run from the heading on. It used to end first (DD_FIT_FRAMES, about 1.5 s) and
      // show the chips at the CSS default place, and the next measurement moved them under the heading.
      if (this.titleWaitSince && performance.now() - this.titleWaitSince < DD_TITLE_WAIT_MS) this.fitFrames = Math.max(this.fitFrames, DD_FIT_FRAMES / 2);
      // HEADER-ORDER-2620: a placement-3 row still waiting to leave the title's row (DD_UNDER_WAIT_MS) keeps the burst going (at most
      // DD_FIT_FRAMES / 2 more frames), so the chips are first painted where they settle, not on the title's row and then moved
      // 2.62.1 (review M3): placement 4 whose title has not arrived yet keeps measuring every frame for up to DD_FIT_FRAMES more, so a
      // title the chips squeeze is taken to the own row in the frame it is drawn (it waited for the 1.2 s tick, drawn wrapped meanwhile)
      if (--this.fitFrames > 0 || (this.blockSince && this.fitFrames > -DD_FIT_FRAMES / 2) || (this.awaitTitle && this.fitFrames > -DD_FIT_FRAMES))
        this.fitPump = requestAnimationFrame(step);
      else this.markFitted();
    };
    this.fitPump = requestAnimationFrame(step);
  }

  /** The screen, the chips' row and the floating corner: a size change of any of them (a window resize included) measures again. */
  private observe(): void {
    if (typeof ResizeObserver === 'undefined') return;
    const root = this.host.renderRoot;
    const els = [
      root.querySelector('.screen'),
      root.querySelector('.tabpair:not(.single), .subnav[data-tabstyle="dropdown"]'),
      root.querySelector('.float'),
      root.querySelector('.float .evpill'), // ALARM-FOLLOWUPS-2641: it hangs outside the corner's box
    ].filter((e): e is Element => !!e);
    if (els.length === this.observed.length && els.every((e, i) => e === this.observed[i])) return;
    this.ro?.disconnect();
    this.ro = new ResizeObserver(() => {
      this.pass();
      this.sched.wake();
    });
    for (const e of els) this.ro.observe(e);
    if (this.titleObs?.isConnected) this.ro.observe(this.titleObs);
    this.observed = els;
  }

  private watchTitle(el: Element | null): void {
    if (el === this.titleObs) return;
    if (this.titleObs) this.ro?.unobserve(this.titleObs);
    this.titleObs = el;
    if (el) this.ro?.observe(el);
  }

  /** HEADER-ORDER-2620: placement 3's row - the title's (`title`), the one under it (`under`, `page` keeps it free: --sw-dd-under-room on
   * that <sw-page> only) or none (another placement, the fallback): the chips' drop below their own hang (--sw-dd-drop, this host) and
   * data-dd-row (read by the specs). */
  private setRow(row: 'title' | 'under' | null, page: HTMLElement | null, drop: number, room: number): void {
    const host = this.host;
    if (this.underPage && this.underPage !== page) this.underPage.style.removeProperty('--sw-dd-under-room');
    this.underPage = page;
    if (page) {
      const px = `${room}px`;
      if (page.style.getPropertyValue('--sw-dd-under-room') !== px) page.style.setProperty('--sw-dd-under-room', px);
    }
    this.drop = row ? drop : 0;
    const d = `${this.drop}px`;
    if (host.style.getPropertyValue('--sw-dd-drop') !== d) host.style.setProperty('--sw-dd-drop', d);
    if (host.getAttribute('data-dd-row') !== row) {
      if (row) host.setAttribute('data-dd-row', row);
      else host.removeAttribute('data-dd-row');
    }
  }

  /** Placements 2-4 put the chips on the page's first row. This measures that row (the title as a text range, and every control of the
   * screen's top rows: buttons, links, fields, selectors, tabs, headings, through the shadow roots - ddHeader) and the floating corner:
   *   - 2: publishes the corner's extent (--sw-dd-float-end) and the chips' own (--sw-dd-end, read as the pages' --sw-float-reserve);
   *   - 3: places the chips right after the title (the title plus a control that wraps it, such as the devices area selector, and the icon
   *     keys attached to it) - or on the row under the title at its start edge when there is no room there (--sw-dd-title-offset,
   *     data-dd-row; HEADER-ORDER-2620: never further along the row);
   *   - 4: a title the start-edge chips' reserve made wrap counts as a collision (HEADER-ORDER-2620);
   *   - every placement: when a chip still overlaps the title, a control or the corner (or leaves the viewport) for DD_COLLIDE_MS, the route
   *     falls back to the own row (data-dd-fallback="collision"), so nothing is ever covered. */
  private pass(): FitPass {
    const host = this.host;
    const place = host.getAttribute('data-dd-place');
    this.awaitTitle = place === '4';
    if (!place || place === '1' || !host.hasAttribute('data-dd-head') || !window.matchMedia('(min-width: 1100px)').matches) {
      this.awaitTitle = false;
      this.missSince = 0;
      this.setRow(null, null, 0, 0);
      return 'idle';
    }
    const row = host.renderRoot.querySelector<HTMLElement>('.tabpair:not(.single), .subnav[data-tabstyle="dropdown"]');
    const screen = host.renderRoot.querySelector('.screen');
    const chipEls = [...host.renderRoot.querySelectorAll<HTMLElement>(DD_CHIPS)];
    const measure = () => chipEls.map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
    let chips = measure();
    if (!row || !screen || !chips.length) return 'pending';
    const rtl = getComputedStyle(host).direction === 'rtl';
    const rr = row.getBoundingClientRect();
    /** how far an x coordinate lies from the row's start edge / far edge */
    const fromEnd = (x: number) => (rtl ? x - rr.left : rr.right - x);
    const set = (k: string, v: number) => {
      const px = `${Math.max(0, Math.round(v))}px`;
      if (host.style.getPropertyValue(k) !== px) host.style.setProperty(k, px);
    };
    const corner = host.renderRoot.querySelector<HTMLElement>('.float');
    const cr = corner && corner.offsetWidth > 0 ? cornerBox(corner) : null;
    if (place === '2') {
      if (cr) set('--sw-dd-float-end', fromEnd(rtl ? cr.right : cr.left) + DD_GAP);
      chips = measure();
      set('--sw-dd-end', Math.max(...chips.map((c) => fromEnd(rtl ? c.right : c.left))) + DD_GAP);
    }
    const band = Math.max(...chips.map((c) => c.bottom)) + 8;
    // CAMWALL-ONE-ROW-2600: how tall the hanging chips are - a page whose title row is shorter keeps its next row below them (sw-page
    // actions-inline, the stack mode, reads it as --sw-dd-hang-h)
    set('--sw-dd-chip-h', Math.max(...chips.map((c) => c.height)));
    const { title, titleEl, obstacles } = ddHeader(screen, band);
    if (titleEl) this.awaitTitle = false;
    this.watchTitle(place === '4' ? titleEl : null);
    // HEADER-ORDER-2620 (placement 4, the default): the title beside the start-edge chips must fit on that row on one line; a title the
    // chips' reserve made wrap (it fits in its own width plus that reserve) has no room there - the route takes the own row, as a collision
    // (the reserve as laid out: the start padding of the title's block - sw-page's .head, a screen's own lead-head / .dh-row header)
    const leadBox = place === '4' ? titleEl?.closest<HTMLElement>('.head, .lead-head, .dh-row') : null;
    const lead = leadBox ? parseFloat(getComputedStyle(leadBox).paddingInlineStart) || 0 : 0;
    const squeezed = place === '4' && !!titleEl && squeezedTitle(textLines(titleEl), titleEl.getBoundingClientRect().width + lead);
    let offset = ''; // placement 3: where the chips were put this pass
    if (place !== '3') this.setRow(null, null, 0, 0);
    else if (title) {
      const span = Math.max(...chips.map((c) => c.right)) - Math.min(...chips.map((c) => c.left));
      const chipH = Math.max(...chips.map((c) => c.height));
      // HEADER-ORDER-2620: a page that can open the row under its title - the title is the heading of an <sw-page> (its title block)
      const root = titleEl?.getRootNode();
      const page = root instanceof ShadowRoot && root.host.localName === 'sw-page' ? (root.host as HTMLElement) : null;
      const head = page ? titleEl!.closest<HTMLElement>('.head') : null;
      const hb = head ? textBox(head) : null;
      if (window.innerWidth !== this.stickWidth) {
        this.stickWidth = window.innerWidth;
        this.stickUnder = false;
        this.blockSince = 0;
      }
      const naturalTop = Math.min(...chips.map((c) => c.top)) - this.drop;
      const res = afterTitle({
        rtl,
        rowStart: rtl ? rr.right : rr.left,
        title,
        obstacles,
        corner: cr,
        span,
        chipH,
        naturalTop,
        vw: window.innerWidth,
        block: page && hb ? { start: rtl ? hb.right : hb.left, bottom: hb.bottom } : null,
        stickUnder: this.stickUnder,
      });
      // no room after the title: it must stay so for DD_UNDER_WAIT_MS before the chips leave the title's row (nothing moves meanwhile)
      let waiting = false;
      if (res.row === 'title' || this.stickUnder) this.blockSince = 0;
      else {
        const t = performance.now();
        if (!this.blockSince) this.blockSince = t;
        waiting = t - this.blockSince < DD_UNDER_WAIT_MS;
      }
      // FOLLOWUPS-2610 (review 2600c L3): the room the chips take after the title (their span and a gap each side), published for a page
      // that puts its actions on the title's row (sw-page actions-inline reads it as --sw-dd-title-room, set only in placement 3 by the
      // shell's CSS): it keeps that gap free, so the chips land there instead of being pushed past the actions. HEADER-ORDER-2620: kept
      // while the title row is being waited for (the page makes the room a frame later); none once the chips left the title's row
      const room = `${res.row !== 'title' && !waiting ? 0 : Math.max(0, Math.round(span + 2 * DD_GAP))}px`;
      if (host.style.getPropertyValue('--sw-dd-span-room') !== room) {
        host.style.setProperty('--sw-dd-span-room', room);
        window.dispatchEvent(new Event(DD_ROOM_EVENT));
      }
      if (waiting) {
        this.missSince = 0;
        return 'pending';
      }
      if (res.row === 'title') {
        this.setRow('title', null, res.drop, 0);
        set('--sw-dd-title-offset', res.at);
        offset = `t${Math.round(res.at)}|${res.drop}`;
      } else if (res.row === 'under') {
        this.stickUnder = true;
        this.setRow('under', page, res.drop, res.room);
        set('--sw-dd-title-offset', res.at);
        offset = `u${Math.round(res.at)}|${res.drop}`;
      } else {
        this.setRow(null, null, 0, 0);
        offset = 'none';
      }
      chips = measure();
    }
    const covers = (c: DOMRect, o: DdBox) => c.left < o.right - 0.5 && c.right > o.left + 0.5 && c.top < o.bottom - 0.5 && c.bottom > o.top + 0.5;
    const blocked: DdBox[] = [...obstacles, ...(title ? [title] : []), ...(cr ? [cr] : [])];
    const offPage = chips.some((c) => c.left < -0.5 || c.right > window.innerWidth + 0.5);
    // placement 3 with no title on the chips' row (a title under a row of the screen's own tabs) has nothing to follow
    let hit = offPage || offset === 'none' || squeezed || chips.some((c) => blocked.some((o) => covers(c, o)));
    // CR-WAVE1B-COMBINED-2436: no title at all yet is a screen still loading its heading, not a collision - placement 3 waits for it
    // (chips hidden, nothing covered) up to DD_TITLE_WAIT_MS in all, then falls back as before
    if (place === '3' && !title && !hit) {
      const t = performance.now();
      if (!this.titleWaitSince) this.titleWaitSince = t;
      if (t - this.titleWaitSince < DD_TITLE_WAIT_MS - DD_COLLIDE_MS) {
        this.missSince = 0;
        return 'pending';
      }
      hit = true;
    } else if (title) this.titleWaitSince = 0;
    if (!hit) {
      this.missSince = 0;
      // measured, clear of everything: the chips may be painted now. Placement 3 follows the heading, which is swapped while its data loads:
      // it waits until the same place came out DD_FIT_STABLE passes in a row
      if (place !== '3') this.markFitted();
      else {
        this.fitStable = offset === this.fitOffset ? this.fitStable + 1 : 0;
        this.fitOffset = offset;
        if (this.fitStable >= DD_FIT_STABLE) this.markFitted();
      }
      return 'clear';
    }
    const now = performance.now();
    if (!this.missSince) this.missSince = now;
    // M3: a title the chips squeezed falls back now - waiting DD_COLLIDE_MS showed it wrapped for 900 ms and then moved it (1100-1279 px,
    // the iPad in landscape, on every visit). Only while the title's own web font is still loading can the measure change: then it waits as
    // before, and measures again the moment the fonts are in.
    const fontsIn = !squeezed || textFontsIn([titleEl!]);
    const decided = squeezed && fontsIn;
    if (squeezed && !fontsIn && !this.fontWait) {
      this.fontWait = true;
      void document.fonts.ready.then(() => {
        this.fontWait = false;
        if (this.host.isConnected) this.fit();
      });
    }
    if (!decided && now - this.missSince < DD_COLLIDE_MS) return 'pending';
    if (squeezed) this.squeezedAt.add(this.squeezeKey(location.hash));
    this.missSince = 0;
    this.setRow(null, null, 0, 0);
    this.collideRoute = location.hash;
    host.setAttribute('data-dd-place', '1');
    host.setAttribute('data-dd-fallback', 'collision');
    window.dispatchEvent(new Event(DD_ROOM_EVENT)); // FOLLOWUPS-2610: no chips on the title's row any more - a page may fit its row again
    return 'fallback';
  }
}
