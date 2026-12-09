import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { CAMERA_EVENT_SOURCE, CAMERA_LINK_LABEL, SOURCE_LABEL, cameraLinkText, eventSourceText, isCameraEventEntity, type VmsEvent } from '../src/api/events';

// EVENTS-NONHIK-2600 (HA 2026.12 plan item 5): the occurrence of a home-platform event entity (a camera's line crossing, intrusion,
// person - of any maker; the server marks it details.domain 'event') reads "camera event", not "device sensor", and the event page
// says how the server named its camera (the device's own camera, or the area's only camera). Node only.
const src = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');
type Ev = Pick<VmsEvent, 'source' | 'details'>;
const ev = (source: VmsEvent['source'], details: Record<string, unknown> = {}): Ev => ({ source, details });

test('an event entity occurrence is a camera event; a sensor change stays a device sensor', () => {
  const line = ev('ha', { entity_id: 'event.garden_line', domain: 'event', event_type: 'line_crossed', camera_link: 'area' });
  expect(isCameraEventEntity(line)).toBe(true);
  expect(eventSourceText(line)).toBe(CAMERA_EVENT_SOURCE);
  expect(CAMERA_EVENT_SOURCE).toBe('אירוע מצלמה');
  const door = ev('ha', { entity_id: 'binary_sensor.gate', domain: 'binary_sensor', from: 'off', to: 'on' });
  expect(isCameraEventEntity(door)).toBe(false);
  expect(eventSourceText(door)).toBe(SOURCE_LABEL.ha);
  // a recorder event is never relabelled, whatever its details say; a screen's own labels are kept for the other sources
  expect(eventSourceText(ev('alertstream', { domain: 'event' }))).toBe(SOURCE_LABEL.alertstream);
  expect(eventSourceText(ev('recording'), { recording: 'מקובץ הקלטה' })).toBe('מקובץ הקלטה');
  expect(eventSourceText(ev('ha', { domain: 'event' }), { ha: 'אחר' })).toBe(CAMERA_EVENT_SOURCE);
});

test('the camera link is named only for the two rules the server applies', () => {
  expect(cameraLinkText(ev('ha', { domain: 'event', camera_link: 'device' }))).toBe(CAMERA_LINK_LABEL.device);
  expect(cameraLinkText(ev('ha', { domain: 'event', camera_link: 'area' }))).toBe(CAMERA_LINK_LABEL.area);
  expect(cameraLinkText(ev('ha', { domain: 'event' }))).toBeNull();
  expect(cameraLinkText(ev('ha', { camera_link: 'name' }))).toBeNull();
  expect(cameraLinkText(ev('alertstream', { camera_link: 'area' }))).toBeNull();
  expect(cameraLinkText({ source: 'ha', details: null as unknown as Ev['details'] })).toBeNull();
});

test('the event page shows the source and the camera link through the helpers', () => {
  const page = src('screens/investigate-event-detail.ts');
  expect(page).toContain('eventSourceText(ev, SOURCE_LABEL)');
  expect(page).toMatch(/data-event-source>\$\{eventSourceText\(ev, SOURCE_LABEL\)\}/);
  expect(page).toContain('data-camera-link');
  expect(page).not.toMatch(/SOURCE_LABEL\[ev\.source\]/);
});

test('every new text has its English', () => {
  const en = src('i18n/lang/en/i18n/msg/api-video.ts');
  for (const he of ['אירוע מצלמה', 'שויך למצלמה לפי המכשיר', 'שויך למצלמה לפי האזור']) expect(en).toContain(`'${he}':`);
});
