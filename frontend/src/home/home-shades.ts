// SHADES-HOME-2590: the shades screen of the home interface, as the owner approved it (mockup_player_shades_2026-12-08, tab "תריסים בממשק
// הבית", states 1-4; decisions 3, 4, 7 and 8 of 08.12):
// * a card per shade like a light card: the shade's drawing (by its kind), its name and state, the light slider (`.dim`, the same block)
//   with a target mark and favourite ticks, and ONE button - open / close, then "confirm" once a target is marked, "stop" while it moves;
// * dragging marks a target only; the shade moves after the confirming tap (home-shades-logic.ts `step`);
// * the shade's own panel (a tap on the drawing or the name): a large drawing that can be dragged, the position slider, the favourite
//   positions (up to 4, the percent saved, a name added in "עריכה"), the slat tilt where the cover supports it, open / stop / close;
// * 8 cards a page on a computer, 4 on a phone - no scrolling (a control screen pages).
// Commands go through the existing control path only (home-actions.ts shadeCommand -> POST /ha/entities/{id}/actions: the same
// permission, confirmation and audit as the devices screens); favourite positions through PUT /home/shades/{id}/favourites.
import { css, html, nothing, svg, type TemplateResult } from 'lit';
import { registerScreen, type ExtOvl, type HomeHost } from './home-ext';
import { hi } from './home-icons';
import { paged } from './home-logic';
import { putShadeFavs, type HShade } from './home-api';
import * as act from './home-actions';
import { describeError } from '../api/client';
import { tr } from '../i18n/msg/home';
import {
  IDLE, MARK_TTL_MS, MAX_FAVS, MOVE_MAX_MS, SETTLE_MS, addFav, confirmWords, ctxButton, cur, dragValue, drawGeom, favWords, phaseOf,
  removeFav, renameFav, shownTarget, snap, statusOf, step, type ShadeCmd, type ShadeEvent, type ShadeUi,
} from './home-shades-logic';

const MOD = 'shades';

/** The card states (one per shade id) and the panel's own editing state; module scope, one home interface per page. */
const uis = new Map<string, ShadeUi>();
const markT = new Map<string, number>();
const moveT = new Map<string, number[]>();
const sheet = { edit: false, naming: -1 };

const uiOf = (id: string): ShadeUi => uis.get(id) ?? IDLE;

function findShade(h: HomeHost, id: string): HShade | undefined {
  for (const r of h.d.rooms) {
    const s = r.shades.find((x) => x.id === id);
    if (s) return s;
  }
  return undefined;
}

const sheetOf = (h: HomeHost): string | null => (h.ovl?.type === 'ext' && h.ovl.mod === MOD ? String(h.ovl.id) : null);

/** The timers of a shade's card: an unconfirmed mark expires (not while its panel is open); a movement is looked at again after the
 *  settle time and at its longest (the render's `sync` decides whether it arrived). */
function arm(h: HomeHost, id: string) {
  const ui = uiOf(id);
  window.clearTimeout(markT.get(id));
  markT.delete(id);
  if (ui.draft != null || ui.tiltDraft != null) {
    const tick = () => {
      if (sheetOf(h) === id) { markT.set(id, window.setTimeout(tick, MARK_TTL_MS)); return; }
      const s = findShade(h, id);
      if (s) fire(h, s, { t: 'expire' });
    };
    markT.set(id, window.setTimeout(tick, MARK_TTL_MS));
  }
  if (ui.target != null && !moveT.has(id)) {
    moveT.set(id, [SETTLE_MS + 100, MOVE_MAX_MS + 100].map((ms) => window.setTimeout(() => { moveT.delete(id); h.requestUpdate(); }, ms)));
  }
  if (ui.target == null && moveT.has(id)) {
    for (const t of moveT.get(id) ?? []) window.clearTimeout(t);
    moveT.delete(id);
  }
}

function send(h: HomeHost, s: HShade, c: ShadeCmd) {
  void act.shadeCommand(s, c).then((o) => {
    if (!o.ok && !o.superseded) {
      h.toast(o.note || tr('הפעולה לא הצליחה.'), null, o.unknown ? 'warn' : '');
      // a refused movement never started: the card stops showing it (an unknown answer keeps it - the shade may be moving)
      if (!o.unknown && c.action !== 'cover.stop_cover' && c.action !== 'cover.set_cover_tilt_position') {
        uis.set(s.id, { ...uiOf(s.id), target: null });
        arm(h, s.id);
      }
    }
    h.scheduleRefresh(900);
    h.requestUpdate();
  });
}

