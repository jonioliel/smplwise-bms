/**
 * ENTRY-SLIM-2860: the part of api/media-screens.ts that the first screen needs, in the entry chunk. The rest of that module stays out of it
 * (scripts/lazy-tags-check.mjs, NOT_IN_ENTRY): a module of the entry chunk imports from here, every other one from ./media-screens.
 */
import { del, get, post, put } from './client';
import { isApi } from './session';
import { lazyAdapter } from './demo-load';
import type { MediaLive, LayoutResponse, MediaAdapter } from './media-screens';

const enc = encodeURIComponent;

const qs = (q: Record<string, string | undefined>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v) p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : '';
};

export const httpAdapter: MediaAdapter = {
  status: () => get('multimedia/status'),
  list: (q = {}) => get(`multimedia/devices${qs({ kind: 'screen', ...q })}`),
  get: (key, opts) => get(`multimedia/devices/${enc(key)}${opts?.curation ? '?curation=1' : ''}`),
  command: (key, body) => post(`multimedia/devices/${enc(key)}/commands`, body),
  layout: () => get('multimedia/layout'),
  saveLayout: (layout, base_revision) => put('multimedia/layout', { layout, base_revision }),
  resetLayout: async () => {
    await del('multimedia/layout');
    return get<LayoutResponse>('multimedia/layout');
  },
  remoteDefault: () => get('multimedia/remote-default'),
  saveRemoteDefault: (cfg, was) => put('multimedia/remote-default', { sections: cfg.sections, more: cfg.more, was: { sections: was.sections, more: was.more } }),
  saveDeviceRemote: (key, body) => put(`multimedia/devices/${enc(key)}/remote`, body),
  bulkPreview: (scope, id) => get(`multimedia/actions/preview${qs({ scope, id })}`),
  bulkRun: (scope, id, client_request_id, expires_at) => post('multimedia/actions', { scope, id, kind: 'screens_off', confirmed: true, client_request_id, expires_at }),
};

/** CR-MOCKS-LAZY-2436 (review 07:F2): the mock (./media-screens-mock.ts) is fetched on the first demo call - with a backend it is never
 * loaded. Each call reads the mock's current store (`mediaMock()`), as before. */
const demoAdapter = lazyAdapter<MediaAdapter>(() => import('./media-screens-mock').then((m) => m.mediaMock()), {});

/** The adapter in force: HTTP with a backend, the mock otherwise. */
export const media = (): MediaAdapter => (isApi() ? httpAdapter : demoAdapter);

// ------------------------------------------------------------------------------------------------ pure helpers

export const isOn = (l: Pick<MediaLive, 'power'>): boolean => l.power === 'on';
