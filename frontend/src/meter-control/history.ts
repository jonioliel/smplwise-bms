/**
 * METER-CONTROL-2780: the history on the screen (`GET /energy/control/history`): asked when the choice changes and again every minute, and kept while the
 * next answer is on its way, so a chart never blinks empty.
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit';
import { describeError } from '../api/client';
import { controlApi, notReady, type HistoryAsk, type MeterHistory } from '../api/electricity-control';
import { noVirtual, virtualApi, type VirtualHistory } from '../api/electricity-virtual';
import type * as Wire from '../api/generated/wire-consumption';
import { PollController } from '../components/poll-controller';
import type { Pt, Range, Slot, Stats } from './model';
import { drawnOf, split, type Lack } from '../virtual-meters/model';
import { now } from './time';

export interface Series {
  meterId: string;
  slot: Slot;
  points: Pt[];
  stats: Stats | null;
  /** VIRTUAL-METER-UI-2810: the times in which a virtual meter lacks some of its meters, and the ones nothing is known of in the whole time. */
  lacks?: readonly Lack[];
  whole?: readonly (string | null)[];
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

const seriesOf = (s: Wire.HistorySeries): Series => ({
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

/** VIRTUAL-METER-UI-2810: the history of meters and of virtual meters side by side, in the order they were asked for. The steps of both are the same. A virtual meter
 * has a load and nothing else: for another value, or when it was deleted meanwhile, its line is empty. */
async function together(ask: HistoryAsk): Promise<History> {
  const { real, virtual } = split(ask.meter_ids);
  if (!virtual.length) return historyOf(await controlApi().history(ask));
  const sum = (id: string): Promise<VirtualHistory | null> => virtualApi().history(id, { key: 'power', range: ask.range }).catch((err: unknown) => {
    if (noVirtual(err)) return null;
    throw err;
  });
  const [mine, ...sums] = await Promise.all([real.length ? controlApi().history({ ...ask, meter_ids: real }).then(historyOf) : null, ...(ask.key === 'power' ? virtual.map(sum) : [])] as const);
  const lines = new Map<string, Series>((mine?.series ?? []).map((s) => [s.meterId, s]));
  virtual.forEach((id, i) => {
    const h = sums[i];
    lines.set(id, { meterId: id, slot: '', ...(h ? drawnOf(h) : { points: [], stats: null }) });
  });
  const series = ask.meter_ids.flatMap((id) => lines.get(id) ?? []);
  const like = sums.find((h) => h);
  const from = mine?.from ?? (like ? like.start * 1000 : now() - SPAN[ask.range]);
  const to = mine?.to ?? (like ? like.end * 1000 : now());
  return { phase: series.some((s) => s.stats) ? 'ok' : 'none', error: '', from, to, band: mine?.band ?? false, series };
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
      next = await together(ask);
    } catch (err) {
      // what was drawn stays when a later read fails
      next = this.got?.phase === 'ok' ? this.got : { phase: notReady(err) ? 'off' : 'error', error: describeError(err), from: now() - SPAN[ask.range], to: now(), band: false, series: [] };
    }
    if (key !== this.key) return;
    this.got = next;
    this.host.requestUpdate();
  }
}
