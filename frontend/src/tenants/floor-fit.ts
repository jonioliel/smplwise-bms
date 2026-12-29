import { css, type ReactiveController, type ReactiveControllerHost } from 'lit';
import { measure } from '../components/fit-text';
import { floorCells, type FloorCells } from './floor-cells';

/** A line of cells lower than this has no room for a number, px. */
const LOWEST_CELL = 14;

/** The floors of a building's picture: `.fl[data-lines]` with the style of `floorStyle` > `.us` > a `.u` for each unit > a span with its number. */
export const floorsCss = css`
  .fl { display: flex; align-items: stretch; gap: var(--sw-s-1); flex: var(--lines, 1) 1 0; min-block-size: 0; max-block-size: calc(var(--sw-s-10) * var(--lines, 1)); }
  .us { flex: 1 1 0; min-inline-size: 0; min-block-size: 0; display: grid; grid-template-columns: repeat(var(--per, 1), minmax(0, 1fr)); grid-auto-rows: minmax(0, 1fr); gap: var(--sw-s-1); }
  .u { min-inline-size: 0; min-block-size: 0; }
  .fno, .u { display: grid; place-items: center; align-content: center; line-height: 1; } /* a floor lower than a line of text keeps its numbers in the middle, whole */
  .u span { overflow: hidden; text-overflow: ellipsis; max-inline-size: 100%; }
`;

export const floorStyle = (cells: FloorCells): string => `--lines:${cells.lines};--per:${Math.max(1, Math.ceil(cells.texts.length / cells.lines))}`;

/**
 * FLOOR-MAP-UNITS-REST-2850: measures the floors of a building's picture for `floorCells`, for every picture that draws them with `floorsCss`. In a
 * picture that is too low for floors of several lines a floor keeps one line, and numbers that have no room are not drawn, rather than cut.
 */
export class FloorFit implements ReactiveController {
  private room = 0;
  private low = false;
  private gap = 0;
  private font = '';
  private size = '';
  private of: unknown;
  private ro: ResizeObserver | null = null;

  constructor(private host: ReactiveControllerHost & HTMLElement) {
    host.addController(this);
  }

  hostConnected() {
    if (typeof ResizeObserver === 'function') {
      this.ro = new ResizeObserver(() => this.fit());
      this.ro.observe(this.host);
    }
    void document.fonts?.ready.then(() => { this.font = ''; this.fit(); });
  }

  hostDisconnected() {
    this.ro?.disconnect();
    this.ro = null;
  }

  /** The cells of each floor. `of`: what the floors were read from; another one is measured from the start. */
  plan(of: unknown, floors: readonly { units: readonly { label: string }[] }[]): FloorCells[] {
    if (of !== this.of) this.low = false;
    this.of = of;
    return floors.map((f) => floorCells(f.units.map((u) => u.label), this.room, this.gap, (t) => measure(t, this.font), this.low ? 1 : undefined));
  }

  hostUpdated() {
    if (!this.room) this.fit();
    else if (!this.low && [...(this.host.shadowRoot?.querySelectorAll<HTMLElement>('.fl[data-lines] .u') ?? [])].some((u) => u.offsetHeight < LOWEST_CELL)) {
      this.low = true;
      this.host.requestUpdate();
    }
  }

  /** What the floors have: the width of their cells and the font of the numbers. */
  private fit() {
    const cells = this.host.shadowRoot?.querySelector<HTMLElement>('.us');
    const cell = cells?.querySelector('.u');
    if (!cells || !cell || !cells.clientWidth) return;
    const cs = getComputedStyle(cell);
    const font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const size = `${this.host.clientWidth}x${this.host.clientHeight}`;
    const room = cells.getBoundingClientRect().width;
    if (font === this.font && size === this.size && room === this.room) return;
    if (size !== this.size) this.low = false;
    this.font = font;
    this.size = size;
    this.room = room;
    this.gap = parseFloat(getComputedStyle(cells).columnGap) || 0;
    this.host.requestUpdate();
  }
}
