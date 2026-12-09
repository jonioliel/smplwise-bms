import { test, expect } from '@playwright/test';
import { barPct, bytesText, cameraName, cameraUsage, hoursText, recError, recReason, rowsText, tableBars, type StorageDatabase, type StorageRecordingsByCamera, type StorageRecordingsCamera } from '../src/api/storage-usage';

// RECDB-CARD-2600: the display logic of the storage screen's database card and recording storage per camera (src/api/storage-usage.ts).

const db = (over: Partial<StorageDatabase> = {}): StorageDatabase => ({
  generated_at: '2026-12-08T10:00:00Z', db_bytes: 50 * 1024 * 1024, wal_bytes: 0, page_size: 4096, page_count: 12800, free_pages: 1280,
  unused_bytes: 1280 * 4096, unused_pct: 10, method: 'dbstat', computed_at: '2026-12-08T09:00:00Z',
  tables: [{ table: 'events', bytes: 30 * 1024 * 1024, rows: null }, { table: 'ha_state_history', bytes: 15 * 1024 * 1024, rows: null }, { table: 'cameras', bytes: 4096, rows: null }],
  tables_total: 3, other: { tables: 0, bytes: 0, rows: null }, folders: [], top: [], ...over,
});

const cam = (over: Partial<StorageRecordingsCamera>): StorageRecordingsCamera => ({
  camera_id: 'c', name: 'c', channel: 1, recorder_id: 'nvr-1', status: 'measured', reason: null, files: 1, missing_size: 0, bytes: 0,
  recorded_s: 0, coverage: 'complete', retention_days: null, held_estimate_bytes: null, ...over,
});

test('bar length: share of the largest, a small value stays visible, nothing is zero', () => {
  expect(barPct(50, 100)).toBe(50);
  expect(barPct(100, 100)).toBe(100);
  expect(barPct(1, 10_000)).toBe(2);
  expect(barPct(0, 100)).toBe(0);
  expect(barPct(null, 100)).toBe(0);
  expect(barPct(5, 0)).toBe(0);
  expect(barPct(150, 100)).toBe(100);
});

test('units: bytes, rows and hours', () => {
  expect(bytesText(null)).toBe('—');
  expect(bytesText(-1)).toBe('—');
  expect(bytesText(3 * 1024 ** 3)).toBe('3.00 GB');
  expect(rowsText(null)).toBe('—');
  expect(rowsText(950)).toBe('950');
  expect(rowsText(12_345)).toBe('12.3K');
  expect(rowsText(2_500_000)).toBe('2.5M');
  expect(hoursText(3 * 3600)).toBe('3.0');
  expect(hoursText(5400)).toBe('1.5');
});

test('table bars follow the measured sizes, or the row counts when sizes were not measured', () => {
  const bars = tableBars(db());
  expect(bars.map((b) => [b.name, b.unit, b.pct])).toEqual([['events', 'bytes', 100], ['ha_state_history', 'bytes', 50], ['cameras', 'bytes', 2]]);
  const rows = tableBars(db({ method: 'rows', tables: [{ table: 'events', bytes: null, rows: 1000 }, { table: 'cameras', bytes: null, rows: 250 }] }));
  expect(rows).toEqual([{ name: 'events', value: 1000, unit: 'rows', pct: 100 }, { name: 'cameras', value: 250, unit: 'rows', pct: 25 }]);
  expect(tableBars(db({ tables: [] }))).toEqual([]);
});

test('cameras: measured ones largest first with bars, the rest listed apart', () => {
  const rep: StorageRecordingsByCamera = {
    generated_at: 'x', cached: false, day: '2026-12-07', timezone: 'Asia/Jerusalem', window: { from: '2026-12-06T22:00:00Z', to: '2026-12-07T22:00:00Z' },
    cameras: [
      cam({ camera_id: 'a', name: 'כניסה', bytes: 2000 }),
      cam({ camera_id: 'b', name: 'חניה', bytes: 8000, coverage: 'partial', reason: 'missing_size' }),
      cam({ camera_id: 'c', name: 'שער', status: 'skipped', reason: 'no_recorder', bytes: null }),
      cam({ camera_id: 'd', name: 'מחסן', status: 'measured', bytes: null, missing_size: 3 }),
      cam({ camera_id: 'e', name: 'תקולה', status: 'error', reason: 'source_unavailable', bytes: null }),
    ],
    measured_cameras: 2, total_bytes: 10_000, partial: true,
  };
  const u = cameraUsage(rep);
  expect(u.measured.map((c) => [c.camera_id, c.pct])).toEqual([['b', 100], ['a', 25]]);
  expect(u.other.map((c) => c.camera_id)).toEqual(['c', 'd', 'e']);
});

test('review fix (finding 17): a camera without a name is named from its channel on the client', () => {
  expect(cameraName(cam({ name: null, channel: 3 }))).toBe('ערוץ 3');
  expect(cameraName(cam({ name: 'כניסה', channel: 3 }))).toBe('כניסה');
  const rep = { cameras: [cam({ camera_id: 'a', name: null, channel: 2, bytes: 5 }), cam({ camera_id: 'b', name: 'בית', bytes: 5 })] } as unknown as StorageRecordingsByCamera;
  expect(cameraUsage(rep).measured.map((c) => c.camera_id).sort()).toEqual(['a', 'b']); // a null name sorts without throwing
});

test('review fix (finding 17): reason and error codes are put in words, never shown raw', () => {
  expect(recReason('page_cap')).toBe('יותר קבצים ממה שנקרא');
  expect(recReason('no_recorder')).toBe('מצלמה ללא מקליט');
  expect(recReason(null)).toBe('');
  const unknown = recReason('some_future_code');
  expect(unknown).not.toContain('some_future_code');
  expect(unknown).toMatch(/[א-ת]/);
  expect(recError('source_unavailable · ConnectTimeout')).toBe('המקליט לא ענה');
  expect(recError('source_forbidden')).toBe('המקליט סירב לגישה');
  for (const raw of ['ConnectTimeout', 'ValueError', null, '']) {
    const text = recError(raw);
    expect(text).toBe('הקריאה מהמקליט נכשלה');
    if (raw) expect(text).not.toContain(raw);
  }
});
