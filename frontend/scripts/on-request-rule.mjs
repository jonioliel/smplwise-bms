// NIGHTLY-SPECS-2850: the ESLint rule `arx/on-request-spec`. A spec file whose tests ALL skip themselves in a plain run (an environment
// variable switches them on) is run by nobody: it falls, and nobody sees it. Such a file is either in a group of
// tests/fixtures/fixture_specs.json (the release gate's or the nightly's), or in tests/on-request-known.json - the files that existed when
// the rule came. That list only gets shorter: a file of it that joined a group, or that a plain run does run, is reported too.
//
// A test is dark when a test.skip / test.fixme of its file, of a describe around it or of its own first level is on with every variable
// unset. A condition the rule cannot read counts as "runs": it never reports on a guess.
import { readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

const UNKNOWN = Symbol('unknown');
/** what the gate itself hands every Playwright run (scripts/gate/release_gate.py run_pw) */
const GIVEN = new Set(['SW_BASE_URL', 'SW_RESIDENT_BUNDLE', 'PLAYWRIGHT_JSON_OUTPUT_NAME']);

const isEnv = (n) => n?.type === 'MemberExpression' && n.object.type === 'MemberExpression' && n.object.object.name === 'process' && n.object.property.name === 'env';

/** the value of an expression with every environment variable unset; UNKNOWN when it depends on anything else */
export function valueUnset(n, consts, depth = 0) {
  if (!n || depth > 20) return UNKNOWN;
  const v = (x) => valueUnset(x, consts, depth + 1);
  if (isEnv(n)) return GIVEN.has(n.property.name ?? n.property.value) ? UNKNOWN : undefined;
  switch (n.type) {
    case 'Literal': return n.value;
    case 'TemplateLiteral': return n.expressions.length ? UNKNOWN : n.quasis[0].value.cooked;
    case 'Identifier': return n.name === 'undefined' ? undefined : consts.has(n.name) ? v(consts.get(n.name)) : UNKNOWN;
    case 'TSAsExpression': case 'TSNonNullExpression': return v(n.expression);
    case 'UnaryExpression': { const a = v(n.argument); return n.operator !== '!' || a === UNKNOWN ? UNKNOWN : !a; }
    case 'CallExpression': { const a = n.callee.name === 'Boolean' ? v(n.arguments[0]) : UNKNOWN; return a === UNKNOWN ? UNKNOWN : Boolean(a); }
    case 'ConditionalExpression': { const t = v(n.test); return t === UNKNOWN ? UNKNOWN : v(t ? n.consequent : n.alternate); }
    case 'LogicalExpression': {
      const a = v(n.left); const b = v(n.right);
      if (n.operator === '??') return a === UNKNOWN ? UNKNOWN : a ?? b;
      const stops = n.operator === '||';
      if (a !== UNKNOWN) return Boolean(a) === stops ? a : b;
      return b !== UNKNOWN && Boolean(b) === stops ? b : UNKNOWN;
    }
    case 'BinaryExpression': {
      const a = v(n.left); const b = v(n.right);
      if (a === UNKNOWN || b === UNKNOWN) return UNKNOWN;
      return n.operator === '===' ? a === b : n.operator === '!==' ? a !== b : UNKNOWN;
    }
    default: return UNKNOWN;
  }
}

const fn = (n) => n?.type === 'ArrowFunctionExpression' || n?.type === 'FunctionExpression';
/** 'test' | 'describe' | 'skip' | null of a call */
function kindOf(call) {
  const c = call.callee;
  if (c.type === 'Identifier') return c.name === 'test' && fn(call.arguments.at(-1)) ? 'test' : null;
  if (c.type !== 'MemberExpression') return null;
  const names = [];
  for (let x = c; x; x = x.object) names.unshift(x.type === 'MemberExpression' ? x.property.name : x.name);
  if (names[0] !== 'test') return null;
  if (names[1] === 'describe') return fn(call.arguments.at(-1)) ? 'describe' : null;
  if (names[1] !== 'skip' && names[1] !== 'fixme') return names[1] === 'only' && fn(call.arguments.at(-1)) ? 'test' : null;
  return typeof call.arguments[0]?.value === 'string' ? null : 'skip'; // test.skip('title', ...) is a test that never runs, not a condition
}

const constsOf = (body) => new Map(body.filter((s) => s.type === 'VariableDeclaration' && s.kind === 'const').flatMap((s) => s.declarations)
  .filter((d) => d.id.type === 'Identifier' && d.init).map((d) => [d.id.name, d.init]));

/** null, or the first skip that makes every test of the program dark */
export function darkSkip(program) {
  const top = constsOf(program.body);
  let first = null; let dark = 0; let light = 0;
  const skipOf = (body) => {
    const consts = body === program.body ? top : new Map([...top, ...constsOf(body)]);
    for (const s of body) {
      const call = s.type === 'ExpressionStatement' && s.expression.type === 'CallExpression' ? s.expression : null;
      if (!call || kindOf(call) !== 'skip' || !call.arguments.length) continue;
      const on = valueUnset(call.arguments[0], consts);
      if (on !== UNKNOWN && on) return call;
    }
    return null;
  };
  const bodyOf = (call) => { const b = call.arguments.at(-1).body; return b.type === 'BlockStatement' ? b.body : []; };
  const walk = (node, holder) => {
    if (!node || typeof node.type !== 'string') return;
    if (node.type === 'CallExpression') {
      const kind = kindOf(node);
      if (kind === 'test') { const s = holder ?? skipOf(bodyOf(node)); if (s) { dark += 1; first ??= s; } else light += 1; return; }
      if (kind === 'describe') { const inner = holder ?? skipOf(bodyOf(node)); for (const s of bodyOf(node)) walk(s, inner); return; }
    }
    for (const [k, child] of Object.entries(node)) {
      if (k === 'parent' || !child || typeof child !== 'object') continue;
      for (const c of Array.isArray(child) ? child : [child]) walk(c, holder);
    }
  };
  const whole = skipOf(program.body);
  for (const s of program.body) walk(s, whole);
  return dark && !light ? first : null;
}

const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
export function lists(testsDir) {
  const groups = Object.values(read(join(testsDir, 'fixtures', 'fixture_specs.json')).groups);
  return { grouped: new Set(groups.flatMap((g) => Object.keys(g.specs))), known: new Set(read(join(testsDir, 'on-request-known.json')).files) };
}

/** @type {import('eslint').Rule.RuleModule} */
export const onRequestSpec = {
  meta: { type: 'problem', schema: [], messages: {
    nobody: 'every test here runs only on request, so nobody sees it fail: put {{name}} in a group of tests/fixtures/fixture_specs.json ("nightly": true, see docs/operations/RUNNER_FIXTURE_JOB.md)',
    stale: '{{name}} runs by itself or is in a group now: take it out of tests/on-request-known.json',
  } },
  create(context) {
    const name = basename(context.filename);
    if (!name.endsWith('.spec.ts') || basename(dirname(context.filename)) !== 'tests') return {};
    return { Program(node) {
      const { grouped, known } = lists(dirname(context.filename));
      const skip = darkSkip(node);
      if (known.has(name)) { if (!skip || grouped.has(name)) context.report({ loc: { line: 1, column: 0 }, messageId: 'stale', data: { name } }); }
      else if (skip && !grouped.has(name)) context.report({ node: skip, messageId: 'nobody', data: { name } });
    } };
  },
};
