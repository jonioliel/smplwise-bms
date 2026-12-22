/**
 * METER-CONTROL-2780: the history on the screen (`GET /energy/control/history`): asked when the choice changes and again every minute, and kept while the
 * next answer is on its way, so a chart never blinks empty.
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit';
import { describeError } from '../api/client';
import { controlApi, notReady, type HistoryAsk, type MeterHistory } from '../api/electricity-control';
import type * as Wire from '../api/generated/wire-consumption';
import { PollController } from '../components/poll-controller';
import type { Pt, Range, Slot, Stats } from './model';
import { now } from './time';

export interface Series {
  meterId: string;
  slot: Slot;
  points: Pt[];
  stats: Stats | null;
}
export interface History {
  /** `off`: this server has no history yet; `none`: nothing was kept for any of the meters. */
  phase: 'loading' | 'ok' | 'none' | 'off' | 'error';
  error: string;
  from: number;
  to: number;
  /** Whether a point stands for a span of time and carries its least and greatest reading. */
  band: boolean;
  series: Series[];
}

const SPAN: Record<Range, number> = { hour: 3_600_000, day: 86_400_000, week: 604_800_000, month: 2_592_000_000 };

export const seriesOf = (s: Wire.HistorySeries): Series => ({
  meterId: s.meter_id, slot: (s.slot ?? '') as Slot,
  points: s.t.map((t, i): Pt => {
    const [v, lo, hi] = [s.v[i] ?? null, s.lo?.[i] ?? null, s.hi?.[i] ?? null];
    return { t: t * 1000, v, ...(v !== null && lo !== null && hi !== null ? { lo, hi } : {}) };
  }),
  stats: s.min && s.max && s.mean !== null ? { min: { t: s.min.t * 1000, v: s.min.v }, max: { t: s.max.t * 1000, v: s.max.v }, avg: s.mean } : null,
});
export function historyOf(w: MeterHistory): History {
  const series = w.items.map(seriesOf);
  return { phase: series.some((s) => s.stats) ? 'ok' : 'none', error: '', from: w.start * 1000, to: w.end * 1000, band: w.step_seconds !== null, series };
}

export class HistoryController implements ReactiveController {
  private key = '';
  private ask: HistoryAsk | null = null;
  private got: History | null = null;
  private readonly poll: PollController;
  constructor(private readonly host: ReactiveControllerHost) {
    host.addController(this);
    this.poll = new PollController(host);
    this.poll.every('history', 60_000, () => this.read(), { when: () => !!this.ask && this.got?.phase !== 'off' });
  }
  hostConnected(): void {
    /* the first read follows the first drawing, which says what is asked */
  }

  /** Called while the host draws: the answer for this choice, or `loading` until it is here. */
  for(ask: HistoryAsk): History {
    const key = JSON.stringify(ask);
    if (key !== this.key) {
      this.key = key;
      this.ask = ask;
      this.got = null;
      if (ask.meter_ids.length) queueMicrotask(() => void this.read());
    }
    return this.got ?? { phase: ask.meter_ids.length ? 'loading' : 'none', error: '', from: now() - SPAN[ask.range], to: now(), band: false, series: [] };
  }

  private async read(): Promise<void> {
    const { ask, key } = this;
    if (!ask) return;
    let next: History;
    try {
      next = historyOf(await controlApi().history(ask));
    } catch (err) {
      // what was drawn stays when a later read fails
      next = this.got?.phase === 'ok' ? this.got : { phase: notReady(err) ? 'off' : 'error', error: describeError(err), from: now() - SPAN[ask.range], to: now(), band: false, series: [] };
    }
    if (key !== this.key) return;
    this.got = next;
    this.host.requestUpdate();
  }
}
