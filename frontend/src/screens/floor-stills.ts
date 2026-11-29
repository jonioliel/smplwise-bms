/**
 * The floor map's side of Plan Studio 6 stills (CR-029 S3; docs/changes/CR-029-ST7-S3-NOTES.md): which level / style / band a
 * still view shows, the still view itself, and the editor's "prepare stills and lighting" flow - fetch the floor's bake state,
 * open (or join) the regenerate request, claim it, draw every slot in this browser (bake-runner.ts), close the request. Kept
 * apart from explore-floor-map.ts so the host only wires state and buttons. Hebrew texts, no internal codes on screen.
 */
import { html, nothing } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import type { MapBundle } from '../api/maps';
import type { GeometryDoc } from '../map/geometry';
import { buildScene, type Catalog3DLookup, type SceneDescription, type SceneInput } from '../map/scene-builder';
import { bakeSceneInput, bandAt, needsBake, type StillStyle, type StillVariant } from '../map/still-bake';
import type { RoomStateLayer } from '../map/room-state';
import type { PlanViewDials } from '../api/plan-view';
import { claimBake, finishBake, floorBakes, requestBake, uploadBake } from '../api/bakes';
import { ApiError, describeError } from '../api/client';
import { webglAvailable } from '../map/webgl';
import '../map/sw-plan-stills';
import { tr } from '../i18n/msg/devices';

/** The level a still view shows: the level filter, else the first level of the floor, else the default level. */
export function stillsLevel(b: MapBundle | null, levelFilter: string | null): string {
  return levelFilter ?? b?.levels[0]?.id ?? 'L0';
}

/** The shown level has a current still set (any picture of it). */
export function hasStills(b: MapBundle | null, level: string): boolean {
  const lv = b?.bakes?.levels[level];
  return !!lv && Object.keys(lv.stills).length > 0;
}