/** One event of one shade: the new card state, its commands sent, its timers set, the screen drawn again. */
function fire(h: HomeHost, s: HShade, ev: ShadeEvent) {
  if (ev.t !== 'stop' && ev.t !== 'expire' && ev.t !== 'cancel' && !s.can) {
    h.toast(tr('אין הרשאה להזיז את התריס הזה.'));
    return;
  }
  const r = step(uiOf(s.id), s, ev, Date.now());
  uis.set(s.id, r.ui);
  for (const c of r.cmds) send(h, s, c);
  arm(h, s.id);
  h.requestUpdate();
}

/** The render's look at a movement: arrived (or ended) -> the card is idle again. */
function sync(h: HomeHost, s: HShade): ShadeUi {
  const ui = uiOf(s.id);
  if (ui.target == null) return ui;
  const r = step(ui, s, { t: 'sync' }, Date.now());
  if (r.ui !== ui) {
    uis.set(s.id, r.ui);
    queueMicrotask(() => arm(h, s.id));
  }
  return r.ui;
}

function byEl(h: HomeHost, el: HTMLElement): HShade | undefined {
  return findShade(h, el.dataset.id ?? sheetOf(h) ?? '');
}

// ---------------------------------------------------------------- the drawing (owner decision 8: roller, window, gate)

function drawing(s: HShade, ui: ShadeUi) {
  const tgt = shownTarget(ui, s);
  const tilt = ui.tiltDraft ?? s.tilt ?? 0;
  const g = drawGeom(s.kind, cur(s), tilt);
  if (g.kind === 'gate') {
    const bars = [0, 1, 2, 3, 4].map((i) => svg`<path class="s" d=${`M${g.x + 5 + i * 8.5} 44v40`}></path>`);
    return html`<svg class="sd" viewBox="0 0 100 100" aria-hidden="true" data-kind="gate"><path class="f" d="M2 88h96"></path><path class="s" d="M56 60h42M56 72h42"></path>${tgt != null ? svg`<rect class="t" x=${drawGeom('gate', tgt, 0).x} y="42" width="44" height="44" rx="2"></rect>` : nothing}<rect class="b" x=${g.x} y="42" width="44" height="44" rx="2"></rect>${bars}<rect class="f" x=${g.x} y="42" width="44" height="44" rx="2"></rect><rect class="k" x="4" y="32" width="7" height="56" rx="2"></rect><rect class="k" x="54" y="32" width="7" height="56" rx="2"></rect></svg>`;
  }
  if (g.kind === 'window') {
    return html`<svg class="sd" viewBox="0 0 100 100" aria-hidden="true" data-kind="window"><rect class="g" x="50" y="20" width="34" height="60"></rect>${tgt != null ? svg`<rect class="t" x=${drawGeom('window', tgt, 0).x} y="20" width="34" height="60"></rect>` : nothing}<rect class="g sash" x=${g.x} y="20" width="34" height="60"></rect><rect class="f" x=${g.x} y="20" width="34" height="60"></rect><path class="f" d=${`M${g.x + 5} 44v12`}></path><path class="f" d="M50 20v60"></path><rect class="f" x="12" y="16" width="76" height="68" rx="3"></rect><path class="f" d="M8 88h84"></path></svg>`;
  }
  const slats: TemplateResult[] = [];
  if (g.hgt > 0 && tilt < 8) {
    slats.push(svg`<rect class="b" x="18" y="22" width="64" height=${g.hgt}></rect>`);
    for (let i = 1; i < g.slats; i++) slats.push(svg`<path class="s" d=${`M18 ${22 + i * 7}h64`}></path>`);
  } else {
    for (let i = 0; i < g.slats; i++) slats.push(svg`<rect class="b" x="18" y=${22 + i * 7 + (7 - g.slat) / 2} width="64" height=${g.slat}></rect>`);
  }
  const ty = tgt != null ? 22 + (1 - tgt / 100) * 62 : null;
  return html`<svg class="sd" viewBox="0 0 100 100" aria-hidden="true" data-kind="roller"><rect class="g" x="18" y="22" width="64" height="62"></rect><path class="s" d="M50 22v62"></path>${slats}<path class="f" d=${`M18 ${22 + g.hgt}h64`}></path>${ty != null ? svg`<path class="t" d=${`M14 ${ty}h72`}></path>` : nothing}<rect class="f" x="18" y="22" width="64" height="62"></rect><rect class="k" x="12" y="10" width="76" height="12" rx="3"></rect><path class="f" d="M10 88h80"></path></svg>`;
}

