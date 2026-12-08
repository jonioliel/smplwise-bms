// SHADES-HOME-2590: the shade card's state machine and its words (owner-approved mockup 2026-12-08, tab "תריסים בממשק הבית").
// Pure: no DOM, no lit, no network - the screen (home-shades.ts) keeps one ShadeUi per shade, feeds it events and sends the commands
// `step` returns through the existing control path (home-actions.ts -> POST /ha/entities/{id}/actions).
//
// The owner's rules (decisions 3, 4 and 7, 08.12):
// * one button beside the slider: open / close when nothing is marked, "confirm" when a target is marked, "stop" while it moves;
// * dragging the slider (or the big drawing, or a favourite position) only MARKS a target - the shade moves after the confirming tap,
//   as the buttons always asked (a physical movement); an unconfirmed mark goes away by itself (MARK_TTL_MS);
// * while it moves: the current position, the target and an arrow between them, and "stop";
// * stop is never asked twice and never waits (the platform's rule since HOME-SIMPLE-2420).
import { tr } from '../i18n/msg/home';

export type ShadeKind = 'roller' | 'window' | 'gate';
export interface ShadeFav { v: number; n?: string | null }

/** What the screen knows of a shade (home-api.ts HShade, the fields this file reads). `pos` = the reported position (a cover without
 *  one reads 100 when open, 0 when closed, null when unknown). */
export interface ShadeLike {
  pos: number | null;
  state: string | null;
  moving: boolean;
  can: boolean;
  ok: boolean;
  hasPos: boolean;
  hasTilt: boolean;
  tilt: number | null;
  favs: ShadeFav[];
}

/** The card's own state: a marked (unconfirmed) position / tilt, and the target of a movement this screen started. */
export interface ShadeUi {
  draft: number | null;
  tiltDraft: number | null;
  target: number | null;
  /** when the movement toward `target` was sent (ms) */
  since: number;
}

export type ShadePhase = 'idle' | 'marked' | 'moving';

export type ShadeCmd =
  | { action: 'cover.open_cover' | 'cover.close_cover' | 'cover.stop_cover'; args: Record<string, never> }
  | { action: 'cover.set_cover_position'; args: { position: number } }
  | { action: 'cover.set_cover_tilt_position'; args: { tilt_position: number } };

export type ShadeEvent =
  | { t: 'mark'; v: number }
  | { t: 'markTilt'; v: number }
  /** the one button of the card */
  | { t: 'ctx' }
  | { t: 'confirm' }
  | { t: 'cancel' }
  | { t: 'stop' }
  /** the mark's time ran out */
  | { t: 'expire' }
  /** a new reading of the shade arrived (or a render): has the movement arrived / ended? */
  | { t: 'sync' };

export const IDLE: ShadeUi = Object.freeze({ draft: null, tiltDraft: null, target: null, since: 0 });
/** an unconfirmed mark goes away after this long (the mockup's 8 seconds) - not while the shade's own panel is open */
export const MARK_TTL_MS = 8000;
/** after the command left, the shade has this long to report that it moves before the screen stops showing the movement */
export const SETTLE_MS = 15000;
/** the longest a movement is shown without the shade reporting its arrival */
export const MOVE_MAX_MS = 120000;
/** a reported position this close to the target counts as arrived */
export const ARRIVE_TOL = 2;
/** the slider snaps to a favourite position this close to it */
export const SNAP_TOL = 3;
export const MAX_FAVS = 4;

const clamp = (v: number): number => Math.max(0, Math.min(100, Math.round(v)));

/** The position the screen shows now (a cover that reports none reads as closed). */
export const cur = (s: Pick<ShadeLike, 'pos'>): number => clamp(s.pos ?? 0);

export function phaseOf(ui: ShadeUi, s: Pick<ShadeLike, 'moving'>): ShadePhase {
  if (ui.draft != null || ui.tiltDraft != null) return 'marked';
  if (ui.target != null || s.moving) return 'moving';
  return 'idle';
}

/** The target the slider and the drawing show: the mark, else the target of a movement in progress, else none. */
export function shownTarget(ui: ShadeUi, s: Pick<ShadeLike, 'moving'>): number | null {
  if (ui.draft != null) return ui.draft;
  return phaseOf(ui, s) === 'moving' ? ui.target : null;
}

/** A dragged slider value: whole percents, snapped to a favourite position near it. */
export function snap(raw: number, favs: ShadeFav[]): number {
  const v = clamp(raw);
  let best: ShadeFav | null = null;
  for (const f of favs) if (Math.abs(f.v - raw) <= SNAP_TOL && (!best || Math.abs(f.v - raw) < Math.abs(best.v - raw))) best = f;
  return best ? best.v : v;
}

