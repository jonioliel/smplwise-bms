import { test, expect } from '@playwright/test';
import {
  mseFirst,
  nextMseIndex,
  noteWebrtcUnreachable,
  noteWebrtcWorked,
  planMseFirst,
  transportFallbackReason,
  webrtcConnectBound,
  webrtcUnreachable,
  WEBRTC_CONNECT_REMOTE_MS,
  type VideoStep,
} from '../src/api/video-policy';
import { classLabel, configText, fallbackText, reachableOutside, stepText, verdictKind, verdictLabel, verdictText, type WebrtcReach } from '../src/api/webrtc-reach';

// WEBRTC-REACH-2590 (field case 08.12: a site behind a Cloudflare tunnel, go2rtc offering no candidate a viewer outside can reach):
// the pure decisions the live player executes - the ICE connect bound on both channels, the MSE-first walk of a remote plan while the
// tab remembers the miss, the skip to the next MSE step, and the `transport_fallback` reason of the MSE socket. Node only.

class MemStore {
  private m = new Map<string, string>();
  getItem(k: string) {
    return this.m.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
}

const W = (profile: 'main' | 'sub'): VideoStep => ({ profile, transport: 'webrtc' });
const M = (profile: 'main' | 'sub'): VideoStep => ({ profile, transport: 'mse' });

test.describe('the ICE connect bound', () => {
  test('LAN / Ingress: an auto player keeps its own bound; an explicit choice has none', () => {
    expect(webrtcConnectBound('auto', false, [], 5000)).toBe(5000);
    expect(webrtcConnectBound('webrtc', false, [], 5000)).toBe(0);
    expect(webrtcConnectBound('mse', false, [], 5000)).toBe(0);
  });

  test('remote plan: an auto WebRTC step with an MSE step after it gets the remote bound, not the 30 s first-frame cap', () => {
    expect(WEBRTC_CONNECT_REMOTE_MS).toBeGreaterThan(5000);
    expect(WEBRTC_CONNECT_REMOTE_MS).toBeLessThan(30000);
    expect(webrtcConnectBound('auto', true, [M('main')], 5000)).toBe(WEBRTC_CONNECT_REMOTE_MS);
    expect(webrtcConnectBound('auto', true, [W('sub'), M('main')], 5000)).toBe(WEBRTC_CONNECT_REMOTE_MS);
  });

  test('remote plan without an MSE step after it (remote.mse_fallback off, or the last step): no bound - nothing to fall back to', () => {
    expect(webrtcConnectBound('auto', true, [], 5000)).toBe(0);
    expect(webrtcConnectBound('auto', true, [W('sub')], 5000)).toBe(0);
    expect(webrtcConnectBound('webrtc', true, [M('main')], 5000)).toBe(0);
  });
});

test.describe('the remembered miss on a remote plan', () => {
  test('an auto plan that starts on WebRTC and holds an MSE step starts on MSE while the tab remembers the miss', () => {
    const plan = [W('main'), M('main')];
    expect(planMseFirst('auto', plan, true)).toBe(true);
    expect(mseFirst(plan)).toEqual([M('main'), W('main')]);
    expect(planMseFirst('auto', plan, false)).toBe(false);
  });

  test('never for an explicit choice, a plan without MSE or a plan that already starts on MSE', () => {
    expect(planMseFirst('webrtc', [W('main'), M('main')], true)).toBe(false);
    expect(planMseFirst('auto', [W('main'), W('sub')], true)).toBe(false);
    expect(planMseFirst('auto', [M('main'), W('main')], true)).toBe(false);
    expect(planMseFirst('auto', [], true)).toBe(false);
  });

  test('the memory is the tab memory the LAN already uses', () => {
    const store = new MemStore();
    // RELEASE-2590-ALL: CAMWALL-SCALE-2590's "WebRTC played here lately" mark (WEBRTC_WORKED_MS) is module state; a spec that ran
    // earlier in the same worker (unit-camwall-scale-2590) may have set it. 0 clears it: no WebRTC played in this tab
    noteWebrtcWorked(0);
    expect(webrtcUnreachable(1000, store)).toBe(false);
    noteWebrtcUnreachable(true, 1000, store);
    expect(webrtcUnreachable(2000, store)).toBe(true);
  });

  test('an ICE miss skips every later WebRTC step: the next MSE step', () => {
    const plan = [W('sub'), W('main'), M('sub'), M('main')];
    expect(nextMseIndex(plan, 0)).toBe(2);
    expect(nextMseIndex(plan, 2)).toBe(3);
    expect(nextMseIndex(plan, 3)).toBe(-1);
    expect(nextMseIndex([W('main'), W('sub')], 0)).toBe(-1);
  });
});

test.describe('the reason the MSE socket names (audit, no address)', () => {
  test('an ICE miss of this player, then the tab memory; nothing for WebRTC sockets or plain MSE', () => {
    expect(transportFallbackReason('mse', true, false)).toBe('ice_timeout');
    expect(transportFallbackReason('mse', true, true)).toBe('ice_timeout');
    expect(transportFallbackReason('mse', false, true)).toBe('ice_remembered');
    expect(transportFallbackReason('mse', false, false)).toBe('');
    expect(transportFallbackReason('webrtc', true, true)).toBe('');
  });
});

test.describe('the "WebRTC outside the site" check, in words', () => {
  const base: WebrtcReach = {
    verdict: 'inside_only',
    steps: ['forward_port', 'add_candidate', 'turn_relay'],
    notes: [],
    listen_port: 8555,
    configured_classes: [],
    turn: false,
    config: { state: 'read', webrtc_section: false, candidates: 0, ice_servers: 0 },
    observed: {
      sessions: 2,
      last_at: null,
      classes: { private: 3, cgnat_vpn: 1, public_random: 1 },
      ice_timeouts: { local: 0, remote: 2 },
      ice_timeout_viewers: 2,
      last_ice_timeout_at: { local: null, remote: null },
    },
  };

  test('the field case: inside only, three steps that name the port, a fallback line', () => {
    expect(verdictKind('inside_only')).toBe('stale');
    expect(verdictText(base)).toContain('רק בתוך רשת האתר');
    expect(base.steps.map((s) => stepText(s, base.listen_port)).join(' ')).toContain('8555');
    expect(stepText('add_candidate', 8555)).toContain('stun:8555');
    expect(fallbackText(base)).toContain('2');
    expect(fallbackText({ ...base, observed: { ...base.observed, ice_timeouts: { local: 0, remote: 0 } } })).toBe('');
  });

  test('REVIEW-2600B finding 4: misses of one viewer keep "reachable from outside" and the fallback line says it was one viewer', () => {
    const one: WebrtcReach = {
      ...base,
      verdict: 'outside_ok',
      steps: ['check_forward'],
      notes: ['single_viewer_ice_timeout'],
      configured_classes: ['public_fixed'],
      observed: { ...base.observed, ice_timeouts: { local: 0, remote: 1 }, ice_timeout_viewers: 1 },
    };
    expect(verdictKind(one.verdict)).toBe('live');
    const line = fallbackText(one);
    expect(line).toContain('פעם אחת בגישה מרחוק');
    expect(line).toContain('מצופה אחד בלבד');
    expect(fallbackText({ ...one, verdict: 'outside_failing', notes: [] })).not.toContain('מצופה אחד');
    expect(fallbackText({ ...one, observed: { ...one.observed, ice_timeouts: { local: 0, remote: 0 } } })).toBe('');
  });

  test('every verdict has a badge, a label and a sentence; the outside classes are the fixed public port and the relay', () => {
    for (const v of ['outside_relay', 'outside_ok', 'outside_failing', 'inside_only', 'unknown'] as const) {
      expect(verdictLabel(v).length).toBeGreaterThan(0);
      expect(verdictText({ ...base, verdict: v }).length).toBeGreaterThan(0);
    }
    expect(verdictKind('outside_ok')).toBe('live');
    expect(verdictKind('outside_failing')).toBe('error');
    expect(reachableOutside('public_fixed') && reachableOutside('relay')).toBe(true);
    expect(reachableOutside('public_random') || reachableOutside('private') || reachableOutside('cgnat_vpn')).toBe(false);
    expect(classLabel('public_fixed', 18555)).toContain('18555');
  });

  test('the configuration line for each state', () => {
    for (const state of ['read', 'no_file', 'forbidden', 'unreachable', 'not_configured'] as const) {
      expect(configText({ ...base, config: { ...base.config, state } }).length).toBeGreaterThan(0);
    }
    expect(configText({ ...base, config: { state: 'read', webrtc_section: true, candidates: 1, ice_servers: 2 } })).toContain('כתובת אחת');
  });
});
