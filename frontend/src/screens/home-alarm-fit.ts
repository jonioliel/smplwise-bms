/**
 * ALARM-STATE-FULL-2870: the state of the alarm is read whole on its home card, never "Armed (a...". In a narrow card the shield gives its
 * room first (`data-tight` on the card), then the words shrink, and at 11 px they take two lines in place of the "changed ... ago" line, so
 * the card keeps its height. Runs after a render, when the card is resized, and when a web font lands (the words change their width then).
 */
import type { LitElement, ReactiveController } from 'lit';
import { FIT_MIN_PX, fitSchedule, fitTextElement } from '../components/fit-text';

export class AlarmStateFit implements ReactiveController {
  private slot = { raf: 0 };
  private ro: ResizeObserver | null = null;
  private seen: Element | null = null;

  constructor(private host: LitElement) {}

  hostConnected() {
    if (typeof ResizeObserver !== 'undefined') this.ro = new ResizeObserver(this.run);
    document.fonts?.addEventListener('loadingdone', this.run);
    if (this.host.hasUpdated) this.hostUpdated(); // back on the page without a render
  }

  hostDisconnected() {
    this.ro?.disconnect();
    this.ro = this.seen = null;
    document.fonts?.removeEventListener('loadingdone', this.run);
  }

  hostUpdated() {
    const card = this.host.renderRoot.querySelector('.wg-alarm');
    if (card !== this.seen) {
      if (this.seen) this.ro?.unobserve(this.seen);
      if (card) this.ro?.observe(card);
      this.seen = card;
    }
    if (card) this.run();
  }

  private run = () =>
    fitSchedule(() => {
      const card = this.host.renderRoot.querySelector<HTMLElement>('.wg-alarm');
      const text = card?.querySelector<HTMLElement>('.al-s');
      if (!card || !text) return;
      card.removeAttribute('data-tight');
      text.style.removeProperty('font-size');
      text.removeAttribute('data-fit');
      if (text.scrollWidth > text.clientWidth + 0.5) card.setAttribute('data-tight', '');
      fitTextElement(text, FIT_MIN_PX);
    }, this.slot);
}
