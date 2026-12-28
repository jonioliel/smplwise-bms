/**
 * BUSTIMES-295: the ONLY module of the application that talks to `/api/v1/transit...` (smplwise_vms/backend/smplwise/routers/transit.py).
 * The TV page (src/notice-tv/) has its own read of the digest and never imports this file. The per-screen choices are part of the board's
 * display settings (`display.transit`) and are saved through `patchBoard` (api/notices.ts).
 */
import { get, patch, post } from './client';

export interface TransitStop {
  code: number;
  name: string;
  /** the catalogue's own name / city (absent while the catalogue is empty or does not know the code) */
  catalogue_name?: string | null;
  city?: string;
}

interface TransitConfig {
  enabled: boolean;
  stops: TransitStop[];
  /** minutes up to this are counted, then the clock time (0 = always the clock) */
  clock_after_min: number;
  /** how long last-known data is shown while the source is down (0 = none) */
  stale_grace_min: number;
  /** walking time: buses closer than this are hidden */
  hide_closer_min: number;
  /** seconds between two polls of the public source, per distinct stop (15-300; below 30 only with `poll_floor_ack`) */
  poll_s: number;
  poll_floor_ack: boolean;
  /** installation default of how often a screen fetches the digest, seconds (10-120) */
  refresh_s: number;
  /** minutes: a vehicle position older than this is no estimate and shows no distance */
  position_fresh_min: number;
  show_distance: boolean;
  /** BUSSTATUS-297: hours of a provider outage after which the system health warns (1-72, default 6) */
  outage_warn_h: number;
}

interface CatalogueStatus {
  count: number;
  date: string | null;
  ok_at: string | null;
  error: string | null;
  error_at: string | null;
}

interface TransitHealth {
  enabled: boolean;
  /** source_down (BUSSTATUS-297): the provider is failing and the last good data is younger than outage_warn_h */
  state: 'off' | 'ok' | 'stale' | 'down' | 'source_down';
  /** the newest good data (the cache, else the last success) */
  last_good_at?: string | null;
  codes_in_use: number;
  age_s: number | null;
  last_ok_at: string | null;
  errors: number;
  consecutive_errors: number;
  last_error: string | null;
  last_error_at: string | null;
  backoff_until: string | null;
}

interface TransitLimits {
  max_stops: number;
  windows: number[];
  window_range: [number, number];
  rows_range: [number, number];
  dwell_range: [number, number];
  clock_after_range: [number, number];
  grace_range: [number, number];
  outage_warn_range: [number, number];
  walk_range: [number, number];
  poll_range: [number, number];
  poll_floor_s: number;
  refresh_range: [number, number];
  position_fresh_range: [number, number];
  layouts: string[];
  groups: string[];
}

export interface TransitSettings {
  config: TransitConfig;
  catalogue: CatalogueStatus;
  health: TransitHealth;
  limits: TransitLimits;
  can: { configure: boolean; boards: boolean };
}

export interface CatalogueStop {
  code: number;
  name: string;
  city: string;
  lat: number | null;
  lon: number | null;
}

export type TransitConfigPatch = Partial<Omit<TransitConfig, 'stops'>> & { stops?: { code: number; name: string }[] };

export const transitSettings = () => get<TransitSettings>('transit/settings');
/** `was`: what each changed field showed; 409 `changed_meanwhile` when another administrator changed it since (LOST-EDITS-REST-C-2830) */
export const saveTransitSettings = (changes: TransitConfigPatch, was: TransitConfigPatch) => patch<TransitSettings>('transit/settings', { changes, was });
export const transitCities = () => get<{ cities: string[] }>('transit/cities');
export const searchTransitStops = (city: string, q: string) =>
  get<{ stops: CatalogueStop[]; catalogue: CatalogueStatus }>(`transit/stops?city=${encodeURIComponent(city)}&q=${encodeURIComponent(q)}`);
export const transitStatus = () => get<{ health: TransitHealth; catalogue: CatalogueStatus }>('transit/status');
export const refreshTransitCatalogue = () => post<{ started: boolean; running: boolean }>('transit/catalogue/refresh');

/** POLISH4-WP8: the answer of one manual check of the source (POST /transit/check, system.configure, once per 30 s). */
export interface TransitCheck {
  codes: number;
  fetched: number;
  ok: boolean;
  error: string | null;
  skipped: 'no_stops' | 'retry_after' | null;
  retry_after_s: number | null;
  at: string;
}
export const checkTransit = () => post<{ check: TransitCheck; health: TransitHealth }>('transit/check');
