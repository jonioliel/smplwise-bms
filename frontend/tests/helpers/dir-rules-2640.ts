/**
 * SW-TOGGLE-LTR-2640 (follow-up): the LTR overrides that moved from `:host-context([dir='ltr']) X` (Chromium only; Safari and Firefox
 * drop the rule) to `:host(:dir(ltr)) X` (the host's own direction, every engine). Each entry names the RTL rule it overrides and a
 * minimal fixture both selectors match. Read by the node guard (tests/unit-host-context-guard-2640.spec.ts: the rules exist) and by the
 * page spec (tests/unit-host-dir-rules-2640.spec.ts: the pair renders RTL in a Hebrew page and LTR in an English one).
 */
export type DirRule = {
  /** the source file, under frontend/src */
  file: string;
  /** the selector of the RTL rule the override replaces, as written */
  base: string;
  /** the selector of the LTR override, as written */
  ltr: string;
  /** the fixture inside a test shadow root */
  html: string;
  /** the element whose computed style is read */
  target: string;
  pseudo?: string;
  prop: string;
  /** CSS that only gives the fixture a box (not under test) */
  box?: string;
};

const track = {
  html: '<button class="sw" role="switch" aria-checked="true"><span class="track"></span></button>',
  target: '.track',
  pseudo: '::after',
  prop: 'transform',
  box: ".track { display: block; position: relative; inline-size: 42px; block-size: 24px; } .track::after { content: ''; position: absolute; inline-size: 18px; block-size: 18px; }",
};
const chev = { html: '<span class="chev"></span>', target: '.chev', prop: 'transform', box: '.chev { display: inline-block; inline-size: 16px; block-size: 16px; }' };
const bar = { prop: 'box-shadow' };

export const DIR_RULES: DirRule[] = [
  // the two hand-built switches (the knob moves right in LTR)
  { file: 'messaging/policy-switch.ts', base: ".sw[aria-checked='true'] .track::after", ltr: ":host(:dir(ltr)) .sw[aria-checked='true'] .track::after", ...track },
  { file: 'screens/system-security-public.ts', base: ".sw[aria-checked='true'] .track::after", ltr: ":host(:dir(ltr)) .sw[aria-checked='true'] .track::after", ...track },
  // the "open" chevrons of the status rows
  { file: 'access-control/status-css.ts', base: '.chev', ltr: ':host(:dir(ltr)) .chev', ...chev },
  { file: 'screens/wiskey-events.ts', base: '.chev', ltr: ':host(:dir(ltr)) .chev', ...chev },
  // the tree arrows (a folded branch points to the inline end)
  {
    file: 'tickets/board-tree.ts',
    base: ".tw[aria-expanded='false'] .ic",
    ltr: ":host(:dir(ltr)) .tw[aria-expanded='false'] .ic",
    html: '<button class="tw" aria-expanded="false"><span class="ic"></span></button>',
    target: '.ic',
    prop: 'transform',
    box: '.ic { display: inline-block; inline-size: 16px; block-size: 16px; }',
  },
  {
    file: 'notices/places-tree.ts',
    base: "button.fold[aria-expanded='false'] sw-icon",
    ltr: ':host(:dir(ltr))',
    html: '<button class="fold" aria-expanded="false"><sw-icon name="chevronDown" size="14"></sw-icon></button>',
    target: 'sw-icon',
    prop: 'transform',
    box: 'sw-icon { display: inline-block; inline-size: 14px; block-size: 14px; }',
  },
  // the select arrow of the automation editor
  { file: 'screens/automation-editor-css.ts', base: '.selx', ltr: ':host(:dir(ltr)) .selx', html: '<select class="selx"><option>a</option></select>', target: '.selx', prop: 'background-position' },
  // the accent bars at the start edge (box-shadow offsets are physical)
  { file: 'screens/nvr-batch-shell.ts', base: ".sel[aria-checked='true']", ltr: ":host(:dir(ltr)) .sel[aria-checked='true']", html: '<div class="sel" aria-checked="true"></div>', target: '.sel', ...bar },
  { file: 'screens/nvr-confirm.ts', base: '.count', ltr: ':host(:dir(ltr)) .count', html: '<div class="count"></div>', target: '.count', ...bar },
  { file: 'screens/system-security-privacy-masks.ts', base: ".cam[aria-current='true']", ltr: ":host(:dir(ltr)) .cam[aria-current='true']", html: '<button class="cam" aria-current="true"></button>', target: '.cam', ...bar },
  {
    file: 'screens/system-security-privacy-masks.ts',
    base: ".regions .pick[aria-pressed='true']",
    ltr: ":host(:dir(ltr)) .regions .pick[aria-pressed='true']",
    html: '<div class="regions"><button class="pick" aria-pressed="true"></button></div>',
    target: '.pick',
    ...bar,
  },
  { file: 'screens/system-security-privacy-masks.ts', base: 'sw-dialog .count', ltr: ':host(:dir(ltr)) sw-dialog .count', html: '<sw-dialog><div class="count"></div></sw-dialog>', target: '.count', ...bar },
];

/** The rule block (`selector { ... }`) that starts at `at`. */
function blockAt(src: string, at: number): string {
  const end = src.indexOf('}', at);
  if (end < 0) throw new Error(`no closing brace after ${at}`);
  const block = src.slice(at, end + 1);
  if (/\$\{|\\|`/.test(block)) throw new Error(`not plain CSS: ${block}`);
  return block;
}

/** Every place where `selector {` is a whole selector (after a rule, a comment, a comma or the template start - not `.row .chev {`). */
function ruleStarts(src: string, selector: string): number[] {
  const out: number[] = [];
  for (let i = src.indexOf(`${selector} {`); i >= 0; i = src.indexOf(`${selector} {`, i + 1)) {
    const before = src.slice(0, i).trimEnd();
    if (before.length === i) continue;
    if (!before.length || /[{};,/`]$/.test(before)) out.push(i);
  }
  return out;
}

/**
 * The rule pair read from the source: `ltr` (the override, exactly once in the file), `base` (the closest rule with the base selector
 * above it) and `forced` (the override with `:host` alone: what it draws when it matches).
 */
export function rulePair(src: string, r: DirRule): { baseRule: string; ltrRule: string; forcedRule: string } {
  const ltrAt = ruleStarts(src, r.ltr);
  if (ltrAt.length !== 1) throw new Error(`${r.file}: "${r.ltr} {" found ${ltrAt.length} times`);
  const baseAt = ruleStarts(src, r.base).filter((i) => i < ltrAt[0]);
  if (!baseAt.length) throw new Error(`${r.file}: no "${r.base} {" above the override`);
  const ltrRule = blockAt(src, ltrAt[0]);
  return { baseRule: blockAt(src, baseAt[baseAt.length - 1]), ltrRule, forcedRule: ltrRule.replace(/^:host\(:dir\(ltr\)\)/, ':host') };
}