const arrow = (a: number, b: number) => html`<span class="arr"><span class="num">${a}%</span>${hi('fwd', 'flip')}<span class="num">${b}%</span></span>`;

function statusLine(ui: ShadeUi, s: HShade, nums: boolean) {
  const st = statusOf(ui, s, nums);
  return html`${st.text}${st.arrow ? html` ${arrow(st.arrow[0], st.arrow[1])}` : nothing}`;
}

// ---------------------------------------------------------------- the slider (the lights' `.dim` block, with a target mark)

function slider(h: HomeHost, s: HShade, ui: ShadeUi, what: 'pos' | 'tilt') {
  const now = what === 'pos' ? cur(s) : Math.round(s.tilt ?? 0);
  const tgt = what === 'pos' ? shownTarget(ui, s) : ui.tiltDraft;
  const has = tgt != null && tgt !== now;
  const onInput = (ev: Event) => {
    const v = +(ev.target as HTMLInputElement).value;
    fire(h, s, what === 'pos' ? { t: 'mark', v: snap(v, s.favs) } : { t: 'markTilt', v });
  };
  const onKey = (ev: KeyboardEvent) => {
    if (ev.key === 'Enter' && phaseOf(uiOf(s.id), s) === 'marked') { ev.preventDefault(); fire(h, s, { t: 'confirm' }); }
    else if (ev.key === 'Escape' && phaseOf(uiOf(s.id), s) === 'marked') { ev.preventDefault(); ev.stopPropagation(); fire(h, s, { t: 'cancel' }); }
  };
  const label = (what === 'pos' ? tr('מיקום') : tr('הטיית שלבים')) + ': ' + s.name;
  return html`<label class=${'dim shd-dim' + (has ? ' tgt' : '')} data-shd=${what}><span class="dim-fill" style=${`transform:scaleX(${now / 100})`}></span>${has ? html`<span class="dim-ghost" style=${`inset-inline-start:${Math.min(now, tgt)}%;inline-size:${Math.abs(tgt - now)}%`}></span><span class="dim-mark" style=${`inset-inline-start:${tgt}%`}></span>` : nothing}${what === 'pos' ? s.favs.map((f) => html`<i class="dim-tick" style=${`inset-inline-start:${f.v}%`}></i>`) : nothing}<input type="range" min="0" max="100" step="5" .value=${String(has ? tgt : now)} ?disabled=${!s.can} aria-label=${label} aria-valuetext=${has ? tr('{a}% עכשיו, יעד {b}%', { a: now, b: tgt }) : `${now}%`} @input=${onInput} @keydown=${onKey}><span class="dim-v">${has ? arrow(now, tgt) : html`<span class="num">${now}%</span>`}</span></label>`;
}

// ---------------------------------------------------------------- the card

/** The card's own parts - the drawing, the name and state, the slider (or "open / close only") and the one button - shared by the shades
 *  screen's card and the favourites widget of the home / room screens (SHADES-CARDS-2600): the same state, actions and panel. */
function parts(h: HomeHost, s: HShade, ui: ShadeUi, withRoom: boolean) {
  const b = ctxButton(ui, s);
  const room = withRoom ? ' · ' + (h.roomById(s.room)?.name ?? '') : '';
  const open = tr('פתח את החלונית של {name}', { name: s.name });
  return html`<button class="shd-dr" data-act="shdOpen" data-id=${s.id} ?disabled=${!s.ok} aria-label=${open}>${drawing(s, ui)}</button>
    <button class="ln" data-act="shdOpen" data-id=${s.id} ?disabled=${!s.ok}><b class="clamp1">${s.name}</b><span class="muted clamp1" data-shd-st>${statusLine(ui, s, false)}${room}</span></button>
    ${s.hasPos ? slider(h, s, ui, 'pos') : html`<div class="dim shd-dim off">${tr('פתיחה וסגירה בלבד')}</div>`}
    <button class=${'rb shd-ctx' + (b.strong ? ' go' : '')} data-act="shdCtx" data-id=${s.id} ?disabled=${!s.can} aria-label=${b.label + ': ' + s.name}>${hi(b.icon)}</button>`;
}

