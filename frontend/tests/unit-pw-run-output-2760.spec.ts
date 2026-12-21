import { test, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// GATE-FLAKY-2760. Node-only: no browser page.
//   npx playwright test -c playwright.unit.config.ts tests/unit-pw-run-output-2760.spec.ts
// The release gate runs many Playwright processes at the same time in one checkout. Playwright empties its output folder when a run
// starts, and every run had the same one (test-results/): a process that started in the middle of the gate deleted the folder a running
// spec had just made for its pictures, and the spec failed with "ENOENT: no such file or directory, open .../test-results/<spec>/...".
// Seen on five specs since 2.30; six of the eight flaky rows of the 2.74 and 2.75 gates. Now each run empties only a folder of its own.

const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HELPER = path.join(FRONTEND, 'tests', 'helpers', 'run-output.ts');
interface Helper { runOutputDir: (env?: NodeJS.ProcessEnv, root?: string, now?: number) => string }
const helper = async () => (await import(pathToFileURL(HELPER).href)) as Helper;

/** A whole Playwright run of playwright.config.ts beside this one. It names a spec that does not exist: it starts (and clears its output
 * folder, as every run does), finds no test and ends. The answer server stands in for the gate's preview, so no Vite starts. */
async function anotherRun(): Promise<string> {
  const server = http.createServer((_, res) => res.end('ok'));
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const env: NodeJS.ProcessEnv = { ...process.env, SW_BASE_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}/` };
  for (const k of ['TEST_WORKER_INDEX', 'TEST_PARALLEL_INDEX', 'PLAYWRIGHT_JSON_OUTPUT_NAME']) delete env[k];
  const cli = path.join(FRONTEND, 'node_modules', '@playwright', 'test', 'cli.js');
  const child = spawn(process.execPath, [cli, 'test', 'tests/no-such-file-2760', '--project=desktop', '--reporter=list'], { cwd: FRONTEND, env });
  let out = '';
  child.stdout.on('data', (b: Buffer) => (out += String(b)));
  child.stderr.on('data', (b: Buffer) => (out += String(b)));
  await new Promise((done) => child.on('close', done));
  await new Promise((done) => server.close(done));
  return out;
}

test('a run that starts in this checkout leaves the files of a running one alone', async ({}, info) => {
  test.skip(info.project.name === 'tablet' || info.project.name === 'mobile', 'node only: once is enough');
  const shared = path.join(FRONTEND, 'test-results', `run-output-2760-${process.pid}`);
  const evidence = path.join(shared, 'picture.txt'); // what the evidence specs do: a folder of their own under test-results/
  const own = info.outputPath('own.txt'); // what the specs with testInfo.outputPath() do (and Playwright's downloads and traces)
  fs.mkdirSync(shared, { recursive: true });
  fs.writeFileSync(evidence, 'x');
  fs.writeFileSync(own, 'x');
  try {
    expect(await anotherRun()).toContain('No tests found'); // it did start, and got past the clearing
    expect(fs.existsSync(evidence), 'the evidence folder under test-results/').toBe(true);
    expect(fs.existsSync(own), 'testInfo.outputPath()').toBe(true);
  } finally {
    fs.rmSync(shared, { recursive: true, force: true });
  }
});

test('no Playwright config clears the shared test-results/', () => {
  const configs = fs.readdirSync(FRONTEND).filter((f) => /^playwright(\..+)?\.config\.ts$/.test(f));
  expect(configs.length).toBeGreaterThan(5);
  const bad = configs.filter((f) => !/^\s*outputDir: (runOutputDir\(\)|'test-results\/[\w-]+'),/m.test(fs.readFileSync(path.join(FRONTEND, f), 'utf8')));
  expect(bad, 'configs without an output folder of their own').toEqual([]);
});

test('a run\'s folder: one per run, the same in its workers, another for a run started inside a test', async () => {
  const { runOutputDir } = await helper();
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'run-output-'));
  try {
    const env: NodeJS.ProcessEnv = {};
    const mine = runOutputDir(env, root, 1000);
    expect(path.dirname(mine)).toBe(root);
    expect(runOutputDir(env, root, 2000)).toBe(mine); // the config read again in the same run
    const worker: NodeJS.ProcessEnv = { SW_PW_RUN_OUTPUT: path.join(root, `${process.ppid}-abc`) };
    expect(runOutputDir(worker, root, 3000)).toBe(path.join(root, `${process.ppid}-abc`)); // a worker is a child of its run
    const nested: NodeJS.ProcessEnv = { SW_PW_RUN_OUTPUT: path.join(root, '1-abc') }; // inherited through a test from an outer run
    expect(runOutputDir(nested, root, 4000)).not.toBe(path.join(root, '1-abc'));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('old folders go: only those of a run that ended, a day after it', async () => {
  const { runOutputDir } = await helper();
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'run-output-'));
  const DEAD = 2 ** 30; // above every system's highest process id
  const day = 24 * 3600 * 1000;
  try {
    const now = Date.now();
    const make = (name: string, age: number) => {
      fs.mkdirSync(path.join(root, name));
      fs.utimesSync(path.join(root, name), new Date(now - age), new Date(now - age));
    };
    make(`${DEAD}-old`, 2 * day);
    make(`${DEAD}-today`, day / 2);
    make(`${process.pid}-running`, 2 * day);
    make('committee-mode-2740', 2 * day); // not a run's folder
    const mine = path.basename(runOutputDir({}, root, now));
    fs.mkdirSync(path.join(root, mine), { recursive: true });
    expect(fs.readdirSync(root).sort()).toEqual([`${DEAD}-today`, `${process.pid}-running`, 'committee-mode-2740', mine].sort());
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
