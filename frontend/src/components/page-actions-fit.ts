/**
 * CAMWALL-ONE-ROW-2600: where <sw-page actions-inline> puts its actions on a desktop / tablet - beside the title (`row`, wrapping there when
 * they must) or on the full row under it (`stack`). Pure: unit-tested in node (tests/unit-camwall-one-row-2600.spec.ts).
 */

/** How many lines a wrapping row of actions takes in `room` px (greedy, as flex-wrap breaks them; `gap` between two on a line). Infinity
 * when one of them alone is wider than the room. */
export function actionLines(widths: number[], gap: number, room: number): number {
  if (!widths.length) return 0;
  let lines = 1;
  let used = -gap;
  for (const w of widths) {
    if (w > room + 0.5) return Infinity;
    if (used + gap + w > room + 0.5) {
      lines += 1;
      used = w;
    } else used += gap + w;
  }
  return lines;
}

/** `row` when the actions fit beside the title on one line, or take fewer header rows there than under it; else `stack` (a tie goes to the
 * stack: the title's row then holds only the title, the actions one clean row). `roomRow` / `roomStack`: the width each mode gives them. */
export function actionsPlacement(widths: number[], gap: number, roomRow: number, roomStack: number): 'row' | 'stack' {
  const row = actionLines(widths, gap, roomRow);
  const stack = 1 + actionLines(widths, gap, roomStack);
  return row === 1 || row < stack ? 'row' : 'stack';
}
