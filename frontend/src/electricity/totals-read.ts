import type { ReactiveController, ReactiveControllerHost } from 'lit';
import { energyTotals, type TotalsAsk, type TotalsPage } from '../api/electricity-totals';

/**
 * ELEC-ONE-PLACE-2790: the sum of what a page shows now. It is asked again when the choice changes (another building, another place) and with every
 * round of the page (`again`). Until the answer of a new choice came there is no sum: the number of the choice before is not said about this one.
 */
export class TotalsRead implements ReactiveController {
  page: TotalsPage | null = null;
  /** The last answer was of the whole building though a place was chosen; it stands until the next answer, so the page does not jump. */
  whole = false;
  /** The last question got no answer, and there is no number to show. */
  failed = false;
  private key = '';
  private turn = 0;

  /** `ask`: what the page shows; null = the page has the sum already, or nothing to ask about. */
  constructor(private readonly host: ReactiveControllerHost, private readonly ask: () => TotalsAsk | null) {
    host.addController(this);
  }
  hostUpdated(): void {
    const ask = this.ask();
    const key = ask ? JSON.stringify(ask) : '';
    if (key === this.key) return;
    this.key = key;
    this.page = null;
    this.failed = false;
    this.host.requestUpdate();
    void this.again();
  }
  async again(): Promise<void> {
    const ask = this.ask();
    const turn = (this.turn += 1);
    if (!ask) return;
    const got = await energyTotals(ask).catch(() => null);
    if (turn !== this.turn) return; // another choice was made meanwhile
    // a round that failed leaves the numbers of the round before, as the list of the page does
    this.page = got ?? this.page;
    this.whole = got ? !!got.whole_building : this.whole;
    this.failed = !this.page;
    this.host.requestUpdate();
  }
}
