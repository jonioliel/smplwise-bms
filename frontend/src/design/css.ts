/**
 * Turns the token table (tokens.ts) and the skin overrides (skins/*.ts) into CSS text. Pure functions: the app injects the
 * result at boot (design/apply.ts), the unit spec calls the same functions, a designer can print it (see SKIN_AUTHORING_HE.md).
 *
 * Switching mechanism (docs/design/handoff/TOKEN_CONTRACT.md §1 rule 3, decided here):
 *   <html data-skin="classic|domus|tesla" data-theme="light|dark">
 *   - `:root`                                  the light values of the base table (classic)
 *   - `:root[data-theme="dark"]`               the dark values (those that differ from light)
 *   - `:root:not([data-theme="light"]):not([data-theme="dark"])` inside prefers-color-scheme: dark - the same dark set when
 *     the attribute is missing or "auto" (the app always resolves "auto" in JS and sets light|dark; this is the no-JS net)
 *   - `:root[data-skin="x"]` / `[data-theme="dark"]` the skin's overrides, the same three shapes with one more attribute
 *     (a skin override always carries BOTH columns, so a skin's light value can never leak into dark).
 */
import { TOKENS, type TokenTable } from './tokens';
import { SKINS, SKIN_IDS, type SkinId } from './skins';
import { lookBundlesCss } from './look';
import { materialRules } from '../styles/material';
import { reducedMotionArx, reducedMotionCore } from './semantic';

const decls = (t: TokenTable, mode: 'light' | 'dark', onlyDiffering = false): string =>
  Object.entries(t)
    .filter(([, v]) => !onlyDiffering || v.light !== v.dark)
    .map(([k, v]) => `${k}:${v[mode]};`)
    .join('');

const AUTO = ':not([data-theme="light"]):not([data-theme="dark"])';

/**
 * Reduced motion for the Arx motion names (tokens.ts, SKINFOUND-297): every duration 0, no rise, no press scale. DESIGNTOKENS-297: generated
 * from the motion roles of semantic.ts (the same declarations in the same order as the list that was kept here by hand).
 */
export const REDUCED_MOTION_ARX = reducedMotionArx();
/** Reduced motion for the core motion names: the four durations 0, no hover lift (semantic.ts). */
export const REDUCED_MOTION_CORE = reducedMotionCore();

/** Everything reduced motion sets (the older names and the Arx layer); the OS media query and `data-motion="reduced"` share it. */
export const REDUCED_MOTION_DECLS = `${REDUCED_MOTION_CORE}${REDUCED_MOTION_ARX}`;

/**
 * DOMUS-DEFAULT-2439 (owner round 33, Q-DES-3): the three alternatives of `ui.chip_selected`, as overrides of the `--sw-chip-on-*`
 * knobs that components/sw-chip.ts `chipSelected` reads. soft = the plain light-blue field (the deeper ink token falls back to the
 * accent ink - the selector outranks a skin's dark block; no ring, no check);
 * filled = the accent key with the inverse ink; dark = the ink-filled pill. The filled / dark pairs resolve at :root (the shell's
 * scheme and accent), so inside a glass screen with its own scheme they stay a legible pair of the shell's colours.
 */
export const CHIP_ON_CSS =
  ':root[data-chip-on="soft"],:root[data-skin][data-theme][data-chip-on="soft"]{--sw-accent-text-strong:var(--sw-accent-text);--sw-chip-on-ring:transparent;--sw-chip-on-check:none}\n' +
  ':root[data-chip-on="filled"],:root[data-skin][data-chip-on="filled"]{--sw-chip-on-bg:var(--sw-accent);--sw-chip-on-hover:var(--sw-accent-hover);--sw-chip-on-ink:var(--sw-text-inverse);--sw-chip-on-ring:var(--sw-accent);--sw-chip-on-check:none;--sw-chip-dot-ring:color-mix(in srgb, var(--sw-text-inverse) 70%, transparent)}\n' +
  ':root[data-chip-on="dark"],:root[data-skin][data-chip-on="dark"]{--sw-chip-on-bg:var(--sw-text);--sw-chip-on-hover:color-mix(in srgb, var(--sw-text) 86%, var(--sw-surface-solid));--sw-chip-on-ink:var(--sw-surface-solid);--sw-chip-on-ring:var(--sw-text);--sw-chip-on-check:none}\n';

/** One block set for a selector prefix (`:root` or `:root[data-skin="x"]`) and a table. */
function blocks(prefix: string, t: TokenTable, first: boolean): string {
  const lightDecl = decls(t, 'light');
  const darkDecl = decls(t, 'dark', first); // the base only lists the dark values that differ; a skin lists every override
  let out = '';
  if (lightDecl) out += `${prefix}{${first ? 'color-scheme:light;' : ''}${lightDecl}}\n`;
  if (darkDecl) {
    out += `${prefix}[data-theme="dark"]{${first ? 'color-scheme:dark;' : ''}${darkDecl}}\n`;
    out += `@media (prefers-color-scheme: dark){${prefix}${AUTO}{${first ? 'color-scheme:dark;' : ''}${darkDecl}}}\n`;
  }
  return out;
}

