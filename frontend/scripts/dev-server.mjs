// NIGHTLY-SPECS-2850: the project's own Vite dev server for a run of tests, with a dependency cache of its own:
//   node scripts/dev-server.mjs <port> <cache folder>        (in frontend/; SW_API_PORT as for `vite`)
// Worktrees share one node_modules by a link, so they share node_modules/.vite too: two dev servers rewrite each other's cache, and a page
// then waits for minutes. Nothing of the product uses this file.
import { createServer } from 'vite';

const [port, cacheDir] = process.argv.slice(2);
if (!Number(port) || !cacheDir) {
  console.error('usage: node scripts/dev-server.mjs <port> <cache folder>');
  process.exit(2);
}
const server = await createServer({ cacheDir, server: { host: '127.0.0.1', port: Number(port), strictPort: true } });
await server.listen();
server.printUrls();
