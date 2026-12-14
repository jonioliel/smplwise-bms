/**
 * CR-LIVEEVENT100: the open-incident state the shell draws on every screen (the "אירוע פעיל" pill beside the corner, the red dots on the
 * security icon and on the "אירוע חי" tab). One small read (GET /incidents/summary) every POLL_MS while the module is on and the tab is
 * visible; nothing at all while it is off. Navigation only: the page itself and every route check the permissions.
 * ALARM-FOLLOWUPS-2641: this is all of the live event mode the entry chunk carries. The pages' calls and demo data (api/incidents.ts), the
 * words (i18n/incidents.ts) and the station's automatic jump (incidents/jump.ts) are on-demand chunks (scripts/lazy-tags-check.mjs).
 */
import { get } from '../api/client';
import type { IncidentSummary } from '../api/incidents';
import { storedText, storeText } from '../api/safe-storage';
import { isApi } from '../api/session';
import { chunkLoader } from '../components/chunk-loader';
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

/** Tell the shell to draw again (a jump started or stopped waiting: the pill). */
export function notifyIncidents(): void {
  listeners.forEach((fn) => fn(current));
}

// ---------------------------------------------------------------- the station's automatic jump (incidents/jump.ts): its switch and its chunk

const STATION_AUTO_OPEN_KEY = 'sw.incidents.station.autoOpen';

export function stationAutoOpen(): boolean {
  return storedText(STATION_AUTO_OPEN_KEY) === '1';
}

export function setStationAutoOpen(on: boolean): void {
  storeText(STATION_AUTO_OPEN_KEY, on ? '1' : '0');
}

/** What incidents/jump.ts offers once its chunk ran. */
export interface StationJump {
  note(answers: readonly IncidentSummary[]): void;
  pending(): string | null;
  go(): void;
}
let station: StationJump | null = null;
/** The answers that came before the chunk did. The first only tells what was open already, so nothing is late as long as the chunk lands
 *  before the second one, a poll later; a chunk that failed is asked for again with every poll, and then catches up on all of them. */
let held: IncidentSummary[] = [];
const HELD_MAX = 40;
const loadStation = chunkLoader(() => import('./jump'), 'incident station jump', () => !!station);

/** Called by incidents/jump.ts when its chunk runs. */
export function attachStationJump(j: StationJump): void {
  if (station) return;
  station = j;
  const answers = held;
  held = [];
  if (!answers.length) return;
  j.note(answers);
  notifyIncidents();
}

function noteStation(s: IncidentSummary) {
  if (station) station.note([s]);
  else if (!s.enabled) held = []; // the module went off: the next first answer learns anew
  else {
    held.push(s);
    if (held.length > HELD_MAX) held.splice(1, 1); // the first one stays: it says what was open when the station loaded
  }
}

/** Re-review RM3 (b): the incident a held-back jump waits for (the newest), or null - the pill offers it as a one-tap button. */
export function pendingJump(): string | null {
  return station?.pending() ?? null;
}

/** The pill's "אירוע חדש · מעבר": go now, whatever held the jump back. */
export function jumpNow(): void {
  station?.go();
}

function publish(s: IncidentSummary) {
  current = s;
  applyIncidents(s.enabled, s.open, s.red_dot);
  noteStation(s);
  notifyIncidents();
}

/** The demo's answer sits with the rest of its data, in the pages' chunk. */
async function readSummary(): Promise<IncidentSummary> {
  if (!isApi()) return (await import('../api/incidents')).incidentSummary();
  return get<IncidentSummary>('incidents/summary');
}

/** Read the summary now (after an open / close on the page, or when the module was switched in Settings). */
export async function refreshIncidents(): Promise<void> {
  if (!running) return;
  try {
    publish(await readSummary());
  } catch {
    /* a failed read keeps the last answer; the next poll tries again */
  }
}

function tick() {
  window.clearTimeout(timer);
  if (!running) return;
  if (!station) void loadStation();
  if (document.visibilityState === 'visible') void refreshIncidents();
  timer = window.setTimeout(tick, POLL_MS);
}

/** Start (module on) or stop (module off) the poll. `on` comes from `/me` modules.incidents. */
export function startIncidents(on: boolean): void {
  if (!on) {
    running = false;
    window.clearTimeout(timer);
    publish({ enabled: false, open: 0, latest_id: null, open_ids: [], red_dot: current.red_dot });
    return;
  }
  applyIncidents(true, current.open, current.red_dot);
  if (running) return;
  running = true;
  tick();
}
