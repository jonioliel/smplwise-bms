import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { WireFit, WireFits } from '../src/api/wire-fit';

// WIRE-ACCESS-2580 (review FE2-14): the access-control, intercom and WisKey clients compare what their screens read with the
// backend's generated answers at compile time (api/wire-fit.ts). The type-level cases below are checked by `npm run typecheck`
// (tsconfig.tests.json): each `@ts-expect-error` must meet an error, so a comparison that stopped finding drift fails the typecheck.

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src');
const API = path.join(SRC, 'api');

// ---------------------------------------------------------------- the comparison itself (compile time)

interface Server {
  id: string;
  name: string | null;
  note?: string;
  state: string;
  extra: unknown;
  rows: { n: number }[];
  zone: { kind: string; name: string; standard?: number | null } | null;
}

export type WireFitCases = [
  // fits: fewer keys, a literal union over a string, an `unknown` the client narrows, an optional the server never sends
  WireFits<[WireFit<Server, { id: string; state: 'a' | 'b'; extra: { x: number } | null; rows: { n: number }[]; later?: string }>]>,
  // a tagged union the client tells apart, against the server's flattened model
  WireFits<[WireFit<Server, { zone: { kind: 'iana'; name: string } | { kind: 'device'; name: string; standard: number } | null }>]>,
  // @ts-expect-error - a key the server never sends, read as always there
  WireFits<[WireFit<Server, { missing: string }>]>,
  // @ts-expect-error - the server may leave `note` out
  WireFits<[WireFit<Server, { note: string }>]>,
  // @ts-expect-error - the server may send null
  WireFits<[WireFit<Server, { name: string }>]>,
  // @ts-expect-error - another kind of value
  WireFits<[WireFit<Server, { id: number }>]>,
  // @ts-expect-error - a list element's field
  WireFits<[WireFit<Server, { rows: { n: string }[] }>]>,
];

// ---------------------------------------------------------------- every client of the area declares its contract

/** The clients of the access-control, intercom and WisKey screens and the generated families they compare with. */
const CONTRACTS: Record<string, string[]> = {
  'intercom.ts': ['wire-access-control-door', 'wire-access-control-people', 'wire-access-control-capture'],
  'intercom-calls.ts': ['wire-intercom-calls'],
  'intercom-ops.ts': ['wire-access-control-ops'],
  'station-media.ts': ['wire-intercom-media'],
  'station-listen.ts': ['wire-intercom-listen'],
  'station-ops.ts': ['wire-access-control-station-ops'],
  'station-people.ts': ['wire-access-control-station-people'],
  'bulk-people.ts': ['wire-bulk-people'],
  'wa-installed.ts': ['wire-access-control-wa-queue'],
  'door-tech.ts': ['wire-access-control-door-tech', 'wire-access-control-reads'],
  'installer.ts': ['wire-wiskey-installer-clock', 'wire-wiskey-installer-platform'],
  'access-diag.ts': ['wire-access-control-diag'],
  'access-events.ts': ['wire-access-control-reads'],
  'access-grants.ts': ['wire-access-grants'],
  'access-messaging.ts': ['wire-access-control-messaging'],
  'access-people.ts': ['wire-access-control-reads'],
  'access-profiles.ts': ['wire-access-control-profiles'],
  'access-schedules.ts': ['wire-access-control-reads'],
  'access-stations.ts': ['wire-access-control-reads'],
  'access-status.ts': ['wire-access-control-reads'],
  'access-writes.ts': ['wire-access-control-writes'],
  'wiskey-managed.ts': ['wire-wiskey-managed'],
  'wiskey-pairing.ts': ['wire-wiskey-pairing'],
  'wiskey-switches.ts': ['wire-wiskey-switches'],
  'wiskey-triage.ts': ['wire-access-control-triage'],
  'wiskey-validation.ts': ['wire-wiskey-validation'],
  'wiskey-visits.ts': ['wire-access-wiskey-visits'],
};

test('every access-control / intercom / WisKey client declares a WireContract over its generated families', () => {
  for (const [file, families] of Object.entries(CONTRACTS)) {
    const text = readFileSync(path.join(API, file), 'utf8');
    expect(text, `${file}: export type WireContract`).toMatch(/export type WireContract = WireFits</);
    for (const f of families) expect(text, `${file} imports ${f}`).toContain(`./generated/${f}'`);
  }
});

test('every route a contract names exists in the generated answers (a renamed route fails here as well as in tsc)', () => {
  const routes = new Set<string>();
  for (const f of readdirSync(path.join(API, 'generated'))) {
    for (const m of readFileSync(path.join(API, 'generated', f), 'utf8').matchAll(/^\s+"((?:GET|POST|PUT|PATCH|DELETE) \/api\/v1\/[^"]+)":/gm)) routes.add(m[1]);
  }
  let named = 0;
  for (const file of Object.keys(CONTRACTS)) {
    for (const m of readFileSync(path.join(API, file), 'utf8').matchAll(/Routes\['((?:GET|POST|PUT|PATCH|DELETE) \/api\/v1\/[^']+)'\]/g)) {
      expect(routes.has(m[1]), `${file}: ${m[1]}`).toBe(true);
      named += 1;
    }
  }
  expect(named).toBeGreaterThan(130);
});

// ---------------------------------------------------------------- the drifts fixed (the client types now say what the server sends)

test('the door release answer is the backend model: the feed keys optional, door_request_id always', () => {
  const gen = readFileSync(path.join(API, 'generated', 'wire-access-control-door.ts'), 'utf8');
  expect(gen).toContain('"POST /api/v1/intercom/stations/{station_id}/release": AccessControlDoorRelease;');
  for (const k of ['state', 'configured', 'last_error', 'fetched_at', 'sync']) expect(gen).toMatch(new RegExp(`\\n  ${k}\\?: `));
  for (const k of ['release', 'command_id', 'door_request_id', 'note']) expect(gen).toMatch(new RegExp(`\\n  ${k}: `));
  expect(readFileSync(path.join(API, 'intercom.ts'), 'utf8')).toMatch(/type IntercomReleaseReply = DoorWire\.AccessControlDoorRelease;/);
});

test('the card-capture replies may lack fetched_at, the WisKey managed job its step state, code and times', () => {
  const intercom = readFileSync(path.join(API, 'intercom.ts'), 'utf8');
  for (const t of ['IntercomCaptureStartReply', 'IntercomCaptureCancelReply', 'IntercomCaptureConfirmReply']) expect(intercom).toMatch(new RegExp(`type ${t} = FetchedMaybe<`));
  const managed = readFileSync(path.join(API, 'wiskey-managed.ts'), 'utf8');
  for (const line of ['state?: StepState | null;', 'code?: string | null;', 'at?: string | null;', 'plan?: string | null;', 'started_at?: string | null;', "origin?: 'owner' | 'startup' | null;", 'risk_accepted?: boolean | null;', 'storage_restored?: boolean | null;'])
    expect(managed).toContain(line);
});
