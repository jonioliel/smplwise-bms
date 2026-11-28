import { test, expect } from '@playwright/test';
import { parseAction } from '../src/api/automations';

// FIX-AUTOMATION3-2571 (CD3-19): the client's block model is the twin of services/automation_model.py - a service step that names both
// `target` and a top-level `entity_id` is never typed as if it drove the target only (Home Assistant acts on both), and a locked step's
// static effects are EVERY entity it can act on (target, top-level entity_id, data.entity_id), or unknown when an area / device / floor /
// label selector or a non-literal entity id is involved. No browser page.

test('a step naming target and a top-level entity_id is locked and counts both', () => {
  const b = parseAction({ action: 'light.turn_on', target: { entity_id: ['light.office'] }, entity_id: 'light.hall' });
  expect(b.kind).toBe('locked');
  expect(b.kind === 'locked' ? [...(b.effects as string[])].sort() : null).toEqual(['light.hall', 'light.office']);
});

test('the static effects of a locked step are the union, and a selector or a non-literal id is unknown', () => {
  const union = parseAction({ action: 'lock.unlock', target: { entity_id: ['lock.front_door'] }, data: { entity_id: 'lock.side_door' } });
  expect(union.kind).toBe('locked');
  expect(union.kind === 'locked' ? [...(union.effects as string[])].sort() : null).toEqual(['lock.front_door', 'lock.side_door']);
  for (const raw of [
    { action: 'lock.unlock', target: { entity_id: ['lock.front_door'], area_id: 'living' } },
    { action: 'lock.unlock', target: { device_id: 'd1' } },
    { action: 'lock.unlock', target: { entity_id: ['lock.front_door'] }, device_id: 'd1' },
    { action: 'lock.unlock', entity_id: 'all' },
  ]) {
    const b = parseAction(raw);
    expect(b.kind).toBe('locked');
    expect(b.kind === 'locked' ? b.effects : null).toBe('unknown');
  }
});

test('a plain target-only step stays typed (unchanged)', () => {
  const b = parseAction({ action: 'light.turn_on', target: { entity_id: ['light.office'] } });
  expect(b.kind).toBe('typed');
});