/** The command that moves a shade to `v`: the ends are open / close (every cover has them), the rest a position. */
export function moveCmd(v: number): ShadeCmd {
  if (v >= 100) return { action: 'cover.open_cover', args: {} };
  if (v <= 0) return { action: 'cover.close_cover', args: {} };
  return { action: 'cover.set_cover_position', args: { position: clamp(v) } };
}

const STOP: ShadeCmd = { action: 'cover.stop_cover', args: {} };

function arrived(ui: ShadeUi, s: ShadeLike, now: number): boolean {
  if (ui.target == null) return false;
  if (now - ui.since > MOVE_MAX_MS) return true;
  if (s.moving) return false;
  const reached = s.hasPos && s.pos != null
    ? Math.abs(s.pos - ui.target) <= ARRIVE_TOL
    : (ui.target >= 100 && s.state === 'open') || (ui.target <= 0 && s.state === 'closed');
  // a shade that is not moving and never reported moving within the settle time has stopped (an obstacle, a wall switch, another stop)
  return reached || now - ui.since > SETTLE_MS;
}

/** One event of one shade: the new card state and the commands to send (in order). A shade that cannot be controlled sends nothing. */
export function step(ui: ShadeUi, s: ShadeLike, ev: ShadeEvent, now: number): { ui: ShadeUi; cmds: ShadeCmd[] } {
  const ph = phaseOf(ui, s);
  const ctl = s.can && s.ok;
  switch (ev.t) {
    case 'mark': {
      if (!ctl || !s.hasPos) return { ui, cmds: [] };
      const v = clamp(ev.v);
      // dragging during a movement stops it there (the mockup: "the movement stops and a new target is marked for confirmation")
      const cmds = ph === 'moving' ? [STOP] : [];
      return { ui: { ...ui, draft: v === cur(s) ? null : v, target: ph === 'moving' ? null : ui.target }, cmds };
    }
    case 'markTilt': {
      if (!ctl || !s.hasTilt) return { ui, cmds: [] };
      const v = clamp(ev.v);
      return { ui: { ...ui, tiltDraft: v === clamp(s.tilt ?? 0) ? null : v }, cmds: [] };
    }
    case 'ctx':
      if (!ctl) return { ui, cmds: [] };
      if (ph === 'marked') return step(ui, s, { t: 'confirm' }, now);
      if (ph === 'moving') return step(ui, s, { t: 'stop' }, now);
      // idle: the button offers the other end; the press marks it, the next press confirms it
      return { ui: { ...ui, draft: cur(s) > 0 ? 0 : 100 }, cmds: [] };
    case 'confirm': {
      if (!ctl || ph !== 'marked') return { ui, cmds: [] };
      const cmds: ShadeCmd[] = [];
      let next: ShadeUi = { ...ui, draft: null, tiltDraft: null };
      if (ui.draft != null) {
        cmds.push(moveCmd(ui.draft));
        next = { ...next, target: ui.draft, since: now };
      }
      if (ui.tiltDraft != null) cmds.push({ action: 'cover.set_cover_tilt_position', args: { tilt_position: ui.tiltDraft } });
      return { ui: next, cmds };
    }
    case 'cancel':
      return { ui: { ...ui, draft: null, tiltDraft: null }, cmds: [] };
    case 'stop':
      // stop is offered while something moves and is never gated (also for a person who only sees it moving after a reload)
      return { ui: { ...ui, draft: null, tiltDraft: null, target: null }, cmds: s.ok && s.can ? [STOP] : [] };
    case 'expire':
      return ph === 'marked' ? { ui: { ...ui, draft: null, tiltDraft: null }, cmds: [] } : { ui, cmds: [] };
    case 'sync':
      return arrived(ui, s, now) ? { ui: { ...ui, target: null }, cmds: [] } : { ui, cmds: [] };
  }
}

/** The card's one button: its icon, its words and whether it is the strong (confirm) one. */
export function ctxButton(ui: ShadeUi, s: ShadeLike): { icon: string; label: string; strong: boolean } {
  const ph = phaseOf(ui, s);
  if (ph === 'marked') return { icon: 'check', label: tr('אישור'), strong: true };
  if (ph === 'moving') return { icon: 'stop', label: tr('עצור'), strong: false };
  return cur(s) > 0 ? { icon: 'down', label: tr('סגור'), strong: false } : { icon: 'up', label: tr('פתח'), strong: false };
}

/** The status line (the card shows it without numbers - the slider carries them; the panel with numbers). `arrow` = [from, to] for
 *  the "from → to" part the screen draws itself. */
