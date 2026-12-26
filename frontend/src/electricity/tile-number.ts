import { nothing } from 'lit';

/** METERS-WIDTH-2820: `data-long` of a number on a tile, as on the tiles of meter control: from a hundred thousand with decimals it is written smaller, and
 * from ten million smaller again (electricity/styles.ts), so that it is never broken and a shekel sign stays beside it. */
export const longNumber = (text: string | number | undefined): '' | '2' | typeof nothing => {
  const size = String(text ?? '').length;
  return size > 12 ? '2' : size > 9 ? '' : nothing;
};
