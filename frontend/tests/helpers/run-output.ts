import { mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// GATE-FLAKY-2760: the output folder of one Playwright run - what Playwright writes itself (traces, downloads, error contexts,
// testInfo.outputPath()) goes to test-results/runs/<pid>-<start>/. Playwright empties the output folder when a run starts; with the
// default (test-results/) in every config, a run that started in a checkout deleted the files of the runs in progress there - the release
// gate runs many processes at a time in one checkout, and a spec that writes its evidence to test-results/<spec>/ then failed with ENOENT.
// The evidence folders under test-results/ are now emptied by nobody: a spec overwrites its own pictures.

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../test-results/runs');
/** the folders of the runs that ended stay a day: a failed run's traces and contexts are read after it, beside later runs */
const KEEP_MS = 24 * 3600 * 1000;

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'EPERM'; // it runs under another user
  }
}

function dropOld(root: string, now: number): void {
  for (const name of readdirSync(root)) {
    const pid = Number(/^(\d+)-[a-z0-9]+$/.exec(name)?.[1] ?? 0);
    if (!pid || alive(pid)) continue;
    const dir = path.join(root, name);
    try {
      if (now - statSync(dir).mtimeMs > KEEP_MS) rmSync(dir, { recursive: true, force: true });
    } catch { /* another run that starts now is removing it too, or a file in it is open: the next run tries again */ }
  }
}

/** This run's folder. The config is read by the run's main process and again by each of its workers (children that inherit its
 * environment): all of them get the same folder. A run started from inside a test inherits the variable too, but not from its parent
 * process, so it gets a folder of its own. */
export function runOutputDir(env: NodeJS.ProcessEnv = process.env, root = ROOT, now = Date.now()): string {
  const known = env.SW_PW_RUN_OUTPUT;
  const owner = known ? Number(path.basename(known).split('-')[0]) : 0;
  if (known && (owner === process.pid || owner === process.ppid)) return known;
  const dir = path.join(root, `${process.pid}-${now.toString(36)}`);
  env.SW_PW_RUN_OUTPUT = dir;
  mkdirSync(root, { recursive: true });
  dropOld(root, now);
  return dir;
}