/** The token CSS of the whole product: base table + one block set per skin. */
export function tokensCss(): string {
  let css = blocks(':root', TOKENS, true);
  for (const id of SKIN_IDS) {
    const skin = SKINS[id];
    if (!Object.keys(skin.tokens).length) continue;
    css += blocks(`:root[data-skin="${id}"]`, skin.tokens, false);
  }
  // SKINCOMP-297: a skin's optional dark rail (`ui.rail_tone` = dark puts data-rail="dark" on <html>, design/apply.ts). After the skin
  // blocks: the light block outranks the skin's light block by one attribute, the dark block outranks the skin's dark block likewise.
  for (const id of SKIN_IDS) {
    const rail = SKINS[id].darkRail;
    if (rail && Object.keys(rail).length) css += blocks(`:root[data-skin="${id}"][data-rail="dark"]`, rail, false);
  }
  // the look dials (design/look.ts): token bundles keyed on the data attributes, for the bubble skin
  css += lookBundlesCss();
  // reduced motion: durations become 0 and the hover lift is off (accessibility, TOKEN_CONTRACT §2). !important: a skin's DARK block
  // (`:root[data-skin="x"][data-theme="dark"]`, and the OS-dark twin) repeats every skin override, motion included, with a higher
  // specificity than `:root[data-skin]` - without it bubble / domus / tesla kept their durations in dark under reduced motion (0.1.162 gate)
  // SKINFOUND-297: the Arx motion layer (round 2, r2.css §13) keeps colour / opacity and drops travel, springs and the press scale
  // MOTIONSETTING-297: the same declarations apply (a) under the OS reduction unless the installation chose `full`
  // (<html data-motion="full">), and (b) always when it chose `reduced` (data-motion="reduced"): reduced == the OS reduction, byte for byte
  css += `@media (prefers-reduced-motion: reduce){:root:not([data-motion="full"]),:root[data-skin]:not([data-motion="full"]){${REDUCED_MOTION_DECLS}}}\n`;
  css += `:root[data-motion="reduced"],:root[data-skin][data-motion="reduced"]{${REDUCED_MOTION_DECLS}}\n`;
  // 2.29.0: `ui.entry_animations` = off (<html data-enter="off">): the panel entrance of the classic / domus (and Arx) skins collapses to nothing
  css += ':root[data-enter="off"],:root[data-skin][data-enter="off"]{--sw-enter-ms:0ms !important;--sw-enter-y:0px !important;--sw-stagger:0ms !important}\n';
  // DOMUS-DEFAULT-2439: `ui.chip_selected` (<html data-chip-on>, design/apply.ts) - the alternatives to the default selected chip
  // ("strong": no block - components/sw-chip.ts chipSelected draws it from its own fallbacks). After the skin blocks, one more attribute.
  css += CHIP_ON_CSS;
  // reduced transparency: the translucent layers of every skin become their solid twins
  css += '@media (prefers-reduced-transparency: reduce){:root,:root[data-skin]{--sw-sheet-alpha:1 !important;--sw-glass-blur:none;--sw-glass-blur-nav:none;--sw-glass-blur-sheet:none;--sw-backdrop-blur:none}}\n';
  // WALL-PERF-2640: a camera wall on a device short of decoding (live-wall sets <html data-decode-lean> while it is shown): the glass
  // of the chrome around many playing pictures costs decoding capacity (31 tiles: 13.5 pictures a second with it, 22.8 without) - the
  // translucent layers become solid. Review 13.12 (M6): every blur token is off (the sheet's and the backdrop's too), the token fills
  // of the glass (the rail / dock / tree fill, the lite tier's glass fill) are the skin's solid surface, and all of it is `!important`
  // so a custom palette's inline tokens on <html> do not keep the blur on. A skin that paints a panel from a literal of its own keeps
  // that fill, without the blur.
  css += ':root[data-decode-lean],:root[data-decode-lean][data-skin]{--sw-sheet-alpha:1 !important;--sw-glass-blur:none !important;--sw-glass-blur-nav:none !important;--sw-glass-blur-sheet:none !important;--sw-backdrop-blur:none !important;--sw-perf-blur:none !important;--sw-popup-blur:none !important;--sw-nav-glass:var(--sw-surface-solid) !important;--sw-perf-glass-bg:var(--sw-surface-solid) !important}\n';
  return css;
}

/** The merged table of a skin: the base with the skin's overrides (what a swatch preview and the contrast tests read). `darkRail`
 * (SKINCOMP-297) adds the skin's dark-rail overrides when it has them. */
export function skinTable(id: SkinId, darkRail = false): TokenTable {
  return { ...TOKENS, ...SKINS[id].tokens, ...(darkRail ? SKINS[id].darkRail ?? {} : {}) };
}

/**
 * A skin's component rules (the sheet adopted into every shadow root) plus the material layer of the glass-capable skins (MD1,
 * styles/material.ts); empty for classic. DESIGNTOKENS-297: the material layer is appended only where the registry allows it
 * (`features.material`), so a skin added as data can never pick up the bevel rim by accident.
 */
export function skinRules(id: SkinId): string {
  return SKINS[id].rules + (SKINS[id].features.material ? materialRules(id) : '');
}

/** Number of rule blocks in a CSS string (the 50-rule budget of a skin counts `{ }` blocks, nested at-rules included); lives in skins/define.ts. */
export { ruleCount } from './skins/define';
