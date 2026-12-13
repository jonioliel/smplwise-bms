import { test, expect } from '@playwright/test';
import { syncFailedText } from '../src/api/media';

/**
 * FIX-2632-REVIEW (finding 5): the manual stream sync answers 200 since NMC-VIDEO-2632 even when a recorder's streams were not built,
 * so its message names those recorders. Pure text building; made-up recorder names.
 */
test.describe('FIX-2632-REVIEW: the manual stream sync names the recorders it left unbuilt', () => {
  test('nothing failed: no text', () => {
    expect(syncFailedText({})).toBe('');
    expect(syncFailedText({ failed_recorders: {}, failed_recorder_details: [] })).toBe('');
  });

  test('each failing recorder with its name, N of M and the code', () => {
    const text = syncFailedText({
      failed_recorders: { 'nvr-1': 'nvr_not_supported', 'nvr-2': 'source_unavailable' },
      failed_recorder_details: [
        { recorder_id: 'nvr-1', name: 'חניון', code: 'nvr_not_supported', streams: 2, of: 32 },
        { recorder_id: 'nvr-2', name: '', code: 'source_unavailable', streams: 62, of: 62 },
      ],
    });
    expect(text).toBe('חניון: 2 מתוך 32 זרמים (nvr_not_supported), nvr-2: 62 מתוך 62 זרמים (source_unavailable)');
  });

  test('a server without the details (2.63.2 as first built): the recorder ids and codes', () => {
    expect(syncFailedText({ failed_recorders: { 'nvr-3': 'media_error' } })).toBe('nvr-3 (media_error)');
  });
});