const look = (ui: ShadeUi, s: HShade): string => (s.ok ? '' : ' na') + (phaseOf(ui, s) === 'marked' ? ' marked' : '');

function card(h: HomeHost, s: HShade, multi: boolean) {
  const ui = sync(h, s);
  return html`<div class=${'tile lcard shd' + look(ui, s)} data-ft="shade" data-fid=${s.id} data-phase=${phaseOf(ui, s)}>
    ${parts(h, s, ui, multi)}${h.star({ t: 'shade', id: s.id })}</div>`;
}

/** SHADES-CARDS-2600: a shade in the favourites of the home screen and of a room screen - the shades screen's card in the widget's cell
 *  (no star: the widget is the favourite; edit mode removes it). `withRoom` = the shade is not in the room on screen. */
export function shadeWidget(h: HomeHost, s: HShade, withRoom: boolean) {
  const ui = sync(h, s);
  return html`<div class=${'wshd' + look(ui, s)} data-phase=${phaseOf(ui, s)}>${parts(h, s, ui, withRoom)}</div>`;
}

function screen(h: HomeHost) {
  const rs = h.scopeRooms();
  let list = rs.flatMap((r) => r.shades);
  const open = list.filter((s) => (s.pos ?? 0) > 0).length;
  if (h.shadesOnly) list = list.filter((s) => (s.pos ?? 0) > 0);
  const pg = paged(list, h.phone ? 4 : 8, h.pg('shades'));
  const multi = rs.length > 1;
  return html`${h.head(open === 0 ? tr('כל התריסים סגורים') : open === 1 ? tr('תריס אחד פתוח') : tr('{open} תריסים פתוחים', { open }), h.scopeWord(), html`<button class="hbtn" data-act="shadesAll" data-v="open">${hi('up')}<span class="bt">${tr('פתח הכל')}</span></button><button class="hbtn" data-act="shadesAll" data-v="close">${hi('down')}<span class="bt">${tr('סגור הכל')}</span></button>`)}
    <div class="bar wrap">${h.scopeSeg()}${h.onlySeg('shadesOnly', h.shadesOnly, tr('פתוחים'))}</div><div class="card-grid shd-grid">${pg.items.length ? pg.items.map((s) => card(h, s, multi))
      : h.empty('shade', h.shadesOnly ? tr('אין תריס פתוח ') + h.scopeWord() : tr('אין תריסים ') + h.scopeWord(), tr('בחרו "כל הבית" או "הכל" כדי לראות עוד.'))}</div>${h.pager('shades', pg.pages)}`;
}

// ---------------------------------------------------------------- the shade's own panel

function bigDrag(h: HomeHost, s: HShade) {
  let down = false;
  const at = (ev: PointerEvent) => {
    const box = (ev.currentTarget as HTMLElement).querySelector('svg')?.getBoundingClientRect();
    if (!box || !box.width || !box.height) return;
    // the drawing is never mirrored (geometry, like the maps): its left edge is the left edge in both languages
    fire(h, s, { t: 'mark', v: snap(dragValue(s.kind, (ev.clientX - box.left) / box.width, (ev.clientY - box.top) / box.height), s.favs) });
  };
  return {
    down: (ev: PointerEvent) => { if (!s.can || !s.hasPos) return; down = true; (ev.currentTarget as HTMLElement).setPointerCapture?.(ev.pointerId); at(ev); },
    move: (ev: PointerEvent) => { if (down) at(ev); },
    up: () => { down = false; },
  };
}

function foot(s: HShade, ui: ShadeUi) {
  const ph = phaseOf(ui, s);
  if (ph === 'marked') {
    return html`<button class="hbtn quiet" data-act="shdCancel">${tr('ביטול')}</button><button class="hbtn strong" data-act="shdConfirm" ?disabled=${!s.can}>${hi('check')}<span class="clamp1">${tr('אישור:')} <span class="num">${confirmWords(ui, s)}</span></span></button>`;
  }
  const p = cur(s);
  const moving = ph === 'moving';
  return html`<button class="hbtn" data-act="shdGo" data-v="100" ?disabled=${!s.can || (p >= 100 && !moving)}>${hi('up')}${tr('פתח')}</button><button class="hbtn" data-act="shdStop" ?disabled=${!moving || !s.can}>${hi('stop')}${tr('עצור')}</button><button class="hbtn" data-act="shdGo" data-v="0" ?disabled=${!s.can || (p <= 0 && !moving)}>${hi('down')}${tr('סגור')}</button>`;
}

