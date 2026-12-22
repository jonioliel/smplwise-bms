import type { ReactiveController, ReactiveControllerHost, TemplateResult, nothing } from 'lit';

/**
 * METER-CONTROL-2780: the few places where the other pages of the electricity area say something about a meter now - a mark of an alert beside its state,
 * its load beside the formula of an account, the meters of a customer, the way to its page. The pages ask `meterLive()` and draw nothing when it is
 * null: before the first answer, and on a server that does not answer for it. The words and the drawing are in touches.ts, so a page holds one line.
 */
export interface MeterLive {
  /** An alert beside the state of a meter (a row of the list, a card, the drawer). */
  mark(meterId: string): TemplateResult | null;
  /** Over the tile that counts the meters that do not report: opens their alerts. */
  silentTile(): TemplateResult;
  /** "All the values": from the meter's drawer to its page. */
  allValues(meterId: string): TemplateResult;
  /** The name of a meter in an account's formula, a link to its page. */
  name(meterId: string, name: string, accountId: string): TemplateResult;
  /** One of these meters says its load: without it an account has no column of loads. */
  hasPower(meterIds: readonly string[]): boolean;
  /** The load of a meter now, and the title of its column. */
  power(meterId: string): TemplateResult | typeof nothing;
  readonly powerTitle: string;
  /** The meter that feeds a meter: null at the top of the tree, undefined when nobody said. */
  feeder(meterId: string): string | null | undefined;
  /** The meters of a customer, each with its state, its load and a link to its page. */
  customer(customerId: string): TemplateResult | null;
}

let live: MeterLive | null = null;
let settled = false;
const hosts = new Set<ReactiveControllerHost>();
export const meterLive = (): MeterLive | null => live;
/** The answer came, or the read ended without one: only then a page may say why something is missing. */
export const liveSettled = (): boolean => settled;
/** Called by start.ts with every answer; the pages on the screen are drawn again. */
export function setMeterLive(l: MeterLive | null, ended = !!l): void {
  if (!l && !live && ended === settled) return;
  live = l;
  settled = ended;
  for (const h of hosts) h.requestUpdate();
}

/** A page that asks `meterLive()`: drawn again when the answer changes. */
export class LiveTouches implements ReactiveController {
  constructor(private readonly host: ReactiveControllerHost) {
    host.addController(this);
  }
  hostConnected(): void {
    hosts.add(this.host);
  }
  hostDisconnected(): void {
    hosts.delete(this.host);
  }
}
