import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { REACH_SOURCES, SOURCE_CATALOG } from '../src/api/notifications';
import { matrixGroups } from '../src/components/notify-logic';
import { en } from '../src/i18n/lang/en/i18n/msg/api-notify';

// ALERTS-REACH-2820: every source that this change sends can be switched in the settings. Node only.
const text = readFileSync(new URL('../../smplwise_vms/backend/smplwise/services/notify_policy_text.py', import.meta.url), 'utf-8');

test('the new sources are rows of the matrix, with the labels of the server', () => {
  const groups = matrixGroups(REACH_SOURCES.map((s) => ({ source: s.key })) as never, [...SOURCE_CATALOG, ...REACH_SOURCES]);
  expect(groups.map((g) => [g.category, g.rows.map((r) => r.info.key)])).toEqual([
    ['safety', ['sensor.offline', 'sensor.link_lost', 'sensor.offline_many', 'alarm.offline']], ['system', ['notify.morning', 'system.was_down']],
  ]);
  for (const s of REACH_SOURCES) expect(text, s.key).toContain(`"${s.key}": ("${s.label}", "${(en as Record<string, string>)[s.label]}")`);
});
