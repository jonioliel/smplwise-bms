/**
 * AKUVOX-READONLY-2610: an Akuvox station's events in the entry log, by WisKey's event catalog v1 r2 (approved by Arx on 09.12). Pure
 * functions, the same rules as the backend's services/akuvox_readonly.py (checked against it by frontend/tests/fixtures/akuvox_readonly_2610.json):
 *
 * - an Akuvox event keeps its type only when the catalog names an Akuvox source for it; any other type is `unknown`, and then its
 *   authentication and result are unknown too (the catalog's rule for an unmapped code);
 * - the row carries the catalog's stage and its Akuvox verification state - `unknown` for every row of v1 r2, shown as such;
 * - no card or PIN value: the server sends none for any station (Akuvox passes none at all); a key that would carry one is dropped here
 *   too, so the timeline cannot show one whatever reached it.
 * A Hikvision event, or an event of a station whose manufacturer is not known on this page, is unchanged.
 */
import type { AccessEvent } from '../api/access-events';
import { fill } from '../i18n/core';
import { sct, type StationCapsText } from '../i18n/station-caps';
import type { CapsView } from './station-caps-logic';

export type Stage = 'decision' | 'relay_report' | 'physical' | 'fault' | 'audit' | 'call';

interface CatalogRow {
  stage: Stage;
  /** The catalog names an Akuvox source (an Action URL event) for this type. */
  akuvoxSource: boolean;
  /** The catalog's Akuvox verification state: every row of v1 r2 is `unknown`. */
  akuvoxState: 'unknown';
}

const row = (stage: Stage, akuvoxSource: boolean): CatalogRow => ({ stage, akuvoxSource, akuvoxState: 'unknown' });

/** The event catalog v1 r2 (EVENT_CATALOG_v1.md, catalog commit 83180e6), in its order. */
export const CATALOG: Readonly<Record<string, CatalogRow>> = {
  access_granted: row('decision', true),
  access_denied: row('decision', true),
  attempt_limit: row('decision', false),
  door_unlocked: row('relay_report', true),
  door_locked: row('relay_report', true),
  contact_open: row('physical', true),
  contact_closed: row('physical', true),
  unlock_exception: row('fault', false),
  unlock_record: row('audit', false),
  door_not_opened: row('fault', false),
  door_not_closed: row('fault', false),
  ring: row('call', true),
  unknown: row('audit', false),
};

const AKUVOX = 'akuvox';
const PRIVATE_KEYS = ['card', 'pin', 'major', 'minor', 'api_door', 'source'] as const;

/** One entry-log row as the timeline shows it (the backend's `map_event`): never changes its input. */
export function mapEvent<T extends Pick<AccessEvent, 'event_type' | 'authentication' | 'result'>>(e: T, provider: string | null | undefined): T {
  const out = { ...e } as T & Record<string, unknown>;
  for (const k of PRIVATE_KEYS) delete out[k];
  if (provider !== AKUVOX) return out;
  const known = Object.prototype.hasOwnProperty.call(CATALOG, e.event_type) ? CATALOG[e.event_type] : undefined;
  if (!known?.akuvoxSource) Object.assign(out, { event_type: 'unknown', authentication: 'unknown', result: 'unknown' });
  return out;
}

/** The station's manufacturer as this page's capabilities copy knows it (null: not known here). */
const providerOf = (view: CapsView, stationId: string | null): string | null => (stationId ? view.stations.get(stationId)?.provider ?? null : null);

export interface TimelineRow<T> {
  event: T;
  /** An Akuvox station's row: its catalog stage and verification line; null for every other row. */
  akuvox: { stage: Stage; line: string } | null;
}

/** A row of the entry log with the catalog applied, and the words of an Akuvox row ("<stage> · Verified at the station: unknown"). */
export function timelineRow<T extends Pick<AccessEvent, 'event_type' | 'authentication' | 'result' | 'station_id'>>(view: CapsView, e: T, text: StationCapsText = sct()): TimelineRow<T> {
  const provider = providerOf(view, e.station_id);
  const event = mapEvent(e, provider);
  if (provider !== AKUVOX) return { event, akuvox: null };
  const r = CATALOG[event.event_type] ?? CATALOG.unknown;
  const t = text.timeline;
  // the catalog's state as such: v1 r2 marks every Akuvox row `unknown`, and it reads "unknown" (a later revision adds its own word)
  return { event, akuvox: { stage: r.stage, line: `${t.stage[r.stage]} · ${fill(t.verified, { state: r.akuvoxState === 'unknown' ? t.unknown : r.akuvoxState })}` } };
}