function favRow(h: HomeHost, s: HShade, ui: ShadeUi) {
  if (sheet.naming >= 0 && sheet.naming < s.favs.length) {
    const f = s.favs[sheet.naming];
    const save = (ev: Event) => {
      const root = (ev.currentTarget as HTMLElement).closest('.shd-name');
      const v = root?.querySelector('input')?.value ?? '';
      sheet.naming = -1;
      void saveFavs(h, s, renameFav(s.favs, s.favs.indexOf(f), v));
    };
    return html`<div class="shd-name"><input type="text" maxlength="24" .value=${f.n ?? ''} placeholder=${tr('שם (לא חובה)')} aria-label=${tr('שם למיקום {v}%', { v: f.v })} @keydown=${(ev: KeyboardEvent) => { if (ev.key === 'Enter') save(ev); }}><button class="hbtn sm strong" @click=${save}>${tr('שמירה')}</button></div>`;
  }
  const edit = sheet.edit && s.can;
  const chips = s.favs.map((f, i) => edit
    ? html`<span class="chip2 sm shd-fav edit"><button class="shd-fn" data-act="shdFavName" data-i=${i} aria-label=${tr('שם למיקום {v}%', { v: f.v })}>${hi('edit')}<span class="clamp1">${favWords(f)}</span></button><button class="shd-rm" data-act="shdFavRm" data-i=${i} aria-label=${tr('הסר את המיקום {v}%', { v: f.v })}>${hi('x')}</button></span>`
    : html`<button class="chip2 sm shd-fav" data-act="shdFav" data-i=${i} ?disabled=${!s.can} aria-pressed=${String(shownTarget(ui, s) === f.v)}><span class="clamp1">${favWords(f)}</span></button>`);
  const v = ui.draft ?? cur(s);
  const can = s.can && !edit && s.favs.length < MAX_FAVS && !s.favs.some((f) => f.v === v);
  return html`<div class="favs shd-favs">${chips}${can ? html`<button class="chip2 sm shd-add" data-act="shdFavAdd">${hi('plus')}<span class="clamp1">${tr('שמור את המיקום הנוכחי')}</span></button>` : nothing}${!s.favs.length && !can ? html`<span class="muted">${tr('אין מיקומים שמורים')}</span>` : nothing}</div>`;
}

function panel(h: HomeHost, o: ExtOvl) {
  const s = findShade(h, String(o.id));
  if (!s) return nothing;
  const ui = sync(h, s);
  const drag = bigDrag(h, s);
  const kind = s.kind === 'roller' ? 'y' : 'x';
  const body = html`<div class="shd-big${s.hasPos && s.can ? '' : ' fixed'}" data-axis=${kind} @pointerdown=${drag.down} @pointermove=${drag.move} @pointerup=${drag.up} @pointercancel=${drag.up}>${drawing(s, ui)}${s.hasPos && s.can ? html`<span class="shd-cap">${tr('אפשר גם לגרור את הציור')}</span>` : nothing}</div>
    <div class="shd-col"><div class="shd-hd"><div class="shd-t"><h2 class="clamp1">${s.name}</h2><p class="muted clamp1" data-shd-sst>${h.roomById(s.room)?.name ?? ''} · ${statusLine(ui, s, true)}</p></div><button class="rb" data-act="shdClose" aria-label=${tr('סגור')}>${hi('x')}</button></div>
      ${s.hasPos ? html`<div class="shd-lb"><span>${tr('מיקום')}</span></div>${slider(h, s, ui, 'pos')}
        <div class="shd-lb"><span>${tr('מיקומים מועדפים')}</span>${s.favs.length && s.can ? html`<button data-act="shdFavEdit">${sheet.edit ? tr('סיום') : tr('עריכה')}</button>` : nothing}</div>${favRow(h, s, ui)}`
        : html`<p class="muted">${s.kind === 'gate' ? tr('לשער הזה אין מיקום חלקי, ולכן אין סליידר: רק פתיחה, עצירה וסגירה.') : tr('לתריס הזה אין מיקום חלקי, ולכן אין סליידר: רק פתיחה, עצירה וסגירה.')}</p>`}
      ${s.hasTilt ? html`<div class="shd-lb"><span>${tr('הטיית שלבים')}</span></div>${slider(h, s, ui, 'tilt')}` : nothing}
      <div class="shd-foot">${foot(s, ui)}</div></div>`;
  return html`<div class="hscrim" data-act="shdClose"></div><section class=${'sheet shd-sheet ' + (h.phone ? 'bottom' : 'dialog')} role="dialog" aria-modal="true" aria-label=${s.name} data-shd-sheet=${s.id}>${h.phone ? html`<span class="grab" aria-hidden="true"></span>` : nothing}${body}</section>`;
}

