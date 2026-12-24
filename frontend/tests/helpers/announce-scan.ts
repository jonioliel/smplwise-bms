import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

/**
 * TRUE-RESULTS-2780: finds the methods that change something, read the screen's data again and say "done" without knowing whether the read
 * succeeded. The rule is `src/components/read-back.ts`: a result is announced only with the state that proves it.
 *
 * What is looked at: the methods (and arrow-function fields) of every class. A *reader* is a method named load / reload / read / refresh /
 * fetch / poll... that keeps a failed read to itself (a try with a catch that does not throw). In every other method: a request (`await`),
 * after it a call of a reader of the same class, and an announcement - a call named say / flash / toast / show / notify..., or a value put in
 * a field named message / done / saved / ok...
 *  - `after`: announced after the read: "done" is said although the read may have failed;
 *  - `before`: announced and only then read: "done" stands beside the state of before when the read fails.
 * Not counted: what is announced inside `ReadBack.confirm(...)`, what is said in a catch, a read whose answer the method looks at
 * (`if (await this.load()) this.say(...)`), and a read written after `return this.say(...)`: it belongs to another path.
 * Not seen: a read made without a reader (`this.rows = (await list()).rows` in the method itself, in its own try), a reader of another class,
 * and functions outside a class.
 */
export interface Place {
  id: string;
  kind: 'after' | 'before';
  line: number;
}

const READER = /^(re)?(load|read|refresh|fetch|poll)/i;
const SAY = /^(say|flash|toast|notify|show|announce|tell)$/;
const SLOT = /^(message|msg|info|done|saved|ok|okText|okMsg|switched|note|flashText|toast|notice|result|success|savedNote|savedMsg|doneText|storageNote)$/;
const CLEARED = /^(''|""|``|null|false|undefined|\[\])$/;
const A_REFUSAL = /describeError|(['"])(bad|error|err)\1/;
const MAYBE = /\bthis\.(re)?(load|read|refresh|fetch|poll)\w*\(/i;

const isThis = (n: ts.Node): boolean => n.kind === ts.SyntaxKind.ThisKeyword;

/** The value of the call is looked at (a condition, a variable), not dropped (`await x;`, `void x;`, `x;`, `Promise.all([x])`). */
function looked(call: ts.Node): boolean {
  let n = call.parent;
  while (ts.isAwaitExpression(n) || ts.isParenthesizedExpression(n) || ts.isVoidExpression(n) || ts.isArrayLiteralExpression(n)
    || (ts.isCallExpression(n) && n.expression.getText().startsWith('Promise.'))) n = n.parent;
  return !ts.isExpressionStatement(n);
}

function bodies(c: ts.ClassLikeDeclaration): Map<string, ts.Block> {
  const out = new Map<string, ts.Block>();
  for (const m of c.members) {
    if (!m.name || !ts.isIdentifier(m.name)) continue;
    if (ts.isMethodDeclaration(m) && m.body) out.set(m.name.text, m.body);
    else if (ts.isPropertyDeclaration(m) && m.initializer && ts.isArrowFunction(m.initializer) && ts.isBlock(m.initializer.body)) out.set(m.name.text, m.initializer.body);
  }
  return out;
}

/** The reader has a try whose catch does not throw: its caller cannot know that the read failed. */
function keepsFailure(body: ts.Block): boolean {
  let keeps = false;
  const visit = (n: ts.Node): void => {
    if (ts.isTryStatement(n) && n.catchClause) {
      let throws = false;
      const inside = (x: ts.Node): void => { if (ts.isThrowStatement(x)) throws = true; else ts.forEachChild(x, inside); };
      inside(n.catchClause.block);
      if (!throws) keeps = true;
    }
    ts.forEachChild(n, visit);
  };
  visit(body);
  return keeps;
}

export function scanText(text: string, file: string): Place[] {
  if (!MAYBE.test(text) || !text.includes('catch')) return [];
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const places: Place[] = [];
  const classes: ts.ClassLikeDeclaration[] = [];
  const find = (n: ts.Node): void => { if (ts.isClassLike(n)) classes.push(n); ts.forEachChild(n, find); };
  find(sf);
  for (const c of classes) {
    const fns = bodies(c);
    const readers = new Set([...fns].filter(([name, body]) => READER.test(name) && keepsFailure(body)).map(([name]) => name));
    if (!readers.size) continue;
    for (const [name, body] of fns) {
      const reads: number[] = [];
      const says: number[] = [];
      const requests: number[] = [];
      const ending = new Set<number>(); // `return this.say(...)`
      const visit = (n: ts.Node): void => {
        if (ts.isCatchClause(n)) return;
        if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression)) {
          const called = n.expression.name.text;
          if (called === 'confirm') return; // ReadBack: announced with the state that proves it
          if (isThis(n.expression.expression) && readers.has(called)) { if (!looked(n)) reads.push(n.getStart()); }
          else if (SAY.test(called) && n.arguments.length && !A_REFUSAL.test(n.getText())) {
            says.push(n.getStart());
            if (ts.isReturnStatement(n.parent)) ending.add(n.getStart());
          }
        }
        if (ts.isAwaitExpression(n)) {
          const e = n.expression;
          const own = ts.isCallExpression(e) && ts.isPropertyAccessExpression(e.expression) && isThis(e.expression.expression);
          if (!own) requests.push(n.getStart());
        }
        if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isPropertyAccessExpression(n.left) && isThis(n.left.expression) && SLOT.test(n.left.name.text)
          && !CLEARED.test(n.right.getText()) && !A_REFUSAL.test(n.right.getText())) says.push(n.getStart());
        ts.forEachChild(n, visit);
      };
      visit(body);
      const after = requests.filter((r) => reads.some((x) => r < x));
      if (!after.length) continue;
      const kind = reads.some((r) => says.some((s) => s > r)) ? 'after' : says.some((s) => !ending.has(s)) ? 'before' : null;
      if (kind) places.push({ id: `${file} ${c.name?.text ?? 'class'}.${name}`, kind, line: sf.getLineAndCharacterOfPosition(body.getStart()).line + 1 });
    }
  }
  return places;
}

/** Every source file that can hold a screen (the message catalogues and the generated types cannot). */
export function scanSources(srcDir: string): Place[] {
  const places: Place[] = [];
  const walk = (dir: string): void => {
    for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
      const at = path.join(dir, f.name);
      if (f.isDirectory()) {
        if (f.name !== 'i18n' && f.name !== 'generated') walk(at);
      } else if (f.name.endsWith('.ts') && !f.name.endsWith('.d.ts')) places.push(...scanText(fs.readFileSync(at, 'utf8'), path.relative(srcDir, at).replace(/\\/g, '/')));
    }
  };
  walk(srcDir);
  return places.sort((a, b) => a.id.localeCompare(b.id, 'en'));
}
