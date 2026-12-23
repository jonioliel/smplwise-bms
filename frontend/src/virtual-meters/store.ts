/**
 * VIRTUAL-METER-UI-2810: the virtual meters of the installation, read once for every page that shows them (the meters page, meter control, an account) and again every
 * minute while one of them is on the screen. On a server from before them there are none, and no page says a word about it.
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit';
import { ApiError, describeError } from '../api/client';
import { noVirtual, virtualApi, type VirtualItem, type VirtualLines } from '../api/electricity-virtual';
import { shows } from '../components/building-filter-logic';
import { PollController } from '../components/poll-controller';

const MINUTE = 60_000;
const LINES = 5 * MINUTE;

/** `off`: the server does not have them, or this person may not see the meters. */
type Phase = 'loading' | 'ok' | 'off' | 'error';

class VirtualStore {
  list: readonly VirtualItem[] = [];
  lines: VirtualLines | null = null;
  phase: Phase = 'loading';
  error = '';
  /** This person may make, change and delete them. */
  canManage = false;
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
  get due(): boolean {
    return this.phase !== 'off' && Date.now() - this.readAt > MINUTE - 5_000;
  }
  /** Those of one building ('' = all of them); one without a place belongs to every building. */
  of(building: string): readonly VirtualItem[] {
    return building ? this.list.filter((v) => shows(v.buildings, building)) : this.list;
  }
  /** The virtual meters a meter is counted in. */
  holding(meterId: string): readonly VirtualItem[] {
    return this.list.filter((v) => v.add.includes(meterId) || v.subtract.includes(meterId));
  }
  get(id: string | null | undefined): VirtualItem | undefined {
    return this.list.find((v) => v.id === id);
  }

  load(): Promise<void> {
    return (this.busy ??= this.read().finally(() => (this.busy = null)));
  }
  /** Something was just changed: what is being read now may still be from before it. */
  async again(): Promise<void> {
    await this.busy;
    await this.load();
    void this.loadLines(); // after the list: the first virtual meter of a building has a line too
  }
  private async read(): Promise<void> {
    try {
      const got = await virtualApi().list();
      this.list = got.items;
      this.canManage = got.can_manage;
      this.phase = 'ok';
      this.error = '';
      this.readAt = Date.now();
    } catch (err) {
      // what was read before a read that failed stays on the screen
      this.phase = noVirtual(err) || (err instanceof ApiError && err.status === 403) ? 'off' : 'error';
      if (this.phase === 'off') this.list = [];
      this.error = describeError(err);
    }
    this.tell();
  }
  /** Their load by quarter hour. Without it the lists stand: only the small lines are missing. */
  async loadLines(): Promise<void> {
    if (!this.list.length) return;
    try {
      this.lines = await virtualApi().lines();
      this.tell();
    } catch {
      /* the next round asks again */
    }
  }
}
export const virtualStore = new VirtualStore();

/** Keeps the list fresh while its host is on the screen. `lines`: the host draws the small lines too. */
export class VirtualData implements ReactiveController {
  private readonly poll: PollController;
  private stop?: () => void;
  constructor(private readonly host: ReactiveControllerHost, private readonly lines = false) {
    host.addController(this);
    this.poll = new PollController(host);
    this.poll.every('virtual', MINUTE, () => virtualStore.load(), { when: () => virtualStore.due });
    if (lines) this.poll.every('virtual-lines', LINES, () => virtualStore.loadLines(), { when: () => virtualStore.phase === 'ok' });
  }
  hostConnected(): void {
    this.stop = virtualStore.watch(() => this.host.requestUpdate());
    // another page of the area read it within the minute: it stands
    const read = virtualStore.phase === 'ok' && !virtualStore.due ? Promise.resolve() : virtualStore.load();
    void read.then(() => (this.lines && !virtualStore.lines ? virtualStore.loadLines() : undefined));
  }
  hostDisconnected(): void {
    this.stop?.();
  }
}
