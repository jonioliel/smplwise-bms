/**
 * METER-CONTROL-2780: what the meters say now, read once for the whole electricity screen: the meter control page and the few places of the other
 * pages that show a meter's alert or its load ask the same answer. Read again every minute while one of them is on the screen.
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit';
import { describeError } from '../api/client';
import { controlApi, notReady } from '../api/electricity-control';
import { pickChosen, readChosen } from '../components/building-filter-logic';
import { PollController } from '../components/poll-controller';
import { loadControl, type Control } from './data';
import type { Lines } from './lines';

const MINUTE = 60_000;
/** The list of the meters page changes slowly: another page of the area does not need it anew with every value. */
const LIST_KEEP = 5 * MINUTE;

/** `off`: the server of this installation does not have the page yet (501). `error`: the last read failed; what was read before it stays. */
export type Phase = 'loading' | 'ok' | 'off' | 'error';

class ControlStore {
  data: Control | null = null;
  lines: Lines | null = null;
  phase: Phase = 'loading';
  error = '';
  /** The chosen building of an installation with several ('' = all). */
  building = '';
  private listAt = 0;
  /** When the last answer came, by the clock of this device (a demo's own clock may stand). */
  private readAt = 0;
  private busy: Promise<void> | null = null;
  private readonly watchers = new Set<() => void>();

  watch(fn: () => void): () => void {
    this.watchers.add(fn);
    return () => void this.watchers.delete(fn);
  }
  private tell(): void {
    for (const fn of [...this.watchers]) fn();
  }

  /** Whether it is time for the next round: two parts of the screen may keep the same answer fresh. */
  get due(): boolean {
    return this.phase !== 'off' && Date.now() - this.readAt > MINUTE - 5_000;
  }
  /** Read anew, after what is being read now: something was just changed, or a person asks again. */
  async again(): Promise<void> {
    await this.busy;
    await this.load();
  }

  /** `list`: the readings, today and the month too (the page of meter control shows them). */
  load(list = true): Promise<void> {
    return (this.busy ??= this.read(list).finally(() => (this.busy = null)));
  }
  private async read(list: boolean): Promise<void> {
    const { building } = this;
    const known = !list && this.data && Date.now() - this.listAt < LIST_KEEP ? this.data.list : null;
    try {
      const data = await loadControl(building, known);
      if (building !== this.building) return;
      const first = !this.data;
      this.data = data;
      this.readAt = Date.now();
      if (!known) this.listAt = this.readAt;
      this.phase = 'ok';
      this.error = '';
      // an installation with several buildings opens on the one this device chose last, as its other lists do
      const chosen = first ? pickChosen(data.buildings, readChosen()) : '';
      if (chosen) queueMicrotask(() => this.choose(chosen));
    } catch (err) {
      this.phase = notReady(err) ? 'off' : 'error';
      this.error = describeError(err);
    }
    this.tell();
  }
  /** The lines of the last two days. Without them the page stands: only the lines are missing. */
  async loadLines(): Promise<void> {
    const { building } = this;
    try {
      const lines = await controlApi().lines(building);
      if (building !== this.building) return;
      this.lines = lines;
      this.tell();
    } catch {
      /* the next round asks again */
    }
  }
  choose(building: string): void {
    if (building === this.building) return;
    this.building = building;
    this.lines = null;
    void this.again();
    void this.loadLines();
  }
}
export const controlStore = new ControlStore();

/** Keeps the answer of the store fresh while its host is on the screen, and draws the host again when it changes. */
export class ControlData implements ReactiveController {
  private readonly poll: PollController;
  private stop?: () => void;
  /** `page`: the meter control page itself, which shows the readings and the lines too. */
  constructor(private readonly host: ReactiveControllerHost, private readonly page: boolean) {
    host.addController(this);
    this.poll = new PollController(host);
    this.poll.every('control', MINUTE, () => controlStore.load(page), { when: () => controlStore.due });
    if (page) this.poll.every('lines', LIST_KEEP, () => controlStore.loadLines(), { when: () => controlStore.phase === 'ok' });
  }
  hostConnected(): void {
    this.stop = controlStore.watch(() => this.host.requestUpdate());
    void controlStore.load(this.page).then(() => (this.page && controlStore.phase === 'ok' && !controlStore.lines ? controlStore.loadLines() : undefined));
  }
  hostDisconnected(): void {
    this.stop?.();
  }
}
