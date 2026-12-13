/**
 * CR-LIVEEVENT100: the open-incident state the shell draws on every screen (the "אירוע פעיל" pill beside the corner, the red dots on the
 * security icon and on the "אירוע חי" tab). One small read (GET /incidents/summary) every POLL_MS while the module is on and the tab is
 * visible; nothing at all while it is off. Navigation only: the page itself and every route check the permissions.
 */
import { incidentSummary, type IncidentSummary } from '../api/incidents';
import { storedText, storeText } from '../api/safe-storage';
import { applyIncidents } from '../shell/nav';

export const POLL_MS = 15_000;

let timer = 0;
let running = false;
let current: IncidentSummary = { enabled: false, open: 0, latest_id: null, red_dot: 'active' };
const listeners = new Set<(s: IncidentSummary) => void>();

export function incidentState(): IncidentSummary {
  return current;
}

export function onIncidentState(fn: (s: IncidentSummary) => void): () => void {
  listeners.add(fn);
  fn(current);
  return () => listeners.delete(fn);
}

// ---------------------------------------------------------------- ALARM-PROCEDURE-2660: the station's automatic jump (owner Q3 of the ideas
// page 12.12, recommendation a): a setting of THIS computer, off by default, meant for the control room. When it is on and a NEW incident
// opens (an id this station has not seen since it loaded), the station moves to the incident page, where the nearest cameras come up live
// (the page's own camera panel, its permissions and live budget). Never while the operator is already on an incident page, and never
// while they are typing (a half-written note or form is not thrown away).

export const STATION_AUTO_OPEN_KEY = 'sw.incidents.station.autoOpen';

export function stationAutoOpen(): boolean {
  return storedText(STATION_AUTO_OPEN_KEY) === '1';
}

export function setStationAutoOpen(on: boolean): void {
  storeText(STATION_AUTO_OPEN_KEY, on ? '1' : '0');
}

/** Whether a summary answer makes the station jump: a new open incident, the station switch on, not on an incident page already and not typing.
 * `known` is every latest id this station has seen; `null` = the first answer since loading (never a jump: those incidents were already open). */
export function shouldJump(known: ReadonlySet<string> | null, s: IncidentSummary, stationOn: boolean, hash: string, typing: boolean): boolean {
  if (!known || !stationOn || !s.enabled || !s.open || !s.latest_id || known.has(s.latest_id)) return false;
  if (/^#\/investigate\/incidents\/[^/?]+/.test(hash)) return false;
  return !typing;
}

/** The focused element through the open shadow roots: an input, a text area or an editable element means the operator is typing. */
function typingNow(): boolean {
  let el: Element | null = typeof document !== 'undefined' ? document.activeElement : null;
  while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
  if (!el) return false;
  const tag = el.tagName.toLowerCase();
  return tag === 'textarea' || (tag === 'input' && !['checkbox', 'radio', 'button', 'submit'].includes((el as HTMLInputElement).type)) || (el as HTMLElement).isContentEditable;
}

let known: Set<string> | null = null;

function publish(s: IncidentSummary) {
  current = s;
  applyIncidents(s.enabled, s.open, s.red_dot);
  if (typeof window !== 'undefined' && shouldJump(known, s, stationAutoOpen(), window.location.hash, typingNow()) && s.latest_id) {
    window.location.hash = `#/investigate/incidents/${encodeURIComponent(s.latest_id)}`;
  }
  if (s.enabled) {
    known ??= new Set();
    if (s.latest_id) known.add(s.latest_id);
  }
  listeners.forEach((fn) => fn(s));
}

/** Read the summary now (after an open / close on the page, or when the module was switched in Settings). */
export async function refreshIncidents(): Promise<void> {
  if (!running) return;
  try {
    publish(await incidentSummary());
  } catch {
    /* a failed read keeps the last answer; the next poll tries again */
  }
}

function tick() {
  window.clearTimeout(timer);
  if (!running) return;
  if (document.visibilityState === 'visible') void refreshIncidents();
  timer = window.setTimeout(tick, POLL_MS);
}

/** Start (module on) or stop (module off) the poll. `on` comes from `/me` modules.incidents. */
export function startIncidents(on: boolean): void {
  if (!on) {
    running = false;
    window.clearTimeout(timer);
    publish({ enabled: false, open: 0, latest_id: null, red_dot: current.red_dot });
    return;
  }
  applyIncidents(true, current.open, current.red_dot);
  if (running) return;
  running = true;
  tick();
}