export function statusOf(ui: ShadeUi, s: ShadeLike, nums: boolean): { text: string; arrow: [number, number] | null } {
  if (!s.ok) return { text: tr('לא זמין כרגע'), arrow: null };
  const ph = phaseOf(ui, s);
  const p = cur(s);
  if (ph === 'marked') {
    if (ui.draft == null) return { text: tr('הטיה חדשה, ממתין לאישור'), arrow: null };
    if (!s.hasPos) return { text: ui.draft > 0 ? tr('לפתוח? לחצו לאישור') : tr('לסגור? לחצו לאישור'), arrow: null };
    return nums ? { text: tr('ממתין לאישור:'), arrow: [p, ui.draft] } : { text: tr('ממתין לאישור'), arrow: null };
  }
  if (ph === 'moving') {
    const to = ui.target ?? (s.state === 'opening' ? 100 : s.state === 'closing' ? 0 : null);
    const word = to == null ? tr('בתנועה') : to > p || (to === p && s.state === 'opening') ? tr('נפתח') : tr('נסגר');
    return s.hasPos && nums && ui.target != null ? { text: word + ' ·', arrow: [p, ui.target] } : { text: word, arrow: null };
  }
  if (s.pos == null) return { text: tr('מצב לא ידוע'), arrow: null };
  if (!s.hasPos) return { text: p > 50 ? tr('פתוח') : tr('סגור'), arrow: null };
  return { text: p === 0 ? tr('סגור') : p === 100 ? tr('פתוח') : tr('פתוח {p}%', { p }), arrow: null };
}

/** The confirm button's words in the panel: "אישור: 85% · הטיה 30%". */
export function confirmWords(ui: ShadeUi, s: Pick<ShadeLike, 'hasPos'>): string {
  const parts: string[] = [];
  if (ui.draft != null) parts.push(s.hasPos ? `${ui.draft}%` : ui.draft > 0 ? tr('פתיחה') : tr('סגירה'));
  if (ui.tiltDraft != null) parts.push(tr('הטיה {v}%', { v: ui.tiltDraft }));
  return parts.join(' · ');
}

// ---------------------------------------------------------------- favourite positions (owner decision 7)

/** Save a position: the percent only, sorted; refused (null) when the shade already has MAX_FAVS or the same position. */
export function addFav(favs: ShadeFav[], v: number): ShadeFav[] | null {
  const x = clamp(v);
  if (favs.length >= MAX_FAVS || favs.some((f) => f.v === x)) return null;
  return [...favs, { v: x }].sort((a, b) => a.v - b.v);
}

export function removeFav(favs: ShadeFav[], i: number): ShadeFav[] {
  return favs.filter((_f, j) => j !== i);
}

/** A name for a saved position (trimmed, spaces folded, at most 24 characters; empty = no name). */
export function renameFav(favs: ShadeFav[], i: number, name: string): ShadeFav[] {
  const n = name.split(/\s+/).filter(Boolean).join(' ').slice(0, 24);
  return favs.map((f, j) => (j !== i ? f : n ? { v: f.v, n } : { v: f.v }));
}

/** A favourite position's words on its chip: "בוקר · 85%" or "85%". */
export const favWords = (f: ShadeFav): string => (f.n ? `${f.n} · ${f.v}%` : `${f.v}%`);

// ---------------------------------------------------------------- the drawing (viewBox 0 0 100 100; the screen draws it)

/** The geometry of the shade drawing: a roller's curtain height and slat opening, a window's / gate's sliding offset. */
export function drawGeom(kind: ShadeKind, pos: number, tilt: number): { kind: ShadeKind; x: number; hgt: number; slats: number; slat: number } {
  const p = clamp(pos);
  if (kind === 'gate') return { kind, x: 10 + p * 0.44, hgt: 0, slats: 0, slat: 0 };
  if (kind === 'window') return { kind, x: 16 + p * 0.33, hgt: 0, slats: 0, slat: 0 };
  const hgt = (1 - p / 100) * 62;
  return { kind, x: 0, hgt, slats: Math.max(0, Math.round(hgt / 7)), slat: 7 * (1 - 0.62 * (clamp(tilt) / 100)) };
}

/** The position under a point of the big drawing: a roller goes up and down, a window / gate sideways (fractions of the drawing box;
 *  `fx` from the drawing's left edge, `fy` from its top). */
export function dragValue(kind: ShadeKind, fx: number, fy: number): number {
  const f = kind === 'roller' ? 1 - (fy - 0.22) / 0.62 : (fx - 0.3) / 0.4;
  return Math.round(Math.min(1, Math.max(0, f)) * 20) * 5;
}