/** The style a still is shown in: the person's dial, `auto` = the UI theme (light -> architectural, dark -> digital twin). */
function stillsStyle(style: PlanViewDials['style']): StillStyle {
  if (style === 'light' || style === 'dark') return style;
  const theme = typeof document !== 'undefined' ? document.documentElement.getAttribute('data-theme') : null;
  if (theme === 'dark') return 'dark';
  if (theme === 'light') return 'light';
  return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** What `renderStills` adds for a kiosk (CR-029 S5-B): the named slot of a `sw-plan-3d` it fills as that view's idle still, and
 * whether the still follows the time of day on its own (an idle wall gets no host re-render to change its band). */
interface StillsView {
  slot?: string;
  autoBand?: boolean;
  site?: { latitude: number; longitude: number } | null;
}

/** The still view of a floor level with the live room states (lit rooms through their masks, open doors, presence). The time band
 * follows the sun at the site (`view.site`, map/sun.ts resolveSite; the fallback location when not given). */
export function renderStills(b: MapBundle, level: string, layer: RoomStateLayer | null, dials: PlanViewDials, now: Date = new Date(), view: StillsView = {}) {
  const rooms: Record<string, { lit: boolean; presence: boolean }> = {};
  for (const [id, r] of Object.entries(layer?.rooms ?? {})) rooms[id] = { lit: r.lit === true, presence: r.presence === true || r.presenceFade > 0 };
  return html`<sw-plan-stills data-floor-stills slot=${ifDefined(view.slot)} .bakes=${b.bakes ?? null} .level=${level} .styleId=${stillsStyle(dials.style)}
    .band=${bandAt(now, view.site?.latitude, view.site?.longitude)} .autoBand=${!!view.autoBand} .site=${view.site ?? null}
    .rooms=${rooms} .openOpenings=${layer?.openOpenings ?? []}></sw-plan-stills>`;
}

interface BakeContext {
  bundle: MapBundle;
  geometry: GeometryDoc;
  catalog: Catalog3DLookup | null;
  /** The live description of every level (cameras for the masks), when the 3D built one. */
  live: SceneDescription | null;
  onProgress: (text: string) => void;
  cancelled: () => boolean;
}

/** The editor's whole bake: returns the Hebrew line the host shows when it ends. Never throws. */
export async function runFloorBake(ctx: BakeContext): Promise<string> {
  const b = ctx.bundle;
  // FIX-FE2-2570 (review FE2-11): the job this browser claimed and has not finished yet - a throw after the claim (a chunk that no longer
  // loads after an update, a renderer that cannot start) reports it failed, so it is not left locked for the 10-minute lease
  let open: string | null = null;
  const finish = async (id: string, status: 'done' | 'failed' | 'cancelled', why?: string) => {
    open = null;
    await finishBake(b.floorId, id, status, why);
  };
  try {
    const info = await floorBakes(b.floorId);
    if (!info.bake_key) return tr('לקומה אין מבנה מפורסם — תמונות מוכנות נוצרות מהמבנה המפורסם בלבד.');
    if (b.geometryRef?.doc_hash !== info.doc_hash) return tr('המפה מציגה טיוטה — תמונות מוכנות נוצרות מהמבנה המפורסם בלבד.');
    const req = await requestBake(b.floorId, {});
    await claimBake(b.floorId, req.job.id);
    open = req.job.id;
    const base: SceneInput = { doc: ctx.geometry, width: b.width, height: b.height, entityStates: {}, circuitStates: {}, catalog: ctx.catalog, anchors: [],
      zones: b.zones.map((z) => ({ id: z.id, name: z.name, polygon: z.polygon, level_id: z.level_id ?? null })) };
    const memo = new Map<StillVariant, SceneDescription>();
    const describe = (v: StillVariant): SceneDescription => {
      let d = memo.get(v);
      if (!d) {
        d = buildScene(bakeSceneInput(base, v)); // STILLCAM: never a camera-bound body in pixels every reader is served
        memo.set(v, d);
      }
      return d;
    };
    const [{ runBake }, scene] = await Promise.all([import('../map/bake-runner'), import('../map/sw-plan-3d')]);
    const renderer = webglAvailable() ? new scene.SceneStillRenderer() : null;
    const outcome = await runBake({
      bakeKey: info.bake_key, levels: req.job.scope.levels, setting: { ...info.setting, presets: req.job.scope.presets as never, styles: req.job.scope.styles as never,
        bands: req.job.scope.bands as never, lightmap: req.job.scope.lightmap }, describe, live: ctx.live, renderer,
      upload: (u) => uploadBake(b.floorId, u), encodePng: scene.encodePng, only: new Set(req.expected),
      onProgress: (done, total) => ctx.onProgress(tr('מכין תמונות ותאורה… {done}/{total}', { done, total })), cancelled: ctx.cancelled,
      heartbeat: async () => { await claimBake(b.floorId, req.job.id); },
      // FIX-MH5-2573 (MH5-04): only the server's own "not yours any more" ends the job; a lost answer is renewed at the next slot
      leaseLost: (err) => err instanceof ApiError && (err.status === 404 || err.status === 409),
    });
    if (outcome.leaseLost) {
      open = null; // the request is no longer this browser's to close
      return tr('ההכנה נעצרה: {why} מה שנשמר עד עכשיו נשאר.', { why: outcome.leaseLost });
    }
    if (outcome.cancelled) {
      await finish(req.job.id, 'cancelled', 'left the page').catch(() => undefined);
      return tr('ההכנה הופסקה; מה שנשמר נשאר.');
    }
    if (outcome.failed.length || outcome.left.length) {
      const why = outcome.left.length ? 'no WebGL in this browser' : outcome.failed[0].error;
      await finish(req.job.id, 'failed', why).catch(() => undefined);
      return outcome.left.length
        ? tr('בדפדפן הזה אין תלת־ממד: נשמרה מפת התאורה בלבד; התמונות יוכנו בדפדפן של עורך אחר.')
        : tr('חלק מהקבצים לא נשמרו ({n}): {error}', { n: outcome.failed.length, error: outcome.failed[0].error });
    }
    await finish(req.job.id, 'done');
    return tr('התמונות המוכנות ומפת התאורה נשמרו ({n} קבצים).', { n: outcome.done.length });
  } catch (err) {
    const claimed: string | null = open;
    if (claimed) await finish(claimed, 'failed', String((err as Error)?.message ?? err).slice(0, 200)).catch(() => undefined);
    return describeError(err);
  }
}

/** The status line of the editor's tool, from the bundle alone (no request): nothing to show when the set is current. */
export function bakeStatus(b: MapBundle | null, recipe: string): string | null {
  const n = needsBake(b?.bakes ?? null, recipe);
  if (n === null) return tr('התמונות המוכנות מעודכנות.');
  if (n === 'none') return tr('לקומה אין עדיין תמונות מוכנות.');
  if (n === 'stale') return tr('המבנה השתנה — התמונות המוכנות אינן מעודכנות.');
  if (n === 'incomplete') return tr('חלק מהתמונות המוכנות חסרות.');
  return tr('יש גרסה משופרת של התמונות המוכנות.');
}

/** Whether an automatic bake should start: the floor's set is missing, incomplete, stale or of an older recipe. */
export function autoBakeWanted(b: MapBundle | null, recipe: string): boolean {
  return needsBake(b?.bakes ?? null, recipe) !== null;
}

export const BAKE_BUTTON_HE = tr('הכן תמונות ותאורה');
export const BAKE_TITLE_HE = tr('מצייר בדפדפן הזה את התמונות המוכנות של הקומה (לכל סגנון ושעה) ואת מפת התאורה, ושומר אותן במתקן — למכשירים חלשים, למסך קיר ולאפליקציה');
export { nothing };