async function saveFavs(h: HomeHost, s: HShade, list: HShade['favs']) {
  const prev = s.favs;
  s.favs = list;
  h.requestUpdate();
  try {
    const r = await putShadeFavs(s.id, list);
    s.favs = r.favourites;
  } catch (err) {
    s.favs = prev;
    h.toast(describeError(err));
  }
  if (!s.favs.length) sheet.edit = false;
  h.requestUpdate();
}

registerScreen((h: HomeHost) => ({
  id: MOD,
  names: ['shades'],
  render: () => screen(h),
  leave: () => {
    for (const t of markT.values()) window.clearTimeout(t);
    markT.clear();
    for (const [id, ui] of uis) uis.set(id, { ...ui, draft: null, tiltDraft: null });
  },
  ovl: (o) => panel(h, o),
  acts: {
    shdOpen: (el) => {
      const s = byEl(h, el);
      if (!s || !s.ok) return;
      sheet.edit = false;
      sheet.naming = -1;
      h.ovl = { type: 'ext', mod: MOD, id: s.id };
    },
    shdClose: () => {
      const s = findShade(h, sheetOf(h) ?? '');
      h.ovl = null;
      sheet.edit = false;
      sheet.naming = -1;
      if (s) fire(h, s, { t: 'cancel' });
    },
    shdCtx: (el) => { const s = byEl(h, el); if (s) fire(h, s, { t: 'ctx' }); },
    shdConfirm: (el) => { const s = byEl(h, el); if (s) fire(h, s, { t: 'confirm' }); },
    shdCancel: (el) => { const s = byEl(h, el); if (s) fire(h, s, { t: 'cancel' }); },
    shdStop: (el) => { const s = byEl(h, el); if (s) fire(h, s, { t: 'stop' }); },
    shdGo: (el) => {
      const s = byEl(h, el);
      if (!s) return;
      const v = Number(el.dataset.v);
      // a shade without a position: the end is marked as a draft too, and the confirm sends open / close
      if (!s.hasPos) {
        if (phaseOf(uiOf(s.id), s) === 'moving') fire(h, s, { t: 'stop' });
        uis.set(s.id, { ...uiOf(s.id), draft: v });
        arm(h, s.id);
        h.requestUpdate();
        return;
      }
      fire(h, s, { t: 'mark', v });
    },
    shdFav: (el) => {
      const s = byEl(h, el);
      const f = s?.favs[Number(el.dataset.i)];
      if (s && f) fire(h, s, { t: 'mark', v: f.v });
    },
    shdFavAdd: (el) => {
      const s = byEl(h, el);
      if (!s) return;
      const next = addFav(s.favs, uiOf(s.id).draft ?? cur(s));
      if (next) void saveFavs(h, s, next);
    },
    shdFavEdit: () => { sheet.edit = !sheet.edit; sheet.naming = -1; h.requestUpdate(); },
    shdFavRm: (el) => { const s = byEl(h, el); if (s) void saveFavs(h, s, removeFav(s.favs, Number(el.dataset.i))); },
    shdFavName: (el) => { sheet.naming = Number(el.dataset.i); h.requestUpdate(); },
  },
}));

/** SHADES-HOME-2590: the shades screen's own rules (the mockup's `.lcard.A`, the drawings, the slider's target mark, the panel). Sizes in
 *  rem / the home tokens (design ratchet), colours from the home theme's own tokens (every theme and both schemes). */
