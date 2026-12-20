/**
 * TENANTS-COMMITTEE-MODE-REDRAW-2750: committee mode draws a screen again INTO the section it drew before (committee-mode.ts `paint`).
 * RESIDENT-FRAME-REDRAW-2760: the page's frame draws the same way, so the patch moved to patch.ts (in the page's entry); committee mode
 * keeps importing it from here.
 */
export { patch } from './patch';
