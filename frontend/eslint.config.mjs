// CR-FE-GATES-2436 (review 07:F20, master plan T6): ESLint for src/.
// CR-FE-GATES-ENFORCE-2442: every rule is an ERROR, so `npm run lint` (and the gate) exits non-zero on a report. The 27 reports
// that existed when the rules became blocking are counted per file and rule in eslint-suppressions.json (ESLint's own bulk
// suppressions: `eslint src --suppress-all` wrote it); a report above a file's count fails. Fixing one and then running
// `npx eslint src --prune-suppressions` lowers the count. No new entry is added to that file without a reason in a change note.
//
// The rules the review asked for:
//   - @typescript-eslint/no-floating-promises: a promise nobody awaits or catches (a failed request that vanishes);
//   - @typescript-eslint/no-misused-promises: a promise where a boolean or a void callback is expected (an async event handler
//     whose rejection nobody sees, `if (promise)`);
//   - eslint-plugin-lit (recommended set): template mistakes Lit cannot report at run time (duplicate bindings, bad attribute
//     bindings, legacy syntax).
// Type-aware linting uses tsconfig.json through the project service (no second program to keep in step).
//
// ESLINT-TESTS-2730: tests/ is linted too, with the rules that catch Playwright mistakes (docs/changes/ESLINT-TESTS-2730.md):
//   - @typescript-eslint/no-floating-promises: an `expect(locator)...` or a page action without `await` is a check that never
//     fails the test (Playwright's own advice for TypeScript specs);
//   - @typescript-eslint/no-misused-promises: an async callback where a void one is expected (a DOM listener, forEach) whose
//     rejection nobody sees;
//   - @typescript-eslint/await-thenable: `await` on a value that is not a promise (a synchronous `expect(value)` written as if
//     it were a web-first assertion), and a Promise.all over entries that can be other than a promise. Its option allowMixedPromiseArrays is
//     NOT used: in typescript-eslint 8.72.1 it crashes on `Promise.all(x)` when x is `any` (a `.json()` result), see the note;
//   - no `test.only` / `test.describe.only`: a focused test silently drops every other test of the file.
// tests/ is not in tsconfig.json, so the type information comes from tsconfig.tests.json (the program `tsc` already checks).
// `npm run lint` = `lint:src` then `lint:tests`, two processes: each type-aware program (src through tsconfig.json, tests through
// tsconfig.tests.json, which holds src as well) needs about 3.5-4 GB, and one process holding both ran out of Node's default heap
// (~4 GB); `lint:tests` gets a 6 GB ceiling so a growing suite does not reach it.
// NIGHTLY-SPECS-2850: arx/on-request-spec - a spec file that runs only on request belongs to a group of fixture_specs.json (scripts/on-request-rule.mjs).
// tests/archive/ is ignored: tsconfig.tests.json excludes it, Playwright never runs it, and its imports point one level too high.
import tseslint from 'typescript-eslint';
import lit from 'eslint-plugin-lit';
import { onRequestSpec } from './scripts/on-request-rule.mjs';

const asErrors = (rules) => Object.fromEntries(Object.entries(rules ?? {}).map(([k, v]) => [k, Array.isArray(v) ? ['error', ...v.slice(1)] : 'error']));
/** @type {import('eslint').Linter.Config} the flat preset is one config object (the plugin's type is a union with the legacy shape) */
const litRecommended = /** @type {any} */ (lit.configs)['flat/recommended'];

export default [
  { ignores: ['dist/**', 'node_modules/**', 'tests/archive/**', 'scripts/**', '*.config.ts', '*.config.mjs', 'public/**'] },
  {
    files: ['src/**/*.ts'],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    linterOptions: { reportUnusedDisableDirectives: 'off' },
    plugins: { '@typescript-eslint': tseslint.plugin, ...litRecommended.plugins },
    rules: {
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      ...asErrors(litRecommended.rules),
    },
  },
  {
    files: ['tests/**/*.ts'],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: { project: './tsconfig.tests.json', tsconfigRootDir: import.meta.dirname },
    },
    linterOptions: { reportUnusedDisableDirectives: 'off' },
    plugins: { '@typescript-eslint': tseslint.plugin, arx: { rules: { 'on-request-spec': onRequestSpec } } },
    rules: {
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      '@typescript-eslint/await-thenable': 'error',
      'arx/on-request-spec': 'error',
      'no-restricted-syntax': ['error',
        { selector: "CallExpression[callee.property.name='only'][callee.object.name='test']", message: 'test.only drops every other test of the file' },
        { selector: "CallExpression[callee.property.name='only'][callee.object.property.name='describe']", message: 'test.describe.only drops every other test of the file' },
      ],
    },
  },
];