export const homeShadesStyles = css`
.lcard.shd {grid-template-columns: var(--hit) minmax(0, 1fr) minmax(0, 1.25fr) var(--hit) var(--hit); gap: .75rem; padding: 0 .875rem;}
.lcard.shd.na {opacity: .55;}
/* SHADES-CARDS-2600: the card in a favourites widget (a wide cell): the drawing, the name and the one button, the slider under them - the
   light widget's two rows (.wl2); one row on a phone, as the light widget there */
.wshd {display: grid; grid-template-columns: var(--hit) minmax(0, 1fr) var(--hit); grid-template-rows: auto auto; align-items: center; gap: .5rem .75rem; inline-size: 100%; min-inline-size: 0;}
.wshd.na {opacity: .55;}
.wshd .ln b {font-size: var(--f-body); font-weight: 600; color: var(--hs-heading);}
.wshd .shd-dim {grid-column: 1 / -1; grid-row: 2;}
.wshd .shd-ctx {grid-column: 3; grid-row: 1;}
.lcard.shd .ln, .wshd .ln {display: grid; min-inline-size: 0; align-content: center; text-align: start; min-block-size: var(--hit); cursor: pointer;}
.lcard.shd .rb, .wshd .rb {inline-size: var(--hit); block-size: var(--hit);}
.shd-dr {inline-size: var(--hit); block-size: var(--hit); border-radius: var(--r-ctl); display: grid; place-items: center; color: var(--hs-heading); transition: transform 120ms var(--hs-ease);}
.hs .shd-dr {background: var(--hs-surface-2);}
.shd-dr:active {transform: scale(.96);}
.shd-dr svg {inline-size: 2.75rem; block-size: 2.75rem;}
.hs .rb.shd-ctx.go {background: var(--hs-accent); color: var(--hs-white);}
.shd-dim {block-size: var(--hit);}
.shd-dim.off {cursor: default; display: grid; place-items: center; font-size: var(--f-sm); color: var(--hs-text-3); text-align: center;}
.shd-dim .dim-ghost {position: absolute; inset-block: 0; background: var(--hs-accent-soft); pointer-events: none;}
.shd-dim .dim-mark {position: absolute; inset-block: .625rem; inline-size: .25rem; border-radius: .125rem; background: var(--hs-lit); margin-inline-start: -.125rem; pointer-events: none;}
.shd-dim .dim-tick {position: absolute; inset-block-start: 0; inline-size: .125rem; block-size: .4375rem; border-radius: 0 0 .125rem .125rem; background: var(--hs-text-3); margin-inline-start: -.0625rem; opacity: .7; pointer-events: none;}
.dim.shd-dim .dim-v, .dim.shd-dim .dim-v:dir(ltr) {left: auto; right: auto; inset-inline-start: .875rem; display: flex; gap: .3125rem;}
.shd-dim input {touch-action: none;}
.arr {display: inline-flex; align-items: center; gap: .3125rem; vertical-align: middle;}
.arr .hi {inline-size: .9375rem; block-size: .9375rem;}
.sd {direction: ltr;}
.sd .f {stroke: var(--hs-heading); fill: none; stroke-width: 2; vector-effect: non-scaling-stroke; stroke-linecap: round; stroke-linejoin: round;}
.sd .g {fill: var(--hs-accent-soft);}
.sd .g.sash {opacity: .85;}
.sd .b {fill: var(--hs-dim-fill);}
.sd .s {stroke: var(--hs-text-3); stroke-width: 1; vector-effect: non-scaling-stroke; fill: none;}
.sd .t {stroke: var(--hs-lit); stroke-width: 2; vector-effect: non-scaling-stroke; stroke-dasharray: 4 4; fill: none;}
.sd .k {fill: var(--hs-surface-3); stroke: var(--hs-heading); stroke-width: 2; vector-effect: non-scaling-stroke;}
.sheet.dialog.shd-sheet {inline-size: min(41.25rem, calc(100vw - 2rem)); padding: 1.5rem; grid-template-columns: 14.375rem minmax(0, 1fr); gap: 1.25rem; justify-items: stretch; align-items: start;}
.sheet.bottom.shd-sheet {grid-template-columns: minmax(0, 1fr); gap: .625rem;}
.shd-big {position: relative; border-radius: 1.375rem; background: var(--hs-surface-2); display: grid; place-items: center; aspect-ratio: 1; touch-action: none; cursor: ns-resize; user-select: none; -webkit-user-select: none;}
.shd-big[data-axis="x"] {cursor: ew-resize;}
.shd-big.fixed {cursor: default;}
.shd-big svg {inline-size: 86%; block-size: 86%;}
/* RELEASE-2600-ALL: its own class - sw-home's generic .cap (the photo caption: a dark scrim band, white ink) drew a dark band under this
   hint in every scheme (light: dark ink on it). Plain secondary ink on the drawing's own surface, in the module's tokens. */
.shd-big .shd-cap {position: absolute; inset-inline: 0; inset-block-end: .5rem; text-align: center; font-size: .8125rem; font-weight: 500; color: var(--hs-text-2); pointer-events: none;}
.sheet.bottom .shd-big {aspect-ratio: auto; block-size: 9.375rem;}
.sheet.bottom .shd-big svg {inline-size: auto; block-size: 88%;}
.shd-sheet .shd-dim {block-size: 3rem;}
.shd-col {display: grid; gap: .625rem; align-content: start; min-inline-size: 0;}
.shd-hd {display: flex; align-items: flex-start; justify-content: space-between; gap: .625rem;}
.shd-t {min-inline-size: 0;}
.shd-t h2 {font-size: 1.5rem; font-weight: 700; color: var(--hs-heading); line-height: 1.2;}
.sheet.bottom .shd-t h2 {font-size: 1.3125rem;}
.shd-lb {display: flex; justify-content: space-between; align-items: baseline; font-size: var(--f-sm); color: var(--hs-text-2); font-weight: 500; margin-block-end: -.25rem;}
.shd-lb button {color: var(--hs-accent-text); font-weight: 600; min-block-size: 2.75rem; padding: 0 .25rem; margin-block: -.375rem;}
.shd-favs {display: flex; gap: .5rem; flex-wrap: wrap; align-items: center;}
.shd-sheet .chip2.sm {min-block-size: 2.75rem; padding: 0 1rem !important; border-radius: 62.4375rem; font-size: var(--f-sm); background: var(--hs-surface-3); color: var(--hs-heading); gap: .375rem; max-inline-size: 100%;}
.shd-sheet .chip2.sm[aria-pressed="true"] {background: var(--hs-accent-soft); color: var(--hs-accent-text); font-weight: 600;}
.shd-sheet .chip2 .hi {inline-size: 1.125rem; block-size: 1.125rem;}
.shd-fav.edit {padding-block: 0 !important; padding-inline: .75rem .25rem !important; display: inline-flex; align-items: center;}
.shd-fav.edit button {min-block-size: 2.75rem; display: inline-flex; align-items: center; gap: .375rem; min-inline-size: 0;}
.shd-fav.edit .shd-rm {inline-size: 2.75rem; justify-content: center; border-radius: 50%;}
.shd-name {display: flex; gap: .5rem; align-items: center;}
.shd-name input {flex: 1; min-inline-size: 0; min-block-size: 2.75rem; border-radius: var(--r-ctl); border: .0625rem solid var(--hs-border-strong); background: var(--hs-surface-2); color: var(--hs-text); padding: 0 .875rem; font-size: 1rem;}
.shd-foot {display: flex; gap: .625rem; align-items: center; margin-block-start: .375rem;}
.shd-foot .hbtn {flex: 1; padding: 0 .75rem; min-inline-size: 0;}
.shd-foot .hbtn.strong {flex: 2;}
.sheet.bottom .shd-foot .hbtn {min-block-size: 3.25rem; font-size: var(--f-sm);}
@media (max-width: 43.75em), (max-width: 56.1875em) and (orientation: portrait) {
.lcard.shd {grid-template-columns: var(--hit) minmax(0, 1fr) var(--hit) var(--hit); grid-template-rows: auto auto; gap: .375rem .625rem; padding: .375rem .75rem; align-content: center;}
.lcard.shd .shd-dim {grid-column: 1 / -1; grid-row: 2; block-size: var(--hit);}
.lcard.shd .ln {min-block-size: var(--hit);}
.lcard.shd .rb, .lcard.shd .star {inline-size: var(--hit); block-size: var(--hit);}
.lcard.shd .star {grid-column: auto; grid-row: auto;}
.lcard.shd .shd-dr {inline-size: var(--hit); block-size: var(--hit); border-radius: .75rem;}
.lcard.shd .shd-dr svg {inline-size: 2.125rem; block-size: 2.125rem;}
.wshd {grid-template-columns: var(--hit) minmax(0, 1fr) minmax(0, 1.2fr) var(--hit); grid-template-rows: auto; gap: .5rem;}
.wshd .shd-dim, .wshd .shd-ctx {grid-column: auto; grid-row: auto;}
.wshd .shd-dr {border-radius: .75rem;}
.wshd .shd-dr svg {inline-size: 2.125rem; block-size: 2.125rem;}
}
`;
