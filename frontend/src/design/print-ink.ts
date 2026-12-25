/**
 * RELEASE-2750-TRAIN: the inks of a printed page (the lobby poster of TENANTS-LOBBY-QR-2750, tenants/lobby-poster.ts). Paper is always
 * white, whatever the screen's theme or skin, so a printout never takes the --sw-* tokens (a dark skin would print dark); its few fixed
 * colours are named here, beside the other palette definitions, instead of as literals in the page (scripts/design_ratchet.py,
 * color-literal). The same values as the poster's PDF (services/lobby_poster_engine.py).
 */
export const PRINT_INK = {
  /** the text and the building's name */
  ink: '#102040',
  /** the title, the top bar and the step numbers */
  accent: '#2563eb',
  /** the lead, the notes and the foot */
  muted: '#546078',
  /** the QR code's frame and the rules between the parts */
  rule: '#d0d6e1',
} as const;

/** STICKER-SCREENS-2820: a printed fault label (maintenance/stickers-model.ts) and its picture on the screen: black on white, because the code has to be read by a phone. */
export const LABEL_INK = { paper: '#fff', ink: '#111', muted: '#333', cut: '#bbb', code: '#000' } as const;
