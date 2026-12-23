import { defineConfig, mergeConfig } from 'vite';
import base from './vite.config';

// DIAGRAM-ALL-2810 (MOCKUP): the dev server of the pictures. Its own cache folder: node_modules is a link shared by several checkouts.
export default defineConfig((env) => mergeConfig(typeof base === 'function' ? base(env) : base, {
  cacheDir: '../../wt-mockup-diagram-2810.out/vite-cache',
  server: { port: 4397, strictPort: true, host: '127.0.0.1', watch: { ignored: ['**/tests/**', '**/test-results/**'] }, fs: { strict: false } },
}));
